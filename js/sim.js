// The whole game simulation. No DOM, no three.js, no wall clock.
//
// Every phone runs this same code on the same inputs, so only the players'
// commands travel over the network. That needs bit-identical arithmetic on
// every browser: use + - * / and Math.sqrt / floor / abs / imul here, which are
// exactly specified, and never Math.sin / cos / pow / exp / atan2, which are not.
import { WEAPONS, TIERS } from './weapons.js';
import { TWISTS, JOKES, crackerRound } from './twists.js';
import { HAUNTS, SNOWBALL, PELT_MAX } from './ghosts.js';

export const N = 129;
export const HALF = 52;
export const CELL = (2 * HALF) / (N - 1);
export const DOME_R = 52;
export const DOME_Y = 12;
export const ARENA_R = 46;
export const G = 16;
export const VMAX = 43;
export const DT = 1 / 60;
export const FUEL = 14;
export const MAX_HAND = 6;
export const MAX_PLAYERS = 8;
export const MAX_SHIELD = 60;
export const GIFT_HEAL = 30, GIFT_SHIELD = 30;
// Battle royale: the island loses SHRINK metres of radius per round, down to
// MIN_LAND. SHRINK is well under FUEL, so one drive is enough to get to safety.
export const SHRINK = 5;
export const MIN_LAND = 16;
const EDGE_GAP = 2.2; // tanks park this far from the cliff
const PLUNGE = 35;
const TANK_HIT = 1.7;
const FLOOR = 0.4;
const HMAX = 30;

export const MAPS = {
  hills: 'Pudding Hills',
  peaks: 'Frosty Peaks',
  lake: 'Frozen Lake',
  canyon: 'Sleigh Canyon',
};

// ---------- deterministic maths ----------

/** Sine of an angle in degrees. */
export function dsin(deg) {
  deg = deg - Math.floor(deg / 360) * 360;
  let sign = 1;
  if (deg >= 180) { deg -= 180; sign = -1; }
  if (deg > 90) deg = 180 - deg;
  const x = deg * 0.017453292519943295;
  const x2 = x * x;
  return sign * x * (1 - x2 / 6 * (1 - x2 / 20 * (1 - x2 / 42 * (1 - x2 / 72 * (1 - x2 / 110)))));
}
export const dcos = (deg) => dsin(deg + 90);

function rnd(S) {
  S.rng = (S.rng + 0x6d2b79f5) | 0;
  let t = Math.imul(S.rng ^ (S.rng >>> 15), 1 | S.rng);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (S, arr) => arr[Math.floor(rnd(S) * arr.length)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

// ---------- terrain ----------

function hash2(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z, seed) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const u = smooth(x - ix), v = smooth(z - iz);
  const a = hash2(ix, iz, seed), b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed), d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, z, seed) {
  return vnoise(x, z, seed) * 0.57 + vnoise(x * 2.1, z * 2.1, seed + 7) * 0.29 + vnoise(x * 4.3, z * 4.3, seed + 13) * 0.14;
}

export function makeTerrain(map, seed) {
  const H = new Float32Array(N * N);
  const R = { rng: seed ^ 0x5bd1e995 };
  const mounds = [];
  const count = map === 'lake' ? 5 : 9;
  for (let i = 0; i < count; i++) {
    const a = rnd(R) * 360, d = 6 + rnd(R) * 34;
    mounds.push([d * dsin(a), d * dcos(a), 9 + rnd(R) * 8, 5 + rnd(R) * 9]);
  }
  const turn = rnd(R) * 360, cs = dcos(turn), sn = dsin(turn);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF;
      const r = Math.sqrt(x * x + z * z);
      const f = fbm(x / 21 + 40, z / 21 + 40, seed);
      let bumps = 0;
      if (map === 'hills' || map === 'lake') {
        for (const m of mounds) {
          const dx = x - m[0], dz = z - m[1];
          const q = 1 - (dx * dx + dz * dz) / (m[2] * m[2]);
          if (q > 0) bumps += q * q * m[3];
        }
      }
      let h;
      if (map === 'peaks') {
        const rid = 1 - Math.abs(2 * f - 1);
        h = 1.5 + rid * rid * 11 + f * f * 12;
      } else if (map === 'lake') {
        const shore = smooth((r - 17) / 22);
        h = 1.6 + shore * (3 + f * 13) + bumps * 0.55;
      } else if (map === 'canyon') {
        const u = x * cs + z * sn, w = z * cs - x * sn;
        const bend = (vnoise(u / 17 + 9, 3.5, seed) - 0.5) * 40;
        const wall = smooth((Math.abs(w - bend) - 5) / 9);
        h = 2.2 + wall * (7 + f * 7) + f * 2;
      } else {
        h = 2.5 + f * 4 + bumps;
      }
      const edge = smooth((r - 41) / 10);
      H[j * N + i] = clamp(h * (1 - edge) + 3 * edge, FLOOR, HMAX);
    }
  }
  return H;
}

export function heightAt(H, x, z) {
  const fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * N + i;
  return (H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v;
}
export function gradAt(H, x, z) {
  const e = 0.6;
  return [(heightAt(H, x + e, z) - heightAt(H, x - e, z)) / (2 * e), (heightAt(H, x, z + e) - heightAt(H, x, z - e)) / (2 * e)];
}

/** Runs fn(index, distance²) for every grid point within r of (x, z). */
function eachCell(x, z, r, fn) {
  const i0 = Math.max(0, Math.floor((x - r + HALF) / CELL)), i1 = Math.min(N - 1, Math.floor((x + r + HALF) / CELL) + 1);
  const j0 = Math.max(0, Math.floor((z - r + HALF) / CELL)), j1 = Math.min(N - 1, Math.floor((z + r + HALF) / CELL) + 1);
  for (let j = j0; j <= j1; j++) {
    for (let i = i0; i <= i1; i++) {
      const dx = i * CELL - HALF - x, dz = j * CELL - HALF - z, d2 = dx * dx + dz * dz;
      if (d2 < r * r) fn(j * N + i, d2);
    }
  }
}
function carve(S, x, y, z, r) {
  eachCell(x, z, r, (k, d2) => {
    const bottom = y - Math.sqrt(r * r - d2) * 0.85;
    if (S.H[k] > bottom) S.H[k] = Math.max(FLOOR, bottom);
  });
}
function raise(S, x, z, r, h) {
  eachCell(x, z, r, (k, d2) => { const q = 1 - d2 / (r * r); S.H[k] = Math.min(HMAX, S.H[k] + q * q * h); });
}
function flatten(S, x, z) {
  const h = heightAt(S.H, x, z);
  eachCell(x, z, 5.5, (k, d2) => {
    const w = 1 - smooth((Math.sqrt(d2) - 2.2) / 3.3);
    S.H[k] = S.H[k] * (1 - w) + h * w;
  });
}

// ---------- match setup ----------

/**
 * cfg: { seed, map, mode: 'party'|'last'|'royale', turns: bool, rounds, teams: bool,
 *        roster: [{ id, name, color, hat, team, bot, assist }] }
 */
export function createMatch(cfg) {
  const S = {
    cfg: { seed: cfg.seed | 0, map: cfg.map, mode: cfg.mode, turns: !!cfg.turns, rounds: cfg.rounds, teams: !!cfg.teams, crackers: !!cfg.crackers },
    n: 0, stage: 'move', round: 1, turn: 0, rng: cfg.seed | 0, over: false, land: ARENA_R,
    H: makeTerrain(cfg.map, cfg.seed | 0),
    players: [], crates: [], wind: [0, 0], crateId: 0,
    twist: '', pulled: [], cracker: -1, // this round's surprise rule, those used so far, and when one was last pulled
    events: [], proj: [], queue: [], t: 0, still: 0, since: 0, shooter: -1,
  };
  const roster = cfg.roster.slice(0, MAX_PLAYERS);
  // Teams start on opposite sides of the globe.
  const order = roster.map((_, i) => i);
  if (S.cfg.teams) order.sort((a, b) => (roster[a].team - roster[b].team) || (a - b));
  const base = rnd(S) * 360, spots = [];
  order.forEach((ri, slot) => {
    const a = base + (slot * 360) / roster.length, d = 25 + rnd(S) * 13;
    spots[ri] = [d * dsin(a), d * dcos(a)];
  });
  roster.forEach((r, i) => {
    const p = newPlayer(r);
    S.players.push(p);
    place(S, p, spots[i][0], spots[i][1]);
    for (let c = 0; c < 4; c++) p.hand.push(drawCard(S, p));
  });
  rollWind(S);
  dropCrate(S);
  return S;
}

/** A handicap for younger or newer players: this much more health and damage, in percent. */
export const BOOSTS = [0, 30, 60, 100];

function newPlayer(r) {
  const boost = BOOSTS.includes(r.boost) ? r.boost : 0;
  return {
    boost, max: 100 + boost,
    id: r.id, name: r.name, color: r.color, hat: r.hat, team: r.team | 0, bot: r.bot || null, assist: !!r.assist,
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 45, hull: 0,
    hp: 100 + boost, shield: 0, frozen: false, alive: true, score: 0, kos: 0, out: 0, hand: [], by: -1, haunted: 0,
    st: { self: 0, best: 0, glass: 0, far: 0, crates: 0, haunts: 0 },
  };
}

function place(S, p, x, z) {
  flatten(S, x, z);
  p.x = x; p.z = z; p.y = heightAt(S.H, x, z);
  p.vx = p.vy = p.vz = 0;
  // Face the middle of the globe. A coarse search avoids needing atan2.
  let best = -1e9;
  for (let a = 0; a < 360; a += 5) {
    const s = -x * dsin(a) + z * dcos(a);
    if (s > best) { best = s; p.yaw = a; }
  }
  p.hull = p.yaw;
}

function drawCard(S, p) {
  const u = rnd(S);
  const pool = TIERS[u < 0.52 ? 1 : u < 0.83 ? 2 : u < 0.95 ? 3 : 4];
  let c = pick(S, pool);
  if (p.hand.includes(c)) c = pick(S, pool); // one reroll: fewer duplicates
  return c;
}
function rollWind(S) {
  const a = rnd(S) * 360, w = S.twist === 'gale' ? 15 + Math.floor(rnd(S) * 6) : Math.floor(rnd(S) * 11); // strength 0..10, or 15..20
  S.wind = [dsin(a) * w * 0.3, -dcos(a) * w * 0.3];
}
/** Wind as { deg: compass direction it blows towards, str: 0..10 } for the HUD. */
export function windInfo(S) {
  const [x, z] = S.wind;
  return { deg: (Math.atan2(x, -z) * 180) / Math.PI, str: Math.round(Math.sqrt(x * x + z * z) / 0.3) };
}
function openSpot(S, avoidMin) {
  let best = null, bestD = -1;
  for (let k = 0; k < 14; k++) {
    const a = rnd(S) * 360, d = Math.sqrt(rnd(S)) * Math.min(38, landLimit(S.land) - 2), x = d * dsin(a), z = d * dcos(a);
    let near = 1e9;
    for (const q of S.players) if (q.alive) near = Math.min(near, (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z));
    if (near > bestD) { bestD = near; best = [x, z]; }
    if (avoidMin && near > avoidMin * avoidMin) break;
  }
  return best;
}
function dropCrate(S) {
  const [x, z] = openSpot(S, 8);
  S.crates.push({ id: ++S.crateId, x, z });
}

/** Modes where a knocked-out tank stays out. */
export const knockout = (S) => S.cfg.mode !== 'party';
export const nextLand = (S) => (S.cfg.mode === 'royale' ? Math.max(MIN_LAND, S.land - SHRINK) : S.land);
/** How far from the middle a tank may stand on an island of this radius. */
export const landLimit = (land) => (land >= ARENA_R ? ARENA_R : land - EDGE_GAP);

/** Breaks the rim off the island. */
function shrink(S) {
  const from = S.land;
  S.land = nextLand(S);
  if (S.land < from) {
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = i * CELL - HALF, z = j * CELL - HALF;
      if (x * x + z * z > S.land * S.land) S.H[j * N + i] = FLOOR;
    }
    S.events.push({ e: 'shrink', from, to: S.land });
  }
}
/** Anyone off the island, blasted or left behind, is hurt and hauled back on. */
function rescue(S) {
  const max = landLimit(S.land);
  S.crates = S.crates.filter((c) => c.x * c.x + c.z * c.z < max * max);
  S.players.forEach((p, i) => {
    const r = Math.sqrt(p.x * p.x + p.z * p.z);
    if (!p.alive || r <= max) return;
    const k = (max - 1) / r;
    p.x *= k; p.z *= k; p.y = heightAt(S.H, p.x, p.z);
    S.events.push({ e: 'plunge', i, x: p.x / k, z: p.z / k });
    hurt(S, i, PLUNGE, p.by >= 0 ? p.by : i);
  });
}

/** Who has to give a command now. */
export function activeIds(S) {
  if (S.over) return [];
  if (S.cfg.turns) return [S.players[S.turn].id];
  return S.players.filter((p) => p.alive).map((p) => p.id);
}

// ---------- commands ----------

// Each round has two stages. First everyone drives ('move'); once all have
// parked, positions are fixed and everyone aims ('aim').

const num = (v) => typeof v === 'number' && isFinite(v);
const cents = (v) => Math.round(v * 100) / 100;

/** Rounds a parking spot to the exact values sent over the network. */
export const makeMove = (id, a) => ({ id, x: cents(a.x), z: cents(a.z), hull: Math.round(a.hull || 0) });

/** Rounds a raw aim to the exact values sent over the network. */
export function makeCommand(id, a) {
  return {
    id,
    yaw: Math.round((((a.yaw % 360) + 360) % 360) * 10) / 10,
    pitch: Math.round(clamp(a.pitch, 5, 88) * 10) / 10,
    power: Math.round(clamp(a.power, 5, 100) * 2) / 2,
    w: a.w,
  };
}
/** How far this tank can drive: frozen ones stay put. */
export const fuelOf = (p) => (p.frozen ? 0 : FUEL);

/** Rejects or repairs a move that came from another device. */
export function cleanMove(S, m, id) {
  const p = S.players.find((q) => q.id === id);
  if (!p || !m || !num(m.x) || !num(m.z)) return null;
  let { x, z } = m;
  const dx = x - p.x, dz = z - p.z, d = Math.sqrt(dx * dx + dz * dz);
  const fuel = fuelOf(p);
  if (d > fuel + (fuel && 0.5)) { x = p.x + (dx / d) * fuel; z = p.z + (dz / d) * fuel; }
  return makeMove(id, { x, z, hull: num(m.hull) ? m.hull : p.hull });
}
/** Rejects or repairs a shot that came from another device. */
export function cleanCommand(S, c, id) {
  const p = S.players.find((q) => q.id === id);
  if (!p || !c || ![c.yaw, c.pitch, c.power].every(num)) return null;
  return makeCommand(id, { ...c, w: c.w === 'snowball' || p.hand.includes(c.w) ? c.w : 'snowball' });
}

/** How close a tank must pass to a gift to pick it up. */
export const REACH = 3;
/** A tank drives past a gift: it opens at once, first come first served.
    Phones apply these in the order the host announces them. */
export function grabCrate(S, id, crate) {
  const i = S.players.findIndex((p) => p.id === id), c = S.crates.find((q) => q.id === crate);
  if (i < 0 || !c || S.stage !== 'move' || !S.players[i].alive) return false;
  takeCrate(S, c, i);
  return true;
}
/** Could this player, starting where they did, have driven to that gift? */
export function canReach(S, id, crate) {
  const p = S.players.find((q) => q.id === id), c = S.crates.find((q) => q.id === crate);
  if (!p || !c || !p.alive) return false;
  const dx = c.x - p.x, dz = c.z - p.z, far = fuelOf(p) + REACH + 0.5;
  return dx * dx + dz * dz < far * far;
}

/** Ends the driving stage: parks everyone, then moves on to aiming. */
/** Out for good, but not gone: a ghost can do one bit of mischief a round. */
export const isGhost = (S, p) => knockout(S) && !p.alive && !S.over;

/** Checks what a ghost wants to do. Returns null if it may not. */
export function cleanHaunt(S, c, id) {
  const p = S.players.find((q) => q.id === id), H = c && Object.hasOwn(HAUNTS, c.k) ? HAUNTS[c.k] : null;
  if (!p || !H || !isGhost(S, p) || p.haunted === S.round) return null;
  if (c.k === 'wind') return { id, k: 'wind' };
  const i = S.players.indexOf(p), j = S.players.findIndex((q) => q.id === c.to && q.alive);
  return j < 0 || (H.rivals && !enemies(S, i, j)) ? null : { id, k: c.k, to: c.to };
}
function applyHaunts(S, haunts) {
  const pelted = {};
  for (const h of haunts) {
    const c = cleanHaunt(S, h, h.id);
    if (!c) continue;
    const i = S.players.findIndex((q) => q.id === c.id), j = S.players.findIndex((q) => q.id === c.to), g = S.players[i], p = S.players[j];
    const ev = { e: 'haunt', i, k: c.k, to: j, amt: 0, soak: 0 };
    g.haunted = S.round; g.st.haunts++;
    if (c.k === 'wind') {
      const a = rnd(S) * 360, w = S.twist === 'gale' ? 15 + Math.floor(rnd(S) * 6) : 7 + Math.floor(rnd(S) * 6);
      S.wind = [dsin(a) * w * 0.3, -dcos(a) * w * 0.3];
    } else if (c.k === 'gift') {
      const max = landLimit(S.land) - 2;
      let a = rnd(S) * 360, x = 0, z = 0;
      for (let t = 0; t < 8; t++, a += 45) { const d = 5 + rnd(S) * 2; x = p.x + dsin(a) * d; z = p.z + dcos(a) * d; if (x * x + z * z < max * max) break; }
      const r = Math.sqrt(x * x + z * z);
      if (r > max) { x *= max / r; z *= max / r; }
      S.crates.push({ id: ++S.crateId, x, z });
    } else {
      const n = (pelted[j] = (pelted[j] || 0) + 1);
      const amt = n > PELT_MAX ? 0 : Math.min(SNOWBALL, p.shield + p.hp - 1);
      ev.soak = Math.min(amt, p.shield); ev.amt = amt - ev.soak;
      p.shield -= ev.soak; p.hp -= ev.amt;
    }
    S.events.push(ev);
  }
}

/** Parked tanks stay within the edge. */
function keepOn(S, p) {
  const r = Math.sqrt(p.x * p.x + p.z * p.z), max = landLimit(S.land);
  if (r > max) { p.x *= max / r; p.z *= max / r; }
}
export function applyMoves(S, moves, haunts = []) {
  S.events = []; S.stage = 'aim';
  for (const p of S.players) {
    const m = moves.find((q) => q.id === p.id);
    if (!m || !p.alive) continue;
    p.x = m.x; p.z = m.z; p.hull = m.hull; p.frozen = false; // thawed: only that one drive was lost
    keepOn(S, p);
  }
  // Nudge apart tanks that parked on the same spot.
  for (let pass = 0; pass < 3; pass++) {
    for (let a = 0; a < S.players.length; a++) {
      for (let b = a + 1; b < S.players.length; b++) {
        const p = S.players[a], q = S.players[b];
        if (!p.alive || !q.alive) continue;
        let dx = q.x - p.x, dz = q.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
        if (d >= 3) continue;
        if (d < 0.01) { dx = 1; dz = 0; d = 1; }
        const push = (3 - Math.min(d, 3)) / 2 + 0.01;
        p.x -= (dx / d) * push; p.z -= (dz / d) * push; q.x += (dx / d) * push; q.z += (dz / d) * push;
        keepOn(S, p); keepOn(S, q); // nobody gets pushed off the island by a neighbour
      }
    }
  }
  S.players.forEach((p, i) => {
    if (!p.alive) return;
    p.y = heightAt(S.H, p.x, p.z);
    // Normally already grabbed on the way; this catches tanks nudged onto one.
    for (const c of S.crates.slice()) {
      const dx = c.x - p.x, dz = c.z - p.z;
      if (dx * dx + dz * dz < REACH * REACH) takeCrate(S, c, i);
    }
  });
  applyHaunts(S, haunts);
}

// ---------- resolving a volley ----------

export function startRound(S, cmds) {
  S.events = []; S.proj = []; S.queue = []; S.t = 0; S.rest = []; S.burn = []; S.still = 0; S.since = 0; S.shooter = -1;
  const n = S.players.length;
  for (let k = 0; k < n; k++) {
    const i = (S.n + k) % n, p = S.players[i]; // a different tank fires first each round
    p.by = -1;
    const c = cmds.find((q) => q.id === p.id);
    if (!c || !p.alive) continue;
    p.yaw = c.yaw; p.pitch = c.pitch;
    let w = c.w;
    if (w !== 'snowball') {
      const at = p.hand.indexOf(w);
      if (at < 0) w = 'snowball'; else p.hand.splice(at, 1);
    }
    S.queue.push({ i, w, power: c.power });
  }
}

function takeCrate(S, c, i) {
  const at = S.crates.indexOf(c);
  if (at < 0) return;
  S.crates.splice(at, 1);
  const p = S.players[i], got = [], hp = p.hp, shield = p.shield;
  // Two to four things: a weapon for certain, then any mix.
  const u = rnd(S), n = u < 0.4 ? 2 : u < 0.8 ? 3 : 4;
  for (let k = 0; k < n; k++) {
    const v = rnd(S), room = p.hand.length < MAX_HAND + 2;
    let what = k === 0 || v < 0.4 ? 'card' : v < 0.7 ? 'heal' : 'shield';
    // Swap anything that would be wasted for something useful.
    if (what === 'card' && !room) what = 'heal';
    if (what === 'heal' && p.hp >= p.max) what = 'shield';
    if (what === 'shield' && p.shield >= MAX_SHIELD) what = p.hp < p.max ? 'heal' : 'card';
    if (!p.alive) what = 'card'; // blasted open by someone's last shot
    if (what === 'heal') p.hp = Math.min(p.max, p.hp + GIFT_HEAL);
    else if (what === 'shield') p.shield = Math.min(MAX_SHIELD, p.shield + GIFT_SHIELD);
    else if (room) {
      const c = rnd(S), pool = TIERS[c < 0.5 ? 2 : c < 0.8 ? 3 : 4];
      let card = pick(S, pool);
      for (let t = 0; t < 4 && p.hand.includes(card); t++) card = pick(S, pool);
      p.hand.push(card); got.push(card);
    }
  }
  p.st.crates++;
  S.events.push({ e: 'crate', id: c.id, x: c.x, z: c.z, i, got, heal: p.hp - hp, shield: p.shield - shield });
}

export function muzzle(p, yaw, pitch) {
  const c = dcos(pitch), dx = dsin(yaw) * c, dy = dsin(pitch), dz = -dcos(yaw) * c;
  return [p.x + dx * 2.2, p.y + 1.5 + dy * 2.2, p.z + dz * 2.2, dx, dy, dz];
}

function addProj(S, w, o, x, y, z, vx, vy, vz, wait) {
  S.proj.push({ id: (S.pid = (S.pid | 0) + 1), w, o, x, y, z, vx, vy, vz, age: 0, st: 0, b: 0, glass: 0, wait: wait | 0, x0: x, z0: z });
}

/** Used on yourself: nothing is fired. */
export const onSelf = (W) => W.kind === 'heal' || W.kind === 'shield';

function launch(S, q) {
  const p = S.players[q.i], W = WEAPONS[q.w];
  // Knocked out while waiting to fire? You still get your shot.
  if (!p.alive) { if (onSelf(W)) return; p.y = heightAt(S.H, p.x, p.z); }
  if (W.kind === 'heal') {
    const was = p.hp;
    p.hp = Math.min(p.max, p.hp + W.heal);
    S.events.push({ e: 'heal', i: q.i, w: q.w, amt: p.hp - was });
    return;
  }
  if (W.kind === 'shield') {
    const was = p.shield;
    p.shield = Math.min(MAX_SHIELD, p.shield + W.shield);
    S.events.push({ e: 'shield', i: q.i, w: q.w, amt: p.shield - was });
    return;
  }
  const n = W.sub ? 1 : W.n || 1; // with fragments, n counts those
  for (let k = 0; k < n; k++) {
    const v = (q.power / 100) * VMAX * (1 + (W.line ? (k - (n - 1) / 2) * W.line : 0));
    const yaw = p.yaw + (W.fan ? (k - (n - 1) / 2) * W.fan : 0);
    let [x, y, z, dx, dy, dz] = muzzle(p, yaw, p.pitch);
    if (W.scatter) { dx += (rnd(S) - 0.5) * 2 * W.scatter; dy += (rnd(S) - 0.5) * 2 * W.scatter; dz += (rnd(S) - 0.5) * 2 * W.scatter; }
    addProj(S, q.w, q.i, x, y, z, dx * v, dy * v, dz * v, W.rate ? k * W.rate : 0);
  }
  const m = muzzle(p, p.yaw, p.pitch);
  S.events.push({ e: 'fire', i: q.i, w: q.w, last: !p.alive, x: m[0], y: m[1], z: m[2] });
}

const enemies = (S, a, b) => a !== b && !(S.cfg.teams && S.players[a].team === S.players[b].team);

/** Late rounds of the knockout modes hit harder so matches always end. */
export const suddenDeath = (S) => (knockout(S) && S.round > 8 ? 1 + (S.round - 8) * 0.25 : 1);

/** Damages a tank, shield first. Returns how much it took. */
function hurt(S, i, amount, o, glass = 0) {
  const p = S.players[i];
  if (!p.alive) return 0;
  const boost = o >= 0 && o !== i ? 1 + S.players[o].boost / 100 : 1;
  const amt = Math.round(amount * suddenDeath(S) * boost * (S.twist === 'double' ? 2 : 1));
  if (amt < 1) return 0;
  const soak = Math.min(amt, p.shield), loss = Math.min(amt - soak, p.hp), real = soak + loss;
  p.shield -= soak; p.hp -= loss;
  S.events.push({ e: 'dmg', i, amt: loss, soak, o, glass });
  if (o >= 0) {
    const s = S.players[o];
    if (o === i) s.st.self += real;
    else if (enemies(S, o, i)) { s.score += real; s.st.best = Math.max(s.st.best, real); }
  }
  if (p.hp <= 0) {
    p.alive = false; p.out = S.n;
    if (o >= 0 && enemies(S, o, i)) { S.players[o].score += 50; S.players[o].kos++; }
    S.events.push({ e: 'ko', i, o, x: p.x, y: p.y, z: p.z });
  }
  return real;
}

function boom(S, pr, x, y, z, r, dmg, opt = {}) {
  const o = pr.o, W = WEAPONS[pr.w], dig = opt.dig === undefined ? W.dig : opt.dig, push = (W.push || 1) * (S.twist === 'icy' ? 2.5 : 1);
  let drained = 0;
  if (S.twist === 'wide') r *= 1.5;
  if (dig !== 0) carve(S, x, y, z, r * (dig || 0.9));
  S.events.push({ e: 'boom', x, y, z, r, w: pr.w, o });
  S.players.forEach((p, i) => {
    if (!p.alive || (opt.spare && i === o)) return;
    let dx = p.x - x, dy = p.y + 0.8 - y, dz = p.z - z;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz), reach = r + 1.5;
    if (d >= reach) return;
    const f = d < 1.9 ? 1 : 1 - (0.8 * (d - 1.9)) / (reach - 1.9);
    if (i === o || enemies(S, o, i)) {
      const sh = S.players[o];
      if (i !== o) {
        const fx = x - pr.x0, fz = z - pr.z0;
        sh.st.far = Math.max(sh.st.far, Math.round(Math.sqrt(fx * fx + fz * fz)));
        sh.st.glass = Math.max(sh.st.glass, pr.glass);
        p.by = o;
      }
      const took = hurt(S, i, dmg * f * (i === o ? 0.5 : 1), o, pr.glass);
      if (W.drain && i !== o) drained += took * W.drain;
      if (W.freeze && p.alive && !p.frozen) { p.frozen = true; S.events.push({ e: 'freeze', i, x: p.x, y: p.y, z: p.z }); }
    }
    const k = ((3 + r * 0.9) * f * push) / Math.max(d, 0.6);
    p.vx += dx * k; p.vz += dz * k; p.vy += (3 + r * 0.5) * f * Math.min(push, 1.3); S.rest[S.players.indexOf(p)] = null;
  });
  const sh = S.players[o];
  if (drained >= 1 && sh.alive && sh.hp < sh.max) {
    const was = sh.hp;
    sh.hp = Math.min(sh.max, sh.hp + Math.round(drained));
    S.events.push({ e: 'drain', i: o, amt: sh.hp - was, x, y, z });
  }
  for (const c of S.crates.slice()) {
    const dx = c.x - x, dz = c.z - z, dy = heightAt(S.H, c.x, c.z) - y;
    if (dx * dx + dz * dz + dy * dy < (r + 1) * (r + 1)) takeCrate(S, c, o);
  }
}

/** Index of the living tank nearest to a point that `ok` accepts, or -1. */
function nearest(S, x, z, max, ok) {
  let best = -1, bd = max * max;
  S.players.forEach((q, i) => {
    if (!q.alive || !ok(i)) return;
    const d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z);
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}
const nearestEnemy = (S, o, x, z) => S.players[nearest(S, x, z, 1e4, (i) => enemies(S, o, i))] || null;

/** How high up something can start falling, just inside the glass. */
const skyAt = (x, z) => Math.min(46, DOME_Y + Math.sqrt(Math.max((DOME_R - 3) * (DOME_R - 3) - x * x - z * z, 9)));

/** Adds one of a weapon's fragments, credited to the same shot. */
function addSub(S, b, W, x, y, z, vx, vy, vz, wait) {
  addProj(S, W.sub, b.o, x, y, z, vx, vy, vz, wait);
  const c = S.proj[S.proj.length - 1];
  c.x0 = b.x0; c.z0 = b.z0; c.age = 30; c.glass = b.glass;
  return c;
}

/** Bounces a body off the inside of the glass. Returns true if it touched. */
function glassBounce(b, keep) {
  const R = DOME_R - 0.6, dx = b.x, dy = b.y - DOME_Y, dz = b.z, d2 = dx * dx + dy * dy + dz * dz;
  if (d2 <= R * R) return false;
  const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, nz = dz / d, vn = b.vx * nx + b.vy * ny + b.vz * nz;
  b.x = nx * R; b.y = DOME_Y + ny * R; b.z = nz * R;
  if (vn <= 0) return false;
  b.vx = (b.vx - 2 * vn * nx) * keep; b.vy = (b.vy - 2 * vn * ny) * keep; b.vz = (b.vz - 2 * vn * nz) * keep;
  return true;
}

const gravity = (S) => (S.twist === 'moon' ? G * 0.6 : G);

function fly(S, b, W) {
  const wind = W.wind === undefined ? 1 : W.wind;
  // Grandma's fruitcake is too heavy even for the moon.
  b.vy -= (W.kind === 'smasher' ? G : gravity(S)) * (W.g === undefined ? 1 : W.g) * DT;
  b.vx += S.wind[0] * wind * DT; b.vz += S.wind[1] * wind * DT;
  if (W.curve) {
    const l = Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1, ax = (-b.vz / l) * W.curve, az = (b.vx / l) * W.curve;
    b.vx += ax * DT; b.vz += az * DT;
  }
  b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
}

function hitTank(S, b) {
  for (let i = 0; i < S.players.length; i++) {
    const p = S.players[i];
    if (!p.alive || (i === b.o && b.age < 30)) continue;
    const dx = p.x - b.x, dy = p.y + 0.9 - b.y, dz = p.z - b.z;
    if (dx * dx + dy * dy + dz * dz < TANK_HIT * TANK_HIT) return i;
  }
  return -1;
}

/** Advances one projectile. Returns false when it is finished. */
function stepProj(S, b) {
  const W = WEAPONS[b.w];
  if (b.wait > 0) {
    if (--b.wait === 0 && W.rate) S.events.push({ e: 'pop', i: b.o, x: b.x, y: b.y, z: b.z });
    return true;
  }
  b.age++;
  if (b.age > 60 * 12) { boom(S, b, b.x, b.y, b.z, W.r, W.dmg); return false; }

  if (W.kind === 'vortex' && b.st === 1) {
    for (const p of S.players) {
      if (!p.alive) continue;
      const dx = b.x - p.x, dz = b.z - p.z, d = Math.sqrt(dx * dx + dz * dz);
      if (d < 15 && d > 0.8) { p.vx += (dx / d) * 46 * DT; p.vz += (dz / d) * 46 * DT; if (p.vy < 1.5) p.vy += 20 * DT; S.rest[S.players.indexOf(p)] = null; }
    }
    if (++b.b < 80) return true;
    boom(S, b, b.x, b.y, b.z, W.r, W.dmg);
    return false;
  }

  if (W.kind === 'fuse' && b.st === 1) {
    b.y = heightAt(S.H, b.x, b.z) + 0.7;
    if (++b.b < W.fuse) return true;
    boom(S, b, b.x, b.y, b.z, W.r, W.dmg);
    return false;
  }

  if (W.kind === 'train' && b.st === 1) {
    const s = Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1;
    b.vx *= W.speed / s; b.vz *= W.speed / s; b.vy = 0;
    b.x += b.vx * DT; b.z += b.vz * DT; b.y = heightAt(S.H, b.x, b.z) + 0.7;
    if (glassBounce(b, 1)) S.events.push({ e: 'glass', x: b.x, y: b.y, z: b.z });
    if (hitTank(S, b) >= 0 || ++b.b > W.life) { boom(S, b, b.x, b.y, b.z, W.r, W.dmg); return false; }
    return true;
  }

  if (W.kind === 'flame') {
    const [gx, gz] = gradAt(S.H, b.x, b.z);
    b.vx = (b.vx - gx * G * 0.5 * DT) * 0.95; b.vz = (b.vz - gz * G * 0.5 * DT) * 0.95;
    b.x += b.vx * DT; b.z += b.vz * DT; b.y = heightAt(S.H, b.x, b.z) + 0.4;
    if (++b.b % 12 === 0) S.players.forEach((p, i) => {
      // Standing in several flames burns no faster than standing in one.
      if (!p.alive || S.burn[i] === S.t || !(i === b.o || enemies(S, b.o, i))) return;
      const dx = p.x - b.x, dy = p.y + 0.4 - b.y, dz = p.z - b.z;
      if (dx * dx + dz * dz > 5.3 || dy * dy > 6) return;
      S.burn[i] = S.t;
      if (i !== b.o) p.by = b.o;
      hurt(S, i, i === b.o ? W.burn / 2 : W.burn, b.o);
    });
    return b.b < W.life;
  }

  if (W.kind === 'roller' && b.st === 1) {
    const [gx, gz] = gradAt(S.H, b.x, b.z);
    b.vx = (b.vx - gx * G * 0.8 * DT) * 0.994; b.vz = (b.vz - gz * G * 0.8 * DT) * 0.994;
    const s = Math.sqrt(b.vx * b.vx + b.vz * b.vz);
    if (s > 26) { b.vx *= 26 / s; b.vz *= 26 / s; }
    const before = b.y;
    b.x += b.vx * DT; b.z += b.vz * DT;
    b.y = heightAt(S.H, b.x, b.z) + 0.6;
    if (b.y < before - 0.5) { b.y = before; b.vy = 0; b.st = 0; return true; } // rolled off a ledge
    b.vy = 0;
    if (glassBounce(b, 0.8)) S.events.push({ e: 'glass', x: b.x, y: b.y, z: b.z });
    b.b++;
    if (hitTank(S, b) >= 0 || s < 1.2 || b.b > 300) { boom(S, b, b.x, b.y, b.z, W.r, W.dmg); return false; }
    return true;
  }

  if (W.kind === 'digger' && b.st === 1) {
    b.vy -= 3 * DT;
    b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT;
    if (b.b % 6 === 0) S.events.push({ e: 'dig', x: b.x, y: heightAt(S.H, b.x, b.z), z: b.z });
    b.b++;
    let near = false;
    S.players.forEach((p, i) => {
      if (!p.alive || !(i === b.o || enemies(S, b.o, i))) return;
      const dx = p.x - b.x, dy = p.y + 0.8 - b.y, dz = p.z - b.z;
      if (dx * dx + dy * dy + dz * dz < 6.5) near = true;
    });
    const out = b.b > 8 && b.y > heightAt(S.H, b.x, b.z);
    if (near || out || b.b > 55 || b.y < 1) { boom(S, b, b.x, b.y, b.z, W.r, W.dmg); return false; }
    return true;
  }

  if (W.kind === 'homing' && b.vy < 2) {
    const q = nearestEnemy(S, b.o, b.x, b.z);
    if (q) {
      const dx = q.x - b.x, dy = q.y + 0.8 - b.y, dz = q.z - b.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < 26) {
        b.vx += ((dx / d) * 24 - b.vx) * 3.2 * DT; b.vy += ((dy / d) * 24 - b.vy) * 3.2 * DT; b.vz += ((dz / d) * 24 - b.vz) * 3.2 * DT;
      }
    }
  }

  fly(S, b, W);

  if (W.kind === 'cluster' && b.vy <= 0 && b.age > 10) {
    S.events.push({ e: 'split', x: b.x, y: b.y, z: b.z, w: b.w });
    for (let k = 0; k < W.n; k++) {
      const a = (k * 360) / W.n + rnd(S) * 30, s = k === 0 ? 0 : 2.2 + rnd(S) * 3;
      addSub(S, b, W, b.x, b.y, b.z, b.vx + dsin(a) * s, rnd(S) * 3, b.vz + dcos(a) * s);
    }
    return false;
  }
  if (W.kind === 'dropper' && b.vy < 0 && b.b < W.n && b.age % 8 === 0) {
    b.b++;
    addSub(S, b, W, b.x, b.y - 0.8, b.z, b.vx * 0.5, -1, b.vz * 0.5);
    S.events.push({ e: 'lay', x: b.x, y: b.y, z: b.z });
  }

  if (glassBounce(b, 0.88)) {
    b.glass++;
    S.events.push({ e: 'glass', x: b.x, y: b.y, z: b.z });
    if (b.glass > (W.maxGlass || 3)) { boom(S, b, b.x, b.y, b.z, W.r || 2, W.dmg); return false; }
  }

  const tank = hitTank(S, b), ground = heightAt(S.H, b.x, b.z);
  if (tank < 0 && b.y > ground) return true;

  switch (W.kind) {
    case 'train':
    case 'roller':
      if (tank >= 0) break;
      b.st = 1; b.y = ground + 0.6; b.vx *= 0.75; b.vz *= 0.75;
      S.events.push({ e: 'thud', x: b.x, y: b.y, z: b.z });
      return true;
    case 'digger':
      if (tank >= 0) break;
      { const s = Math.sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz) || 1; b.vx *= 17 / s; b.vy *= 12 / s; b.vz *= 17 / s; }
      b.st = 1; b.b = 0;
      return true;
    case 'bouncer': {
      const [gx, gz] = gradAt(S.H, b.x, b.z);
      boom(S, b, b.x, b.y, b.z, W.r, W.dmg, { dig: 0.55 });
      if (++b.b >= W.bounces) return false;
      const l = Math.sqrt(gx * gx + gz * gz + 1), nx = -gx / l, ny = 1 / l, nz = -gz / l;
      const vn = b.vx * nx + b.vy * ny + b.vz * nz;
      if (vn < 0) { b.vx -= 1.75 * vn * nx; b.vy -= 1.75 * vn * ny; b.vz -= 1.75 * vn * nz; }
      b.vy = clamp(b.vy, 8, 15); b.y = Math.max(b.y, ground) + 0.4; b.age = 30;
      return true;
    }
    case 'mound':
      raise(S, b.x, b.z, W.r, 7.5);
      boom(S, b, b.x, b.y, b.z, 3.5, W.dmg, { dig: 0 });
      S.events.push({ e: 'mound', x: b.x, y: b.y, z: b.z });
      return false;
    case 'wall': {
      const l = Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1, ux = b.vx / l, uz = b.vz / l;
      for (let k = -3; k <= 3; k++) raise(S, b.x - uz * k * 2.1, b.z + ux * k * 2.1, 2.9, 4.6);
      boom(S, b, b.x, b.y, b.z, W.r, W.dmg, { dig: 0 });
      S.events.push({ e: 'mound', x: b.x, y: b.y, z: b.z });
      return false;
    }
    case 'fuse':
      b.st = 1; b.b = 0; b.vx = b.vy = b.vz = 0;
      S.events.push({ e: 'hush', x: b.x, y: b.y, z: b.z });
      return true;
    case 'smasher':
      boom(S, b, b.x, b.y, b.z, W.r, W.dmg);
      if (++b.b >= W.hops) return false;
      b.vx = b.vz = 0; b.vy = 6.5; b.y += 0.5;
      return true;
    case 'stampede': {
      boom(S, b, b.x, b.y, b.z, W.r, W.dmg);
      const l = Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1, ux = b.vx / l, uz = b.vz / l;
      for (let k = 0; k < W.n; k++) {
        const side = (k - (W.n - 1) / 2) * 2.8, back = 5 + rnd(S) * 3, x = b.x - ux * back - uz * side, z = b.z - uz * back + ux * side;
        if (x * x + z * z < 46 * 46) addSub(S, b, W, x, heightAt(S.H, x, z) + 0.7, z, ux, 0, uz).st = 1;
      }
      S.events.push({ e: 'gallop', x: b.x, y: b.y, z: b.z });
      return false;
    }
    case 'judge': {
      S.events.push({ e: 'flare', x: b.x, y: b.y, z: b.z });
      let k = 0;
      S.players.forEach((q, i) => {
        if (!q.alive || !enemies(S, b.o, i)) return;
        for (let j = 0; j < W.n; j++) addSub(S, b, W, q.x + (rnd(S) - 0.5) * 4, skyAt(q.x, q.z), q.z + (rnd(S) - 0.5) * 4, 0, -16, 0, 25 + k++ * 16);
      });
      return false;
    }
    case 'spill':
    case 'fire': {
      const hot = W.kind === 'fire';
      boom(S, b, b.x, b.y, b.z, W.r, W.dmg);
      for (let k = 0; k < W.n; k++) {
        const a = (k * 360) / W.n + rnd(S) * 30, s = hot ? (k ? 5 + rnd(S) * 6 : 0) : 6 + rnd(S) * 3;
        const c = addSub(S, b, W, b.x, heightAt(S.H, b.x, b.z) + 0.6, b.z, b.vx * 0.2 + dsin(a) * s, 0, b.vz * 0.2 + dcos(a) * s);
        if (W.toss) c.vy = W.toss + rnd(S) * 3; else c.st = 1;
      }
      return false;
    }
    case 'hopper': {
      const q = tank < 0 && b.b < W.hops ? nearestEnemy(S, b.o, b.x, b.z) : null;
      if (!q) break;
      const dx = q.x - b.x, dz = q.z - b.z, d = Math.sqrt(dx * dx + dz * dz), up = 8.5;
      if (d < 2.2) break;
      const v = Math.min(d, W.leap) / ((2 * up) / gravity(S));
      b.b++; b.vx = (dx / d) * v; b.vz = (dz / d) * v; b.vy = up; b.y = Math.max(b.y, ground) + 0.4; b.age = 30;
      S.events.push({ e: 'leap', x: b.x, y: b.y, z: b.z });
      return true;
    }
    case 'zap': {
      boom(S, b, b.x, b.y, b.z, W.r, W.dmg);
      let x = b.x, y = b.y + 0.5, z = b.z;
      const hit = [];
      for (const dmg of W.chain) {
        const i = nearest(S, x, z, W.reach, (k) => enemies(S, b.o, k) && !hit.includes(k)), q = S.players[i];
        if (!q) break;
        hit.push(i); q.by = b.o;
        S.events.push({ e: 'zap', x, y, z, x2: q.x, y2: q.y + 1, z2: q.z });
        hurt(S, i, dmg, b.o, b.glass);
        x = q.x; y = q.y + 1; z = q.z;
      }
      return false;
    }
    case 'swap': {
      const me = S.players[b.o], j = nearest(S, b.x, b.z, W.reach, (k) => k !== b.o), q = S.players[j];
      if (!me.alive || !q) break;
      S.events.push({ e: 'swap', i: b.o, j, x: me.x, y: me.y, z: me.z, x2: q.x, y2: q.y, z2: q.z });
      const [x, z] = [me.x, me.z];
      me.x = q.x; me.z = q.z; q.x = x; q.z = z;
      for (const k of [b.o, j]) { const p = S.players[k]; p.y = heightAt(S.H, p.x, p.z) + 0.6; p.vx = p.vy = p.vz = 0; S.rest[k] = null; }
      if (enemies(S, b.o, j)) { q.by = b.o; hurt(S, j, W.dmg, b.o, b.glass); }
      return false;
    }
    case 'vortex':
      b.st = 1; b.b = 0; b.y = Math.max(b.y, ground) + 1.2; b.vx = b.vy = b.vz = 0;
      S.events.push({ e: 'vortex', x: b.x, y: b.y, z: b.z });
      return true;
    case 'teleport': {
      const p = S.players[b.o];
      if (p.alive) {
        S.events.push({ e: 'hop', x: p.x, y: p.y, z: p.z, x2: b.x, y2: b.y, z2: b.z, i: b.o });
        boom(S, b, b.x, b.y, b.z, W.r, W.dmg, { dig: 0, spare: true });
        const r = Math.sqrt(b.x * b.x + b.z * b.z), k = r > ARENA_R ? ARENA_R / r : 1;
        p.x = b.x * k; p.z = b.z * k; p.y = heightAt(S.H, p.x, p.z) + 1; p.vx = p.vz = 0; p.vy = 2;
      }
      return false;
    }
    case 'strike': {
      const l = Math.sqrt(b.vx * b.vx + b.vz * b.vz) || 1, ux = b.vx / l, uz = b.vz / l;
      S.events.push({ e: 'flare', x: b.x, y: b.y, z: b.z });
      for (let k = 0; k < W.n; k++) {
        const off = (k - (W.n - 1) / 2) * 2.7, side = (rnd(S) - 0.5) * 3;
        let x = b.x + ux * off - uz * side, z = b.z + uz * off + ux * side;
        if (W.wide) { const a = rnd(S) * 360, d = Math.sqrt(rnd(S)) * W.wide; x = b.x + dsin(a) * d; z = b.z + dcos(a) * d; }
        if (W.all) { const a = rnd(S) * 360, d = Math.sqrt(rnd(S)) * (S.land - 1); x = dsin(a) * d; z = dcos(a) * d; }
        addSub(S, b, W, x, skyAt(x, z), z, 0, -16, 0, 25 + k * (W.all ? 5 : W.wide ? 6 : 9));
      }
      return false;
    }
  }
  boom(S, b, b.x, b.y, b.z, W.r, W.dmg + (W.glassDmg || 0) * b.glass);
  return false;
}

/** Tanks slide, fly and fall when hit. Returns true while any is moving. */
function stepTanks(S) {
  let moving = false;
  S.players.forEach((p, i) => {
    if (!p.alive) return;
    const ground = heightAt(S.H, p.x, p.z);
    let move = false;
    if (p.y > ground + 0.03 || p.vy > 0) {
      move = true;
      p.vy -= gravity(S) * DT;
      p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT;
      wall(p);
      const h = heightAt(S.H, p.x, p.z);
      if (p.y <= h) {
        const hit = -p.vy;
        p.y = h; p.vy = 0;
        if (hit > 11) hurt(S, i, (hit - 11) * 2.2, p.by >= 0 ? p.by : i);
      }
    } else {
      p.y = ground; p.vy = 0;
      const [gx, gz] = gradAt(S.H, p.x, p.z), slope = gx * gx + gz * gz;
      if (slope > 1.7) { p.vx -= gx * 9 * DT; p.vz -= gz * 9 * DT; } // too steep to hold
      p.vx *= 0.9; p.vz *= 0.9;
      const s = p.vx * p.vx + p.vz * p.vz;
      if (s > 0.09) { move = true; p.x += p.vx * DT; p.z += p.vz * DT; wall(p); const h = heightAt(S.H, p.x, p.z); if (h > p.y) p.y = h; }
      else { p.vx = p.vz = 0; }
    }
    // A steep edge can push a tank against the glass, which pushes it back, for
    // ever. One that has jittered on the same spot for a while is parked.
    const a = S.rest[i];
    if (!move) { if (a && ++a.calm > 20) S.rest[i] = null; return; } // jitter often pauses for a tick
    if (!a || p.y - ground > 0.3 || (p.x - a.x) * (p.x - a.x) + (p.y - a.y) * (p.y - a.y) + (p.z - a.z) * (p.z - a.z) > 0.09) S.rest[i] = { x: p.x, y: p.y, z: p.z, t: S.t, calm: 0 };
    else if (S.t - a.t > 45) { p.vx = p.vy = p.vz = 0; p.y = heightAt(S.H, p.x, p.z); return; }
    if (S.rest[i]) S.rest[i].calm = 0;
    moving = true;
  });
  return moving;
}
function wall(p) {
  const r = Math.sqrt(p.x * p.x + p.z * p.z);
  if (r <= ARENA_R) return;
  const nx = p.x / r, nz = p.z / r, vn = p.vx * nx + p.vz * nz;
  p.x = nx * ARENA_R; p.z = nz * ARENA_R;
  if (vn > 0) { p.vx -= 1.5 * vn * nx; p.vz -= 1.5 * vn * nz; }
}

const LEAD = 35; // ticks before the first shot
const GAP = 68; // calm ticks between one shot landing and the next firing
const SHOT_MAX = 60 * 14; // no single shot may hold everyone up longer than this

/** One 1/60 s tick. Shots play out strictly one after another: the next tank
    fires once the last shell is spent and every tank has come to rest.
    Returns false when all are done. */
export function stepRound(S) {
  S.t++; S.since++;
  const now = S.proj, keep = [];
  S.proj = [];
  for (const b of now) if (stepProj(S, b)) keep.push(b);
  S.proj = keep.concat(S.proj);
  let busy = stepTanks(S) || S.proj.length > 0;
  if (busy && S.since > SHOT_MAX) { S.proj = []; busy = false; }
  if (busy) { S.still = 0; return true; }
  S.still++;
  if (!S.queue.length) return S.still < 35;
  if (S.still >= (S.shooter < 0 ? LEAD : GAP)) {
    const q = S.queue.shift();
    S.shooter = q.i; S.still = 0; S.since = 0;
    launch(S, q);
  }
  return true;
}

/** Bookkeeping between volleys: respawns, cards, wind, whose turn, winner. */
/** A cracker goes off: a joke, and a rule not seen before in this match. */
export function pullCracker(S, twist) {
  let left = Object.keys(TWISTS).filter((k) => !S.pulled.includes(k));
  if (!left.length) { S.pulled = []; left = Object.keys(TWISTS); }
  S.twist = twist || pick(S, left);
  S.pulled.push(S.twist);
  S.cracker = S.n;
  const here = S.players.filter((p) => p.alive);
  if (S.twist === 'shields') for (const p of here) p.shield = Math.min(MAX_SHIELD, p.shield + 40);
  else if (S.twist === 'cocoa') for (const p of here) p.hp = p.max;
  else if (S.twist === 'overkill') for (const p of here) p.hand.push(pick(S, TIERS[4]));
  else if (S.twist === 'gifts') for (let k = 0; k < 4; k++) dropCrate(S);
  else if (S.twist === 'parcel') {
    const hands = here.map((p) => p.hand);
    here.forEach((p, i) => { p.hand = hands[(i + here.length - 1) % here.length]; });
  }
  S.events.push({ e: 'cracker', twist: S.twist, joke: Math.floor(rnd(S) * JOKES.length) });
}

export function finishRound(S, joins = []) {
  S.proj = []; S.queue = []; S.n++; S.stage = 'move';
  for (const p of S.players) { p.vx = p.vy = p.vz = 0; if (p.alive) p.y = heightAt(S.H, p.x, p.z); }

  let wrapped = true;
  if (S.cfg.turns) {
    const from = S.turn, k = S.players.length;
    wrapped = false;
    for (let s = 1; s <= k; s++) {
      const i = (from + s) % k;
      if (i <= from && (from + s) >= k) wrapped = true;
      if (S.players[i].alive || S.cfg.mode === 'party') { S.turn = i; break; }
    }
  }
  if (wrapped) { S.round++; S.twist = ''; }
  if (S.cfg.mode === 'royale') {
    if (wrapped) shrink(S);
    rescue(S);
    // In turn order, the next player may just have been knocked out.
    if (S.cfg.turns) for (let s = 0; s < S.players.length && !S.players[S.turn].alive; s++) S.turn = (S.turn + 1) % S.players.length;
  }

  if (knockout(S)) {
    const alive = S.players.filter((p) => p.alive);
    const sides = new Set(alive.map((p) => (S.cfg.teams ? 't' + p.team : p.id)));
    if (sides.size <= 1) S.over = true;
  } else if (S.round > S.cfg.rounds) S.over = true;
  if (S.over) { S.round = Math.min(S.round, Math.max(S.cfg.rounds, 1)); return; }

  for (const j of joins) {
    if (S.players.length >= MAX_PLAYERS || S.players.some((p) => p.id === j.id)) continue;
    const p = newPlayer(j);
    p.alive = false;
    for (let c = 0; c < 4; c++) p.hand.push(drawCard(S, p));
    S.players.push(p);
  }
  if (S.cfg.mode === 'party') {
    for (const p of S.players) {
      if (p.alive) continue;
      const [x, z] = openSpot(S, 0);
      p.alive = true; p.hp = p.max; p.shield = 0; p.frozen = false;
      place(S, p, x, z);
      for (const q of S.players) if (q.alive) q.y = heightAt(S.H, q.x, q.z);
    }
  }
  if (wrapped) {
    for (const p of S.players) if (p.hand.length < MAX_HAND) p.hand.push(drawCard(S, p));
    if (S.crates.length < 3) dropCrate(S);
    if (S.cfg.crackers && crackerRound(S.round)) pullCracker(S);
  }
  rollWind(S);
}

/** Resolves a whole volley at once, after applyMoves(). Returns how many ticks it took. */
export function runRound(S, cmds, joins, watch) {
  startRound(S, cmds);
  for (let more = true; more;) { more = stepRound(S); if (watch) watch(S); S.events.length = 0; }
  finishRound(S, joins);
  S.events.length = 0;
  return S.t;
}

/** In knockout modes, outlasting someone always beats outscoring them. */
const survival = (S, p) => (knockout(S) ? (p.alive ? 1e12 : p.out * 1e6) : 0);

/** Final placings: [{ i, score, place }] or teams [{ team, score }]. */
export function standings(S) {
  return S.players
    .map((p, i) => ({ i, p, key: survival(S, p) + p.score }))
    .sort((a, b) => b.key - a.key || a.i - b.i);
}
export function winner(S) {
  if (S.cfg.teams) {
    const sum = [0, 0], top = [0, 0];
    for (const p of S.players) { sum[p.team] += p.score; top[p.team] = Math.max(top[p.team], survival(S, p)); }
    sum[0] += top[0]; sum[1] += top[1];
    return sum[0] === sum[1] ? { draw: true } : { team: sum[0] > sum[1] ? 0 : 1 };
  }
  const s = standings(S);
  if (s.length > 1 && s[0].key === s[1].key) return { draw: true };
  return { i: s[0].i };
}
/** The final placings as the Family Cup wants them; see cup.js. */
export function result(S, star) {
  const w = winner(S);
  return { rows: standings(S).map(({ p, key }) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: p.team, key })), teams: !S.cfg.teams ? null : w.draw ? 'draw' : w.team, star };
}

// ---------- aiming help ----------

/** Path of a plain shell with this aim: flat [x,y,z,...] points every `every` ticks. */
export function tracePath(S, p, aim, w, maxTicks, every = 3) {
  const W = WEAPONS[w] || WEAPONS.snowball;
  const v = (aim.power / 100) * VMAX;
  const m = muzzle(p, aim.yaw, aim.pitch);
  const b = { x: m[0], y: m[1], z: m[2], vx: m[3] * v, vy: m[4] * v, vz: m[5] * v };
  const pts = [b.x, b.y, b.z];
  let glass = 0, landed = false;
  for (let t = 1; t <= maxTicks; t++) {
    fly(S, b, W);
    if (glassBounce(b, 0.88) && ++glass > (W.maxGlass || 3)) { landed = true; break; }
    if (b.y <= heightAt(S.H, b.x, b.z)) { landed = true; break; }
    if (t % every === 0) pts.push(b.x, b.y, b.z);
  }
  pts.push(b.x, b.y, b.z);
  return { pts, landed, x: b.x, y: b.y, z: b.z, glass };
}

/** The start of a shot, for the aiming line. It always stops well before the
    end: working out where the shell comes down is up to the player. */
export function aimHint(S, p, aim, w, more) {
  const { pts } = tracePath(S, p, aim, w, 700), n = pts.length / 3;
  return pts.slice(0, 3 * Math.max(2, Math.floor(Math.min(n * 0.6, more ? n : 17))));
}

// ---------- snapshots ----------

export function saveState(S) {
  const bytes = new Uint8Array(S.H.buffer, S.H.byteOffset, S.H.byteLength);
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  return JSON.stringify({ ...S, H: btoa(s), events: [], proj: [], queue: [], rest: [], burn: [] });
}
export function loadState(str) {
  const S = JSON.parse(str), bin = atob(S.H), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  S.H = new Float32Array(bytes.buffer);
  return S;
}
/** Short fingerprint: phones compare it after each volley to catch a mismatch. */
export function hashState(S) {
  const f = new Float64Array(1), u = new Uint32Array(f.buffer);
  let h = 2166136261;
  const add = (v) => { f[0] = v + 0; h = Math.imul(h ^ u[0], 16777619); h = Math.imul(h ^ u[1], 16777619); };
  add(S.rng); add(S.round); add(S.land);
  for (const p of S.players) { add(p.x); add(p.y); add(p.z); add(p.hp); add(p.shield); add(p.frozen ? 1 : 0); add(p.score); add(p.hand.length); }
  for (let k = 0; k < S.H.length; k += 3) add(S.H[k]);
  return h >>> 0;
}
