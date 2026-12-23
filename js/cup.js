// The Family Cup: points that carry over from match to match. The host keeps
// the table. Elves play along but never score, so a real person always wins.
import { standings, winner } from './sim.js';

export const CUPS = [3, 5, 7];
export const PLACE = [10, 7, 5, 4, 3, 2, 1, 1]; // even last place gets something
export const TEAM = { win: 8, draw: 5, lose: 3 };
export const SHOT_POINTS = 2; // for the shot of the match

export const newCup = (of) => ({ of, played: 0, done: false, at: Date.now(), table: [] });
/** Is the next match the last one? That one counts double. */
export const isFinal = (cup) => !cup.done && cup.played === cup.of - 1;

/** Finds someone again: by phone, or by name for players sharing one. */
function entry(cup, p, ids) {
  const name = p.name.trim().toLowerCase();
  let e = cup.table.find((q) => q.id === p.id) || cup.table.find((q) => !ids.has(q.id) && q.name.trim().toLowerCase() === name);
  if (!e) cup.table.push(e = { pts: 0, wins: 0, shots: 0 });
  return Object.assign(e, { id: p.id, name: p.name, color: p.color, hat: p.hat });
}

/** Adds the points of a finished match. */
export function award(cup, S, shot) {
  const times = isFinal(cup) ? 2 : 1, people = standings(S).filter((s) => !s.p.bot), ids = new Set(people.map((s) => s.p.id)), w = winner(S);
  for (const e of cup.table) { e.gain = 0; e.place = 0; e.shot = false; }
  let place = 0;
  people.forEach((s, k) => {
    if (!k || s.key !== people[k - 1].key) place = k; // a tie shares the better place
    const e = entry(cup, s.p, ids), won = S.cfg.teams ? !w.draw && w.team === s.p.team : place === 0;
    e.place = place + 1; e.shot = !!shot && shot.id === s.p.id;
    e.gain = ((S.cfg.teams ? (w.draw ? TEAM.draw : won ? TEAM.win : TEAM.lose) : PLACE[place]) + (e.shot ? SHOT_POINTS : 0)) * times;
    e.pts += e.gain; if (won) e.wins++; if (e.shot) e.shots++;
  });
  cup.played++; cup.at = Date.now(); cup.double = times === 2; cup.done = cup.played >= cup.of;
  return cup;
}

/** The table in order, each with a `rank`. Level on points? Most wins, then most shots of the match. */
export function rank(cup) {
  const rows = cup.table.slice().sort((a, b) => b.pts - a.pts || b.wins - a.wins || b.shots - a.shots);
  let r = 0;
  return rows.map((e, k) => { const q = rows[k - 1]; if (!q || q.pts !== e.pts || q.wins !== e.wins || q.shots !== e.shots) r = k + 1; return { ...e, rank: r }; });
}
/** Who wears the crown. */
export const leaders = (cup) => (cup && cup.played ? rank(cup).filter((e) => e.rank === 1).map((e) => e.id) : []);
const listed = (n) => (n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' : '') + n.at(-1);
export const champions = (cup) => listed(rank(cup).filter((e) => e.rank === 1).map((e) => e.name));
export const progress = (cup) => (cup.done ? `Final standings after ${cup.played} matches` : `After match ${cup.played} of ${cup.of}`);
