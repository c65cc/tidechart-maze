// Staged scenes for the entry screenshots (?shot=cover|play|deep|win).
// Each is the real game in a real state: a chart half-filled, keys in
// hand, a warden closing in — never a mock-up.

import { startRun, loadLevel } from './world.js';
import { findPath } from './maze.js';

// Walk the cartographer along a real path instantly, charting the fog
// and leaving the golden trail exactly as play would.
function teleportAlong(game, target) {
  const level = game.level;
  const path = findPath(level.maze, level.player.cell, target) || [];
  for (const cell of path) {
    level.player.cell = { ...cell };
    level.player.pos = { ...cell };
    level.player.from = { ...cell };
    level.trail.push({ ...cell });
    level.steps++;
    const r = Math.ceil(level.vision);
    for (let y = cell.y - r; y <= cell.y + r; y++) {
      for (let x = cell.x - r; x <= cell.x + r; x++) {
        if (x < 0 || y < 0 || x >= level.maze.cols || y >= level.maze.rows) continue;
        if (Math.hypot(x - cell.x, y - cell.y) <= level.vision + 0.4) {
          level.explored.add(x + ',' + y);
        }
      }
    }
  }
}

export function stageShot(game, name) {
  startRun(game);
  const level = () => game.level;
  if (name === 'cover') {
    // Mid-chart on Chart I: one key in hand, trail winding behind,
    // the chained EXIT and a warden both in frame.
    const key = level().keys[0];
    teleportAlong(game, key);
    key.got = true;
    level().keysGot = 1;
    game.score = 430;
    level().time = 48;
    level().stars[0].got = true;
    level().starsGot = 1;
    const mid = {
      x: Math.floor(level().maze.cols * 0.55),
      y: Math.floor(level().maze.rows * 0.55),
    };
    // Stand on the nearest floor to the middle for a balanced frame.
    outer: for (let r = 0; r < 8; r++) {
      for (let y = mid.y - r; y <= mid.y + r; y++) {
        for (let x = mid.x - r; x <= mid.x + r; x++) {
          if (level().maze.grid[y]?.[x] === 0) { teleportAlong(game, { x, y }); break outer; }
        }
      }
    }
    game.message = 'Tide-key 1 of 2. The chart fills in — the gate is still chained.';
    game.messageUntil = performance.now() / 1000 + 60;
  } else if (name === 'play') {
    loadLevel(game, 1);
    game.levelIndex = 1;
    const key = level().keys[0];
    teleportAlong(game, key);
    key.got = true;
    level().keysGot = 1;
    level().vision = 4.5;
    teleportAlong(game, level().keys[1]);
    game.score = 910;
    level().time = 83;
    level().starsGot = 3;
    game.message = 'Floodwater slows your boots — and a warden has your scent.';
    game.messageUntil = performance.now() / 1000 + 60;
  } else if (name === 'deep') {
    loadLevel(game, 2);
    game.levelIndex = 2;
    for (const k of level().keys) { k.got = true; }
    level().keysGot = level().config.keys;
    level().vision = 5.2;
    level().pickCount = 1;
    teleportAlong(game, {
      x: level().maze.exit.x - 4,
      y: level().maze.exit.y - 3,
    });
    // Reveal the gate area so EXIT OPEN reads in the shot.
    const exit = level().maze.exit;
    for (let y = exit.y - 3; y <= exit.y + 1; y++) {
      for (let x = exit.x - 5; x <= exit.x + 1; x++) {
        if (x >= 0 && y >= 0 && x < level().maze.cols && y < level().maze.rows) {
          level().explored.add(x + ',' + y);
        }
      }
    }
    game.score = 1740;
    level().time = 141;
    level().starsGot = 6;
    game.message = 'The last tide-key! The gate chains fall — run for the EXIT.';
    game.messageUntil = performance.now() / 1000 + 60;
  } else if (name === 'win') {
    loadLevel(game, 2);
    game.levelIndex = 2;
    for (const k of level().keys) k.got = true;
    level().keysGot = level().config.keys;
    teleportAlong(game, level().maze.exit);
    game.score = 2480;
    game.totalTime = 342;
    game.totalSteps = 512;
    game.totalStars = 17;
    level().time = 158;
    level().starsGot = 7;
    game.screen = 'won';
  }
  if (name !== 'win') game.screen = 'play';
}
