// ABYSSAL TIDE II — config: constants, dive table, enemies, relics, scoring.
// One job: every tunable number of the game lives here, nowhere else.

export const W = 960;
export const H = 640;
export const SEED = 777;
export const MAX_DIVE = 12;
export const COMBO_MAX = 8;
export const COMBO_WINDOW = 3.2; // seconds before the combo meter drains
export const EXTRA_LIFE_EVERY = 25000;
export const OXYGEN_DRAIN = 1.1; // per second at rest
export const OXYGEN_MAX = 100;

// Depth zones: palette + hazard unlocks per block of 4 dives.
export const ZONES = [
  {
    name: 'SUNLIT SHALLOWS', sub: 'Dives 1-4',
    top: '#0a5e6e', mid: '#083e55', deep: '#062a3f',
    floor: '#0d4a3a', glow: '#7fe7d2', fog: 'rgba(127,231,210,0.05)',
    vent: false, dark: 0,
  },
  {
    name: 'TWILIGHT DEEP', sub: 'Dives 5-8',
    top: '#0b2a5e', mid: '#081a3d', deep: '#050f28',
    floor: '#0a2e4a', glow: '#6fb7ff', fog: 'rgba(111,183,255,0.06)',
    vent: false, dark: 0.25,
  },
  {
    name: 'THE ABYSS', sub: 'Dives 9-12',
    top: '#0a0a24', mid: '#060614', deep: '#020208',
    floor: '#0d0d2a', glow: '#b78cff', fog: 'rgba(183,140,255,0.07)',
    vent: true, dark: 0.5,
  },
];

export function zoneFor(dive) {
  return ZONES[Math.min(2, Math.floor((dive - 1) / 4))];
}

// Enemy roster: 8 creatures. behaviour: chase | drift | sine | shoot | split |
// tank | lunge | pulse.  burst = bullets fired on death (puffer), orbs = sting
// orbs released on death (jelly), split = minis spawned on death (crab).
export const ENEMIES = {
  minnow: { hp: 1, speed: 95, r: 12, score: 50, behaviour: 'chase', color: '#ffd166', glow: '#ff9f1c' },
  puffer: { hp: 2, speed: 46, r: 16, score: 100, behaviour: 'drift', color: '#ff8fa3', glow: '#ff4d6d', burst: 3 },
  eel: { hp: 1, speed: 150, r: 10, score: 80, behaviour: 'sine', color: '#7ef0c1', glow: '#2ec4b6' },
  spitter: { hp: 2, speed: 55, r: 14, score: 120, behaviour: 'shoot', color: '#c77dff', glow: '#9d4edd', shootCd: 2.2 },
  crab: { hp: 4, speed: 42, r: 20, score: 150, behaviour: 'split', color: '#ff6b35', glow: '#e85d04', split: 2 },
  turtle: { hp: 8, speed: 28, r: 26, score: 200, behaviour: 'tank', color: '#90be6d', glow: '#43aa8b' },
  angler: { hp: 3, speed: 62, r: 15, score: 180, behaviour: 'lunge', color: '#f1fa8c', glow: '#e9c46a', lungeRange: 190, lungeCd: 3.0 },
  jelly: { hp: 2, speed: 36, r: 16, score: 140, behaviour: 'pulse', color: '#f72585', glow: '#ff5d8f', orbs: 3 },
};

// Dive composition: how many of each creature per dive (weights, not exact
// counts — the spawner draws from the unlocked pool). Boss dives add a boss.
export function divePool(dive) {
  const pool = ['minnow', 'minnow', 'eel'];
  if (dive >= 2) pool.push('puffer', 'puffer');
  if (dive >= 3) pool.push('spitter', 'eel');
  if (dive >= 4) pool.push('crab');
  if (dive >= 5) pool.push('turtle', 'spitter');
  if (dive >= 6) pool.push('angler', 'angler');
  if (dive >= 7) pool.push('jelly', 'puffer');
  if (dive >= 8) pool.push('crab', 'turtle');
  if (dive >= 9) pool.push('angler', 'jelly');
  if (dive >= 10) pool.push('turtle', 'spitter', 'angler');
  return pool;
}

export function diveCount(dive) {
  return 6 + dive * 2; // 8 .. 30 regulars per dive
}

export function isBossDive(dive) {
  return dive % 4 === 0;
}

export function bossKind(dive) {
  if (dive === 12) return 'leviathan';
  if (dive === 8) return 'stormkraken';
  return 'kraken';
}

// Relic pool: 12 stackable relics offered as a draft of 3 after each dive.
export const RELICS = [
  { id: 'harpoon', name: 'RAZOR HARPOON', desc: '+25% bullet damage', max: 5 },
  { id: 'rapid', name: 'SWIFT REELS', desc: '+18% fire rate', max: 5 },
  { id: 'multi', name: 'TRIDENT SPREAD', desc: '+1 bullet per shot', max: 3 },
  { id: 'pierce', name: 'GHOST TIP', desc: 'bullets pierce +1 enemy', max: 3 },
  { id: 'magnet', name: 'PEARL MAGNET', desc: '+60% pickup radius', max: 3 },
  { id: 'tank', name: 'PRESSURE HULL', desc: '+25 max oxygen', max: 4 },
  { id: 'kelp', name: 'KELP LUNGS', desc: 'oxygen drains 20% slower', max: 3 },
  { id: 'dash', name: 'CURRENT RIDER', desc: '-25% dash cooldown', max: 3 },
  { id: 'sonar', name: 'ECHO AMPLIFIER', desc: '+40% sonar pulse power', max: 3 },
  { id: 'shell', name: 'ABYSSAL SHELL', desc: 'absorb one hit per dive', max: 2 },
  { id: 'greed', name: 'GOLDEN PEARL', desc: 'pearls worth +50% score', max: 3 },
  { id: 'steady', name: 'STEADY HAND', desc: 'combo drains 30% slower', max: 3 },
];

// Pickup drops (on kill, 12% chance).
export const PICKUPS = {
  rapid: { color: '#ffd166', label: 'RAPID', dur: 10 },
  spread: { color: '#ff8fa3', label: 'SPREAD', dur: 10 },
  shield: { color: '#7ef0c1', label: 'SHIELD', dur: 0 },
  heart: { color: '#ff4d6d', label: '+1 HP', dur: 0 },
  magnet: { color: '#6fb7ff', label: 'MAGNET', dur: 10 },
};

export const SCORE = {
  pearl: 50,
  chest: 250,
  clearBase: 500,
  perfect: 500,
  boss: 5000,
};

// Player tuning.
export const PLAYER = {
  r: 14, accel: 900, maxSpeed: 260, drag: 0.86,
  fireCd: 0.16, bulletSpeed: 520, bulletR: 4, bulletDmg: 1,
  dashCd: 2.2, dashSpeed: 620, dashTime: 0.16,
  hp: 3, invuln: 1.6,
};
