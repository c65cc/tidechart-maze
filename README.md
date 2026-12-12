# Tidechart — The Sunken Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/c65cc/tidechart-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/c65cc/tidechart-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A complete, original maze game for
[Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200)
on [make.fun](https://make.fun). You are the cartographer: the tide took
the old charts and the wardens took the keys. Chart three flooded
labyrinths, gather every brass tide-key, and escape through the gate —
while the map beside you fills in corridor by corridor.

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and
open http://localhost:8080). No build step, no network, no libraries.

- **WASD / arrow keys** — walk (hold to flow through corridors).
- **Click / tap a tile** — chart a path and walk there. Swipe also works.
- **H** — spend a golden hint thread to the nearest key (or the gate).
- **P / Esc** pause · **R** restart the chart · **M** mute.

## The three charts

1. **The Mossy Threshold** — two tide-keys, one sleepy warden, your
   first cracked wall.
2. **The Flooded Vault** — floodwater slows your boots, three keys,
   two wardens.
3. **The Ember Deep** — three hunting wardens, more cracked shortcuts,
   the darkest fog.

Every chart is seeded and reproducible, timed and step-counted against
a par, and scored: keys, ink-stars, hearts kept and time beaten all
count toward your cartographer's grade.

## Why a wrong turn costs you

- **Wardens** patrol, then hunt when you come close — the great eye
  tracks you and the `!` means run. Caught: lose a heart, +5 seconds,
  back to the last torch shrine.
- **The gate stays chained** until every brass tide-key is in hand;
  keys hide in dead ends and far corners, so finishing means charting.
- **Tools change the route**: torches widen your lantern light and set
  checkpoints, picks break cracked walls into shortcuts, hint threads
  cost score, floodwater slows you exactly where wardens gain.

## Feel and polish

- Fog lifts around your lantern and **the side-panel chart fills as
  you explore** (% charted, keys, wardens and the gate marked live),
  with a golden trail of where you have walked.
- Smooth eased movement, a swinging lantern, bobbing pickups, particle
  bursts, screen shake and a red flash when caught, a pulsing EXIT
  gate that turns green when open.
- Synthesized Web Audio: a tide-pad hum, key chimes, warden thuds,
  a win arpeggio. No audio files.
- Title, pause, chart-complete, victory (with grade) and lantern-out
  screens; screen-reader status announcements.

## How it is built

Plain ES modules under `game/src/`, one job each: `config.js` (the
three charts and themes), `random.js` (seeded RNG), `maze.js`
(generation, braiding, BFS pathfinding, scatter), `world.js` (state
and rules: wardens, hearts, keys, scoring), `render.js` (all
painting: maze, fog, panel, minimap, screens), `input.js` (keyboard,
click-to-walk, swipe), `audio.js` (synthesized sound), `shots.js`
(staged screenshot scenes), `main.js` (boot and fixed-step loop).

`main.ts` (Node 22) copies `game/` and `screenshots/` to
`$MAKEFUN_OUTPUT_DIR` (or `/output`) and writes `dossier.json` with
the vendored `vendor/makefun-game.ts`:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.
Screenshots are real renders via `?shot=cover|play|deep|win`
(see `shots.json`).

## License

MIT — see [LICENSE](LICENSE).
