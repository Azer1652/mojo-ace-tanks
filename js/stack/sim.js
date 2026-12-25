// The rules of the gift tower, and how presents fall, land, wobble and tumble. Flat: everything happens in one upright plane, x to the right and
// y up, which is only drawn in 3D. Everybody works this out for themselves and must get exactly the same, so there is nothing in here but
// + - * / and square roots: a drop is only "this one, at that tick", and the rest follows.
// The tower is worked out as somebody standing on the tray sees it. When the tray leans, that is the same as if down were a little to the side:
// then a tower that stands still really stands still, however much it sways, and never crumbles all by itself.
import { dsin, dcos } from '../sim.js';

export const TPS = 60;
export const TRAY = 2.6; // half as wide as the tray; the middle of its top is 0, 0
export const GROUND = -3.9; // the snow, below the tray
export const FULL = 24; // so many presents, and the tower is finished
const G = 24, H = 1 / TPS, SUB = 8, HS = H / SUB; // every tick goes in eight small steps: that keeps high towers steady
const CRANE = 2.75; // how far above the tower the presents swing

// ---------- the presents ----------
// Corners from the bottom left, counterclockwise, with y = 0 at the bottom. `nasty`: hard to put something on. dense: how heavy for its size.
const slab = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
const round = (r, n) => Array.from({ length: n }, (_, k) => { const a = (360 * (k + 0.5)) / n - 90 - 360 / n; return [r * dcos(a), r * dsin(a) + r * dcos(180 / n)]; });
export const KINDS = [
  { name: 'cube', pts: slab(1.7, 1.5) }, { name: 'wide', pts: slab(2.4, 1.1) }, { name: 'tall', pts: slab(1.4, 1.9) }, { name: 'long', pts: slab(3.1, 0.75) }, { name: 'small', pts: slab(1.4, 1.05) }, { name: 'big', pts: slab(2.3, 1.6) },
  { name: 'drum', pts: slab(1.9, 1.15) }, { name: 'bauble', pts: round(0.86, 12), nasty: true, dense: 0.6 }, { name: 'pudding', pts: [[-0.7, 0], [0.7, 0], [1, 0.35], [1, 0.7], [0.5, 1.25], [-0.5, 1.25], [-1, 0.7], [-1, 0.35]], nasty: true, dense: 1.3 }, { name: 'house', pts: [[-1.1, 0], [1.1, 0], [1.1, 0.55], [0.5, 1.3], [-0.5, 1.3], [-1.1, 0.55]], nasty: true },
];
for (const K of KINDS) { // where its middle is, how heavy it is and how hard to turn
  const p = K.pts, n = p.length; let a = 0, x = 0, y = 0, i2 = 0;
  for (let i = 0; i < n; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % n], c = ax * by - ay * bx; a += c / 2; x += ((ax + bx) * c) / 6; y += ((ay + by) * c) / 6; i2 += (c * (ax * ax + ax * bx + bx * bx + ay * ay + ay * by + by * by)) / 12; }
  x /= a; y /= a; K.m = a * (K.dense || 1); K.i = (i2 - a * (x * x + y * y)) * (K.dense || 1); K.low = y; // low: from the middle to the bottom
  K.h = Math.max(...p.map((q) => q[1])); K.w = 2 * Math.max(...p.map((q) => q[0])); K.v = p.map(([u, v]) => [u - x, v - y]); K.r = Math.sqrt(Math.max(...K.v.map(([u, v]) => u * u + v * v)));
  K.nor = K.v.map(([ax, ay], i) => { const [bx, by] = K.v[(i + 1) % n], l = Math.sqrt((bx - ax) * (bx - ax) + (by - ay) * (by - ay)); return [(by - ay) / l, -(bx - ax) / l]; });
}
export const kindOf = (name) => KINDS.findIndex((k) => k.name === name);
/** Chance, but the same for everybody: from a seed and a number to 0..1. */
export function chance(seed, n) { let t = (seed + Math.imul(n + 1, 0x6d2b79f5)) | 0; t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
/** Which present comes as number n of a tower. The first few are easy, and never two nasty ones in a row. The later in the match, the more nasty ones. */
export function gift(seed, n, hard = 0) {
  const easy = [0, 1, 3, 5, 6, 1, 0], all = [0, 1, 2, 3, 4, 5, 6, 0, 1, 2, 4], nasty = [7, 8, 9], bad = (k) => k > 2 && chance(seed, k * 3 + 1) < 0.24 + hard * 0.035 && !(k > 3 && bad(k - 1)), from = n < 3 ? easy : bad(n) ? nasty : all;
  return from[Math.floor(chance(seed, n * 3) * from.length)];
}

// ---------- the tower at rest ----------
/** How wild the tray is. */
export const SWAY = { calm: 0.5, normal: 1, wild: 1.7 };
/** An empty tray. b: the presents, [kind, whose colour, x, y, cos, sin]. th, om: how far the tray leans and how fast. calm: drops for which it still sways less. */
export const newTower = (tick = 0) => ({ tick, b: [], th: 0, om: 0, calm: 0 });
/** How high the tower is, as seen from the tray. */
export const heightOf = (T) => { let top = 0; for (const [k, , , y, c, s] of T.b) for (const [u, v] of KINDS[k].v) top = Math.max(top, y + u * s + v * c); return top; };
/** The swing above the tower. hard: how far the match has come; boost: 0..100 for those who get some help. */
export function swing(T, { from, side = 1, hard = 0, boost = 0, secs = 0, kind = 0, who = 0, sway = 1 }) {
  const n = T.b.length, high = heightOf(T), slow = 1 + boost * 0.009, reach = (2.9 + Math.min(1, n * 0.06)) * (1 - boost * 0.0025);
  return { from, side, kind, who, sway: sway * (1 + hard * 0.1), reach: Math.round(reach * 100) / 100, period: Math.round(Math.max(112, 300 - n * 11 - hard * 13) * slow), y: Math.round((high + CRANE) * 100) / 100, until: secs ? from + secs * TPS : 0, near: 0.17 + boost * 0.0012 };
}
/** Where the present hangs. t may lie between two ticks. */
export const craneAt = (q, t) => q.side * q.reach * dcos((360 * (t - q.from)) / q.period);
/** The first tick, counted from the start of the swing, at which a present can be let go: before that it is still on its way. */
export const READY = 6;

// ---------- the tower at work ----------
const body = (k, who, x, y, c, s) => { const K = KINDS[k], n = K.v.length; return { k, who, K, x, y, c, s, vx: 0, vy: 0, w: 0, im: 1 / K.m, ii: 1 / K.i, V: new Float64Array(n * 2), N: new Float64Array(n * 2), dx: 0, dy: 0, dc: 1, ds: 0, x0: 0, x1: 0, y0: 0, y1: 0, off: 0, px: x, py: y, pc: c, ps: s }; };
const FLOOR = (() => { const w = TRAY, d = 0.4, V = [-w, -d, w, -d, w, 0, -w, 0], N = [0, -1, 1, 0, 0, 1, -1, 0]; return { K: { v: [0, 0, 0, 0], r: 9 }, x: 0, y: 0, c: 1, s: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0, V: Float64Array.from(V), N: Float64Array.from(N), dx: 0, dy: 0, dc: 1, ds: 0, x0: -w, x1: w, y0: -d, y1: 0 }; })();
/** The tower T comes to life, under the swing q. winds: [{ tick, dir }]. What happens goes into ev; what hangs and falls is `drop`. */
export function wake(T, q, winds = []) {
  const L = { tick: T.tick, th: T.th, om: T.om, pth: T.th, calm: T.calm, q, winds, bodies: T.b.map((b) => body(...b)), was: T.b, drop: null, phase: 'idle', ev: [], old: [], still: 0, begun: 0, fell: 0, perfect: false, touched: 0, aim: 0, speed: 0, newest: null, top: 0, firm: false };
  for (let i = 0; i < T.b.length - DEEP; i++) { L.bodies[i].im = L.bodies[i].ii = 0; L.firm = true; }
  L.aim = lean(L); return L;
}
/** The presents deep down in a high tower stand firm under all that weight, as long as it stands. They let go as soon as something falls, or the tray leans too far. */
const DEEP = 11;
function loosen(L) { L.firm = false; for (const b of L.bodies) if (!b.im) { b.im = 1 / b.K.m; b.ii = 1 / b.K.i; } }
/** The other way round: what is worth remembering of a tower at rest. Rounded, so that it is short to send. */
export function keep(L) {
  const r = (v, k) => Math.round(v * k) / k; let moved = false;
  const b = L.bodies.filter((o) => !o.off).map((o, i) => {
    // What hardly moved did not move: otherwise a tower that is well built would creep apart after thirty landings.
    const w = L.was[i]; if (w && w[0] === o.k && Math.abs(w[2] - o.x) + Math.abs(w[3] - o.y) < 0.012 && Math.abs(w[5] - o.s) < 0.004 && w[4] * o.c > 0 && !moved) return w; moved = true;
    return [o.k, o.who, r(o.x, 1e4), r(o.y, 1e4), r(o.c, 1e6), r(o.s, 1e6)];
  });
  return { tick: L.tick, b, th: r(L.th, 1e6), om: r(L.om, 1e6), calm: L.perfect ? 3 : Math.max(0, L.calm - 1) };
}
/** Where the tray wants to lean: to where the weight is, and the higher the tower the more. */
function lean(L) {
  let m = 3, x = 0, top = 0; for (const b of L.bodies) if (!b.off) { m += b.K.m; x += b.K.m * b.x; if (b.y > top) top = b.y; }
  L.top = top; const v = (-0.085 * (0.55 + 0.45 * L.q.sway) * x * (1 + (top < 16 ? top : 16) * 0.13)) / m; return v < -0.34 ? -0.34 : v > 0.34 ? 0.34 : v;
}
const sinOf = (a) => a * (1 - (a * a) / 6 + (a * a * a * a) / 120);
/** Lets go of the present, at this very tick. */
export function letGo(L) {
  if (L.drop || L.phase !== 'idle') return; const q = L.q, x = craneAt(q, L.tick), y = q.y;
  L.drop = body(q.kind, q.who, x, y, 1, 0); L.drop.fresh = true; L.phase = 'fall'; L.begun = L.tick; // out in the open: as the crowd sees it, not as the tray does
}
export const done = (L) => L.phase === 'rest';

/** One tick further. */
export function step(L) {
  const q = L.q, t = ++L.tick; L.pth = L.th; for (const b of L.bodies) { b.px = b.x; b.py = b.y; b.pc = b.c; b.ps = b.s; } const d = L.drop; if (d) { d.px = d.x; d.py = d.y; }
  // The tray: a stiff spring, and a breeze that plays with it as long as nobody has dropped anything.
  const n = L.bodies.length, loose = L.phase === 'idle' || L.phase === 'fall', ramp = loose ? Math.min(1, Math.max(0, (t - q.from + 40) / 100)) : 0, breeze = ramp && n ? (0.0035 + 0.0012 * n) * q.sway * (L.calm ? 0.3 : 1) * ramp * dsin((360 * (t - q.from)) / 200) : 0;
  if (loose) for (const g of L.winds) if (g.tick === t) { L.om += g.dir * -0.13; L.ev.push({ e: 'gust', dir: g.dir }); }
  if (L.phase === 'run') L.aim = lean(L);
  L.om += (((L.aim + breeze - L.th) * 7) / (1 + L.top * 0.05) - L.om * 1.75) * H; L.th += L.om * H; const S = sinOf(L.th), C = Math.sqrt(1 - S * S);
  if (L.phase === 'fall') fall(L, d, C, S);
  if (L.firm && (L.fell || L.th > 0.17 || L.th < -0.17)) loosen(L);
  if (L.phase === 'run') { solve(L, -G * S, -G * C, C, S); rest(L); }
  if (L.fell) for (const b of L.bodies) if (b.off) tumble(L, b);
  if (L.phase === 'idle' && q.until && t >= q.until) letGo(L); // time is up: it drops by itself, on every phone at the same tick
}
/** Straight down through the air, until it is about to touch something. From then on it belongs to the tower. */
function fall(L, d, C, S) {
  d.vy -= G * H; d.y += d.vy * H; const x = d.x * C + d.y * S, y = -d.x * S + d.y * C, r = d.K.r + 0.1; let near = y - d.K.low < 0.3 && Math.abs(x) < TRAY + r;
  for (const b of L.bodies) if (!near && Math.abs(b.x - x) < r + b.K.r && Math.abs(b.y - y) < r + b.K.r) near = true;
  if (near || y < -0.5) { L.speed = -d.vy; Object.assign(d, { x, y, c: C, s: -S, vx: d.vy * S + L.om * y, vy: d.vy * C - L.om * x, w: -L.om, px: x - (d.vy * S) * H, py: y - d.vy * C * H, pc: C, ps: -S }); d.im /= LIGHT; d.ii /= LIGHT; /* cardboard gives way a little: it lands softer than it is heavy */ L.bodies.push(d); L.drop = null; L.phase = 'run'; L.newest = d; if (!near) leave(L, d, C, S); }
}
/** Off the tray: from here on it falls through the open air. */
function leave(L, b, C, S) {
  const x = b.x * C - b.y * S, y = b.x * S + b.y * C, c = b.c * C - b.s * S, s = b.s * C + b.c * S, vx = b.vx * C - b.vy * S - L.om * y, vy = b.vx * S + b.vy * C + L.om * x;
  Object.assign(b, { x, y, c, s, vx, vy, w: b.w + L.om, off: L.tick, px: x - vx * H, py: y - vy * H, pc: c, ps: s }); b.fresh = false;
  if (!L.fell) { L.fell = L.tick; } L.ev.push({ e: 'off', b });
}
/** Falling past the tray, and bouncing in the snow. */
function tumble(L, b) {
  b.vy -= G * H; b.x += b.vx * H; b.y += b.vy * H; const a = b.w * H, l = Math.sqrt(1 + a * a), c = (b.c - b.s * a) / l; b.s = (b.s + b.c * a) / l; b.c = c;
  let deep = 0, hard = 0; for (const [u, v] of b.K.v) {
    const rx = u * b.c - v * b.s, ry = u * b.s + v * b.c, y = b.y + ry - GROUND; if (y >= 0) continue; if (y < deep) deep = y;
    const vn = b.vy + b.w * rx, vt = b.vx - b.w * ry; if (vn >= 0) continue; const kn = 1 / (b.im + b.ii * rx * rx), kt = 1 / (b.im + b.ii * ry * ry), jn = -vn * (vn < -2 ? 1.28 : 1) * kn; let jt = -vt * kt; const m = jn * 0.5; if (jt > m) jt = m; else if (jt < -m) jt = -m;
    b.vx += jt * b.im; b.vy += jn * b.im; b.w += (rx * jn - ry * jt) * b.ii; if (-vn > hard) hard = -vn;
  }
  if (deep) { b.y -= deep * 0.6; b.vx *= 0.985; b.w *= 0.97; if (hard > 2.5) L.ev.push({ e: 'thud', x: b.x, y: GROUND, v: hard, b }); }
}
/** Is it over? Once nothing moves any more, or some time after the first one fell. */
function rest(L) {
  let quick = 0; for (const b of L.bodies) if (!b.off) quick = Math.max(quick, Math.abs(b.vx) + Math.abs(b.vy), Math.abs(b.w));
  L.still = quick < 0.09 && Math.abs(L.th - L.aim) < 0.012 && Math.abs(L.om) < 0.03 ? L.still + 1 : 0;
  if (L.fell ? L.tick - L.fell > 125 : L.still > 14 || L.tick - L.begun > 600) { L.phase = 'rest'; L.old = []; for (const b of L.bodies) if (!b.off) b.vx = b.vy = b.w = 0; }
}

// ---------- things that touch ----------
/** Corners and sides where they are now. */
function pose(b) {
  const { v, nor } = b.K, { V, N, c, s, x, y } = b; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (let i = 0; i < v.length; i++) { const p = v[i], q = nor[i], a = x + p[0] * c - p[1] * s, o = y + p[0] * s + p[1] * c; V[2 * i] = a; V[2 * i + 1] = o; N[2 * i] = q[0] * c - q[1] * s; N[2 * i + 1] = q[0] * s + q[1] * c; if (a < x0) x0 = a; if (a > x1) x1 = a; if (o < y0) y0 = o; if (o > y1) y1 = o; }
  b.x0 = x0; b.x1 = x1; b.y0 = y0; b.y1 = y1; b.dx = b.dy = b.ds = 0; b.dc = 1;
}
let gapAt = 0;
/** How far B lies outside the side of A that it is farthest out of. gapAt: which side. */
function gap(A, B) {
  let best = -1e9; const V = A.V, N = A.N, W = B.V;
  for (let i = 0; i < N.length; i += 2) { const nx = N[i], ny = N[i + 1], o = nx * V[i] + ny * V[i + 1]; let low = 1e9; for (let j = 0; j < W.length; j += 2) { const e = nx * W[j] + ny * W[j + 1]; if (e < low) low = e; } if (low - o > best) { best = low - o; gapAt = i; } }
  return best;
}
/** Where two of them touch: at most two points, with the way from A to B. */
function touch(A, B, ia, ib, margin, out) {
  const sa = gap(A, B), ea = gapAt; if (sa > margin) return; const sb = gap(B, A), eb = gapAt; if (sb > margin) return;
  const flip = sb > sa + 0.002, P = flip ? B : A, Q = flip ? A : B, e = flip ? eb : ea, nP = P.N.length, nQ = Q.N.length, nx = P.N[e], ny = P.N[e + 1], f = (e + 2) % nP, ax = P.V[e], ay = P.V[e + 1], bx = P.V[f], by = P.V[f + 1];
  let g = 0, face = 1e9; for (let j = 0; j < nQ; j += 2) { const v = Q.N[j] * nx + Q.N[j + 1] * ny; if (v < face) { face = v; g = j; } } // the side of the other one that looks this way
  const h = (g + 2) % nQ, tx = -ny, ty = nx, lo = tx * ax + ty * ay, hi = tx * bx + ty * by; let px = Q.V[g], py = Q.V[g + 1], qx = Q.V[h], qy = Q.V[h + 1], u = tx * px + ty * py, v = tx * qx + ty * qy; // p comes at the far end, q at the near one
  if (v > hi || u < lo) return; const l = v - u;
  if (u > hi && l < 0) { const k = (hi - u) / l; px += (qx - px) * k; py += (qy - py) * k; u = hi; } if (v < lo && u > v) { const k = (lo - v) / (u - v); qx += (px - qx) * k; qy += (py - qy) * k; v = lo; }
  const o = nx * ax + ny * ay, d1 = nx * px + ny * py - o, d2 = nx * qx + ny * qy - o, s = flip ? -1 : 1, pts = [];
  // The points lie halfway between the two.
  if (d1 <= margin) pts.push(point(A, B, px - nx * d1 * 0.5, py - ny * d1 * 0.5, d1, 1)); if (d2 <= margin && u - v > 0.01) pts.push(point(A, B, qx - nx * d2 * 0.5, qy - ny * d2 * 0.5, d2, 2));
  if (pts.length) out.push({ A, B, ia, ib, key: (ia + 1) * 64 + ib + (flip ? 4096 : 0), nx: nx * s, ny: ny * s, pts });
}
function point(A, B, x, y, sep, id) { return { id, ax: x - A.x, ay: y - A.y, bx: x - B.x, by: y - B.y, sep, pn: 0, pt: 0, mn: 0, mt: 0, top: 0 }; }

// ---------- pushing back ----------
const LIGHT = 0.3, HERTZ = 110, OM = 2 * 3.141592653589793 * HERTZ, A1 = 2 * 8 + HS * OM, A2 = HS * OM * A1, A3 = 1 / (1 + A2), BIAS = OM / A1, MASS = A2 * A3, SOFT = A3, GRIP = 0.62;
/** One tick for everything on the tray. gx, gy: which way is down, as seen from the tray. Contacts are springs, a little soft, worked out in small steps: that is what keeps a high tower quiet. */
function solve(L, gx, gy, C, S) {
  const all = L.bodies, list = [], fresh = L.newest, reach = fresh && !fresh.off ? Math.max(0.03, Math.sqrt(fresh.vx * fresh.vx + fresh.vy * fresh.vy) * H * 1.5) : 0.03;
  for (const b of all) if (!b.off) pose(b);
  for (let j = 0; j < all.length; j++) {
    const B = all[j]; if (B.off) continue; const m = B === fresh ? reach : 0.03; if (B.y0 < m && B.im) touch(FLOOR, B, -1, j, m, list);
    for (let i = 0; i < j; i++) { const A = all[i]; if (A.off || (!A.im && !B.im) || A.x1 + m < B.x0 || B.x1 + m < A.x0 || A.y1 + m < B.y0 || B.y1 + m < A.y0) continue; touch(A, B, i, j, m, list); }
  }
  for (const c of list) { const o = L.old.find((p) => p.key === c.key); for (const p of c.pts) { ready(c, p); if (o) for (const r of o.pts) if (r.id === p.id) { p.pn = r.pn; p.pt = r.pt; } } }
  if (!L.touched && L.old.length === 0 && all.length > 1) settleIn(L, all, list, gx, gy);
  for (let k = 0; k < SUB; k++) {
    for (const b of all) if (!b.off && b.im) { b.vx += gx * HS; b.vy += gy * HS; }
    for (const c of list) push(c);
    for (const c of list) relax(c, true);
    for (const b of all) if (!b.off && b.im) move(b);
    for (const c of list) relax(c, false);
  }
  if (fresh && L.touched && L.tick === L.touched + 4) { fresh.im = 1 / fresh.K.m; fresh.ii = 1 / fresh.K.i; }
  L.old = list; const slow = L.phase === 'run' ? 0.996 : 1;
  for (const b of all) if (!b.off) { b.vx *= slow; b.vy *= slow; b.w *= 0.99; }
  if (!L.touched) for (const c of list) if ((c.A === fresh || c.B === fresh) && c.pts.some((p) => p.top > 0)) { landed(L, c, fresh); break; }
  for (const b of all) if (!b.off && b.y < -0.3) leave(L, b, C, S);
}
/** A tower that has slept no longer knows how hard its presents lean on each other. Works that out before anything moves. */
function settleIn(L, all, list, gx, gy) {
  const kept = all.map((b) => [b.vx, b.vy, b.w]); for (const b of all) b.vx = b.vy = b.w = 0; const old = list.filter((c) => c.B !== L.newest && c.A !== L.newest);
  for (let k = 0; k < 60; k++) { for (const b of all) if (b !== L.newest && b.im) { b.vx = gx * HS; b.vy = gy * HS; b.w = 0; } for (const c of old) push(c); for (let n = 0; n < 2; n++) for (const c of old) relax(c, false); }
  all.forEach((b, i) => { [b.vx, b.vy, b.w] = kept[i]; });
}
function ready({ A, B, nx, ny }, p) {
  const ra = p.ax * ny - p.ay * nx, rb = p.bx * ny - p.by * nx, ta = p.ax * nx + p.ay * ny, tb = p.bx * nx + p.by * ny; // the way along the side is (-ny, nx)
  p.mn = 1 / (A.im + B.im + A.ii * ra * ra + B.ii * rb * rb); p.mt = 1 / (A.im + B.im + A.ii * ta * ta + B.ii * tb * tb); p.gap = p.sep - ((p.bx - p.ax) * nx + (p.by - p.ay) * ny);
}
function give(A, B, p, x, y) { A.vx -= x * A.im; A.vy -= y * A.im; A.w -= (p.ax * y - p.ay * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.w += (p.bx * y - p.by * x) * B.ii; }
function push(c) { for (const p of c.pts) give(c.A, c.B, p, c.nx * p.pn - c.ny * p.pt, c.ny * p.pn + c.nx * p.pt); }
function relax({ A, B, nx, ny, pts }, firm) {
  for (const p of pts) {
    const rax = p.ax * A.dc - p.ay * A.ds, ray = p.ax * A.ds + p.ay * A.dc, rbx = p.bx * B.dc - p.by * B.ds, rby = p.bx * B.ds + p.by * B.dc, sep = (B.dx - A.dx + rbx - rax) * nx + (B.dy - A.dy + rby - ray) * ny + p.gap; let bias = 0, mass = 1, soft = 0;
    if (sep > 0) bias = sep / HS; else if (firm) { bias = BIAS * (sep + 0.004 < 0 ? sep + 0.004 : 0); if (bias < -3.5) bias = -3.5; mass = MASS; soft = SOFT; }
    const vn = (B.vx - B.w * p.by - A.vx + A.w * p.ay) * nx + (B.vy + B.w * p.bx - A.vy - A.w * p.ax) * ny; let j = -p.mn * mass * (vn + bias) - soft * p.pn; const now = p.pn + j > 0 ? p.pn + j : 0; j = now - p.pn; p.pn = now; if (now > p.top) p.top = now; give(A, B, p, nx * j, ny * j);
  }
  for (const p of pts) {
    const vt = -(B.vx - B.w * p.by - A.vx + A.w * p.ay) * ny + (B.vy + B.w * p.bx - A.vy - A.w * p.ax) * nx, most = GRIP * p.pn; let now = p.pt - p.mt * vt; if (now > most) now = most; else if (now < -most) now = -most; const j = now - p.pt; p.pt = now; give(A, B, p, -ny * j, nx * j);
  }
}
function move(b) { const x = b.vx * HS, y = b.vy * HS, a = b.w * HS, l = 1 / Math.sqrt(1 + a * a); b.x += x; b.y += y; b.dx += x; b.dy += y; let c = (b.c - b.s * a) * l; b.s = (b.s + b.c * a) * l; b.c = c; c = (b.dc - b.ds * a) * l; b.ds = (b.ds + b.dc * a) * l; b.dc = c; }
/** The present touches the tower for the first time. In the very middle of what it lands on? Then it stays there, and the tower is calm for a while. */
function landed(L, c, d) {
  const under = c.A === d ? c.B : c.A, s = c.A === d ? -1 : 1, nx = c.nx * s, ny = c.ny * s, off = (d.x - under.x) * ny - (d.y - under.y) * nx, hard = L.speed; L.touched = L.tick; d.fresh = false;
  L.perfect = ny > 0.97 && Math.abs(off) < L.q.near; L.ev.push({ e: 'land', b: d, under: under === FLOOR ? null : under, v: hard, perfect: L.perfect, x: d.x, y: d.y - d.K.low });
  if (L.perfect) { d.x -= off * ny; d.y += off * nx; d.c = ny; d.s = -nx; for (const b of L.bodies) if (!b.off) { b.vx *= 0.2; b.vy *= 0.2; b.w *= 0.2; } d.vx = d.vy = d.w = 0; L.om *= 0.3; } else L.om -= (0.05 * d.K.m * hard * d.x) / (6 + L.top * 1.5 + d.K.m * 2);
}
/** Plays a drop to the end, all at once: for the referee and the elves. at: the tick at which it is let go. */
export function play(T, q, winds, at) { const L = wake(T, q, winds); while (L.tick < at && L.phase === 'idle') step(L); letGo(L); while (!done(L)) step(L); return L; }
/** How high it stands, for the camera and the record. */
export const topOf = (L) => { let top = 0; for (const b of L.bodies) if (!b.off) for (const [u, v] of b.K.v) top = Math.max(top, b.y + u * b.s + v * b.c); return top; };
