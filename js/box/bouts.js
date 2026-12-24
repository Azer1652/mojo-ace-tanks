// Who fights whom. Two players: one match. More: a knockout, or everybody against
// everybody, and then a final. It is all plain data, so that it survives a reload.
//
// A fight: { a, b, name, need, won: [0, 0], w }. need: bouts to win. w: 0 or 1 once it is decided.

/** ids: the players, in the order of the draw. mode: 'cup', 'all' or 'auto'. need: bouts to win in the final. */
export function newDraw(ids, mode, need) {
  const T = { mode: mode === 'auto' ? (ids.length === 3 ? 'all' : 'cup') : mode, ids: ids.slice(), need, list: [], through: [], step: 0 };
  grow(T); return T;
}
const fight = (a, b, name, need = 1) => ({ a, b, name, need, won: [0, 0], w: null });
export const winner = (f) => (f.w ? f.b : f.a), loser = (f) => (f.w ? f.a : f.b);
/** The fight to be fought now, or null when it is all over. */
export const current = (T) => T.list.find((f) => f.w === null) || null;
/** Side w (0 or 1) has won a bout of the present fight. */
export function won(T, w) { const f = current(T); if (!f) return; f.won[w]++; if (f.won[w] >= f.need) { f.w = w; if (!current(T)) grow(T); } }

/** Everything on the list has been fought: what comes next? */
function grow(T) {
  const n = T.ids.length, k = T.step++, done = T.list.slice(-(T.last || 0)); let add = [];
  if (n === 2) { if (!k) add = [fight(T.ids[0], T.ids[1], 'The match', T.need)]; } else if (T.mode === 'all') {
    if (!k) add = everyone(T.ids); else if (k === 1) { const [a, b] = table(T); add = [fight(a, b, 'Final', T.need)]; }
  } else if (!k) {
    // As many first fights as it takes to leave 2, 4 or 8. The others are lucky and wait.
    let size = 2; while (size < n) size *= 2; const m = n - size / 2, rest = T.ids.slice(0, n - 2 * m), busy = T.ids.slice(n - 2 * m);
    T.through = rest; for (let i = 0; i < m; i++) add.push(fight(busy[2 * i], busy[2 * i + 1], NAMES[size]));
  } else {
    const real = done.filter((f) => f.name !== THIRD), alive = [...T.through, ...real.map(winner)]; T.through = [];
    if (alive.length === 2) { if (n > 3 && real.length === 2 && real[0].name === NAMES[4]) add.push(fight(loser(real[0]), loser(real[1]), THIRD)); add.push(fight(alive[0], alive[1], NAMES[2], T.need)); } else if (alive.length > 2) for (let i = 0; i < alive.length / 2; i++) add.push(fight(alive[i], alive[alive.length - 1 - i], NAMES[alive.length]));
  }
  T.last = add.length; T.list.push(...add);
}
const NAMES = { 2: 'Final', 4: 'Semi-final', 8: 'Quarter-final' }, THIRD = 'For third place';
/** Everybody against everybody, in rounds in which nobody fights twice. */
function everyone(ids) {
  const l = ids.length % 2 ? [...ids, null] : ids.slice(), n = l.length, out = [];
  for (let r = 0; r < n - 1; r++) { for (let i = 0; i < n / 2; i++) { const a = l[i], b = l[n - 1 - i]; if (a !== null && b !== null) out.push(r % 2 ? fight(b, a, '') : fight(a, b, '')); } l.splice(1, 0, l.pop()); }
  out.forEach((f, i) => { f.name = `Fight ${i + 1} of ${out.length}`; }); return out;
}
const wins = (T, id) => T.list.filter((f) => f.w !== null && f.name !== 'Final' && winner(f) === id).length;
/** Everybody against everybody: best first. */
const table = (T) => T.ids.slice().sort((a, b) => wins(T, b) - wins(T, a) || duel(T, b, a) - duel(T, a, b) || ((T.hurt && T.hurt[b]) || 0) - ((T.hurt && T.hurt[a]) || 0));
/** Did a beat b? */
const duel = (T, a, b) => (T.list.some((f) => f.w !== null && winner(f) === a && loser(f) === b) ? 1 : 0);
/** The final result: [[id, key, how they did], ...], best first; a higher key is better. */
export function result(T) {
  const F = T.list[T.list.length - 1], third = T.list.find((f) => f.name === THIRD), rest = T.ids.filter((id) => id !== F.a && id !== F.b), hurt = (id) => ((T.hurt && T.hurt[id]) || 0) / 1e6;
  const key = (id) => { if (third && (id === third.a || id === third.b)) return [winner(third) === id ? 80 : 70, winner(third) === id ? 'Third' : 'Fourth']; if (T.mode === 'all') { const w = wins(T, id); return [w + hurt(id), `${w} ${w === 1 ? 'fight' : 'fights'} won`]; } const at = T.list.findIndex((f) => f.w !== null && loser(f) === id), f = T.list[at]; return [(f && f.name === NAMES[4] ? 20 : 10) + hurt(id), f ? `Out in the ${f.name.toLowerCase()}` : '']; };
  const score = `${Math.max(...F.won)}–${Math.min(...F.won)}`;
  return [[winner(F), 100, F.need > 1 ? `Won ${score}` : 'Champion'], [loser(F), 90, F.need > 1 ? `Lost ${score}` : T.ids.length > 2 ? 'Lost the final' : 'Second'], ...rest.map((id) => [id, ...key(id)]).sort((a, b) => b[1] - a[1])];
}
