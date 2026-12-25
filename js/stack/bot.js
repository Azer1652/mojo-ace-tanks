// The elves' drops: try letting go at a number of moments on the real tower, take the one that leaves it standing best, and then
// be as late or as early as this elf always is. It is a generator, because on a phone the thinking has to be spread over a few moments.
import { wake, step, letGo, done, craneAt, READY } from './sim.js';

// late: ticks off, either way; eye: how badly it judges a landing; tries: how many moments it thinks of; slip: how often it is not paying attention at all
export const SKILL = { easy: { late: 4.6, eye: 0.5, tries: 9, slip: 0.04 }, normal: { late: 2.6, eye: 0.2, tries: 14, slip: 0.01 }, hard: { late: 1.3, eye: 0.05, tries: 18, slip: 0 } };
const gauss = (random) => (random() + random() + random() + random() - 2) / 0.58; // about a normal spread

/** How good is it, what this drop left behind? */
export function judge(L) {
  if (L.fell) return -10 + Math.min(1, (L.fell - L.begun) / 600);
  const b = L.newest; let out = 0; for (const o of L.bodies) out = Math.max(out, Math.abs(o.s));
  return (L.perfect ? 0.6 : 0) - Math.abs(L.aim) * 9 - Math.abs(b.s) * 1.5 - out * 0.5 - (b.K.nasty ? 0 : 0.1 * Math.abs(b.x));
}
/** Yields while thinking; returns the tick at which to let go, not before `soon`. */
export function* think(T, q, winds, level, soon, random = Math.random) {
  const s = SKILL[level] || SKILL.normal, first = Math.max(soon, q.from + READY), half = q.period / 2, list = [];
  // The next time that the present comes by.
  let from = first; while (Math.abs(craneAt(q, from)) < 2.7 && from < first + half) from++; while (Math.abs(craneAt(q, from)) >= 2.7 && from < first + q.period) from++;
  let to = from; while (Math.abs(craneAt(q, to)) < 2.7 && to < from + half) to++;
  for (let k = 0; k < s.tries; k++) {
    const at = Math.round(from + ((to - from) * (k + 0.5)) / s.tries), L = wake(T, q, winds); while (L.tick < at && L.phase === 'idle') step(L); letGo(L);
    for (let n = 0; !done(L) && !L.fell; n++) { step(L); if (n % 24 === 23) yield; }
    list.push({ at, v: judge(L) }); yield;
  }
  // The middle of a good stretch is better than its edge.
  let best = list[0]; list.forEach((c, k) => { const a = list[k - 1] || c, b = list[k + 1] || c; c.sum = c.v * 0.5 + (a.v + b.v) * 0.25 + gauss(random) * s.eye; if (c.sum > best.sum || best.sum === undefined) best = c; });
  if (random() < s.slip) return Math.round(from + (to - from) * (0.25 + 0.5 * random()));
  const at = Math.round(best.at + gauss(random) * s.late); return Math.max(first, q.until ? Math.min(at, q.until) : at);
}
/** All at once, for tests. */
export function decide(...args) { const g = think(...args); for (;;) { const r = g.next(); if (r.done) return r.value; } }
