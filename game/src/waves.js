// ABYSSAL TIDE II — waves: dive spawning + bosses.
// Regular dives spawn a fixed count from the dive pool, trickling in over
// time. Boss dives (4, 8, 12) open with the boss plus a small escort.
// Kraken: 3 phases (radial ink -> minion spawn + ink clouds -> enrage).
// Storm Kraken (dive 8): faster, spawns eels, tighter radials.
// Leviathan (dive 12): a serpent that charges in sine sweeps and spawns eels.

import { divePool, diveCount, isBossDive, bossKind, W, H } from './config.js';
import { spawnEnemy, fireBullet, burst } from './entities.js';

export function startDive(G) {
  G.spawnQueue = [];
  G.spawnT = 0;
  const n = diveCount(G.dive);
  const pool = divePool(G.dive);
  for (let i = 0; i < n; i += 1) {
    G.spawnQueue.push(G.rng.pick(pool));
  }
  G.spawnQueue = G.rng.shuffle(G.spawnQueue);
  G.boss = null;
  if (isBossDive(G.dive)) {
    spawnBoss(G, bossKind(G.dive));
    // A small escort so the arena is never empty while the boss looms.
    for (let i = 0; i < 3; i += 1) G.spawnQueue.push('minnow');
  }
  // Treasure: 1 chest per dive, 2 from dive 6.
  const chests = G.dive >= 6 ? 2 : 1;
  for (let i = 0; i < chests; i += 1) {
    // spawnChest is in entities.js; called from game.js to avoid a cycle.
    G._chestSpawns = (G._chestSpawns || 0) + 1;
  }
}

export function spawnBoss(G, kind) {
  const base = { kind, x: W / 2, y: 130, vx: 0, vy: 0, t: 0, fireT: 2, phase: 1, flash: 0, roarT: 0 };
  if (kind === 'leviathan') {
    G.boss = { ...base, hp: 150, maxHp: 150, r: 42, score: 8000 };
  } else if (kind === 'stormkraken') {
    G.boss = { ...base, hp: 110, maxHp: 110, r: 58, score: 6500 };
  } else {
    G.boss = { ...base, hp: 90, maxHp: 90, r: 54, score: 5000 };
  }
  G.audio.bossRoar();
  burst(G, G.boss.x, G.boss.y, '#c77dff', 30, 220);
}

function edgeSpawn(G, type) {
  const side = G.rng.int(0, 3);
  let x = 0;
  let y = 0;
  if (side === 0) { x = G.rng.range(40, W - 40); y = 30; }
  if (side === 1) { x = G.rng.range(40, W - 40); y = H - 30; }
  if (side === 2) { x = 30; y = G.rng.range(40, H - 40); }
  if (side === 3) { x = W - 30; y = G.rng.range(40, H - 40); }
  spawnEnemy(G, type, x, y);
}

export function updateSpawns(G, dt) {
  if (G.spawnQueue.length === 0) return;
  G.spawnT -= dt;
  if (G.spawnT <= 0) {
    G.spawnT = Math.max(0.35, 1.1 - G.dive * 0.05);
    const type = G.spawnQueue.shift();
    edgeSpawn(G, type);
  }
}

function bossRadial(G, count, speed, offset) {
  const b = G.boss;
  for (let i = 0; i < count; i += 1) {
    const a = offset + (i / count) * Math.PI * 2;
    fireBullet(G, b.x, b.y, a, false, 1, speed);
  }
}

export function updateBoss(G, dt) {
  const b = G.boss;
  if (!b) return;
  const p = G.player;
  b.t += dt;
  if (b.flash > 0) b.flash -= dt;
  const frac = b.hp / b.maxHp;
  const newPhase = frac <= 0.33 ? 3 : frac <= 0.66 ? 2 : 1;
  if (newPhase !== b.phase) {
    b.phase = newPhase;
    G.audio.bossRoar();
    burst(G, b.x, b.y, '#ff4d6d', 26, 240);
    if (b.kind === 'kraken' || b.kind === 'stormkraken') {
      // Phase change shakes loose a ring of ink.
      bossRadial(G, 10, 150, G.rng.angle());
    }
  }

  if (b.kind === 'leviathan') {
    // Serpent: sine sweeps across the arena, then a telegraphed charge.
    const sweep = Math.sin(b.t * 0.9) * (W / 2 - 90);
    const targetX = W / 2 + sweep;
    const targetY = 150 + Math.sin(b.t * 1.7) * 70;
    b.x += (targetX - b.x) * 0.9 * dt;
    b.y += (targetY - b.y) * 0.9 * dt;
    b.fireT -= dt;
    if (b.fireT <= 0) {
      b.fireT = b.phase === 3 ? 1.4 : 2.0;
      const a = Math.atan2(p.y - b.y, p.x - b.x);
      fireBullet(G, b.x, b.y, a, false, 1, 200);
      fireBullet(G, b.x, b.y, a + 0.35, false, 1, 200);
      fireBullet(G, b.x, b.y, a - 0.35, false, 1, 200);
      if (b.phase >= 2 && G.enemies.length < 10) {
        edgeSpawn(G, 'eel');
      }
    }
    // Charge telegraph: every 7 s the serpent lunges at the diver.
    if (Math.floor(b.t) % 7 === 0 && b.t - Math.floor(b.t) < dt) {
      b.charge = { x: p.x, y: p.y, t: 0.9 };
      G.audio.bossRoar();
    }
    if (b.charge) {
      b.charge.t -= dt;
      const dx = b.charge.x - b.x;
      const dy = b.charge.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      b.x += (dx / d) * 420 * dt;
      b.y += (dy / d) * 420 * dt;
      if (b.charge.t <= 0) b.charge = null;
    }
    return;
  }

  // Kraken / Storm Kraken: hovers near the top, drifts side to side.
  const speedMul = b.kind === 'stormkraken' ? 1.5 : 1;
  const drift = Math.sin(b.t * (0.7 * speedMul)) * (W / 2 - 110);
  b.x += (W / 2 + drift - b.x) * 1.4 * dt;
  b.y = 120 + Math.sin(b.t * 1.3) * 26;
  b.fireT -= dt;
  if (b.fireT <= 0) {
    if (b.phase === 1) {
      b.fireT = b.kind === 'stormkraken' ? 1.5 : 1.9;
      bossRadial(G, 8, 165, b.t);
    } else if (b.phase === 2) {
      b.fireT = 2.4;
      bossRadial(G, 6, 150, b.t * 1.7);
      const minion = b.kind === 'stormkraken' ? 'eel' : 'minnow';
      if (G.enemies.length < 8) edgeSpawn(G, minion);
      if (G.enemies.length < 8) edgeSpawn(G, minion);
    } else {
      b.fireT = 1.1;
      bossRadial(G, 12, 185, b.t * 2.3);
      if (G.whirlpool) {
        G.whirlpool.x += (b.x - G.whirlpool.x) * 0.5 * dt;
        G.whirlpool.y += (b.y + 120 - G.whirlpool.y) * 0.5 * dt;
      }
    }
  }
  // Tentacle swipe: a slow, wide melee arc when the diver gets close.
  const d = Math.hypot(p.x - b.x, p.y - b.y);
  if (p.alive && d < b.r + 46) {
    G.hurtPlayer(1, 'tentacle', dt);
  }
}
