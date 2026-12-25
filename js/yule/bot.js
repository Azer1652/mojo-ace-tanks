// The elves who come along. They shoot what they see, stay near whoever leads, and help friends up.
// Without people around they do a whole level by themselves.
import { paths, onward, sees, cellAt, shut, RISE, CELL } from './world.js';
import { KINDS, along, shielded } from './foes.js';
import { RUN, EYE, turn, loaded } from './hero.js';
import { wants, GOODS } from './arms.js';
import { next } from './way.js';

/** turn: how fast they look round, radians a second. sharp: how well they aim before they shoot. late: seconds before they react. trigger: how often they shoot when they could. */
const LEVELS = {
  easy: { turn: 2.6, sharp: 0.22, late: 0.75, trigger: 0.45 },
  normal: { turn: 4, sharp: 0.13, late: 0.4, trigger: 0.7 },
  hard: { turn: 7, sharp: 0.07, late: 0.15, trigger: 1 },
};
export const newMind = (level) => ({ level: LEVELS[level] ? level : 'normal', foe: -1, since: 0, side: 1, swap: 0, goal: null, field: null, fresh: 0, at: '', stuck: 0, x: 0, y: 0 });

/** What elf i does in the next dt seconds. T: { L, W, open, may, men: [{ h, down, bot, out }], keys, done, taken, reach }. → { ahead, side, fire } ; turns h.a itself */
export function think(T, i, m, dt, dice) { const h = T.men[i].h, o = plan(T, i, m, dt, dice), at = cellAt(T.L, h.x, h.y); return at >= 0 && T.L.pool[at] ? climb(T.L, h, at, o, T.open) : dry(T.L, h, o); }
/** Somehow in the cocoa: out of it, the shortest way. */
function climb(L, h, from, o, open) {
  const via = new Map([[from, from]]); let ring = [from], to = -1;
  while (ring.length && to < 0) { const more = []; for (const i of ring) for (const j of [i - 1, i + 1, i - L.w, i + L.w]) { if (to >= 0 || via.has(j) || shut(L, j, open) || L.floor[j] > L.floor[i] + RISE) continue; via.set(j, i); if (L.pool[j]) more.push(j); else to = j; } ring = more; }
  if (to < 0) return o; while (via.get(to) !== from) to = via.get(to);
  const a = Math.atan2((Math.floor(to / L.w) + 0.5) * CELL - h.y, ((to % L.w) + 0.5) * CELL - h.x) - h.a; o.ahead = Math.cos(a); o.side = Math.sin(a); return o;
}
/** Nobody walks into boiling cocoa. */
function dry(L, h, o) { const c = Math.cos(h.a), s = Math.sin(h.a), hot = (a, b) => { const l = Math.hypot(a, b); if (l < 0.05) return false; const k = 0.7 / l; return !!L.pool[cellAt(L, h.x + (c * a - s * b) * k, h.y + (s * a + c * b) * k)]; }; if (hot(o.ahead, o.side)) { if (!hot(o.ahead, 0)) o.side = 0; else if (!hot(0, o.side)) o.ahead = 0; else o.ahead = o.side = 0; } return o; }
function plan(T, i, m, dt, dice = Math.random) {
  const V = LEVELS[m.level], { L, W, open } = T, h = T.men[i].h, out = { ahead: 0, side: 0, fire: false }, eye = { x: h.x, y: h.y, z: h.z + EYE }; m.swap -= dt; if (m.swap <= 0) { m.swap = 0.8 + dice() * 1.6; m.side = dice() < 0.5 ? -1 : 1; }
  let foe = null, best = 1e9; for (const f of W.foes) { if (f.act === 'gone' || f.act === 'sleep') continue; const d = Math.hypot(f.x - h.x, f.y - h.y) - (f.id === m.foe ? 2 : 0) - (/[dgk]/.test(f.kind) && d_(f, h) < 7 ? 5 : 0); if (d < Math.min(best, 24) && ((W.k + f.id) % 3 ? f.id === m.foe : sees(L, eye, { x: f.x, y: f.y, z: f.z + KINDS[f.kind].eye }, open))) { best = d; foe = f; } }
  if (!foe) m.foe = -1; else if (foe.id !== m.foe) { m.foe = foe.id; m.since = 0; } else m.since += dt;
  const move = (a, v) => { out.ahead += Math.cos(a - h.a) * v; out.side += Math.sin(a - h.a) * v; }, look = (a) => { const d = turn(a - h.a), s = V.turn * dt; h.a = turn(h.a + Math.max(-s, Math.min(s, d))); return Math.abs(turn(a - h.a)); };
  // Out of the way of whatever comes flying.
  for (const s of W.shots) { const p = along(s, W.k), dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy), t = dx * s.dx + dy * s.dy; if (t < 0 || d > (s.blast ? 8 : 6)) continue; const off = dx * s.dy - dy * s.dx; if (Math.abs(off) < (s.blast || 0.8) && m.level !== 'easy') { move(Math.atan2(s.dy, s.dx) + (off > 0 ? -1.57 : 1.57), 0.9); break; } }
  // Whoever is near helps a fallen friend. If nobody is near a person, the nearest elf comes running from further away.
  const nearest = (o, d) => !T.men.some((q, k) => k !== i && q.bot && !q.down && !q.out && d_(q.h, o.h) < d), friend = T.men.find((o, k) => { if (k === i || !o.down || o.out) return false; const d = d_(o.h, h); return d < 14 || (!o.bot && d < 30 && nearest(o, d)); });
  if (foe) {
    const a = Math.atan2(foe.y - h.y, foe.x - h.x), off = look(a), d = Math.hypot(foe.x - h.x, foe.y - h.y); if (m.since > V.late && off < V.sharp + foe.r / d * 0.5 && dice() < V.trigger) out.fire = true;
    const thick = KINDS[foe.kind].hp > 110, many = W.foes.filter((f) => f.act !== 'gone' && f.act !== 'sleep' && d_(f, foe) < 4).length, shut = shielded(foe, h.x, h.y);
    h.arm = loaded(h, 'big') && d > 5 && (many > 5 || KINDS[foe.kind].boss) ? 'big' : loaded(h, 'pud') && d > 5 && (thick || many > 1 || shut) ? 'pud' : loaded(h, 'light') && d < 11 && (many > 1 || thick) ? 'light' : loaded(h, 'cane') && d < 9 ? 'cane' : loaded(h, 'light') && d < 11 ? 'light' : 'snow';
    const want = KINDS[foe.kind].boss ? 10 : { d: 8, j: 5.5, t: 9, n: 8, k: 7, g: 7 }[foe.kind] || 6; if (!friend || d < 4) { move(a, d < want - 1.5 ? -0.8 : d > want + 4 ? 0.7 : 0); move(a + 1.57 * m.side, 0.6); return out; }
  }
  // Where to? (The presents are for the people.) A fallen friend, something useful near by, whoever leads, or the next thing to be done.
  const g = friend ? { x: friend.h.x, y: friend.h.y, close: 1 } : errand(T, i, h, m) || { x: h.x, y: h.y, close: 1 }, name = `${cellAt(L, g.x, g.y)} ${W.open.length} ${T.keys.length}`; m.fresh -= dt;
  if (Math.hypot(g.x - h.x, g.y - h.y) < g.close) return out; if (m.at !== name || m.fresh <= 0 || !m.field) { m.at = name; m.fresh = 1.5; m.field = paths(L, [g], T.may, m.field || undefined); }
  const n = onward(L, m.field, h, T.may) || g, a = Math.atan2(n.y - h.y, n.x - h.x); if (!foe) look(a); move(a, L.slick[cellAt(L, h.x, h.y)] ? 0.75 : 1);
  // Not getting anywhere: sideways for a moment.
  if ((m.stuck += dt) > 0.7) { if (Math.hypot(h.x - m.x, h.y - m.y) < RUN * 0.12) m.dodge = 0.5; m.x = h.x; m.y = h.y; m.stuck = 0; } if (m.dodge > 0) { m.dodge -= dt; move(a + 1.57 * m.side, 1.2); }
  return out;
}
const d_ = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function errand(T, i, h, m) {
  const { L, W } = T, mine = T.taken[i], good = L.things.filter((t) => GOODS[t.kind] && !GOODS[t.kind].key && t.kind !== '$' && !mine.has(t.id) && wants(h, t.kind) && d_(t, h) < (t.id === m.goal ? 60 : h.hp < 45 ? 20 : 9) && T.reach(t)); good.sort((a, b) => (b.id === m.goal) - (a.id === m.goal) || d_(a, h) - d_(b, h)); m.goal = good.length ? good[0].id : null; if (good.length) return { ...good[0], close: 0.4 }; // whoever went for a pie gets that pie, or they would never make up their mind
  const boss = T.men.find((o) => !o.bot && !o.out && !o.down && !o.away); if (boss) return d_(boss.h, h) > 4.5 + (i % 4) * 1.2 ? { x: boss.h.x, y: boss.h.y, close: 1 } : null;
  const up = (o) => !o.out && !o.down && !o.away, l = T.men.find(up); if (l && i !== T.men.indexOf(l)) { return d_(l.h, h) > 4.5 + (i % 4) * 1.2 ? { x: l.h.x, y: l.h.y, close: 1 } : null; }
  // Leading: arm yourself, find what opens the doors, and then the boss or the way out.
  if (!m.aim || W.k >= m.aim.till) m.aim = { till: W.k + 12, to: next(L, h, { open: T.open, keys: T.keys, done: T.done, foes: W.foes, taken: mine, arms: true }) }; return m.aim.to && { ...m.aim.to, close: 0.35 };
}
