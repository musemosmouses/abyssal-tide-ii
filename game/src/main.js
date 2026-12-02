// ABYSSAL TIDE II — main: bootstrap, fixed-step loop, shot mode.
// Shot mode (?shot=menu|play|boss|over&seed=N) runs a scripted, seeded
// simulation synchronously and renders one frame — that is how the four
// screenshots are produced, byte-identical every time.

import { createGame, update, startRun, beginDive } from './game.js';
import { render } from './render.js';
import { Input } from './input.js';
import { spawnEnemy } from './entities.js';
import { W, H, SEED } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input();
input.attach(canvas);

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || SEED);
const G = createGame(seed);
window.__game = G;

const DT = 1 / 60;

// Autopilot: steers the diver toward the nearest threat, keeps a firing
// lane, flees the whirlpool, and picks the first relic in a draft.
function pilot(G, input) {
  const p = G.player;
  input.keys.clear();
  input.mouseDown = true;
  if (G.state === 'draft') {
    input._pressed.add('1');
    return;
  }
  if (G.state !== 'play') return;
  let tx = p.x;
  let ty = p.y;
  let target = G.boss;
  if (!target) {
    let best = Infinity;
    for (const e of G.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < best) {
        best = d;
        target = e;
      }
    }
  }
  if (!target && G.chests.length > 0 && !G.chests[0].opened) {
    target = G.chests[0];
  }
  if (target) {
    tx = target.x;
    ty = target.y;
    input.mouseX = target.x;
    input.mouseY = target.y;
  }
  let mx = 0;
  let my = 0;
  if (target) {
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    // Hold ~210 range, strafe sideways so the shot stays readable.
    const want = d > 230 ? 1 : d < 130 ? -1 : 0;
    mx = (dx / d) * want + (-dy / d) * Math.sin(G.time * 1.7) * 0.7;
    my = (dy / d) * want + (dx / d) * Math.sin(G.time * 1.7) * 0.7;
  }
  // Flee the whirlpool core.
  if (G.whirlpool) {
    const w = G.whirlpool;
    const dx = p.x - w.x;
    const dy = p.y - w.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 170) {
      mx += (dx / d) * 1.6;
      my += (dy / d) * 1.6;
    }
  }
  // Flee erupting vents.
  for (const v of G.vents) {
    if (v.erupting && Math.abs(p.x - v.x) < 70 && p.y > H - 200) {
      my -= 1.4;
    }
  }
  const m = Math.hypot(mx, my) || 1;
  mx /= m;
  my /= m;
  if (mx > 0.35) input.keys.add('d');
  if (mx < -0.35) input.keys.add('a');
  if (my > 0.35) input.keys.add('s');
  if (my < -0.35) input.keys.add('w');
  // Sonar the moment it is ready.
  if (G.sonar >= G.sonarMax) input._pressed.add('q');
}

function step(n) {
  for (let i = 0; i < n; i += 1) {
    pilot(G, input);
    update(G, DT, input);
    input.endFrame();
  }
}

function runShot(kind) {
  if (kind === 'menu') {
    // Demo creatures drifting behind the title.
    const types = ['minnow', 'eel', 'puffer', 'jelly', 'angler', 'crab'];
    types.forEach((t, i) => {
      spawnEnemy(G, t, 120 + i * 140, 420 + (i % 2) * 90);
    });
    G.zone = { top: '#0a5e6e', mid: '#083e55', deep: '#062a3f', floor: '#0d4a3a', glow: '#7fe7d2', fog: 'rgba(127,231,210,0.05)', dark: 0 };
    G.time = 3;
    render(G, ctx);
    return;
  }
  if (kind === 'play') {
    // Dive 3: a dozen creatures + whirlpool, captured mid-fight. The
    // autopilot clears the trickle fast, so a few extra creatures are
    // staged in (real entities, real state) for a dense action frame.
    startRun(G);
    G.dive = 3;
    beginDive(G);
    step(100); // through the banner
    step(300); // ~5 s of combat
    const stage = ['minnow', 'eel', 'puffer', 'spitter', 'jelly', 'angler'];
    stage.forEach((t, i) => {
      spawnEnemy(G, t, 140 + i * 120, 130 + (i % 3) * 130);
    });
    render(G, ctx);
    return;
  }
  if (kind === 'boss') {
    startRun(G);
    G.dive = 4;
    beginDive(G);
    step(100); // banner
    step(480); // ~8 s of Kraken fight
    render(G, ctx);
    return;
  }
  if (kind === 'over') {
    startRun(G);
    step(100);
    step(300); // fight a while first, so the final score is a real run
    // No firing, no movement: a swarm dropped on the diver ends the run.
    G.lives = 1;
    G.player.hp = 1;
    G.player.invuln = 0;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      spawnEnemy(G, 'minnow', G.player.x + Math.cos(a) * 60, G.player.y + Math.sin(a) * 60);
    }
    for (let i = 0; i < 2400 && G.state !== 'over'; i += 1) {
      input.keys.clear();
      input.mouseDown = false;
      update(G, DT, input);
      input.endFrame();
    }
    G.time = 3;
    render(G, ctx);
    return;
  }
  render(G, ctx);
}

if (shot) {
  document.title = `ABYSSAL TIDE II — shot ${shot}`;
  runShot(shot);
  window.__shotDone = true;
} else {
  // Live loop: fixed-step accumulator, render every animation frame.
  let acc = 0;
  let last = performance.now();
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= DT) {
      update(G, DT, input);
      input.endFrame();
      acc -= DT;
    }
    render(G, ctx);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
