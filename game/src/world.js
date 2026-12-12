// Game state and rules: the cartographer, the wardens, the keys, and
// what a wrong turn costs. Rendering and input live elsewhere; this
// file only decides what is true.

import { LEVELS } from './config.js';
import {
  DIRS, generateMaze, scatter, crackedWalls, floodedCells,
  findPath, distanceField, keyOf, isFloor,
} from './maze.js';

export function createGame() {
  return {
    screen: 'title', // title | play | paused | levelDone | won | lost
    levelIndex: 0,
    totalTime: 0, totalSteps: 0, totalStars: 0, score: 0,
    message: '', messageUntil: 0,
    level: null,
  };
}

export function startRun(game) {
  game.levelIndex = 0;
  game.totalTime = 0;
  game.totalSteps = 0;
  game.totalStars = 0;
  game.score = 0;
  loadLevel(game, 0);
  game.screen = 'play';
}

export function loadLevel(game, index) {
  const config = LEVELS[index];
  const maze = generateMaze(config);
  const taken = new Set([keyOf(maze.start.x, maze.start.y), keyOf(maze.exit.x, maze.exit.y)]);
  const keys = scatter(maze, config.keys, maze.random, taken, 8)
    .map((c) => ({ ...c, got: false }));
  const stars = scatter(maze, config.stars, maze.random, taken, 4)
    .map((c) => ({ ...c, got: false }));
  const torches = scatter(maze, config.torches, maze.random, taken, 6)
    .map((c) => ({ ...c, got: false }));
  const picks = scatter(maze, config.picks, maze.random, taken, 5)
    .map((c) => ({ ...c, got: false }));
  const cracked = new Set(crackedWalls(maze, config.cracked, maze.random)
    .map((c) => keyOf(c.x, c.y)));
  const water = floodedCells(maze, config.water, maze.random, taken);
  const dist = distanceField(maze, maze.start);
  const wardenSpawns = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.grid[y][x] === 0 && dist[y][x] > 14) wardenSpawns.push({ x, y, d: dist[y][x] });
    }
  }
  wardenSpawns.sort((a, b) => b.d - a.d);
  const wardens = [];
  for (const s of wardenSpawns) {
    if (wardens.length >= config.wardens) break;
    if (wardens.some((w) => Math.abs(w.cell.x - s.x) + Math.abs(w.cell.y - s.y) < 8)) continue;
    wardens.push(makeWarden(s, wardens.length));
  }

  game.level = {
    config, maze, keys, stars, torches, picks, cracked, water, wardens,
    player: {
      cell: { ...maze.start }, pos: { ...maze.start }, from: { ...maze.start },
      moveT: 1, facing: { x: 1, y: 0 }, path: [], queuedDir: null,
      invulnerableUntil: 0,
    },
    explored: new Set(), trail: [],
    hearts: 3, time: 0, steps: 0, starsGot: 0, keysGot: 0,
    pickCount: 0, hintsLeft: config.hints, hintPath: [], hintUntil: 0,
    vision: 3.4, checkpoint: { ...maze.start },
    particles: [], shake: 0, flash: null, finishedAt: 0,
  };
  revealAround(game.level);
  say(game, config.intro, 4.5);
}

function makeWarden(spawn, i) {
  return {
    cell: { x: spawn.x, y: spawn.y }, pos: { x: spawn.x, y: spawn.y },
    from: { x: spawn.x, y: spawn.y }, moveT: 1, path: [],
    repathIn: i * 0.7, hunting: false, phase: i * 1.7,
  };
}

export function say(game, text, seconds = 2.6) {
  game.message = text;
  game.messageUntil = performance.now() / 1000 + seconds;
}

export function revealAround(level) {
  const { player, maze } = level;
  const r = Math.ceil(level.vision);
  for (let y = player.cell.y - r; y <= player.cell.y + r; y++) {
    for (let x = player.cell.x - r; x <= player.cell.x + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      const d = Math.hypot(x - player.cell.x, y - player.cell.y);
      if (d <= level.vision + 0.4) level.explored.add(keyOf(x, y));
    }
  }
}

export function exitOpen(level) {
  return level.keysGot >= level.config.keys;
}

// Try to step the player one cell. Returns true if a step began.
export function stepPlayer(game, dir) {
  const level = game.level;
  const p = level.player;
  if (p.moveT < 1) { p.queuedDir = dir; return false; }
  p.facing = dir;
  const nx = p.cell.x + dir.x, ny = p.cell.y + dir.y;
  if (level.cracked.has(keyOf(nx, ny))) {
    if (level.pickCount > 0) {
      level.pickCount--;
      level.cracked.delete(keyOf(nx, ny));
      level.maze.grid[ny][nx] = 0;
      burst(level, nx, ny, '#ffb37c', 22);
      say(game, 'Cracked wall broken — a shortcut is yours.');
      game.events?.push('break');
    } else {
      say(game, 'A cracked wall. You need a pick to break through.');
      game.events?.push('bump');
    }
    return false;
  }
  if (!isFloor(level.maze, nx, ny)) {
    game.events?.push('bump');
    return false;
  }
  if (nx === level.maze.exit.x && ny === level.maze.exit.y && !exitOpen(level)) {
    say(game, `The gate is chained. ${level.config.keys - level.keysGot} tide-key(s) still missing.`);
    game.events?.push('locked');
    return false;
  }
  p.from = { ...p.cell };
  p.cell = { x: nx, y: ny };
  p.moveT = 0;
  level.steps++;
  game.totalSteps++;
  return true;
}

export function walkTo(game, target) {
  const level = game.level;
  const p = level.player;
  if (!isFloor(level.maze, target.x, target.y)) return false;
  const path = findPath(level.maze, p.cell, target);
  if (!path || !path.length) return false;
  p.path = path;
  return true;
}

export function useHint(game) {
  const level = game.level;
  if (level.hintsLeft <= 0) { say(game, 'No hint thread left on this chart.'); return; }
  const targets = exitOpen(level)
    ? [level.maze.exit]
    : level.keys.filter((k) => !k.got);
  let best = null;
  for (const t of targets) {
    const path = findPath(level.maze, level.player.cell, t);
    if (path && (!best || path.length < best.length)) best = path;
  }
  if (!best) return;
  level.hintsLeft--;
  level.hintPath = best;
  level.hintUntil = performance.now() / 1000 + 3.5;
  game.score = Math.max(0, game.score - 25);
  say(game, exitOpen(level) ? 'The golden thread leads to the gate.' : 'The golden thread leads to a tide-key.');
  game.events?.push('hint');
}

function burst(level, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 2.2;
    level.particles.push({
      x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 0.6,
      life: 0.5 + Math.random() * 0.6, age: 0, color,
      size: 0.05 + Math.random() * 0.09,
    });
  }
}

function onArrive(game) {
  const level = game.level;
  const p = level.player;
  level.trail.push({ ...p.cell });
  if (level.trail.length > 400) level.trail.shift();
  revealAround(level);
  for (const k of level.keys) {
    if (!k.got && k.x === p.cell.x && k.y === p.cell.y) {
      k.got = true; level.keysGot++;
      game.score += 150;
      burst(level, k.x, k.y, '#ffd76a', 26);
      game.events?.push('key');
      say(game, exitOpen(level)
        ? 'The last tide-key! The gate chains fall — run for the EXIT.'
        : `Tide-key ${level.keysGot} of ${level.config.keys}. The chart fills in.`);
    }
  }
  for (const s of level.stars) {
    if (!s.got && s.x === p.cell.x && s.y === p.cell.y) {
      s.got = true; level.starsGot++; game.totalStars++;
      game.score += 40;
      burst(level, s.x, s.y, '#9fe8ff', 14);
      game.events?.push('star');
    }
  }
  for (const t of level.torches) {
    if (!t.got && t.x === p.cell.x && t.y === p.cell.y) {
      t.got = true;
      level.vision = Math.min(5.2, level.vision + 1.1);
      level.checkpoint = { ...p.cell };
      revealAround(level);
      burst(level, t.x, t.y, '#ffb37c', 20);
      game.events?.push('torch');
      say(game, 'Torch shrine lit: your lantern reaches farther. Checkpoint set.');
    }
  }
  for (const pk of level.picks) {
    if (!pk.got && pk.x === p.cell.x && pk.y === p.cell.y) {
      pk.got = true; level.pickCount++;
      burst(level, pk.x, pk.y, '#d8e6f2', 14);
      game.events?.push('pick');
      say(game, 'A pick! Walk into a cracked wall to break through.');
    }
  }
  if (p.cell.x === level.maze.exit.x && p.cell.y === level.maze.exit.y && exitOpen(level)) {
    finishLevel(game);
  }
}

function finishLevel(game) {
  const level = game.level;
  const timeBonus = Math.max(0, Math.round((level.config.par - level.time) * 4));
  game.score += 300 + timeBonus + level.hearts * 50;
  level.finishedAt = level.time;
  game.events?.push('win');
  burst(level, level.maze.exit.x, level.maze.exit.y, '#ffe9a8', 60);
  game.screen = game.levelIndex >= LEVELS.length - 1 ? 'won' : 'levelDone';
}

export function nextLevel(game) {
  game.levelIndex++;
  loadLevel(game, game.levelIndex);
  game.screen = 'play';
}

function hurtPlayer(game) {
  const level = game.level;
  const p = level.player;
  level.hearts--;
  level.time += 5;
  level.shake = 0.45;
  level.flash = { color: 'rgba(255,70,70,', until: performance.now() / 1000 + 0.35 };
  burst(level, p.cell.x, p.cell.y, '#ff7a7a', 24);
  game.events?.push('hurt');
  if (level.hearts <= 0) {
    game.screen = 'lost';
    say(game, 'The wardens snuff your lantern. The chart goes dark.', 6);
    return;
  }
  p.cell = { ...level.checkpoint };
  p.pos = { ...level.checkpoint };
  p.from = { ...level.checkpoint };
  p.moveT = 1;
  p.path = [];
  p.invulnerableUntil = performance.now() / 1000 + 2;
  revealAround(level);
  say(game, `A warden catches you! Back to the last shrine, +5s. ${level.hearts} heart(s) left.`);
}

function updateWarden(game, warden, dt) {
  const level = game.level;
  const config = level.config;
  if (warden.moveT < 1) {
    warden.moveT = Math.min(1, warden.moveT + dt * config.wardenSpeed);
    warden.pos.x = warden.from.x + (warden.cell.x - warden.from.x) * warden.moveT;
    warden.pos.y = warden.from.y + (warden.cell.y - warden.from.y) * warden.moveT;
    return;
  }
  warden.repathIn -= dt;
  const distToPlayer = Math.abs(warden.cell.x - level.player.cell.x)
    + Math.abs(warden.cell.y - level.player.cell.y);
  warden.hunting = distToPlayer <= config.chaseRadius;
  if (!warden.path.length || (warden.hunting && warden.repathIn <= 0)) {
    warden.repathIn = 0.8;
    if (warden.hunting) {
      warden.path = findPath(level.maze, warden.cell, level.player.cell) || [];
    } else {
      // Patrol: wander toward a random reachable corner of its beat.
      const options = DIRS
        .map((d) => ({ x: warden.cell.x + d.x, y: warden.cell.y + d.y }))
        .filter((c) => isFloor(level.maze, c.x, c.y)
          && !(c.x === level.maze.exit.x && c.y === level.maze.exit.y));
      if (options.length) {
        const target = options[Math.floor(Math.random() * options.length)];
        warden.path = [target];
      }
    }
  }
  const next = warden.path.shift();
  if (next && isFloor(level.maze, next.x, next.y)) {
    warden.from = { ...warden.cell };
    warden.cell = next;
    warden.moveT = 0;
  }
}

export function update(game, dt) {
  if (game.screen !== 'play') return;
  const level = game.level;
  const p = level.player;
  level.time += dt;
  game.totalTime += dt;
  level.shake = Math.max(0, level.shake - dt);

  if (p.moveT < 1) {
    const inWater = level.water.has(keyOf(p.cell.x, p.cell.y));
    const speed = inWater ? 3.4 : 6.2; // cells per second
    p.moveT = Math.min(1, p.moveT + dt * speed);
    const t = p.moveT;
    const ease = t * t * (3 - 2 * t);
    p.pos.x = p.from.x + (p.cell.x - p.from.x) * ease;
    p.pos.y = p.from.y + (p.cell.y - p.from.y) * ease;
    if (p.moveT >= 1) {
      p.pos = { ...p.cell };
      onArrive(game);
      if (game.screen !== 'play') return;
      if (p.queuedDir) {
        const dir = p.queuedDir;
        p.queuedDir = null;
        p.path = [];
        stepPlayer(game, dir);
      } else if (p.path.length) {
        const next = p.path.shift();
        stepPlayer(game, { x: next.x - p.cell.x, y: next.y - p.cell.y });
      }
    }
  } else if (p.path.length) {
    const next = p.path.shift();
    stepPlayer(game, { x: next.x - p.cell.x, y: next.y - p.cell.y });
  }

  for (const warden of level.wardens) updateWarden(game, warden, dt);

  const now = performance.now() / 1000;
  if (now > p.invulnerableUntil) {
    for (const warden of level.wardens) {
      const d = Math.hypot(warden.pos.x - p.pos.x, warden.pos.y - p.pos.y);
      if (d < 0.55) { hurtPlayer(game); break; }
    }
  }

  for (const particle of level.particles) {
    particle.age += dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 2.4 * dt;
  }
  level.particles = level.particles.filter((pt) => pt.age < pt.life);
}

export function gradeFor(game) {
  if (game.score >= 2600) return 'S — Master Cartographer';
  if (game.score >= 2000) return 'A — Tidechart Adept';
  if (game.score >= 1400) return 'B — Lantern Bearer';
  return 'C — Still Charting';
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}
