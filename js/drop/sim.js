// The rules of the chimney drop: what the street looks like, how a sleigh flies over it, where a present lands, and what that is worth.
// Everything here comes out the same on every device: only + - * / and the sine of js/sim.js. No drawing.
import { dsin, dcos } from '../sim.js';

export const TPS = 60, G = 15; // ticks a second; how hard a present falls
export const LONG = 54 * TPS, AFTER = 100; // how long a flight takes; how long the last present may be on its way after that
export const SPEED = [7.8, 9, 10.2, 11, 11.6]; // metres a second, faster with every flight
export const SACK = 5, REFILL = 118; // presents in the sack, and how many ticks before a new one is wrapped
export const TOP = 15.6, BACK = -2.6, FRONT = 4.4; // how high you can fly, and how far behind or ahead of the others
export const TAIL = -1.15, LOW = 0.45; // where the presents leave the sleigh, seen from its middle
export const FROZEN = 2.5 * TPS; // how long a snow cloud keeps the sacks of the others shut
const DIZZY = 74, SAFE = 80, STEEP = 21 / TPS, SKIN = 0.86; // after a bump: out of control, and then untouchable; how quickly a sleigh goes up and down; how far its belly hangs down

/** Random, but the same on every device and every time. */
export function dice(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- houses ----------
/** What can stand along the street. w: half as wide as it is. roof: its outline from left to right, snow and all, as [x, y]. pots: chimneys, [x, height of the top, half the opening]. vane: a weathercock at [x, foot, top].
    The models in art/drop.py have the same measures. */
export const HOUSES = {
  cottage: { w: 3.5, roof: [[-3.5, 2.6], [-2.9, 5], [2.9, 5], [3.5, 2.6]], pots: [[1.5, 6.4, 1.05]] },
  igloo: { w: 2.9, roof: [[-2.9, 0.6], [-2.5, 1.9], [-1.6, 2.9], [0, 3.4], [1.6, 2.9], [2.5, 1.9], [2.9, 0.6]], pots: [[0, 4.6, 1]] },
  town: { w: 2.35, roof: [[-2.35, 6.4], [-0.5, 9.3], [0.5, 9.3], [2.35, 6.4]], pots: [[1.35, 10.4, 0.78]] },
  long: { w: 5.4, roof: [[-5.4, 3.2], [-4.8, 5.7], [4.8, 5.7], [5.4, 3.2]], pots: [[-3, 7, 1.05], [3, 7.3, 0.78]], vane: [0, 5.6, 7.7] },
  villa: { w: 3.9, roof: [[-3.9, 5], [-2.9, 7.7], [2.9, 7.7], [3.9, 5]], pots: [[-0.9, 9.2, 0.85]], gold: true },
  grump: { w: 2.9, roof: [[-2.9, 4.2], [-0.4, 7.8], [0.5, 7.6], [2.9, 4.2]], pots: [[1.2, 8.7, 1]], coal: true },
  church: { w: 4.7, roof: [[-4.7, 3.6], [-4.2, 6.4], [1.3, 6.4], [1.4, 9.4], [3, 13.2], [4.6, 9.4], [4.7, 4]], pots: [[-2.4, 7.7, 0.78]] },
  mill: { w: 2.6, roof: [[-2.6, 0.8], [-1.9, 1.2], [-1.4, 7.2], [0, 9], [1.4, 7.2], [1.9, 1.2], [2.6, 0.8]], pots: [], hub: 7.4, sails: 4.5 },
  works: { w: 5.6, roof: [[-5.6, 4.4], [-5.4, 5.4], [5.4, 5.4], [5.6, 4.4]], pots: [], stacks: [[-2.6, 8.4], [2.7, 9.8]] },
  tree: { w: 3.1, roof: [[-3.1, 0.7], [-0.3, 11], [0.3, 11], [3.1, 0.7]], pots: [] },
};
const STACK = 0.95; // half as wide as a stack of the toy factory
export const BRICK = 0.32; // how thick the wall of a chimney is
const PLAIN = ['cottage', 'cottage', 'igloo', 'town', 'town', 'long'];
/** What comes next in the street: a list that never has the same thing twice in a row, with more and more trouble in it. */
function row(rnd, r, wild) {
  const out = [], rare = ['villa', 'grump', 'church', 'mill', 'works', 'tree'], every = [4, 3, 3, 3, 2][Math.min(4, r)] - (wild > 1 ? 1 : 0); let bag = [], last = '', since = 0;
  const draw = (list) => { let k = list[Math.floor(rnd() * list.length)]; for (let t = 0; t < 9 && k === last; t++) k = list[Math.floor(rnd() * list.length)]; return k; };
  while (out.length < 90) { since++; let k; if (out.length > 2 && since >= Math.max(2, every + (rnd() < 0.4 ? 1 : 0))) { if (!bag.length) bag = rare.slice().sort((a, b) => (a < b ? -1 : 1)).map((q) => [rnd(), q]).sort((a, b) => a[0] - b[0]).map((q) => q[1]); k = bag.shift(); if (k === last) { bag.push(k); k = bag.shift(); } since = 0; } else k = draw(PLAIN); out.push(k); last = k; }
  return out;
}

const made = new Map();
/** The street of flight number r. wild: how much gets in the way, 0 to 2.
    { V, end, houses: [{ i, k, x, w, tint, pots }], pots: [{ i, x, y, w, h, k }], folk, wash, air, treats }. */
export function street(seed, r, wild = 1) {
  const id = `${seed}.${r}.${wild}`; if (made.has(id)) return made.get(id); if (made.size > 12) made.delete(made.keys().next().value);
  const rnd = dice(seed * 31 + r * 7919 + 5), V = SPEED[Math.min(SPEED.length - 1, r)], S = { id, seed, r, wild, V, end: V * (LONG / TPS), houses: [], pots: [], folk: [], wash: [], air: [], treats: [], cells: [] };
  const line = [...row(rnd, r, wild)], low = line.findIndex((k) => /cottage|igloo|long/.test(k)); if (low > 0) [line[0], line[low]] = [line[low], line[0]]; // it begins with a low house: nobody bumps before they know where they are
  let x = 13; for (const k of line) {
    const H = HOUSES[k], c = x + H.w; if (c + H.w > S.end + 4) break; const flip = k !== 'church' && k !== 'mill' && rnd() < 0.5, h = { i: S.houses.length, k, x: c, w: H.w, flip, tint: Math.floor(rnd() * 8), pots: [], phase: Math.floor(rnd() * 90) }, s = flip ? -1 : 1;
    h.roof = (flip ? H.roof.slice().reverse() : H.roof).map(([a, b]) => [c + a * s, b]); if (H.vane) h.vane = [c + H.vane[0] * s, H.vane[1], H.vane[2]]; if (H.stacks) h.stacks = H.stacks.map(([a, b]) => [c + a * s, b]); if (H.hub) h.turn = rnd() < 0.5 ? 1 : -1;
    for (const [a, b, w] of flip ? H.pots.slice().reverse() : H.pots) { const p = { i: S.pots.length, x: c + a * s, y: b, w, h: h.i, k: H.gold ? 'gold' : H.coal ? 'coal' : w > 0.9 ? 'wide' : 'slim' }; h.pots.push(p.i); S.pots.push(p); }
    S.houses.push(h); // Mostly close together, with a garden now and then: people live there, and somebody has hung out the washing.
    const wide = rnd() < 0.36, gap = wide ? 4.2 + rnd() * 2.6 : 1.5 + rnd() * 1.6, a = c + H.w; if (wide) { const n = 1 + Math.floor(rnd() * 2.4); for (let q = 0; q < n; q++) S.folk.push({ i: S.folk.length, x: a + (gap * (q + 1)) / (n + 0.35), k: Math.floor(rnd() * 5) }); if (gap > 5 && wild > 0 && rnd() < 0.6) S.wash.push({ x0: a + 0.3, x1: a + gap - 0.3, y: 4.3 + rnd() * 0.8 }); } x = a + gap;
  }
  // Which house is where, looked up by the metre.
  for (const h of S.houses) for (let m = Math.floor(h.x - h.w); m <= Math.floor(h.x + h.w); m++) (S.cells[m] = S.cells[m] || []).push(h);
  for (const h of S.houses) { const l = [...h.roof.map((q) => q[1]), ...h.pots.map((i) => S.pots[i].y)]; if (h.vane) l.push(h.vane[2]); if (h.stacks) l.push(...h.stacks.map((q) => q[1])); if (h.turn) l.push(HOUSES.mill.hub + HOUSES.mill.sails); h.top = Math.max(...l); }
  const top = (a, b) => S.houses.reduce((m, h) => (h.x + h.w > a && h.x - h.w < b ? Math.max(m, h.top) : m), 3);
  // A balloon with fresh presents every now and then, and one with a snow cloud in it for whoever is the first to get there.
  const treat = (k, c) => { for (let t = 0; t < 40; t++) { const roof = top(c - 3, c + 3), y = roof + 2.4 + rnd() * 2.2; if (roof < 9.6 && y < 13.4) { S.treats.push({ i: S.treats.length, k, x: c, y }); return; } c += 2; } };
  for (const [k, share] of [['star', 0.34], ['sack', 0.2], ['sack', 0.52], ['star', 0.68], ['sack', 0.8]]) if (k !== 'star' || share < 0.5 || r > 0) treat(k, S.end * share + (rnd() - 0.5) * 20);
  // In the air. Whatever hangs there leaves room to fly under it, or over it.
  const KIND = [['cloud', 'geese'], ['cloud', 'geese', 'crow', 'plane'], ['cloud', 'geese', 'crow', 'plane', 'crow']][Math.min(2, r)]; let was = '';
  for (let at = 46 + rnd() * 8; at < S.end - 22; at += [27, 22, 18][Math.min(2, r)] * [1.5, 1, 0.8][wild] * (0.8 + rnd() * 0.5)) {
    let k = KIND[Math.floor(rnd() * KIND.length)]; if (k === was) k = KIND[Math.floor(rnd() * KIND.length)]; was = k; const span = k === 'plane' ? 20 : 6, half = { cloud: 1.1, geese: 1.9, crow: 1.95, plane: 0.6 }[k]; let c = k === 'plane' ? at + 16 : at; for (let t = 0; t < 14 && top(c - span, c + 6) > 10.6; t++) c += 2; const roof = top(c - span, c + 6); if (roof > 10.6 || c > S.end - 16 || S.treats.some((t) => t.x > c - span && t.x < c + 9)) continue; // a plane takes a while to overtake
    // Low, and then you go over it; or high, and there is room underneath.
    const over = roof + half + 0.5 + rnd() * 0.8, below = Math.max(roof + half + 3, 11 + rnd() * 3), y = over + half < TOP - 1.9 && (rnd() < 0.5 || below > 14.8) ? over : below; if (y > 14.8) continue; at = c;
    S.air.push(k === 'cloud' ? { k, x: c, y, v: 0 } : k === 'geese' ? { k, x: c, y, v: -2.4, n: 3 + (r > 0 ? 2 : 0), a: Math.floor(rnd() * 360) } : k === 'crow' ? { k, x: c, y, v: -2.2, a: Math.floor(rnd() * 360) } : { k, x: c, y, v: V - 5.5, say: Math.floor(rnd() * 6) });
  }
  // What an elf looks out for: how high everything that stands there reaches, for every half metre.
  S.over = new Float32Array(Math.ceil((S.end + 80) * 2)); for (const h of S.houses) { const put = (a, b, y) => { for (let m = Math.max(0, Math.floor(a * 2)); m <= Math.floor(b * 2); m++) if (S.over[m] < y) S.over[m] = y; }; for (let q = 1; q < h.roof.length; q++) put(h.roof[q - 1][0], h.roof[q][0], 0); for (let m = Math.floor((h.x - h.w) * 2); m <= (h.x + h.w) * 2; m++) put(m / 2, m / 2, Math.max(roofAt(S, m / 2).y, roofAt(S, m / 2 + 0.5).y)); for (const i of h.pots) put(S.pots[i].x - 1.4, S.pots[i].x + 1.4, S.pots[i].y); if (h.vane) put(h.vane[0] - 0.4, h.vane[0] + 0.4, h.vane[2]); if (h.stacks) for (const [a, b] of h.stacks) put(a - 1, a + 1, b); if (h.turn) put(h.x - 4, h.x + 4, h.top); }
  for (const w of S.wash) for (let m = Math.floor(w.x0 * 2); m <= w.x1 * 2; m++) S.over[m] = Math.max(S.over[m], w.y);
  { const l = S.over; S.over = l.map((v, m) => { for (let k = Math.max(0, m - 4); k <= m + 3 && k < l.length; k++) if (l[k] > v) v = l[k]; return v; }); } // a sleigh is longer than half a metre
  S.air.forEach((a, i) => { a.i = i; a.at = (a.x / V) * TPS; }); // everything that moves is at its own place when the sleighs come by
  made.set(id, S); return S;
}

/** Where the middle of the pack is at this tick. Before the start they fly over the fields. */
export const along = (S, tick) => (S.V * tick) / TPS;
const near = (S, x) => S.cells[Math.floor(x)] || [];
/** How high the roofs are here, and whose. Nothing but snow: { y: 0, h: -1 }. */
export function roofAt(S, x) {
  let y = 0, h = -1; for (const b of near(S, x)) { const l = b.roof; if (x < l[0][0] || x > l[l.length - 1][0]) continue; for (let i = 1; i < l.length; i++) if (x <= l[i][0]) { const [a, c] = l[i - 1], [d, e] = l[i], v = d > a ? c + ((e - c) * (x - a)) / (d - a) : e; if (v > y) { y = v; h = b.i; } break; } } return { y, h };
}
/** Where a thing in the air is. */
export function airAt(a, tick) { const t = tick - a.at, x = a.x + (a.v * t) / TPS; return { x, y: a.k === 'crow' ? a.y + 1.5 * dsin(a.a + t * 2.6) : a.k === 'geese' ? a.y + 0.5 * dsin(a.a + t * 1.7) : a.y }; }
/** The geese fly in a V, the first one in front. */
export const goose = (n) => [Math.ceil(n / 2) * 1.35, (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.72];
/** How far the sails of a mill have turned, in degrees. */
export const sails = (h, tick) => h.phase + h.turn * tick * 0.72;

const inBox = (x, y, r, x0, y0, x1, y1) => { const a = x < x0 ? x0 - x : x > x1 ? x - x1 : 0, b = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; return a * a + b * b < r * r; };
/** What a round thing at (x, y) runs into, or nothing. Roofs are looked after elsewhere: you can slide over those. */
export function hits(S, x, y, r, tick) {
  for (const h of [...near(S, x), ...near(S, x + 5), ...near(S, x - 5)]) {
    for (const i of h.pots) { const p = S.pots[i], w = p.w + BRICK - 0.1; if (inBox(x, y, r, p.x - w, p.y - 2.2, p.x + w, p.y - 0.1)) return { k: 'pot', x: p.x, y: p.y }; }
    if (h.vane && inBox(x, y, r, h.vane[0] - 0.35, h.vane[1], h.vane[0] + 0.35, h.vane[2] - 0.15)) return { k: 'vane', x: h.vane[0], y: h.vane[2], h: h.i };
    if (h.stacks) for (const [a, b] of h.stacks) if (inBox(x, y, r, a - STACK, 4, a + STACK, b - 0.15)) return { k: 'pot', x: a, y: b };
    if (h.turn) { const H = HOUSES.mill, dx = x - h.x, dy = y - H.hub; if (dx * dx + dy * dy < (H.sails + r) * (H.sails + r)) for (let k = 0; k < 4; k++) { const a = sails(h, tick) + k * 90, c = dcos(a), s = dsin(a), u = dx * c + dy * s, v = -dx * s + dy * c; if (u > 0.6 && u < H.sails + r * 0.5 && v < r + 0.3 && v > -r - 0.3) return { k: 'sail', x, y, h: h.i }; } }
  }
  for (const w of S.wash) if (inBox(x, y, r, w.x0, w.y - 0.9, w.x1, w.y)) return { k: 'wash', x, y: w.y };
  for (const a of S.air) {
    if (a.x - x > 60 || x - a.x > 60) continue; const q = airAt(a, tick), dx = x - q.x, dy = y - q.y; if (dx * dx + dy * dy > 200) continue;
    if (a.k === 'cloud') { const u = dx / (2.5 + r), v = dy / (1.05 + r); if (u * u + v * v < 1) return { k: 'cloud', x: q.x, y: q.y, a: a.i }; }
    else if (a.k === 'crow') { if (dx * dx + dy * dy < (r + 0.55) * (r + 0.55)) return { k: 'crow', x: q.x, y: q.y, a: a.i }; }
    else if (a.k === 'geese') { for (let n = 0; n < a.n; n++) { const [u, v] = goose(n), e = dx - u, f = dy - v; if (e * e + f * f < (r + 0.38) * (r + 0.38)) return { k: 'goose', x: q.x + u, y: q.y + v, a: a.i }; } }
    else if (inBox(x, y, r, q.x - 1.5, q.y - 0.45, q.x + 1.6, q.y + 0.5) || inBox(x, y, r, q.x - 10.4, q.y - 0.4, q.x - 2.6, q.y + 0.55)) return { k: 'plane', x, y: q.y, a: a.i };
  }
  return null;
}
/** Smoke of the toy factory pushes you up: how hard, here. */
export function lift(S, x, y) { for (const h of near(S, x)) if (h.stacks) for (const [a, b] of h.stacks) { const d = x > a ? x - a : a - x; if (d < 1.5 && y > b - 0.5) return y < b + 5 ? 0.085 : 0.03; } return 0; }

// ---------- flying ----------
/** x: how far ahead of the pack. y: height. tx, ty: where the hand wants it. dizzy, safe: until which tick. */
export const newSleigh = (n = 0, of = 1) => { const y = 9 + (of > 1 ? (n / (of - 1) - 0.5) * 5 : 0), x = (n % 2) * 1.2 - 0.6; return { x, y, tx: x, ty: y, vy: 0, up: 9, dizzy: -1e9, safe: -1e9, bumps: 0, stole: -1 }; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** The highest roof under a sleigh whose middle is here. */
const under = (S, x) => { let y = 0; for (let d = -1.5; d < 1.7; d += 0.62) { const v = roofAt(S, x + d).y; if (v > y) y = v; } return y; };
/**
 * One tick of one sleigh, whose hand has already moved tx and ty. help: roofs lift you over them, instead of throwing you.
 * Returns what happened: null, 'skid' (over the snow of a roof), or { k, x, y } for whatever it ran into. A crow only steals.
 */
export function fly(p, S, tick, help = false) {
  const x0 = along(S, tick); p.tx = clamp(p.tx, BACK, FRONT); p.ty = clamp(p.ty, 1.2, TOP);
  if (p.dizzy > tick) { const was = p.y; p.ty += (p.up - p.ty) * 0.09; p.y += (p.ty - p.y) * 0.12; p.vy = p.y - was; const u = under(S, x0 + p.x) + SKIN; if (p.y < u) p.y = p.ty = u; return null; }
  p.x += clamp((p.tx - p.x) * 0.26, -0.17, 0.17); const up = lift(S, x0 + p.x, p.y); if (up) p.ty = clamp(p.ty + up, 1.2, TOP);
  const was = p.y; p.y += clamp((p.ty - p.y) * 0.3, -STEEP, STEEP); let out = null; const x = x0 + p.x;
  if (help) { let u = 0; for (let d = 0; d <= 3.2; d += 0.8) { const v = under(S, x + d) + SKIN - d * 1.4; if (v > u) u = v; } if (p.y < u) { p.y = p.y + clamp(u - p.y, 0, STEEP * 1.3); if (p.ty < p.y) p.ty = p.y; } }
  const u = under(S, x) + SKIN; if (p.y < u) { if (u - p.y > 0.62 && p.safe <= tick) out = { k: 'wall', x: x + 1.6, y: p.y }; p.y = u; if (p.ty < u) p.ty = u; if (!out && u > SKIN + 0.5) out = 'skid'; }
  p.vy = p.y - was; if (typeof out !== 'object' || !out) { const h = hits(S, x + 1.3, p.y, 0.55, tick) || hits(S, x - 0.9, p.y, 0.62, tick); if (h && h.k === 'crow') { if (p.stole !== h.a) { p.stole = h.a; return h; } } else if (h && p.safe <= tick) out = h; }
  if (out && out !== 'skid') { p.dizzy = tick + DIZZY; p.safe = p.dizzy + SAFE; p.bumps++; p.up = clear(S, x, p.y, tick + 60); }
  return out;
}
/** A height at which there is nothing in the way for a while. */
export function clear(S, x, y, tick) { let best = y, cost = 1e9; for (let h = 2; h <= TOP; h += 0.7) { let c = h > y ? h - y : (y - h) * 1.3; for (let d = 0; d < 9; d += 1.5) { if (under(S, x + d) + 1.6 > h) c += 40; if (hits(S, x + d, h, 1.1, tick + (d / S.V) * TPS)) c += 20; } if (c < cost) { cost = c; best = h; } } return best; }

// ---------- a present ----------
/** Where it is, so many ticks after it was let go. */
export const fallen = (S, d, s) => ({ x: d.x + (S.V * s) / TPS, y: d.y - (G * s * s) / (2 * TPS * TPS) });
/** How long it takes to fall this deep, in ticks. */
export const falling = (deep) => Math.sqrt((2 * (deep > 0 ? deep : 0)) / G) * TPS;
/**
 * Where a present ends that was let go at this tick and place. wide: how much wider a chimney is for this person.
 * { k, t, x, y, deep }: 'in' (chimney p), 'roof' (of house h), 'snow', 'head' (of f), 'crow' (a); t: at which tick, to a fraction.
 */
export function land(S, at, x, y, wide = 0) {
  let px = x, py = y; for (let s = 1; s < 200; s++) {
    const { x: qx, y: qy } = fallen(S, { x, y }, s), list = near(S, qx);
    for (const a of S.air) if (a.k === 'crow' && a.x - qx < 30 && qx - a.x < 30) { const c = airAt(a, at + s), dx = c.x - qx, dy = c.y - qy; if (dx * dx + dy * dy < 0.9) return { k: 'crow', a: a.i, t: at + s, x: qx, y: qy, deep: y - qy }; }
    const m = Math.floor(qx); let hit = null; for (let c = m - 1; c <= m + 1; c++) for (const h of S.cells[c] || []) { if (c !== m && list.includes(h)) continue; for (const i of h.pots) { const p = S.pots[i]; if (py > p.y && qy <= p.y) { const f = (py - p.y) / (py - qy), ax = px + (qx - px) * f, d = ax > p.x ? ax - p.x : p.x - ax; if (d <= p.w + wide) return { k: 'in', p: i, h: h.i, t: at + s - 1 + f, x: p.x, y: p.y, deep: y - p.y }; if (d <= p.w + BRICK + 0.3) hit = { k: 'roof', rim: true, h: h.i, t: at + s - 1 + f, x: ax, y: p.y, deep: y - p.y }; } else if (qy < p.y && qx > p.x - p.w - BRICK && qx < p.x + p.w + BRICK) hit = { k: 'roof', rim: true, h: h.i, t: at + s, x: qx, y: qy, deep: y - qy }; } }
    if (hit) return hit; const g = roofAt(S, qx); if (qy <= g.y) { if (g.h >= 0) return { k: 'roof', h: g.h, t: at + s, x: qx, y: g.y, deep: y - g.y }; for (const f of S.folk) if (f.x - qx < 0.75 && qx - f.x < 0.75) return { k: 'head', f: f.i, t: at + s, x: f.x, y: 1.3, deep: y }; return { k: 'snow', t: at + s, x: qx, y: 0, deep: y }; }
    px = qx; py = qy;
  }
  return { k: 'snow', t: at + 200, x: px, y: 0, deep: y };
}
/** How much wider a chimney is for somebody with a 💪. */
export const wider = (boost) => (boost || 0) * 0.0085;

// ---------- points ----------
export const PAY = { wide: 10, slim: 15, gold: 30, coal: -10, first: 5, high: [[8, 10], [4.5, 5]], miss: 2, head: 5, crow: 20, star: 10 };
export const times = (n) => (n < 3 ? 1 : n < 6 ? 2 : 3); // the third in a row counts double, the sixth and later ones three times
export const DROP = 0, BUMP = 1, STAR = 2;
const known = new WeakMap();
/** Where the present of this line in the log lands. Worked out once. */
export function landing(S, e, wide) { let k = known.get(e); if (!k || k.id !== S.id || k.wide !== wide) known.set(e, (k = { id: S.id, wide, l: land(S, e[1], e[2], e[3], wide) })); return k.l; }
/**
 * The points of a flight, from nothing but what everybody did: whoever counts, and whenever, gets the same.
 * logs: for each person a list of [DROP, tick, x, y], [BUMP, tick] and [STAR, tick]. until: what lands later does not count yet.
 * Gives for each: { sum, hits, best (longest series), firsts, row (the series now), misses, bumps, marks: [{ e, l, pts, x, n, first, full }] }.
 */
export function tally(S, logs, wides, until = 1e9) {
  const first = new Map(); logs.forEach((log, i) => { for (const e of log || []) if (e[0] === DROP) { const l = landing(S, e, wides[i] || 0); if (l.k === 'in' && l.t <= until) { const f = first.get(l.p); if (f === undefined || l.t < f) first.set(l.p, l.t); } } });
  return logs.map((log, i) => {
    const out = { sum: 0, hits: 0, best: 0, firsts: 0, row: 0, misses: 0, bumps: 0, stars: 0, high: 0, marks: [] }, had = new Set(), line = (log || []).map((e) => ({ e, l: e[0] === DROP ? landing(S, e, wides[i] || 0) : null })).map((m) => ({ ...m, t: m.l ? m.l.t : m.e[1] })).filter((m) => m.t <= until).sort((a, b) => a.t - b.t || a.e[1] - b.e[1]);
    for (const m of line) {
      const { e, l } = m, k = { e, l, pts: 0, x: 1, n: 0, first: false, full: false }; if (e[0] === BUMP) { out.row = 0; out.bumps++; continue; } if (e[0] === STAR) { out.sum += PAY.star; out.stars++; continue; }
      if (l.k === 'in') {
        const p = S.pots[l.p]; if (p.k === 'coal') { k.pts = PAY.coal; out.row = 0; out.misses++; } else if (had.has(l.p)) k.full = true; else {
          had.add(l.p); out.row++; out.hits++; out.best = Math.max(out.best, out.row); k.n = out.row; k.x = times(out.row); k.first = l.t < first.get(l.p) + 1; const high = PAY.high.find(([d]) => l.deep >= d); if (high) { k.high = high[1]; out.high++; } if (k.first) out.firsts++; k.pts = (PAY[p.k] + (high ? high[1] : 0) + (k.first ? PAY.first : 0)) * k.x;
        }
      } else if (l.k === 'crow') k.pts = PAY.crow; else { k.pts = l.k === 'head' ? PAY.head : l.h >= 0 && S.houses[l.h].k === 'grump' ? 0 : PAY.miss; out.row = 0; out.misses++; }
      out.sum += k.pts; out.marks.push(k);
    }
    out.sum = Math.max(0, out.sum); return out;
  });
}

// ---------- the sack ----------
/** Presents at hand. n of them at tick t; every so often there is one more. */
export const newSack = () => ({ n: SACK, t: 0 });
export const inSack = (s, tick) => Math.min(SACK, s.n + (tick > s.t ? Math.floor((tick - s.t) / REFILL) : 0));
export function take(s, tick, k = 1) { const n = inSack(s, tick); if (n < 1) return false; if (n === SACK) s.t = tick; else s.t += (n - s.n) * REFILL; s.n = Math.max(0, n - k); return true; }
export function fill(s, tick) { s.n = SACK; s.t = tick; }
/** How far the next present is wrapped, 0 to 1. */
export const wrapped = (s, tick) => (inSack(s, tick) >= SACK ? 1 : Math.max(0, ((tick - s.t) % REFILL) / REFILL));

// ---------- short, for the way over the network ----------
const c2 = (v) => Math.round(v * 100) / 100;
/** [tick, x, y, dizzy, presents] */
export const pack = (p, tick, sack = SACK) => [tick, c2(p.x), c2(p.y), p.dizzy > tick ? p.dizzy - tick : 0, sack];
export const sane = (l) => Array.isArray(l) && l.length === 5 && l.every((v) => typeof v === 'number' && Number.isFinite(v)) && Math.abs(l[1]) < 12 && l[2] > -5 && l[2] < 30;
export function unpack(p, l) { p.x = p.tx = l[1]; p.y = p.ty = l[2]; p.dizzy = l[3] ? l[0] + l[3] : -1e9; if (l[3]) { p.up = Math.max(8, l[2]); p.safe = p.dizzy + SAFE; } return p; }
/** A line of the log that makes sense: somebody could have done this at that tick. */
export function fair(S, e) { if (!Array.isArray(e) || !e.every((v) => typeof v === 'number' && Number.isFinite(v)) || e[1] < 0 || e[1] > LONG + 5) return false; if (e[0] === BUMP) return e.length === 2; if (e[0] !== DROP || e.length !== 4) return false; const x = e[2] - along(S, e[1]) - TAIL; return x > BACK - 1 && x < FRONT + 1 && e[3] > 0 && e[3] < TOP + 1; }
