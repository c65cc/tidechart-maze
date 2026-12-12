// Input: WASD / arrows to walk (hold to keep walking), click or tap a
// tile to pathfind there, swipe on touch screens. H hint, P pause,
// R restart the chart, M mute, Enter to confirm screens.

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 }, KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 }, KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 }, KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 }, KeyD: { x: 1, y: 0 },
};

export function attachInput(canvas, handlers) {
  const held = new Set();
  let touchStart = null;

  window.addEventListener('keydown', (event) => {
    if (KEY_DIRS[event.code]) {
      event.preventDefault();
      if (!held.has(event.code)) {
        held.add(event.code);
        handlers.onDirection(KEY_DIRS[event.code]);
      }
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      handlers.onConfirm();
    } else if (event.code === 'KeyH') handlers.onHint();
    else if (event.code === 'KeyP' || event.code === 'Escape') handlers.onPause();
    else if (event.code === 'KeyR') handlers.onRestart();
    else if (event.code === 'KeyM') handlers.onMute();
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  // While a direction is held, keep feeding it to the walker so
  // corridors flow without re-pressing.
  setInterval(() => {
    for (const code of held) {
      handlers.onDirection(KEY_DIRS[code]);
      break;
    }
  }, 90);

  canvas.addEventListener('pointerdown', (event) => {
    touchStart = { x: event.clientX, y: event.clientY, time: performance.now() };
  });

  canvas.addEventListener('pointerup', (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    const dist = Math.hypot(dx, dy);
    touchStart = null;
    if (dist > 36) {
      const dir = Math.abs(dx) > Math.abs(dy)
        ? { x: Math.sign(dx), y: 0 }
        : { x: 0, y: Math.sign(dy) };
      handlers.onDirection(dir);
      handlers.onSwipe(dir);
    } else {
      handlers.onTap(event.clientX, event.clientY);
    }
  });
}
