// The toys that have gone mad, and how they think. Only the host runs this, twenty times a second.
// Everything a toy is about to do can be seen coming.
import { walk, ray, sees, paths, onward, cellAt, floorAt, fits, CELL } from './world.js';

export const BEAT = 50, DT = BEAT / 1000;
// hp: how much it takes. r, h: how wide and high. speed: metres a second. hurt: what it does to you. points: for whoever pops it.
// eye: how high it looks from, and far: how far. fly: how high it hovers. boss: there is only one of him, and he stays where he lives.
export const KINDS = {
  s: { name: 'Wind-up soldier', hp: 45, r: 0.42, h: 1.5, speed: 2.4, hurt: 11, points: 30, eye: 1.1, far: 17 },
  j: { name: 'Jack-in-the-box', hp: 80, r: 0.55, h: 1.6, speed: 5.8, hurt: 18, points: 50, eye: 1.2, far: 10 },
  d: { name: 'Rubber duck', hp: 16, r: 0.36, h: 0.65, speed: 4.1, hurt: 18, points: 15, eye: 0.5, far: 17 },
  g: { name: 'Gingerbread man', hp: 32, r: 0.36, h: 1.25, speed: 4.5, hurt: 9, points: 20, eye: 0.9, far: 17 },
  n: { name: 'Snowman', hp: 150, r: 0.62, h: 1.95, speed: 1.2, hurt: 11, points: 60, eye: 1.45, far: 26 },
  t: { name: 'Teddy bear', hp: 280, r: 0.8, h: 2.3, speed: 1.6, hurt: 34, points: 90, eye: 1.7, far: 26 },
  y: { name: 'Toy chopper', hp: 55, r: 0.55, h: 0.8, speed: 3.6, hurt: 7, points: 45, eye: 0.4, far: 24, fly: 1.5 },
  k: { name: 'Tin knight', hp: 120, r: 0.5, h: 1.85, speed: 2.9, hurt: 24, points: 70, eye: 1.4, far: 20 },
  B: { name: 'The Nutcracker King', hp: 2800, r: 1.25, h: 4.1, speed: 2, hurt: 13, points: 600, eye: 3.1, far: 60, boss: 'd' },
  U: { name: 'Big Ted', hp: 3600, r: 1.45, h: 4.3, speed: 2.4, hurt: 32, points: 800, eye: 3.2, far: 60, boss: 'g' },
  M: { name: 'Santabot 3000', hp: 4600, r: 1.35, h: 4.5, speed: 2.1, hurt: 8, points: 1200, eye: 3.4, far: 60, boss: 'y' },
};
/** How mad they are. quick: how fast they walk, aim and shoot. ahead: how much they aim at where you will be instead of where you are. more: how many bring a friend. volley: corks from one soldier in a row. back: when everybody has been knocked over at once, the toys since the last checkpoint return, and a boss gets this much of his strength back. mercy: after so many times in one place, whatever you had popped stays popped. */
export const MOODS = {
  gentle: { name: 'A bit cross', hp: 0.9, hurt: 0.8, quick: 0.9, ahead: 0, more: 0, volley: 1, back: 0, mercy: 0 },
  lively: { name: 'Mad', hp: 1, hurt: 1.6, quick: 1.3, ahead: 0.7, more: 0.5, volley: 1, back: 0.5, mercy: 3 },
  wild: { name: 'Raving mad', hp: 1.1, hurt: 1.8, quick: 1.4, ahead: 0.85, more: 0.75, volley: 2, back: 1, mercy: 6 },
  night: { name: 'Silent Nightmare', hp: 1.2, hurt: 2, quick: 1.5, ahead: 1, more: 1, volley: 2, back: 1, mercy: 8 },
};
/** Ticks: raising the gun, crouching, in the air, leaning in, quacking, cracking a nut, lifting a boot; a nibble, a snowman's swing, a bear's aim, a chopper's siren, a knight's sword, his charge and what comes after it; a boss who leaps, and one who warms up his guns. */
export const AIM = 12, SQUAT = 9, HOP = 9, BITE = 9, FUSE = 11, CRACK = 16, STOMP = 20, POP = 12, OUCH = 6, ROAR = 44;
export const NIP = 7, SWING = 16, LOAD = 18, SIREN = 11, LIFT = 11, DASH = 9, DIZZY = 18, CROUCH = 15, LEAP = 13, SPIN = 18, SPRAY = 30;
export const REACH = 2.1, BANG = 2.5, BOOT = 6, THUD = 6, SPLASH = 2.7;
const CORK = 11.5, NUT = 12.5, BALL = 10.5, ROCKET = 9.5, DART = 14, SHIELD = 1.15, TIN = 0.12; // speeds; how far round a knight's shield reaches, and what still gets through it

/** How many friends every toy brings along, on average. */
export const crowd = (W) => { const m = MOODS[W.mood].more; return Math.min(1.6, m + (m ? 0.22 : 0.1) * (W.n - 1)); };
export const seeded = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** n: how many people and elves it is up against. The same dice give the same toys, with the same numbers. */
export function newToys(L, n = 1, mood = 'lively', dice = Math.random) {
  const W = { k: 0, n, mood: MOODS[mood] ? mood : 'lively', foes: [], shots: [], open: [], ids: 0, called: 0 }, more = crowd(W);
  for (const t of L.things) {
    if (!KINDS[t.kind] || t.on) continue; const f = add(W, t.kind, t.x, t.y, L.floor[cellAt(L, t.x, t.y)], dice() * 6.28); if (t.of) f.of = t.of; if (KINDS[t.kind].boss) continue;
    for (let k = more * (KINDS[t.kind].hp > 100 ? 0.45 : 1); dice() < k; k--) twin(L, W, f, dice);
  }
  W.first = W.ids; return W;
}
/** Another one like this, next to it. */
export function twin(L, W, f, dice = Math.random) { const none = new Set(); for (let q = 0; q < 9; q++) { const a = dice() * 6.28, d = f.r * 2 + 0.25 + q * 0.1, x = f.x + Math.cos(a) * d, y = f.y + Math.sin(a) * d, i = cellAt(L, x, y); if (i >= 0 && !L.pool[i] && L.floor[i] === L.floor[cellAt(L, f.x, f.y)] && fits(L, x, y, L.floor[i], f.r, none)) { const o = add(W, f.kind, x, y, L.floor[i], f.a); if (f.of) o.of = f.of; return o; } } return null; }
export function add(W, kind, x, y, z, a) {
  const K = KINDS[kind], m = MOODS[W.mood], many = 1 + (K.boss ? 0.65 : 0.25) * (W.n - 1), hp = Math.round(K.hp * m.hp * many);
  const f = { id: W.ids++, kind, x, y, z, vz: 0, r: K.r, h: K.h, a, hp, max: hp, act: 'sleep', t: 0, to: -1, cool: 0, lost: 0, side: 1, by: {} }; W.foes.push(f); return f;
}
const set = (f, act) => { f.act = act; f.t = 0; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b) => { let d = b - a; d -= Math.round(d / 6.2832) * 6.2832; return d; };
const face = (f, x, y, most) => { const d = near(f.a, Math.atan2(y - f.y, x - f.x)); f.a += Math.max(-most, Math.min(most, d)); return Math.abs(d); };

/** The doors that are open, as a set. What is worked out from the rest is not kept: see pack(). */
export const doors = (W) => (W.set && W.set.size === W.open.length ? W.set : (W.set = new Set(W.open)));
export const pack = ({ set, field, near, home, been, fell, ...W }) => W;

/** One tick. heroes: [{ i, x, y, z, ok }], ok: somebody to be afraid of. Puts what happens in ev. */
export function step(L, W, heroes, ev, dice = Math.random) {
  W.k++; W.near = heroes; W.fell = []; const open = doors(W), men = heroes.filter((h) => h && h.ok), quick = MOODS[W.mood].quick; pace(W, men);
  if (!W.field || W.k % 6 === 0) W.field = paths(L, men, open, W.field);
  for (const f of W.foes) {
    if (f.act === 'gone') continue; f.t++; const K = KINDS[f.kind]; if (f.cool > 0) f.cool -= quick;
    let man = null, best = 1e9; for (const h of men) { const d = dist(f, h) + (h.i === f.to ? -2 : 0); if (d < best) { best = d; man = h; } } const d = man ? dist(f, man) : 1e9, eye = { x: f.x, y: f.y, z: f.z + K.eye };
    const seen = man && d < 30 && (W.k + f.id) % 3 === 0 ? (f.saw = sees(L, eye, { x: man.x, y: man.y, z: man.z + 1 }, open)) : man && f.saw; if (man) f.to = man.i;
    if (f.act === 'sleep') { if (man && (K.boss ? L.part[cellAt(L, man.x, man.y)] === L.lair : d < K.far && seen)) wake(L, W, f, ev); continue; }
    if (!man) { if (f.act !== 'walk' && !K.boss) { set(f, 'walk'); } if (f.act !== 'roar') continue; }
    const x = f.x, y = f.y; (K.boss ? BOSS : THINK[f.kind])(L, W, f, K, man, d, seen, open, ev, dice, quick);
    if (f.act !== 'gone' && !K.boss) apart(L, W, f, open); if (!K.fly && L.pool[cellAt(L, f.x, f.y)] && !L.pool[cellAt(L, x, y)]) { f.x = x; f.y = y; f.side = -f.side; } // not into the cocoa
  }
  W.shots = W.shots.filter((s) => { if (s.done) return false; if (along(s, W.k).m < s.far) return true; if (s.blast) W.fell.push(s); return false; });
}
/** Which way everybody is walking, so that a toy can aim at where they will be. */
function pace(W, men) {
  if (!W.been) W.been = new Map(); for (const h of men) { const q = W.been.get(h.i), dx = q ? (h.x - q.x) / DT : 0, dy = q ? (h.y - q.y) / DT : 0, far = Math.hypot(dx, dy); if (!q || far > 30) W.been.set(h.i, { x: h.x, y: h.y, vx: 0, vy: 0 }); else { q.vx += (dx - q.vx) * 0.22; q.vy += (dy - q.vy) * 0.22; q.x = h.x; q.y = h.y; } }
}
/** A toy notices somebody, and tells those next to it. */
export function wake(L, W, f, ev, deep = 0) {
  if (f.act !== 'sleep') return; const boss = KINDS[f.kind].boss; set(f, boss ? 'roar' : f.kind === 'j' ? 'pop' : 'walk'); f.cool = 10 + (f.id % 5) * 5; ev.push({ e: 'wake', id: f.id });
  if (deep < 2 && !boss) for (const o of W.foes) if (o.act === 'sleep' && !KINDS[o.kind].boss && dist(o, f) < 7 && !ray(L, f.x, f.y, f.z + 1, (o.x - f.x) / 7, (o.y - f.y) / 7, 0, dist(o, f), doors(W)).hit) wake(L, W, o, ev, deep + 1);
}
/** Toys do not stand inside each other. */
function apart(L, W, f, open) { for (const o of W.foes) { if (o === f || o.act === 'gone' || KINDS[o.kind].boss || !KINDS[o.kind].fly !== !KINDS[f.kind].fly) continue; const dx = f.x - o.x, dy = f.y - o.y, d = Math.hypot(dx, dy), r = (f.r + o.r) * 0.95; if (d > r || d < 1e-4) continue; const p = ((r - d) / d) * 0.35, x = f.x + dx * p, y = f.y + dy * p; if (fits(L, x, y, f.z, f.r * 0.9, open)) { f.x = x; f.y = y; } } }
/** Walks towards somebody: straight if that is possible, or else round the corner. bend: a little to the side of that. */
function go(L, W, f, man, speed, seen, open, turnBy = 0.35, field = W.field, bend = 0) {
  let to = null; if (seen && Math.abs(man.z - f.z) < 0.6 && !blocked(L, f, man, open)) to = man; else { to = onward(L, field, f, open) || (seen ? man : null); bend = 0; } if (!to) return false;
  face(f, to.x, to.y, turnBy); const c = Math.atan2(to.y - f.y, to.x - f.x) + bend, x = f.x, y = f.y; walk(L, f, Math.cos(c) * speed * DT, Math.sin(c) * speed * DT, DT, f.r * 0.9, open); return Math.hypot(f.x - x, f.y - y) > speed * DT * 0.3;
}
/** To the side, round somebody. The other way round if something is there. */
function aside(L, f, man, speed, open) { const a = Math.atan2(man.y - f.y, man.x - f.x) + 1.5708 * f.side; if (walk(L, f, Math.cos(a) * speed * DT, Math.sin(a) * speed * DT, DT, f.r * 0.9, open)) f.side = -f.side; }
/** Crates at knee height: you can see over them, but not walk through. And nobody wades through cocoa. */
const blocked = (L, f, o, open) => { const dx = o.x - f.x, dy = o.y - f.y, l = Math.hypot(dx, dy) || 1, px = (-dy / l) * f.r, py = (dx / l) * f.r; for (let m = 1; m < l; m += 1) if (L.pool[cellAt(L, f.x + (dx / l) * m, f.y + (dy / l) * m)]) return true; return [1, -1].some((s) => ray(L, f.x + px * s, f.y + py * s, f.z + 0.6, dx / l, dy / l, 0, l, open).hit); };
/** Throws something at somebody. off: that much beside it. low: at their feet. blast: it bursts, and that hurts as far as so many metres away. */
function toss(L, W, f, man, what, speed, hurt, high, ev, off = 0, { low = false, blast = 0, a0 = null } = {}) {
  const v = W.been && W.been.get(man.i), M = MOODS[W.mood], t = Math.min(1.1, dist(f, man) / speed) * (v ? M.ahead : 0), tx = man.x + (v ? v.vx : 0) * t, ty = man.y + (v ? v.vy : 0) * t;
  const a = (a0 === null ? Math.atan2(ty - f.y, tx - f.x) : a0) + off, x = f.x + Math.cos(a) * f.r, y = f.y + Math.sin(a) * f.r, z = f.z + high, d = Math.max(1, Math.hypot(tx - x, ty - y)), p = Math.atan2(man.z + (low ? 0.15 : 0.95) - z, d), c = Math.cos(p);
  const s = { id: W.ids++, what, from: f.id, x, y, z, dx: Math.cos(a) * c, dy: Math.sin(a) * c, dz: Math.sin(p), v: speed, k: W.k, hurt: Math.round(hurt * M.hurt) }; if (blast) s.blast = blast; s.far = Math.round(ray(L, x, y, z, s.dx, s.dy, s.dz, 60, doors(W)).d * 100) / 100; W.shots.push(s); ev.push({ e: 'shot', s }); return s;
}
const bite = (W, f, h, n, ev) => ev.push({ e: 'bite', i: h.i, hurt: Math.round(n * MOODS[W.mood].hurt), x: f.x, y: f.y, id: f.id });
/** The ground shakes: everybody near by who can see it. */
function boom(L, W, f, r, n, open, ev) { ev.push({ e: 'boom', x: f.x, y: f.y, z: f.z, r }); for (const h of W.near || []) if (h && h.ok && dist(f, h) < r && sees(L, { x: f.x, y: f.y, z: f.z + 1 }, { x: h.x, y: h.y, z: h.z + 1 }, open)) bite(W, f, h, n * (1 - dist(f, h) / r / 2), ev); }
/** What is left of a burst at this distance, for somebody at h. */
export const scorch = (s, x, y, z, h) => { const d = Math.hypot(h.x - x, h.y - y, (h.z + 0.8 - z) * 0.6); return d < s.blast ? Math.round(s.hurt * (1 - (d / s.blast) * 0.65)) : 0; };

const THINK = {
  /** Marches up, raises the gun, pops the cork. Then a step aside. */
  s(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'walk') {
      if (seen && d < K.far * 0.9 && f.cool <= 0) return set(f, 'aim');
      if (seen && d < (quick > 1 ? 7 : 4)) { face(f, man.x, man.y, 0.3); aside(L, f, man, K.speed * 0.7 * quick, open); } else go(L, W, f, man, K.speed * quick, seen, open);
    } else if (f.act === 'aim') { face(f, man.x, man.y, 0.25); if (f.t >= AIM / quick) { set(f, 'shoot'); toss(L, W, f, man, 'cork', CORK * quick, K.hurt, 1.05, ev, (dice() - 0.5) * 0.12); } } else if (f.act === 'shoot') { const n = MOODS[W.mood].volley; if (f.t % 4 === 0 && f.t / 4 < n && seen) toss(L, W, f, man, 'cork', CORK * quick, K.hurt, 1.05, ev, (dice() - 0.5) * 0.16); if (f.t >= 3 + n * 4) { set(f, 'walk'); f.cool = 18 + dice() * 26; if (dice() < 0.5) f.side = -f.side; } } else if (f.t >= OUCH) { set(f, 'walk'); }
  },
  /** Sits in its box. Pops out, and hops after you: crouch, jump, crouch, and then the headbutt. */
  j(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'pop') { if (f.t >= POP) set(f, 'squat'); } else if (f.act === 'squat' || f.act === 'walk') {
      const to = seen && !blocked(L, f, man, open) ? man : onward(L, W.field, f, open) || man; face(f, to.x, to.y, 0.5); if (seen && d < REACH - 0.2 && f.cool <= 0) return set(f, 'bite'); if (f.t >= SQUAT / quick && d > 1.3) { f.dir = Math.atan2(to.y - f.y, to.x - f.x) + (dice() - 0.5) * 0.35; f.far = Math.min(1, Math.max(0.35, dist(f, to) / (K.speed * HOP * DT))); if (to !== man) f.far = Math.min(1, dist(f, to) / (K.speed * HOP * DT) + 0.1); set(f, 'hop'); }
    } else if (f.act === 'hop') { const v = K.speed * f.far * (quick > 1 ? 1.15 : 1) * DT; walk(L, f, Math.cos(f.dir) * v, Math.sin(f.dir) * v, DT, f.r * 0.85, open); if (f.t >= HOP) set(f, 'squat'); } else if (f.act === 'bite') { face(f, man.x, man.y, 0.12); if (f.t === BITE) { if (d < REACH + 0.3 && seen) bite(W, f, man, K.hurt, ev); } if (f.t >= BITE + 9) { set(f, 'squat'); f.cool = 12; } } else if (f.t >= OUCH) set(f, 'squat');
  },
  /** Runs at you, quacks, and bursts. */
  d(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'fuse') { if (f.t >= FUSE) burst(L, W, f, null, ev, true); return; } if (d < 1.5 && seen) return set(f, 'fuse'); if (f.act !== 'walk') set(f, 'walk');
    go(L, W, f, man, K.speed * quick, seen, open, 0.6);
  },
  /** Never comes alone. They run in from all sides, not in a straight line, and nibble. */
  g(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'bite') { face(f, man.x, man.y, 0.3); if (f.t === NIP && d < REACH - 0.2 && seen) bite(W, f, man, K.hurt, ev); if (f.t >= NIP + 6) { set(f, 'walk'); f.cool = 9; f.side = dice() < 0.5 ? -1 : 1; } return; } if (f.act !== 'walk') { if (f.t < OUCH) return; set(f, 'walk'); }
    if (seen && d < REACH - 0.6) { if (f.cool <= 0) set(f, 'bite'); else { face(f, man.x, man.y, 0.4); aside(L, f, man, K.speed * 0.6, open); } return; }
    go(L, W, f, man, K.speed * Math.min(1.35, quick), seen, open, 0.6, W.field, d > 2.5 ? Math.sin(W.k * 0.24 + f.id * 2.1) * 0.75 + (f.id % 2 ? 0.35 : -0.35) : 0);
  },
  /** Hardly moves, but throws a whole armful of snowballs, and then another. */
  n(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'aim') { face(f, man.x, man.y, 0.2); if (f.t >= SWING / quick) set(f, 'shoot'); } else if (f.act === 'shoot') {
      face(f, man.x, man.y, 0.1); const n = MOODS[W.mood].volley + 2, w = Math.floor(f.t / 7); if (f.t % 7 === 1 && w < 2) for (let k = 0; k < n; k++) toss(L, W, f, man, 'ball', BALL * Math.min(1.35, quick), K.hurt, 1.35, ev, (k - (n - 1) / 2) * 0.15 + (w ? 0.075 : 0)); if (f.t >= 15) { set(f, 'walk'); f.cool = 30 + dice() * 26; }
    } else if (f.act !== 'walk') { if (f.t >= OUCH) set(f, 'walk'); } else if (seen && d < K.far && f.cool <= 0) set(f, 'aim'); else if (!seen || d > 9) go(L, W, f, man, K.speed * quick, seen, open, 0.15); else face(f, man.x, man.y, 0.15);
  },
  /** Slow and thick. Fires crackers that burst at your feet, so one small step aside will not do. */
  t(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'aim') { face(f, man.x, man.y, 0.14); if (f.t >= LOAD / quick) { set(f, 'shoot'); toss(L, W, f, man, 'rocket', ROCKET * Math.min(1.4, quick), K.hurt, 1.5, ev, 0, { low: true, blast: SPLASH }); } } else if (f.act === 'shoot') { if (f.t === 9 && MOODS[W.mood].volley > 1 && seen) toss(L, W, f, man, 'rocket', ROCKET * Math.min(1.4, quick), K.hurt, 1.5, ev, 0, { low: true, blast: SPLASH }); if (f.t >= 14) { set(f, 'walk'); f.cool = 32 + dice() * 28; } }
    else if (f.act === 'bite') { face(f, man.x, man.y, 0.1); if (f.t === BITE && d < REACH + 0.6 && seen) bite(W, f, man, 20, ev); if (f.t >= BITE + 10) { set(f, 'walk'); f.cool = Math.max(f.cool, 10); } } else if (f.act !== 'walk') { if (f.t >= OUCH) set(f, 'walk'); } else if (seen && d < REACH) set(f, 'bite'); else if (seen && d > 3 && d < K.far && f.cool <= 0) set(f, 'aim'); else if (!seen || d > 7) go(L, W, f, man, K.speed * quick, seen, open, 0.16); else { face(f, man.x, man.y, 0.16); aside(L, f, man, K.speed * 0.6, open); }
  },
  /** Hums over crates and cocoa, circles round you, and lets fly when its lamp turns red. */
  y(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    const up = Math.max(0, floorAt(L, f.x, f.y)) + K.fly + Math.sin(W.k * 0.13 + f.id) * 0.18; f.z += (up - f.z) * 0.15; const v = K.speed * Math.min(1.4, quick) * DT, fly = (a) => { const x = f.x + Math.cos(a) * v, y = f.y + Math.sin(a) * v; if (fits(L, x, y, 1.7, f.r, open)) { f.x = x; f.y = y; return true; } if (fits(L, x, f.y, 1.7, f.r, open)) { f.x = x; return true; } if (fits(L, f.x, y, 1.7, f.r, open)) { f.y = y; return true; } f.side = -f.side; return false; };
    const at = Math.atan2(man.y - f.y, man.x - f.x); if (!seen) { const to = onward(L, W.field, f, open); fly(to ? Math.atan2(to.y - f.y, to.x - f.x) : at); face(f, to ? to.x : man.x, to ? to.y : man.y, 0.4); if (f.act !== 'walk') set(f, 'walk'); return; }
    face(f, man.x, man.y, 0.3); if (f.act === 'aim') { if (f.t >= SIREN / quick) set(f, 'shoot'); return; } if (f.act === 'shoot') { if (f.t % 3 === 1 && f.t < 2 + 3 * (2 + MOODS[W.mood].volley)) toss(L, W, f, man, 'dart', DART, K.hurt, 0.25, ev, (dice() - 0.5) * 0.14); if (f.t >= 4 + 3 * (2 + MOODS[W.mood].volley)) { set(f, 'walk'); f.cool = 22 + dice() * 22; f.side = dice() < 0.5 ? -1 : 1; } return; }
    if (f.act !== 'walk') { if (f.t >= OUCH) set(f, 'walk'); return; } if (f.cool <= 0 && d < 16) return set(f, 'aim'); fly(at + f.side * (d > 9 ? 0.6 : d < 5 ? 2.3 : 1.5));
  },
  /** Behind his shield nearly nothing hurts him. He lifts his sword and storms at you, and then he is dizzy: that is your chance. */
  k(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'lift') { face(f, man.x, man.y, f.t < LIFT - 4 ? 0.3 : 0.05); if (f.t >= LIFT / Math.min(1.3, quick)) { set(f, 'dash'); f.dir = f.a; f.hit = 0; } } else if (f.act === 'dash') { const x = f.x, y = f.y; walk(L, f, Math.cos(f.dir) * 9 * DT, Math.sin(f.dir) * 9 * DT, DT, f.r * 0.9, open); if (d < 1.5 && !f.hit) { f.hit = 1; bite(W, f, man, K.hurt, ev); } if (f.t >= DASH || Math.hypot(f.x - x, f.y - y) < 0.1) set(f, 'dizzy'); }
    else if (f.act === 'dizzy') { if (f.t >= DIZZY / Math.min(1.25, quick)) { set(f, 'walk'); f.cool = 8 + dice() * 14; } } else if (f.act !== 'walk') { if (f.t >= OUCH) set(f, 'walk'); } else if (seen && d < 5.5 && f.cool <= 0 && !blocked(L, f, man, open)) set(f, 'lift'); else if (d > 2.4 || !seen || f.cool <= 0) go(L, W, f, man, K.speed * quick, seen, open, 0.2); else face(f, man.x, man.y, 0.2);
  },
};
/** The three who are in charge. What they share: they roar, they get angry, they call for help, and they never leave home. */
function BOSS(L, W, f, K, man, d, seen, open, ev, dice, quick) {
  if (f.act === 'roar') { if (f.t >= ROAR) set(f, 'walk'); return; } const part = f.hp / f.max, angry = part < 0.5; if (angry && !f.angry) { f.angry = 1; set(f, 'roar'); f.t = ROAR - 24; ev.push({ e: 'angry', id: f.id }); return; }
  const due = part < 0.25 ? 3 : part < 0.5 ? 2 : part < 0.75 ? 1 : 0; if (f.act === 'walk' && W.called < due) { W.called++; set(f, 'call'); }
  if (f.act === 'call') { if (f.t === 16) { ev.push({ e: 'call', id: f.id }); const kind = K.boss, n = kind === 'y' ? 2 + Math.min(3, W.n) : 3 + Math.min(5, W.n); for (let k = 0; k < n; k++) for (let q = 0; q < 12; q++) { const a = dice() * 6.28, r = 5 + dice() * 7, x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r, i = cellAt(L, x, y); if (i < 0 || L.part[i] !== L.lair || W.field[i] === 255 || L.pool[i] || !fits(L, x, y, L.floor[i], 0.55, open)) continue; const o = add(W, kind, x, y, L.floor[i], a); set(o, 'walk'); ev.push({ e: 'new', f: o.id }); break; } } if (f.t >= 30) { set(f, 'walk'); f.cool = 10; } return; }
  if (f.act === 'walk') {
    if (L.part[cellAt(L, man.x, man.y)] !== L.lair) { const den = L.den; f.cool = Math.max(f.cool, 8); if (dist(f, den) > 1) go(L, W, f, den, K.speed * 1.5, false, open, 0.2, W.home || (W.home = paths(L, [den], open))); return; } // nobody at home: he waits out of sight
    const x = f.x, y = f.y; if (d > 3.2 || !seen) { const v = K.speed * quick * (angry ? 1.45 : 1); if (f.round > 0) { f.round--; aside(L, f, man, v, open); } else if (!go(L, W, f, man, v, seen, open, 0.12) && (f.jam = (f.jam || 0) + 1) > 6) { f.jam = 0; f.round = 24; } /* too big for this corner: round it */ } else face(f, man.x, man.y, 0.12); if (leaves(L, f)) { f.x = x; f.y = y; } if (f.cool > 0) return;
  }
  PLAN[f.kind](L, W, f, K, man, d, seen, open, ev, dice, quick, angry);
}
const leaves = (L, f) => [[f.r + 0.3, 0], [-f.r - 0.3, 0], [0, f.r + 0.3], [0, -f.r - 0.3]].some(([a, b]) => { const i = cellAt(L, f.x + a, f.y + b); return i >= 0 && !L.wall[i] && L.part[i] !== L.lair; });
const PLAN = {
  /** Walnuts from his jaws, and a boot for whoever comes too near. */
  B(L, W, f, K, man, d, seen, open, ev, dice, quick, angry) {
    if (f.act === 'walk') { if (d < BOOT - 1.6 && (!seen || dice() < 0.65)) set(f, 'stomp'); else if (seen) set(f, 'crack'); }
    else if (f.act === 'crack') { face(f, man.x, man.y, 0.12); if (f.t === CRACK || (angry && f.t === CRACK + 9)) { const n = (angry ? 5 : 4) + (quick > 1.3 ? 2 : 0); for (let k = 0; k < n; k++) toss(L, W, f, man, 'nut', NUT * Math.min(1.35, quick), K.hurt, 3.1, ev, (k - (n - 1) / 2) * 0.17 + (f.t > CRACK ? 0.085 : 0)); } if (f.t >= CRACK + (angry ? 18 : 12)) { set(f, 'walk'); f.cool = (angry ? 22 : 34) + dice() * 26; } }
    else if (f.act === 'stomp') { if (f.t === STOMP) boom(L, W, f, BOOT, 24, open, ev); if (f.t >= STOMP + 12) { set(f, 'walk'); f.cool = 30 + dice() * 20; } } else set(f, 'walk');
  },
  /** Leaps half across the ring and lands with a thud, or fires crackers by the armful. */
  U(L, W, f, K, man, d, seen, open, ev, dice, quick, angry) {
    if (f.act === 'walk') { if (!seen) return; if (dice() < 0.5) set(f, 'crouch'); else set(f, 'aim'); }
    else if (f.act === 'crouch') { face(f, man.x, man.y, 0.2); if (f.t >= CROUCH) { f.dir = Math.atan2(man.y - f.y, man.x - f.x); f.far = Math.min(11, Math.max(2, d)) / (LEAP * DT); set(f, 'leap'); } }
    else if (f.act === 'leap') { const x = f.x, y = f.y; walk(L, f, Math.cos(f.dir) * f.far * DT, Math.sin(f.dir) * f.far * DT, DT, f.r * 0.8, open); if (leaves(L, f)) { f.x = x; f.y = y; } if (f.t >= LEAP) { boom(L, W, f, THUD, 30, open, ev); f.twice = angry && !f.twice; set(f, 'thud'); } }
    else if (f.act === 'thud') { if (f.t >= (f.twice ? 6 : 16)) { set(f, f.twice && seen ? 'crouch' : 'walk'); f.cool = 24 + dice() * 20; } }
    else if (f.act === 'aim') { face(f, man.x, man.y, 0.14); const n = angry ? 5 : 3; if (f.t >= LOAD && (f.t - LOAD) % 5 === 0 && seen) toss(L, W, f, man, 'rocket', ROCKET * Math.min(1.35, quick), K.hurt, 2.6, ev, (dice() - 0.5) * 0.22, { low: true, blast: SPLASH + 0.3 }); if (f.t >= LOAD + n * 5) { set(f, 'walk'); f.cool = (angry ? 20 : 34) + dice() * 24; } } else set(f, 'walk');
  },
  /** Sweeps the room with his guns, sends up crackers, and stamps his foot. Run with the sweep, or hide. */
  M(L, W, f, K, man, d, seen, open, ev, dice, quick, angry) {
    if (f.act === 'walk') { if (d < BOOT - 1.4 && dice() < 0.7) set(f, 'stomp'); else if (seen) set(f, dice() < 0.6 ? 'spin' : 'aim'); }
    else if (f.act === 'spin') { face(f, man.x, man.y, 0.16); if (f.t >= SPIN) { f.dir = Math.atan2(man.y - f.y, man.x - f.x); f.side = dice() < 0.5 ? -1 : 1; set(f, 'spray'); } }
    else if (f.act === 'spray') { const n = SPRAY + (angry ? 18 : 0), q = f.t / n, a = f.dir + f.side * (angry ? Math.sin(q * 6.283) * 0.62 : (q - 0.35) * 1.25); f.a = a; if (f.t % (quick > 1.3 ? 1 : 2) === 0) toss(L, W, f, man, 'dart', DART, K.hurt, 1.9, ev, 0, { a0: a }); if (f.t >= n) { set(f, 'walk'); f.cool = (angry ? 18 : 30) + dice() * 22; } }
    else if (f.act === 'aim') { face(f, man.x, man.y, 0.14); if (f.t === LOAD || (angry && f.t === LOAD + 9)) for (const o of [-0.3, 0, 0.3]) toss(L, W, f, man, 'rocket', ROCKET * Math.min(1.35, quick), 28, 3.6, ev, o, { low: true, blast: SPLASH }); if (f.t >= LOAD + 14) { set(f, 'walk'); f.cool = (angry ? 18 : 30) + dice() * 22; } }
    else if (f.act === 'stomp') { if (f.t === STOMP) boom(L, W, f, BOOT, 28, open, ev); if (f.t >= STOMP + 10) { set(f, 'walk'); f.cool = 20 + dice() * 20; } } else set(f, 'walk');
  },
};
/** A toy bursts. Ducks take whatever stands next to them along. own: it did this itself, and people get hurt too. */
export function burst(L, W, f, by, ev, own = false) {
  if (f.act === 'gone') return; f.hp = 0; set(f, 'gone'); ev.push({ e: 'gone', id: f.id, by, own });
  if (f.kind !== 'd') return; ev.push({ e: 'bang', x: f.x, y: f.y, z: f.z });
  if (own) for (const h of W.near || []) if (h && h.ok) { const d = dist(f, h); if (d < BANG && Math.abs(h.z - f.z) < 1.5) bite(W, f, h, KINDS.d.hurt * (1 - (d / BANG) * 0.6), ev); }
  if (!own) for (const o of W.foes) if (o !== f && o.act !== 'gone' && dist(o, f) - o.r < BANG) harm(L, W, o, 50, by, ev, Math.random, true);
}
/** Is this knight's shield between him and somebody at (x, y)? */
export const shielded = (f, x, y) => f.kind === 'k' && /^(walk|lift|sleep|hurt)$/.test(f.act) && Math.abs(near(f.a, Math.atan2(y - f.y, x - f.x))) < SHIELD;
/** Hurts a toy. by: whose doing it was. round: it goes round a shield. */
export function harm(L, W, f, n, by, ev, dice = Math.random, round = false) {
  if (!f || f.act === 'gone' || !(n > 0)) return 0; const K = KINDS[f.kind], h = !round && f.kind === 'k' && by !== null && by !== undefined && (W.near || []).find((q) => q && q.i === by); if (h && shielded(f, h.x, h.y)) { n *= TIN; ev.push({ e: 'clang', id: f.id }); }
  n = Math.min(n, f.hp); if (f.act === 'roar' && K.boss) n *= 0.5; f.hp -= n; if (by !== null && by !== undefined) f.by[by] = (f.by[by] || 0) + n;
  if (f.act === 'sleep') wake(L, W, f, ev); if (f.hp <= 0.01) { burst(L, W, f, by, ev); return n; }
  if (!K.boss && n >= f.max * 0.2 && !/^(hop|pop|fuse|bite|dash|lift)$/.test(f.act) && dice() < 0.8 / MOODS[W.mood].quick) set(f, 'hurt'); return n;
}
/** A pudding lands. */
export function splash(L, W, x, y, z, r, n, by, ev) { const open = doors(W); for (const f of W.foes.slice()) { if (f.act === 'gone') continue; const d = Math.max(0, Math.hypot(f.x - x, f.y - y) - f.r); if (d < r && sees(L, { x, y, z: Math.max(z, f.z + 0.3) }, { x: f.x, y: f.y, z: f.z + f.h * 0.6 }, open)) harm(L, W, f, n * (1 - (d / r) * 0.6), by, ev, Math.random, true); } }
/** Where a shot is, at tick k. */
export const along = (s, k) => { const m = (k - s.k) * DT * s.v; return { x: s.x + s.dx * m, y: s.y + s.dy * m, z: s.z + s.dz * m, m }; };
/** Does this shot touch somebody between two moments? h: { x, y, z } */
export function grazes(s, k0, k1, h, r = 0.42) { const a = along(s, k0), b = along(s, k1), dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, q = l ? Math.max(0, Math.min(1, ((h.x - a.x) * dx + (h.y - a.y) * dy) / l)) : 0, x = a.x + dx * q, y = a.y + dy * q, z = a.z + (b.z - a.z) * q; return Math.hypot(h.x - x, h.y - y) < r && z > h.z && z < h.z + 1.75; }
export { CELL };
