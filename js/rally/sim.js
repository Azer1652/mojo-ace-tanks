// Sleigh Rally: how a sleigh drives, bumps, shoots and falls to pieces, and how an elf does
// all that. No DOM, no three.js. As in the kart race, whoever drives a sleigh decides what
// happens to it: a phone for its own, the host's device for the elves. That way nobody is
// hit by something that was nowhere near them on their own screen.
import { DT, BITS, speed, pack } from '../race/car.js';
import { addTrack, locate, spot, along, lapped, onIce, crossing, wrap, VERGE, WALL } from '../race/track.js';

export const TOP = 23; // m/s. Seen from above, that is fast
const PULL = 19, TURN = 3.1, PRESS = 0.55 /* how much of that a button gives: it is all or nothing, and with more of it people with slow thumbs go round in circles */, GRIP = 5.2, SNOW = 0.62;
export const FULL = 100; // health
export const BALLS = 8; // snowballs in the back of a sleigh
const REFILL = 2.6, GAP = 0.2; // seconds until there is a new one; between two throws
const BURN = 1.35, GLOW = 11; // seconds that a full tank lasts, and that it takes to fill up by itself
export const LIGHT = 0.15; // there has to be this much in the tank before the boost lights at all: otherwise it only coughs
export const OUT = 2.1, SAFE = 2.6; // seconds in pieces, and then that nobody can touch you

/** The tracks. Long straights up and down, because a phone is higher than it is wide: that way you see what is coming. */
export const YARDS = {
  yard: {
    name: 'Toy Yard', look: 'dusk', wide: 8,
    at: [[-52, 44, 0], [-52, 0, 0], [-50, -44, 0], [-28, -74, 0], [2, -62, 0], [10, -28, 0], [16, 4, 0], [40, 14, 0], [58, -8, 0], [70, -40, 0], [98, -44, 0], [106, -10, 0], [100, 34, 0], [72, 60, 0], [36, 62, 0], [4, 56, 0], [-18, 78, 0], [-42, 74, 0]],
    pads: [[0.13, 0], [0.62, 0]], ice: [[0.81, 0.87]], gifts: [0.07, 0.29, 0.52, 0.74],
  },
  harbour: {
    name: 'Frozen Harbour', look: 'moon', wide: 8.4,
    at: [[72, 52, 0], [72, 6, 0], [70, -42, 0], [46, -70, 0], [18, -56, 0], [14, -18, 0], [8, 20, 0], [-18, 36, 0], [-38, 14, 0], [-38, -28, 0], [-52, -66, 0], [-84, -72, 0], [-104, -44, 0], [-104, 2, 0], [-98, 44, 0], [-70, 70, 0], [-34, 76, 0], [0, 70, 0], [26, 84, 0], [56, 82, 0]],
    pads: [[0.08, 0], [0.7, 0]], ice: [[0.15, 0.2], [0.34, 0.4], [0.55, 0.6]], gifts: [0.05, 0.28, 0.48, 0.8],
    movers: [[0.115, 'penguin', 5.5, 7, 0], [0.655, 'penguin', 5.5, 6, 0.4]],
  },
  street: {
    name: 'Market Street', look: 'night', wide: 7.8,
    at: [[-79, 70, 0], [-79, 26, 0], [-79, -18, 0], [-79, -58, 0], [-56, -81, 0], [-18, -81, 0], [21, -81, 0], [58, -81, 0], [81, -58, 0], [81, -23, 0], [62, -3, 0], [30, -5, 0], [0, -18, 0], [-30, -9, 0], [-39, 19, 0], [-18, 39, 0], [18, 33, 0], [53, 35, 0], [79, 54, 0], [76, 81, 0], [39, 86, 0], [0, 84, 0], [-39, 86, 0], [-65, 86, 0]],
    pads: [[0.05, -3], [0.05, 3], [0.36, 0]], ice: [[0.62, 0.66]], gifts: [0.1, 0.29, 0.5, 0.7, 0.88],
    movers: [[0.21, 'elf', 5, 7, 0], [0.92, 'elf', 5, 6, 0.5]],
  },
  ridge: {
    name: 'Reindeer Ridge', look: 'dawn', wide: 7.6,
    at: [[-20, 94, 0], [-62, 90, 0], [-90, 62, 0], [-78, 28, 0], [-44, 22, 0], [-14, 34, 0], [10, 12, 0], [0, -20, 0], [-36, -28, 0], [-78, -26, 0], [-100, -56, 0], [-80, -88, 0], [-38, -84, 0], [4, -78, 0], [42, -88, 0], [66, -58, 0], [58, -18, 0], [58, 20, 0], [84, 46, 0], [80, 82, 0], [44, 94, 0]],
    pads: [[0.02, 0], [0.6, 0]], ice: [[0.17, 0.21]], gifts: [0.05, 0.3, 0.5, 0.76],
    movers: [[0.345, 'deer', 4.8, 7, 0], [0.71, 'deer', 4.8, 6, 0.3]],
  },
};
for (const [k, T] of Object.entries(YARDS)) addTrack(k, T);

/** What lies on the road, four in a row. Each has the picture of the button that it is good for, or the heart of your health. done: what you read when you have driven over it. */
export const TREATS = {
  snow: { icon: '❄️', name: 'Snowflake', does: 'fills your pile of snowballs', done: 'Snowballs full!' },
  heal: { icon: '❤️', name: 'Heart', does: 'mends your sleigh', done: 'Sleigh mended!' },
  boost: { icon: '🚀', name: 'Rocket', does: 'fills your boost', done: 'Boost full!' },
};
const ROWS = [['snow', 'boost', 'heal', 'snow'], ['boost', 'snow', 'snow', 'heal'], ['heal', 'snow', 'boost', 'snow'], ['snow', 'heal', 'snow', 'boost']];
export const kindOf = (k) => ROWS[(k >> 2) % ROWS.length][k % 4];
export const BACK = 7000; // ms until it is there again
export function treatAt(c, t, boxes, at) { return c.out > 0 ? -1 : t.gifts.findIndex((b, k) => boxes[k] <= at && Math.abs(along(t, b.s, c.s)) < 1.9 && Math.abs(b.d - c.d) < 1.8); }
export function enjoy(c, kind) { if (kind === 'snow') c.balls = BALLS; else if (kind === 'heal') c.hp = Math.min(FULL, c.hp + 45); else { c.fuel = 1; c.spent = false; } }

// ---------- candy canes: whoever has most of them at the end wins ----------
const PLACE = [20, 15, 12, 9, 7, 5, 3, 2];
/** What a place is worth. */
export const prize = (place) => PLACE[place] || 2;
export const WRECK = 5, SPILL = 5; // canes for wrecking somebody, and how many that one loses
/** Where canes lie: strings of them between the rows of treats, from one side of the road to the other. [{ s, d }] */
export function canesOf(t) {
  if (t.canes) return t.canes; const rows = [...new Set(t.gifts.map((g) => g.s))].sort((a, b) => a - b), out = []; let side = 1;
  rows.forEach((s, k) => { const gap = lapped(t, (rows[k + 1] ?? rows[0]) - s) || t.len, n = Math.max(1, Math.round(gap / 130)); for (let j = 0; j < n; j++) { const at = s + (gap * (j + 0.6)) / (n + 0.2); side = -side; for (let q = 0; q < 4; q++) out.push({ s: lapped(t, at + q * 3.4), d: side * (t.wide - 2.4) * (0.86 - q * 0.16) }); } });
  return (t.canes = out);
}
export const REGROW = 9000; // ms until a cane is there again
export const caneAt = (c, t, backs, at) => (c.out > 0 ? -1 : canesOf(t).findIndex((q, k) => backs[k] <= at && Math.abs(along(t, q.s, c.s)) < 2 && Math.abs(q.d - c.d) < 1.9));
/** Spilt canes round a wreck: [x, z] each, on the road. */
export function spill(t, s, d, n) { return Array.from({ length: n }, (_, k) => { const a = (k / n) * 6.283 + 0.4, p = spot(t, s + Math.cos(a) * 4.2, Math.max(-t.wide + 1, Math.min(t.wide - 1, d + Math.sin(a) * 3.4))); return [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]; }); }
export const LIES = 14000; // ms that they stay there

// ---------- the workshop ----------
/** What there is to choose between two races. does: what it gives you, in a few words. */
export const PARTS = {
  engine: { icon: '⚙️', name: 'Engine', does: 'You drive faster' },
  runners: { icon: '⛸️', name: 'Runners', does: 'Snow and ice hardly slow you down' },
  armour: { icon: '🛡️', name: 'Armour', does: 'Hits hurt less, your rams hurt more' },
  gun: { icon: '⛄', name: 'Big snowballs', does: 'Bigger, and they hurt more' },
  tank: { icon: '🚀', name: 'Big rocket', does: 'Your boost lasts longer' },
  drop: { icon: '💣', name: 'Baubles', does: 'A new button drops them behind you' },
};
export const BEST = 3; // as far as each of them goes
/** How many there are of each: enough for everybody to get something, not enough for everybody to get the same. */
export const stock = (n) => Object.fromEntries(Object.keys(PARTS).map((k) => [k, Math.max(1, Math.ceil(n / 3))]));
const NONE = Object.fromEntries(Object.keys(PARTS).map((k) => [k, 0]));
export const may = (kit, left, part) => !!PARTS[part] && left[part] > 0 && (kit[part] || 0) < BEST;
/** What an elf takes, and somebody who does not choose. */
export function fancy(kit, left, rnd = Math.random) { const l = Object.keys(PARTS).filter((k) => may(kit, left, k)); if (!l.length) return null; const more = l.filter((k) => kit[k]); return more.length && rnd() < 0.35 ? more[Math.floor(rnd() * more.length)] : l[Math.floor(rnd() * l.length)]; }
/** Baubles that fit in a sleigh. */
export const holds = (kit) => (kit.drop ? 1 + kit.drop : 0);

// ---------- driving ----------
/** What a sleigh has besides what any car has. */
export const fit = (c, hp = FULL, kit = null) => { c.kit = { ...NONE, ...kit }; return Object.assign(c, { hp, balls: BALLS, more: 0, wait: 0, fuel: 1, burn: false, spent: false, out: 0, safe: 0, sore: 0, pushed: 0, by: -1, mines: holds(c.kit), next: 0, bonk: 0 }); };

/** Whoever is behind goes a bit faster, people and elves alike: a race in which everybody drives alone is no fun here. behind: metres to whoever is first. Returns a factor on the top speed. */
export const chase = (behind) => 1 + 0.14 * Math.max(0, Math.min(1, (behind - 6) / 50));

/** One tick. inp: { aim: the way to go, or null for straight on; turn: for whoever steers with two buttons, -1 left, 1 right; boost }. o: { top: factor on the top speed, tough: how much less everything hurts, at: the race clock in ms }.
    Returns what happened. c.took is how much the last thing hurt. */
export function step(c, inp, t, o = {}) {
  const ev = [], dt = DT, kit = c.kit;
  for (const k of ['safe', 'sore', 'pushed', 'wait', 'bonk']) c[k] = Math.max(0, c[k] - dt);
  if (c.balls < BALLS && (c.more += dt) > REFILL) { c.more = 0; c.balls++; } if (c.mines < holds(kit) && (c.next += dt) > RELOAD) { c.next = 0; c.mines++; }
  if (c.out > 0) { c.vx = c.vz = c.steer = c.slew = c.turbo = 0; if ((c.out -= dt) <= 0) { back(c, t); ev.push('back'); } return ev; }

  const err = inp.aim === null || inp.aim === undefined ? 0 : wrap(inp.aim - c.h), want = inp.turn ? inp.turn * PRESS : Math.max(-1, Math.min(1, err * 3.2)), rate = 11 * dt, sharp = 1 + 0.06 * kit.runners;
  c.steer += Math.max(-rate, Math.min(rate, want - c.steer));
  const fx = Math.sin(c.h), fz = -Math.cos(c.h); let v = c.vx * fx + c.vz * fz, side = c.vx * -fz + c.vz * fx;

  // Empty is empty: whoever goes on holding the button gets nothing until they let go and press again. Without that it would cough on every drop that comes in.
  if (!inp.boost) c.spent = false; const burn = !!inp.boost && !c.spent && (c.burn ? c.fuel > 0 : c.fuel >= LIGHT); if (inp.boost && !burn && !c.spent) { c.spent = true; ev.push(c.burn ? 'empty' : 'nope'); }
  if (burn) { if (!c.burn) ev.push('turbo'); c.fuel = Math.max(0, c.fuel - dt / (BURN * (1 + 0.45 * kit.tank))); } else c.fuel = Math.min(1, c.fuel + (dt / GLOW) * (1 + 0.2 * kit.tank)); c.burn = burn;
  c.turbo = Math.max(burn ? 0.12 : 0, c.turbo - dt);
  // Whoever wants to go the other way slows down for it.
  const top = TOP * (o.top || 1) * (1 + 0.04 * kit.engine) * (c.turbo > 0 ? 1.36 : 1) * (c.off ? Math.min(1, (c.turbo > 0 ? 0.85 : SNOW) + 0.1 * kit.runners) : 1) * (1 - 0.45 * Math.max(0, Math.min(1, (Math.abs(err) - 0.7) / 1.4)));
  v = v < top ? Math.min(top, v + PULL * (c.turbo > 0 ? 2.2 : 1) * (1.1 - Math.max(0, v) / (top * 1.05)) * dt + 0.8 * dt) : Math.max(top, v - (c.off ? 24 : 15) * dt);

  // On runners you slide: turning leaves a part of the speed going the old way. After a hard push you slide for most of a second, often into the snow wall.
  side *= Math.exp(-(c.ice ? 1.3 + 1.2 * kit.runners : c.pushed > 0.5 ? 1.5 : GRIP) * dt);
  c.h = wrap(c.h + (c.slew = c.steer * TURN * sharp * Math.max(0.3, Math.min(1, Math.abs(v) / 8)) * (c.ice ? 0.85 : 1)) * dt); c.hold = Math.abs(side) > 5 ? Math.sign(side) * 0.4 : 0; // hold: for the sound of sliding, and the marks in the snow
  c.vx = fx * v - fz * side; c.vz = fz * v + fx * side; c.x += c.vx * dt; c.z += c.vz * dt;

  const p = locate(t, c.x, c.z, c.i), edge = t.wide + VERGE - WALL;
  if (Math.abs(p.d) > edge) { // the snow wall is soft, unless somebody pushes you into it
    const s = Math.sign(p.d), out = p.d - s * edge, rx = Math.cos(p.h), rz = Math.sin(p.h), into = (c.vx * rx + c.vz * rz) * s; c.x -= rx * out; c.z -= rz * out;
    if (into > 0) { c.vx -= rx * into * s * 1.4; c.vz -= rz * into * s * 1.4; const keep = 1 - Math.min(0.3, into * 0.025); c.vx *= keep; c.vz *= keep; if (into > 3) ev.push('wall'); if (into > 1.5) { if (c.pushed > 0 && c.by >= 0) { c.pushed = 0; ev.push('crash'); if (hurt(c, Math.min(38, 8 + into * 2.2), o.tough)) ev.push('wreck'); } } }
    if (Math.abs(err) < 1.2 || inp.aim === null) c.h = wrap(c.h + wrap((Math.cos(c.h - p.h) >= 0 ? p.h : p.h + Math.PI) - c.h) * Math.min(1, 4 * dt));
    p.d = s * edge;
  }
  let ds = p.s - c.s; ds -= Math.round(ds / t.len) * t.len;
  c.dist += ds; c.i = p.i; c.s = p.s; c.d = p.d; c.road = p.h; c.y = p.y; c.up = c.air = 0; c.slope = 0;
  c.off = Math.abs(p.d) > t.wide + 0.3; c.ice = !c.off && onIce(t, p.s);
  if (!c.off) for (const q of t.pads) if (Math.abs(p.s - q.s) < 2.4 && Math.abs(p.d - q.d) < 2.3 && c.turbo < 0.7) { c.turbo = 0.9; ev.push('pad'); }
  // Whoever crosses the road goes flying, and you lose your speed.
  if (t.movers.length && o.at !== undefined && !c.bonk && !c.safe) t.movers.forEach((m, k) => { const d = crossing(m, o.at); if (Math.abs(along(t, m.s, p.s)) > 2 || Math.abs(p.d - d) > 2) return; const way = p.d < d ? -1 : 1; c.vx = c.vx * 0.5 + Math.cos(p.h) * way * 4; c.vz = c.vz * 0.5 + Math.sin(p.h) * way * 4; c.bonk = 1.2; c.met = k; ev.push('bonk'); });
  return ev;
}
/** 💪 makes a sleigh sturdier, too: with +100% everything hurts half as much. */
export const tough = (boost) => 1 + (boost || 0) / 100;
/** Something hurts sleigh c. Returns true if it falls to pieces. */
export function hurt(c, much, tough = 1) { c.took = 0; if (c.safe > 0 || c.out > 0) return false; c.took = much / tough / (1 + 0.28 * c.kit.armour); c.hp = Math.max(0, c.hp - c.took); if (c.hp > 0) return false; c.out = OUT; c.burn = false; return true; }
/** As good as new, in the middle of the road. */
function back(c, t) { const q = spot(t, c.s, Math.max(-3, Math.min(3, c.d * 0.4))); Object.assign(c, { x: q.x, z: q.z, h: q.h, d: Math.max(-3, Math.min(3, c.d * 0.4)), vx: Math.sin(q.h) * 8, vz: -Math.cos(q.h) * 8, hp: FULL, balls: BALLS, mines: holds(c.kit), fuel: 1, spent: false, out: 0, safe: SAFE, pushed: 0, by: -1, off: false }); }

const WIDE = 2.7; // two sleighs, side by side
/** Keeps sleigh c away from sleigh o, and lets it feel the bump. Only c moves and only c gets hurt: whoever drives o does the same for o.
    Whoever comes in hardest gives more than they get, and more still with armour (o.armour). Returns { into: how hard, theirs: how much of that came from o, wreck } or null. */
export function ram(c, o, i, tough = 1) {
  const a = c.x - o.x, b = c.z - o.z, d = Math.hypot(a, b); if (d >= WIDE || d < 0.01 || c.out > 0) return null;
  const nx = a / d, nz = b / d, theirs = Math.max(0, o.vx * nx + o.vz * nz), mine = Math.max(0, -(c.vx * nx + c.vz * nz)), into = (o.vx - c.vx) * nx + (o.vz - c.vz) * nz;
  c.x += nx * (WIDE - d) * 0.55; c.z += nz * (WIDE - d) * 0.55; if (into <= 0) return null;
  const share = theirs / (theirs + mine + 0.01), k = into * (0.45 + 0.75 * share) + 1.2 + share * 3; c.vx += nx * k; c.vz += nz * k;
  const r = { into, share, wreck: false, took: 0 }; if (into > 3 && share > 0.35) { c.pushed = 1.3; c.by = i; } // from now on a wall hurts, and that is their doing
  if (into > 2 && !(c.sore > 0)) { c.sore = 0.35; if (share > 0.35) c.by = i; r.wreck = hurt(c, Math.min(38, (into - 1.5) * 3.4 * share) * (1 + 0.18 * (o.armour || 0)), tough); r.took = c.took; } return r;
}

// ---------- snowballs ----------
const FAST = 62, LONG = 36, HARM = 9, CLOSE = 1.75; // m/s, metres, health, metres
/** Sleigh c throws one, a little towards whoever is almost in front of it. foes: [{ x, z, vx, vz }]. Returns { id, by, t0, x, z, h, far, big } or null if it cannot. */
export function toss(c, i, id, at, t, foes) {
  if (c.balls < 1 || c.wait > 0 || c.out > 0) return null; c.balls--; c.wait = GAP; let h = c.h, best = 0.3;
  for (const o of foes) { const far = Math.hypot(o.x - c.x, o.z - c.z); if (far > LONG || far < 0.5) continue; const time = far / FAST, a = Math.atan2(o.x + o.vx * time - c.x, -(o.z + o.vz * time - c.z)), off = Math.abs(wrap(a - c.h)); if (off < Math.min(best, 0.16 + 1.6 / far)) { best = off; h = a; } }
  const x = c.x + Math.sin(c.h) * 1.6, z = c.z - Math.cos(c.h) * 1.6; let far = 4, near = c.i; for (; far < LONG; far += 2) { const q = locate(t, x + Math.sin(h) * far, z - Math.cos(h) * far, near); near = q.i; if (Math.abs(q.d) > t.wide + VERGE + 0.4) break; } // it does not fly through the snow walls
  const cut = (v) => Math.round(v * 100) / 100; return { id, by: i, t0: Math.round(at), x: cut(x), z: cut(z), h: Math.round(h * 1000) / 1000, far, big: c.kit.gun };
}
/** Where a snowball is now, or null once it is gone. */
export function ballAt(e, at) { const m = (Math.max(0, at - e.t0) / 1000) * FAST; return m > e.far ? null : { x: e.x + Math.sin(e.h) * m, z: e.z - Math.cos(e.h) * m, m }; }
/** Did it get sleigh c, somewhere between the last time we looked and now? A ball that arrives late over the network has flown for a while: that part counts, too. */
export function hits(e, i, c, at) {
  if (e.at !== at) { e.from = e.to || 0; e.to = Math.min(e.far, (Math.max(0, at - e.t0) / 1000) * FAST); e.at = at; } if (e.by === i || c.out > 0 || e.to < e.from) return false;
  const fx = Math.sin(e.h), fz = -Math.cos(e.h), m = Math.max(e.from, Math.min(e.to, (c.x - e.x) * fx + (c.z - e.z) * fz)); return Math.hypot(e.x + fx * m - c.x, e.z + fz * m - c.z) < CLOSE + 0.25 * (e.big || 0);
}
export const spent = (e, at) => ((at - e.t0) / 1000) * FAST > e.far + FAST * 0.5; // half a second later, so that a slow connection still brings it in time
/** Snowball e gets sleigh c. Returns true if that was one too many. */
export function splat(c, e, tough) { const big = e.big || 0; c.by = e.by; c.vx *= 0.9 - 0.05 * big; c.vz *= 0.9 - 0.05 * big; return hurt(c, HARM * (1 + 0.4 * big), tough); }

// ---------- baubles ----------
const RELOAD = 7, BANG = 24; // seconds until there is a new one; health
export const STAYS = 30000; // ms that one lies there
/** Sleigh c drops one behind it. Returns { id, by, t0, x, z, big } or null if it cannot. */
export function drop(c, i, id, at) { if (c.mines < 1 || c.wait > 0 || c.out > 0) return null; c.mines--; c.wait = GAP * 2; const cut = (v) => Math.round(v * 10) / 10; return { id, by: i, t0: Math.round(at), x: cut(c.x - Math.sin(c.h) * 3), z: cut(c.z + Math.cos(c.h) * 3), big: c.kit.drop }; }
/** Is sleigh c on top of it? Your own do nothing to you. */
export const onto = (e, i, c) => e.by !== i && !(c.out > 0) && !(c.safe > 0) && Math.hypot(e.x - c.x, e.z - c.z) < 2.3;
export function bang(c, e, tough) { c.by = e.by; c.vx *= 0.25; c.vz *= 0.25; c.turbo = 0; return hurt(c, BANG + 5 * (e.big || 1), tough); }

// ---------- an elf at the reins ----------
const EAGER = { easy: 0.15, normal: 0.5, hard: 1 };
/** How often an elf gets the same help with aiming that people get. */
export const AIMS = { easy: 0, normal: 0.4, hard: 0.8 };
/** What the computer does with sleigh c. level: how clever it is. own: a number that gives each driver ways of their own. all: everybody's { i, x, z, vx, vz, dist, d, s, out }.
    calm: it only drives. lies: { boxes, canes: when each is there again, spilt: [{ x, z }], drops }. Returns { aim, boost, fire, drop }. */
export function think(c, i, t, { late = 1, wander = 0.9 } = {}, level = 'normal', own = 0, at = 0, all = [], lies = null, calm = false, rnd = Math.random) {
  const v = Math.max(5, speed(c)), eager = EAGER[level] ?? 0.5, time = at / 1000, curve = (m) => t.k[(c.i + Math.round(m / t.step)) % t.n], room = t.wide - 2.2; let look = 7 + v * 0.42, bend = 0;
  for (let m = 6; m < 34; m += 4) bend += curve(m) / 7; let line = bend * 105 * late + Math.sin(own * 5 + time * 0.5) * wander + (own % 1 - 0.5) * 3; const to = (d, m) => { line = d; look = Math.min(look, Math.max(7, m)); }, ahead = (s) => lapped(t, s - c.s);
  if (lies) {
    const need = (k) => (kindOf(k) === 'heal' ? c.hp < 60 : kindOf(k) === 'snow' ? c.balls < 4 : c.fuel < 0.5), b = t.gifts.map((g, k) => ({ d: g.d, k, m: ahead(g.s) })).filter((g) => lies.boxes[g.k] <= at && g.m > 4 && g.m < 36 && need(g.k)).sort((a, b) => Math.abs(a.d - c.d) - Math.abs(b.d - c.d))[0];
    if (b) to(b.d, b.m); else if (lies.canes && Math.sin(own * 3.1 + time * 0.35) > 0.5 - eager) { let best = null; canesOf(t).forEach((g, k) => { const m = ahead(g.s); if (lies.canes[k] <= at && m > 3 && m < 24 && (!best || m < best.m)) best = { d: g.d, m }; }); if (best) to(best.d, best.m); } // not all of them, and not all the time
    for (const e of lies.drops || []) if (e.by !== i && rnd() < 0.3 + eager * 0.7) { const far = Math.hypot(e.x - c.x, e.z - c.z); if (far > 26 || Math.abs(wrap(Math.atan2(e.x - c.x, -(e.z - c.z)) - c.h)) > 0.5) continue; const q = locate(t, e.x, e.z, c.i); if (Math.abs(q.d - line) < 3) line = q.d + (q.d > 0 ? -4 : 4); }
  }
  let fire = false, lay = false, ramming = null; if (!calm) {
    const mood = Math.sin(own * 7.3 + time * 0.8) > 1 - eager * 1.3; // now and then they are out for trouble
    for (const o of all) { if (o.i === i || o.out) continue; const a = along(t, c.s, o.s), side = o.d - c.d;
      if (mood && c.hp > 35 && a > -2 && a < 10 && Math.abs(side) < 9 && (ramming === null || a < 3)) { const time = Math.hypot(o.x - c.x, o.z - c.z) / v; ramming = Math.atan2(o.x + o.vx * time - c.x, -(o.z + o.vz * time - c.z)); if (Math.abs(wrap(ramming - c.road)) > 1) ramming = null; } // straight at where that one is about to be
      if (c.mines > 0 && a < -4 && a > -16 && Math.abs(side) < 2.6 && rnd() < 0.01 + eager * 0.03) lay = true;
      const far = Math.hypot(o.x - c.x, o.z - c.z), off = Math.abs(wrap(Math.atan2(o.x - c.x, -(o.z - c.z)) - c.h)); if (a > 2 && far < 24 + eager * 10 && off < 0.22 && rnd() < 0.003 + eager * 0.013) fire = true; }
  }
  const p = spot(t, c.s + look, Math.max(-room, Math.min(room, line))); let sharp = 0; for (let m = 0; m < 34; m += 4) sharp = Math.max(sharp, Math.abs(curve(m)));
  c.keen = c.fuel > 0.95 ? true : c.fuel < 0.05 ? false : c.keen; if (ramming !== null) return { aim: ramming, boost: c.fuel > (c.burn ? 0.05 : 0.3), fire, drop: lay, ram: true };
  return { aim: Math.atan2(p.x - c.x, -(p.z - c.z)), boost: !!c.keen && sharp < 0.022 && !c.off && !calm, fire, drop: lay };
}

// ---------- on the wire ----------
export const MORE = { out: 1024, safe: 2048 };
/** What everybody knows about a sleigh: where it is, as for any car, and how it feels. */
export const parcel = (c, at, bits = 0) => [...pack(c, at, bits | (c.out > 0 ? MORE.out : 0) | (c.safe > 0 ? MORE.safe : 0) | (c.turbo > 0 ? BITS.turbo : 0)), Math.round(c.hp)];
