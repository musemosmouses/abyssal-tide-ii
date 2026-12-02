// ABYSSAL TIDE II — game: state machine, scoring, collisions, oxygen.
// States: menu -> banner -> play -> (draft -> banner ...) -> over.
// One job: the rules. Rendering lives in render.js, spawning in waves.js.

import {
  W, H, MAX_DIVE, COMBO_MAX, COMBO_WINDOW, EXTRA_LIFE_EVERY,
  OXYGEN_DRAIN, OXYGEN_MAX, SCORE, PLAYER, PICKUPS,
} from './config.js';
import { RNG } from './rng.js';
import { AudioSys } from './audio.js';
import {
  makePlayer, spawnEnemy, spawnPickup, spawnChest, spawnBubble, spawnPearl,
  burst, updatePlayer, updateEnemies, updateBullets, updatePickups, updateChests,
} from './entities.js';
import { rollDraft, applyRelic } from './relics.js';
import { setupZone, updateHazards } from './zones.js';
import { startDive, updateSpawns, updateBoss } from './waves.js';

export function createGame(seed) {
  const G = {
    seed,
    rng: new RNG(seed),
    audio: new AudioSys(),
    state: 'menu',
    stateT: 0,
    time: 0,
    dive: 1,
    score: 0,
    best: 0,
    combo: 0,
    comboT: 0,
    lives: 3,
    kills: 0,
    pearlsCollected: 0,
    chestsOpened: 0,
    oxygen: OXYGEN_MAX,
    maxOxygen: OXYGEN_MAX,
    sonar: 0,
    sonarMax: 100,
    relics: {},
    draft: [],
    player: makePlayer(),
    bullets: [],
    ebullets: [],
    enemies: [],
    pickups: [],
    particles: [],
    chests: [],
    bubbles: [],
    pearls: [],
    currents: [],
    vents: [],
    motes: [],
    whirlpool: null,
    boss: null,
    sonarFx: null,
    spawnQueue: [],
    spawnT: 0,
    bubbleT: 3,
    nextLifeAt: EXTRA_LIFE_EVERY,
    zone: null,
    hurtCd: 0,
    lowOxWarned: false,
    stats: { shots: 0, hits: 0 },
    over: null,
  };
  try {
    G.best = Number(window.localStorage.getItem('abyssal-tide-best') || 0) || 0;
  } catch (e) {
    G.best = 0;
  }
  // hurtPlayer is attached here so zones.js / waves.js can call G.hurtPlayer.
  G.hurtPlayer = (dmg, source, dt) => hurtPlayer(G, dmg, source, dt);
  return G;
}

export function startRun(G) {
  G.dive = 1;
  G.score = 0;
  G.combo = 0;
  G.comboT = 0;
  G.lives = 3;
  G.kills = 0;
  G.pearlsCollected = 0;
  G.chestsOpened = 0;
  G.oxygen = OXYGEN_MAX;
  G.maxOxygen = OXYGEN_MAX;
  G.sonar = 0;
  G.relics = {};
  G.nextLifeAt = EXTRA_LIFE_EVERY;
  G.player = makePlayer();
  G.bullets = [];
  G.ebullets = [];
  G.enemies = [];
  G.pickups = [];
  G.particles = [];
  G.chests = [];
  G.bubbles = [];
  G.pearls = [];
  G.boss = null;
  G.over = null;
  beginDive(G);
}

export function beginDive(G) {
  G.state = 'banner';
  G.stateT = 0;
  G.enemies = [];
  G.bullets = [];
  G.ebullets = [];
  G.pickups = [];
  G.pearls = [];
  G.chests = [];
  G.bubbles = [];
  G.boss = null;
  G.oxygen = G.maxOxygen;
  G.player.x = W / 2;
  G.player.y = H - 120;
  G.player.vx = 0;
  G.player.vy = 0;
  G.player.invuln = 1;
  G.player.shield = (G.relics.shell || 0) > 0 && !G.player.shellUsed;
  setupZone(G);
  startDive(G);
  const chests = G.dive >= 6 ? 2 : 1;
  for (let i = 0; i < chests; i += 1) spawnChest(G);
  G.bubbleT = 3;
}

function hurtPlayer(G, dmg, source, dt) {
  const p = G.player;
  if (!p.alive || G.state !== 'play') return;
  if (p.invuln > 0) return;
  if (p.shield) {
    p.shield = false;
    p.invuln = 1.2;
    burst(G, p.x, p.y, '#7ef0c1', 14, 150);
    G.audio.pickup();
    return;
  }
  p.hp -= dmg;
  p.invuln = PLAYER.invuln;
  G.combo = 0;
  G.comboT = 0;
  G.audio.hurt();
  burst(G, p.x, p.y, '#ff4d6d', 18, 200);
  G.shake = 7;
  if (p.hp <= 0) {
    G.lives -= 1;
    if (G.lives <= 0) {
      gameOver(G);
    } else {
      p.hp = p.maxHp;
      p.x = W / 2;
      p.y = H - 120;
      p.vx = 0;
      p.vy = 0;
      p.invuln = 2;
      G.oxygen = Math.max(G.oxygen, 40);
    }
  }
}

function gameOver(G) {
  G.state = 'over';
  G.stateT = 0;
  G.player.alive = false;
  burst(G, G.player.x, G.player.y, '#ff4d6d', 40, 260);
  burst(G, G.player.x, G.player.y, '#ffd166', 24, 200);
  G.audio.gameOver();
  G.over = {
    score: G.score, dive: G.dive, kills: G.kills,
    pearls: G.pearlsCollected, chests: G.chestsOpened,
    relics: Object.keys(G.relics).length,
  };
  if (G.score > G.best) {
    G.best = G.score;
    try {
      window.localStorage.setItem('abyssal-tide-best', String(G.best));
    } catch (e) { /* storage unavailable on the hosted site */ }
  }
}

function addScore(G, base) {
  const mult = 1 + (G.combo * (COMBO_MAX - 1)) / 24;
  const gained = Math.round(base * mult);
  G.score += gained;
  if (G.score >= G.nextLifeAt) {
    G.nextLifeAt += EXTRA_LIFE_EVERY;
    G.lives = Math.min(5, G.lives + 1);
    G.audio.diveClear();
  }
  return gained;
}

function killEnemy(G, e) {
  const idx = G.enemies.indexOf(e);
  if (idx >= 0) G.enemies.splice(idx, 1);
  G.kills += 1;
  G.combo = Math.min(24, G.combo + 1);
  G.comboT = COMBO_WINDOW;
  G.sonar = Math.min(G.sonarMax, G.sonar + 6);
  addScore(G, e.def.score);
  burst(G, e.x, e.y, e.def.color, 14, 170);
  burst(G, e.x, e.y, e.def.glow, 8, 120);
  G.audio.enemyDie();
  // Death behaviours: puffer bursts bullets, crab splits, jelly sheds orbs.
  if (e.def.burst) {
    for (let i = 0; i < e.def.burst; i += 1) {
      const a = (i / e.def.burst) * Math.PI * 2 + G.rng.range(-0.3, 0.3);
      G.ebullets.push({
        x: e.x, y: e.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140,
        r: 5, dmg: 1, friendly: false, t: 0, life: 2.2, pierce: 0,
      });
    }
  }
  if (e.def.split) {
    for (let i = 0; i < e.def.split; i += 1) {
      const m = spawnEnemy(G, 'mini', e.x + G.rng.range(-16, 16), e.y + G.rng.range(-16, 16));
      m.hp = 1;
    }
  }
  if (e.def.orbs) {
    for (let i = 0; i < e.def.orbs; i += 1) {
      const a = (i / e.def.orbs) * Math.PI * 2;
      G.enemies.push({
        type: 'orb',
        def: { hp: 1, speed: 55, r: 8, score: 10, behaviour: 'drift', color: '#ff5d8f', glow: '#f72585' },
        x: e.x, y: e.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 70, r: 8,
        hp: 1, maxHp: 1, t: 0, shootT: 0, lungeT: 0, lunging: 0, lx: 0, ly: 0,
        slowT: 0, flash: 0, phase: 0, life: 6,
      });
    }
  }
  // 12% drop a pickup.
  if (G.rng.chance(0.12)) spawnPickup(G, e.x, e.y);
}

function killBoss(G) {
  const b = G.boss;
  if (!b) return;
  G.boss = null;
  G.kills += 1;
  addScore(G, b.score);
  burst(G, b.x, b.y, '#c77dff', 40, 260);
  burst(G, b.x, b.y, '#ffd166', 30, 200);
  for (let i = 0; i < 6; i += 1) spawnPearl(G, b.x + G.rng.range(-40, 40), b.y + G.rng.range(-30, 30));
  G.audio.enemyDie();
  G.audio.diveClear();
  G.shake = 10;
}

function collide(G) {
  const p = G.player;
  // Player bullets vs enemies.
  for (let i = G.bullets.length - 1; i >= 0; i -= 1) {
    const b = G.bullets[i];
    let hit = false;
    for (let j = G.enemies.length - 1; j >= 0; j -= 1) {
      const e = G.enemies[j];
      if (Math.hypot(b.x - e.x, b.y - e.y) < b.r + e.r) {
        e.hp -= b.dmg;
        e.flash = 0.12;
        G.stats.hits += 1;
        burst(G, b.x, b.y, e.def.color, 4, 90);
        if (e.hp <= 0) killEnemy(G, e);
        if (b.pierce > 0) {
          b.pierce -= 1;
        } else {
          hit = true;
        }
        break;
      }
    }
    if (!hit && G.boss) {
      const b2 = G.boss;
      if (Math.hypot(b.x - b2.x, b.y - b2.y) < b.r + b2.r) {
        b2.hp -= b.dmg;
        b2.flash = 0.12;
        G.stats.hits += 1;
        burst(G, b.x, b.y, '#c77dff', 4, 90);
        hit = true;
        if (b2.hp <= 0) killBoss(G);
      }
    }
    if (hit) G.bullets.splice(i, 1);
  }
  if (!p.alive) return;
  // Enemy bullets vs player.
  for (let i = G.ebullets.length - 1; i >= 0; i -= 1) {
    const b = G.ebullets[i];
    if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r - 3) {
      G.ebullets.splice(i, 1);
      hurtPlayer(G, 1, 'bullet', 0);
    }
  }
  // Enemies vs player (contact).
  for (const e of G.enemies) {
    if (Math.hypot(e.x - p.x, e.y - p.y) < e.r + p.r - 2) {
      hurtPlayer(G, 1, e.type, 0);
      // Small knockback so the player is not pinned.
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const d = Math.hypot(dx, dy) || 1;
      p.vx += (dx / d) * 220;
      p.vy += (dy / d) * 220;
    }
  }
  // Boss body vs player.
  if (G.boss) {
    const b = G.boss;
    if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r - 4) {
      hurtPlayer(G, 1, 'boss', 0);
    }
  }
  // Pickups.
  for (let i = G.pickups.length - 1; i >= 0; i -= 1) {
    const pk = G.pickups[i];
    if (Math.hypot(pk.x - p.x, pk.y - p.y) < 16 + p.r) {
      G.pickups.splice(i, 1);
      applyPickup(G, pk.kind);
    }
  }
  // Pearls.
  for (let i = G.pearls.length - 1; i >= 0; i -= 1) {
    const pe = G.pearls[i];
    if (Math.hypot(pe.x - p.x, pe.y - p.y) < pe.r + p.r) {
      G.pearls.splice(i, 1);
      G.pearlsCollected += 1;
      const mult = 1 + 0.5 * (G.relics.greed || 0);
      G.score += Math.round(SCORE.pearl * mult);
      G.oxygen = Math.min(G.maxOxygen, G.oxygen + 4);
      G.audio.pearl();
    }
  }
  // Bubbles refill oxygen.
  for (let i = G.bubbles.length - 1; i >= 0; i -= 1) {
    const b = G.bubbles[i];
    if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + p.r) {
      G.bubbles.splice(i, 1);
      G.oxygen = Math.min(G.maxOxygen, G.oxygen + 25);
      G.audio.bubble();
      burst(G, b.x, b.y, '#7fe7d2', 8, 100);
    }
  }
}

function applyPickup(G, kind) {
  const p = G.player;
  G.audio.pickup();
  if (kind === 'rapid') p.rapidT = PICKUPS.rapid.dur;
  if (kind === 'spread') p.spreadT = PICKUPS.spread.dur;
  if (kind === 'shield') p.shield = true;
  if (kind === 'heart') p.hp = Math.min(p.maxHp, p.hp + 1);
  if (kind === 'magnet') p.magnetT = PICKUPS.magnet.dur;
}

function updatePlay(G, dt, input) {
  G.time += dt;
  const p = G.player;
  // Oxygen: drains, bubbles refill; at 0 the diver's HP drains.
  const drain = OXYGEN_DRAIN * (1 - 0.2 * (G.relics.kelp || 0)) * (1 + 0.15 * (G.dive - 1) * 0.1);
  G.oxygen -= drain * dt;
  if (G.oxygen <= 30 && !G.lowOxWarned) {
    G.lowOxWarned = true;
    G.audio.lowOxygen();
  }
  if (G.oxygen > 35) G.lowOxWarned = false;
  if (G.oxygen <= 0) {
    G.oxygen = 0;
    G.hurtCd -= dt;
    if (G.hurtCd <= 0) {
      G.hurtCd = 2;
      hurtPlayer(G, 1, 'oxygen', 0);
    }
  }
  G.bubbleT -= dt;
  if (G.bubbleT <= 0) {
    G.bubbleT = G.rng.range(3.5, 5.5);
    spawnBubble(G);
  }
  // Combo decay.
  if (G.combo > 0) {
    G.comboT -= dt * (1 - 0.3 * (G.relics.steady || 0));
    if (G.comboT <= 0) {
      G.combo = 0;
      G.comboT = 0;
    }
  }
  updatePlayer(G, dt, input);
  updateSpawns(G, dt);
  updateEnemies(G, dt);
  updateBoss(G, dt);
  updateBullets(G, dt);
  updatePickups(G, dt);
  updateChests(G, dt);
  updateHazards(G, dt);
  collide(G);
  G.audio.musicTick(G.time);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 30);

  // Dive clear: queue empty, no enemies, no boss.
  if (G.spawnQueue.length === 0 && G.enemies.length === 0 && !G.boss) {
    const perfect = p.hp === p.maxHp && G.lives === 3;
    const bonus = SCORE.clearBase * G.dive + (perfect ? SCORE.perfect : 0);
    G.score += bonus;
    G.audio.diveClear();
    if (G.dive >= MAX_DIVE) {
      // Beat the game: final dive cleared — treat as a win screen.
      G.over = {
        score: G.score, dive: G.dive, kills: G.kills,
        pearls: G.pearlsCollected, chests: G.chestsOpened,
        relics: Object.keys(G.relics).length, won: true,
      };
      if (G.score > G.best) {
        G.best = G.score;
        try { window.localStorage.setItem('abyssal-tide-best', String(G.best)); } catch (e) {}
      }
      G.state = 'over';
      G.stateT = 0;
      return;
    }
    // Relic draft before the next dive.
    rollDraft(G);
    G.state = 'draft';
    G.stateT = 0;
  }
}

export function update(G, dt, input) {
  G.stateT += dt;
  if (input.pressed('m')) G.audio.toggleMute();
  if (G.state === 'menu') {
    if (input.pressed('enter') || input.clicked() || input.pressed(' ')) {
      G.audio.ensure();
      startRun(G);
    }
    return;
  }
  if (G.state === 'banner') {
    if (G.stateT > 1.6 || input.pressed('enter') || input.clicked()) {
      G.state = 'play';
      G.stateT = 0;
    }
    return;
  }
  if (G.state === 'draft') {
    const pick = input.pressed('1') ? 0 : input.pressed('2') ? 1 : input.pressed('3') ? 2 : -1;
    if (pick >= 0 && G.draft[pick]) {
      applyRelic(G, G.draft[pick]);
      G.dive += 1;
      beginDive(G);
      return;
    }
    // Click a draft card.
    if (input.clicked()) {
      const idx = Math.floor((input.mouseX - 130) / 240);
      if (idx >= 0 && idx < 3 && input.mouseY > 250 && input.mouseY < 430 && G.draft[idx]) {
        applyRelic(G, G.draft[idx]);
        G.dive += 1;
        beginDive(G);
      }
    }
    return;
  }
  if (G.state === 'play') {
    if (input.pressed('p') || input.pressed('escape')) {
      G.state = 'pause';
      G.stateT = 0;
      return;
    }
    updatePlay(G, dt, input);
    return;
  }
  if (G.state === 'pause') {
    if (input.pressed('p') || input.pressed('escape') || input.clicked()) {
      G.state = 'play';
      G.stateT = 0;
    }
    return;
  }
  if (G.state === 'over') {
    if ((input.pressed('r') || input.pressed('enter') || input.clicked()) && G.stateT > 0.8) {
      G.audio.ensure();
      startRun(G);
    }
  }
}
