// The toys that have gone mad, and how they think. Only the host runs this, twenty times a second.
// Everything a toy is about to do can be seen coming.
import { walk, ray, sees, paths, onward, cellAt, fits, CELL } from './world.js';

export const BEAT = 50, DT = BEAT / 1000;
// hp: how much it takes. r, h: how wide and high. speed: metres a second. hurt: what it does to you. points: for whoever pops it.
export const KINDS = {
  s: { name: 'Wind-up soldier', hp: 45, r: 0.42, h: 1.5, speed: 2.3, hurt: 11, points: 30, eye: 1.1, far: 15 },
  j: { name: 'Jack-in-the-box', hp: 80, r: 0.55, h: 1.6, speed: 5.8, hurt: 18, points: 50, eye: 1.2, far: 9 },
  d: { name: 'Rubber duck', hp: 16, r: 0.36, h: 0.65, speed: 4.1, hurt: 18, points: 15, eye: 0.5, far: 17 },
  B: { name: 'The Nutcracker King', hp: 2600, r: 1.25, h: 4.1, speed: 2, hurt: 13, points: 600, eye: 3.1, far: 60 },
};
export const MOODS = { gentle: { name: 'Gentle', hp: 0.8, hurt: 0.5, quick: 0.8 }, lively: { name: 'Lively', hp: 1, hurt: 1, quick: 1 }, wild: { name: 'Wild', hp: 1.25, hurt: 1.4, quick: 1.25 } };
/** Ticks: raising the gun, crouching, in the air, leaning in, quacking, cracking a nut, lifting a boot. */
export const AIM = 12, SQUAT = 9, HOP = 9, BITE = 9, FUSE = 11, CRACK = 16, STOMP = 20, POP = 12, OUCH = 6, ROAR = 44;
export const REACH = 2.1, BANG = 2.5, BOOT = 6;
const CORK = 11.5, NUT = 12.5;

/** n: how many people and elves it is up against. */
export function newToys(L, n = 1, mood = 'lively', dice = Math.random) {
  const W = { k: 0, n, mood: MOODS[mood] ? mood : 'lively', foes: [], shots: [], open: [], ids: 0, called: 0, fixed: 0 };
  for (const t of L.things) if (KINDS[t.kind]) add(W, t.kind, t.x, t.y, L.floor[cellAt(L, t.x, t.y)], dice() * 6.28);
  return W;
}
export function add(W, kind, x, y, z, a) {
  const K = KINDS[kind], m = MOODS[W.mood], crowd = kind === 'B' ? 1 + 0.62 * (W.n - 1) : 1 + 0.28 * (W.n - 1), hp = Math.round(K.hp * m.hp * crowd);
  const f = { id: W.ids++, kind, x, y, z, vz: 0, r: K.r, h: K.h, a, hp, max: hp, act: 'sleep', t: 0, to: -1, cool: 0, lost: 0, side: 1, by: {} }; W.foes.push(f); return f;
}
const set = (f, act) => { f.act = act; f.t = 0; };
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const near = (a, b) => { let d = b - a; d -= Math.round(d / 6.2832) * 6.2832; return d; };
const face = (f, x, y, most) => { const d = near(f.a, Math.atan2(y - f.y, x - f.x)); f.a += Math.max(-most, Math.min(most, d)); return Math.abs(d); };

/** The doors that are open, as a set. What is worked out from the rest is not kept: see pack(). */
export const doors = (W) => (W.set && W.set.size === W.open.length ? W.set : (W.set = new Set(W.open)));
export const pack = ({ set, field, near, home, ...W }) => W;

/** One tick. heroes: [{ i, x, y, z, ok }], ok: somebody to be afraid of. Puts what happens in ev. */
export function step(L, W, heroes, ev, dice = Math.random) {
  W.k++; W.near = heroes; const open = doors(W), men = heroes.filter((h) => h && h.ok), quick = MOODS[W.mood].quick;
  if (!W.field || W.k % 6 === 0) W.field = paths(L, men, open, W.field);
  for (const f of W.foes) {
    if (f.act === 'gone') continue; f.t++; const K = KINDS[f.kind]; if (f.cool > 0) f.cool -= quick;
    let man = null, best = 1e9; for (const h of men) { const d = dist(f, h) + (h.i === f.to ? -2 : 0); if (d < best) { best = d; man = h; } } const d = man ? dist(f, man) : 1e9, eye = { x: f.x, y: f.y, z: f.z + K.eye };
    const seen = man && d < 30 && (W.k + f.id) % 3 === 0 ? (f.saw = sees(L, eye, { x: man.x, y: man.y, z: man.z + 1 }, open)) : man && f.saw; if (man) f.to = man.i;
    if (f.act === 'sleep') { if (f.kind !== 'B' && man && d < K.far && seen) wake(L, W, f, ev); continue; }
    if (!man) { if (f.act !== 'walk' && f.kind !== 'B') { set(f, 'walk'); } if (f.act !== 'roar') continue; }
    THINK[f.kind](L, W, f, K, man, d, seen, open, ev, dice, quick);
    if (f.act !== 'gone' && f.kind !== 'B') apart(L, W, f, open);
  }
  for (const s of W.shots) s.left -= DT; W.shots = W.shots.filter((s) => s.left > 0);
}
/** A toy notices somebody, and tells those next to it. */
export function wake(L, W, f, ev, deep = 0) {
  if (f.act !== 'sleep') return; set(f, f.kind === 'B' ? 'roar' : f.kind === 'j' ? 'pop' : 'walk'); f.cool = 14 + (f.id % 5) * 6; ev.push({ e: 'wake', id: f.id });
  if (deep < 2 && f.kind !== 'B') for (const o of W.foes) if (o.act === 'sleep' && o.kind !== 'B' && dist(o, f) < 6.5 && !ray(L, f.x, f.y, f.z + 1, (o.x - f.x) / 7, (o.y - f.y) / 7, 0, dist(o, f), doors(W)).hit) wake(L, W, o, ev, deep + 1);
}
/** Toys do not stand inside each other. */
function apart(L, W, f, open) { for (const o of W.foes) { if (o === f || o.act === 'gone' || o.kind === 'B') continue; const dx = f.x - o.x, dy = f.y - o.y, d = Math.hypot(dx, dy), r = (f.r + o.r) * 0.95; if (d > r || d < 1e-4) continue; const p = ((r - d) / d) * 0.35, x = f.x + dx * p, y = f.y + dy * p; if (fits(L, x, y, f.z, f.r * 0.9, open)) { f.x = x; f.y = y; } } }
/** Walks towards somebody: straight if that is possible, or else round the corner. */
function go(L, W, f, man, speed, seen, open, turnBy = 0.35, field = W.field) {
  let to = null; if (seen && Math.abs(man.z - f.z) < 0.6 && !blocked(L, f, man, open)) to = man; else to = onward(L, field, f, open) || (seen ? man : null); if (!to) return false;
  face(f, to.x, to.y, turnBy); const c = Math.atan2(to.y - f.y, to.x - f.x), x = f.x, y = f.y; walk(L, f, Math.cos(c) * speed * DT, Math.sin(c) * speed * DT, DT, f.r * 0.9, open); return Math.hypot(f.x - x, f.y - y) > speed * DT * 0.3;
}
/** Crates at knee height: you can see over them, but not walk through. */
const blocked = (L, f, o, open) => { const dx = o.x - f.x, dy = o.y - f.y, l = Math.hypot(dx, dy) || 1, px = (-dy / l) * f.r, py = (dx / l) * f.r; return [1, -1].some((s) => ray(L, f.x + px * s, f.y + py * s, f.z + 0.6, dx / l, dy / l, 0, l, open).hit); };
/** Throws something at somebody. off: that much beside it. */
function toss(L, W, f, man, what, speed, hurt, high, ev, off = 0) {
  const a = Math.atan2(man.y - f.y, man.x - f.x) + off, x = f.x + Math.cos(a) * f.r, y = f.y + Math.sin(a) * f.r, z = f.z + high, d = Math.max(1, Math.hypot(man.x - x, man.y - y)), p = Math.atan2(man.z + 0.95 - z, d), c = Math.cos(p);
  const s = { id: W.ids++, what, from: f.id, x, y, z, dx: Math.cos(a) * c, dy: Math.sin(a) * c, dz: Math.sin(p), v: speed, k: W.k, hurt: Math.round(hurt * MOODS[W.mood].hurt) }; s.left = ray(L, x, y, z, s.dx, s.dy, s.dz, 60, doors(W)).d / speed; W.shots.push(s); ev.push({ e: 'shot', s }); return s;
}
const bite = (W, f, h, n, ev) => ev.push({ e: 'bite', i: h.i, hurt: Math.round(n * MOODS[W.mood].hurt), x: f.x, y: f.y, id: f.id });

const THINK = {
  /** Marches up, raises the gun, pops the cork. */
  s(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'walk') {
      if (seen && d < K.far * 0.8 && f.cool <= 0) return set(f, 'aim');
      if (seen && d < 4) { face(f, man.x, man.y, 0.3); const a = Math.atan2(man.y - f.y, man.x - f.x) + 1.5708 * f.side; if (walk(L, f, Math.cos(a) * K.speed * DT * 0.7, Math.sin(a) * K.speed * DT * 0.7, DT, f.r * 0.9, open)) f.side = -f.side; } else go(L, W, f, man, K.speed * quick, seen, open);
    } else if (f.act === 'aim') { face(f, man.x, man.y, 0.25); if (f.t >= AIM / quick) { set(f, 'shoot'); toss(L, W, f, man, 'cork', CORK * quick, K.hurt, 1.05, ev, (dice() - 0.5) * 0.12); } } else if (f.act === 'shoot') { if (f.t >= 7) { set(f, 'walk'); f.cool = 18 + dice() * 26; if (dice() < 0.5) f.side = -f.side; } } else if (f.t >= OUCH) { set(f, 'walk'); }
  },
  /** Sits in its box. Pops out, and hops after you: crouch, jump, crouch, and then the headbutt. */
  j(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'pop') { if (f.t >= POP) set(f, 'squat'); } else if (f.act === 'squat' || f.act === 'walk') {
      const to = seen && !blocked(L, f, man, open) ? man : onward(L, W.field, f, open) || man; face(f, to.x, to.y, 0.5); if (seen && d < REACH - 0.2 && f.cool <= 0) return set(f, 'bite'); if (f.t >= SQUAT / quick && d > 1.3) { f.dir = Math.atan2(to.y - f.y, to.x - f.x) + (dice() - 0.5) * 0.35; f.far = Math.min(1, Math.max(0.35, dist(f, to) / (K.speed * HOP * DT))); if (to !== man) f.far = Math.min(1, dist(f, to) / (K.speed * HOP * DT) + 0.1); set(f, 'hop'); }
    } else if (f.act === 'hop') { walk(L, f, Math.cos(f.dir) * K.speed * f.far * DT, Math.sin(f.dir) * K.speed * f.far * DT, DT, f.r * 0.85, open); if (f.t >= HOP) set(f, 'squat'); } else if (f.act === 'bite') { face(f, man.x, man.y, 0.12); if (f.t === BITE) { if (d < REACH + 0.3 && seen) bite(W, f, man, K.hurt, ev); } if (f.t >= BITE + 9) { set(f, 'squat'); f.cool = 12; } } else if (f.t >= OUCH) set(f, 'squat');
  },
  /** Runs at you, quacks, and bursts. */
  d(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'fuse') { if (f.t >= FUSE) burst(L, W, f, null, ev, true); return; } if (d < 1.5 && seen) return set(f, 'fuse'); if (f.act !== 'walk') set(f, 'walk');
    go(L, W, f, man, K.speed * quick, seen, open, 0.6);
  },
  /** The Nutcracker King: walnuts from his jaws, a boot for whoever comes too near, and ducks when he gets worried. */
  B(L, W, f, K, man, d, seen, open, ev, dice, quick) {
    if (f.act === 'roar') { if (f.t >= ROAR) set(f, 'walk'); return; } const part = f.hp / f.max, angry = part < 0.5; if (angry && !f.angry) { f.angry = 1; set(f, 'roar'); f.t = ROAR - 24; ev.push({ e: 'angry', id: f.id }); return; }
    const due = part < 0.25 ? 3 : part < 0.5 ? 2 : part < 0.75 ? 1 : 0; if (f.act === 'walk' && W.called < due) { W.called++; set(f, 'call'); }
    if (f.act === 'walk') {
      if (L.part[cellAt(L, man.x, man.y)] !== 0) { man = { x: L.tree[0][0] + 1, y: L.tree[0][1] - 7, z: 0 }; f.cool = Math.max(f.cool, 8); if (dist(f, man) > 1) go(L, W, f, man, K.speed * 1.5, false, open, 0.2, W.home || (W.home = paths(L, [man], open))); return; } // nobody in the hall: he waits behind the tree, out of sight
      const x = f.x, y = f.y; if (d > 3.2 || !seen) go(L, W, f, man, K.speed * quick * (angry ? 1.45 : 1), seen, open, 0.12); else face(f, man.x, man.y, 0.12); if (L.part[cellAt(L, f.x, f.y + f.r + CELL)] !== 0) { f.x = x; f.y = y; } /* he never leaves his hall */ if (f.cool > 0) return; if (d < BOOT - 1.6 && (!seen || dice() < 0.65)) set(f, 'stomp'); else if (seen) set(f, 'crack');
    } else if (f.act === 'crack') { face(f, man.x, man.y, 0.12); if (f.t === CRACK || (angry && f.t === CRACK + 9)) { const n = angry ? 5 : 4; for (let k = 0; k < n; k++) toss(L, W, f, man, 'nut', NUT * quick, K.hurt, 3.1, ev, (k - (n - 1) / 2) * 0.17 + (f.t > CRACK ? 0.085 : 0)); } if (f.t >= CRACK + (angry ? 18 : 12)) { set(f, 'walk'); f.cool = (angry ? 22 : 34) + dice() * 26; } } else if (f.act === 'stomp') {
      if (f.t === STOMP) { ev.push({ e: 'boom', x: f.x, y: f.y, z: f.z, r: BOOT }); for (const h of W.near || []) if (h.ok && dist(f, h) < BOOT && sees(L, { x: f.x, y: f.y, z: f.z + 1 }, { x: h.x, y: h.y, z: h.z + 1 }, open)) bite(W, f, h, 24 * (1 - dist(f, h) / BOOT / 2), ev); } if (f.t >= STOMP + 12) { set(f, 'walk'); f.cool = 30 + dice() * 20; }
    } else if (f.act === 'call') { if (f.t === 16) { ev.push({ e: 'call' }); for (let k = 0, n = 3 + Math.min(5, W.n); k < n; k++) for (let q = 0; q < 12; q++) { const a = dice() * 6.28, r = 5 + dice() * 7, x = f.x + Math.cos(a) * r, y = f.y + Math.sin(a) * r, i = cellAt(L, x, y); if (i < 0 || W.field[i] === 255 || !fits(L, x, y, L.floor[i], 0.4, open)) continue; const q2 = add(W, 'd', x, y, L.floor[i], a); set(q2, 'walk'); ev.push({ e: 'new', f: q2.id }); break; } } if (f.t >= 30) { set(f, 'walk'); f.cool = 10; } } else set(f, 'walk');
  },
};
/** A toy bursts. Ducks take whatever stands next to them along. own: it did this itself, and people get hurt too. */
export function burst(L, W, f, by, ev, own = false) {
  if (f.act === 'gone') return; f.hp = 0; set(f, 'gone'); ev.push({ e: 'gone', id: f.id, by, own });
  if (f.kind !== 'd') return; ev.push({ e: 'bang', x: f.x, y: f.y, z: f.z });
  if (own) for (const h of W.near || []) if (h && h.ok) { const d = dist(f, h); if (d < BANG && Math.abs(h.z - f.z) < 1.5) bite(W, f, h, KINDS.d.hurt * (1 - (d / BANG) * 0.6), ev); }
  if (!own) for (const o of W.foes) if (o !== f && o.act !== 'gone' && dist(o, f) - o.r < BANG) harm(L, W, o, 50, by, ev);
}
/** Hurts a toy. by: whose doing it was. */
export function harm(L, W, f, n, by, ev, dice = Math.random) {
  if (!f || f.act === 'gone' || !(n > 0)) return 0; n = Math.min(n, f.hp); if (f.act === 'roar' && f.kind === 'B') n *= 0.5; f.hp -= n; if (by !== null && by !== undefined) f.by[by] = (f.by[by] || 0) + n;
  if (f.act === 'sleep') wake(L, W, f, ev); if (f.hp <= 0.01) { burst(L, W, f, by, ev); return n; }
  if (f.kind !== 'B' && n >= f.max * 0.2 && !/^(hop|pop|fuse|bite)$/.test(f.act) && dice() < 0.8) set(f, 'hurt'); return n;
}
/** A pudding lands. */
export function splash(L, W, x, y, z, r, n, by, ev) { const open = doors(W); for (const f of W.foes.slice()) { if (f.act === 'gone') continue; const d = Math.max(0, Math.hypot(f.x - x, f.y - y) - f.r); if (d < r && sees(L, { x, y, z: Math.max(z, f.z + 0.3) }, { x: f.x, y: f.y, z: f.z + f.h * 0.6 }, open)) harm(L, W, f, n * (1 - (d / r) * 0.6), by, ev); } }
/** Where a shot is, at tick k. */
export const along = (s, k) => { const m = (k - s.k) * DT * s.v; return { x: s.x + s.dx * m, y: s.y + s.dy * m, z: s.z + s.dz * m, m }; };
/** Does this shot touch somebody between two moments? h: { x, y, z } */
export function grazes(s, k0, k1, h, r = 0.42) { const a = along(s, k0), b = along(s, k1), dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, q = l ? Math.max(0, Math.min(1, ((h.x - a.x) * dx + (h.y - a.y) * dy) / l)) : 0, x = a.x + dx * q, y = a.y + dy * q, z = a.z + (b.z - a.z) * q; return Math.hypot(h.x - x, h.y - y) < r && z > h.z && z < h.z + 1.75; }
export { CELL };
