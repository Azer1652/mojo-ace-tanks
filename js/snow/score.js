// Who is on which side, who gets the phone when, and who has won. Knows nothing about snowballs in the air.
// S.fort is there when everybody storms the fort together, see siege.js: then there are no sides, and a match is not cut in rounds.
import { newFort } from './siege.js';
import { levelOf } from './fort.js';
export const SIDES = ['Santas', 'Elves'];
const HELPERS = ['Snowflake', 'Icicle', 'Mitten', 'Cinnamon', 'Clove', 'Twinkle', 'Bobble'];
export const MOST = 10; // no more people than this on the square
const seat = (r, t) => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost || 0, assist: !!r.assist, t, help: false });

/** More than two people on one phone: two at a time, and everybody gets as many turns. Gives a list of [id, id or null]. */
export function pairs(people, sides) {
  const n = people.length, ids = people.map((p) => p.id); if (n < 3) return null;
  if (sides) {
    const [a, b] = [0, 1].map((t) => people.filter((p) => p.t === t).map((p) => p.id)), long = a.length >= b.length ? a : b, short = long === a ? b : a;
    // A small team plays more often than a large one: there is nobody else to take the phone.
    if (short.length) { const laps = long.length < 3 ? 2 : 1; return Array.from({ length: long.length * laps }, (_, k) => { const x = long[k % long.length], y = short[(k + Math.floor(k / long.length)) % short.length]; return long === a ? [x, y] : [y, x]; }); }
  }
  if (n < 6) return n === 4 ? [[0, 1], [2, 3], [1, 2], [3, 0]].map(([x, y]) => [ids[x], ids[y]]) : ids.map((id, k) => [id, ids[(k + 1) % n]]);
  return Array.from({ length: Math.ceil(n / 2) }, (_, k) => [ids[2 * k], ids[2 * k + 1] || null]);
}
/** A new match. alone: everybody shares this one device. */
export function newMatch(roster, set, id, shared) {
  const fort = set.sides === 'fort', sides = !fort && set.sides !== false, S = { id, sides, secs: set.snowSecs || 90, of: set.bouts || 3, treats: set.treats !== false, players: roster.map((r) => seat(r, !fort && r.team ? 1 : 0)), r: 0, wins: [0, 0], log: [], heats: null, over: null };
  if (shared) { S.heats = pairs(S.players.filter((p) => !p.bot), sides); if (S.heats) { S.of = S.heats.length; S.secs = Math.min(S.secs, S.heats.length > 4 ? 50 : 60); } } if (fort) S.fort = newFort(levelOf(set), S.heats); return S;
}
/** Who is on the square in this round? A list of true and false. People who wait for the phone are not. */
export const plays = (S) => { const now = S.heats && S.heats[(S.fort ? S.fort.turn : S.r) % S.heats.length]; return S.players.map((p) => !!p.bot || !now || now.includes(p.id)); };
/** Makes the two sides equally strong with elves who come to help, and sends away those who are no longer needed. on: who plays in this round. */
export function even(S) {
  if (S.fort) return S; S.players = S.players.filter((p) => !p.help); const on = plays(S), n = [0, 0]; S.players.forEach((p, i) => { if (on[i]) n[p.t]++; });
  const add = (t) => { const k = S.players.filter((p) => p.help).length, used = new Set(S.players.map((p) => p.name)); S.players.push({ id: 'help-' + k, name: HELPERS.find((q) => !used.has(q)) || 'Elf', color: (t ? 1 : 0) + (k > 1 ? 4 : 0), hat: t ? 6 : 7, bot: 'normal', boost: 0, assist: false, t, help: true }); n[t]++; };
  if (S.sides) { const want = Math.max(n[0], n[1], 1); for (const t of [0, 1]) while (n[t] < want && n[0] + n[1] < MOST) add(t); } else if (n[0] + n[1] < 2) add(1); return S;
}

/** A round is over. now: points of everybody in this round. Gives { s: [Santas, Elves] or null, by: { id: points }, w: 0, 1, 'draw' or the id of the best }. */
export function closeRound(S, now) {
  const by = {}; S.players.forEach((p, i) => { if (now[i] !== null) by[p.id] = now[i]; }); let s = null, w;
  if (S.sides) { s = [0, 1].map((t) => S.players.reduce((n, p, i) => n + (p.t === t ? now[i] || 0 : 0), 0)); w = s[0] === s[1] ? 'draw' : s[0] > s[1] ? 0 : 1; if (w !== 'draw') S.wins[w]++; }
  else { const top = Math.max(...Object.values(by)), best = Object.keys(by).filter((id) => by[id] === top); w = best.length === 1 ? best[0] : 'draw'; }
  const line = { s, by, w }; S.log.push(line); return line;
}
/** Is that the end of the match? Best of three ends when nobody can catch up; everybody gets their turn on a shared phone; on your own you play them all. */
export const done = (S) => S.log.length >= S.of || (S.sides && !S.heats && Math.max(S.wins[0], S.wins[1]) * 2 > S.of);
export const points = (S, id) => S.log.reduce((n, l) => n + (l.by[id] || 0), 0);
export const sum = (S, t) => S.log.reduce((n, l) => n + (l.s ? l.s[t] : 0), 0);
/** Everybody who took part, best first, with the place they came in. Two teams: the winners first. */
export function table(S) {
  const list = S.players.filter((p) => !p.help).map((p) => ({ p, pts: points(S, p.id) })), key = S.sides ? (r) => S.wins[r.p.t] * 1000 + sum(S, r.p.t) : (r) => r.pts;
  const rows = list.sort((a, b) => key(b) - key(a) || (S.sides ? a.p.t - b.p.t : 0) || b.pts - a.pts).map((r) => ({ ...r, key: key(r) })); let place = 0; rows.forEach((r, i) => { if (!i || r.key !== rows[i - 1].key) place = S.sides ? (i ? 2 : 1) : i + 1; r.place = place; }); return rows;
}
/** Which side has won: 0, 1 or 'draw'. */
export const winner = (S) => { const a = S.wins[0] * 1000 + sum(S, 0), b = S.wins[1] * 1000 + sum(S, 1); return a === b ? 'draw' : a > b ? 0 : 1; };
/** For the Family Cup, see cup.js. */
export function result(S) {
  const rows = table(S), people = rows.filter((r) => !r.p.bot).sort((a, b) => b.pts - a.pts), star = people.length && people[0].pts > 0 && (!people[1] || people[1].pts < people[0].pts) ? { id: people[0].p.id, icon: '❄️' } : null;
  return { rows: rows.map((r) => ({ id: r.p.id, name: r.p.name, color: r.p.color, hat: r.p.hat, bot: !!r.p.bot, team: r.p.t, key: String(r.key) })), teams: S.sides ? winner(S) : null, star };
}
