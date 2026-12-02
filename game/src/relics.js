// ABYSSAL TIDE II — relics: the draft after every dive clear.
// Pick 1 of 3 seeded relics; each stacks up to its max. G.relics maps
// id -> stacks. Draft offers never repeat a maxed relic.

import { RELICS } from './config.js';

export function rollDraft(G) {
  const avail = RELICS.filter((r) => (G.relics[r.id] || 0) < r.max);
  const shuffled = G.rng.shuffle(avail);
  G.draft = shuffled.slice(0, 3);
  return G.draft;
}

export function applyRelic(G, relic) {
  if (!relic) return false;
  const cur = G.relics[relic.id] || 0;
  if (cur >= relic.max) return false;
  G.relics[relic.id] = cur + 1;
  // Immediate effects.
  if (relic.id === 'tank') {
    G.maxOxygen += 25;
    G.oxygen = Math.min(G.maxOxygen, G.oxygen + 25);
  }
  if (relic.id === 'shell') {
    G.player.shield = true;
  }
  return true;
}

export function relicCount(G) {
  let n = 0;
  for (const k of Object.keys(G.relics)) n += G.relics[k];
  return n;
}

export function relicChips(G) {
  return RELICS.filter((r) => (G.relics[r.id] || 0) > 0)
    .map((r) => ({ id: r.id, name: r.name, stacks: G.relics[r.id] }));
}
