// The sounds of the gift tower. The real ones come from sounds/stack.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, duck, sfx } from '../audio.js';

let last = 0;
/** A whole tower hits the snow at once; keep it a pleasant rumble. */
const spaced = () => { const now = performance.now(); if (now - last < 40) return false; last = now; return true; };
const notes = [523, 587, 659, 784, 880, 1047, 1175, 1319];
const simple = {
  arrive: () => ready() && hiss(0.5, 0.12, 300, 900), release: () => ready() && (tone(900, 500, 0.05, 0.2, 'square'), hiss(0.18, 0.12, 1800, 500)),
  land: (k, v) => ready() && (tone(k === 7 ? 900 : k === 8 ? 120 : 210, k === 7 ? 700 : 90, k === 7 ? 0.25 : 0.12, Math.min(0.42, 0.1 + v * 0.03), k === 7 ? 'sine' : 'triangle'), hiss(0.09, Math.min(0.3, v * 0.03), 1500, 300)),
  perfect: (row) => ready() && [0, 4, 7].forEach((_, i) => tone(notes[Math.min(7, row + i * 2 - 1)] || 523, notes[Math.min(7, row + i * 2 - 1)] || 523, 0.25, 0.17, 'triangle', 0.05 + i * 0.07)),
  creak: (v) => ready() && tone(170 + v * 90, 130 + v * 40, 0.22, 0.04 + 0.05 * v, 'sawtooth'), off: () => ready() && tone(880, 220, 0.55, 0.12, 'sine'),
  thud: (v) => ready() && spaced() && (tone(140, 60, 0.13, Math.min(0.4, 0.05 + v * 0.025), 'sine'), hiss(0.09, Math.min(0.28, v * 0.02), 1000, 250)),
  slide: () => ready() && (hiss(1.9, 0.5, 260, 700), tone(70, 45, 1.7, 0.25, 'sine')), breath: () => ready() && hiss(0.55, 0.22, 400, 1600), gust: () => ready() && hiss(0.8, 0.42, 1800, 350),
  finish: () => ready() && [523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, f, 0.3, 0.16, 'triangle', k * 0.09)), back: () => ready() && [392, 523, 784].forEach((f, k) => tone(f, f, 0.18, 0.16, 'triangle', k * 0.08)),
  lost: () => ready() && [392, 330, 262].forEach((f, k) => tone(f, f * 0.94, 0.24, 0.15, 'triangle', 0.25 + k * 0.17)), gasp: () => ready() && hiss(0.35, 0.16, 700, 1500), cheer: () => ready() && hiss(0.7, 0.14, 1200, 2200), whee: () => ready() && tone(500, 1300, 0.6, 0.1, 'sine', 0.3),
};
const FEW = { most: 3, gap: 0.04, crowd: 0.35, wiggle: 0.06 };
/** What each kind of present sounds like when it lands, in the order of KINDS in sim.js. */
export const LAND = ['parcel', 'parcel', 'parcel', 'longparcel', 'parcel', 'bigparcel', 'toydrum', 'baubleland', 'puddingland', 'biscuitland'];
const real = {
  arrive: () => S('burner', { most: 2, vol: 0.55 }), release: () => S('letgo', { most: 2, wiggle: 0.05 }), land: (k, v) => S(LAND[k] || 'parcel', { ...FEW, vol: Math.min(1, 0.35 + v * 0.055), rate: k === 4 ? 1.18 : k === 2 ? 1.06 : 1 }),
  perfect: (row) => S('perfectdrop', { most: 2, rate: 2 ** (Math.min(7, row - 1) / 12 * 1.5) }), creak: (v) => S('towercreak', { most: 2, gap: 0.25, vol: 0.25 + v * 0.6, rate: 0.9 + v * 0.2, wiggle: 0.08 }), off: () => S('slipoff', { most: 1, gap: 0.6, vol: 0.55 }),
  thud: (v) => S('snowthud', { most: 5, gap: 0.035, crowd: 0.3, vol: Math.min(1, 0.12 + v * 0.05), wiggle: 0.12 }), slide: () => S('avalanche', { most: 1 }) && (duck(2.2, 0.3), true), breath: () => S('deepbreath', { most: 2 }), gust: () => S('cloudpuff', { most: 2 }),
  finish: () => S('towerdone', { most: 1 }) && (duck(3, 0.1), true), back: () => S('backagain', { most: 1 }), lost: () => S('canelost', { delay: 0.2 }), gasp: () => S('crowdgasp', { most: 1 }), cheer: () => S('crowdcheer', { most: 1, vol: 0.8 }), whee: () => S('penguinwhee', { most: 1, vol: 0.8 }),
};
export const stack = {};
for (const n of Object.keys(simple)) stack[n] = (...a) => { if (ready() && !real[n](...a)) simple[n](...a); };
export { sfx };
