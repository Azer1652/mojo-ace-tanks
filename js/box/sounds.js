// The sounds of a boxing match. The real ones come from sounds/box.mp3; until that is there, the simple ones in here do.
import { ready, tone, hiss, sample as S, duck, sfx } from '../audio.js';

const bell = (n, at = 0) => { for (let k = 0; k < n; k++) for (const [f, v] of [[880, 0.24], [2210, 0.1], [3480, 0.05]]) tone(f, f * 0.995, 0.9, v, 'triangle', at + k * 0.24); };
const simple = {
  jab: () => (hiss(0.07, 0.4, 2600, 500), tone(230, 110, 0.09, 0.32, 'triangle')), wallop: () => (hiss(0.2, 0.7, 1800, 160), tone(170, 45, 0.3, 0.6, 'sine'), tone(320, 90, 0.12, 0.2, 'square')), smash: () => (hiss(0.24, 0.7, 2600, 200), tone(150, 40, 0.34, 0.6, 'sine')),
  weak: () => tone(420, 300, 0.09, 0.14, 'triangle'), blocked: () => (tone(300, 210, 0.09, 0.3, 'triangle'), hiss(0.05, 0.25, 1500, 500)), miss: () => hiss(0.2, 0.22, 500, 1900), wind: () => tone(180, 620, 0.6, 0.07, 'triangle'),
  cane: () => (tone(700, 180, 0.3, 0.25, 'square'), hiss(0.2, 0.4, 900, 200)), poke: () => tone(900, 1500, 0.12, 0.26, 'square'), rock: () => (tone(1500, 1450, 0.12, 0.35, 'triangle'), hiss(0.2, 0.5, 3000, 600)), tinsel: () => [1800, 2300, 2700, 2100].forEach((f, k) => tone(f, f * 1.1, 0.09, 0.12, 'triangle', k * 0.05)), pepper: () => hiss(0.4, 0.3, 3000, 5000), pudding: () => (tone(160, 90, 0.2, 0.35, 'sine'), hiss(0.2, 0.3, 700, 200)), wedgie: () => tone(260, 1200, 0.35, 0.22, 'sawtooth'), lights: () => { for (let k = 0; k < 9; k++) tone(90 + (k % 2) * 70, 100, 0.06, 0.25, 'sawtooth', k * 0.06); },
  caught: () => (tone(2300, 2350, 0.35, 0.2, 'square'), tone(2360, 2300, 0.35, 0.16, 'square', 0.02)), slap: () => (hiss(0.09, 0.7, 1500, 400), tone(330, 140, 0.1, 0.35, 'triangle')), achoo: () => (tone(300, 520, 0.18, 0.12, 'triangle'), hiss(0.26, 0.55, 3800, 700, 0.17)), pocket: () => tone(660, 990, 0.12, 0.13, 'triangle'),
  down: () => (tone(130, 38, 0.45, 0.7, 'sine', 0.12), hiss(0.3, 0.5, 700, 120, 0.12)), count: (n) => tone(300 + n * 18, 300 + n * 18, 0.12, 0.22, 'square'), rise: () => [392, 523, 659].forEach((f, k) => tone(f, f, 0.14, 0.18, 'triangle', k * 0.07)), tap: () => tone(500, 640, 0.05, 0.14, 'triangle'),
  bell: () => bell(1), end: () => bell(3), snow: () => (hiss(0.12, 0.5, 2400, 500)), throw: () => hiss(0.3, 0.2, 500, 2000), fish: () => tone(520, 180, 0.2, 0.2, 'square'), tell: () => (tone(700, 900, 0.18, 0.2, 'square'), tone(900, 700, 0.18, 0.2, 'square', 0.18)), boom: () => (tone(110, 30, 0.7, 0.7, 'sine'), hiss(0.6, 0.6, 1200, 120)), boing: () => tone(160, 560, 0.3, 0.3, 'square'),
};
const FEW = { most: 3, gap: 0.04, wiggle: 0.07 };
const real = {
  jab: () => S('jab', FEW), wallop: () => S('wallop', FEW), smash: () => S('smashed', FEW), weak: () => S('weakly', FEW), blocked: () => S('guard', FEW), miss: () => S('swing', FEW), wind: () => S('windup', { most: 2, gap: 0.1, vol: 0.7 }),
  cane: () => S('hooked', FEW), poke: () => S('poke', FEW), rock: () => S('clonk', FEW), tinsel: () => S('tied', FEW), pepper: () => S('pepper', FEW), pudding: () => S('squelch', FEW), wedgie: () => S('wedgie', FEW), lights: () => S('bzzt', FEW), caught: () => S('foul', { most: 1 }), slap: () => S('herring', FEW), achoo: () => S('achoo', FEW), pocket: () => S('pocket', { most: 1, vol: 0.7 }),
  down: () => S('thump', FEW), count: () => S('gavel', { most: 2, gap: 0.1, wiggle: 0.02 }), rise: () => S('upagain', { most: 1 }), bell: () => S('gong', { most: 1 }), end: () => S('gongs', { most: 1 }), snow: () => S('flump', FEW), throw: () => S('swing', { most: 2, vol: 0.5, rate: 0.7 }), fish: () => S('herring', { ...FEW, vol: 0.5, rate: 1.3 }), tell: () => S('horn', { most: 1 }), boom: () => S('kaboom', { most: 2 }), boing: () => S('spring', FEW),
  tap: () => S('tap', { most: 3, gap: 0.03 }),
  ooh: () => S('ooh', { most: 1, gap: 1.2, vol: 0.75, wiggle: 0.04 }), roar: () => S('roar', { most: 1, gap: 2 }) && (duck(1.6, 0.4), true), aww: () => S('aww', { most: 1, gap: 2 }), giggle: () => S('giggle', { most: 1, gap: 2 }),
};
export const box = {};
for (const n of new Set([...Object.keys(simple), ...Object.keys(real)])) box[n] = (...a) => { if (ready() && !(real[n] && real[n](...a)) && simple[n]) simple[n](...a); };
box.fanfare = () => { if (ready() && !S('fanfare', { most: 1 })) sfx.tada(); };
