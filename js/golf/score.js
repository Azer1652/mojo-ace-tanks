// Counting strokes: what the referee keeps, and what everyone may work out from it.
import { MISSED } from './sim.js';
import { hole } from './courses.js';

/** A match. scores: strokes for every finished hole, by player. */
export const newMatch = (holes, roster) => ({ holes, h: 0, phase: 'play', players: roster.map(seat), scores: Object.fromEntries(roster.map((r) => [r.id, []])), balls: {}, stats: Object.fromEntries(roster.map((r) => [r.id, stat()])), star: null });
export const seat = ({ id, name, color, hat, bot, boost }) => ({ id, name, color, hat, bot: bot || null, boost: boost || 0 });
export const stat = () => ({ wet: 0, falls: 0, walls: 0, bumps: 0 });
/** Someone who came in late: a fair score for the holes they were not there for. */
export function join(M, r) {
  if (M.players.some((p) => p.id === r.id)) return;
  M.players.push(seat(r)); M.stats[r.id] = stat(); M.scores[r.id] = M.holes.slice(0, M.h).map((id) => hole(id).par + MISSED);
}
export const total = (M, id) => M.scores[id].reduce((a, b) => a + b, 0);
export const parOf = (M, n = M.holes.length) => M.holes.slice(0, n).reduce((a, id) => a + hole(id).par, 0);
/** Everyone, fewest strokes first, with a shared `place` when level. */
export function standings(M) {
  const rows = M.players.map((p) => ({ p, sum: total(M, p.id) })).sort((a, b) => a.sum - b.sum);
  rows.forEach((r, k) => { r.place = k && r.sum === rows[k - 1].sum ? rows[k - 1].place : k + 1; });
  return rows;
}
export const aces = (M, id) => M.scores[id].filter((n) => n === 1).length;
/** The best single hole anyone played: { id, h, n, under }, or null if several did equally well. */
export function star(M) {
  const most = Math.max(...M.players.map((p) => aces(M, p.id))), top = M.players.filter((p) => aces(M, p.id) === most);
  if (most) return top.length === 1 ? { id: top[0].id, h: M.scores[top[0].id].indexOf(1), n: 1 } : null;
  let best = null, tie = false;
  for (const p of M.players) M.scores[p.id].forEach((n, h) => { const under = hole(M.holes[h]).par - n; if (!best || under > best.under) { best = { id: p.id, h, n, under }; tie = false; } else if (under === best.under && p.id !== best.id) tie = true; });
  return best && best.under > 0 && !tie ? best : null;
}
/** For the Family Cup; see cup.js. */
export function result(M) {
  const s = star(M);
  return { rows: standings(M).map(({ p, sum }) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: !!p.bot, team: 0, key: String(sum) })), star: s && { id: s.id, icon: '⛳' } };
}
/** What to shout about a ball that went in. */
export const praise = (n, par) => (n === 1 ? 'Hole in one!' : n <= par - 2 ? 'Amazing!' : n < par ? 'Super putt!' : n === par ? 'Well done!' : n === par + 1 ? 'Nice one!' : 'Got it!');
export const versus = (d) => (d === 0 ? 'on par' : d < 0 ? `${-d} under par` : `${d} over par`);
