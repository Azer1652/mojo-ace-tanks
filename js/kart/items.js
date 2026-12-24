// What is in the gift boxes of the kart race, what it does, and how cars bump.
// No DOM, no three.js. Whoever drives a car decides what happens to it: a phone for
// its own car, the host's device for the elves. That way nobody is hit by
// something that was nowhere near them on their own screen.
import { DT, TURBO } from '../race/car.js';
import { spot, lapped } from '../race/track.js';

/** rough: something that happens to others, left out of the friendly game. */
export const ITEMS = {
  candy: { icon: '🍬', name: 'Candy', does: 'A burst of speed' },
  snowball: { icon: '❄️', name: 'Snowball', does: 'Rolls along the road in front of you', rough: true },
  reindeer: { icon: '🦌', name: 'Reindeer', does: 'Runs after whoever is ahead of you', rough: true },
  pudding: { icon: '🍮', name: 'Pudding', does: 'Drops behind you. Slippery!', rough: true },
  shield: { icon: '🛡️', name: 'Glass bauble', does: 'Stops one hit' },
  star: { icon: '⭐', name: 'Star', does: 'Fast, and nothing can stop you' },
  storm: { icon: '🌨️', name: 'Blizzard', does: 'Snows in everyone ahead of you', rough: true },
};
// How likely each is, for the leader, in the middle and at the very back.
const ODDS = { candy: [0.12, 0.3, 0.3], snowball: [0.2, 0.26, 0.08], reindeer: [0, 0.16, 0.2], pudding: [0.42, 0.13, 0.02], shield: [0.26, 0.13, 0.05], star: [0, 0.02, 0.2], storm: [0, 0, 0.15] };
/** What is in the box. behind: 0 for the leader to 1 for the last. alone: nobody else is really there. */
export function unwrap(behind, rnd = Math.random, { friendly = false, alone = false } = {}) {
  const at = Math.max(0, Math.min(1, behind)) * 2, k = Math.min(1, Math.floor(at)), odds = Object.entries(ODDS).filter(([i]) => (!friendly || !ITEMS[i].rough) && (!alone || !/snowball|reindeer|storm|shield/.test(i))).map(([i, o]) => [i, (alone ? o[1] : o[k] + (o[k + 1] - o[k]) * (at - k)) || 0]);
  let r = rnd() * odds.reduce((a, [, o]) => a + o, 0); for (const [i, o] of odds) if (o && (r -= o) <= 0) return i; return 'candy';
}
export const BACK = 4500; // ms until an opened box is back
const REACH = 2.1;
/** Which box does car c drive through? boxes: the clock at which each is back. */
export function boxAt(c, t, boxes, at) { return c.up > 2.2 ? -1 : t.gifts.findIndex((b, k) => boxes[k] <= at && Math.abs(gap(t, b.s, c.s)) < 1.7 && Math.abs(b.d - c.d) < 1.75); }
const gap = (t, a, b) => { const d = a - b; return d - Math.round(d / t.len) * t.len; };

// ---------- things on the road ----------
// { id, kind, by, t0 } and for a snowball or reindeer { m: distance driven when it left, d }, for a reindeer { to }, for a pudding { x, z }.
const FAST = { snowball: 45, reindeer: 40 }, LIFE = { snowball: 2600, reindeer: 9000, pudding: 1e12 };
/** Where a thing is at a moment of the race: { x, z, y, h, m } or null when it is gone. target: the car a reindeer is after. */
export function where(e, at, t, target) {
  const age = at - e.t0; if (age > LIFE[e.kind]) return null; if (e.kind === 'pudding') return e;
  const m = e.m + (FAST[e.kind] * Math.max(0, age)) / 1000; let d = e.d;
  if (e.kind === 'reindeer' && target) { const near = Math.max(0, Math.min(1, (target.dist - m) / 30)); d = target.d + (e.d - target.d) * near; }
  return { ...spot(t, m, d), m, d };
}
/** Is car i touching this thing? c needs x, z and dist. */
export function touches(e, i, c, at, t) {
  if (c.up > 1.3) return false; // jumped over it
  if (e.kind === 'pudding') return at - e.t0 > (e.by === i ? 700 : 0) && Math.hypot(e.x - c.x, e.z - c.z) < 1.9;
  if (e.by === i && (e.kind === 'reindeer' || at - e.t0 < 1200)) return false;
  if (e.kind === 'reindeer') { if (e.to !== i) return false; const p = where(e, at, t, c); return !!p && p.m > c.dist - 1.6; }
  const p = where(e, at, t); return !!p && Math.hypot(p.x - c.x, p.z - c.z) < REACH + 0.2;
}
/** Car c, of player i, lets go of something: what appears on the road. */
export function release(kind, c, i, at, t, to) {
  const e = { kind, by: i, t0: Math.round(at) }; if (kind === 'pudding') { const p = spot(t, lapped(t, c.s - 3.4), c.d); return { ...e, x: Math.round(p.x * 100) / 100, z: Math.round(p.z * 100) / 100, y: p.y, h: p.h }; }
  const r = { ...e, m: Math.round((c.dist + 2.6) * 100) / 100, d: Math.round(Math.max(-t.wide + 1, Math.min(t.wide - 1, c.d)) * 100) / 100 }; if (kind === 'reindeer') r.to = to; return r;
}

// ---------- what it does to a car ----------
/** Car c uses something on itself. */
export function enjoy(c, kind) { if (kind === 'candy') c.turbo = Math.max(c.turbo, TURBO.big + 0.35); else if (kind === 'shield') c.shield = 14; else if (kind === 'star') { c.star = 6.5; c.storm = 0; } }
/** Something hits car c. Returns 'spin', 'saved' (the bauble broke instead) or null (nothing happens). */
export function strike(c) {
  if (c.star > 0 || c.safe > 0) return null; if (c.shield > 0) { c.shield = 0; c.safe = 0.8; return 'saved'; }
  c.spin = 1.1; c.safe = 3.2; c.turbo = 0; c.hold = 0; return 'spin';
}
export function snowIn(c) { if (c.star > 0) return false; if (c.shield > 0) { c.shield = 0; return false; } c.storm = 4.5; return true; }
/** One tick of whatever is still working. */
export function wearOff(c) { for (const k of ['star', 'shield', 'safe', 'storm']) if (c[k] > 0) c[k] = Math.max(0, c[k] - DT); }
export const pace = (c) => (c.star > 0 ? 1.2 : 1) * (c.storm > 0 ? 0.76 : 1);

const WIDE = 2.25; // two cars, side by side
/** Keeps car c out of car o, and lets it feel the bump. Only c moves: whoever drives o does the same for o.
    Returns how hard it was, or -1 when o is unstoppable and c should spin. */
export function bump(c, o, oStar) {
  const a = c.x - o.x, b = c.z - o.z, d = Math.hypot(a, b); if (d >= WIDE || d < 0.01 || Math.abs((c.up || 0) - (o.up || 0)) > 1.5) return 0;
  const nx = a / d, nz = b / d, into = (o.vx - c.vx) * nx + (o.vz - c.vz) * nz; c.x += nx * (WIDE - d) * 0.55; c.z += nz * (WIDE - d) * 0.55;
  if (oStar && !(c.star > 0)) return -1; if (into <= 0) return 0;
  const k = into * (c.star > 0 ? 0.1 : 0.8) + 0.8; c.vx += nx * k; c.vz += nz * k; return into;
}

// ---------- an elf with something in its hands ----------
/** Is this a good moment? c: its car. rows: everyone's { i, dist, d } with the leader first. eager: 0..1. */
export function goodMoment(kind, i, c, rows, t, eager, rnd = Math.random) {
  const at = rows.findIndex((r) => r.i === i), next = rows[at - 1], after = rows[at + 1]; if (rnd() > 0.02 + eager * 0.05) return false;
  if (kind === 'candy') return Math.abs(t.k[(c.i + 5) % t.n]) < 0.015 && !c.off; if (kind === 'star' || kind === 'shield') return true;
  if (kind === 'snowball') return !!next && next.dist - c.dist < 40 && next.dist - c.dist > 4 && Math.abs(next.d - c.d) < 2 + (1 - eager) * 2; if (kind === 'reindeer') return !!next;
  if (kind === 'pudding') return !!after && c.dist - after.dist < 35; return at > 0;
}
