// The sounds of the snowball fight. The real ones come from sounds/snow.mp3; as long as that is not there, the simple ones in here do.
import { ready, tone, hiss, sample as S, duck } from '../audio.js';

let last = 0;
/** Eight people throw at once; keep it a pleasant patter. */
const spaced = () => { const now = performance.now(); if (now - last < 40) return false; last = now; return true; };
const simple = {
  pop: () => ready() && (tone(300, 620, 0.09, 0.14, 'sine'), hiss(0.08, 0.12, 900, 2600)), run: () => ready() && [0, 0.07, 0.14].forEach((d) => hiss(0.05, 0.22, 1700, 600, d)),
  throw: (v = 1) => ready() && (hiss(0.18, 0.3 * v, 700, 3000), tone(420, 900, 0.12, 0.08 * v, 'sine')), ice: (v = 1) => ready() && (hiss(0.25, 0.3 * v, 5000, 1500), [2093, 2637].forEach((f, k) => tone(f, f, 0.3, 0.1 * v, 'sine', k * 0.04))),
  giant: (v = 1) => ready() && (tone(70, 50, 1.2, 0.35 * v, 'sine'), hiss(1.2, 0.35 * v, 300, 500)), fan: (v = 1) => ready() && [0, 0.05, 0.1, 0.15, 0.2].forEach((d) => hiss(0.12, 0.26 * v, 900, 3200, d)),
  thud: (v = 1, r = 0.12) => ready() && spaced() && (tone(170, 80, 0.09, Math.min(0.4, 0.3 * v + r * 0.3), 'sine'), hiss(0.1, 0.32 * v, 1500, 400)), smash: (v = 1) => ready() && (hiss(0.4, 0.5 * v, 3000, 300), [1800, 2400, 3000].forEach((f, k) => tone(f, f * 0.8, 0.12, 0.08 * v, 'triangle', k * 0.05))),
  splat: (v = 1) => ready() && (hiss(0.16, 0.6 * v, 3200, 500), tone(240, 90, 0.12, 0.3 * v, 'triangle')), hit: () => ready() && (hiss(0.4, 0.8, 2600, 200), tone(200, 60, 0.3, 0.45, 'triangle')),
  point: () => ready() && [784, 1175].forEach((f, k) => tone(f, f, 0.16, 0.18, 'triangle', k * 0.08)), shake: () => ready() && hiss(0.07, 0.3, 2200, 700), free: () => ready() && (tone(200, 700, 0.18, 0.26, 'sine'), hiss(0.25, 0.4, 900, 3600)), pat: () => ready() && (tone(150, 90, 0.07, 0.24, 'sine'), hiss(0.05, 0.2, 1200, 400)),
  bells: () => ready() && Array.from({ length: 8 }, (_, k) => tone(2300 + (k % 3) * 340, 2300, 0.09, 0.05, 'sine', k * 0.16)), gift: () => ready() && [1047, 1319, 1568].forEach((f, k) => tone(f, f, 0.18, 0.14, 'triangle', k * 0.05)), special: () => ready() && [523, 784, 1047, 1568].forEach((f, k) => tone(f, f, 0.2, 0.16, 'triangle', k * 0.07)),
  slide: (v = 1) => ready() && hiss(0.8, 0.4 * v, 500, 1800), flump: (v = 1) => ready() && (tone(110, 45, 0.3, 0.45 * v, 'sine'), hiss(0.45, 0.5 * v, 1400, 200)), count: () => ready() && tone(660, 660, 0.14, 0.2, 'triangle'), go: () => ready() && [990, 1320].forEach((f) => tone(f, f, 0.4, 0.16, 'triangle')),
  bell: () => ready() && [0, 0.16, 0.32].forEach((d) => [880, 1760, 2640].forEach((f, k) => tone(f, f, 0.7, 0.14 - k * 0.04, 'sine', d))), gold: () => ready() && [659, 784, 988, 1319].forEach((f, k) => tone(f, f, 0.35, 0.16, 'triangle', k * 0.1)), cheer: () => ready() && (hiss(1.1, 0.18, 1200, 2400), [523, 659, 784].forEach((f, k) => tone(f, f, 0.3, 0.14, 'triangle', k * 0.1))), aww: () => ready() && [392, 330, 262].forEach((f, k) => tone(f, f * 0.95, 0.28, 0.14, 'triangle', k * 0.18)),
};
const FEW = { most: 3, gap: 0.04, crowd: 0.4, wiggle: 0.08 };
const real = {
  pop: () => S('comeup', { most: 2, vol: 0.6, wiggle: 0.08 }), run: () => S('snowsteps', { most: 2, wiggle: 0.06 }), throw: (v = 1) => S('throwball', { ...FEW, vol: 0.85 * v }), ice: (v = 1) => S('icethrow', { most: 2, vol: v }), giant: (v = 1) => S('roller', { most: 1, vol: v }), fan: (v = 1) => S('blower', { most: 2, vol: v }),
  thud: (v = 1, r = 0.12) => S('wallhit', { ...FEW, vol: Math.min(1, v * (0.5 + r * 2)), rate: 1.12 - r }), smash: (v = 1) => S('icesmash', { most: 2, vol: v }), splat: (v = 1) => S('snowsplat', { ...FEW, vol: v }), hit: () => S('facefull', { most: 1 }) && (duck(0.7, 0.4), true), point: () => S('gotone', { most: 2, vol: 0.8 }),
  shake: () => S('shakeoff', { most: 3, gap: 0.03, vol: 0.7, wiggle: 0.12 }), free: () => S('burstout', { most: 1 }), pat: () => S('patpat', { most: 2, vol: 0.7, wiggle: 0.08 }), bells: () => S('sleighpass', { most: 1, vol: 0.7 }), gift: () => S('giftpop', { most: 2 }), special: () => S('powerup', { most: 1, delay: 0.12 }), slide: (v = 1) => S('treeslide', { most: 2, vol: v }), flump: (v = 1) => S('treeload', { most: 2, vol: v }),
  count: () => S('countdown', { most: 1, vol: 0.7 }), go: () => S('gowhistle', { most: 1, vol: 0.7 }), bell: () => S('roundbell', { most: 1 }), gold: () => S('goldball', { most: 1 }) && (duck(1.6, 0.2), true), cheer: () => S('snowcheer', { most: 1 }) && (duck(2.4, 0.2), true), aww: () => S('snowaww', { most: 1, vol: 0.8 }),
};
export const names = Object.keys(simple);
export const snow = {};
for (const n of names) snow[n] = (...a) => { if (ready() && !real[n](...a)) simple[n](...a); };
