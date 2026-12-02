// ABYSSAL TIDE II — zones: depth palettes, currents, whirlpool, vents.
// Hazards are deterministic per dive (seeded at dive start) and visible:
// current arrows, a spiralling whirlpool, erupting thermal vents.

import { zoneFor, W, H } from './config.js';

export function setupZone(G) {
  const zone = zoneFor(G.dive);
  G.zone = zone;
  // Currents: 1-2 horizontal flow bands.
  G.currents = [];
  const n = G.dive >= 5 ? 2 : 1;
  for (let i = 0; i < n; i += 1) {
    G.currents.push({
      y: G.rng.range(120, H - 120),
      h: G.rng.range(70, 130),
      dir: G.rng.chance(0.5) ? 1 : -1,
      speed: G.rng.range(35, 60 + G.dive * 3),
    });
  }
  // Whirlpool from dive 3: drifts slowly, pulls everything in.
  if (G.dive >= 3) {
    G.whirlpool = {
      x: G.rng.range(200, W - 200), y: G.rng.range(160, H - 160),
      r: 46 + G.dive * 2, vx: G.rng.range(-12, 12), vy: G.rng.range(-10, 10),
      angle: 0,
    };
  } else {
    G.whirlpool = null;
  }
  // Thermal vents in the Abyss: erupting damage columns.
  G.vents = [];
  if (zone.vent) {
    for (let i = 0; i < 2; i += 1) {
      G.vents.push({
        x: G.rng.range(120, W - 120), w: 56,
        cycle: G.rng.range(0, 5), erupting: false,
      });
    }
  }
  // Ambient motes for the background.
  G.motes = [];
  for (let i = 0; i < 46; i += 1) {
    G.motes.push({
      x: G.rng.range(0, W), y: G.rng.range(0, H),
      r: G.rng.range(1, 2.6), s: G.rng.range(6, 22), ph: G.rng.range(0, 6),
    });
  }
}

export function updateHazards(G, dt) {
  const p = G.player;
  // Currents push the diver (and drift enemies slightly).
  for (const c of G.currents) {
    if (p.alive && Math.abs(p.y - c.y) < c.h / 2) {
      p.x += c.dir * c.speed * dt * 0.9;
    }
    for (const e of G.enemies) {
      if (Math.abs(e.y - c.y) < c.h / 2) e.x += c.dir * c.speed * dt * 0.35;
    }
  }
  // Whirlpool: spiral pull + slow churn; core nibbles HP.
  const w = G.whirlpool;
  if (w) {
    w.angle += dt * 2.2;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    if (w.x < 120 || w.x > W - 120) w.vx *= -1;
    if (w.y < 120 || w.y > H - 120) w.vy *= -1;
    const pull = (o, strength) => {
      const dx = w.x - o.x;
      const dy = w.y - o.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < w.r * 3.4 && d > 8) {
        const f = strength * (1 - d / (w.r * 3.4));
        o.x += (dx / d) * f * dt;
        o.y += (dy / d) * f * dt;
        // Tangential swirl.
        o.x += (-dy / d) * f * 0.7 * dt;
        o.y += (dx / d) * f * 0.7 * dt;
      }
    };
    if (p.alive) pull(p, 95);
    for (const e of G.enemies) pull(e, 55);
    if (p.alive) {
      const d = Math.hypot(p.x - w.x, p.y - w.y);
      if (d < w.r * 0.55) G.hurtPlayer(1, 'whirlpool', dt);
    }
  }
  // Thermal vents: 2 s erupting, 3 s calm, on a 5 s cycle.
  for (const v of G.vents) {
    v.cycle += dt;
    if (v.cycle >= 5) v.cycle -= 5;
    v.erupting = v.cycle < 2;
    if (v.erupting && p.alive && Math.abs(p.x - v.x) < v.w / 2 && p.y > H - 190) {
      G.hurtPlayer(1, 'vent', dt);
    }
  }
}
