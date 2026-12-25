// The sounds of thin ice. The real ones come from sounds/ice.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, duck, sfx } from '../audio.js';

let last = 0;
/** Eight people on the ice crack a lot of tiles: keep it to a crackle. */
const spaced = (ms) => { const now = performance.now(); if (now - last < ms) return false; last = now; return true; };
const simple = {
  crack: (v) => ready() && spaced(60) && (tone(1900, 1500, 0.04, 0.09 * v, 'triangle'), hiss(0.03, 0.1 * v, 6000, 2500)), snap: (v) => ready() && spaced(60) && (hiss(0.12, 0.3 * v, 4200, 700), tone(420, 90, 0.16, 0.2 * v, 'triangle')),
  hop: (v) => ready() && tone(320, 700, 0.12, 0.13 * v, 'sine'), land: (v) => ready() && tone(300, 160, 0.07, 0.12 * v, 'triangle'), floor: (v) => ready() && (tone(170, 55, 0.24, 0.32 * v, 'sine'), hiss(0.2, 0.2 * v, 1800, 400)), yelp: (v) => ready() && tone(900, 420, 0.4, 0.14 * v, 'triangle'),
  cocoa: () => ready() && tone(260, 780, 0.35, 0.16, 'triangle'), feather: () => ready() && [0, 1, 2, 3].forEach((k) => setTimeout(() => ready() && tone(880 * 1.19 ** k, 880 * 1.19 ** k, 0.2, 0.1, 'sine'), k * 60)), frost: () => ready() && (tone(1200, 2400, 0.5, 0.14, 'sine'), hiss(0.4, 0.14, 3000, 8000)),
  melt: () => ready() && tone(90, 45, 1.2, 0.35, 'sawtooth'), throw: () => ready() && hiss(0.2, 0.2, 900, 2600), count: () => ready() && tone(660, 660, 0.12, 0.2, 'triangle'), go: () => ready() && tone(990, 990, 0.4, 0.26, 'triangle'),
};
const FEW = { most: 4, gap: 0.03, crowd: 0.5, wiggle: 0.06 };
const real = {
  crack: (v) => S('icecrack', { ...FEW, vol: v }), snap: (v) => S('icesnap', { ...FEW, most: 3, vol: v }), hop: (v) => S('icehop', { ...FEW, vol: v }), land: (v) => S('iceland', { ...FEW, vol: v }), floor: (v) => S('icefloor', { ...FEW, vol: v }), yelp: (v) => S('yelp', { most: 2, vol: v, wiggle: 0.08 }),
  cocoa: () => S('slurp', { most: 2 }), feather: () => S('plume', { most: 2 }), frost: () => S('refreeze', { most: 2 }), melt: () => S('groan', { most: 1 }) && (duck(1.4, 0.4), true), throw: () => S('whoosh', { most: 2 }), count: () => S('icecount') && (duck(0.6, 0.3), true), go: () => S('icego') && (duck(0.9, 0.3), true),
};
export const ice = {};
for (const n of Object.keys(simple)) ice[n] = (v = 1) => { if (ready() && v > 0.02 && !real[n](v)) simple[n](v); };
ice.splash = (v = 1) => { if (v > 0.2) sfx.splash(); };
