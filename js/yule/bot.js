// The elves who come along. They shoot what they see, stay near whoever leads, and help friends up.
// Without people around they do the whole workshop by themselves.
import { paths, onward, sees, cellAt, CELL } from './world.js';
import { KINDS, along } from './foes.js';
import { RUN, EYE, turn, loaded } from './hero.js';
import { wants, GOODS } from './arms.js';

/** turn: how fast they look round, radians a second. sharp: how well they aim before they shoot. late: seconds before they react. trigger: how often they shoot when they could. */
const LEVELS = {
  easy: { turn: 2.6, sharp: 0.22, late: 0.75, trigger: 0.45 },
  normal: { turn: 4, sharp: 0.13, late: 0.4, trigger: 0.7 },
  hard: { turn: 7, sharp: 0.07, late: 0.15, trigger: 1 },
};
export const newMind = (level) => ({ level: LEVELS[level] ? level : 'normal', foe: -1, since: 0, side: 1, swap: 0, goal: null, field: null, fresh: 0, at: '', stuck: 0, x: 0, y: 0 });

/** What elf i does in the next dt seconds. T: { L, W, open, men: [{ h, down, bot, out }], checks, gold, taken }. → { ahead, side, fire } ; turns h.a itself */
export function think(T, i, m, dt, dice = Math.random) {
  const V = LEVELS[m.level], { L, W, open } = T, h = T.men[i].h, out = { ahead: 0, side: 0, fire: false }, eye = { x: h.x, y: h.y, z: h.z + EYE }; m.swap -= dt; if (m.swap <= 0) { m.swap = 0.8 + dice() * 1.6; m.side = dice() < 0.5 ? -1 : 1; }
  let foe = null, best = 1e9; for (const f of W.foes) { if (f.act === 'gone' || f.act === 'sleep') continue; const d = Math.hypot(f.x - h.x, f.y - h.y) - (f.id === m.foe ? 2 : 0) - (f.kind === 'd' && d_(f, h) < 7 ? 5 : 0); if (d < Math.min(best, 24) && ((W.k + f.id) % 3 ? f.id === m.foe : sees(L, eye, { x: f.x, y: f.y, z: f.z + KINDS[f.kind].eye }, open))) { best = d; foe = f; } }
  if (!foe) m.foe = -1; else if (foe.id !== m.foe) { m.foe = foe.id; m.since = 0; } else m.since += dt;
  const move = (a, v) => { out.ahead += Math.cos(a - h.a) * v; out.side += Math.sin(a - h.a) * v; }, look = (a) => { const d = turn(a - h.a), s = V.turn * dt; h.a = turn(h.a + Math.max(-s, Math.min(s, d))); return Math.abs(turn(a - h.a)); };
  // Out of the way of whatever comes flying.
  for (const s of W.shots) { const p = along(s, W.k), dx = h.x - p.x, dy = h.y - p.y, d = Math.hypot(dx, dy), t = dx * s.dx + dy * s.dy; if (s.what === 'pud' || t < 0 || d > 6) continue; const off = dx * s.dy - dy * s.dx; if (Math.abs(off) < 0.8 && m.level !== 'easy') { move(Math.atan2(s.dy, s.dx) + (off > 0 ? -1.57 : 1.57), 0.9); break; } }
  const friend = T.men.find((o, k) => k !== i && o.down && !o.out && Math.hypot(o.h.x - h.x, o.h.y - h.y) < 14);
  if (foe) {
    const a = Math.atan2(foe.y - h.y, foe.x - h.x), off = look(a), d = Math.hypot(foe.x - h.x, foe.y - h.y); if (m.since > V.late && off < V.sharp + foe.r / d * 0.5 && dice() < V.trigger) out.fire = true;
    h.arm = loaded(h, 'pud') && d > 5 && (foe.kind === 'B' || W.foes.filter((f) => f.act !== 'gone' && f.act !== 'sleep' && d_(f, foe) < 4).length > 1) ? 'pud' : loaded(h, 'cane') && d < 9 ? 'cane' : 'snow';
    const want = foe.kind === 'B' ? 9 : foe.kind === 'd' ? 8 : foe.kind === 'j' ? 5.5 : 6; if (!friend || d < 4) { move(a, d < want - 1.5 ? -0.8 : d > want + 4 ? 0.7 : 0); move(a + 1.57 * m.side, 0.6); return out; }
  }
  // Where to? (The presents are for the people.) A fallen friend, something useful near by, whoever leads, or the next thing to be done.
  const g = friend ? { x: friend.h.x, y: friend.h.y, close: 1 } : errand(T, i, h) || { x: h.x, y: h.y, close: 1 }, name = `${cellAt(L, g.x, g.y)} ${W.open.length} ${T.gold}`; m.fresh -= dt;
  if (Math.hypot(g.x - h.x, g.y - h.y) < g.close) return out; if (m.at !== name || m.fresh <= 0 || !m.field) { m.at = name; m.fresh = 1.5; m.field = paths(L, [g], T.may, m.field || undefined); }
  const n = onward(L, m.field, h, T.may) || g, a = Math.atan2(n.y - h.y, n.x - h.x); if (!foe) look(a); move(a, 1);
  // Not getting anywhere: sideways for a moment.
  if ((m.stuck += dt) > 0.7) { if (Math.hypot(h.x - m.x, h.y - m.y) < RUN * 0.12) m.dodge = 0.5; m.x = h.x; m.y = h.y; m.stuck = 0; } if (m.dodge > 0) { m.dodge -= dt; move(a + 1.57 * m.side, 1.2); }
  return out;
}
const d_ = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function errand(T, i, h) {
  const { L, W } = T, mine = T.taken[i], good = L.things.filter((t) => !KINDS[t.kind] && t.kind !== 'K' && t.kind !== '$' && !mine.has(t.id) && wants(h, t.kind) && d_(t, h) < (h.hp < 45 ? 20 : 9) && T.reach(t)); good.sort((a, b) => d_(a, h) - d_(b, h)); if (good.length) return { ...good[0], close: 0.4 };
  const boss = T.men.find((o) => !o.bot && !o.out && !o.down && !o.away); if (boss) return d_(boss.h, h) > 4.5 + (i % 4) * 1.2 ? { x: boss.h.x, y: boss.h.y, close: 1 } : null;
  const up = (o) => !o.out && !o.down && !o.away, l = T.men.find(up); if (l && i !== T.men.indexOf(l)) { return d_(l.h, h) > 4.5 + (i % 4) * 1.2 ? { x: l.h.x, y: l.h.y, close: 1 } : null; }
  // Leading: arm yourself, get the bauble, pop whatever is still about, and then the King.
  for (const k of ['S', 'L']) { const t = L.things.find((q) => q.kind === k); if (!h.have[GOODS[k].arm]) return { ...t, close: 0.4 }; } if (!T.gold) { const t = L.things.find((q) => q.kind === 'K'); return { ...t, close: 0.4 }; }
  const king = W.foes.find((f) => f.kind === 'B'); return king && king.act !== 'gone' ? { x: king.x, y: king.y, close: 1 } : null;
}
