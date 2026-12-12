// Maze generation and pathfinding. A recursive-backtracker carves the
// labyrinth, a little braiding knocks loops into it (so a warden can
// always be out-run), and BFS powers click-to-walk, hints and wardens.

import { makeRandom, shuffle } from './random.js';

export const DIRS = [
  { x: 1, y: 0, name: 'east' },
  { x: -1, y: 0, name: 'west' },
  { x: 0, y: 1, name: 'south' },
  { x: 0, y: -1, name: 'north' },
];

export function keyOf(x, y) { return x + ',' + y; }

export function generateMaze(level) {
  const { cols, rows } = level;
  const random = makeRandom(level.seed);
  // grid[y][x] === 1 is wall, 0 is floor. Odd coordinates are rooms.
  const grid = Array.from({ length: rows }, () => Array(cols).fill(1));
  const stack = [[1, 1]];
  grid[1][1] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const options = shuffle(DIRS.slice(), random).filter((d) => {
      const nx = cx + d.x * 2, ny = cy + d.y * 2;
      return nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && grid[ny][nx] === 1;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[0];
    grid[cy + d.y][cx + d.x] = 0;
    grid[cy + d.y * 2][cx + d.x * 2] = 0;
    stack.push([cx + d.x * 2, cy + d.y * 2]);
  }
  // Braid: open some dead ends into loops.
  for (let y = 1; y < rows - 1; y++) {
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] !== 1) continue;
      const horizontal = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
      const vertical = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
      if ((horizontal || vertical) && random() < level.braid) grid[y][x] = 0;
    }
  }
  const start = { x: 1, y: 1 };
  const exit = { x: cols - 2, y: rows - 2 };
  grid[exit.y][exit.x] = 0;
  return { grid, cols, rows, start, exit, random };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && maze.grid[y][x] === 0;
}

// Breadth-first distances from a cell; -1 means unreachable.
export function distanceField(maze, from, extraOpen) {
  const dist = Array.from({ length: maze.rows }, () => Array(maze.cols).fill(-1));
  const queue = [from];
  dist[from.y][from.x] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cell = queue[head];
    for (const d of DIRS) {
      const nx = cell.x + d.x, ny = cell.y + d.y;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (dist[ny][nx] !== -1) continue;
      if (maze.grid[ny][nx] !== 0 && !(extraOpen && extraOpen.has(keyOf(nx, ny)))) continue;
      dist[ny][nx] = dist[cell.y][cell.x] + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

// Shortest path as a list of cells after `from`, ending at `to`.
export function findPath(maze, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const dist = distanceField(maze, to);
  if (dist[from.y][from.x] < 0) return null;
  const path = [];
  let cell = from;
  while (!(cell.x === to.x && cell.y === to.y)) {
    let best = null;
    for (const d of DIRS) {
      const nx = cell.x + d.x, ny = cell.y + d.y;
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
      if (dist[ny][nx] >= 0 && (best === null || dist[ny][nx] < dist[best.y][best.x])) {
        best = { x: nx, y: ny };
      }
    }
    if (!best) return null;
    path.push(best);
    cell = best;
  }
  return path;
}

// Scatter pickups on far-apart floor cells, biased to dead ends and
// distant corners so collecting them means charting the whole maze.
export function scatter(maze, count, random, taken, minDistFromStart) {
  const dist = distanceField(maze, maze.start);
  const candidates = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.grid[y][x] !== 0) continue;
      if (taken.has(keyOf(x, y))) continue;
      if (dist[y][x] < minDistFromStart) continue;
      const walls = DIRS.filter((d) => maze.grid[y + d.y][x + d.x] === 1).length;
      candidates.push({ x, y, score: dist[y][x] + walls * 6 + random() * 10 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  const chosen = [];
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (chosen.some((o) => Math.abs(o.x - c.x) + Math.abs(o.y - c.y) < 5)) continue;
    chosen.push({ x: c.x, y: c.y });
    taken.add(keyOf(c.x, c.y));
  }
  // Top up without the spacing rule if the maze was stingy.
  for (const c of candidates) {
    if (chosen.length >= count) break;
    if (!taken.has(keyOf(c.x, c.y))) {
      chosen.push({ x: c.x, y: c.y });
      taken.add(keyOf(c.x, c.y));
    }
  }
  return chosen;
}

// Cracked walls: wall cells with floor on two opposite sides, so
// breaking one opens a genuine shortcut.
export function crackedWalls(maze, count, random) {
  const options = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.grid[y][x] !== 1) continue;
      const horizontal = maze.grid[y][x - 1] === 0 && maze.grid[y][x + 1] === 0;
      const vertical = maze.grid[y - 1][x] === 0 && maze.grid[y + 1][x] === 0;
      if (horizontal || vertical) options.push({ x, y, jitter: random() });
    }
  }
  options.sort((a, b) => a.jitter - b.jitter);
  const chosen = [];
  for (const o of options) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => Math.abs(c.x - o.x) + Math.abs(c.y - o.y) < 6)) continue;
    chosen.push({ x: o.x, y: o.y });
  }
  return chosen;
}

export function floodedCells(maze, count, random, taken) {
  const options = [];
  for (let y = 1; y < maze.rows - 1; y++) {
    for (let x = 1; x < maze.cols - 1; x++) {
      if (maze.grid[y][x] === 0 && !taken.has(keyOf(x, y))) {
        options.push({ x, y, jitter: random() });
      }
    }
  }
  options.sort((a, b) => a.jitter - b.jitter);
  return new Set(options.slice(0, count).map((c) => keyOf(c.x, c.y)));
}
