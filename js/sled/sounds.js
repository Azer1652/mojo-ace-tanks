// The sounds of sled bumping. The real ones come from sounds/sled.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, drone, duck } from '../audio.js';

let last = 0;
/** Eight sleds in a heap bump many times a second: keep it to a rattle. */
const spaced = (ms) => { const now = performance.now(); if (now - last < ms) return false; last = now; return true; };
const later = (ms, f) => setTimeout(() => ready() && f(), ms);
const simple = {
  count: () => tone(660, 660, 0.12, 0.2, 'triangle'), go: () => { tone(990, 990, 0.4, 0.26, 'triangle'); hiss(0.3, 0.12, 900, 3000); }, duck: (v) => tone(260, 170, 0.07, 0.14 * v, 'triangle'), dash: (v) => { hiss(0.32, 0.26 * v, 700, 3400); tone(180, 520, 0.22, 0.14 * v, 'sawtooth'); },
  bump: (v) => spaced(45) && (tone(190, 80, 0.12, 0.3 * v, 'sine'), hiss(0.05, 0.14 * v, 2600, 800)), crash: (v) => { tone(150, 45, 0.26, 0.42 * v, 'sine'); tone(520, 210, 0.16, 0.14 * v, 'triangle'); hiss(0.16, 0.26 * v, 3800, 500); }, boing: (v) => { tone(160, 520, 0.12, 0.24 * v, 'triangle'); later(110, () => tone(520, 230, 0.3, 0.18 * v, 'triangle')); },
  fall: (v) => tone(1100, 260, 0.75, 0.15 * v, 'sine'), poof: (v) => hiss(0.22, 0.22 * v, 600, 2400), pudding: () => { tone(120, 60, 0.3, 0.34, 'sine'); tone(330, 220, 0.2, 0.12, 'triangle'); }, spikes: () => [0, 1, 2].forEach((k) => later(k * 55, () => tone(2100 + k * 500, 1900 + k * 500, 0.1, 0.08, 'triangle'))), glove: () => { tone(300, 900, 0.16, 0.18, 'triangle'); later(150, () => tone(900, 500, 0.14, 0.12, 'triangle')); },
  gust: () => hiss(0.9, 0.34, 300, 2600), rumble: (v) => { tone(70, 38, 1.1, 0.34 * v, 'sine'); hiss(1, 0.12 * v, 300, 120); }, creak: (v) => tone(150, 110, 0.4, 0.1 * v, 'sawtooth'), crumble: (v) => { hiss(0.5, 0.26 * v, 1800, 200); tone(90, 40, 0.5, 0.26 * v, 'sine'); },
};
const FEW = { most: 4, gap: 0.03, crowd: 0.5, wiggle: 0.07 };
const real = {
  count: () => S('sledcount') && (duck(0.5, 0.35), true), go: () => S('sledgo') && (duck(0.9, 0.35), true), duck: (v) => S('sledduck', { ...FEW, vol: v }), dash: (v) => S('sleddash', { ...FEW, vol: v }), bump: (v) => S('sledbump', { ...FEW, vol: v }), crash: (v) => S('sledcrash', { ...FEW, most: 3, vol: v }), boing: (v) => S('sledboing', { ...FEW, vol: v }),
  fall: (v) => S('sledfall', { most: 3, vol: v, wiggle: 0.08 }), poof: (v) => S('sledpoof', { ...FEW, vol: v }), pudding: (v) => S('sledheavy', { most: 2, vol: v }), spikes: (v) => S('sledspikes', { most: 2, vol: v }), glove: (v) => S('sledglove', { most: 2, vol: v }), gust: (v) => S('sledgust', { most: 1, vol: v }) && (duck(0.8, 0.5), true),
  rumble: (v) => S('sledrumble', { most: 2, vol: v }), creak: (v) => S('sledcreak', { most: 2, vol: v, wiggle: 0.1 }), crumble: (v) => S('sledcrumble', { most: 2, vol: v, wiggle: 0.08 }),
};
export const sled = {};
for (const n of Object.keys(simple)) sled[n] = (v = 1) => { if (ready() && v > 0.02 && !real[n](v)) simple[n](v); };
/** Runners on the ice, for as long as you slide. v: 0 is silence, 1 is as fast as you can. */
sled.slide = (v) => { drone('sledslide', v > 0.04 ? 0.08 + v * 0.5 : 0, 0.75 + v * 0.5); };
