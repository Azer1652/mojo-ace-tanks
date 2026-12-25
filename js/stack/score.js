// Who plays, how many candy canes they have left, and who wins. No screens, no network: the referee keeps it and every phone reads it.
import { newTower, swing, gift, heightOf, SWAY } from './sim.js';

export const INTRO = 170; // ticks of looking around before the first present
export const AFTER = { still: 10, perfect: 26, full: 230, fell: 175 }; // how long to look at it, before the next one comes
const newcomer = (r, canes) => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, bot: !!r.bot, boost: r.boost || 0, assist: !!r.assist, canes, out: 0, perfect: 0, row: 0, best: 0, high: 0, drops: 0, felled: 0, puffs: 0, puffed: -1, back: 0 });
/** So many candy canes everybody starts with. By itself: two, but in a full room one, or the last two would still be at it when the others have gone home. */
export const canesFor = (set, many) => set.canes || (many > 5 ? 1 : 2);
/** A match. n counts the turns, tower the towers. turn: whose present it is, as a place in the list of players. */
export function newMatch(roster, set, seed) {
  const canes = canesFor(set, roster.length);
  return { seed, phase: 'play', players: roster.map((r) => newcomer(r, canes)), canes, secs: set.secs || 0, sway: SWAY[set.sway] || 1, puffs: !!set.puffs, tower: 0, full: 0, outs: 0, n: 0, turn: Math.floor(seed % roster.length), T: newTower(0), q: null, winds: [], drop: null, star: null, back: null, record: { high: 0, n: 0, tower: 0 } };
}
export const living = (M) => M.players.filter((p) => !p.out);
/** Somebody comes in halfway: with as many canes as the one who has the fewest. */
export function join(M, r) { if (!M.players.some((p) => p.id === r.id)) M.players.push(newcomer(r, Math.max(1, Math.min(...living(M).map((p) => p.canes), M.canes)))); }
/** It gets harder as the match goes on, and sooner with a crowd: nobody should have to wait half an hour. */
export const hardness = (M) => Math.min(14, M.tower * Math.max(1, M.players.length / 4) + Math.max(0, M.players.length - 4) * 0.8);
const seedOf = (M, tower) => (M.seed + tower * 7919) | 0;
/** What comes after this one: [{ kind, who }]. */
export function coming(M, many) {
  const list = []; let who = M.turn, k = M.T.b.length; for (let i = 0; i < many && k + i + 1 < 24; i++) { who = after(M, who); list.push({ kind: gift(seedOf(M, M.tower), k + i + 1, hardness(M)), who }); } return list;
}
/** Whose turn comes after that of number k. */
export function after(M, k) { const n = M.players.length; for (let i = 1; i <= n; i++) { const j = (k + i) % n; if (!M.players[j].out) return j; } return k; }
/** Can this one still get back in by blowing the tower over? Only so many can, or it would never end. */
export const mayReturn = (M, p) => !!p.out && !p.back && M.players.filter((o) => o.back).length < Math.floor(M.players.length / 3);
/** The next present, from this tick on. */
export function serve(M, from) {
  const p = M.players[M.turn]; M.n++; M.winds = []; M.drop = null;
  M.q = swing(M.T, { from, side: M.n % 2 ? 1 : -1, hard: hardness(M), boost: p.boost, secs: M.secs, kind: gift(seedOf(M, M.tower), M.T.b.length, hardness(M)), who: M.turn, sway: M.sway });
}
/** The drop is over: count it, and pass the turn on. Returns true when the match is over. */
export function settleDrop(M) {
  const d = M.drop, p = M.players[M.turn], { fell, perfect, full } = d.to; p.drops++;
  if (fell) {
    p.canes--; p.felled++; p.row = 0; if (p.canes <= 0) p.out = ++M.outs;
    // Whoever was out and blew this tower over is back in the game. 
    const g = M.winds.at(-1), b = g && M.players.find((o) => o.id === g.id); if (b && b !== p && mayReturn(M, b)) { b.back = 1; b.out = 0; b.canes = 1; M.back = { id: b.id, n: M.n }; }
    M.T = newTower(d.rest); M.tower++;
  } else {
    M.T = d.to.T; const high = heightOf(M.T); p.high = Math.max(p.high, high); if (high > M.record.high) M.record = { high, n: M.T.b.length, tower: M.tower };
    if (perfect) { p.perfect++; p.row++; p.best = Math.max(p.best, p.row); } else p.row = 0;
    if (full) { p.perfect += 3; M.full++; M.tower++; M.T = newTower(d.rest); }
  }
  const left = living(M); M.drop = null;
  if (!left.length || (left.length === 1 && M.players.length > 1)) return true;
  M.turn = after(M, M.turn); return false;
}
/** From first to last: whoever still has canes, then whoever went out latest; and after that the neatest. */
export const ranking = (M) => M.players.slice().sort((a, b) => (a.out ? a.out : 1e3) < (b.out ? b.out : 1e3) ? 1 : (a.out ? a.out : 1e3) > (b.out ? b.out : 1e3) ? -1 : b.canes - a.canes || b.perfect - a.perfect || b.high - a.high);
/** For the Family Cup. */
export function result(M) {
  const rows = ranking(M).map((p) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: !!p.bot, team: 0, key: p.out ? 'o' + p.out : `c${p.canes}` })), best = Math.max(...M.players.map((p) => p.perfect)), neat = M.players.filter((p) => p.perfect === best);
  M.star = best > 0 && neat.length === 1 ? { id: neat[0].id, icon: '⭐' } : null; return { rows, star: M.star };
}
