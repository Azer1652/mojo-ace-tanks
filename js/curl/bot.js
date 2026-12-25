// The elves at the rings. They try a handful of throws on the real rules: into the middle, against the
// stones of others, or in front of their own. Then they throw the best one, as neatly as this elf can.
import { launch, step, finish, resting, copy, distance, helped, speedFor, R, HOUSE, HACK, HOG, SLOW, FAST } from './sim.js';
import { count, worth } from './score.js';

// aim: degrees off; feel: share of the speed off; care: how well it judges a throw; broom: how hard it sweeps; polish: how many times it looks for something a little better
export const SKILL = { easy: { aim: 2.3, feel: 0.05, care: 1.8, broom: 1, polish: 0 }, normal: { aim: 1, feel: 0.021, care: 0.6, broom: 2, polish: 5 }, hard: { aim: 0.35, feel: 0.008, care: 0.1, broom: 3, polish: 16 } };
const gauss = (random) => (random() + random() + random() + random() - 2) / 0.58; // about a normal spread

/** How good this is for me: the stones as they lie, and how many are still to come. */
export function value(stones, me, sides, left = 0) {
  let v = 0;
  if (sides) {
    const c = count(stones); v += (c.t === me.t ? c.n : -c.n) * (left ? 6 : 10);
    for (const s of stones) { const d = distance(s), k = s.t === me.t ? 1 : -1; if (d < HOUSE + R) v += k * (HOUSE + R - d) * 0.7; else if (left > 1 && s.z < 0 && Math.abs(s.x) < 1.6) v += 0.4 * k; }
    return v;
  }
  const by = {}; for (const s of stones) by[s.id] = (by[s.id] || 0) + worth(s) + Math.max(0, HOUSE + R - distance(s)) * 0.3; const mine = by[me.id] || 0; delete by[me.id]; const rest = Object.values(by); // hurting whoever is ahead is worth a little, too
  return mine * 2 - rest.reduce((a, b) => a + b, 0) * 0.35 - Math.max(0, ...rest) * 0.35;
}

const paths = new Map();
/** The way of one stone by itself, sent straight ahead: [how far from where it was let go, how far to the side]. */
function path(v, w) {
  const key = Math.round(v * 40) * w; let p = paths.get(key); if (p) return p;
  p = []; const L = launch([], { id: '', t: 0, vx: 0, vz: Math.round(v * 40) / 40, w, tick: 0 }); while (!L.over) { step(L, 0); const s = L.stones[0]; if (L.k % 6 === 0 || L.over) p.push([Math.sqrt(s.x * s.x + (s.z - HACK) * (s.z - HACK)), s.x / (s.z - HACK)]); if (s.out) break; } paths.set(key, p); return p;
}
/** Sends a stone of this speed over a place on the ice. */
export function over(x, z, v, w) { const p = path(v, w), far = Math.sqrt(x * x + (z - HACK) * (z - HACK)); let k = 0; while (k < p.length - 1 && p[k][0] < far) k++; const a = Math.atan2(x, z - HACK) - Math.atan(p[k][1]); return { vx: Math.sin(a) * v, vz: Math.cos(a) * v, w }; }
/** Lets a stone stop there. */
export const to = (x, z, w) => over(x, z, speedFor(Math.hypot(x, z - HACK)), w);

/** Yields while thinking; returns { vx, vz, w }. me: { id, t, boost }; left: how many stones come after this one. */
export function* think(stones, me, sides, level, left, random = Math.random) {
  const s = SKILL[level] || SKILL.normal, tries = [], both = [1, -1], mine = (q) => (sides ? q.t === me.t : q.id === me.id);
  for (const w of both) { tries.push(to(0, 0, w), to(random() * 2 - 1, -0.8, w), to(random() * 2.4 - 1.2, 0.6, w)); if (sides && left > 3) tries.push(to(random() - 0.5, -5 - random(), w)); }
  const targets = stones.filter((q) => !mine(q) && distance(q) < HOUSE + 2).sort((a, b) => distance(a) - distance(b)).slice(0, 4);
  for (const q of targets) for (const w of both) { const off = (random() - 0.5) * R; tries.push(over(q.x + off, q.z, 8.3, w), over(q.x - off * 0.6, q.z, 9.3, w), over(q.x, q.z, speedFor(q.z - HACK + 2.2), w)); }
  for (const q of stones.filter((q) => mine(q) && q.z < 0 && q.z > HOG).slice(0, 2)) for (const w of both) tries.push(over(q.x, q.z, speedFor(-HACK + 1.5), w)); // give one of our own a push
  let best = null;
  for (let n = 0; n < tries.length + s.polish; n++) {
    let t = tries[n]; if (!t) { const a = (random() - 0.5) * 0.03, u = 1 + (random() - 0.5) * 0.05, b = best.t; t = { vx: (b.vx + b.vz * a) * u, vz: (b.vz - b.vx * a) * u, w: b.w }; } // a little better still?
    // Twice: the way it is meant, and a little off, because that is how it will be.
    let sum = 0; for (let k = 0; k < 2; k++) { const e = k ? ((random() < 0.5 ? -1 : 1) * s.aim * Math.PI) / 180 : 0, u = k ? 1 + (random() < 0.5 ? -1 : 1) * s.feel : 1; sum += value(resting(finish(launch(stones, { id: me.id, t: me.t, vx: (t.vx + t.vz * e) * u, vz: (t.vz - t.vx * e) * u, w: t.w, tick: 0 }))), me, sides, left); yield; }
    const score = sum / 2 + (random() - 0.5) * s.care * 4; if (!best || score > best.score) best = { score, t };
  }
  const { vx, vz, w } = best.t, v = Math.min(FAST, Math.max(SLOW, Math.hypot(vx, vz) * (1 + gauss(random) * s.feel))), a = Math.atan2(vx, vz) + (gauss(random) * s.aim * Math.PI) / 180; return { vx: Math.sin(a) * v, vz: Math.cos(a) * v, w };
}
/** All at once, for tests. */
export function decide(...args) { const g = think(...args); for (;;) { const r = g.next(); if (r.done) return r.value; } }

/** Should somebody sweep now? How hard, 0 to 3. L: the stone on its way. */
export function brush(L, me, sides, level, left) {
  const now = value(resting(finish(copy(L), 0)), me, sides, left), hard = value(resting(finish(copy(L), 3)), me, sides, left); return hard > now + 0.15 ? (SKILL[level] || SKILL.normal).broom : 0;
}
export { helped };
