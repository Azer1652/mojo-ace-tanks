// The sounds of curling. The real ones come from sounds/curl.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, drone, duck, sfx } from '../audio.js';

let last = 0;
/** One stone can set off five others: keep it to a clatter. */
const spaced = () => { const now = performance.now(); if (now - last < 40) return false; last = now; return true; };
const simple = {
  knock: (v) => ready() && spaced() && (tone(980, 620, 0.09, Math.min(0.4, 0.08 + v * 0.07), 'triangle'), tone(230, 110, 0.12, Math.min(0.4, 0.1 + v * 0.06), 'sine'), hiss(0.03, 0.2, 5200, 1500)),
  push: () => ready() && hiss(0.6, 0.25, 900, 400), poof: () => ready() && (hiss(0.4, 0.4, 1500, 260), tone(150, 60, 0.16, 0.24, 'sine')), creak: (pull) => ready() && tone(150 + pull * 160, 140 + pull * 150, 0.05, 0.06, 'triangle'),
};
const FEW = { most: 4, gap: 0.03, crowd: 0.4, wiggle: 0.05 };
const real = {
  knock: (v) => S('clack', { ...FEW, vol: Math.min(1, 0.16 + v * 0.17), rate: 0.94 + Math.min(1, v / 6) * 0.1 }), push: () => S('push', { most: 2 }), poof: () => S('poof', { most: 3 }), creak: (pull) => S('lean', { most: 2, gap: 0.02, rate: 0.8 + pull * 0.6 }),
  cheer: (big) => S('cheer', { most: 2, vol: 0.35 + big * 0.65 }) && (big >= 1 && duck(1.6, 0.4), true), aww: () => S('pity', { most: 1 }),
};
export const curl = {};
for (const n of new Set([...Object.keys(simple), ...Object.keys(real)])) curl[n] = (...a) => { if (ready() && !(real[n] && real[n](...a))) { if (simple[n]) simple[n](...a); else if (n === 'cheer' && a[0] >= 1) sfx.tada(); } };
/** The stone on its way, as long as this is called every frame. v: its speed. */
curl.sliding = (v) => drone('granite', Math.min(1, 0.1 + v / 8), 0.72 + Math.min(1, v / 9) * 0.42);
/** Brooms, one to three. */
curl.brush = (level) => drone('brush', 0.4 + level * 0.2, 0.8 + level * 0.12);
