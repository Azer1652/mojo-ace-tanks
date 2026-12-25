// The rules of thin ice: which tiles there are, how people run, slide and hop on them, and when they fall.
// Every phone moves its own people; the referee decides about the ice. No drawing here.

export const TPS = 60, A = 0.95, DROP = 3.3, LOW = 1.5; // ticks a second; centre to corner of a tile; from one layer to the next; the lowest layer above the water
export const WHOLE = 1e9; // a tile that nobody has touched falls at this tick: never
const SQ3 = Math.sqrt(3), RUN = 4.9, UP = 6.4, G = 19.5, FOOT = 0.27;
export const X = (q, r) => SQ3 * A * (q + r / 2), Z = (r) => 1.5 * A * r;
const far = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
export const SIDES = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];

// ---------- the lakes ----------
const disc = (n, q0 = 0, r0 = 0) => (q, r) => far(q - q0, r - r0) <= n;
/** Each says for every layer, the highest first, which tiles there are. b: how big, 5 to 7. */
export const LAKES = {
  pond: { name: 'The Duck Pond', layers: (b) => [disc(b), disc(b - 1), disc(b - 1)] },
  ring: { name: 'The Doughnut', layers: (b) => [(q, r) => far(q, r) <= b + 1 && far(q, r) > 1 + (b > 6), disc(b - 1), disc(b - 2)] },
  cake: { name: 'The Wedding Cake', layers: (b) => [disc(b - 2), disc(b - 1), disc(b)] },
  flake: { name: 'The Snowflake', layers: (b) => [(q, r) => { const d = far(q, r), m = Math.min(Math.abs(q), Math.abs(r), Math.abs(q + r)); return d <= 2 || (d <= b + 1 && m === 0) || (m === 1 && (d === b - 1 || d === b)); }, disc(b - 1), disc(b - 1)] },
  isles: { name: 'Three Islands', layers: (b) => [(q, r) => { const e = b > 6 ? 5 : 4, c = [[e, 0], [-e, e], [0, -e]], n = b > 5 ? 3 : 2; return c.some(([x, y]) => far(q - x, r - y) <= n) || c.some(([x, y], i) => { const [f, g] = c[(i + 1) % 3], l = far(f - x, g - y); for (let k = 0; k <= l; k++) if (far(q - x - ((f - x) * k) / l, r - y - ((g - y) * k) / l) < 0.8) return true; return false; }); }, disc(b - 1), disc(b - 1)] },
  tree: { name: 'The Christmas Tree', layers: (b) => [(q, r) => { const x = q + r / 2, h = r + b; if (h < 0 || h > 2 * b) return false; if (h < 2) return Math.abs(x) <= 1; const step = (h - 2) % 3, tall = 2 * b - h; return Math.abs(x) <= tall * 0.5 + (step === 0 ? 1.6 : step === 1 ? 1 : 0.4); }, disc(b - 1), disc(b - 1)] },
};
const made = new Map();
/** The lake `key` for so many people: { n, tiles: [{ f, q, r, x, z }], find(f, q, r), near: [[index, …]], high(f), reach }. */
export function lake(key, people) {
  const b = people < 3 ? 5 : people < 6 ? 6 : 7, id = key + b; if (made.has(id)) return made.get(id);
  const layers = LAKES[key].layers(b), tiles = [], at = new Map(), code = (f, q, r) => f * 10000 + (q + 40) * 100 + r + 40;
  layers.forEach((has, f) => { for (let r = -b * 2; r <= b * 2; r++) for (let q = -b * 2; q <= b * 2; q++) if (has(q, r)) { at.set(code(f, q, r), tiles.length); tiles.push({ f, q, r, x: X(q, r), z: Z(r) }); } });
  // In the middle of the picture, whatever its shape.
  const cz = (Math.max(...tiles.map((t) => t.z)) + Math.min(...tiles.map((t) => t.z))) / 2, cx = (Math.max(...tiles.map((t) => t.x)) + Math.min(...tiles.map((t) => t.x))) / 2, find = (f, q, r) => at.get(code(f, q, r)) ?? -1;
  const L = { id, key, name: LAKES[key].name, n: layers.length, tiles, find, cx, cz, near: tiles.map((t) => SIDES.map(([a, c]) => find(t.f, t.q + a, t.r + c)).filter((i) => i >= 0)), high: (f) => LOW + DROP * (layers.length - 1 - f), reach: Math.max(...tiles.map((t) => Math.hypot(t.x - cx, t.z - cz))) + A };
  made.set(id, L); return L;
}
/** The tile under a place, or -1. */
export function under(L, f, x, z) {
  const r0 = z / (1.5 * A), q0 = x / (SQ3 * A) - r0 / 2, s0 = -q0 - r0; let q = Math.round(q0), r = Math.round(r0); const s = Math.round(s0), dq = Math.abs(q - q0), dr = Math.abs(r - r0), ds = Math.abs(s - s0);
  if (dq > dr && dq > ds) q = -r - s; else if (dr > ds) r = -q - s; return L.find(f, q, r);
}
const EDGE = [[0, 0], [FOOT, 0], [-FOOT, 0], [0, FOOT], [0, -FOOT], [FOOT * 0.7, FOOT * 0.7], [-FOOT * 0.7, FOOT * 0.7], [FOOT * 0.7, -FOOT * 0.7], [-FOOT * 0.7, -FOOT * 0.7]];
/** The tile that holds somebody up: the one in the middle of their feet if it is there, and otherwise whichever they still have a toe on. */
export function footing(L, gone, f, x, z, tick) { for (const [a, b] of EDGE) { const i = under(L, f, x + a, z + b); if (i >= 0 && gone[i] > tick) return i; } return -1; }

/** Where everybody starts: spread over the top layer, not on the very edge. */
export function places(L, n, turn = 0) {
  const top = L.tiles.map((t, i) => i).filter((i) => L.tiles[i].f === 0), out = [], best = (score) => top.filter((i) => !out.includes(i)).reduce((a, i) => (a < 0 || score(i) > score(a) ? i : a), -1);
  for (let k = 0; k < n; k++) out.push(best((i) => { const t = L.tiles[i], d = out.length ? Math.min(...out.map((o) => Math.hypot(L.tiles[o].x - t.x, L.tiles[o].z - t.z))) : ((i * 7 + turn * 13) % 11) * 0.3; return Math.min(d, 7) + L.near[i].length * 0.45; })); return out;
}

/** How long a tile holds once somebody has touched it. The longer it goes on, the thinner the ice. */
export const holds = (hold, tick, boost = 0) => Math.round(hold * (1 - 0.35 * Math.min(1, Math.max(0, tick) / (60 * TPS))) * (1 + boost / 125));

// ---------- people ----------
export const COCOA = 4 * TPS, LIGHT = 3.5 * TPS;
export function newRunner(L, tile) { const t = L.tiles[tile]; return { x: t.x, z: t.z, y: L.high(0), vx: 0, vz: 0, vy: 0, f: 0, on: true, off: 0, rest: 0, h: Math.atan2(-t.x, -t.z), hops: 0, wet: 0, fast: 0, light: 0 }; }
/**
 * One tick of one person. want: { x, z } how hard they push, at most 1 together; hop: true to jump.
 * Returns what happened: 'hop', 'land', 'fall' (through the ice), 'floor' (onto the next layer) or 'splash'. p.tile is what they stand on, or -1.
 */
export function run(p, want, L, gone, tick) {
  const ev = []; if (p.wet) return ev; const quick = RUN * (p.fast > tick ? 1.36 : 1), k = p.on ? 0.13 : 0.035;
  p.vx += (want.x * quick - p.vx) * k; p.vz += (want.z * quick - p.vz) * k; p.x += p.vx / TPS; p.z += p.vz / TPS; if (want.x || want.z) p.h = Math.atan2(want.x, want.z);
  if (p.on) {
    p.tile = footing(L, gone, p.f, p.x, p.z, tick); if (p.rest > 0) p.rest--;
    if (p.tile >= 0) p.off = 0; else if (++p.off > 5) { p.on = false; p.vy = 0; ev.push('fall'); } // a cartoon character needs a moment before it drops, and can still hop then
    if (want.hop && p.on && !p.rest) { p.on = false; p.vy = UP; p.off = 0; p.tile = -1; p.hops++; ev.push('hop'); }
    return ev;
  }
  p.tile = -1; const was = p.y; p.vy -= G / TPS; p.y += p.vy / TPS;
  for (let f = p.f; f < L.n; f++) { const h = L.high(f); if (p.vy > 0 || was < h - 0.02 || p.y > h) continue; const i = footing(L, gone, f, p.x, p.z, tick); if (i < 0) continue; ev.push(f > p.f ? 'floor' : 'land'); p.f = f; p.y = h; p.vy = 0; p.on = true; p.off = 0; p.rest = 5; p.tile = i; return ev; }
  if (p.y < 0) { p.y = 0; p.wet = tick; p.vx = p.vz = p.vy = 0; ev.push('splash'); }
  return ev;
}
/** People do not walk through each other: they shuffle aside a little. */
export function nudge(p, others) { for (const o of others) { if (o === p || o.wet || Math.abs(o.y - p.y) > 0.8) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz); if (d < 0.78 && d > 0.001) { p.x += (dx / d) * (0.78 - d) * 0.22; p.z += (dz / d) * (0.78 - d) * 0.22; } } }
/** For whoever wants help: do not run into a hole. The push goes along the edge instead, or stops there. */
export function careful(p, want, L, gone, tick) {
  const v = Math.hypot(want.x, want.z); if (!p.on || v < 0.1 || want.hop) return want; const a = Math.atan2(want.x, want.z), ok = (b) => { const s = Math.sin(b), c = Math.cos(b); return [0.75, 1.25].every((d) => { const i = under(L, p.f, p.x + s * d, p.z + c * d); return i >= 0 && gone[i] > tick + 8; }); };
  for (const b of [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35]) if (ok(a + b)) return { x: Math.sin(a + b) * v, z: Math.cos(a + b) * v, hop: false };
  const i = p.tile; if (i < 0) return want; const t = L.tiles[i]; return { x: (t.x - p.x) * 0.8, z: (t.z - p.z) * 0.8, hop: false };
}

// ---------- short, for the way over the network ----------
const c2 = (v) => Math.round(v * 100) / 100;
/** [tick, x, z, y, vx, vz, vy, layer, heading, 1 on the ice + 2 wet + 4 quick + 8 light, hops] */
export const pack = (p, tick) => [tick, c2(p.x), c2(p.z), c2(p.y), c2(p.vx), c2(p.vz), c2(p.vy), p.f, c2(p.h), (p.on ? 1 : 0) + (p.wet ? 2 : 0) + (p.fast > tick ? 4 : 0) + (p.light > tick ? 8 : 0), p.hops];
export const sane = (l) => Array.isArray(l) && l.length === 11 && l.every((v) => typeof v === 'number' && Number.isFinite(v)) && Math.abs(l[1]) < 40 && Math.abs(l[2]) < 40 && Math.abs(l[3]) < 30 && l[7] >= 0 && l[7] < 4;
export function unpack(p, l) { [, p.x, p.z, p.y, p.vx, p.vz, p.vy, p.f, p.h] = l; p.on = !!(l[9] & 1); p.wet = l[9] & 2 ? p.wet || l[0] : 0; p.hops = l[10]; p.fast = l[9] & 4 ? Math.max(p.fast, l[0] + 20) : p.fast; p.light = l[9] & 8 ? Math.max(p.light, l[0] + 20) : p.light; return p; }
