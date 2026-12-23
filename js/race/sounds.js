// The sounds of the race: a humming toy engine that never stops, and the rest.
import { ready, speaker, tone, hiss } from '../audio.js';

let e = null; // the engine, once there is sound
/** v: speed as part of the top speed. slide and rough: 0..1. Call it every frame; it falls silent by itself with volume 0. */
export function engine(v, volume, { turbo = 0, slide = 0, rough = 0 } = {}) {
  const s = speaker(); if (!s) { if (e) hushEngine(); return; }
  if (!e || e.ctx !== s.ctx) {
    const { ctx, out, noise } = s, g = ctx.createGain(), low = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
    g.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 700; a.type = 'sawtooth'; b.type = 'square'; a.connect(low); b.connect(low); low.connect(g); g.connect(out);
    n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 0.8; ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(out); a.start(); b.start(); n.start(); e = { ctx, g, low, a, b, nf, ng };
  }
  const t = s.ctx.currentTime, to = (p, x) => p.setTargetAtTime(x, t, 0.06), gear = v < 0.35 ? v / 0.35 : v < 0.7 ? 0.45 + ((v - 0.35) / 0.35) * 0.55 : 0.6 + ((v - 0.7) / 0.5) * 0.5, f = 62 + gear * 95 + turbo * 28;
  to(e.a.frequency, f); to(e.b.frequency, f * 1.505); to(e.low.frequency, 420 + v * 900 + turbo * 700); to(e.g.gain, volume * (0.055 + v * 0.045));
  to(e.nf.frequency, rough ? 900 : 2600); to(e.ng.gain, volume * Math.max(rough * 0.16, slide * 0.1) * Math.min(1, v * 2));
}
export function hushEngine() { if (e) { const t = e.ctx.currentTime; e.g.gain.setTargetAtTime(0, t, 0.05); e.ng.gain.setTargetAtTime(0, t, 0.05); } }

const tune = (notes, step, vol, type = 'triangle') => ready() && notes.forEach((f, k) => f && tone(f, f, step * 1.7, vol, type, k * step));
export const race = {
  count: () => ready() && tone(440, 440, 0.22, 0.32, 'square'),
  go: () => ready() && (tone(880, 880, 0.7, 0.3, 'square'), tone(1320, 1320, 0.7, 0.16, 'triangle')),
  spark: (gold) => ready() && tone(gold ? 1300 : 900, gold ? 1900 : 1200, 0.12, 0.14, 'triangle'),
  turbo: () => ready() && (hiss(0.6, 0.4, 700, 5200), tone(180, 620, 0.4, 0.18, 'sawtooth')),
  wall: () => ready() && (hiss(0.22, 0.55, 1600, 200), tone(120, 50, 0.18, 0.4, 'triangle')),
  lap: () => tune([784, 1047], 0.1, 0.2),
  last: () => tune([784, 988, 1175, 1568], 0.09, 0.2),
  home: () => tune([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.22),
  other: () => tune([659, 784], 0.08, 0.1),
};
