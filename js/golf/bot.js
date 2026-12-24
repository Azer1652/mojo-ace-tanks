// The elves' putts: try out a fan of them on the real rules, then hit the best
// one as neatly as this elf can. It is a generator, because on a phone the
// thinking has to be spread over a few moments.
import { newBall, putt, run, toGo, ahead, clear, height, VMAX } from './sim.js';

// aim: degrees off; feel: share of the speed off; tries: how many putts it thinks of
export const SKILL = { easy: { aim: 4.5, feel: 0.13, tries: 24 }, normal: { aim: 2, feel: 0.06, tries: 60 }, hard: { aim: 0.6, feel: 0.02, tries: 120 } };
const gauss = (random) => (random() + random() + random() + random() - 2) / 0.58; // about a normal spread
const tap = (k) => VMAX * (0.35 * k + 0.65 * k * k) + 0.6; // how hard to try, 0..1: the elves like it gentle

/** Yields while thinking; returns { vx, vz } for a ball at b, hit when the moving things are at `tick`. */
export function* think(C, b, level, cup, tick, random = Math.random) {
  const s = SKILL[level] || SKILL.normal, [tx, tz] = ahead(C, b.x, b.z), base = Math.atan2(tx - b.x, tz - b.z), dist = Math.hypot(tx - b.x, tz - b.z), short = clear(C, b.x, b.z, ...C.hole) && dist < 9;
  // How much has to be climbed on the way, and how far down it is.
  const here = height(C, b.x, b.z); let climb = 0; if (short) for (let k = 1; k <= 12; k++) climb = Math.max(climb, height(C, b.x + ((tx - b.x) * k) / 12, b.z + ((tz - b.z) * k) / 12) - here); const down = short && height(C, ...C.hole) < here - 0.2;
  let best = null;
  for (let k = 0; k < s.tries; k++) {
    // First straight at it, then ever wider, then anywhere at all (off the walls).
    const wide = short ? 0.12 : k < s.tries / 2 ? 0.5 : 3.1, a = k < 5 ? base : base + (random() * 2 - 1) * wide, want = short ? dist * (0.9 + 0.35 * random()) : 0, v = short ? Math.sqrt(2 * 3.6 * want + 36 * climb) * (down ? 0.3 + 0.7 * random() : 1) + 0.8 + 2 * random() : tap(k < 5 ? 0.35 + k * 0.14 : 0.2 + 0.8 * random());
    const t = { ...newBall(C), x: b.x, z: b.z, n: b.n }; putt(t, Math.sin(a) * v, Math.cos(a) * v, tick); run(C, t, cup);
    // A hole in one off three walls is luck: count on it only when the elf is precise.
    const far = t.in ? -1 + v / 60 : toGo(C, t.x, t.z) + (t.n > b.n + 1 ? 8 : 0), score = far + (random() * s.aim) / 3;
    if (!best || score < best.score) best = { score, a, v };
    if (t.in && k >= 5 && s.tries < 100) break;
    yield;
  }
  const a = best.a + (gauss(random) * s.aim * (short ? 0.7 : 1) * Math.PI) / 180, v = Math.max(0.8, best.v * (1 + gauss(random) * s.feel));
  return { vx: Math.sin(a) * v, vz: Math.cos(a) * v };
}
/** All at once, for tests. */
export function decide(...args) { const g = think(...args); for (;;) { const r = g.next(); if (r.done) return r.value; } }
