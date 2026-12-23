// All sound is synthesised, so there is nothing to download.
let ctx = null, out = null, noise = null, musicOut = null, musicTimer = 0, nextAt = 0, step = 0;
export const sound = { on: true, music: false, quiet: false };

/** Browsers only allow audio after a tap, so call this from one. */
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor(); comp.connect(ctx.destination);
    out = ctx.createGain(); out.gain.value = 0.8; out.connect(comp);
    musicOut = ctx.createGain(); musicOut.gain.value = 0.16; musicOut.connect(comp);
    noise = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume();
}
const ready = () => ctx && ctx.state === 'running' && sound.on && !sound.quiet;

function tone(freq, to, dur, vol, type = 'sine', delay = 0, dest = out) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
function hiss(dur, vol, from, to, delay = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
}
let lastBoom = 0;
export const sfx = {
  fire: () => ready() && (tone(190, 55, 0.22, 0.5, 'triangle'), hiss(0.16, 0.35, 2600, 300)),
  boom: (r = 4) => {
    if (!ready()) return;
    const crowd = ctx.currentTime - lastBoom < 0.08 ? 0.45 : 1; lastBoom = ctx.currentTime;
    const v = Math.min(1, 0.35 + r * 0.09) * crowd;
    tone(130 - r * 6, 28, 0.35 + r * 0.06, v, 'sine'); hiss(0.35 + r * 0.09, v * 0.75, 1800, 90);
  },
  glass: () => ready() && [2093, 3136, 4699].forEach((f, k) => tone(f, f * 0.995, 0.9 - k * 0.2, 0.13, 'sine', k * 0.012)),
  crate: () => ready() && [523, 659, 784, 1047].forEach((f, k) => tone(f, f, 0.22, 0.2, 'triangle', k * 0.07)),
  heal: () => ready() && [392, 494, 587].forEach((f, k) => tone(f, f, 0.35, 0.18, 'sine', k * 0.1)),
  hop: () => ready() && tone(220, 1400, 0.35, 0.22, 'sine'),
  vortex: () => ready() && (tone(90, 340, 1.3, 0.25, 'sawtooth'), hiss(1.3, 0.3, 300, 3000)),
  dig: () => ready() && hiss(0.09, 0.25, 500, 150),
  crack: () => ready() && (hiss(1.6, 0.8, 900, 60), tone(70, 26, 1.5, 0.6), [0, 0.12, 0.3, 0.55].forEach((d) => hiss(0.07, 0.6, 7000, 1500, d))),
  splash: () => ready() && (hiss(0.6, 0.5, 5000, 400), tone(300, 90, 0.3, 0.2)),
  ko: () => ready() && [784, 622, 523, 392].forEach((f, k) => tone(f, f * 0.97, 0.25, 0.22, 'square', 0.1 + k * 0.12)),
  tap: () => ready() && tone(700, 900, 0.05, 0.12, 'triangle'),
  lock: () => ready() && [659, 988].forEach((f, k) => tone(f, f, 0.12, 0.2, 'triangle', k * 0.07)),
  tick: () => ready() && tone(1200, 1200, 0.05, 0.12, 'square'),
  turn: () => ready() && [784, 988, 1175].forEach((f, k) => tone(f, f, 0.18, 0.16, 'triangle', k * 0.08)),
  win: () => ready() && [523, 659, 784, 1047, 784, 1047].forEach((f, k) => tone(f, f, 0.3, 0.22, 'triangle', k * 0.13)),
};
export const buzz = (p) => { try { if (sound.on && !sound.quiet && navigator.vibrate) navigator.vibrate(p); } catch { /* unsupported */ } };

// Music box: traditional carols (public domain), as [midi note, beats].
const TUNES = [
  // Jingle Bells, chorus
  [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
    [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4], [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5], [79, 1], [79, 1], [77, 1], [74, 1], [72, 4], [0, 2]],
  // Deck the Halls
  [[79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2],
    [79, 1.5], [77, 0.5], [76, 1], [74, 1], [72, 1], [74, 1], [76, 1], [72, 1], [74, 0.5], [76, 0.5], [77, 0.5], [74, 0.5], [76, 1.5], [74, 0.5], [72, 1], [71, 1], [72, 2], [0, 2]],
];
let tune = 0;
export function setMusic(on) {
  sound.music = on; clearInterval(musicTimer);
  if (!on || !ctx) return;
  step = 0; nextAt = ctx.currentTime + 0.1;
  musicTimer = setInterval(() => {
    if (!sound.on || ctx.state !== 'running') { nextAt = ctx.currentTime + 0.1; return; }
    while (nextAt < ctx.currentTime + 0.4) {
      const [n, b] = TUNES[tune][step], d = b * 0.36;
      if (n) {
        const f = 440 * 2 ** ((n - 69) / 12), at = nextAt - ctx.currentTime;
        tone(f, f, 0.7 + d * 0.5, 0.6, 'sine', at, musicOut); tone(f * 4, f * 4, 0.25, 0.12, 'sine', at, musicOut); tone(f / 2, f / 2, 0.6, 0.22, 'triangle', at, musicOut);
      }
      nextAt += d;
      if (++step >= TUNES[tune].length) { step = 0; tune = (tune + 1) % TUNES.length; }
    }
  }, 120);
}
