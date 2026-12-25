// Counting stones: what the referee keeps, and what everyone may work out from it.
import { R, RINGS, distance } from './sim.js';

export const SIDES = ['Santas', 'Elves'];
export const WORTH = [5, 3, 2, 1]; // everyone for themselves: for the button and each ring around it
/** Does it touch the rings? Then it counts. Which ring: 0 for the button, up to 3; 4 is outside. */
export const ringOf = (s) => { const d = distance(s) - R; for (let k = 0; k < RINGS.length; k++) if (d < RINGS[k]) return k; return 4; };
/** Right on it, and not just touching. */
export const onButton = (s) => distance(s) < RINGS[0];
export const worth = (s) => WORTH[ringOf(s)] || 0;

/** M.scores: points for every finished end, by team ('t0', 't1') or by player. */
export const newMatch = (roster, { sides, ends }) => { const M = { sides, ends, e: 0, k: 0, phase: 'play', players: [], order: [], stones: [], run: null, open: 0, first: 0, scores: sides ? { t0: [], t1: [] } : {}, stats: {}, best: null }; for (const r of roster) join(M, r); return M; };
export const stat = () => ({ bull: 0, bumps: 0, short: 0, sweep: 0, kept: 0 });
/** Somebody is in, from the next end on. A fair score for the ends they were not there for: what the others made on average. */
export function join(M, r) {
  if (M.players.some((p) => p.id === r.id)) return;
  let t = r.team ? 1 : 0; if (M.sides) { const n = [0, 1].map((k) => M.players.filter((p) => p.t === k).length); if (M.players.length && n[t] > n[1 - t] + 1) t = 1 - t; }
  const was = Object.values(M.scores); M.players.push({ id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost || 0, t: M.sides ? t : 0 }); M.stats[r.id] = stat();
  if (!M.sides) M.scores[r.id] = Array.from({ length: M.e }, (_, e) => Math.floor(was.reduce((a, l) => a + (l[e] || 0), 0) / Math.max(1, was.length)));
}
/** Two teams that both have somebody in them. */
export function split(M) { if (!M.sides || M.players.length < 2) return; for (const t of [0, 1]) if (!M.players.some((p) => p.t === t)) M.players.forEach((p, k) => { p.t = k % 2; }); }

/** How many stones everyone has in an end, and who throws when. Two teams throw as often as each other, however many people they have. */
export function line(M) {
  const out = [], n = M.players.length;
  if (M.sides) {
    const T = [0, 1].map((t) => M.players.filter((p) => p.t === t)), each = Math.max(4, T[0].length, T[1].length), at = [0, 1].map((t) => (M.sides && M.thrown ? M.thrown[t] : 0));
    for (let k = 0; k < each * 2; k++) { const t = (k + M.first) % 2; out.push(T[t][(at[t] + Math.floor(k / 2)) % T[t].length].id); } // whoever did not get a second stone in this end is first in the next one
    return out;
  }
  const each = n < 4 ? 4 : n < 5 ? 3 : n < 7 ? 2 : 1; for (let k = 0; k < each * n; k++) out.push(M.players[(k + M.first) % n].id); return out;
}
/** Two teams: only whoever lies closest scores, one for every stone that is closer than the best one of the others. { t, n, ids: which stones } */
export function count(stones) {
  const near = stones.map((s, i) => ({ i, t: s.t, d: distance(s) })).filter((s) => ringOf(stones[s.i]) < 4).sort((a, b) => a.d - b.d); if (!near.length) return { t: -1, n: 0, ids: [] };
  const other = near.findIndex((s) => s.t !== near[0].t), mine = other < 0 ? near : near.slice(0, other); return { t: near[0].t, n: mine.length, ids: mine.map((s) => s.i) };
}
/** What everyone has on the ice at this moment: { t0, t1 } or by player. */
export function lying(M, stones = M.stones) {
  if (M.sides) { const c = count(stones); return { t0: c.t === 0 ? c.n : 0, t1: c.t === 1 ? c.n : 0 }; }
  const out = {}; for (const p of M.players) out[p.id] = 0; for (const s of stones) if (s.id in out) out[s.id] += worth(s); return out;
}
export const total = (M, key) => M.scores[key].reduce((a, b) => a + b, 0);
export const keyOf = (M, p) => (M.sides ? 't' + p.t : p.id);
/** The table: { key, name, sum, place, players }, best first. */
export function table(M) {
  const rows = (M.sides ? [0, 1].map((t) => ({ key: 't' + t, name: SIDES[t], t, players: M.players.filter((p) => p.t === t) })) : M.players.map((p) => ({ key: p.id, name: p.name, players: [p] }))).map((r) => ({ ...r, sum: total(M, r.key) })).sort((a, b) => b.sum - a.sum);
  rows.forEach((r, k) => { r.place = k && r.sum === rows[k - 1].sum ? rows[k - 1].place : k + 1; }); return rows;
}
/** For the Family Cup; see cup.js. The star is for whoever put a stone closest to the middle that was still there when the end was over. */
export function result(M) {
  const rows = table(M), top = rows.filter((r) => r.place === 1);
  return { rows: rows.flatMap((r) => r.players.map((p) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: !!p.bot, team: p.t, key: String(r.sum) }))), teams: !M.sides ? null : top.length > 1 ? 'draw' : top[0].t, star: M.best && { id: M.best.id, icon: '🥌' } };
}
