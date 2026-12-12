// Boot and the fixed-step loop: canvas scaling, input wiring, and
// turning world events into sound and screen-reader announcements.

import { VIEW } from './config.js';
import {
  createGame, startRun, loadLevel, nextLevel, update,
  stepPlayer, walkTo, useHint, say,
} from './world.js';
import { draw, screenToCell } from './render.js';
import { attachInput } from './input.js';
import { ensureAudio, playEvent, toggleMute } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const game = createGame();
game.events = [];
loadLevel(game, 0);
game.screen = 'title';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) stageShot(game, shot);

let scale = 1;
let offsetX = 0;
let offsetY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  offsetX = (canvas.width - VIEW.width * scale) / 2;
  offsetY = (canvas.height - VIEW.height * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

function announce(text) { status.textContent = text; }

function confirm() {
  ensureAudio();
  if (game.screen === 'title' || game.screen === 'won' || game.screen === 'lost') {
    startRun(game);
    announce('Chart one. Find the brass tide-keys and escape through the gate.');
  } else if (game.screen === 'levelDone') {
    nextLevel(game);
    announce(game.level.config.name);
  } else if (game.screen === 'paused') {
    game.screen = 'play';
  }
}

attachInput(canvas, {
  onDirection(dir) {
    ensureAudio();
    if (game.screen !== 'play') return;
    game.level.player.path = [];
    const before = game.level.steps;
    stepPlayer(game, dir);
    if (game.level.steps > before) playEvent('step');
  },
  onSwipe() {},
  onTap(clientX, clientY) {
    ensureAudio();
    const rect = canvas.getBoundingClientRect();
    const dpr = canvas.width / rect.width;
    const sx = ((clientX - rect.left) * dpr - offsetX) / scale;
    const sy = ((clientY - rect.top) * dpr - offsetY) / scale;
    if (game.screen !== 'play') { confirm(); return; }
    const cell = screenToCell(game.level, sx, sy);
    if (walkTo(game, cell)) {
      announce('Charting a path there.');
    } else {
      say(game, 'No path charted to that tile — try a corridor you can see.');
    }
  },
  onConfirm: confirm,
  onHint() {
    ensureAudio();
    if (game.screen === 'play') useHint(game);
  },
  onPause() {
    if (game.screen === 'play') game.screen = 'paused';
    else if (game.screen === 'paused') game.screen = 'play';
  },
  onRestart() {
    if (game.screen === 'play' || game.screen === 'paused' || game.screen === 'lost') {
      loadLevel(game, game.levelIndex);
      game.screen = 'play';
      say(game, 'Chart redrawn. The tide resets, the wardens reset.');
    }
  },
  onMute() {
    ensureAudio();
    say(game, toggleMute() ? 'Sound off.' : 'Sound on.');
  },
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;
function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.1, now - last / 1000);
  last = nowMs;
  if (!shot) {
    accumulator += dt;
    while (accumulator >= STEP) {
      update(game, STEP);
      accumulator -= STEP;
    }
  }
  for (const event of game.events.splice(0)) playEvent(event);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#050d12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  draw(ctx, game, shot ? 12.5 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
