// ABYSSAL TIDE II — entities: player, bullets, enemies, pickups, chests,
// bubbles, pearls, particles. Pure update functions over the shared state G.
// Spawning uses G.rng only, so replays are deterministic.

import { ENEMIES, PLAYER, PICKUPS, SCORE, W, H } from './config.js';

export function makePlayer() {
  return {
    x: W / 2, y: H / 2, vx: 0, vy: 0, angle: 0, r: PLAYER.r,
    hp: PLAYER.hp, maxHp: PLAYER.hp, fireCd: 0, dashCd: 0, dashT: 0,
    invuln: 0, shield: false, shellUsed: false,
    rapidT: 0, spreadT: 0, magnetT: 0,
    alive: true,
  };
}

export function spawnEnemy(G, type, x, y) {
  const def = ENEMIES[type];
  const e = {
    type, def, x, y, vx: 0, vy: 0, r: def.r,
    hp: def.hp, maxHp: def.hp, t: G.rng.range(0, Math.PI * 2),
    shootT: G.rng.range(1, def.shootCd || 2),
    lungeT: 0, lunging: 0, lx: 0, ly: 0,
    slowT: 0, flash: 0, phase: G.rng.range(0, Math.PI * 2),
  };
  G.enemies.push(e);
  return e;
}

export function spawnOrb(G, x, y) {
  G.enemies.push({
    type: 'orb', def: { hp: 1, speed: 55, r: 8, score: 10, behaviour: 'drift', color: '#ff5d8f', glow: '#f72585' },
    x, y, vx: G.rng.range(-40, 40), vy: G.rng.range(-40, 40), r: 8,
    hp: 1, maxHp: 1, t: 0, shootT: 0, lungeT: 0, lunging: 0, lx: 0, ly: 0,
    slowT: 0, flash: 0, phase: 0, life: 6,
  });
}

export function spawnMini(G, x, y) {
  G.enemies.push({
    type: 'mini', def: { hp: 1, speed: 170, r: 8, score: 25, behaviour: 'chase', color: '#ff9f1c', glow: '#ff6b35' },
    x, y, vx: 0, vy: 0, r: 8,
    hp: 1, maxHp: 1, t: 0, shootT: 0, lungeT: 0, lunging: 0, lx: 0, ly: 0,
    slowT: 0, flash: 0, phase: 0,
  });
}

export function spawnPickup(G, x, y, kind) {
  const k = kind || G.rng.pick(Object.keys(PICKUPS));
  G.pickups.push({ kind: k, x, y, vx: G.rng.range(-20, 20), vy: G.rng.range(-30, -10), t: 0, life: 12 });
}

export function spawnChest(G) {
  const p = G.player;
  let x = 0;
  let y = 0;
  for (let i = 0; i < 12; i += 1) {
    x = G.rng.range(70, W - 70);
    y = G.rng.range(70, H - 70);
    if (Math.hypot(x - p.x, y - p.y) > 260) break;
  }
  G.chests.push({ x, y, open: 0, opened: false, t: G.rng.range(0, 6) });
}

export function spawnBubble(G) {
  G.bubbles.push({
    x: G.rng.range(40, W - 40), y: H + 12,
    vy: -G.rng.range(28, 52), r: G.rng.range(7, 12), t: 0,
  });
}

export function spawnPearl(G, x, y) {
  const a = G.rng.angle();
  G.pearls.push({
    x, y, vx: Math.cos(a) * G.rng.range(40, 130), vy: Math.sin(a) * G.rng.range(40, 130),
    t: 0, life: 9, r: 6,
  });
}

export function burst(G, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = G.rng.angle();
    const s = G.rng.range(speed * 0.3, speed);
    G.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      t: 0, life: G.rng.range(0.3, 0.8), color, r: G.rng.range(2, 4.5),
    });
  }
}

export function fireBullet(G, x, y, angle, friendly, dmg, speed) {
  const list = friendly ? G.bullets : G.ebullets;
  list.push({
    x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    r: friendly ? 4 : 5, dmg, friendly, t: 0, life: 2.2, pierce: 0,
  });
}

// --- player update: movement, dash, firing, sonar -------------------------
export function updatePlayer(G, dt, input) {
  const p = G.player;
  if (!p.alive) return;
  const mv = input.moveVec();
  const dashing = p.dashT > 0;
  const speed = dashing ? PLAYER.dashSpeed : PLAYER.maxSpeed;
  p.vx += mv.x * PLAYER.accel * dt;
  p.vy += mv.y * PLAYER.accel * dt;
  p.vx *= Math.pow(PLAYER.drag, dt * 60);
  p.vy *= Math.pow(PLAYER.drag, dt * 60);
  const sp = Math.hypot(p.vx, p.vy);
  if (sp > speed) {
    p.vx = (p.vx / sp) * speed;
    p.vy = (p.vy / sp) * speed;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = Math.max(p.r + 6, Math.min(W - p.r - 6, p.x));
  p.y = Math.max(p.r + 6, Math.min(H - p.r - 6, p.y));
  p.angle = input.aimAngle(p.x, p.y);
  if (p.fireCd > 0) p.fireCd -= dt;
  if (p.dashCd > 0) p.dashCd -= dt;
  if (p.dashT > 0) p.dashT -= dt;
  if (p.invuln > 0) p.invuln -= dt;
  if (p.rapidT > 0) p.rapidT -= dt;
  if (p.spreadT > 0) p.spreadT -= dt;
  if (p.magnetT > 0) p.magnetT -= dt;

  const dashMax = 2.2 * (1 - 0.25 * (G.relics.dash || 0));
  if ((input.pressed('shift') || input.pressed(' ')) && p.dashCd <= 0 && (mv.x !== 0 || mv.y !== 0)) {
    p.dashT = PLAYER.dashTime;
    p.dashCd = dashMax;
    p.vx = mv.x * PLAYER.dashSpeed;
    p.vy = mv.y * PLAYER.dashSpeed;
    G.audio.dash();
    burst(G, p.x, p.y, '#7fe7d2', 8, 120);
  }

  const firing = input.mouseDown || input.down(' ');
  if (firing && p.fireCd <= 0) {
    const rate = PLAYER.fireCd * (p.rapidT > 0 ? 0.6 : 1) * Math.pow(0.85, G.relics.rapid || 0);
    p.fireCd = rate;
    const shots = 1 + (G.relics.multi || 0) + (p.spreadT > 0 ? 2 : 0);
    const dmg = PLAYER.bulletDmg * (1 + 0.25 * (G.relics.harpoon || 0));
    for (let i = 0; i < shots; i += 1) {
      const off = (i - (shots - 1) / 2) * 0.14;
      const b = fireBullet(G, p.x + Math.cos(p.angle) * 18, p.y + Math.sin(p.angle) * 18,
        p.angle + off, true, dmg, PLAYER.bulletSpeed);
      if (b) {
        const last = G.bullets[G.bullets.length - 1];
        last.pierce = G.relics.pierce || 0;
      }
    }
    G.audio.shoot();
  }

  // Sonar pulse: Q or E when the meter is full.
  if ((input.pressed('q') || input.pressed('e')) && G.sonar >= G.sonarMax) {
    G.sonar = 0;
    const power = 25 * (1 + 0.4 * (G.relics.sonar || 0));
    const radius = 260;
    G.sonarFx = { x: p.x, y: p.y, r: 0, max: radius, t: 0 };
    for (const e of G.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) < radius) {
        e.hp -= power;
        e.slowT = 2;
        e.flash = 0.2;
      }
    }
    if (G.boss && Math.hypot(G.boss.x - p.x, G.boss.y - p.y) < radius + G.boss.r) {
      G.boss.hp -= power;
      G.boss.flash = 0.2;
    }
    G.audio.sonar();
    burst(G, p.x, p.y, '#6fb7ff', 24, 200);
  }
}

// --- enemy update ----------------------------------------------------------
export function updateEnemies(G, dt) {
  const p = G.player;
  for (const e of G.enemies) {
    e.t += dt;
    if (e.flash > 0) e.flash -= dt;
    if (e.slowT > 0) e.slowT -= dt;
    const slow = e.slowT > 0 ? 0.45 : 1;
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const def = e.def;
    const sp = def.speed * slow;

    if (e.type === 'orb') {
      e.life -= dt;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (def.behaviour === 'chase') {
      e.vx = (dx / dist) * sp;
      e.vy = (dy / dist) * sp;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (def.behaviour === 'drift') {
      e.x += Math.cos(e.phase + e.t * 0.7) * sp * 0.6 * dt;
      e.y += Math.sin(e.phase * 1.3 + e.t * 0.5) * sp * 0.6 * dt;
      e.x += (dx / dist) * sp * 0.25 * dt;
      e.y += (dy / dist) * sp * 0.25 * dt;
    } else if (def.behaviour === 'sine') {
      const nx = dx / dist;
      const ny = dy / dist;
      const px = -ny;
      const py = nx;
      const wob = Math.sin(e.t * 5) * 0.8;
      e.vx = (nx + px * wob) * sp;
      e.vy = (ny + py * wob) * sp;
      e.x += e.vx * dt;
      e.y += e.vy * dt;
    } else if (def.behaviour === 'shoot') {
      if (dist > 240) {
        e.x += (dx / dist) * sp * dt;
        e.y += (dy / dist) * sp * dt;
      } else if (dist < 150) {
        e.x -= (dx / dist) * sp * 0.6 * dt;
        e.y -= (dy / dist) * sp * 0.6 * dt;
      }
      e.shootT -= dt;
      if (e.shootT <= 0 && p.alive) {
        e.shootT = def.shootCd;
        const a = Math.atan2(dy, dx);
        fireBullet(G, e.x, e.y, a, false, 1, 170);
        burst(G, e.x, e.y, def.glow, 4, 60);
      }
    } else if (def.behaviour === 'split' || def.behaviour === 'tank') {
      e.x += (dx / dist) * sp * dt;
      e.y += (dy / dist) * sp * dt;
    } else if (def.behaviour === 'lunge') {
      // Anglerfish: drifts dimly until the diver comes close, then lunges.
      if (e.lunging > 0) {
        e.lunging -= dt;
        e.x += e.lx * dt;
        e.y += e.ly * dt;
      } else {
        e.x += Math.cos(e.phase + e.t * 0.4) * sp * 0.4 * dt;
        e.y += Math.sin(e.phase + e.t * 0.3) * sp * 0.4 * dt;
        e.lungeT -= dt;
        if (dist < def.lungeRange && e.lungeT <= 0) {
          e.lunging = 0.5;
          e.lungeT = def.lungeCd;
          e.lx = (dx / dist) * 330;
          e.ly = (dy / dist) * 330;
          burst(G, e.x, e.y, def.glow, 6, 90);
        }
      }
    } else if (def.behaviour === 'pulse') {
      // Jellyfish: slow drift, rhythmic pulse that speeds it in bursts.
      const pulse = 0.6 + 0.6 * Math.sin(e.t * 2.4);
      e.x += (dx / dist) * sp * (0.4 + pulse) * dt;
      e.y += Math.sin(e.t * 1.1 + e.phase) * sp * 0.5 * dt;
      e.r = def.r * (1 + 0.18 * Math.sin(e.t * 2.4));
    }
    e.x = Math.max(e.r, Math.min(W - e.r, e.x));
    e.y = Math.max(e.r, Math.min(H - e.r, e.y));
  }
  // Expired sting orbs fade out.
  G.enemies = G.enemies.filter((e) => !(e.type === 'orb' && e.life <= 0));
}

export function updateBullets(G, dt) {
  for (const b of G.bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t += dt;
  }
  for (const b of G.ebullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.t += dt;
  }
  const inBounds = (b) => b.t < b.life && b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20;
  G.bullets = G.bullets.filter(inBounds);
  G.ebullets = G.ebullets.filter(inBounds);
}

export function updatePickups(G, dt) {
  const p = G.player;
  const magnetR = 70 * (1 + 0.6 * (G.relics.magnet || 0)) * (p.magnetT > 0 ? 2.2 : 1);
  for (const pk of G.pickups) {
    pk.t += dt;
    pk.life -= dt;
    const dx = p.x - pk.x;
    const dy = p.y - pk.y;
    const d = Math.hypot(dx, dy);
    if (p.alive && d < magnetR) {
      pk.x += (dx / d) * 260 * dt;
      pk.y += (dy / d) * 260 * dt;
    } else {
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      pk.vx *= 0.98;
      pk.vy *= 0.98;
    }
  }
  G.pickups = G.pickups.filter((pk) => pk.life > 0);
  for (const b of G.bubbles) {
    b.t += dt;
    b.y += b.vy * dt;
    b.x += Math.sin(b.t * 2) * 12 * dt;
  }
  G.bubbles = G.bubbles.filter((b) => b.y > -20);
  for (const pe of G.pearls) {
    pe.t += dt;
    pe.life -= dt;
    const dx = p.x - pe.x;
    const dy = p.y - pe.y;
    const d = Math.hypot(dx, dy) || 1;
    if (p.alive && d < magnetR) {
      pe.x += (dx / d) * 300 * dt;
      pe.y += (dy / d) * 300 * dt;
    } else {
      pe.x += pe.vx * dt;
      pe.y += pe.vy * dt;
      pe.vx *= 0.94;
      pe.vy *= 0.94;
    }
  }
  G.pearls = G.pearls.filter((pe) => pe.life > 0);
  for (const pt of G.particles) {
    pt.t += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 0.96;
    pt.vy *= 0.96;
  }
  G.particles = G.particles.filter((pt) => pt.t < pt.life);
  if (G.sonarFx) {
    G.sonarFx.t += dt;
    G.sonarFx.r += 900 * dt;
    if (G.sonarFx.r >= G.sonarFx.max) G.sonarFx = null;
  }
}

// Chest opening: stand close for 1.2 s — pearls + score burst.
export function updateChests(G, dt) {
  const p = G.player;
  for (const c of G.chests) {
    c.t += dt;
    if (c.opened) continue;
    const d = Math.hypot(p.x - c.x, p.y - c.y);
    if (p.alive && d < 52) {
      c.open += dt;
      if (c.open >= 1.2) {
        c.opened = true;
        for (let i = 0; i < 8; i += 1) spawnPearl(G, c.x, c.y);
        G.score += SCORE.chest;
        G.audio.chest();
        burst(G, c.x, c.y, '#ffd166', 20, 180);
      }
    } else {
      c.open = Math.max(0, c.open - dt * 2);
    }
  }
}
