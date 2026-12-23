// The sounds of a round of golf, built from the shared tones.
import { ready, tone, hiss } from '../audio.js';

let last = 0;
/** Many balls hit many things at once; keep it a pleasant patter. */
const spaced = () => { const now = performance.now(); if (now - last < 45) return false; last = now; return true; };
export const golf = {
  putt: (pull) => ready() && (tone(620 + pull * 260, 240, 0.09, 0.22 + pull * 0.2, 'triangle'), hiss(0.05, 0.2 + pull * 0.3, 3800, 900)),
  wall: (v) => ready() && spaced() && (tone(250 + v * 9, 130, 0.08, Math.min(0.34, 0.05 + v * 0.02), 'triangle'), hiss(0.03, Math.min(0.2, v * 0.012), 2600, 700)),
  bump: () => ready() && spaced() && (tone(190, 520, 0.16, 0.3, 'square'), tone(380, 900, 0.14, 0.14, 'sine', 0.02)),
  drop: () => ready() && [0, 0.07, 0.12, 0.16, 0.19].forEach((d, k) => tone(520 - k * 55, 300 - k * 30, 0.06, 0.3 - k * 0.045, 'triangle', d)),
  suck: () => ready() && (tone(520, 120, 0.4, 0.22, 'sine'), hiss(0.45, 0.3, 2400, 200)),
  pop: () => ready() && (tone(140, 620, 0.13, 0.34, 'sine'), hiss(0.1, 0.3, 900, 3200)),
  splash: () => ready() && (hiss(0.55, 0.6, 1400, 260), tone(420, 110, 0.35, 0.2, 'sine'), tone(700, 1100, 0.07, 0.1, 'sine', 0.3), tone(900, 1400, 0.06, 0.08, 'sine', 0.42)),
  stretch: (pull) => ready() && tone(130 + pull * 210, 140 + pull * 220, 0.04, 0.05, 'triangle'),
  good: () => ready() && [659, 784, 988].forEach((f, k) => tone(f, f, 0.2, 0.17, 'triangle', 0.2 + k * 0.08)),
};
