// The rules of sled bumping: the mountain tops and how they crumble, how a sled slides, dashes and bumps, and who falls off.
// Every device works this out for itself, again and again, and has to find exactly the same: so only + - * / and sqrt in here,
// everything rounded in the same way after every tick, and nothing that comes from anywhere but the thumbs. No drawing.
import { dsin, dcos } from '../sim.js';

export const TPS = 60, SIZE = 0.72, WIND = 5, COOL = 132, HOT = 16; // ticks a second; how big a sled is; a dash: ducking down first, the time until the next one, how long it hits hard
export const SHAKE = 100, WARN = 72, ROLL = 6.4, BALL = 0.86; // how long a piece shakes before it falls; a snowball: how long you see it coming, how fast it rolls, how big it is
export const DASH = 1024, DIRS = 64; // in a thumb: this one also dashes
export const HEAVY = 6 * TPS, SPIKES = 7 * TPS, CREDIT = 4 * TPS; // how long presents last; how long a bump counts as the reason of a fall
export const K = { top: 6.3, kick: 7.5, fast: 11.5, lift: 1.45, hot: 1.15, stun: 1.6, rim: 4, R: [7, 8.2, 9.4] }; // how fast you can go, how fast a dash is, and nobody goes faster than that; how much a bump throws you back; how much a dash weighs; how long you slide after a bump; how slowly you have to go to get stuck in the snow along the edge; how big the tops are
const q = (v) => Math.round(v * 1024) / 1024, clip = (v, a, b) => (v < a ? a : v > b ? b : v);
export const DX = Array.from({ length: DIRS }, (_, k) => dsin((k * 360) / DIRS)), DZ = Array.from({ length: DIRS }, (_, k) => dcos((k * 360) / DIRS));
/** The same dice for everybody. */
function dice(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- a thumb ----------
/** Where to and how hard, as one number: 0 is nothing. x, z: at most 1 long together. For the phone only: a sine may differ there. */
export function thumb(x, z) { const v = Math.hypot(x, z); if (v < 0.04) return 0; const d = Math.round((Math.atan2(x, z) / (2 * Math.PI)) * DIRS); return 1 + (((d % DIRS) + DIRS) % DIRS) + DIRS * clip(Math.ceil(v * 8) - 1, 0, 7); }
export const way = (w) => ((w & 1023) - 1) & 63, push = (w) => ((((w & 1023) - 1) >> 6) + 1) / 8;

// ---------- the mountain tops ----------
/** c: how round the top is. Whoever stands still stays where they are, except on a plate that tips over. */
export const TOPS = {
  dome: { name: 'The Pudding', text: 'A round top, and the edge crumbles away' }, ring: { name: 'The Doughnut', text: 'Mind the hole' }, tilt: { name: 'The Wobbly Plate', text: 'It tips over to where the weight is' },
  twins: { name: 'The Two Humps', text: 'A bridge between two hills' }, snowmen: { name: 'The Bouncy Snowmen', text: 'They push you back' }, spin: { name: 'The Merry-go-round', text: 'It turns under your sled' },
};
export const GIFTS = ['pudding', 'spikes', 'glove', 'gust'];
const sector = (cx, cz, r0, r1, k, n, turn = 0) => { const a = (k * 360) / n + turn, b = a + 360 / n; return { cx, cz, r0, r1, n, a, b, ux: dsin(a), uz: dcos(a), vx: dsin(b), vz: dcos(b), x: q(cx + dsin((a + b) / 2) * (n > 1 ? (r0 + r1) / 2 : 0)), z: q(cz + dcos((a + b) / 2) * (n > 1 ? (r0 + r1) / 2 : 0)) }; };
const plank = (x0, x1, z0, z1) => ({ flat: true, x0, x1, z0, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2 });
/** A round top in rings, the outer ones first. rings: [[inner radius, outer radius, pieces], …] rank: when a ring goes, 0 is at once and 1 at the very end. */
const disc = (cx, cz, rings, rnd) => rings.flatMap(([r0, r1, n, from, to], j) => Array.from({ length: n }, (_, k) => ({ ...sector(cx, cz, r0, r1, k, n, j * 17), rank: from + (to - from) * rnd() })));
/** The top `key` for so many people. The same seed gives the same top, which falls to pieces in the same way. pieces: [{ x, z, fall, … }] fall: the tick at which it drops. */
export function mountain(key, people, seed) {
  const rnd = dice(seed), s = people < 3 ? 0 : people < 6 ? 1 : 2, R = K.R[s], L = { key, people, seed, ...TOPS[key], R, hump: 0.013, crest: 0, men: [], spin: 0, wobble: 0, mids: [[0, 0]] }; let P;
  if (key === 'ring') { const a = R * 0.27, b = R * 0.56, c = R * 0.8; L.R = R + 0.5; L.hole = a; L.crest = (a + L.R) / 2; L.hump = 0.03; P = disc(0, 0, [[c, L.R, 14, 0, 0.4], [b, c, 10, 0.42, 0.72], [a, b, 6, 0.76, 1]], rnd); }
  else if (key === 'twins') { const r = R * 0.62, m = R * 0.66; L.R = m + r; L.mids = [[-m, 0], [m, 0]]; L.hump = 0.028; L.wide = 1.5; P = [-m, m].flatMap((x) => disc(x, 0, [[r * 0.7, r, 9, 0, 0.45], [r * 0.34, r * 0.7, 6, 0.48, 0.8], [0, r * 0.34, 1, 0.94, 1]], rnd)); const x1 = m - r + 0.55; for (let k = 0; k < 3; k++) P.push({ ...plank(-x1 + (k * 2 * x1) / 3, -x1 + ((k + 1) * 2 * x1) / 3, -1.5, 1.5), rank: 0.86 + k * 0.03 }); }
  else P = disc(0, 0, [[R * 0.76, R, 14, 0, 0.36], [R * 0.51, R * 0.76, 10, 0.4, 0.68], [R * 0.25, R * 0.51, 6, 0.72, 0.93], [0, R * 0.25, 1, 1, 1]], rnd);
  if (key === 'tilt') { L.wobble = 3.4; L.hump = 0.004; } if (key === 'spin') { L.spin = rnd() < 0.5 ? 21 : -21; L.hump = 0.006; }
  // From one ring to the next, two or three pieces at a time, and there is always a moment to get away.
  const T0 = 9 * TPS, T1 = [44, 50, 56][s] * TPS; L.pieces = P; for (const p of P) p.fall = Math.round((T0 + (T1 - T0) * p.rank) / 24) * 24; L.last = T1;
  if (key === 'snowmen') { const n = [3, 4, 5][s], turn = rnd() * 360; for (let k = 0; k < n; k++) { const a = turn + (k * 360) / n, m = { x: q(dsin(a) * R * 0.62), z: q(dcos(a) * R * 0.62), r: 0.62 }; m.piece = piece(L, m.x, m.z); L.men.push(m); } }
  // What there is to be found, and where. Only on pieces that stay for a while.
  L.gifts = []; let was = -1; for (let at = 6 * TPS, id = 0; id < 9; id++, at += Math.round((5.2 + rnd() * 1.6) * TPS)) { const free = P.map((p, i) => i).filter((i) => P[i].fall > at + 7 * TPS && !L.men.some((m) => m.piece === i)); const u = rnd(), v = rnd(); if (!free.length) break; let kind = Math.floor(v * 4); if (kind === was) kind = (kind + 1) % 4; was = kind; const p = P[free[Math.floor(u * free.length)]]; L.gifts.push({ id, kind: GIFTS[kind], x: p.x, z: p.z, at, till: Math.min(at + 11 * TPS, p.fall) }); }
  return L;
}
/** The piece of the top at a place (as it lies when nothing turns), or -1. */
export function piece(L, x, z) {
  for (let i = 0; i < L.pieces.length; i++) { const p = L.pieces[i]; if (p.flat) { if (x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1) return i; continue; } const dx = x - p.cx, dz = z - p.cz, d = dx * dx + dz * dz; if (d < p.r0 * p.r0 || d >= p.r1 * p.r1) continue; if (p.n === 1 || (p.uz * dx - p.ux * dz >= 0 && p.vz * dx - p.vx * dz < 0)) return i; } return -1;
}
/** How far the merry-go-round has turned, in degrees. It starts gently. */
export const turned = (L, t) => (!L.spin || t <= 0 ? 0 : t < 240 ? (L.spin * t * t) / (480 * TPS) : (L.spin * (t - 120)) / TPS);
/** Is there anything under this place at tick t? */
export function ground(L, x, z, t) { if (L.spin) { const a = turned(L, t), s = dsin(a), c = dcos(a), u = x * c - z * s; z = x * s + z * c; x = u; } const i = piece(L, x, z); return i >= 0 && L.pieces[i].fall > t; }
/** Something that lies on the top turns along with it. */
export function carried(L, o, t, to = {}) { if (!L.spin) { to.x = o.x; to.z = o.z; return to; } const a = turned(L, t), s = dsin(a), c = dcos(a); to.x = o.x * c + o.z * s; to.z = o.z * c - o.x * s; return to; }
/** Where everybody starts: in a circle, looking to the middle. */
export function places(L, n, turn = 0) { return Array.from({ length: n }, (_, k) => { if (L.key === 'twins') { const m = L.mids[k % 2], c = Math.ceil((n - (k % 2)) / 2), a = c < 2 ? 90 : ((k >> 1) * 360) / c + turn * 47, r = c < 2 ? 0 : 1.7; return { x: q(m[0] + dsin(a) * r), z: q(dcos(a) * r) }; } const a = (k * 360) / n + 180 + turn * 47, r = L.crest || L.R * 0.6; return { x: q(dsin(a) * r), z: q(dcos(a) * r), d: L.crest ? Math.floor(((a + 90 - Math.floor((a + 90) / 360) * 360) * DIRS) / 360 + 0.5) % DIRS : -1 }; }); }

// ---------- a round ----------
// x, z, vx, vz; w: the thumb; d: which way it last pointed; wind, hot, cool: the dash; stun: no grip after a bump; off: ticks without anything under it;
// heavy, grip, glove: presents; by, when: who bumped last; fell: at which tick; ko: how many it has pushed off; hits: bumps
const REAL = ['x', 'z', 'vx', 'vz'], WHOLE = ['w', 'd', 'wind', 'hot', 'cool', 'stun', 'off', 'heavy', 'grip', 'glove', 'by', 'when', 'fell', 'ko', 'hits'], ALL = [...REAL, ...WHOLE];
export function newSled(x, z, to = -1) { let d = 0, best = -2; const r = Math.sqrt(x * x + z * z) || 1; for (let k = 0; k < DIRS; k++) { const c = -(DX[k] * x + DZ[k] * z) / r; if (c > best) { best = c; d = k; } } if (to >= 0) d = to; return { x, z, vx: 0, vz: 0, w: 0, d, wind: 0, hot: 0, cool: 40, stun: 0, off: 0, heavy: 0, grip: 0, glove: 0, by: -1, when: 0, fell: 0, ko: 0, hits: 0 }; }
/** on: who plays; spots: where they start. men: per player { mass, assist }. */
export const newRound = (spots) => ({ t: 0, got: 0, tx: 0, tz: 0, s: spots.map((p) => p && newSled(p.x, p.z, p.d)) });
export function copy(a, b) { b.t = a.t; b.got = a.got; b.tx = a.tx; b.tz = a.tz; for (let i = 0; i < a.s.length; i++) { const p = a.s[i], o = b.s[i]; if (p) for (let k = 0; k < ALL.length; k++) o[ALL[k]] = p[ALL[k]]; } return b; }
export function pack(S) { const l = [S.t, S.got, Math.round(S.tx * 1024), Math.round(S.tz * 1024)]; for (const p of S.s) if (p) { for (const k of REAL) l.push(Math.round(p[k] * 1024)); for (const k of WHOLE) l.push(p[k]); } return l; }
export function unpack(l, S) { let n = 4; S.t = l[0]; S.got = l[1]; S.tx = l[2] / 1024; S.tz = l[3] / 1024; for (const p of S.s) if (p) { for (const k of REAL) p[k] = l[n++] / 1024; for (const k of WHOLE) p[k] = l[n++]; } return S; }
export const LONG = ALL.length;
export const wide = (p) => (p.heavy ? SIZE + 0.13 : SIZE), weigh = (p, m) => m * (p.heavy ? 2.3 : 1) * (p.hot ? K.hot : 1);
/** How hard a small child may be helped. */
export const massOf = (boost) => 1 + (boost || 0) / 110;
/** Where a big snowball is at tick t, or null. It comes from (x, z) and rolls along (dx, dz), whatever is in its way. */
export function rolled(b, t, to = {}) { const k = (t - b.at - WARN) / TPS; if (k < 0 || k > b.far / ROLL) return null; to.x = b.x + b.dx * ROLL * k; to.z = b.z + b.dz * ROLL * k; return to; }
/** Somebody out in place (x, z) rolls a snowball over the place (tx, tz): [tick, who, x, z, dx, dz, how far]. */
export function throwOver(L, i, at, x, z, tx, tz) { let dx = tx - x, dz = tz - z; const l = Math.sqrt(dx * dx + dz * dz) || 1; dx = q(dx / l); dz = q(dz / l); const back = Math.max(0, l - (L.R + 3.2)); return { at, i, x: q(x + dx * back), z: q(z + dz * back), dx, dz, far: q(2 * L.R + 5) }; }

const B = {}, C = {};
/** Which way it is safe. */
function inward(L, x, z, to) { let a = -x, b = -z; if (L.crest) { const r = Math.sqrt(x * x + z * z) || 1, f = r > L.crest ? -1 : 1; a = x * f; b = z * f; } else if (L.mids.length > 1) { const m = L.mids[x < 0 ? 0 : 1][0]; if (x * x < 1.4 && z * z < 6) a = 0; else a = m - x; } const l = Math.sqrt(a * a + b * b) || 1; to.x = a / l; to.z = b / l; return to; }
/**
 * One tick for everybody. thumbs(i, t): the thumb of sled i at this tick. men: [{ mass, assist }]. balls: the snowballs that have been announced. slip: how much grip there is, 0.02 is usual.
 * ev, if given, gets what happened: ['bump', t, a, b, how hard, x, z], ['launch', t, a], ['fell', t, a, by], ['gift', t, a, kind, x, z], ['man', t, a, k], ['ball', t, a, who], ['duck', t, a].
 */
export function step(L, S, thumbs, men, balls, slip, ev) {
  const t = ++S.t, s = S.s, n = s.length, alone = n > 1 && left(S) === 1; // the last one is braked as well: it would be silly to slide off now
  // The plate tips over to where the weight is.
  if (L.wobble) { let m = 0, x = 0, z = 0; for (let i = 0; i < n; i++) { const p = s[i]; if (!p || p.fell) continue; const w = men[i].mass * (p.heavy ? 2.3 : 1); m += w; x += p.x * w; z += p.z * w; } const k = m ? L.wobble / (m * L.R) : 0; S.tx = q(S.tx + (x * k - S.tx) * 0.022); S.tz = q(S.tz + (z * k - S.tz) * 0.022); }
  for (let i = 0; i < n; i++) {
    const p = s[i]; if (!p || p.fell) continue; let w = thumbs(i, t); const dash = w >= DASH; w &= 1023; p.w = w; if (w) p.d = way(w);
    if (p.cool) p.cool--; if (p.stun) p.stun--; if (p.heavy) p.heavy--; if (p.grip) p.grip--;
    if (dash && !p.cool && !p.wind) { p.wind = WIND; p.cool = COOL; if (ev) ev.push(['duck', t, i]); }
    if (p.wind && !--p.wind) { p.hot = HOT; p.stun = 0; p.vx = p.vx * 0.35 + DX[p.d] * K.kick; p.vz = p.vz * 0.35 + DZ[p.d] * K.kick; if (ev) ev.push(['launch', t, i]); } else if (p.hot && !--p.hot) { p.vx *= 0.8; p.vz *= 0.8; }
    // What is under it: the slope, and the ground that may turn.
    let gx = 0, gz = 0, ax = S.tx, az = S.tz; if (L.spin) { const v = ((L.spin * (t < 240 ? t / 240 : 1)) * 0.0174533); gx = p.z * v; gz = -p.x * v; }
    let mx = p.x, mz = p.z; if (L.mids.length > 1) mx -= p.x < 0 ? L.mids[0][0] : L.mids[1][0]; const slope = L.hump * 11; if (L.crest) { const r = Math.sqrt(mx * mx + mz * mz) || 1, k = ((r - L.crest) / r) * slope; ax += mx * k; az += mz * k; } else { ax += mx * slope; az += mz * slope; }
    let k = slip, vx = 0, vz = 0; if (w) { const f = push(w) * K.top; vx = DX[p.d] * f; vz = DZ[p.d] * f; } else k *= 0.55;
    if (p.hot) k *= 0.3; else if (p.stun) k *= 0.3; if (p.grip) k = k * 2.6 + 0.012;
    // Along the edge lies a rim of snow: whoever slides there slowly gets stuck in it.
    if (K.rim && !p.hot) { const f = p.vx * p.vx + p.vz * p.vz; if (f > 0.01 && f < K.rim * K.rim) { const e = 0.75 / Math.sqrt(f); if (!ground(L, p.x + p.vx * e, p.z + p.vz * e, t)) { p.vx *= 0.9; p.vz *= 0.9; } } }
    // Whoever wants help is braked before the edge.
    if ((men[i].assist || alone) && !p.hot) {
      const f = 0.42, l = w ? 0.8 : 0; if (!ground(L, p.x + p.vx * f, p.z + p.vz * f, t + 20) || (l && !ground(L, p.x + DX[p.d] * l, p.z + DZ[p.d] * l, t + 20) && p.vx * DX[p.d] + p.vz * DZ[p.d] > -1)) {
        // Along the edge is fine, over it is not: that part of the thumb goes, and a little push back to the middle takes its place.
        inward(L, p.x, p.z, C); const o = vx * C.x + vz * C.z, m = 2.2 - (o < 0 ? o : 0); k = p.stun ? 0.035 : 0.066; vx = vx * 0.6 + C.x * m; vz = vz * 0.6 + C.z * m; if (o < 0) { vx += C.x * o * 0.4; vz += C.z * o * 0.4; }
      }
    }
    if (!w && !p.stun && ax * ax + az * az < 1.6 && (p.vx - gx) * (p.vx - gx) + (p.vz - gz) * (p.vz - gz) < 0.5) { ax = az = 0; k = 0.14; } // feet on the ground
    p.vx += (vx + gx - p.vx) * k + ax / TPS; p.vz += (vz + gz - p.vz) * k + az / TPS; p.x += p.vx / TPS; p.z += p.vz / TPS;
  }
  // Everybody against everybody.
  for (let i = 0; i < n; i++) {
    const a = s[i]; if (!a || a.fell) continue;
    for (let j = i + 1; j < n; j++) {
      const b = s[j]; if (!b || b.fell) continue; let dx = b.x - a.x, dz = b.z - a.z; const r = wide(a) + wide(b), dd = dx * dx + dz * dz; if (dd >= r * r) continue;
      let d = Math.sqrt(dd); if (d < 0.001) { dx = DX[i * 7]; dz = DZ[i * 7]; d = 1; } dx /= d; dz /= d; const ma = weigh(a, men[i].mass), mb = weigh(b, men[j].mass), out = r - (dd < 0.000001 ? 0 : d), sum = ma + mb; a.x -= (dx * out * mb) / sum; a.z -= (dz * out * mb) / sum; b.x += (dx * out * ma) / sum; b.z += (dz * out * ma) / sum;
      const v = (a.vx - b.vx) * dx + (a.vz - b.vz) * dz; if (v <= 0) continue; const lift = v > 1.2 ? K.lift : 1.3, f = (lift * v * ma * mb) / sum; let ka = f / ma, kb = f / mb; if (v > 1) { if (a.glove) { kb += 6.5; a.glove = 0; } if (b.glove) { ka += 6.5; b.glove = 0; } }
      a.vx -= dx * ka; a.vz -= dz * ka; b.vx += dx * kb; b.vz += dz * kb; if (v < 1) continue; a.hits++; b.hits++; a.by = j; b.by = i; a.when = b.when = t;
      // Whoever is hit hard slides on for a moment, whatever the thumb says. The one who hits goes on less far.
      if (!a.grip) a.stun = Math.max(a.stun, Math.min(26, Math.round(ka * K.stun))); if (!b.grip) b.stun = Math.max(b.stun, Math.min(26, Math.round(kb * K.stun))); if (a.hot && v > 3) { a.hot = 0; a.stun = 0; } if (b.hot && v > 3) { b.hot = 0; b.stun = 0; } a.wind = b.wind = 0;
      if (ev) ev.push(['bump', t, i, j, v, (a.x + b.x) / 2, (a.z + b.z) / 2]);
    }
    for (let k = 0; k < L.men.length; k++) { const m = L.men[k]; if (L.pieces[m.piece].fall <= t) continue; const c = carried(L, m, t, C), dx = a.x - c.x, dz = a.z - c.z, r = wide(a) + m.r, dd = dx * dx + dz * dz; if (dd >= r * r) continue; const d = Math.sqrt(dd) || 1, nx = dx / d, nz = dz / d, v = a.vx * nx + a.vz * nz; a.x = c.x + nx * r; a.z = c.z + nz * r; if (v >= 0) continue; const out = clip(-v * 1.12 + 1.6, 3.2, 9.5); a.vx += nx * (out - v); a.vz += nz * (out - v); a.hot = a.wind = 0; a.stun = Math.max(a.stun, 9); if (ev) ev.push(['man', t, i, k, -v]); }
    for (const b of balls) { const c = rolled(b, t, C); if (!c) continue; const dx = a.x - c.x, dz = a.z - c.z, r = wide(a) + BALL, dd = dx * dx + dz * dz; if (dd >= r * r) continue; const d = Math.sqrt(dd) || 1, nx = dx / d, nz = dz / d, v = (a.vx - b.dx * ROLL) * nx + (a.vz - b.dz * ROLL) * nz; a.x = c.x + nx * r; a.z = c.z + nz * r; if (v >= 0) continue; const f = -v * (1.5 / Math.sqrt(men[i].mass * (a.heavy ? 1.7 : 1))); a.vx += nx * f; a.vz += nz * f; a.hot = a.wind = 0; a.stun = Math.max(a.stun, 12); a.by = b.i; a.when = t; if (ev) ev.push(['ball', t, i, b.i]); }
  }
  // Presents.
  for (const g of L.gifts) {
    if (t < g.at || t >= g.till || S.got & (1 << g.id)) continue; const c = carried(L, g, t, B); for (let i = 0; i < n; i++) {
      const p = s[i]; if (!p || p.fell) continue; const dx = p.x - c.x, dz = p.z - c.z; if (dx * dx + dz * dz > 1.21) continue; S.got |= 1 << g.id; if (ev) ev.push(['gift', t, i, g.kind, c.x, c.z]);
      if (g.kind === 'pudding') p.heavy = HEAVY; else if (g.kind === 'spikes') p.grip = SPIKES; else if (g.kind === 'glove') p.glove = 1;
      else for (let j = 0; j < n; j++) { const o = s[j]; if (!o || j === i || o.fell) continue; let ex = o.x - p.x, ez = o.z - p.z; const d = Math.sqrt(ex * ex + ez * ez) || 1; if (d > 6) continue; const f = ((9.5 - d) * 0.95) / Math.sqrt(weigh(o, men[j].mass)); o.vx += (ex / d) * f; o.vz += (ez / d) * f; if (!o.grip) o.stun = Math.max(o.stun, 10); o.by = i; o.when = t; }
      break;
    }
  }
  for (let i = 0; i < n; i++) {
    const p = s[i]; if (!p || p.fell) continue; const v = Math.sqrt(p.vx * p.vx + p.vz * p.vz); if (v > K.fast) { p.vx *= K.fast / v; p.vz *= K.fast / v; }
    if (ground(L, p.x, p.z, t)) p.off = 0; else if (++p.off > 3) { p.fell = t; const k = p.by >= 0 && t - p.when < CREDIT ? p.by : -1; p.by = k; if (k >= 0 && s[k]) s[k].ko++; if (ev) ev.push(['fell', t, i, k]); }
    p.x = q(p.x); p.z = q(p.z); p.vx = q(p.vx); p.vz = q(p.vz);
  }
  return S;
}
/** Who is still on top. */
export const left = (S) => { let n = 0; for (const p of S.s) if (p && !p.fell) n++; return n; };
/** Points for a round: one for everybody who fell before you, and one for everybody you pushed off. */
export const points = (on, S) => on.map((i) => { const at = (p) => p.fell || 1e9; return on.filter((j) => at(S.s[j]) < at(S.s[i]) - 2).length + S.s[i].ko; });
