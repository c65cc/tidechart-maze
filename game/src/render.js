// All painting: the charted maze, the fog that lifts as you walk,
// the side panel with the filling map, and every screen around them.

import { BOARD, PANEL, VIEW, RULES_TEXT } from './config.js';
import { keyOf } from './maze.js';
import { exitOpen, formatTime, gradeFor } from './world.js';

export function cellSize(level) {
  return Math.min(BOARD.width / level.maze.cols, BOARD.height / level.maze.rows);
}
export function boardOrigin(level) {
  const size = cellSize(level);
  return {
    x: BOARD.x + (BOARD.width - size * level.maze.cols) / 2,
    y: BOARD.y + (BOARD.height - size * level.maze.rows) / 2,
    size,
  };
}
export function cellCenter(level, cx, cy) {
  const o = boardOrigin(level);
  return { x: o.x + (cx + 0.5) * o.size, y: o.y + (cy + 0.5) * o.size, size: o.size };
}
export function screenToCell(level, sx, sy) {
  const o = boardOrigin(level);
  return {
    x: Math.floor((sx - o.x) / o.size),
    y: Math.floor((sy - o.y) / o.size),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

export function draw(ctx, game, now) {
  const level = game.level;
  const theme = level.config.theme;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, theme.deep);
  grad.addColorStop(1, '#050d12');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawBackdropStars(ctx, now);

  ctx.save();
  if (level.shake > 0) {
    const s = level.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  drawMaze(ctx, game, now);
  ctx.restore();

  drawPanel(ctx, game, now);

  if (game.message && now < game.messageUntil && game.screen === 'play') {
    drawMessage(ctx, game.message);
  }
  if (level.flash && now < level.flash.until) {
    ctx.fillStyle = level.flash.color + '0.28)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  if (game.screen === 'title') drawTitle(ctx, game, now);
  if (game.screen === 'paused') drawOverlay(ctx, 'Paused', [
    'The tide holds its breath.',
    'P or Esc to resume · R to restart this chart',
  ]);
  if (game.screen === 'levelDone') drawLevelDone(ctx, game);
  if (game.screen === 'won') drawWon(ctx, game);
  if (game.screen === 'lost') drawOverlay(ctx, 'The Lantern Goes Out', [
    'The wardens keep the sunken maze tonight.',
    `Score ${game.score} · Charted ${formatTime(game.totalTime)} · ${game.totalSteps} steps`,
    'Press Enter to chart it again.',
  ]);
}

function drawBackdropStars(ctx, now) {
  ctx.fillStyle = 'rgba(180,230,255,0.5)';
  for (let i = 0; i < 70; i++) {
    const x = hash(i, 7) * VIEW.width;
    const y = hash(i, 13) * VIEW.height;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(now * 0.7 + i));
    ctx.globalAlpha = 0.16 * tw;
    ctx.beginPath();
    ctx.arc(x, y, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMaze(ctx, game, now) {
  const level = game.level;
  const { maze, config } = level;
  const theme = config.theme;
  const o = boardOrigin(level);
  const size = o.size;

  // Board frame.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, o.x - 10, o.y - 10, size * maze.cols + 20, size * maze.rows + 20, 18);
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  roundRect(ctx, o.x - 10, o.y - 10, size * maze.cols + 20, size * maze.rows + 20, 18);
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (let y = 0; y < maze.rows; y++) {
    for (let x = 0; x < maze.cols; x++) {
      const px = o.x + x * size, py = o.y + y * size;
      const seen = level.explored.has(keyOf(x, y));
      const distP = Math.hypot(x - level.player.pos.x, y - level.player.pos.y);
      const lit = Math.max(0, 1 - distP / (level.vision + 1.6));
      if (maze.grid[y][x] === 1) {
        drawWall(ctx, level, x, y, px, py, size, seen, lit, now);
      } else {
        ctx.fillStyle = (x + y) % 2 ? theme.floorA : theme.floorB;
        ctx.fillRect(px, py, size + 0.5, size + 0.5);
        if (!seen) {
          ctx.fillStyle = 'rgba(3,10,16,0.72)';
          ctx.fillRect(px, py, size + 0.5, size + 0.5);
        } else if (lit < 0.25) {
          ctx.fillStyle = `rgba(3,10,16,${0.45 - lit})`;
          ctx.fillRect(px, py, size + 0.5, size + 0.5);
        }
        if (level.water.has(keyOf(x, y)) && seen) drawWater(ctx, px, py, size, now, x, y);
      }
    }
  }

  drawTrail(ctx, level, now);
  if (now < level.hintUntil) drawHintThread(ctx, level, now);
  drawExitGate(ctx, game, now);
  for (const t of level.torches) if (!t.got) drawTorch(ctx, level, t, now);
  for (const pk of level.picks) if (!pk.got) drawPick(ctx, level, pk, now);
  for (const s of level.stars) if (!s.got) drawStar(ctx, level, s, now);
  for (const k of level.keys) if (!k.got) drawKey(ctx, level, k, now);
  for (const w of level.wardens) drawWarden(ctx, level, w, now);
  drawPlayer(ctx, game, now);
  drawParticles(ctx, level);
  drawLanternGlow(ctx, level, now);
}

function drawWall(ctx, level, x, y, px, py, size, seen, lit, now) {
  const theme = level.config.theme;
  const cracked = level.cracked.has(keyOf(x, y));
  ctx.fillStyle = theme.wallEdge;
  ctx.fillRect(px, py, size + 0.5, size + 0.5);
  const inset = size * 0.07;
  ctx.fillStyle = cracked ? '#8a6a4a' : theme.wall;
  roundRect(ctx, px + inset, py + inset, size - inset * 2, size - inset * 2, size * 0.16);
  ctx.fill();
  ctx.fillStyle = cracked ? '#b08a5c' : theme.wallTop;
  roundRect(ctx, px + inset, py + inset, size - inset * 2, size * 0.34, size * 0.14);
  ctx.fill();
  // Stone flecks, fixed per cell so walls feel carved, not tiled.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  const fx = px + size * (0.2 + hash(x, y) * 0.55);
  const fy = py + size * (0.45 + hash(y, x) * 0.4);
  ctx.beginPath();
  ctx.arc(fx, fy, size * 0.05, 0, Math.PI * 2);
  ctx.fill();
  if (cracked) {
    ctx.strokeStyle = '#2c1c10';
    ctx.lineWidth = Math.max(1.6, size * 0.06);
    ctx.beginPath();
    ctx.moveTo(px + size * 0.25, py + size * 0.15);
    ctx.lineTo(px + size * 0.5, py + size * 0.45);
    ctx.lineTo(px + size * 0.38, py + size * 0.7);
    ctx.lineTo(px + size * 0.68, py + size * 0.9);
    ctx.moveTo(px + size * 0.5, py + size * 0.45);
    ctx.lineTo(px + size * 0.78, py + size * 0.35);
    ctx.stroke();
    if (seen) {
      ctx.fillStyle = '#ffe1b0';
      ctx.font = `700 ${Math.max(11, size * 0.34)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.fillText('✕', px + size / 2, py + size * 0.42);
    }
  }
  if (!seen) {
    ctx.fillStyle = 'rgba(3,10,16,0.66)';
    ctx.fillRect(px, py, size + 0.5, size + 0.5);
  } else if (lit < 0.2) {
    ctx.fillStyle = `rgba(3,10,16,${0.4 - lit})`;
    ctx.fillRect(px, py, size + 0.5, size + 0.5);
  }
}

function drawWater(ctx, px, py, size, now, x, y) {
  ctx.fillStyle = 'rgba(64,160,255,0.38)';
  ctx.fillRect(px, py, size + 0.5, size + 0.5);
  ctx.strokeStyle = 'rgba(190,235,255,0.75)';
  ctx.lineWidth = 1.6;
  const phase = now * 2.4 + (x + y) * 0.9;
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const wx = px + (size / 4) * i;
    const wy = py + size * 0.55 + Math.sin(phase + i * 1.4) * size * 0.08;
    if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
  }
  ctx.stroke();
}

function drawTrail(ctx, level, now) {
  if (level.trail.length < 2) return;
  ctx.fillStyle = 'rgba(255,217,106,0.85)';
  const step = Math.max(1, Math.floor(level.trail.length / 90));
  for (let i = 0; i < level.trail.length; i += step) {
    const c = cellCenter(level, level.trail[i].x, level.trail[i].y);
    const age = i / level.trail.length;
    ctx.globalAlpha = 0.18 + age * 0.6;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.size * 0.09, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHintThread(ctx, level, now) {
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 8]);
  ctx.lineDashOffset = -now * 40;
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 12;
  ctx.beginPath();
  const start = cellCenter(level, level.player.pos.x, level.player.pos.y);
  ctx.moveTo(start.x, start.y);
  for (const cell of level.hintPath) {
    const c = cellCenter(level, cell.x, cell.y);
    ctx.lineTo(c.x, c.y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.shadowBlur = 0;
}

function drawExitGate(ctx, game, now) {
  const level = game.level;
  const { exit } = level.maze;
  const c = cellCenter(level, exit.x, exit.y);
  const size = c.size;
  const open = exitOpen(level);
  const pulse = 0.75 + 0.25 * Math.sin(now * 3.2);
  ctx.save();
  ctx.shadowColor = open ? '#7dffb0' : '#ffd76a';
  ctx.shadowBlur = 26 * pulse;
  ctx.fillStyle = open ? '#1d7a4c' : '#6b5320';
  roundRect(ctx, c.x - size * 0.46, c.y - size * 0.52, size * 0.92, size * 1.04, size * 0.3);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = open ? '#b8ffd2' : '#3a2c10';
  roundRect(ctx, c.x - size * 0.32, c.y - size * 0.38, size * 0.64, size * 0.76, size * 0.22);
  ctx.fill();
  ctx.fillStyle = open ? '#0c4a2a' : '#ffd76a';
  ctx.font = `900 ${Math.max(12, size * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(open ? '➜' : '🔒', c.x, c.y - size * 0.05);
  ctx.font = `900 ${Math.max(11, size * 0.34)}px Georgia, serif`;
  ctx.fillStyle = open ? '#d8ffe6' : '#ffe9a8';
  ctx.strokeStyle = 'rgba(0,0,0,0.7)';
  ctx.lineWidth = 3;
  const label = open ? 'EXIT OPEN' : 'EXIT';
  const lw = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(4,16,20,0.88)';
  roundRect(ctx, c.x - lw / 2, c.y - size * 0.78 - size * 0.3, lw, size * 0.52, 8);
  ctx.fill();
  ctx.fillStyle = open ? '#d8ffe6' : '#ffe9a8';
  ctx.fillText(label, c.x, c.y - size * 0.78);
  ctx.restore();
}

function bob(now, cell) { return Math.sin(now * 3 + cell.x * 1.3 + cell.y) * 0.06; }

function drawKey(ctx, level, cell, now) {
  const c = cellCenter(level, cell.x, cell.y + bob(now, cell));
  const s = c.size;
  ctx.save();
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 18;
  ctx.strokeStyle = '#ffd76a';
  ctx.fillStyle = '#ffd76a';
  ctx.lineWidth = s * 0.13;
  ctx.beginPath();
  ctx.arc(c.x - s * 0.16, c.y - s * 0.14, s * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.02, c.y);
  ctx.lineTo(c.x + s * 0.34, c.y + s * 0.36);
  ctx.stroke();
  ctx.lineWidth = s * 0.11;
  ctx.beginPath();
  ctx.moveTo(c.x + s * 0.18, c.y + s * 0.2);
  ctx.lineTo(c.x + s * 0.34, c.y + s * 0.12);
  ctx.moveTo(c.x + s * 0.3, c.y + s * 0.32);
  ctx.lineTo(c.x + s * 0.44, c.y + s * 0.22);
  ctx.stroke();
  ctx.restore();
}

function drawStar(ctx, level, cell, now) {
  const c = cellCenter(level, cell.x, cell.y + bob(now, cell));
  const s = c.size * 0.34;
  ctx.save();
  ctx.shadowColor = '#9fe8ff';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#c8f2ff';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.45 : s;
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + now * 0.8;
    const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTorch(ctx, level, cell, now) {
  const c = cellCenter(level, cell.x, cell.y);
  const s = c.size;
  const flicker = 1 + Math.sin(now * 11 + cell.x) * 0.14;
  ctx.save();
  ctx.shadowColor = '#ff9a3c';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#ff9a3c';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - s * 0.16, s * 0.17 * flicker, s * 0.3 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - s * 0.1, s * 0.09, s * 0.17 * flicker, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#7a4a22';
  ctx.lineWidth = s * 0.13;
  ctx.beginPath();
  ctx.moveTo(c.x, c.y + s * 0.05);
  ctx.lineTo(c.x, c.y + s * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawPick(ctx, level, cell, now) {
  const c = cellCenter(level, cell.x, cell.y + bob(now, cell));
  const s = c.size;
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(-0.6);
  ctx.strokeStyle = '#d8e6f2';
  ctx.lineWidth = s * 0.12;
  ctx.beginPath();
  ctx.arc(0, -s * 0.18, s * 0.36, Math.PI * 0.15, Math.PI * 0.85, true);
  ctx.stroke();
  ctx.strokeStyle = '#9a6a3c';
  ctx.lineWidth = s * 0.13;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.3);
  ctx.lineTo(0, s * 0.42);
  ctx.stroke();
  ctx.restore();
}

function drawWarden(ctx, level, warden, now) {
  const c = cellCenter(level, warden.pos.x, warden.pos.y);
  const s = c.size;
  const hover = Math.sin(now * 4 + warden.phase) * s * 0.05;
  ctx.save();
  ctx.shadowColor = warden.hunting ? '#ff5a5a' : '#b48cff';
  ctx.shadowBlur = warden.hunting ? 24 : 14;
  const grad = ctx.createRadialGradient(c.x, c.y - s * 0.15 + hover, s * 0.08, c.x, c.y + hover, s * 0.5);
  grad.addColorStop(0, warden.hunting ? '#ff9a8a' : '#cdb2ff');
  grad.addColorStop(1, warden.hunting ? '#8a1f2e' : '#4a2a7a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + hover, s * 0.36, s * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // One great eye, always watching the cartographer.
  const dx = level.player.pos.x - warden.pos.x;
  const dy = level.player.pos.y - warden.pos.y;
  const len = Math.hypot(dx, dy) || 1;
  ctx.fillStyle = '#fff6e0';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - s * 0.08 + hover, s * 0.2, s * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = warden.hunting ? '#c81e2e' : '#2c1650';
  ctx.beginPath();
  ctx.arc(c.x + (dx / len) * s * 0.07, c.y - s * 0.08 + hover + (dy / len) * s * 0.07, s * 0.1, 0, Math.PI * 2);
  ctx.fill();
  if (warden.hunting) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = `900 ${s * 0.55}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.fillText('!', c.x, c.y - s * 0.62 + hover);
  }
  ctx.restore();
}

function drawPlayer(ctx, game, now) {
  const level = game.level;
  const p = level.player;
  const c = cellCenter(level, p.pos.x, p.pos.y);
  const s = c.size;
  const walking = p.moveT < 1;
  const bobY = walking ? Math.abs(Math.sin(now * 16)) * s * 0.07 : Math.sin(now * 2.4) * s * 0.02;
  const blink = now < p.invulnerableUntil && Math.floor(now * 10) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.35;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + s * 0.4, s * 0.3, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cloak
  ctx.fillStyle = '#e8b13c';
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.3, c.y + s * 0.42 - bobY);
  ctx.quadraticCurveTo(c.x - s * 0.34, c.y - s * 0.18 - bobY, c.x, c.y - s * 0.3 - bobY);
  ctx.quadraticCurveTo(c.x + s * 0.34, c.y - s * 0.18 - bobY, c.x + s * 0.3, c.y + s * 0.42 - bobY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c78f24';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - s * 0.3 - bobY);
  ctx.quadraticCurveTo(c.x + s * 0.34, c.y - s * 0.18 - bobY, c.x + s * 0.3, c.y + s * 0.42 - bobY);
  ctx.lineTo(c.x, c.y + s * 0.42 - bobY);
  ctx.closePath();
  ctx.fill();
  // Face and hat
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath();
  ctx.arc(c.x, c.y - s * 0.28 - bobY, s * 0.21, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#173f3a';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - s * 0.42 - bobY, s * 0.34, s * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(c.x, c.y - s * 0.52 - bobY, s * 0.2, s * 0.16, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#24303a';
  const lookX = p.facing.x * s * 0.05, lookY = p.facing.y * s * 0.04;
  ctx.beginPath();
  ctx.arc(c.x - s * 0.08 + lookX, c.y - s * 0.27 - bobY + lookY, s * 0.032, 0, Math.PI * 2);
  ctx.arc(c.x + s * 0.08 + lookX, c.y - s * 0.27 - bobY + lookY, s * 0.032, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand, swinging as she walks.
  const swing = walking ? Math.sin(now * 16) * s * 0.08 : Math.sin(now * 2.4) * s * 0.03;
  const lx = c.x + p.facing.x * s * 0.36 + swing;
  const ly = c.y + s * 0.08 - bobY;
  ctx.save();
  ctx.shadowColor = '#ffe9a8';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffe9a8';
  roundRect(ctx, lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.3, s * 0.06);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#6b5320';
  ctx.lineWidth = Math.max(1.5, s * 0.045);
  roundRect(ctx, lx - s * 0.11, ly - s * 0.14, s * 0.22, s * 0.3, s * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawParticles(ctx, level) {
  for (const pt of level.particles) {
    const c = cellCenter(level, pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y, pt.size * c.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLanternGlow(ctx, level, now) {
  const c = cellCenter(level, level.player.pos.x, level.player.pos.y);
  const radius = c.size * (level.vision + 1.2) * (1 + Math.sin(now * 7) * 0.02);
  const grad = ctx.createRadialGradient(c.x, c.y, c.size * 0.4, c.x, c.y, radius);
  grad.addColorStop(0, 'rgba(255,233,168,0.20)');
  grad.addColorStop(0.6, 'rgba(255,217,106,0.07)');
  grad.addColorStop(1, 'rgba(255,217,106,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(c.x, c.y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawPanel(ctx, game, now) {
  const level = game.level;
  const theme = level.config.theme;
  ctx.fillStyle = theme.panel;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  ctx.fill();
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 2;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 18);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const x = PANEL.x + 22;
  let y = PANEL.y + 46;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText('TIDECHART', x, y);
  y += 26;
  ctx.fillStyle = theme.accent;
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText('the sunken maze', x, y);
  y += 34;
  ctx.fillStyle = '#eaf6f2';
  ctx.font = '700 19px Georgia, serif';
  wrapText(ctx, level.config.name, x, y, PANEL.width - 44, 24);
  y += 52;

  // Timed and counted, big enough to read at a glance.
  stat(ctx, x, y, 'TIME', formatTime(level.time), theme);
  stat(ctx, x + 150, y, 'STEPS', String(level.steps), theme);
  y += 62;
  stat(ctx, x, y, 'SCORE', String(game.score), theme);
  stat(ctx, x + 150, y, 'PAR', formatTime(level.config.par), theme);
  y += 58;

  ctx.font = '700 20px Georgia, serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`🗝 Keys ${level.keysGot}/${level.config.keys}`, x, y);
  ctx.fillStyle = exitOpen(level) ? '#7dffb0' : '#ffb37c';
  ctx.font = '700 17px Georgia, serif';
  ctx.fillText(exitOpen(level) ? 'GATE OPEN!' : 'gate chained', x + 150, y);
  y += 34;
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#ff8a9a';
  ctx.fillText('♥'.repeat(level.hearts) + '♡'.repeat(Math.max(0, 3 - level.hearts)), x, y);
  ctx.fillStyle = '#c8f2ff';
  ctx.font = '700 18px Georgia, serif';
  ctx.fillText(`★ ${level.starsGot}/${level.config.stars}`, x + 90, y);
  ctx.fillStyle = '#eaf6f2';
  ctx.fillText(`⛏ ${level.pickCount}`, x + 180, y);
  ctx.fillText(`🧵 ${level.hintsLeft}`, x + 240, y);
  y += 30;

  ctx.fillStyle = theme.accent;
  ctx.font = '900 16px Georgia, serif';
  ctx.fillText('YOUR CHART — fills as you explore', x, y);
  y += 10;
  drawMinimap(ctx, game, x, y, PANEL.width - 44, 148);
  y += 164;

  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 16px Georgia, serif';
  ctx.fillText('OBJECTIVE', x, y);
  y += 24;
  ctx.fillStyle = '#eaf6f2';
  ctx.font = '16px Georgia, serif';
  const objective = exitOpen(level)
    ? 'The gate is open. Reach the EXIT before the wardens catch you.'
    : `Find ${level.config.keys - level.keysGot} more brass tide-key(s), then escape through the gate.`;
  y = wrapText(ctx, objective, x, y, PANEL.width - 44, 21) + 8;

  ctx.fillStyle = 'rgba(234,246,242,0.78)';
  ctx.font = '15px Georgia, serif';
  const controls = [
    'WASD / arrows — walk (hold to flow)',
    'Click a tile — chart a path there',
    'H hint thread · P pause · R restart',
    'M mute · swipe works on touch',
  ];
  for (const line of controls) {
    ctx.fillText(line, x, y);
    y += 21;
  }
}

function stat(ctx, x, y, label, value, theme) {
  ctx.fillStyle = theme.accent;
  ctx.font = '900 14px Georgia, serif';
  ctx.fillText(label, x, y - 26);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 36px Georgia, serif';
  ctx.fillText(value, x, y + 8);
}

function drawMinimap(ctx, game, x, y, w, h) {
  const level = game.level;
  const { maze } = level;
  const theme = level.config.theme;
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  const cw = w / maze.cols, ch = h / maze.rows;
  const cell = Math.min(cw, ch);
  const ox = x + (w - cell * maze.cols) / 2;
  const oy = y + (h - cell * maze.rows) / 2;
  for (let gy = 0; gy < maze.rows; gy++) {
    for (let gx = 0; gx < maze.cols; gx++) {
      if (!level.explored.has(keyOf(gx, gy))) continue;
      ctx.fillStyle = maze.grid[gy][gx] === 1 ? theme.wall : '#ffe9a8';
      ctx.globalAlpha = maze.grid[gy][gx] === 1 ? 0.85 : 0.92;
      ctx.fillRect(ox + gx * cell, oy + gy * cell, cell + 0.5, cell + 0.5);
    }
  }
  ctx.globalAlpha = 1;
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const k of level.keys) if (!k.got && level.explored.has(keyOf(k.x, k.y))) dot(k.x, k.y, '#ffd76a', cell * 0.42);
  dot(maze.exit.x, maze.exit.y, exitOpen(level) ? '#7dffb0' : '#ffb37c', cell * 0.5);
  for (const warden of level.wardens) {
    if (level.explored.has(keyOf(warden.cell.x, warden.cell.y))) dot(warden.cell.x, warden.cell.y, '#ff5a5a', cell * 0.4);
  }
  dot(level.player.pos.x, level.player.pos.y, '#ffffff', cell * 0.52);
  dot(level.player.pos.x, level.player.pos.y, '#e8b13c', cell * 0.34);
  const exploredShare = Math.round((level.explored.size / (maze.cols * maze.rows)) * 100);
  ctx.fillStyle = theme.accent;
  ctx.font = '700 14px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; roundRect(ctx, x + w - 104, y + 6, 98, 22, 8); ctx.fill(); ctx.fillStyle = theme.accent; ctx.fillText(exploredShare + '% charted', x + w - 12, y + 22);
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y);
      line = word;
      y += lineHeight;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lineHeight; }
  return y;
}

function drawMessage(ctx, text) {
  ctx.font = '700 21px Georgia, serif';
  const w = Math.min(860, ctx.measureText(text).width + 48);
  const x = (BOARD.x + BOARD.width / 2) - w / 2;
  const y = VIEW.height - 74;
  ctx.fillStyle = 'rgba(5,18,24,0.88)';
  roundRect(ctx, x, y, w, 48, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.7)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, 48, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(text, BOARD.x + BOARD.width / 2, y + 32);
  ctx.textAlign = 'left';
}

function dim(ctx) {
  ctx.fillStyle = 'rgba(4,12,18,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawTitle(ctx, game, now) {
  dim(ctx);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#7fd8a4';
  ctx.font = '700 22px Georgia, serif';
  ctx.fillText('✦  A LANTERN, A CHART, AND A DROWNED LABYRINTH  ✦', cx, 150);
  ctx.save();
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 34;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 104px Georgia, serif';
  ctx.fillText('TIDECHART', cx, 252);
  ctx.restore();
  ctx.fillStyle = '#eaf6f2';
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('the sunken maze', cx, 300);
  ctx.font = '21px Georgia, serif';
  const lines = [
    'You are the cartographer. The tide took the old charts,',
    'and the wardens took the keys. Chart three flooded mazes,',
    'gather every brass tide-key, and escape through the gate.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 356 + i * 30));
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#bfe6d8';
  RULES_TEXT.forEach((line, i) => ctx.fillText(line, cx, 472 + i * 27));
  const pulse = 0.75 + 0.25 * Math.sin(now * 3.4);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd76a';
  roundRect(ctx, cx - 190, 592, 380, 62, 16);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#24303a';
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText('▶  BEGIN CHARTING', cx, 633);
  ctx.fillStyle = 'rgba(234,246,242,0.8)';
  ctx.font = '17px Georgia, serif';
  ctx.fillText('Enter or click · WASD / arrows / click-to-walk · H hint · P pause', cx, 688);
  ctx.textAlign = 'left';
}

function drawOverlay(ctx, title, lines) {
  dim(ctx);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 58px Georgia, serif';
  ctx.fillText(title, cx, 300);
  ctx.fillStyle = '#eaf6f2';
  ctx.font = '23px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, cx, 362 + i * 38));
  ctx.textAlign = 'left';
}

function drawLevelDone(ctx, game) {
  const level = game.level;
  drawOverlay(ctx, 'Chart Complete!', [
    `${level.config.short} escaped in ${formatTime(level.finishedAt)} · ${level.steps} steps · ★ ${level.starsGot}/${level.config.stars}`,
    `Score so far: ${game.score}`,
    'The tide rises. Press Enter for the next chart.',
  ]);
}

function drawWon(ctx, game) {
  dim(ctx);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = '#ffd76a';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '900 72px Georgia, serif';
  ctx.fillText('THE MAZE IS CHARTED', cx, 240);
  ctx.restore();
  ctx.fillStyle = '#7dffb0';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillText(gradeFor(game), cx, 304);
  ctx.fillStyle = '#eaf6f2';
  ctx.font = '26px Georgia, serif';
  const lines = [
    `Final score  ${game.score}`,
    `Total time  ${formatTime(game.totalTime)}   ·   Steps  ${game.totalSteps}   ·   Ink-stars  ${game.totalStars}`,
    'Every corridor inked, every gate unchained. The tide can keep the rest.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, cx, 372 + i * 44));
  ctx.fillStyle = '#ffd76a';
  ctx.font = '900 26px Georgia, serif';
  ctx.fillText('Press Enter to chart it again', cx, 560);
  ctx.textAlign = 'left';
}
