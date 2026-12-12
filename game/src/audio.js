// Synthesized sound: no audio files, just Web Audio oscillators.
// A soft tide-pad hums under everything; pickups chime, wardens thud.

let ctx = null;
let muted = false;
let padStarted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { ctx = null; }
  if (ctx && !padStarted) {
    padStarted = true;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    gain.connect(ctx.destination);
    for (const freq of [110, 164.8, 220]) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07 + freq / 4000;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain).connect(gain.gain);
      osc.connect(gain);
      osc.start();
      lfo.start();
    }
  }
}

export function toggleMute() {
  muted = !muted;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export function playEvent(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'key': tone(880, 0.18, 'triangle', 0.2); tone(1318, 0.3, 'triangle', 0.18, null, 0.09); break;
    case 'star': tone(1568, 0.16, 'sine', 0.14, 2093); break;
    case 'torch': tone(523, 0.25, 'triangle', 0.16, 784); break;
    case 'pick': tone(392, 0.12, 'square', 0.07); tone(587, 0.16, 'square', 0.07, null, 0.07); break;
    case 'break': tone(140, 0.3, 'sawtooth', 0.18, 55); tone(90, 0.4, 'triangle', 0.2, 45, 0.03); break;
    case 'bump': tone(120, 0.09, 'triangle', 0.1, 90); break;
    case 'locked': tone(220, 0.16, 'square', 0.09); tone(196, 0.22, 'square', 0.09, null, 0.12); break;
    case 'hurt': tone(330, 0.4, 'sawtooth', 0.2, 82); break;
    case 'hint': tone(1047, 0.35, 'sine', 0.12, 1568); break;
    case 'win':
      [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.4, 'triangle', 0.18, null, i * 0.11));
      break;
    case 'step': tone(180 + Math.random() * 40, 0.05, 'triangle', 0.035); break;
    default: break;
  }
}
