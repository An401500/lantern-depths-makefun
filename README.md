# LANTERN DEPTHS — a maze escape in three descents

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/An401500/lantern-depths-makefun/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/An401500/lantern-depths-makefun/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Lantern Depths** is an original maze game about a keeper, a brass key, and a lantern that will not wait. Three procedurally carved depths — the Sunken Vestibule, the Drowned Galleries, and the Keeper's Tomb — each hide a key and a locked, marked exit. Find the key, open the gate, and climb to the dawn.

Your lantern burns oil whether you walk or dither, so a wrong turn costs light. The darker it gets, the smaller your pool of vision — and the wraiths that patrol the corridors hunt by that light, closing in along the shortest path while your flame is bright and speeding up as it gutters. Embers tucked into dead ends reward the detour; oil flasks buy you time; a flare (Space) spends oil to stun nearby wraiths and chart the map around you in one bright pulse.

The side panel keeps the run honest: a clock, a step counter, hearts, the oil gauge, and a parchment map that fills in tile by tile as your light touches new corridors. A small compass arrow at your shoulder always points at the current objective — key first, then the exit. Every maze is seeded, so `?seed=7` is the same descent for everyone who shares it, and the default seed is today's date.

Everything is drawn and synthesized locally — canvas shapes for the stonework, WebAudio for the cave hum, footsteps, chimes and wraith-song. The game makes **zero network requests**: no libraries, no fonts, no image or audio files.

## How to play

Serve the `game/` folder with any static file server and open `game/index.html` in a desktop browser. From the repository root:

```sh
node serve.ts
```

then open the printed address. No build step, no dependencies, no sign-up.

## Controls

| Action | Keys |
| --- | --- |
| Walk | WASD or Arrow keys |
| Sprint (burns oil faster) | Shift |
| Walk to a corridor | Mouse click |
| Flare — stun wraiths, chart map | Space |
| Pause / restart / mute | P / R / M |

Score pays for embers gathered, map charted, depths cleared and hearts kept — and charges you for every second the lantern burned.

---

An entry for the make.fun **best-maze-game** bounty: https://make.fun/bounty/best-maze-game-20261212-1200

MIT License.
