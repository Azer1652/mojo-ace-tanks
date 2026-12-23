// How a car drives, and how the computer drives one. No DOM, no three.js.
// Each phone moves its own car; the host's device moves the elves' cars and those
// of people who dropped out.
import { locate, spot, onIce, wrap, lapped, VERGE, WALL } from './track.js';

export const DT = 1 / 60;
export const TOP = 27; // m/s
const PULL = 15, TURN = 1.62, SNOW = 0.55;
export const TURBO = { pad: 1.1, small: 0.55, big: 1.15 }; // seconds
/** Holding a turn this long gives blue sparks, and then golden ones. */
export const SPARKS = [0.6, 1.35];
/** What 💪 does: this much faster, for +30, +60 and +100%. */
export const faster = (boost) => 1 + (boost || 0) * 0.0007;

/** Places on the grid, two by two behind the line. */
export function newCar(t, slot) {
  const row = slot >> 1, side = slot % 2 ? 1 : -1, back = 7 + row * 5.5 + (slot % 2) * 2.2, p = spot(t, -back, side * 2.6);
  return { x: p.x, z: p.z, h: p.h, vx: 0, vz: 0, y: p.y, i: locate(t, p.x, p.z).i, s: lapped(t, -back), d: side * 2.6, dist: -back, steer: 0, hold: 0, turbo: 0, slip: 0, spin: 0, off: false, ice: false, road: p.h };
}
export const speed = (c) => c.vx * Math.sin(c.h) - c.vz * Math.cos(c.h);

/** One tick. inp: { steer: -1..1, brake }. o: { top: factor on the top speed }. Returns what happened, for sounds and sparks. */
export function stepCar(c, inp, t, o = {}) {
  const ev = [], dt = DT;
  // The wheel follows the thumb, a little slower on the way in than out.
  const want = c.spin > 0 ? 0 : Math.max(-1, Math.min(1, inp.steer)), rate = (Math.abs(want) > Math.abs(c.steer) && want * c.steer >= 0 ? 3.6 : 9) * dt;
  c.steer += Math.max(-rate, Math.min(rate, want - c.steer));
  const fx = Math.sin(c.h), fz = -Math.cos(c.h); let v = c.vx * fx + c.vz * fz, side = c.vx * -fz + c.vz * fx;

  // Holding a turn builds up sparks; letting go of it cashes them in.
  if (Math.abs(c.steer) > 0.82 && v > 13 && !c.off && !inp.brake && (!c.hold || c.steer * c.hold > 0)) { const was = Math.abs(c.hold); c.hold += Math.sign(c.steer) * dt; for (const k of SPARKS) if (was < k && Math.abs(c.hold) >= k) ev.push('spark'); } else if (c.hold && Math.abs(c.steer) < 0.5) {
    const held = Math.abs(c.hold); c.hold = 0;
    if (!c.off && held >= SPARKS[0]) { c.turbo = Math.max(c.turbo, held >= SPARKS[1] ? TURBO.big : TURBO.small); ev.push('turbo'); }
  } else if (c.off || inp.brake) c.hold = 0;

  c.turbo = Math.max(0, c.turbo - dt);
  const top = TOP * (o.top || 1) * (c.turbo > 0 ? 1.32 : 1) * (c.off ? (c.turbo > 0 ? 0.8 : SNOW) : 1) * (1 - 0.05 * Math.abs(c.steer));
  if (c.spin > 0) { c.spin -= dt; v *= Math.exp(-2.2 * dt); }
  else if (inp.brake) v = Math.max(v > 0 ? 0 : -6, v - 34 * dt);
  else if (v < top) v = Math.min(top, v + PULL * (c.turbo > 0 ? 2.4 : 1) * (1.08 - Math.max(0, v) / (top * 1.02)) * dt + 0.6 * dt);
  else v = Math.max(top, v - (c.off ? 26 : 11) * dt);

  const grip = c.ice ? 1.5 : Math.abs(c.hold) > 0.35 ? 3.4 : 8; side *= Math.exp(-grip * dt);
  const quick = Math.min(1, Math.abs(v) / 9) * (c.ice ? 0.88 : 1) * (Math.abs(c.hold) > 0.35 ? 0.92 : 1);
  const nx = c.h + (c.slew = c.steer * TURN * quick * (v < -0.5 ? -1 : 1)) * dt; c.h = wrap(nx);
  // Hands off the wheel, and the car straightens itself along the road and drifts back towards it.
  if (!inp.steer && c.spin <= 0 && v > 4) {
    const aim = c.road + Math.max(-0.3, Math.min(0.3, (Math.max(0, Math.abs(c.d) - t.wide * 0.6) * -Math.sign(c.d)) * 0.09)), e = wrap(aim - c.h);
    if (Math.abs(e) < 1.1) { const turn = Math.max(-1.1, Math.min(1.1, e * 3.6)) * dt * (c.ice ? 0.6 : 1); c.h = wrap(c.h + turn); }
  }
  // Turning leaves some of the speed going the old way, which is what sliding is.
  c.vx = fx * v - fz * side; c.vz = fz * v + fx * side;
  c.x += c.vx * dt; c.z += c.vz * dt;

  const p = locate(t, c.x, c.z, c.i), edge = t.wide + VERGE - WALL;
  if (Math.abs(p.d) > edge) { // the snow wall is soft: you lose some speed and slide along it
    const out = p.d - Math.sign(p.d) * edge, rx = Math.cos(p.h), rz = Math.sin(p.h), into = (c.vx * rx + c.vz * rz) * Math.sign(p.d);
    c.x -= rx * out; c.z -= rz * out;
    if (into > 0) { const k = into * Math.sign(p.d) * 1.35; c.vx -= rx * k; c.vz -= rz * k; const keep = 1 - Math.min(0.35, into * 0.03); c.vx *= keep; c.vz *= keep; if (into > 3) { ev.push('wall'); c.hold = 0; } }
    c.h = wrap(c.h + wrap((Math.cos(c.h - p.h) >= 0 ? p.h : p.h + Math.PI) - c.h) * Math.min(1, 5 * dt)); // turns the nose back along the road
    p.d = Math.sign(p.d) * edge;
  }
  let ds = p.s - c.s; ds -= Math.round(ds / t.len) * t.len;
  c.dist += ds; c.i = p.i; c.s = p.s; c.d = p.d; c.y = p.y; c.road = p.h;
  c.off = Math.abs(p.d) > t.wide + 0.3; c.ice = !c.off && onIce(t, p.s);
  if (!c.off) for (const q of t.pads) if (Math.abs(p.s - q.s) < 2.4 && Math.abs(p.d - q.d) < 2.3 && c.turbo < TURBO.pad - 0.2) { c.turbo = TURBO.pad; ev.push('pad'); }
  return ev;
}

/** Driving close behind someone lifts the top speed a little. others: [{ x, z }]. */
export function slipstream(c, others) {
  const fx = Math.sin(c.h), fz = -Math.cos(c.h);
  const tucked = speed(c) > 16 && others.some((o) => { const a = o.x - c.x, b = o.z - c.z, ahead = a * fx + b * fz, side = a * -fz + b * fx; return ahead > 2.5 && ahead < 13 && Math.abs(side) < 1.9; });
  c.slip = Math.max(0, Math.min(1, c.slip + (tucked ? 0.9 : -1.6) * DT));
  return 1 + c.slip * 0.09;
}
/** Falling behind helps a little too: never enough to notice, enough to stay in the race. */
export const mercy = (behind) => 1 + Math.max(0, Math.min(0.05, (behind - 25) / 2500));

// ---------- the computer at the wheel ----------
const SKILL = { easy: { top: 0.84, wander: 1.7, late: 0.8 }, normal: { top: 0.92, wander: 0.9, late: 1 }, hard: { top: 0.985, wander: 0.25, late: 1.08 } };
export const skill = (level) => SKILL[level] || SKILL.normal;

/** Steering and brakes for car c. own: a number that gives each driver a line of their own. aim: where on the road to be instead. */
export function autopilot(c, t, sk = SKILL.normal, own = 0, time = 0, aim = null) {
  const v = Math.max(4, speed(c)), n = t.n, look = 5 + v * 0.42;
  const curve = (m) => t.k[(c.i + Math.round(m / t.step)) % n];
  // Cut the corner that is coming, but leave room for a wheel.
  let bend = 0; for (let m = 6; m < 34; m += 4) bend += curve(m) / 7;
  const room = t.wide - 2.4, line = Math.max(-room, Math.min(room, aim !== null ? aim : bend * 95 * sk.late + Math.sin(own * 5 + time * 0.5) * sk.wander + (own % 1 - 0.5) * 2.6));
  const p = spot(t, c.s + look, line), err = wrap(Math.atan2(p.x - c.x, -(p.z - c.z)) - Math.atan2(c.vx + Math.sin(c.h) * 3, -c.vz + Math.cos(c.h) * 3)) * 0.5 + wrap(Math.atan2(p.x - c.x, -(p.z - c.z)) - c.h) * 0.5;
  let sharp = 0; for (let m = 4; m < 10 + v * 0.7; m += 4) sharp = Math.max(sharp, Math.abs(curve(m)));
  return { steer: Math.max(-1, Math.min(1, err * 3.4)), brake: v > (TURN * 1.02) / Math.max(sharp, 0.02) + 2 && v > 12 };
}
/** Steering help for beginners: it fills in what they leave out, and softens what goes the wrong way. */
export function helped(steer, c, t) {
  const a = autopilot(c, t), wrong = steer * a.steer < 0 && Math.abs(a.steer) > 0.25;
  return { steer: Math.max(-1, Math.min(1, steer * (wrong ? 0.3 : 0.75) + a.steer * (steer ? 0.6 : 0.95))), brake: a.brake };
}

// ---------- on the wire ----------
const cut = (v, f) => Math.round(v * f) / f;
/** A car as it travels between phones; `at` is the race clock in ms. */
export const pack = (c, at, bits = 0) => [Math.round(at), cut(c.x, 100), cut(c.z, 100), cut(c.h, 1000), cut(c.vx, 10), cut(c.vz, 10), cut(c.slew || 0, 100), cut(c.dist, 10), bits];
export const BITS = { turbo: 1, sparks: 2, gold: 4, brake: 8, spin: 16, off: 32, done: 64, shield: 128, star: 256, storm: 512 };
export const bitsOf = (c, done) => (c.turbo > 0 ? BITS.turbo : 0) | (Math.abs(c.hold) >= SPARKS[1] ? BITS.gold : Math.abs(c.hold) >= SPARKS[0] ? BITS.sparks : 0) | (c.spin > 0 ? BITS.spin : 0) | (c.off ? BITS.off : 0) | (done ? BITS.done : 0) | (c.shield > 0 ? BITS.shield : 0) | (c.star > 0 ? BITS.star : 0) | (c.storm > 0 ? BITS.storm : 0);
export const sane = (p) => Array.isArray(p) && p.length >= 9 && p.every((v) => typeof v === 'number' && isFinite(v)) && Math.abs(p[1]) < 1000 && Math.abs(p[2]) < 1000;
/** Moves car c to where a packed one is. */
export function unpack(c, p, t) {
  const far = Math.hypot(p[1] - c.x, p[2] - c.z) > 15;
  Object.assign(c, { x: p[1], z: p[2], h: p[3], vx: p[4], vz: p[5], slew: p[6], dist: p[7] });
  const q = locate(t, c.x, c.z, far ? undefined : c.i); Object.assign(c, { i: q.i, s: q.s, d: q.d, y: q.y, road: q.h });
  return c;
}
/** Where a packed car will be at another moment. */
export function ahead(p, at) {
  const dt = Math.max(-0.1, Math.min(0.6, (at - p[0]) / 1000)), a = (p[6] * dt) / 2, s = Math.sin(a), k = Math.cos(a), vx = p[4] * k - p[5] * s, vz = p[4] * s + p[5] * k;
  return { x: p[1] + vx * dt, z: p[2] + vz * dt, h: p[3] + p[6] * dt, vx, vz, dist: p[7] + Math.hypot(vx, vz) * dt };
}
