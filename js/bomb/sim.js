// The rules of Bauble Bombers: the boards, walking, laying baubles, blasts that run along the lanes, what is in the presents, and who is out.
// Every device works this out for itself, again and again, and has to find exactly the same: so only whole 1/1024ths of a square in here,
// no sines, no chance that does not come from the seed, and nothing from outside but the thumbs. No drawing.
export const TPS = 60, DASH = 1024; // ticks a second; in a thumb: this one also lays a bauble
export const FUSE = 144, LONG = 186, FIRE = 32, BITE = 6; // how long a bauble lies there; a giant one; how long a blast burns, and its last glow no longer hurts
export const FLY = 66, SHORT = 66, HOP = 28, SAFE = 90, STINK = 5 * TPS, WARN = 84; // a bauble thrown from outside: in the air, and on the ground; through a chimney; after the jumper has saved you; sprouts; how long you see a block coming
export const KICK = 1 / 8, BELT = 1 / 32, CARRY = 28 / 1024; // squares per tick: a kicked bauble, one on a belt, and you on a belt
export const EMPTY = 0, BOX = 1, WALL = 2, ITEM = 3; // what is on a square; from ITEM on it is something to pick up
/** What is in the presents, and how many there are in a hundred of them. */
export const GIFTS = ['big', 'more', 'skates', 'boots', 'wool', 'star', 'giant', 'sprouts'], SHARE = [27, 25, 15, 8, 8, 5, 7, 5];
export const MOST = { big: 9, more: 7, skates: 5 }, START = 2; // a blast reaches two squares to begin with
export const DX = [0, 1, -1, 0, 0], DZ = [0, 0, 0, 1, -1]; // the ways to go: 1 right, 2 left, 3 down, 4 up
const PLAIN = 0, GIANT = 1, SMALL = 2;
export const KINDS = { PLAIN, GIANT, SMALL };
/** The same dice for everybody. */
export function dice(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- a thumb ----------
/** Where to, and where to if that way is closed: one number, 0 is nowhere. */
export const thumb = (a, b = 0) => (a ? a + 5 * (b === a ? 0 : b) : 0), first = (w) => (w & 1023) % 5, other = (w) => Math.floor((w & 1023) / 5);
export const fair = (w) => { const v = w & 1023; return v < 25 && (v === 0 || v % 5 > 0); };

// ---------- the boards ----------
export const BOARDS = {
  square: { name: 'Town Square', text: 'Blast the presents open' }, pond: { name: 'Frozen Pond', text: 'On the ice you cannot stop' },
  works: { name: 'Toy Workshop', text: 'The belts carry you, and your baubles too' }, roofs: { name: 'Rooftops', text: 'Down one chimney and out of the other' },
};
/** Who starts where. Opposite each other when there are only two. */
const corners = (W, H, n) => { const l = [[0, 0], [W - 1, H - 1], [W - 1, 0], [0, H - 1], [0, 5], [W - 1, H - 6], [5, 0], [W - 6, H - 1]]; return l.slice(0, Math.max(2, n)); };
/**
 * The board `key` for so many people; the same seed gives the same board. W, H: squares; every other square of every other row is a pillar.
 * box: what stands there at the start; hid: what is in it (0: nothing); ice, belt (which way), pipe (where this chimney comes out, -1: no chimney); falls: the order in which it all fills up from tick `end` on.
 */
export function board(key, people, seed, secs = 100) {
  const rnd = dice(seed), big = people > 4, W = big ? 11 : 9, H = big ? 13 : 11, N = W * H, at = (x, z) => z * W + x, L = { key, people, seed, ...BOARDS[key], W, H, N, spots: corners(W, H, people), pillar: new Uint8Array(N), box: new Uint8Array(N), hid: new Uint8Array(N), ice: new Uint8Array(N), belt: new Uint8Array(N), pipe: new Int16Array(N).fill(-1), falls: [], end: Math.round(secs * TPS) };
  for (let z = 1; z < H; z += 2) for (let x = 1; x < W; x += 2) L.pillar[at(x, z)] = 1;
  if (key === 'pond') { const cx = (W - 1) / 2, cz = (H - 1) / 2, a = cx - 0.6, b = cz - 0.6; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (((x - cx) / a) ** 2 + ((z - cz) / b) ** 2 <= 1.08 && !L.pillar[at(x, z)]) L.ice[at(x, z)] = 1; }
  if (key === 'works') { const x0 = 2, x1 = W - 3, z0 = 2, z1 = H - 3; for (let x = x0; x < x1; x++) { L.belt[at(x, z0)] = 1; L.belt[at(x + 1, z1)] = 2; } for (let z = z0; z < z1; z++) { L.belt[at(x1, z)] = 3; L.belt[at(x0, z + 1)] = 4; } } // round and round, with the clock
  if (key === 'roofs') { const a = at(2, 4), b = at(W - 3, H - 5), c = at(W - 3, 4), d = at(2, H - 5); L.pipe[a] = b; L.pipe[b] = a; L.pipe[c] = d; L.pipe[d] = c; }
  // Around everybody's start there is room: enough to lay a first bauble and get out of its way.
  const free = new Uint8Array(N); L.spots.forEach(([x, z], k) => { const sx = x * 2 < W ? 1 : -1, sz = z * 2 < H ? 1 : -1; for (const [u, v] of k > 3 ? (x % 2 ? [[0, 0], [1, 0], [-1, 0], [1, 1], [-1, 1]] : [[0, 0], [0, 1], [0, -1], [1, 1], [1, -1]]) : [[0, 0], [1, 0], [0, 1], [2, 0], [2, 1], ...(big ? [] : [[0, 2], [1, 2]])]) free[at(x + u * sx, z + v * sz)] = 1; });
  // Presents: the same on both halves, turned half around, so that nobody sits in a better corner.
  const much = { square: 0.8, pond: 0.74, works: 0.84, roofs: 0.76 }[key] + (people < 3 ? -0.1 : big ? 0.12 : 0), put = []; for (let c = 0; c * 2 <= N; c++) { const m = N - 1 - c, r = rnd(); if (L.pillar[c] || free[c] || free[m] || L.belt[c] || L.pipe[c] >= 0) continue; if (r < (L.ice[c] ? much * 0.6 : much)) { L.box[c] = 1; put.push(c); if (m !== c) { L.box[m] = 1; put.push(m); } } }
  // What is in them is dealt out in turns, to the presents that lie nearest to each of the starts.
  const bag = [], n = put.length, full = Math.round(n * (big ? 0.66 : 0.58)); for (let k = 0; k < full; k++) { let r = ((k + 0.5) / full) * 100, g = 0; while (g < SHARE.length - 1 && r >= SHARE[g]) r -= SHARE[g++]; bag.push(g + 1); } for (let k = bag.length - 1; k > 0; k--) { const j = Math.floor(rnd() * (k + 1)), v = bag[k]; bag[k] = bag[j]; bag[j] = v; }
  const near = L.spots.map(() => []); for (const c of put) { let best = 0, d = 1e9; L.spots.forEach(([x, z], k) => { const e = Math.abs((c % W) - x) + Math.abs(Math.floor(c / W) - z); if (e < d) { d = e; best = k; } }); near[best].push([rnd(), c]); } for (const l of near) l.sort((a, b) => a[0] - b[0]);
  for (let k = 0, turn = 0, miss = 0; k < bag.length && miss < near.length; turn = (turn + 1) % near.length) { const l = near[turn]; if (!l.length) { miss++; continue; } miss = 0; L.hid[l.pop()[1]] = bag[k++]; }
  // At the end blocks of snow come down, round and round from the outside to the middle.
  for (let a = 0; a * 2 < Math.min(W, H); a++) { const x1 = W - 1 - a, z1 = H - 1 - a; for (let x = a; x <= x1; x++) L.falls.push(at(x, a)); for (let z = a + 1; z <= z1; z++) L.falls.push(at(x1, z)); if (z1 > a) for (let x = x1 - 1; x >= a; x--) L.falls.push(at(x, z1)); if (x1 > a) for (let z = z1 - 1; z > a; z--) L.falls.push(at(a, z)); }
  L.falls = L.falls.filter((c) => !L.pillar[c]); L.gap = big ? 12 : 16; L.last = L.end + L.falls.length * L.gap; return L;
}
/** Where everybody starts. */
export const places = (L, n) => L.spots.slice(0, n).map(([x, z]) => ({ x, z }));
/** At which tick a block comes down on square number c, or never. */
export function falling(L) { if (!L.when) { L.when = new Int32Array(L.N).fill(1e9); L.falls.forEach((c, k) => { L.when[c] = L.end + k * L.gap; }); } return L.when; }

// ---------- a round ----------
// x, z: in squares; w: the thumb; d: which way it looks; m: which way it slides; ask: still wants to lay a bauble; big: how far a blast reaches; more: how many baubles at once;
// inv: cannot be hit; hop: in a chimney; via: has just come out of one; by: who got it; fell: at which tick; ko: how many it got; open: presents blown open; got: things picked up
const REAL = ['x', 'z'], WHOLE = ['w', 'd', 'm', 'ask', 'big', 'more', 'skates', 'boots', 'wool', 'star', 'giant', 'jam', 'inv', 'hop', 'via', 'by', 'fell', 'ko', 'open', 'got'], ALL = [...REAL, ...WHOLE];
const BOMB = ['x', 'z', 'by', 'fuse', 'reach', 'kind', 'star', 'dir', 'roll'];
export const newMan = (x, z, W, H, boost = 0) => ({ x, z, w: 0, d: Math.abs(z * 2 - H + 1) >= Math.abs(x * 2 - W + 1) ? (z * 2 < H ? 3 : 4) : x * 2 < W ? 1 : 2, m: 0, ask: 0, big: START + (boost >= 100 ? 1 : 0), more: 1 + (boost >= 30 ? 1 : 0), skates: 0, boots: 0, wool: boost >= 60 ? 1 : 0, star: 0, giant: 0, jam: 0, inv: 0, hop: 0, via: 0, by: -1, fell: 0, ko: 0, open: 0, got: 0 });
/** c: what is on every square; f: how much longer it burns there; o: whose blasts they are, one bit for each; b: the baubles. */
export const newRound = (spots, L, men) => ({ t: 0, c: Uint8Array.from(L.box), f: new Uint8Array(L.N), o: new Uint8Array(L.N), b: [], s: spots.map((p, i) => p && newMan(p.x, p.z, L.W, L.H, men[i].boost)) });
export function copy(a, b) {
  b.t = a.t; b.c.set(a.c); b.f.set(a.f); b.o.set(a.o); while (b.b.length > a.b.length) b.b.pop(); for (let k = 0; k < a.b.length; k++) { const q = a.b[k], r = b.b[k] || (b.b[k] = {}); for (let n = 0; n < BOMB.length; n++) r[BOMB[n]] = q[BOMB[n]]; }
  for (let i = 0; i < a.s.length; i++) { const p = a.s[i], q = b.s[i]; if (p) for (let k = 0; k < ALL.length; k++) q[ALL[k]] = p[ALL[k]]; } return b;
}
export function pack(S) {
  let c = ''; const l = [S.t, '', S.b.length], fire = []; for (let k = 0; k < S.c.length; k++) { c += String.fromCharCode(48 + S.c[k]); if (S.f[k]) fire.push(k, S.f[k], S.o[k]); } l[1] = c;
  for (const q of S.b) for (const k of BOMB) l.push(k === 'x' || k === 'z' ? Math.round(q[k] * 1024) : q[k]); l.push(fire.length / 3, ...fire); for (const p of S.s) if (p) { for (const k of REAL) l.push(Math.round(p[k] * 1024)); for (const k of WHOLE) l.push(p[k]); } return l;
}
export function unpack(l, S) {
  let n = 3; S.t = l[0]; for (let k = 0; k < S.c.length; k++) S.c[k] = l[1].charCodeAt(k) - 48; S.f.fill(0); S.o.fill(0); S.b.length = 0; for (let k = 0; k < l[2]; k++) { const q = {}; for (const b of BOMB) { const v = l[n++]; q[b] = b === 'x' || b === 'z' ? v / 1024 : v; } S.b.push(q); }
  for (let k = l[n++]; k > 0; k--) { const c = l[n++]; S.f[c] = l[n++]; S.o[c] = l[n++]; } for (const p of S.s) if (p) { for (const k of REAL) p[k] = l[n++] / 1024; for (const k of WHOLE) p[k] = l[n++]; } return S;
}
/** For the film (js/sled/tape.js), which does not care which game it plays. */
export const RULES = { step: (...a) => step(...a), newRound, copy, pack, unpack, leap: 1.6 };
export const cell = (L, p) => Math.round(p.z) * L.W + Math.round(p.x), speed = (p) => (60 + p.skates * 8) / 1024;
export const bombAt = (L, S, c) => { for (let k = 0; k < S.b.length; k++) if (cell(L, S.b[k]) === c) return S.b[k]; return null; };
/** May player p walk onto square (x, z)? The square you are on is always fine, also with a bauble on it: that is how you get away from it. */
function can(L, S, p, x, z, help) {
  if (x < 0 || z < 0 || x >= L.W || z >= L.H) return false; const c = z * L.W + x, own = Math.round(p.z) * L.W + Math.round(p.x); if (c === own) return true; if (L.pillar[c] || S.c[c] === BOX || S.c[c] === WALL) return false; if (help && S.f[c] > 2 && !S.f[own]) return false;
  for (let k = 0; k < S.b.length; k++) { const b = S.b[k]; if (Math.round(b.x) === x && Math.round(b.z) === z) return false; } return true;
}
/** Walks at most v squares in direction d, first onto the middle of the lane, and around the corner of a pillar if you are nearly past it. Gives back how far that was. */
function go(L, S, p, d, v, help, d2) {
  const flat = d < 3, s = d & 1 ? 1 : -1; let left = v;
  for (let n = 0; n < 3 && left > 0; n++) {
    const a = flat ? p.x : p.z, b = flat ? p.z : p.x, line = Math.round(b), off = b - line, next = (s > 0 ? Math.floor(a) : Math.ceil(a)) + s, open = (u, w) => (flat ? can(L, S, p, u, w, help) : can(L, S, p, w, u, help)); let m;
    if (off !== 0) { const o = off > 0 ? 1 : -1; let to = line; if (!open(next, line)) { if (off * o < 0.12 || (d2 && d2 !== (flat ? (o > 0 ? 3 : 4) : o > 0 ? 1 : 2)) || !open(next, line + o) || !open(a, line + o)) break; to = line + o; } m = Math.min(left, Math.abs(to - b)); const q = to > b ? b + m : b - m; if (flat) p.z = q; else p.x = q; }
    else { if (!open(next, line)) break; m = Math.min(left, Math.abs(next - a)); if (flat) p.x = a + s * m; else p.z = a + s * m; }
    left -= m;
  }
  return v - left;
}
/** Can a bauble roll onto this square? It stops before anything, and before anybody. */
function clear(L, S, me, x, z) {
  if (x < 0 || z < 0 || x >= L.W || z >= L.H) return false; const c = z * L.W + x; if (L.pillar[c] || S.c[c] === BOX || S.c[c] === WALL || L.pipe[c] >= 0) return false; for (const b of S.b) if (b !== me && cell(L, b) === c) return false; for (const p of S.s) if (p && !p.fell && !p.hop && cell(L, p) === c) return false; return true;
}
function burn(S, c, by, ev) { if (S.c[c] >= ITEM) { if (ev) ev.push(['burn', S.t, c, S.c[c] - ITEM]); S.c[c] = EMPTY; } S.o[c] = S.f[c] ? S.o[c] | (1 << by) : 1 << by; S.f[c] = FIRE; }
/** A present catches fire. Whoever did it gets the honour, not what is in it. */
function crack(S, c, by, ev) { if (S.f[c]) return; S.f[c] = FIRE; S.o[c] = 1 << by; if (S.s[by]) S.s[by].open++; if (ev) ev.push(['box', S.t, c, by]); }
/** Which squares a bauble on square c would set on fire. each(square, is it a present). */
export function blast(L, S, c, reach, kind, star, each) {
  const x = c % L.W, z = (c - x) / L.W; each(c, false); if (kind === GIANT) for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) { const a = x + u, b = z + v; if ((u || v) && a >= 0 && b >= 0 && a < L.W && b < L.H) { const q = b * L.W + a; if (!L.pillar[q] && S.c[q] !== WALL) each(q, S.c[q] === BOX); } }
  for (let d = 1; d < 5; d++) for (let k = 1; k <= reach; k++) { const a = x + DX[d] * k, b = z + DZ[d] * k; if (a < 0 || b < 0 || a >= L.W || b >= L.H) break; const q = b * L.W + a; if (L.pillar[q] || S.c[q] === WALL) break; const box = S.c[q] === BOX; each(q, box); if (box && !star && !(kind === GIANT && k < 3)) break; }
}
const SPILL = ['giant', 'star', 'wool', 'boots'];
/** Somebody is out. Some of what they had falls out of their pockets, all over the board. */
function out(L, S, i, by, ev) {
  const p = S.s[i]; p.fell = S.t; p.by = by; p.hop = 0; if (by >= 0 && by !== i && S.s[by]) S.s[by].ko++; const l = []; for (const k of SPILL) if (p[k] && l.length < 2) l.push(GIFTS.indexOf(k)); for (let k = START; k < p.big && l.length < 5; k += 2) l.push(0); for (let k = 1; k < p.more && l.length < 5; k += 2) l.push(1); for (let k = 0; k < p.skates && l.length < 5; k += 2) l.push(2);
  const rnd = dice(L.seed + S.t * 31 + i), drop = []; for (let n = 0; n < 60 && drop.length < l.length; n++) { const c = Math.floor(rnd() * L.N); if (L.pillar[c] || S.c[c] !== EMPTY || S.f[c] || L.pipe[c] >= 0 || bombAt(L, S, c)) continue; S.c[c] = ITEM + l[drop.length]; drop.push(c); } if (ev) ev.push(['fell', S.t, i, by, drop]);
}
/** Lays a bauble where somebody stands, if that is possible. */
function lay(L, S, i, p, ev) {
  const c = cell(L, p); if (S.c[c] !== EMPTY || S.f[c] || L.pipe[c] >= 0 || bombAt(L, S, c)) return false; let n = 0; for (const b of S.b) if (b.by === i && b.kind !== SMALL) n++; if (n >= p.more) return false;
  const kind = p.giant ? GIANT : PLAIN; if (kind) p.giant--; S.b.push({ x: c % L.W, z: Math.floor(c / L.W), by: i, fuse: kind ? LONG : FUSE, reach: p.big, kind, star: p.star, dir: 0, roll: 0 }); if (ev) ev.push(['lay', S.t, i, c, kind]); return true;
}
/**
 * One tick for everybody. thumbs(i, t): the thumb of player i at this tick. men: [{ assist, boost }]. balls: what whoever is out has thrown: [{ at, i, c }].
 * ev, if given, gets what happened: ['lay', t, i, square, kind], ['boom', t, by, square, reach, kind, star], ['box', t, square, by], ['show', t, square, what], ['burn', t, square, what], ['got', t, i, what, square],
 * ['save', t, i], ['fell', t, i, by, squares], ['kick', t, i, square], ['thud', t, square], ['hop', t, i, from, to], ['pop', t, i, square], ['land', t, square], ['toss', t, i, square], ['fizz', t, i, square].
 */
export function step(L, S, thumbs, men, balls, slip, ev) {
  const t = ++S.t, s = S.s, n = s.length; let up = 0, on = 0; for (let i = 0; i < n; i++) if (s[i]) { on++; if (!s[i].fell) up++; } const alone = on > 1 && up < 2; // nothing can happen to the last one any more
  for (let c = 0; c < L.N; c++) if (S.f[c] && !--S.f[c]) { S.o[c] = 0; if (S.c[c] === BOX) { const g = L.hid[c]; S.c[c] = g ? ITEM + g - 1 : EMPTY; if (g && ev) ev.push(['show', t, c, g - 1]); } }
  // Time is up: blocks of snow come down, one after the other.
  if (t >= L.end && !alone) { const k = (t - L.end) / L.gap; if (k === Math.floor(k) && k < L.falls.length) { const c = L.falls[k]; for (let j = S.b.length - 1; j >= 0; j--) if (cell(L, S.b[j]) === c) S.b.splice(j, 1); S.c[c] = WALL; S.f[c] = S.o[c] = 0; if (ev) ev.push(['land', t, c]); for (let i = 0; i < n; i++) if (s[i] && !s[i].fell && cell(L, s[i]) === c) out(L, S, i, -1, ev); } }
  for (const q of balls) if (q.at + FLY === t) { const ok = S.c[q.c] !== BOX && S.c[q.c] !== WALL && !L.pillar[q.c] && L.pipe[q.c] < 0 && !bombAt(L, S, q.c); if (ok) S.b.push({ x: q.c % L.W, z: Math.floor(q.c / L.W), by: q.i, fuse: SHORT, reach: 1, kind: SMALL, star: 0, dir: 0, roll: 0 }); if (ev) ev.push([ok ? 'toss' : 'fizz', t, q.i, q.c]); }
  for (let i = 0; i < n; i++) {
    const p = s[i]; if (!p || p.fell) continue; let w = thumbs(i, t); if (w >= DASH) p.ask = 9; else if (p.ask) p.ask--; w &= 1023; p.w = w; if (p.inv) p.inv--; if (p.jam) p.jam--;
    if (p.hop) { p.hop--; if (p.hop === HOP / 2) { const c = L.pipe[cell(L, p)]; p.x = c % L.W; p.z = Math.floor(c / L.W); } if (!p.hop) { p.via = 1; p.m = 0; if (ev) ev.push(['pop', t, i, cell(L, p)]); } continue; }
    // Walking: the way you want; if that is closed the other way you want; and on the ice on and on.
    const help = men[i].assist, d1 = w % 5, d2 = Math.floor(w / 5), ice = L.ice[cell(L, p)], v = speed(p) * (ice ? 1.25 : 1); let d = d1, m = d1 ? go(L, S, p, d1, v, help, d2) : 0;
    if (!m && d1 && p.boots && p.x === Math.floor(p.x) && p.z === Math.floor(p.z)) { const x = p.x + DX[d1], z = p.z + DZ[d1], b = x >= 0 && z >= 0 && x < L.W && z < L.H ? bombAt(L, S, z * L.W + x) : null; if (b && (!b.dir || b.roll === 2) && b.kind !== GIANT && clear(L, S, b, x + DX[d1], z + DZ[d1])) { b.x = x; b.z = z; b.dir = d1; b.roll = 1; if (ev) ev.push(['kick', t, i, z * L.W + x]); } }
    if (!m && d2) { d = d2; m = go(L, S, p, d2, v, help, 0); } if (!m && ice && p.m) { d = p.m; m = go(L, S, p, p.m, v, help, 0); } if (d1) p.d = m ? d : d1; p.m = m ? d : 0;
    let c = cell(L, p); if (L.belt[c]) go(L, S, p, L.belt[c], CARRY, help, 0); c = cell(L, p);
    if (S.c[c] >= ITEM) { const g = S.c[c] - ITEM, k = GIFTS[g]; S.c[c] = EMPTY; p.got++; if (k === 'sprouts') p.jam = STINK; else if (k === 'giant') p.giant = Math.min(3, p.giant + 1); else p[k] = Math.min(MOST[k] || 1, p[k] + 1); if (ev) ev.push(['got', t, i, g, c]); }
    if ((p.ask || p.jam) && lay(L, S, i, p, ev)) p.ask = 0;
    if (L.pipe[c] < 0) p.via = 0; else if (!p.via && S.c[L.pipe[c]] !== WALL && Math.abs(p.x - Math.round(p.x)) + Math.abs(p.z - Math.round(p.z)) < 0.2) { p.x = Math.round(p.x); p.z = Math.round(p.z); p.hop = HOP; if (ev) ev.push(['hop', t, i, c, L.pipe[c]]); }
  }
  for (const b of S.b) {
    const mid = b.x === Math.floor(b.x) && b.z === Math.floor(b.z); if (mid && b.roll === 2) b.dir = b.roll = 0; if (mid && b.dir && !clear(L, S, b, b.x + DX[b.dir], b.z + DZ[b.dir])) { b.dir = b.roll = 0; if (ev) ev.push(['thud', t, cell(L, b)]); }
    if (mid && !b.dir) { const d = L.belt[cell(L, b)]; if (d && clear(L, S, b, b.x + DX[d], b.z + DZ[d])) { b.dir = d; b.roll = 2; } } if (b.dir) { const v = b.roll === 2 ? BELT : KICK; b.x += DX[b.dir] * v; b.z += DZ[b.dir] * v; const c = cell(L, b); if (S.c[c] === WALL || S.c[c] === BOX) { b.x -= DX[b.dir] * v; b.z -= DZ[b.dir] * v; b.x = Math.round(b.x); b.z = Math.round(b.z); b.dir = b.roll = 0; } }
    if (S.f[cell(L, b)] && b.fuse > 4) b.fuse = 4; b.fuse--; // one blast sets off the next
  }
  for (let k = 0; k < S.b.length; k++) { const b = S.b[k]; if (b.fuse > 0) continue; S.b.splice(k--, 1); const c = cell(L, b); if (ev) ev.push(['boom', t, b.by, c, b.reach, b.kind, b.star]); const hit = []; blast(L, S, c, b.reach, b.kind, b.star, (q, box) => hit.push(q, box)); for (let j = 0; j < hit.length; j += 2) if (hit[j + 1]) crack(S, hit[j], b.by, ev); else burn(S, hit[j], b.by, ev); }
  if (!alone) for (let i = 0; i < n; i++) {
    const p = s[i]; if (!p || p.fell || p.hop || p.inv) continue; const c = cell(L, p); if (S.f[c] <= BITE) continue; const own = 1 << i, all = men[i].assist ? S.o[c] & ~own : S.o[c]; if (!all) continue; let by = -1; for (let j = 0; j < n; j++) if (all & ~own & (1 << j)) { by = j; break; }
    if (p.wool) { p.wool = 0; p.inv = SAFE; if (ev) ev.push(['save', t, i]); } else out(L, S, i, by, ev);
  }
  return S;
}
/** Who is still in. */
export const left = (S) => { let n = 0; for (const p of S.s) if (p && !p.fell) n++; return n; };
/** Points for a round: one for everybody who was out before you, and one for everybody you got. */
export const points = (on, S) => on.map((i) => { const at = (p) => p.fell || 1e9; return on.filter((j) => at(S.s[j]) < at(S.s[i]) - 2).length + S.s[i].ko; });
