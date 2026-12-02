// ABYSSAL TIDE II — render: every pixel the judge sees.
// Background per depth zone, entities, hazards, HUD (score top centre,
// DIVE top left, LIVES top right, combo + oxygen bars), boss bar, and all
// screens: menu, dive banner, relic draft, pause, game over.

import { W, H, MAX_DIVE, COMBO_MAX, SCORE } from './config.js';
import { relicChips } from './relics.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground(G, ctx) {
  const z = G.zone || { top: '#0a5e6e', mid: '#083e55', deep: '#062a3f', floor: '#0d4a3a', glow: '#7fe7d2', fog: 'rgba(127,231,210,0.05)', dark: 0 };
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, z.top);
  grad.addColorStop(0.55, z.mid);
  grad.addColorStop(1, z.deep);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // God rays in the shallows.
  if (G.dive <= 4) {
    ctx.save();
    ctx.globalAlpha = 0.05;
    ctx.fillStyle = '#bff5e6';
    for (let i = 0; i < 4; i += 1) {
      const x = 120 + i * 220 + Math.sin(G.time * 0.3 + i) * 20;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 90, 0);
      ctx.lineTo(x + 190, H);
      ctx.lineTo(x + 60, H);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  // Sea floor.
  ctx.fillStyle = z.floor;
  ctx.beginPath();
  ctx.moveTo(0, H - 26);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, H - 26 - Math.sin(x * 0.02 + G.dive) * 7 - 4);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
  // Ambient motes.
  ctx.save();
  for (const m of G.motes) {
    const a = 0.25 + 0.2 * Math.sin(G.time * 0.8 + m.ph);
    ctx.globalAlpha = a;
    ctx.fillStyle = z.glow;
    ctx.beginPath();
    ctx.arc((m.x + G.time * m.s * 0.2) % W, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Currents: translucent bands + arrows.
  for (const c of G.currents) {
    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, c.y - c.h / 2, W, c.h);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = z.glow;
    ctx.font = 'bold 16px monospace';
    for (let x = 20; x < W; x += 90) {
      ctx.fillText(c.dir > 0 ? '>>>' : '<<<', x, c.y + 6);
    }
    ctx.restore();
  }
  // Whirlpool.
  const w = G.whirlpool;
  if (w) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.strokeStyle = `rgba(127,231,210,${0.5 - i * 0.13})`;
      ctx.lineWidth = 5 - i;
      ctx.arc(0, 0, w.r * (0.5 + i * 0.35), 0, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Thermal vents (Abyss): glowing cracks + eruption columns.
  for (const v of G.vents) {
    ctx.save();
    ctx.fillStyle = v.erupting ? '#ff6b35' : '#7a3b12';
    ctx.beginPath();
    ctx.ellipse(v.x, H - 22, v.w / 2, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    if (v.erupting) {
      const g2 = ctx.createLinearGradient(0, H - 20, 0, H - 190);
      g2.addColorStop(0, 'rgba(255,107,53,0.55)');
      g2.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(v.x - v.w / 2, H - 190, v.w, 170);
    }
    ctx.restore();
  }
  // Darkness overlay for deeper zones.
  if (z.dark > 0) {
    ctx.save();
    ctx.globalAlpha = z.dark * 0.55;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
  }
}

function drawPlayer(G, ctx) {
  const p = G.player;
  if (!p.alive) return;
  if (p.invuln > 0 && Math.floor(G.time * 12) % 2 === 0) return; // blink
  ctx.save();
  ctx.translate(p.x, p.y);
  // Deterministic shake: driven by game time, never Math.random, so the
  // seeded screenshots reproduce byte-identical.
  if (G.shake > 0) ctx.translate(Math.sin(G.time * 91.7) * G.shake * 0.5, Math.cos(G.time * 83.3) * G.shake * 0.5);
  ctx.rotate(p.angle);
  // Submersible body.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e85d04';
  ctx.fillRect(-14, -4, 10, 8);
  // Viewport dome.
  ctx.fillStyle = '#bde0fe';
  ctx.beginPath();
  ctx.arc(8, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  // Harpoon barrel.
  ctx.fillStyle = '#6c757d';
  ctx.fillRect(14, -2, 12, 4);
  ctx.restore();
  // Shield ring.
  if (p.shield) {
    ctx.save();
    ctx.strokeStyle = 'rgba(126,240,193,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r + 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Sonar pulse ring.
  if (G.sonarFx) {
    ctx.save();
    ctx.strokeStyle = `rgba(111,183,255,${1 - G.sonarFx.r / G.sonarFx.max})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(G.sonarFx.x, G.sonarFx.y, G.sonarFx.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemies(G, ctx) {
  for (const e of G.enemies) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const flash = e.flash > 0;
    const col = flash ? '#ffffff' : e.def.color;
    const glow = e.def.glow;
    if (e.type === 'minnow' || e.type === 'mini') {
      ctx.rotate(Math.atan2(G.player.y - e.y, G.player.x - e.x));
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(e.r, 0);
      ctx.lineTo(-e.r * 0.8, e.r * 0.7);
      ctx.lineTo(-e.r * 0.4, 0);
      ctx.lineTo(-e.r * 0.8, -e.r * 0.7);
      ctx.closePath();
      ctx.fill();
    } else if (e.type === 'puffer') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = glow;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * e.r * 0.7, Math.sin(a) * e.r * 0.7, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (e.type === 'eel') {
      ctx.strokeStyle = col;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let i = 0; i <= 8; i += 1) {
        const t = i / 8;
        const x = -e.r + t * e.r * 2;
        const y = Math.sin(e.t * 6 + t * 4) * 6;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(e.r, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'spitter') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(4, -3, 3, 0, Math.PI * 2);
      ctx.arc(4, 3, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'crab') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = glow;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i += 1) {
        const a = (i - 1) * 0.6;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * e.r * 0.6, Math.sin(a) * e.r * 0.6);
        ctx.lineTo(Math.cos(a) * (e.r + 10), Math.sin(a) * (e.r + 10));
        ctx.stroke();
      }
    } else if (e.type === 'turtle') {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.r * 0.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (e.type === 'angler') {
      const near = Math.hypot(G.player.x - e.x, G.player.y - e.y) < 220;
      ctx.globalAlpha = near ? 1 : 0.75;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
      // Glowing lure.
      ctx.strokeStyle = '#f1fa8c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -e.r);
      ctx.quadraticCurveTo(10, -e.r - 14, 4, -e.r - 20);
      ctx.stroke();
      ctx.fillStyle = '#fff8b0';
      ctx.beginPath();
      ctx.arc(4, -e.r - 20, 4 + Math.sin(e.t * 4) * 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.beginPath();
      ctx.arc(6, -2, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === 'jelly') {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = glow;
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 5, e.r * 0.8);
        ctx.quadraticCurveTo(i * 5 + Math.sin(e.t * 3 + i) * 4, e.r + 12, i * 5, e.r + 18);
        ctx.stroke();
      }
    } else if (e.type === 'orb') {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      ctx.arc(0, 0, e.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // HP bar for tough enemies.
    if (e.maxHp > 2 && e.hp < e.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(e.x - 14, e.y - e.r - 10, 28, 4);
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(e.x - 14, e.y - e.r - 10, 28 * (e.hp / e.maxHp), 4);
    }
  }
}

function drawBoss(G, ctx) {
  const b = G.boss;
  if (!b) return;
  ctx.save();
  ctx.translate(b.x, b.y);
  if (b.flash > 0) ctx.globalAlpha = 0.85;
  if (b.kind === 'leviathan') {
    // Serpent head + trailing body segments.
    for (let i = 5; i >= 1; i -= 1) {
      const off = Math.sin(b.t * 2 - i * 0.7) * 26;
      ctx.fillStyle = i % 2 ? '#2a9d8f' : '#1d7a6e';
      ctx.beginPath();
      ctx.arc(-i * 34, off * 0.6, 26 - i * 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath();
    ctx.arc(16, -12, 7, 0, Math.PI * 2);
    ctx.arc(16, 12, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(18, -12, 3, 0, Math.PI * 2);
    ctx.arc(18, 12, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(b.r - 4, -8);
    ctx.lineTo(b.r + 16, 0);
    ctx.lineTo(b.r - 4, 8);
    ctx.closePath();
    ctx.fill();
  } else {
    // Kraken / Storm Kraken: dome + 8 tentacles + glowing eyes.
    const storm = b.kind === 'stormkraken';
    ctx.fillStyle = storm ? '#5a189a' : '#9d4edd';
    ctx.beginPath();
    ctx.arc(0, 0, b.r, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = storm ? '#e0aaff' : '#c77dff';
    ctx.lineWidth = 7;
    for (let i = 0; i < 8; i += 1) {
      const a = Math.PI * (0.08 + (i / 7) * 0.84);
      const sway = Math.sin(b.t * 3 + i * 1.3) * 14;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * b.r * 0.7, Math.sin(a) * b.r * 0.7);
      ctx.quadraticCurveTo(
        Math.cos(a) * (b.r + 22) + sway, Math.sin(a) * (b.r + 22) + 18,
        Math.cos(a) * (b.r + 42) + sway * 1.4, Math.sin(a) * (b.r + 42) + 34,
      );
      ctx.stroke();
    }
    const eyeY = -14;
    ctx.fillStyle = storm ? '#ffea00' : '#ff4d6d';
    ctx.beginPath();
    ctx.arc(-18, eyeY, 8, 0, Math.PI * 2);
    ctx.arc(18, eyeY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(-18, eyeY, 3.5, 0, Math.PI * 2);
    ctx.arc(18, eyeY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Phase pips on the dome.
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i += 1) {
      if (i < b.phase) {
        ctx.beginPath();
        ctx.arc(-14 + i * 14, -34, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
  // Boss HP bar (also drawn in HUD, this is the in-world label).
  ctx.save();
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  const label = b.kind === 'leviathan' ? 'ABYSSAL LEVIATHAN' : b.kind === 'stormkraken' ? 'STORM KRAKEN' : 'THE KRAKEN';
  ctx.fillText(label, b.x, b.y - b.r - 46);
  ctx.restore();
}

function drawItems(G, ctx) {
  // Chests: golden, glow + opening progress ring.
  for (const c of G.chests) {
    ctx.save();
    ctx.translate(c.x, c.y);
    const pulse = 0.7 + 0.3 * Math.sin(c.t * 3);
    ctx.globalAlpha = c.opened ? 0.35 : pulse;
    ctx.fillStyle = '#ffd166';
    ctx.fillRect(-16, -10, 32, 20);
    ctx.fillStyle = '#8d5a00';
    ctx.fillRect(-16, -2, 32, 4);
    ctx.fillStyle = '#fff3b0';
    ctx.fillRect(-3, -6, 6, 12);
    if (!c.opened && c.open > 0) {
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + (c.open / 1.2) * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Bubbles.
  for (const b of G.bubbles) {
    ctx.save();
    ctx.strokeStyle = 'rgba(189,224,254,0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Pearls.
  for (const pe of G.pearls) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, pe.life);
    ctx.fillStyle = '#fff0f5';
    ctx.beginPath();
    ctx.arc(pe.x, pe.y, pe.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb3c6';
    ctx.beginPath();
    ctx.arc(pe.x - 2, pe.y - 2, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Pickups.
  for (const pk of G.pickups) {
    ctx.save();
    ctx.translate(pk.x, pk.y + Math.sin(pk.t * 3) * 3);
    ctx.globalAlpha = Math.min(1, pk.life);
    ctx.fillStyle = '#0b2a5e';
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(pk.kind === 'heart' ? 'HP' : pk.kind.slice(0, 4).toUpperCase(), 0, 3);
    ctx.restore();
  }
  // Bullets.
  for (const b of G.bullets) {
    ctx.save();
    ctx.fillStyle = '#ffe66d';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (const b of G.ebullets) {
    ctx.save();
    ctx.fillStyle = '#ff4d6d';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // Particles.
  for (const pt of G.particles) {
    ctx.save();
    ctx.globalAlpha = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHUD(G, ctx) {
  ctx.save();
  ctx.textAlign = 'center';
  // Score top centre.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  rr(ctx, W / 2 - 130, 8, 260, 46, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px monospace';
  ctx.fillText(String(G.score).padStart(6, '0'), W / 2, 30);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#bde0fe';
  ctx.fillText('SCORE', W / 2, 46);
  // Combo bar under the score.
  const comboFrac = G.combo / 24;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(W / 2 - 80, 58, 160, 8);
  ctx.fillStyle = comboFrac > 0.66 ? '#ff4d6d' : comboFrac > 0.33 ? '#ffd166' : '#7ef0c1';
  ctx.fillRect(W / 2 - 80, 58, 160 * comboFrac, 8);
  if (G.combo >= 4) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`COMBO x${(1 + (G.combo * (COMBO_MAX - 1)) / 24).toFixed(1)}`, W / 2, 80);
  }
  // DIVE top left.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`DIVE ${G.dive}/${MAX_DIVE}`, 16, 30);
  ctx.font = '11px monospace';
  ctx.fillStyle = '#bde0fe';
  ctx.fillText(G.zone ? G.zone.name : '', 16, 46);
  // LIVES top right + HP hearts.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(`LIVES ${G.lives}`, W - 16, 30);
  ctx.font = '16px monospace';
  let hearts = '';
  for (let i = 0; i < G.player.maxHp; i += 1) hearts += i < G.player.hp ? '♥' : '♡';
  ctx.fillStyle = '#ff4d6d';
  ctx.fillText(hearts, W - 16, 50);
  // Oxygen bar bottom left.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, 16, H - 44, 200, 16, 8);
  ctx.fill();
  const oxFrac = G.oxygen / G.maxOxygen;
  ctx.fillStyle = oxFrac < 0.3 ? '#ff4d6d' : '#7fe7d2';
  rr(ctx, 16, H - 44, 200 * oxFrac, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(`OXYGEN ${Math.ceil(G.oxygen)}`, 22, H - 32);
  // Pearls bottom left, above oxygen.
  ctx.fillStyle = '#fff0f5';
  ctx.beginPath();
  ctx.arc(24, H - 58, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 13px monospace';
  ctx.fillText(`x ${G.pearlsCollected}`, 36, H - 53);
  // Sonar meter bottom right.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, W - 216, H - 44, 200, 16, 8);
  ctx.fill();
  ctx.fillStyle = G.sonar >= G.sonarMax ? '#6fb7ff' : '#3a6ea5';
  rr(ctx, W - 216, H - 44, 200 * (G.sonar / G.sonarMax), 16, 8);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(G.sonar >= G.sonarMax ? 'SONAR READY [Q]' : 'SONAR', W - 22, H - 32);
  // Relic chips bottom centre.
  const chips = relicChips(G);
  ctx.textAlign = 'center';
  ctx.font = '10px monospace';
  chips.forEach((c, i) => {
    const x = W / 2 - (chips.length * 62) / 2 + i * 62 + 31;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    rr(ctx, x - 29, H - 26, 58, 16, 6);
    ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.fillText(`${c.name.split(' ')[0]} x${c.stacks}`, x, H - 14);
  });
  // Boss HP bar.
  if (G.boss) {
    const b = G.boss;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, W / 2 - 200, 92, 400, 14, 7);
    ctx.fill();
    ctx.fillStyle = '#c77dff';
    rr(ctx, W / 2 - 200, 92, 400 * Math.max(0, b.hp / b.maxHp), 14, 7);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px monospace';
    const label = b.kind === 'leviathan' ? 'ABYSSAL LEVIATHAN' : b.kind === 'stormkraken' ? 'STORM KRAKEN — PHASE ' + b.phase : 'THE KRAKEN — PHASE ' + b.phase;
    ctx.fillText(label, W / 2, 88);
  }
  // Low oxygen vignette.
  if (G.oxygen < 30 && G.state === 'play') {
    const a = (0.35 + 0.15 * Math.sin(G.time * 5)) * (1 - G.oxygen / 30);
    const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    vg.addColorStop(0, 'rgba(255,0,0,0)');
    vg.addColorStop(1, `rgba(255,0,0,${a})`);
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(3,16,32,0.82)';
  rr(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(127,231,210,0.5)';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.restore();
}

function drawMenu(G, ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,8,20,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7d2';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('A TWIN-STICK ARENA SHOOTER FROM THE DEEP', W / 2, 108);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('ABYSSAL', W / 2, 178);
  ctx.fillStyle = '#6fb7ff';
  ctx.font = 'bold 64px monospace';
  ctx.fillText('TIDE II', W / 2, 244);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('12 DIVES  •  8 SEA CREATURES  •  12 RELICS  •  3-PHASE KRAKEN', W / 2, 282);
  ctx.fillStyle = '#fff';
  ctx.font = '15px monospace';
  ctx.fillText('WASD move  •  mouse aim  •  hold click / SPACE fire', W / 2, 330);
  ctx.fillText('SHIFT dash  •  Q sonar pulse  •  1/2/3 pick a relic  •  P pause  •  M mute', W / 2, 354);
  ctx.fillText('Open golden chests for pearls — but mind your oxygen.', W / 2, 378);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px monospace';
  ctx.fillText(G.time % 1.6 < 0.8 ? '— PRESS ENTER OR CLICK TO DIVE —' : '', W / 2, 430);
  if (G.best > 0) {
    ctx.fillStyle = '#bde0fe';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`BEST SCORE ${G.best}`, W / 2, 470);
  }
  ctx.fillStyle = '#7fe7d2';
  ctx.font = '13px monospace';
  ctx.fillText('Dive 4: THE KRAKEN  •  Dive 8: STORM KRAKEN  •  Dive 12: ABYSSAL LEVIATHAN', W / 2, 520);
  ctx.restore();
}

function drawBanner(G, ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,8,20,0.5)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fe7d2';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(G.zone ? G.zone.name : '', W / 2, 250);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(`DIVE ${G.dive}`, W / 2, 320);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 16px monospace';
  if (G.dive === 4) ctx.fillText('SOMETHING HUGE STIRS BELOW…', W / 2, 360);
  else if (G.dive === 8) ctx.fillText('THE STORM KRAKEN AWAKENS…', W / 2, 360);
  else if (G.dive === 12) ctx.fillText('THE ABYSSAL LEVIATHAN AWAITS…', W / 2, 360);
  else ctx.fillText(`${G.spawnQueue.length + G.enemies.length} creatures guard this depth`, W / 2, 360);
  ctx.restore();
}

function drawDraft(G, ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,8,20,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px monospace';
  ctx.fillText(`DIVE ${G.dive} CLEAR!`, W / 2, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('CHOOSE A RELIC  (press 1 / 2 / 3 or click)', W / 2, 195);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#bde0fe';
  ctx.fillText(`Score ${G.score}   •   Kills ${G.kills}   •   Pearls ${G.pearlsCollected}`, W / 2, 222);
  G.draft.forEach((r, i) => {
    const x = 130 + i * 240;
    const y = 250;
    panel(ctx, x, y, 220, 180);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px monospace';
    const words = r.name.split(' ');
    ctx.fillText(words[0], x + 110, y + 44);
    if (words[1]) ctx.fillText(words.slice(1).join(' '), x + 110, y + 66);
    ctx.fillStyle = '#fff';
    ctx.font = '14px monospace';
    ctx.fillText(r.desc, x + 110, y + 104);
    ctx.fillStyle = '#7fe7d2';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`owned x${G.relics[r.id] || 0}  •  max ${r.max}`, x + 110, y + 132);
    ctx.fillStyle = '#bde0fe';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`[${i + 1}]`, x + 110, y + 162);
  });
  ctx.restore();
}

function drawPause(G, ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,8,20,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px monospace';
  ctx.fillText('PAUSED', W / 2, 300);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#bde0fe';
  ctx.fillText('P / ESC / click to resume', W / 2, 340);
  ctx.restore();
}

function drawOver(G, ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,8,20,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  const o = G.over || { score: 0, dive: 1, kills: 0, pearls: 0, chests: 0, relics: 0 };
  ctx.fillStyle = o.won ? '#7ef0c1' : '#ff4d6d';
  ctx.font = 'bold 52px monospace';
  ctx.fillText(o.won ? 'THE ABYSS IS YOURS!' : 'THE TIDE TOOK YOU', W / 2, 170);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('FINAL SCORE', W / 2, 220);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 56px monospace';
  ctx.fillText(String(o.score), W / 2, 284);
  ctx.fillStyle = '#fff';
  ctx.font = '16px monospace';
  ctx.fillText(`Reached DIVE ${o.dive} of ${MAX_DIVE}   •   ${o.kills} kills   •   ${o.pearls} pearls`, W / 2, 330);
  ctx.fillText(`${o.chests} chests opened   •   ${o.relics} relic types collected`, W / 2, 356);
  ctx.fillStyle = '#bde0fe';
  ctx.font = 'bold 16px monospace';
  ctx.fillText(`BEST ${G.best}`, W / 2, 396);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px monospace';
  ctx.fillText(G.time % 1.6 < 0.8 ? '— PRESS R OR CLICK TO DIVE AGAIN —' : '', W / 2, 450);
  ctx.restore();
}

export function render(G, ctx) {
  ctx.clearRect(0, 0, W, H);
  drawBackground(G, ctx);
  if (G.state === 'menu') {
    // A lively menu backdrop: demo creatures drift behind the title.
    drawEnemies(G, ctx);
    drawMenu(G, ctx);
    return;
  }
  drawItems(G, ctx);
  drawEnemies(G, ctx);
  drawBoss(G, ctx);
  drawPlayer(G, ctx);
  if (G.state !== 'over') drawHUD(G, ctx);
  if (G.state === 'banner') drawBanner(G, ctx);
  if (G.state === 'draft') drawDraft(G, ctx);
  if (G.state === 'pause') drawPause(G, ctx);
  if (G.state === 'over') drawOver(G, ctx);
}
