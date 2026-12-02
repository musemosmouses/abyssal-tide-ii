# ABYSSAL TIDE II — Make the best arcade game

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/musemosmouses/abyssal-tide-ii/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/musemosmouses/abyssal-tide-ii/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

A complete, original arcade game for the [best-arcade-game-20261201-2000](https://make.fun/c/best-arcade-game-20261201-2000) bounty on make.fun.

**ABYSSAL TIDE II — 12 dives, 8 sea creatures, 12 relics, 3-phase Kraken + Leviathan, treasure chests, oxygen risk, combo x8, synth SFX**

Twin-stick arena shooter from the deep. Dive 12 depths, fight 8 sea creatures, and pick 1 of 3 relics after every cleared dive — 12 stackable relics that build your run. The Kraken hunts you every 4th dive (3 phases), the Storm Kraken at dive 8, and the Abyssal Leviathan at dive 12. Three depth zones change the palette and the hazards: sunlit shallows, twilight deep, and the abyss with erupting thermal vents. Golden treasure chests pay pearls if you stand your ground to open them — but your oxygen is always draining. Build sonar on kills; at full, press Q for a sonar pulse that blasts and slows everything around you.

## Play

`node serve.ts`, then open http://localhost:8904/game/index.html.

- WASD / arrows — move, mouse — aim, hold click / Space — fire
- Shift — dash, Q / E — sonar pulse (when the meter is full)
- 1 / 2 / 3 — pick a relic in the draft, P — pause, M — mute, R — restart

Deterministic: fixed seed 777, fixed-step simulation. Screenshots are reproducible via `?shot=menu|play|boss|over&seed=777`.

## Files

- `game/index.html` — page + canvas
- `game/src/config.js` — constants, dive table, enemy defs, relic pool, scoring
- `game/src/rng.js` — seeded RNG (mulberry32)
- `game/src/audio.js` — WebAudio synth SFX + music
- `game/src/input.js` — keyboard + mouse state
- `game/src/entities.js` — player, bullets, enemies, pickups, chests, bubbles, pearls, particles
- `game/src/relics.js` — relic draft + apply
- `game/src/zones.js` — depth zones, currents, whirlpool, thermal vents
- `game/src/waves.js` — dive spawning, Kraken (3-phase), Storm Kraken, Leviathan
- `game/src/game.js` — state machine, scoring, collisions, oxygen
- `game/src/render.js` — canvas render: background, entities, HUD, screens
- `game/src/main.js` — bootstrap, fixed-step loop, shot mode
- `main.ts` — entrypoint: copies game/ + screenshots/ to /output, writes dossier.json
- `serve.ts` — static dev server for play-testing
