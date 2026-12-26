// The sounds of Sleigh Rally: runners on snow and bells instead of an engine, and what everything
// on the road does. The real ones come from sounds/rally.mp3 (what it shares with the race comes
// from there); until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, drone, duck } from '../audio.js';

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]; // half tones: one cane after the other climbs up
const up = (k) => 2 ** (SCALE[Math.min(k, SCALE.length - 1)] / 12), tune = (l, step, vol) => l.forEach((f, k) => tone(f, f, step * 1.7, vol, 'triangle', k * step));
const simple = {
  toss: (v) => { hiss(0.16, 0.3 * v, 900, 3200); tone(260, 520, 0.14, 0.14 * v, 'triangle'); }, splat: (v) => { hiss(0.2, 0.5 * v, 2400, 300); tone(170, 70, 0.14, 0.25 * v, 'triangle'); }, got: () => tune([784, 1175], 0.07, 0.15),
  ram: (v) => { tone(150, 55, 0.18, 0.2 + v * 0.3, 'triangle'); hiss(0.12, 0.15 + v * 0.3, 2000, 300); }, crack: (v) => { hiss(0.7, 0.5 * v, 4200, 300); tone(200, 45, 0.5, 0.35 * v, 'triangle'); },
  drop: (v) => tone(520, 240, 0.16, 0.18 * v, 'sine'), bang: (v) => { tone(130, 38, 0.5, 0.45 * v, 'sine'); hiss(0.4, 0.5 * v, 3600, 200); [2093, 3136].forEach((f) => tone(f, f * 0.99, 0.4, 0.08 * v)); },
  cane: (k) => tone(784 * up(k), 784 * up(k), 0.14, 0.13, 'triangle'), snow: () => tune([392, 523, 659], 0.06, 0.16), heal: () => tune([523, 659, 784, 1047], 0.07, 0.16), boost: () => tone(260, 1040, 0.35, 0.18, 'triangle'),
  boosts: () => { hiss(0.6, 0.4, 700, 5200); tone(180, 620, 0.4, 0.16, 'sawtooth'); }, empty: () => { tone(240, 120, 0.22, 0.18, 'triangle'); hiss(0.18, 0.16, 900, 200); }, back: () => tune([523, 784], 0.09, 0.15),
  tap: () => tone(700, 700, 0.06, 0.12, 'triangle'), turn: () => tune([659, 880], 0.1, 0.18), buy: () => tune([523, 784, 1047], 0.08, 0.18), other: () => tone(500, 640, 0.08, 0.1, 'triangle'), card: () => tune([523, 659, 784, 1047], 0.12, 0.2),
};
const FEW = { most: 4, gap: 0.05, crowd: 0.4, wiggle: 0.07 };
const real = {
  toss: (v) => S('rallytoss', { ...FEW, vol: v }), splat: (v) => S('rallysplat', { ...FEW, vol: v }), got: () => S('rallygot', { most: 2 }), ram: (v) => S('rallyram', { ...FEW, vol: 0.4 + v * 0.7 }), crack: (v) => S('rallywreck', { most: 2, vol: v, wiggle: 0.05 }) && (v < 1 || duck(0.9), true),
  drop: (v) => S('rallydrop', { ...FEW, vol: v }), bang: (v) => S('rallybang', { most: 3, vol: v, wiggle: 0.06 }), cane: (k) => S('rallycane', { most: 5, rate: up(k) }), snow: () => S('rallysnow'), heal: () => S('rallyheal'), boost: () => S('rallyfuel'),
  boosts: () => S('rallyboost', { most: 1 }), empty: () => S('rallyempty', { most: 1 }), back: () => S('rallyback'), tap: () => S('tap'), turn: () => S('turn'), buy: () => S('rallybuy') && (duck(0.8, 0.4), true), other: () => S('rallyother', { most: 2 }), card: () => S('rallycard') && (duck(1.8, 0.2), true),
};
export const rally = {};
for (const n of Object.keys(simple)) rally[n] = (v = n === 'cane' ? 0 : 1) => { if (ready() && (n === 'cane' || typeof v !== 'number' || v > 0.02) && !real[n](v)) simple[n](v); };

/** Runners and bells, for as long as this is called every frame. v: speed as part of the top speed. */
export function glide(v, volume, { turbo = 0, slide = 0, rough = 0 } = {}) {
  const go = Math.min(1, v), soft = volume * Math.min(1, v * 3);
  drone('rallyglide', soft * (0.35 + go * 0.5) * (rough ? 0.5 : 1), 0.7 + v * 0.45); drone('rallybells', soft * (0.35 + go * 0.4), 0.72 + v * 0.36 + turbo * 0.1);
  drone('skid', slide * soft * 0.35, 0.8 + v * 0.2); drone('deep', rough * soft, 0.8 + v * 0.4);
}
