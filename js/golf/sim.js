// How a ball rolls. No DOM, no three.js, no wall clock.
//
// A putt is worked out from where the ball lay, how it was hit and what the
// moving things were doing. As in the tank game, only exactly specified maths
// is used (+ - * / and Math.sqrt / floor / abs, never Math.sin), so every
// device sees the same ball end up in the same place.
import { dsin, dcos } from '../sim.js';

export const R = 0.4; // the ball
export const CUP = 0.72; // the hole, before any boost
export const VMAX = 25;
export const TPS = 60; // ticks per second; the moving things are timed in ticks
const SUB = 2, DT = 1 / (TPS * SUB);
const G = 18, STOP = 0.16, LONGEST = 22 * TPS; // no putt takes longer than this
const FELT = { hold: 3.3, drag: 0.22 };
const GROUND = { ice: { hold: 0.7, drag: 0.03 }, snow: { hold: 15, drag: 1.4 }, water: { hold: 9, drag: 3 }, push: { hold: 1.5, drag: 0.1 } };
export const OVER = 4; // strokes over par before you pick up the ball
export const MISSED = 2; // over par, for a hole you were not there for

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
/** How big the hole is for someone with this boost. */
export const cupOf = (boost) => CUP * (1 + (boost || 0) / 130);
/** Speed for a pull of 0..1. The first half is for the short putts. */
export const speedOf = (pull) => VMAX * (0.35 * pull + 0.65 * pull * pull) + 0.6;

// ---------- the course ----------
export function inside(poly, x, z) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
  }
  return odd;
}
const within = (p, x, z) => (p.r ? (x - p.x) * (x - p.x) + (z - p.z) * (z - p.z) < p.r * p.r : inside(p.poly, x, z));

/** Turns a description from courses.js into something a ball can roll on. */
export function build(def) {
  const C = { posts: [], blocks: [], patches: [], mounds: [], movers: [], gates: [], pipes: [], ...def };
  C.segs = [];
  const loop = (poly) => poly.forEach(([x, z], i) => { const [bx, bz] = poly[(i + 1) % poly.length]; C.segs.push({ ax: x, az: z, bx, bz, dx: bx - x, dz: bz - z, l2: (bx - x) * (bx - x) + (bz - z) * (bz - z) || 1 }); });
  loop(C.outline); C.blocks.forEach((b) => loop(b.poly));
  const xs = C.outline.map((p) => p[0]), zs = C.outline.map((p) => p[1]);
  C.box = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  C.limit = C.par + OVER;
  C.far = field(C);
  return C;
}
/** Is this a spot on the felt, clear of all walls by `gap`? */
export function open(C, x, z, gap = 0) {
  if (!inside(C.outline, x, z) || C.blocks.some((b) => inside(b.poly, x, z))) return false;
  if (gap) { for (const s of C.segs) if (toSeg(s, x, z).d < gap) return false; for (const p of C.posts) if (Math.sqrt((x - p.x) * (x - p.x) + (z - p.z) * (z - p.z)) < p.r + gap) return false; }
  return true;
}
function toSeg(s, x, z) {
  const dx = s.bx - s.ax, dz = s.bz - s.az, t = clamp(((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz || 1), 0, 1), px = s.ax + dx * t, pz = s.az + dz * t;
  return { px, pz, d: Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz)) };
}
/** Height of the felt. `slope`: [z, height] pairs, from the tee onwards; mounds are round (a bowl is one below zero). */
export function height(C, x, z) {
  let y = 0;
  const P = C.slope;
  if (P) { y = P[0][1]; for (let k = 1; k < P.length; k++) y += (P[k][1] - P[k - 1][1]) * smooth((z - P[k - 1][0]) / (P[k][0] - P[k - 1][0])); }
  for (const m of C.mounds) { const u = ((x - m.x) * (x - m.x) + (z - m.z) * (z - m.z)) / (m.r * m.r); if (u < 1) y += m.h * (1 - u) * (1 - u); }
  return y;
}
const E = 0.02;
export const grad = (C, x, z) => (C.slope || C.mounds.length ? [(height(C, x + E, z) - height(C, x - E, z)) / (2 * E), (height(C, x, z + E) - height(C, x, z - E)) / (2 * E)] : [0, 0]);
export function groundAt(C, x, z) { let g = null; for (const p of C.patches) if (within(p, x, z)) g = p; return g; }

// ---------- things that move ----------
/** Where a mover is at a tick: a rounded bar from a to b, and how fast any point of it goes. */
export function moverAt(m, tick) {
  if (m.k === 'spin') { // a bar turning around its middle
    const a = (m.from || 0) + (m.turn * tick) / TPS, s = dsin(a) * m.len, c = dcos(a) * m.len, w = m.turn * 0.017453292519943295;
    return { ax: m.x - s, az: m.z + c, bx: m.x + s, bz: m.z - c, r: m.r, a, speed: (x, z) => [-(z - m.z) * w, (x - m.x) * w] };
  }
  // 'shuttle': along a line and back, with a stop at both ends
  const u = ((tick / TPS / m.secs + (m.from || 0)) % 1) * 2, there = u < 1, t = there ? u : 2 - u, e = 0.12, v = clamp((t - e) / (1 - 2 * e), 0, 1), run = v > 0 && v < 1 ? 2 / (m.secs * (1 - 2 * e)) : 0;
  const dx = m.bx - m.ax, dz = m.bz - m.az, L = Math.sqrt(dx * dx + dz * dz), hx = (dx / L) * m.len, hz = (dz / L) * m.len, x = m.ax + dx * v, z = m.az + dz * v, k = there ? run : -run;
  return { x, z, ax: x - hx, az: z - hz, bx: x + hx, bz: z + hz, r: m.r, speed: () => [dx * k, dz * k] };
}
/** Angle of a windmill's sails. One of the four pointing straight down closes the gate. */
export const sailsAt = (g, tick) => (g.turn * tick) / TPS;
export function closed(g, tick) { const a = sailsAt(g, tick) / 90, off = Math.abs(a - Math.floor(a + 0.5)) * 90; return off < g.wide; }

// ---------- one ball ----------
export const newBall = (C) => ({ x: C.tee[0], z: C.tee[1], vx: 0, vz: 0, n: 0, putts: 0, in: false, done: false, roll: false });

/** Hits the ball. tick: what the moving things were doing. */
export function putt(b, vx, vz, tick) {
  b.vx = vx; b.vz = vz; b.fx = b.x; b.fz = b.z; b.tick = tick; b.t = 0; b.n++; b.putts++; b.roll = true; b.pipe = null; b.calm = b.kicks = 0;
  b.over = true; // whatever it starts out touching, such as a train that stopped on top of it, lets it go first
}
function bounce(b, nx, nz, keep, sx = 0, sz = 0) {
  const v = (b.vx - sx) * nx + (b.vz - sz) * nz;
  if (v >= 0) return 0;
  b.vx -= (1 + keep) * v * nx; b.vz -= (1 + keep) * v * nz;
  return -v;
}
/** One tick. ev collects what happened: { e, x, z, v }. Returns whether the ball is still rolling. */
export function step(C, b, cup = CUP, ev = null) {
  if (!b.roll) return false;
  for (let k = 0; k < SUB && b.roll; k++) sub(C, b, cup, ev, b.tick + k / SUB);
  b.tick++; b.t++;
  if (b.roll && b.t > LONGEST && !b.pipe) rest(C, b);
  return b.roll;
}
function rest(C, b) { b.vx = b.vz = 0; b.roll = false; if (b.n >= C.limit) b.done = true; }
const say = (ev, e, b, v = 0) => { if (ev) ev.push({ e, x: b.x, z: b.z, v }); };

function sub(C, b, cup, ev, tick) {
  if (b.pipe) { // on its way through a pipe
    if (b.t < b.pipe.until) return;
    const p = C.pipes[b.pipe.i], v = p.v; b.x = p.out[0]; b.z = p.out[1]; b.vx = p.dir[0] * v; b.vz = p.dir[1] * v; b.pipe = null; say(ev, 'pop', b, v); return;
  }
  const g = groundAt(C, b.x, b.z);
  let { hold, drag } = g ? GROUND[g.k] : FELT, v = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (b.t > 12 * TPS) hold += ((b.t - 12 * TPS) / TPS) * 0.8; // nothing rolls forever
  if (g && g.k === 'water') {
    if (v < 7 || deep(g, b)) { say(ev, 'splash', b, v); b.x = b.fx; b.z = b.fz; b.n++; b.wet = (b.wet || 0) + 1; return rest(C, b); } // a stroke, and back to where it was
  }
  // Downhill, plus any conveyor.
  const [gx, gz] = grad(C, b.x, b.z); let ax = -G * gx, az = -G * gz;
  if (g && g.k === 'push') { ax += g.dir[0] * g.a; az += g.dir[1] * g.a; }
  const pull = Math.sqrt(ax * ax + az * az);
  if (v < STOP && pull <= hold) { if (++b.calm > 3) return rest(C, b); } else b.calm = 0;
  b.vx += ax * DT; b.vz += az * DT;
  v = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
  if (v > 0) { const s = Math.max(0, v - (hold + drag * v) * DT); if (s > VMAX * 1.25) { b.vx *= (VMAX * 1.25) / v; b.vz *= (VMAX * 1.25) / v; } else { b.vx *= s / v; b.vz *= s / v; } v = Math.min(s, VMAX * 1.25); }
  const ox = b.x, oz = b.z;
  b.x += b.vx * DT; b.z += b.vz * DT;

  // The hole. Too fast and it skips across, though the rim slows it down.
  const hx = C.hole[0] - b.x, hz = C.hole[1] - b.z, d = Math.sqrt(hx * hx + hz * hz);
  if (d < cup) {
    const u = d / cup;
    if (v < 12.5 * (1 - 0.65 * u * u)) { b.x = C.hole[0]; b.z = C.hole[1]; b.vx = b.vz = 0; b.in = b.done = true; b.roll = false; say(ev, 'in', b, v); return; }
    b.vx += (hx / (d || 1)) * 30 * DT; b.vz += (hz / (d || 1)) * 30 * DT; b.vx *= 1 - 3 * DT; b.vz *= 1 - 3 * DT;
  }
  for (let i = 0; i < C.pipes.length; i++) { const p = C.pipes[i], x = b.x - p.in[0], z = b.z - p.in[1]; if (x * x + z * z < p.r * p.r) { say(ev, 'pipe', b, v); b.pipe = { i, until: b.t + p.secs * TPS }; return; } }

  let touch = false;
  for (const m of C.movers) {
    const a = moverAt(m, tick), q = toSeg(a, b.x, b.z), min = a.r + R;
    if (q.d >= min) continue;
    touch = true; if (b.over) continue;
    const nx = q.d > 1e-6 ? (b.x - q.px) / q.d : 1, nz = q.d > 1e-6 ? (b.z - q.pz) / q.d : 0, [sx, sz] = a.speed(q.px, q.pz);
    b.x = q.px + nx * min; b.z = q.pz + nz * min;
    const hit = bounce(b, nx, nz, 0.6, sx, sz); if (hit > 0.8) say(ev, 'knock', b, hit);
  }
  if (!touch) b.over = false;
  for (const w of C.gates) if (closed(w, tick)) {
    const q = toSeg(w, b.x, b.z); if (q.d >= R) continue;
    const nx = q.d > 1e-6 ? (b.x - q.px) / q.d : 0, nz = q.d > 1e-6 ? (b.z - q.pz) / q.d : 1;
    b.x = q.px + nx * R; b.z = q.pz + nz * R; const hit = bounce(b, nx, nz, 0.7); if (hit > 0.8) say(ev, 'knock', b, hit);
  }
  for (const p of C.posts) {
    const x = b.x - p.x, z = b.z - p.z, q = Math.sqrt(x * x + z * z), min = p.r + R;
    if (q >= min) continue;
    const nx = q > 1e-6 ? x / q : 1, nz = q > 1e-6 ? z / q : 0;
    b.x = p.x + nx * min; b.z = p.z + nz * min;
    const hit = bounce(b, nx, nz, 0.78);
    if (p.kick && hit > 0.7) { const k = p.kick * Math.max(0, 1 - (b.kicks = (b.kicks || 0) + 1) / 12); b.vx += nx * k; b.vz += nz * k; say(ev, 'bump', { x: p.x, z: p.z }, hit); } else if (hit > 0.6) say(ev, 'wall', b, hit);
  }
  for (const s of C.segs) { // written out in full: this is where the elves spend their thinking
    let t = ((b.x - s.ax) * s.dx + (b.z - s.az) * s.dz) / s.l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const x = b.x - s.ax - s.dx * t, z = b.z - s.az - s.dz * t, qq = x * x + z * z; if (qq >= R * R) continue;
    const q = Math.sqrt(qq), nx = q > 1e-6 ? x / q : 0, nz = q > 1e-6 ? z / q : 0;
    b.x = s.ax + s.dx * t + nx * R; b.z = s.az + s.dz * t + nz * R; touch = true;
    const hit = bounce(b, nx, nz, 0.8); if (hit > 0.6) say(ev, 'wall', b, hit);
  }
  // Squeezed through somehow? The walls always win.
  if (touch && !open(C, b.x, b.z)) { b.x = ox; b.z = oz; b.vx *= -0.5; b.vz *= -0.5; }
}
/** In far enough that no speed saves it. */
const deep = (g, b) => (g.r ? Math.sqrt((b.x - g.x) * (b.x - g.x) + (b.z - g.z) * (b.z - g.z)) < g.r - 0.9 : [[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7]].every(([x, z]) => inside(g.poly, b.x + x, b.z + z)));

/** Plays a whole putt at once. Returns how many ticks it takes. */
export function run(C, b, cup, ev) { const t0 = b.t; while (step(C, b, cup, ev)); return b.t - t0; }

// ---------- the way to the hole ----------
const STEP = 0.5;
/** Distance to the hole around all walls and water, on a grid. */
function field(C) {
  const { x0, x1, z0, z1 } = C.box, w = Math.ceil((x1 - x0) / STEP) + 1, h = Math.ceil((z1 - z0) / STEP) + 1, D = new Float32Array(w * h).fill(1e6), ok = new Uint8Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * STEP, z = z0 + j * STEP, g = groundAt(C, x, z); ok[j * w + i] = open(C, x, z, R * 0.8) && !(g && g.k === 'water') ? 1 : 0; }
  const at = (x, z) => Math.round((z - z0) / STEP) * w + Math.round((x - x0) / STEP), start = at(C.hole[0], C.hole[1]); D[start] = 0; ok[start] = 1;
  const rings = [[start]]; // buckets of cells by distance: Dijkstra without a heap
  for (let k = 0; k < rings.length; k++) for (const c of rings[k] || []) {
    if (Math.floor(D[c] / STEP) !== k) continue;
    const i = c % w, j = (c - i) / w;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const a = i + p, b = j + q, n = b * w + a; if (a < 0 || b < 0 || a >= w || b >= h || !ok[n]) continue;
      const d = D[c] + (p && q ? 0.7072 : 0.5); if (d < D[n] - 1e-6) { D[n] = d; const r = Math.floor(d / STEP); (rings[r] = rings[r] || []).push(n); }
    }
  }
  return { D, w, h };
}
/** How far it still is from here, the way a ball would have to go. */
export function toGo(C, x, z) {
  const { D, w, h } = C.far, i = Math.floor((x - C.box.x0) / STEP), j = Math.floor((z - C.box.z0) / STEP); let best = 1e6;
  for (let q = 0; q < 2; q++) for (let p = 0; p < 2; p++) { const a = clamp(i + p, 0, w - 1), b = clamp(j + q, 0, h - 1), d = D[b * w + a] + Math.sqrt((x - C.box.x0 - a * STEP) * (x - C.box.x0 - a * STEP) + (z - C.box.z0 - b * STEP) * (z - C.box.z0 - b * STEP)); if (d < best) best = d; }
  return best;
}
/** Can a ball go straight from one spot to the other? */
export function clear(C, x, z, tx, tz) {
  const dx = tx - x, dz = tz - z, n = Math.ceil(Math.sqrt(dx * dx + dz * dz) / 0.4);
  for (let k = 1; k < n; k++) if (!open(C, x + (dx * k) / n, z + (dz * k) / n, R * 0.75)) return false;
  return true;
}
/** The furthest point on the way to the hole that can be seen from here: where to look, and where to aim. */
export function ahead(C, x, z) {
  if (clear(C, x, z, C.hole[0], C.hole[1])) return [C.hole[0], C.hole[1]];
  const { D, w, h } = C.far; let i = clamp(Math.round((x - C.box.x0) / STEP), 0, w - 1), j = clamp(Math.round((z - C.box.z0) / STEP), 0, h - 1), best = [C.hole[0], C.hole[1]], seen = false;
  for (let k = 0; k < 400; k++) {
    let n = -1, d = D[j * w + i], ni = i, nj = j;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const a = i + p, b = j + q; if (a < 0 || b < 0 || a >= w || b >= h) continue; if (D[b * w + a] < d) { d = D[b * w + a]; n = 1; ni = a; nj = b; } }
    if (n < 0) break;
    i = ni; j = nj; const px = C.box.x0 + i * STEP, pz = C.box.z0 + j * STEP;
    if (clear(C, x, z, px, pz)) { best = [px, pz]; seen = true; } else if (seen && k > 3) break;
  }
  return best;
}
