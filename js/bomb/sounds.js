// The sounds of Bauble Bombers. The real ones come from sounds/bomb.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, drone, duck } from '../audio.js';

const later = (ms, f) => setTimeout(() => ready() && f(), ms);
const simple = {
  count: () => tone(660, 660, 0.12, 0.2, 'triangle'), go: () => { tone(990, 990, 0.4, 0.26, 'triangle'); hiss(0.3, 0.12, 900, 3000); }, lay: (v) => { tone(520, 300, 0.09, 0.2 * v, 'triangle'); hiss(0.12, 0.08 * v, 3000, 5000); }, giant: (v) => { tone(220, 90, 0.3, 0.32 * v, 'sine'); hiss(0.3, 0.12 * v, 2000, 5000); },
  boom: (v) => { tone(130, 38, 0.34, 0.46 * v, 'sine'); hiss(0.34, 0.34 * v, 2600, 200); [0, 1, 2].forEach((k) => later(60 + k * 45, () => tone(2300 + k * 480, 2100 + k * 480, 0.1, 0.05 * v, 'triangle'))); }, blast: (v) => { tone(90, 26, 0.9, 0.6 * v, 'sine'); hiss(0.8, 0.4 * v, 2200, 120); },
  box: (v) => hiss(0.16, 0.24 * v, 1800, 5200), show: (v) => { tone(1200, 1500, 0.09, 0.12 * v, 'triangle'); later(70, () => tone(1600, 1900, 0.12, 0.1 * v, 'triangle')); }, got: (v) => [784, 988, 1318].forEach((f, k) => later(k * 60, () => tone(f, f, 0.14, 0.16 * v, 'triangle'))), treasure: (v) => [523, 659, 784, 1046].forEach((f, k) => later(k * 70, () => tone(f, f, 0.2, 0.18 * v, 'triangle'))),
  yuck: (v) => { tone(240, 90, 0.4, 0.24 * v, 'sawtooth'); tone(180, 70, 0.4, 0.16 * v, 'square'); }, save: (v) => { tone(300, 760, 0.2, 0.2 * v, 'triangle'); hiss(0.2, 0.14 * v, 500, 1800); }, out: (v) => { tone(900, 240, 0.5, 0.2 * v, 'triangle'); later(420, () => tone(180, 90, 0.2, 0.24 * v, 'sine')); }, kick: (v) => { tone(300, 700, 0.08, 0.2 * v, 'triangle'); hiss(0.2, 0.12 * v, 900, 2600); }, thud: (v) => tone(210, 110, 0.1, 0.24 * v, 'sine'),
  hop: (v) => tone(700, 160, 0.26, 0.16 * v, 'sine'), pop: (v) => { tone(160, 620, 0.16, 0.22 * v, 'triangle'); hiss(0.1, 0.12 * v, 900, 2600); }, land: (v) => { tone(120, 50, 0.16, 0.36 * v, 'sine'); hiss(0.14, 0.2 * v, 1400, 300); }, toss: (v) => hiss(0.4, 0.16 * v, 700, 2600), fizz: (v) => hiss(0.25, 0.14 * v, 4200, 1200), alarm: () => [0, 1, 2].forEach((k) => later(k * 170, () => tone(880, 700, 0.14, 0.18, 'square'))),
};
const FEW = { most: 4, gap: 0.03, crowd: 0.5, wiggle: 0.07 };
const real = {
  count: () => S('bombcount') && (duck(0.5, 0.35), true), go: () => S('bombgo') && (duck(0.9, 0.35), true), lay: (v) => S('bomblay', { ...FEW, vol: v }), giant: (v) => S('bombgiant', { most: 2, vol: v }), boom: (v) => S('bombboom', { ...FEW, most: 5, vol: v }), blast: (v) => S('bombblast', { most: 2, vol: v }) && (duck(0.9, 0.45), true),
  box: (v) => S('bombbox', { ...FEW, vol: v }), show: (v) => S('bombshow', { ...FEW, vol: v }), got: (v) => S('bombgot', { ...FEW, vol: v }), treasure: (v) => S('bombtreasure', { most: 1, vol: v }), yuck: (v) => S('bombyuck', { most: 1, vol: v }), save: (v) => S('bombsave', { most: 2, vol: v }), out: (v) => S('bombout', { most: 3, vol: v, wiggle: 0.08 }), kick: (v) => S('bombkick', { ...FEW, vol: v }),
  thud: (v) => S('bombthud', { ...FEW, vol: v }), hop: (v) => S('bombhop', { most: 2, vol: v }), pop: (v) => S('bombpop', { most: 2, vol: v }), land: (v) => S('bombland', { ...FEW, vol: v }), toss: (v) => S('bombtoss', { most: 2, vol: v }), fizz: (v) => S('bombfizz', { ...FEW, most: 2, vol: v }), alarm: () => S('bombalarm') && (duck(1.2, 0.4), true),
};
export const bomb = {};
for (const n of Object.keys(simple)) bomb[n] = (v = 1) => { if (ready() && v > 0.02 && !real[n](v)) simple[n](v); };
/** Fuses that hiss, for as long as something burns. v: how close it is to bursting, 0 to 1. */
bomb.fuse = (v) => { drone('bombfuse', v > 0.03 ? 0.05 + v * 0.16 : 0, 0.85 + v * 0.35); };
