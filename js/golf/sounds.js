// The sounds of a round of golf. The real ones come from sounds/golf.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, drone, duck, sfx } from '../audio.js';

let last = 0;
/** Many balls hit many things at once; keep it a pleasant patter. */
const spaced = () => { const now = performance.now(); if (now - last < 45) return false; last = now; return true; };
const simple = {
  putt: (pull) => ready() && (tone(620 + pull * 260, 240, 0.09, 0.22 + pull * 0.2, 'triangle'), hiss(0.05, 0.2 + pull * 0.3, 3800, 900)),
  wall: (v) => ready() && spaced() && (tone(250 + v * 9, 130, 0.08, Math.min(0.34, 0.05 + v * 0.02), 'triangle'), hiss(0.03, Math.min(0.2, v * 0.012), 2600, 700)),
  bump: () => ready() && spaced() && (tone(190, 520, 0.16, 0.3, 'square'), tone(380, 900, 0.14, 0.14, 'sine', 0.02)),
  drop: () => ready() && [0, 0.07, 0.12, 0.16, 0.19].forEach((d, k) => tone(520 - k * 55, 300 - k * 30, 0.06, 0.3 - k * 0.045, 'triangle', d)),
  suck: () => ready() && (tone(520, 120, 0.4, 0.22, 'sine'), hiss(0.45, 0.3, 2400, 200)),
  pop: () => ready() && (tone(140, 620, 0.13, 0.34, 'sine'), hiss(0.1, 0.3, 900, 3200)),
  splash: () => ready() && (hiss(0.55, 0.6, 1400, 260), tone(420, 110, 0.35, 0.2, 'sine'), tone(700, 1100, 0.07, 0.1, 'sine', 0.3), tone(900, 1400, 0.06, 0.08, 'sine', 0.42)),
  fall: () => ready() && (tone(900, 110, 0.75, 0.2, 'sine'), hiss(0.3, 0.3, 900, 200)), // and far below, a puff
  thud: (v) => ready() && spaced() && (tone(150, 70, 0.1, Math.min(0.4, 0.08 + v * 0.04), 'sine'), hiss(0.06, Math.min(0.25, v * 0.03), 1300, 300)),
  whirl: () => ready() && (tone(300, 1200, 0.55, 0.14, 'sine'), hiss(0.6, 0.2, 500, 2600)), creak: (vol) => ready() && tone(210, 180, 0.16, 0.05 * vol, 'triangle'), crunch: (vol) => ready() && hiss(0.09, 0.14 * vol, 1500, 500),
  stretch: (pull) => ready() && tone(130 + pull * 210, 140 + pull * 220, 0.04, 0.05, 'triangle'),
  good: () => ready() && [659, 784, 988].forEach((f, k) => tone(f, f, 0.2, 0.17, 'triangle', 0.2 + k * 0.08)),
};
const FEW = { most: 3, gap: 0.05, crowd: 0.35, wiggle: 0.06 };
const real = {
  putt: (pull) => S(pull > 0.55 ? 'chip' : 'putt', { ...FEW, vol: 0.55 + pull * 0.6, rate: 0.96 + pull * 0.08 }), wall: (v) => S('plank', { ...FEW, vol: Math.min(1, 0.12 + v * 0.055), rate: 0.94 + Math.min(1, v / 18) * 0.14 }),
  fall: () => S('fall', { most: 2 }), thud: (v) => S('thud', { ...FEW, vol: Math.min(1, 0.1 + v * 0.09) }), whirl: () => S('whirl', { most: 2 }), creak: (vol) => S('sway', { most: 2, gap: 0.2, vol, wiggle: 0.05 }), crunch: (vol) => S('crunch', { most: 2, gap: 0.1, vol, wiggle: 0.06 }),
  bump: () => S('boing', FEW), drop: () => S('drop', FEW), suck: () => S('suck', { most: 2 }), pop: () => S('cork', { most: 2 }), splash: () => S('splash', { ...FEW, vol: 0.8 }), stretch: (pull) => S('stretch', { most: 2, gap: 0.02, rate: 0.7 + pull * 0.7 }),
  good: () => S('good', { delay: 0.32 }) && (duck(1.4, 0.3), true), ace: () => S('ace', { delay: 0.25 }) && (S('applause', { delay: 1.3 }), duck(4.4, 0), true),
  mill: (vol) => S('mill', { most: 2, gap: 0.2, vol, wiggle: 0.05 }), chuff: (vol) => S('chuff', { most: 3, gap: 0.1, vol, wiggle: 0.06 }), toot: (vol) => S('whistle', { most: 1, vol }), pick: () => S('pick'),
};
export const golf = {};
for (const n of new Set([...Object.keys(simple), ...Object.keys(real)])) golf[n] = (...a) => { if (ready() && !(real[n] && real[n](...a))) { if (simple[n]) simple[n](...a); else if (n === 'ace') sfx.tada(); } };
/** The ball on its way, as long as this is called every frame. v: its speed. */
golf.rolling = (v) => drone('rolling', Math.min(1, v / 9) * 0.9, 0.7 + Math.min(1, v / 20) * 0.7);
