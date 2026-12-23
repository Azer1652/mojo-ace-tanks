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
/** Games with sounds of their own build them from these. Always ask ready() first. */
export const ready = () => ctx && ctx.state === 'running' && sound.on && !sound.quiet;

export function tone(freq, to, dur, vol, type = 'sine', delay = 0, dest = out) {
  const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.02);
}
export function hiss(dur, vol, from, to, delay = 0) {
  const t = ctx.currentTime + delay, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = 'lowpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
}
/** For sounds that go on and on, such as an engine: { ctx, out, noise }, or null. */
export const speaker = () => (ready() ? { ctx, out, noise } : null);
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
  pop: () => ready() && (tone(320, 120, 0.07, 0.28, 'square'), hiss(0.05, 0.2, 3000, 700)),
  // The first notes of the carol. Then the bang.
  hush: () => ready() && [[784, 0, 0.75], [880, 0.62, 0.3], [784, 0.86, 0.5], [659, 1.3, 1.4]].forEach(([f, d, l]) => { tone(f, f, l, 0.2, 'sine', d); tone(f * 4, f * 4, 0.2, 0.04, 'sine', d); }),
  gallop: () => ready() && Array.from({ length: 27 }, (_, k) => k).forEach((k) => tone(k % 3 === 2 ? 150 : 110, 45, 0.09, 0.4, 'triangle', Math.floor(k / 3) * 0.3 + (k % 3) * 0.085)),
  overkill: () => ready() && [[392, 0], [392, 0.12], [392, 0.24], [523, 0.36]].forEach(([f, d], k) => { tone(f, f, k === 3 ? 0.7 : 0.1, 0.2, 'sawtooth', d); tone(f * 1.5, f * 1.5, k === 3 ? 0.7 : 0.1, 0.12, 'square', d); }),
  creak: () => ready() && [0, 0.2, 0.4, 0.6].forEach((d, k) => tone(150 + k * 40, 210 + k * 50, 0.16, 0.12, 'sawtooth', d)),
  snap: () => ready() && (hiss(0.05, 1, 9000, 3000), hiss(0.5, 0.35, 4000, 300, 0.03), [1047, 1319, 1568, 2093].forEach((f, k) => tone(f, f, 0.3, 0.12, 'triangle', 0.1 + k * 0.06))),
  rimshot: () => ready() && (tone(180, 120, 0.12, 0.5, 'triangle'), tone(130, 85, 0.14, 0.5, 'triangle', 0.16), hiss(0.08, 0.5, 6000, 2000, 0.36), hiss(0.9, 0.35, 11000, 5000, 0.36)),
  /** Squeaky nonsense in time with the words. voice 0..1 sets the pitch. */
  talk: (text, voice = 0.5) => {
    if (!ready()) return;
    const base = 380 * 2 ** (voice * 1.2), ask = text.endsWith('?'), loud = text.endsWith('!') ? 0.13 : 0.09;
    let t = 0, k = 0;
    for (const ch of text.toLowerCase()) {
      if (t > 1.8) break;
      if (!/[a-z]/.test(ch)) { t += ch === ' ' ? 0.035 : 0.07; continue; }
      if (k++ % 2) continue;
      const f = base * ('aeiou'.includes(ch) ? 1.2 : 0.92) * (1 + (((ch.charCodeAt(0) * 7) % 9) - 4) * 0.04) * (ask ? 1 + t * 0.22 : 1.08 - t * 0.08);
      tone(f, f * 1.14, 0.075, loud, 'square', t); tone(f * 2.5, f * 2.2, 0.06, loud * 0.5, 'sine', t); t += 0.072;
    }
  },
  ghost: () => ready() && (tone(330, 700, 0.5, 0.16, 'sine'), tone(700, 280, 0.8, 0.16, 'sine', 0.48), tone(334, 708, 0.5, 0.08, 'triangle'), tone(708, 284, 0.8, 0.08, 'triangle', 0.48)),
  splat: () => ready() && (hiss(0.14, 0.7, 3200, 500), tone(240, 90, 0.12, 0.3, 'triangle')),
  gust: () => ready() && (hiss(1.4, 0.5, 400, 2600), hiss(0.8, 0.35, 2600, 300, 1.0)),
  shield: () => ready() && [330, 494, 740].forEach((f, k) => tone(f, f * 1.01, 0.5, 0.16, 'triangle', k * 0.06)),
  soak: () => ready() && (tone(980, 640, 0.18, 0.2, 'triangle'), tone(1470, 1200, 0.12, 0.1)),
  freeze: () => ready() && [1760, 2217, 2637, 3520].forEach((f, k) => tone(f, f * 1.02, 0.4, 0.09, 'sine', k * 0.05)),
  zap: () => ready() && (tone(1500, 90, 0.22, 0.22, 'sawtooth'), hiss(0.16, 0.35, 8000, 1200)),
  swap: () => ready() && (tone(300, 1200, 0.25, 0.2), tone(1200, 300, 0.25, 0.2, 'sine', 0.2)),
  leap: () => ready() && tone(260, 620, 0.2, 0.22, 'triangle'),
  lay: () => ready() && tone(620, 380, 0.09, 0.16, 'square'),
  sneeze: () => ready() && (hiss(0.18, 0.12, 700, 3000), hiss(0.5, 0.8, 5200, 500, 0.12)),
  bell: () => ready() && [220, 440, 528, 660, 1108].forEach((f, k) => tone(f, f * 0.998, 2.4 - k * 0.35, 0.26 - k * 0.04)),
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
  drum: (secs) => { if (ready()) for (let t = 0; t < secs; t += 0.055) hiss(0.07, 0.07 + 0.2 * (t / secs), 5200, 1600, t); },
  slow: () => ready() && (tone(420, 60, 1.3, 0.3, 'sawtooth'), hiss(1.5, 0.35, 2600, 120)),
  tada: () => ready() && [[523, 0, 0.12], [659, 0, 0.12], [523, 0.16, 0.8], [659, 0.16, 0.8], [784, 0.16, 0.8], [1047, 0.16, 0.8]].forEach(([f, d, l]) => tone(f, f, l, 0.15, 'sawtooth', d)),
  fanfare: () => ready() && [[523, 0, 0.14], [523, 0.15, 0.14], [523, 0.3, 0.14], [523, 0.45, 0.4], [415, 0.9, 0.35], [466, 1.3, 0.35], [523, 1.7, 0.2], [466, 1.95, 0.16], [523, 2.12, 1.2]].forEach(([f, d, l]) => { tone(f, f, l, 0.16, 'sawtooth', d); tone(f * 1.25, f * 1.25, l, 0.1, 'sawtooth', d); tone(f * 1.5, f * 1.5, l, 0.1, 'square', d); }),
  firework: () => ready() && (tone(500, 1500, 0.25, 0.05, 'sine'), hiss(0.5, 0.22, 2500, 200, 0.22), [0.4, 0.48, 0.55, 0.65].forEach((d) => hiss(0.03, 0.14, 9000, 4000, d))),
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
