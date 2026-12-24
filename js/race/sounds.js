// The sounds of the race and the kart race: a toy engine that never stops, and the rest.
// The real ones come from sounds/race.mp3. Until that is there, the simple ones in here do.
import { ready, speaker, tone, hiss, sample as S, drone, duck, coming, sfx } from '../audio.js';

let e = null; // the simple engine, once there is sound
// Three recordings of the same engine: idling, pulling and flat out. Revs glide over them, and each only plays near its own.
const MOTORS = [['motor1', 55], ['motor2', 100], ['motor3', 160]];
function motor(v, volume, { turbo, slide, rough }) {
  const gear = v < 0.35 ? v / 0.35 : v < 0.7 ? 0.45 + ((v - 0.35) / 0.35) * 0.55 : 0.6 + ((v - 0.7) / 0.5) * 0.5, f = 46 + gear * 104 + turbo * 26 - rough * 8, vol = volume * (0.42 + Math.min(1, v) * 0.3), x = Math.log(f);
  let ok = true; MOTORS.forEach(([name, own], k) => {
    const o = Math.log(own), lo = k ? Math.log(MOTORS[k - 1][1]) : -1e9, hi = k < 2 ? Math.log(MOTORS[k + 1][1]) : 1e9, near = Math.max(0, Math.min(1, x < o ? (x - lo) / (o - lo) : (hi - x) / (hi - o)));
    ok = drone(name, vol * Math.sin(near * Math.PI / 2), f / own) && ok;
  });
  if (ok) { const go = Math.min(1, v * 2) * volume; drone('skid', rough ? 0 : slide * go * 0.8, 0.9 + v * 0.2); drone('deep', rough * go, 0.8 + v * 0.4); } return ok;
}
/** v: speed as part of the top speed. slide and rough: 0..1. Call it every frame; it falls silent by itself with volume 0. */
export function engine(v, volume, { turbo = 0, slide = 0, rough = 0 } = {}) {
  const s = speaker(); if (!s) { if (e) hushEngine(); return; }
  if (motor(v, volume, { turbo, slide, rough }) || coming()) { if (e) hushEngine(); return; } // rather a moment of silence than two different engines
  if (!e || e.ctx !== s.ctx) {
    const { ctx, out, noise } = s, g = ctx.createGain(), low = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain();
    g.gain.value = 0; low.type = 'lowpass'; low.frequency.value = 700; a.type = 'sawtooth'; b.type = 'square'; a.connect(low); b.connect(low); low.connect(g); g.connect(out);
    n.buffer = noise; n.loop = true; nf.type = 'bandpass'; nf.Q.value = 0.8; ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(out); a.start(); b.start(); n.start(); e = { ctx, g, low, a, b, nf, ng };
  }
  const t = s.ctx.currentTime, to = (p, x) => p.setTargetAtTime(x, t, 0.06), gear = v < 0.35 ? v / 0.35 : v < 0.7 ? 0.45 + ((v - 0.35) / 0.35) * 0.55 : 0.6 + ((v - 0.7) / 0.5) * 0.5, f = 62 + gear * 95 + turbo * 28;
  to(e.a.frequency, f); to(e.b.frequency, f * 1.505); to(e.low.frequency, 420 + v * 900 + turbo * 700); to(e.g.gain, volume * (0.055 + v * 0.045));
  to(e.nf.frequency, rough ? 900 : 2600); to(e.ng.gain, volume * Math.max(rough * 0.16, slide * 0.1) * Math.min(1, v * 2));
}
export function hushEngine() { if (e) { const t = e.ctx.currentTime; e.g.gain.setTargetAtTime(0, t, 0.05); e.ng.gain.setTargetAtTime(0, t, 0.05); } }

const tune = (notes, step, vol, type = 'triangle') => ready() && notes.forEach((f, k) => f && tone(f, f, step * 1.7, vol, type, k * step));
const simple = {
  count: () => ready() && tone(440, 440, 0.22, 0.32, 'square'),
  go: () => ready() && (tone(880, 880, 0.7, 0.3, 'square'), tone(1320, 1320, 0.7, 0.16, 'triangle')),
  spark: (gold) => ready() && tone(gold ? 1300 : 900, gold ? 1900 : 1200, 0.12, 0.14, 'triangle'),
  turbo: () => ready() && (hiss(0.6, 0.4, 700, 5200), tone(180, 620, 0.4, 0.18, 'sawtooth')),
  wall: () => ready() && (hiss(0.22, 0.55, 1600, 200), tone(120, 50, 0.18, 0.4, 'triangle')),
  lap: () => tune([784, 1047], 0.1, 0.2),
  last: () => tune([784, 988, 1175, 1568], 0.09, 0.2),
  home: () => tune([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.22),
  other: () => tune([659, 784], 0.08, 0.1),
  jump: () => ready() && (hiss(0.5, 0.3, 500, 3200), tone(220, 520, 0.35, 0.14, 'triangle')),
  land: (v = 0.6) => ready() && (tone(110, 45, 0.2, 0.25 + v * 0.35, 'triangle'), hiss(0.3, 0.25 + v * 0.35, 1800, 200)),
  bonk: () => ready() && (tone(520, 180, 0.22, 0.3, 'square'), tone(700, 900, 0.12, 0.14, 'triangle', 0.16)),
  // The kart race.
  drum: () => ready() && Array.from({ length: 9 }, (_, k) => tone(620 + (k % 3) * 160, 620 + (k % 3) * 160, 0.07, 0.12, 'square', k * 0.095)),
  toss: () => ready() && (hiss(0.18, 0.35, 900, 3200), tone(260, 520, 0.16, 0.18, 'triangle')),
  star: () => tune([523, 659, 784, 659, 784, 1047, 784, 1047, 1319], 0.08, 0.18, 'square'),
  shield: () => ready() && [330, 494, 740].forEach((f, k) => tone(f, f * 1.01, 0.5, 0.16, 'triangle', k * 0.06)),
  crack: () => ready() && [2093, 3136, 4699].forEach((f, k) => tone(f, f * 0.995, 0.7 - k * 0.15, 0.13, 'sine', k * 0.012)),
  bump: (v) => ready() && (tone(170, 80, 0.12, 0.25 + v * 0.3, 'square'), hiss(0.09, 0.3 * v + 0.1, 2200, 400)),
  ouch: (kind) => ready() && (kind === 'pudding' ? tone(700, 160, 0.8, 0.25, 'sine') : hiss(0.25, 0.7, 2600, 300), [440, 370, 311, 233].forEach((f, k) => tone(f, f * 0.94, 0.17, 0.2, 'square', 0.05 + k * 0.13))),
  yes: () => tune([784, 1175], 0.07, 0.16),
  gallop: () => ready() && Array.from({ length: 9 }, (_, k) => tone(k % 3 === 2 ? 150 : 110, 45, 0.09, 0.4, 'triangle', Math.floor(k / 3) * 0.3 + (k % 3) * 0.085)),
  gust: () => ready() && (hiss(1.4, 0.5, 400, 2600), hiss(0.8, 0.35, 2600, 300, 1.0)),
};
const FEW = { most: 3, gap: 0.06, crowd: 0.3 };
const HITS = { pudding: 'slip', reindeer: 'trample', shield: 'bonk' };
const real = {
  count: () => S('count') && (duck(0.7, 0.2), true), go: () => S('go') && (duck(1.2, 0.2), true), spark: (gold) => S(gold ? 'gold' : 'spark'), wall: (v = 0.7) => S('wall', { ...FEW, vol: 0.45 + v * 0.55, wiggle: 0.06 }),
  jump: () => S('toss', { rate: 0.75, vol: 0.9 }) && (S('whoosh', { vol: 0.6 }), true), land: (v = 0.6) => S('wall', { ...FEW, rate: 0.72, vol: 0.35 + v * 0.5, wiggle: 0.06 }) && (S('plop', { rate: 0.7, vol: v * 0.6 }), true), bonk: () => S('bonk') && (S('bump', { vol: 0.7, delay: 0.03 }), true),
  last: () => S('last') && (duck(2, 0.05), true), home: () => S('home') && (duck(3, 0.05), S('applause', { vol: 0.7, delay: 1.1 }), true),
  toss: (kind) => S('toss', { ...FEW, wiggle: 0.08 }) && (kind === 'pudding' && S('plop', { delay: 0.18 }), true), star: () => S('gold') && S('whoosh'), crack: () => S('smash') && S('shield', { rate: 0.7, vol: 0.5 }),
  bump: (v) => S('bump', { ...FEW, vol: 0.45 + v * 0.65, wiggle: 0.08 }), ouch: (kind) => S(HITS[kind] || 'hit') && (duck(0.9), true), gallop: () => S('warn') && (S('gallop', { most: 1, secs: 1.6, delay: 0.25, fade: 0.5 }), true), munch: () => S('munch') && S('turbo', { delay: 0.12 }), clash: (far) => S('hit', { ...FEW, vol: 0.4 * (1 - far) + 0.1 }),
};
// What there is no simple version of falls back on something close.
const LIKE = { pad: 'turbo', munch: 'turbo', box: 'yes', join: 'other' };
export const race = {};
for (const n of [...Object.keys(simple), 'pad', 'munch', 'box', 'clash']) race[n] = (...a) => { if (!ready()) return; if (!(real[n] ? real[n](...a) : S(n, FEW))) { const f = simple[n] || simple[LIKE[n]]; if (f) f(...a); } };
race.pop = () => sfx.bloop();
/** The tune of whoever is a star, for as long as this is called every frame. */
race.shine = (vol) => { if (drone('star', vol) && vol > 0.3) duck(0.3, 0.05); };
