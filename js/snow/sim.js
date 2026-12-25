// The rules of the snowball fight: how a ball flies, what it hits, how a wall crumbles, and when somebody can be hit.
// Every device works this out for itself and has to come to exactly the same answer, so: only + - * / and square roots, and whole numbers on the line.
//
// Everybody has a wall of their own, seven blocks wide and three high, with three places to stand behind it. From behind a wall we count in
// u (to the right) and d (ahead, towards the others). In the world x is to the right, y is up, and somebody with a = 0 looks to -z.
export const TPS = 60;
export const COLS = 7, ROWS = 3, WIDE = 0.5, HIGH = 0.42, FULL = COLS * ROWS; // blocks across, blocks up, and their size
export const WALL = 0.95, HALF = (COLS * WIDE) / 2, TOP = ROWS * HIGH; // how far in front of you your wall stands
export const PLACES = 3, STEP = 1; // where you can stand, and how far apart that is: always behind the middle of a block
export const DUCK = 0, UP = 1, THROW = 2, RUN = 3, SNOW = 4; // what somebody is doing
export const POP = 7, WIND = 13, PACK = 78, FOLLOW = 11, DROP = 7, RELOAD = 40, DASH = 15; // ticks: to come up; before a ball can go; to pack the biggest one; you still stand there after a throw; to duck; until the next ball; to run to the next place
export const BURIED = 170, LEAST = 80, TAP = 9, SAFE = 100; // ticks: how long you are a snowman, at least, how much a tap takes off, and how long you are left alone afterwards
export const STILL = 110, PAT = 48, PILE = 9; // sit still for so many ticks, and you put a block back every PAT ticks, as long as your pile lasts
export const LOW = 0.94, TALL = 1.74, BODY = 0.27; // how high somebody reaches when ducked and when up, and half of how wide
export const SMALL = 0.12, BIG = 0.27; // the snowballs
const G = 8;
/** The balls. v: how fast, r: how big (0: that depends on how long you packed it), through: walls do not stop it. */
export const KINDS = {
  snow: { v: 14, r: 0 },
  ice: { v: 18, r: 0.17, through: true, name: 'Ice ball', icon: '🧊', does: 'goes right through a wall' },
  giant: { v: 8.6, r: 0.72, rolls: true, name: 'Giant snowball', icon: '☃️', does: 'rolls over everything' },
  fan: { v: 14, r: 0.17, n: 5, name: 'Snow blower', icon: '🌨️', does: 'five balls at once' },
};
export const GIFTS = ['ice', 'giant', 'fan'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------- the square ----------
export const APART = 4.5; // between two walls of one team
const round = (v) => Math.round(v * 1e4) / 1e4;
const spot = (x, z, a) => ({ x: round(x), z: round(z), a: round(a), s: round(Math.sin(a)), c: round(Math.cos(a)) });
/** Where everybody's wall stands. teams: for each player 0 or 1, or null when everybody is on their own: then they stand in a circle. Only the referee works this out: he tells the others. */
export function lay(teams, n) {
  if (!teams) { const R = 6 + 0.12 * n; return Array.from({ length: n }, (_, i) => { const f = (2 * Math.PI * i) / n; return spot(R * Math.sin(f), R * Math.cos(f), f); }); }
  const size = [0, 1].map((t) => teams.filter((q) => q === t).length), at = [0, 0];
  return teams.map((t) => { const off = (at[t]++ - (size[t] - 1) / 2) * APART, s = t ? -1 : 1; return spot(s * off, s * (6 - off * off * 0.016), off * 0.035 + (t ? Math.PI : 0)); });
}
/** A place behind wall o, in the world. */
export const out = (o, u, d) => ({ x: o.x + o.c * u - o.s * d, z: o.z - o.s * u - o.c * d });
/** And the other way round. */
export const into = (o, x, z) => { const dx = x - o.x, dz = z - o.z; return { u: o.c * dx - o.s * dz, d: -o.s * dx - o.c * dz }; };

// ---------- people ----------
export const placeOf = (p) => (p - 1) * STEP;
export const newMan = () => ({ p: 1, from: 1, act: DUCK, k: 0, yaw: 0, pitch: 0.24, ready: 0, until: 0, safe: 0, wall: Array(COLS).fill(ROWS), pile: PILE, load: null, tree: 0, n: 0 });
/** How far somebody has come up at tick k: 0 is ducked, 1 is right up. */
export function upAt(m, k) { const t = k - m.k; return m.act === UP ? clamp(t / POP, 0, 1) : m.act === THROW ? clamp(1 - (t - FOLLOW) / DROP, 0, 1) : 0; }
/** Where behind the wall they are. */
export function whereAt(m, k) { const to = placeOf(m.p); if (m.act !== RUN) return to; const from = placeOf(m.from), t = clamp((k - m.k) / (DASH * Math.max(1, Math.abs(m.p - m.from))), 0, 1); return from + (to - from) * t * (2 - t); }
export const running = (m, k) => m.act === RUN && k - m.k < DASH * Math.max(1, Math.abs(m.p - m.from));
/** Nobody can hit you now: you are under the snow already, or have only just come out of it. */
export const spared = (m, k) => m.act === SNOW || k < m.safe;
/** Which blocks stand in front of place p. */
export const cover = (p) => 1 + 2 * p;
/** Sitting still long enough puts blocks back: which column gets one at this very tick? -1 for none. */
export function mends(m, k) {
  const t = k - m.k - STILL; if (m.act !== DUCK || m.pile <= 0 || t < 0 || t % PAT) return -1; const c = cover(m.p); let best = -1;
  for (const q of [c, c - 1, c + 1]) if (m.wall[q] < ROWS && (best < 0 || m.wall[q] < m.wall[best])) best = q; return best;
}
export const pack = (wall) => wall.join(''), unpack = (s) => Array.from(s, Number);

// ---------- snowballs ----------
/** How big a ball is after so many ticks of packing. */
export const sizeAt = (t) => SMALL + (BIG - SMALL) * clamp((t - WIND) / (PACK - WIND), 0, 1);
export const hand = (u) => ({ u: u + 0.3, d: 0.3, y: 1.62 }); // where a ball leaves
/** Lets go of a ball, or of five. o: the wall, u: where you stand behind it. Numbers on the line are whole: millimetres, and millimetres a second. */
export function launch(o, u, yaw, pitch, kind, r, k, i, n) {
  const K = KINDS[kind], h = hand(u), p = out(o, h.u, h.d), many = K.n || 1, list = [], mm = (v) => Math.round(v * 1000);
  for (let j = 0; j < many; j++) {
    const a = o.a + yaw + (j - (many - 1) / 2) * 0.075, q = K.rolls ? 0 : pitch, c = Math.cos(q), y = K.rolls ? K.r : h.y;
    list.push({ id: i * 100000 + n + j, i, k, kind, r: mm(K.r || r), x: mm(p.x), y: mm(y), z: mm(p.z), vx: mm(-Math.sin(a) * c * K.v), vy: mm(K.rolls ? 0 : Math.sin(q) * K.v), vz: mm(-Math.cos(a) * c * K.v) });
  }
  return list;
}
/** Does this look like a ball that somebody could have thrown? */
export const fine = (b) => !!b && KINDS[b.kind] && ['id', 'k', 'r', 'x', 'y', 'z', 'vx', 'vy', 'vz'].every((q) => Number.isInteger(b[q])) && b.r > 0 && b.r < 800 && Math.abs(b.x) < 40000 && Math.abs(b.z) < 40000 && b.vx * b.vx + b.vz * b.vz + b.vy * b.vy < 4.5e8;
export function at(b, k, p = {}) { const t = (k - b.k) / TPS; p.x = (b.x + b.vx * t) / 1000; p.z = (b.z + b.vz * t) / 1000; p.y = KINDS[b.kind].rolls ? b.y / 1000 : (b.y + b.vy * t) / 1000 - (G / 2) * t * t; return p; }
/** How to aim at a point `away` metres off and `up` metres higher than the hand: the flattest way that gets there. */
export function pitchFor(away, up, kind = 'snow') { const v = KINDS[kind].v, q = (G * away * away) / (2 * v * v), s = away * away - 4 * q * (up + q); return s < 0 ? 0.785 : Math.atan((away - Math.sqrt(s)) / (2 * q)); }
export const LONGEST = 210; // ticks: no ball is in the air longer than this

// A tree with a load of snow stands behind every wall. Hit it, and that comes down on the place in front of it.
export const TREE = { d: -1.7, half: 0.75, low: 2.05, high: 3.7, fall: 44, again: 1500 };
/** The sleigh with the surprise: flies over the middle of the square, from one side to the other. */
export const SLEIGH = { y: 3.7, v: 3.6, far: 15, r: 0.72 };
export const sleighAt = (s, k, p = {}) => { p.x = s.dir * (((k - s.k) / TPS) * SLEIGH.v - SLEIGH.far); p.y = SLEIGH.y; p.z = 0; return p; };
export const sleighGone = (s, k) => ((k - s.k) / TPS) * SLEIGH.v > SLEIGH.far * 2;

const A = {}, B = {}, C = {};
/** What ball b runs into between tick k - 1 and tick k. Nothing: null. F: { forts, men, sides, at (which place the tree stands behind), sleigh }.
    { what: 'block', i, c, t } a wall; 'man', i; 'heap', i (the snow at both ends of a wall); 'tree', i; 'gift'; 'ground'; 'gone'. t: how far between the two ticks.
    A ball that goes through a wall comes back here afterwards: b.past holds the walls it has had. `boost`: how much easier it is to hit with this one. */
export function strike(F, b, k) {
  const K = KINDS[b.kind], r = b.r / 1000, p = at(b, k - 1, A), q = at(b, k, B); let best = null; const hit = (t, what, i, more) => { if (t >= 0 && t <= 1 && (!best || t < best.t)) best = { t, what, i, ...more }; };
  if (F.more) F.more(b, k, p, q, hit); // a fort to storm, see fort.js
  if (F.sleigh && !F.sleigh.got && !K.rolls) { const s = sleighAt(F.sleigh, k, C), dx = q.x - s.x, dy = q.y - s.y, dz = q.z - s.z, m = SLEIGH.r + r; if (dx * dx + dy * dy + dz * dz < m * m) hit(1, 'gift', -1); }
  for (let i = 0; i < F.forts.length; i++) {
    if (i === b.i || (F.sides && F.sides[i] === F.sides[b.i])) continue; const o = F.forts[i], m = F.men[i]; if (!o || m.out) continue;
    const e = into(o, p.x, p.z); if (e.d > WALL + 1.2 || e.d < -2.4 || e.u > 4 || e.u < -4) continue; const f = into(o, q.x, q.z);
    // The wall.
    if (e.d > WALL && f.d <= WALL && !(b.past && b.past.includes(i))) {
      const t = (e.d - WALL) / (e.d - f.d), u = e.u + (f.u - e.u) * t, y = p.y + (q.y - p.y) * t, c = block(m.wall, u, y, r); if (c >= 0) hit(t, 'block', i, { c, u, y });
      b.way = b.way || {}; b.way[i] = u > -HALF && u < HALF ? m.wall[Math.floor((u + HALF) / WIDE)] : -1; // what was still standing where it came over
    }
    const gap = b.way ? b.way[i] : undefined, up = upAt(m, k);
    // Round the end of a wall there is a heap of snow, which nobody can shoot away. Whoever ducks is safe there.
    if (up < 0.3 && !K.rolls) for (const s of [-1, 1]) { const w = s * (HALF + 0.12); if ((e.u - w) * s > 0 && (f.u - w) * s <= 0) { const t = (e.u - w) / (e.u - f.u), d = e.d + (f.d - e.d) * t; if (d < WALL && d > -0.7 && p.y + (q.y - p.y) * t < TOP) hit(t, 'heap', i); } }
    // Whoever is behind it. Ducked behind blocks that all stand, nothing can touch you, except what rolls or goes through walls.
    if (!spared(m, k)) {
      const w = whereAt(m, k), wide = K.rolls ? r + 0.1 : BODY + r * 0.8 + (b.b || 0) * 0.0022 - (m.b || 0) * 0.001, du = f.u - e.u, dd = f.d - e.d, l = du * du + dd * dd || 1e-9, t = clamp(((w - e.u) * du + (0 - e.d) * dd) / l, 0, 1), x = e.u + du * t - w, z = e.d + dd * t, y = p.y + (q.y - p.y) * t;
      const open = K.rolls || K.through || (gap !== undefined && gap >= 0 && gap < ROWS); if (x * x + z * z < wide * wide && y < LOW + (TALL - LOW) * up + r * 0.6 && (up > 0.3 || open)) hit(t, 'man', i, { y });
    }
    // The tree behind.
    if (F.at && !K.rolls && e.d > TREE.d && f.d <= TREE.d) { const t = (e.d - TREE.d) / (e.d - f.d), u = e.u + (f.u - e.u) * t - placeOf(F.at[i]), y = p.y + (q.y - p.y) * t; if (u > -TREE.half && u < TREE.half && y > TREE.low && y < TREE.high) hit(t, 'tree', i, { y }); }
    if (K.rolls && e.d > -0.75 && f.d <= -0.75) hit(1, 'ground', -1);
  }
  if (!K.rolls && q.y < r * 0.5) hit((p.y - r * 0.5) / (p.y - q.y || 1), 'ground', -1);
  if (q.x * q.x + q.z * q.z > 700 || k - b.k > LONGEST) hit(1, 'gone', -1);
  if (best) { const s = best.t; best.x = p.x + (q.x - p.x) * s; best.y = p.y + (q.y - p.y) * s; best.z = p.z + (q.z - p.z) * s; if (best.y === undefined) best.y = 0; }
  return best;
}
/** Which column does a ball of size r hit when it comes in at (u, y)? -1: it flies over, past it, or through a gap. */
export function block(wall, u, y, r) {
  const n = (c) => c >= 0 && c < COLS && y - r * 0.5 < wall[c] * HIGH, c = Math.floor((u + HALF) / WIDE); if (n(c)) return c;
  const side = u + HALF - (c + 0.5) * WIDE, o = side > 0 ? c + 1 : c - 1, edge = WIDE / 2 - (side > 0 ? side : -side); return edge < r * 0.7 && n(o) ? o : -1;
}
/** What a ball does to a wall. Gives the new wall, and how many blocks went. */
export function crumble(wall, b, c) {
  const w = wall.slice(), r = b.r / 1000, take = (i, n) => { if (i >= 0 && i < COLS) w[i] = Math.max(0, w[i] - n); };
  if (b.kind === 'giant') for (const i of [c - 1, c, c + 1]) take(i, 3); else if (b.kind === 'ice') take(c, 3); else { take(c, 1); if (r > 0.19) take(c + 1, 1); if (r > 0.245) take(c - 1, 1); }
  return { wall: w, gone: wall.reduce((n, h, i) => n + h - w[i], 0) };
}
/** Does this ball go on after it has hit a wall? */
export const goesOn = (b) => !!(KINDS[b.kind].through || KINDS[b.kind].rolls);
/** Everything a ball would do if nothing changed, for the dotted line: where it ends, and what it hits there. */
export function trace(F, b) { const q = { ...b, past: null, way: null }; for (let k = b.k + 1; k <= b.k + LONGEST; k++) { let h = strike(F, q, k); if (!h) continue; if (h.what === 'block' && goesOn(b)) { q.past = [...(q.past || []), h.i]; if (!q.first) q.first = h; h = strike(F, q, k); if (!h || h.what === 'block') continue; } return { ...h, k: k - 1 + h.t, first: q.first }; } return { what: 'gone', k: b.k + LONGEST, ...at(b, b.k + LONGEST) }; }
