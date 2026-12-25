// The gift tower without a screen: towers that are built well stand, towers that are not fall, everybody works out the same, and the referee
// always gets to the end.
import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS, TRAY, GROUND, FULL, READY, TPS, kindOf, gift, newTower, heightOf, swing, craneAt, wake, keep, letGo, step, done, play, topOf } from '../js/stack/sim.js';
import { newMatch, join, serve, settleDrop, coming, after, ranking, result, living, mayReturn, canesFor, hardness } from '../js/stack/score.js';
import { decide, SKILL } from '../js/stack/bot.js';
import { StackHost } from '../js/stack/host.js';
import { BOT_LEVELS, savedGame } from '../js/room.js';

/** Random numbers that are the same every time. */
const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** The tick at which the present hangs above x. */
function above(q, x, from = q.from + READY) { let best = 9, at = from; for (let t = from; t < from + q.period; t++) { const e = Math.abs(craneAt(q, t) - x); if (e < best) { best = e; at = t; } } return at; }
/** A tower built by hand, one on top of the other, a little to the left or the right. */
function pile(names, wobble = 0) { let y = 0; const T = newTower(0); names.forEach((n, i) => { const k = kindOf(n), K = KINDS[k]; T.b.push([k, 0, ((i * 7) % 5 - 2) * wobble, y + K.low, 1, 0]); y += K.h; }); return T; }
const many = (n, ...names) => Array.from({ length: n }, (_, i) => names[i % names.length]);
/** An elf builds until it falls. */
function build(level, seed, o = {}) { let T = newTower(0), n = 0, perfect = 0; const R = dice(seed); for (; n < FULL; n++) { const q = swing(T, { from: T.tick + 40, side: n % 2 ? 1 : -1, kind: gift(seed, n), ...o }), L = play(T, q, [], decide(T, q, [], level, q.from + 60, R)); if (L.fell) break; if (L.perfect) perfect++; T = keep(L); } return { n, perfect, T }; }

test('the presents have sensible measures, and the first ones of a tower are easy', () => {
  assert.equal(new Set(KINDS.map((k) => k.name)).size, KINDS.length); assert.ok(KINDS.length >= 8);
  for (const K of KINDS) { assert.ok(K.m > 0 && K.i > 0 && K.low > 0 && K.low < K.h, K.name); assert.ok(K.w < TRAY * 2, K.name + ' fits on the tray'); K.pts.forEach(([ax, ay], i) => { const [bx, by] = K.pts[(i + 1) % K.pts.length], [cx, cy] = K.pts[(i + 2) % K.pts.length]; assert.ok((bx - ax) * (cy - by) - (by - ay) * (cx - bx) > 0, K.name + ' has no dents'); }); }
  let nasty = 0; for (let s = 0; s < 200; s++) for (let n = 0, was = false; n < FULL; n++) { const K = KINDS[gift(s * 77, n, s % 9)]; if (n < 3) assert.ok(!K.nasty); assert.ok(!(was && K.nasty), 'never two nasty ones in a row'); was = !!K.nasty; nasty += was; }
  assert.ok(nasty > 200 && nasty < 200 * FULL * 0.4); assert.equal(gift(5, 7), gift(5, 7));
});

test('a tower of 25 that is built well neither creeps nor crumbles, however long it is shaken awake', () => {
  for (const names of [['cube'], ['small'], ['tall'], ['wide', 'cube'], ['big', 'small'], ['long', 'tall'], ['drum', 'cube', 'tall']]) for (const lean of [0, 0.03]) {
    const T = pile(many(25, ...names), 0.05), L = wake(T, swing(T, { from: 0 })); L.phase = 'run'; L.touched = 1; L.th = lean; const from = L.bodies.map((b) => [b.x, b.y]);
    for (let t = 0; t < 900; t++) { L.phase = 'run'; L.begun = L.tick; L.still = 0; step(L); assert.ok(!L.fell, `${names} fell after ${t} ticks`); }
    L.bodies.forEach((b, i) => assert.ok(Math.abs(b.x - from[i][0]) < 0.05 && Math.abs(b.y - from[i][1]) < 0.1, `${names}: number ${i} crept ${(b.x - from[i][0]).toFixed(3)}, ${(b.y - from[i][1]).toFixed(3)}`));
  }
});

test('presents dropped in the middle build a finished tower, and it is as high as they are together', () => {
  for (const names of [['cube'], ['wide', 'tall'], ['big', 'small', 'drum']]) {
    let T = newTower(0), sum = 0; for (let n = 0; n < FULL; n++) { const q = swing(T, { from: T.tick + 40, side: n % 2 ? 1 : -1, kind: kindOf(names[n % names.length]), boost: 100 }), L = play(T, q, [], above(q, 0)); assert.ok(!L.fell, `${names}: number ${n} fell`); T = keep(L); sum += KINDS[q.kind].h; }
    assert.equal(T.b.length, FULL); assert.ok(Math.abs(heightOf(T) - sum) < 0.5, `${heightOf(T)} of ${sum}`);
  }
});

test('beside the tray, over the edge, on one side: it falls, and it is over soon', () => {
  const T0 = newTower(0), q0 = { ...swing(T0, { from: 40, kind: kindOf('cube') }), reach: 4 }, miss = play(T0, q0, [], above(q0, 3.9)); assert.ok(miss.fell); assert.equal(miss.bodies.filter((b) => b.off).length, 1);
  let T = newTower(0), n = 0; for (; n < 20; n++) { const q = swing(T, { from: T.tick + 40, kind: kindOf('cube') }), L = play(T, q, [], above(q, 0.4 * n)); if (L.fell) break; T = keep(L); } assert.ok(n > 1 && n < 6, `always a bit more to the right: ${n} presents stood`);
  const q = swing(T, { from: T.tick + 40, kind: kindOf('big') }), L = wake(T, q, []); let late = above(q, 1.6); while (L.tick < late) step(L); letGo(L); let ticks = 0; while (!done(L)) { step(L); ticks++; assert.ok(ticks < 900, 'never lasts long'); for (const b of L.bodies) assert.ok([b.x, b.y, b.c, b.s, b.vx, b.vy].every(Number.isFinite) && Math.abs(b.x) < 60 && b.y > GROUND - 1.5, 'nothing flies off to nowhere'); }
});

test('time is up: it drops by itself at the same tick everywhere, and the wind only blows before that', () => {
  const T = pile(['cube', 'wide', 'cube']), q = swing(T, { from: 40, secs: 6, kind: 0 }), L = wake(T, q); while (!done(L)) step(L); assert.equal(L.begun, q.until); assert.equal(q.until, 40 + 6 * TPS);
  const at = above(q, 0.1), still = play(T, q, [], at), blown = play(T, q, [{ tick: at - 15, dir: 1 }], at); assert.ok(blown.ev.some((e) => e.e === 'gust') && !still.ev.some((e) => e.e === 'gust')); assert.notDeepEqual(keep(still).b, keep(blown).b); assert.ok(!blown.fell, 'a puff does not topple a good tower by itself');
});

test('every device works out exactly the same, in one go or picture by picture, also after a trip over the network', () => {
  const R = dice(4); let T = newTower(0), falls = 0;
  for (let n = 0; n < 60; n++) {
    const q = swing(T, { from: T.tick + 34, side: n % 2 ? 1 : -1, kind: gift(9, T.b.length, 3), who: n % 3, secs: 10 }), at = above(q, (R() - 0.5) * 1.1), winds = R() < 0.3 ? [{ tick: q.from + 20, dir: 1 }] : [];
    const A = play(T, q, winds, at), [T2, q2, w2] = JSON.parse(JSON.stringify([T, q, winds])), B = wake(T2, q2, w2); while (!done(B)) { if (B.tick === at) letGo(B); step(B); }
    assert.equal(A.tick, B.tick); assert.equal(A.fell, B.fell); assert.deepEqual(keep(A), keep(B)); A.bodies.forEach((b, i) => assert.ok(b.x === B.bodies[i].x && b.y === B.bodies[i].y && b.s === B.bodies[i].s));
    if (A.fell) { falls++; T = newTower(A.tick); } else { T = keep(A); assert.ok(JSON.stringify(T).length < 2000); assert.equal(heightOf(T).toFixed(2), topOf(A).toFixed(2)); }
  }
  assert.ok(falls > 2 && falls < 30, `${falls} towers fell`);
});

test('in the very middle is perfect: it sits straight, and the tower is calm for a while', () => {
  const T = pile(['cube', 'wide']), q = swing(T, { from: 40, kind: 0 }), L = play(T, q, [], above(q, 0)); assert.ok(L.perfect); assert.equal(keep(L).calm, 3); assert.equal(keep(L).b.length, 3);
  const far = play(T, q, [], above(q, 0.55)); assert.ok(!far.perfect && !far.fell); assert.equal(keep(far).calm, 0);
  const wide = swing(T, { from: 40, kind: 0, boost: 100 }); assert.ok(wide.near > q.near && wide.period > q.period && wide.reach < q.reach, 'a boost makes it slower and easier');
});

test('sharper elves build higher, and more neatly', () => {
  assert.deepEqual(Object.keys(SKILL), Object.keys(BOT_LEVELS)); const avg = {};
  for (const level of Object.keys(SKILL)) { const N = 10, r = Array.from({ length: N }, (_, k) => build(level, 300 + k)); avg[level] = { n: r.reduce((a, x) => a + x.n, 0) / N, p: r.reduce((a, x) => a + x.perfect / Math.max(1, x.n), 0) / N }; }
  assert.ok(avg.easy.n + 1.5 < avg.normal.n && avg.normal.n + 1.5 < avg.hard.n, JSON.stringify(avg)); assert.ok(avg.easy.p < avg.hard.p); assert.ok(avg.easy.n > 2 && avg.hard.n < 21, JSON.stringify(avg));
  const N = 10, helped = Array.from({ length: N }, (_, k) => build('easy', 300 + k, { boost: 100 })).reduce((a, x) => a + x.n, 0) / N; assert.ok(helped > avg.easy.n + 0.8, `a boost helps: ${helped} instead of ${avg.easy.n}`);
});

const crowd = (n, o = {}) => Array.from({ length: n }, (_, k) => ({ id: 'p' + k, name: 'P' + k, color: k, hat: k, ...o }));
/** Ends the turn as if this had happened. */
const turn = (M, o) => { serve(M, 100 * (M.n + 1)); M.drop = { tick: 1, rest: 50, next: 60, to: { fell: false, perfect: false, full: false, T: { ...newTower(50), b: [...M.T.b, [0, M.turn, 0, M.T.b.length * 1.5 + 0.75, 1, 0]] }, high: 0, ...o } }; return settleDrop(M); };

test('canes, turns and who wins', () => {
  const M = newMatch(crowd(3), { canes: 2, sway: 'normal', puffs: true, secs: 10 }, 3); assert.equal(M.turn, 0); assert.equal(coming({ ...M, n: 1 }, 3).length, 3); assert.deepEqual(coming(M, 3).map((c) => c.who), [1, 2, 0]);
  turn(M, {}); assert.equal(M.turn, 1); assert.equal(M.T.b.length, 1); turn(M, { perfect: true }); assert.equal(M.players[1].perfect, 1); assert.equal(M.record.n, 2);
  assert.equal(turn(M, { fell: true, T: null }), false); assert.equal(M.players[2].canes, 1); assert.equal(M.T.b.length, 0, 'a new tower'); assert.equal(M.tower, 1); assert.equal(M.turn, 0);
  turn(M, {}); turn(M, {}); turn(M, { fell: true, T: null }); assert.equal(M.players[2].out, 1); assert.equal(living(M).length, 2); assert.equal(after(M, 1), 0, 'whoever is out is skipped'); assert.ok(coming(M, 5).every((c) => c.who !== 2));
  turn(M, { fell: true, T: null }); assert.equal(turn(M, {}), false); assert.equal(turn(M, { fell: true, T: null }), true, 'only one left'); assert.deepEqual(ranking(M).map((p) => p.id), ['p1', 'p0', 'p2']);
  const r = result(M); assert.deepEqual(r.rows.map((x) => x.id), ['p1', 'p0', 'p2']); assert.equal(new Set(r.rows.map((x) => x.key)).size, 3); assert.deepEqual(r.star, { id: 'p1', icon: '⭐' });
  assert.equal(canesFor({ canes: 0 }, 4), 2); assert.equal(canesFor({ canes: 0 }, 8), 1); assert.equal(canesFor({ canes: 3 }, 8), 3); assert.ok(hardness({ tower: 3, players: crowd(8) }) > hardness({ tower: 3, players: crowd(2) }));
});

test('a finished tower counts as three stars and costs nobody anything; whoever blows a tower over is back in, once', () => {
  const M = newMatch(crowd(3), { canes: 1, puffs: true }, 0); turn(M, { full: true }); assert.equal(M.full, 1); assert.equal(M.players[0].perfect, 3); assert.equal(M.T.b.length, 0); assert.equal(living(M).length, 3);
  turn(M, { fell: true, T: null }); assert.equal(M.players[1].out, 1); assert.ok(mayReturn(M, M.players[1])); serve(M, 9); M.winds.push({ tick: 1, dir: 1, id: 'p1' }); M.drop = { tick: 1, rest: 5, next: 6, to: { fell: true } };
  assert.equal(settleDrop(M), false); assert.equal(M.players[1].out, 0); assert.equal(M.players[1].canes, 1); assert.equal(M.back.id, 'p1'); assert.ok(!mayReturn(M, M.players[2]), 'only so many can come back');
  join(M, { id: 'z', name: 'Zoe', color: 3, hat: 2 }); assert.equal(M.players[3].canes, 1); join(M, { id: 'z' }); assert.equal(M.players.length, 4);
});

/** A referee with its own clock. */
function table(t, opts, people) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  const log = [], net = opts.net && { broadcast() {}, close() {} }, h = new StackHost({ deliver: (m) => log.push(JSON.parse(JSON.stringify(m))), local: net ? undefined : () => [], ...opts, net });
  for (const p of people) h.add({ name: p.id, color: 1, hat: 1, ...p });
  return { h, log, go: (s) => { for (let k = 0; k < s * 20; k++) t.mock.timers.tick(50); }, until: (f, s = 60) => { for (let k = 0; k < s * 20 && !f(); k++) t.mock.timers.tick(50); assert.ok(f(), 'in time: ' + f); }, last: (k) => log.filter((m) => m.t === k).at(-1) };
}
const tap = (h, id, o = {}) => h.fromPlayer(id, { t: 'drop', n: h.M.n, tick: h.clock(), w: h.M.winds.length, ...o });
const mine = (h, id) => () => h.M.players[h.M.turn].id === id && !h.M.drop && h.clock() > h.M.q.from + READY + 2;

test('a whole match of elves runs by itself, and every phone could have followed it', (t) => {
  const { h, log, go, last } = table(t, { settings: { canes: 1 } }, [{ id: 'e1', bot: 'easy' }, { id: 'e2', bot: 'normal' }, { id: 'e3', bot: 'hard' }]); h.start(); go(1200); assert.equal(h.phase, 'over');
  const M = last('end').M; assert.equal(living(M).length, 1); assert.equal(M.players.filter((p) => p.out).length, 2); let S = null, w = [];
  for (const m of log) { // plays along with nothing but the messages
    if (m.M) { S = m.M; w = S.winds; } else if (m.t === 'wind') w.push(m.wind); else if (m.t === 'drop') { const L = play(S.T, S.q, w.slice(0, m.w), m.drop.tick); assert.equal(L.tick, m.drop.rest); assert.equal(!!L.fell, m.drop.to.fell); if (!L.fell) assert.deepEqual(JSON.parse(JSON.stringify(keep(L))), m.drop.to.T); }
  }
  h.close();
});

test('nobody can cheat, and a drop that does not fit gets the truth back', (t) => {
  const { h, log, go, until } = table(t, { settings: { canes: 1 } }, [{ id: 'a', local: true }, { id: 'b', local: true }]); h.start(); const drops = () => log.filter((m) => m.t === 'drop').length, me = () => h.M.players[h.M.turn].id, link = { sent: [], send(m) { this.sent.push(m); } };
  tap(h, me()); assert.equal(drops(), 0, 'too early'); until(() => mine(h, me())()); const other = me() === 'a' ? 'b' : 'a';
  tap(h, other); for (const o of [{ n: 9 }, { tick: 'x' }, { tick: NaN }, { tick: 1e9 }, { tick: -5 }, { w: 3 }, { w: 'x' }, { tick: 0.5 + h.clock() }]) h.hear(me(), { t: 'drop', n: h.M.n, tick: h.clock(), w: 0, ...o }, link); assert.equal(drops(), 0); assert.equal(link.sent.length, 8); assert.ok(link.sent.every((m) => m.t === 'snap'));
  h.fromPlayer(other, { t: 'wind', n: h.M.n, dir: 1 }); assert.equal(h.M.winds.length, 0, 'only those who are out may blow'); const who = me(), n = h.M.n; tap(h, who); tap(h, who); assert.equal(drops(), 1); go(14); assert.ok(h.M.n > n || h.phase === 'over'); h.close();
});

test('alone it is all about how high you get', (t) => {
  const { h, last, until } = table(t, { settings: { canes: 2 }, solo: true }, [{ id: 'me', local: true }]); h.start(); let n = 0;
  while (h.phase === 'play' && n++ < 80) { until(() => h.phase !== 'play' || mine(h, 'me')()); if (h.phase !== 'play') break; const q = h.M.q, x = n % 6 ? 0 : 2.4, at = above(q, x, h.clock() + 3); until(() => h.clock() >= at); tap(h, 'me'); until(() => h.phase !== 'play' || !h.M.drop); }
  assert.equal(h.phase, 'over'); assert.ok(last('end').M.record.high > 1); assert.equal(h.M.players[0].felled, 2); h.close();
});

test('time runs out for dawdlers, and a phone that drops out is helped by an elf', (t) => {
  const { h, until, go } = table(t, { net: true, settings: { canes: 3, secs: 6 } }, [{ id: 'a' }, { id: 'b' }]); h.start(); until(() => h.M.drop); assert.equal(h.M.drop.tick, h.M.q.until, 'nobody did a thing: it drops by itself');
  const b = h.roster.find((r) => r.id === 'b'); b.on = false; b.left = Date.now(); go(7); until(mine(h, 'b'), 40); until(() => h.M.drop || h.M.players[h.M.turn].id !== 'b'); const d = h.M.players.find((p) => p.id === 'b').drops; go(60); assert.ok(h.phase === 'over' || h.M.players.find((p) => p.id === 'b').drops > d);
  h.close();
});

test('everybody gone: the tower waits for them, and goes on when somebody is back', (t) => {
  const { h, go, last } = table(t, { net: true, settings: { canes: 3, secs: 10 } }, [{ id: 'a' }, { id: 'b' }]); h.start(); go(4); h.roster.forEach((r) => { r.on = false; r.left = Date.now(); }); go(0.2); const at = h.clock(), n = h.M.n; go(300); assert.ok(Math.abs(h.clock() - at) < 20); assert.equal(h.M.n, n);
  h.roster[0].on = true; go(0.2); assert.ok(Math.abs(last('turn').tick - at) < 40, 'and hears what time it is'); go(40); assert.ok(h.M.n > n); h.close();
});

test('somebody who comes in halfway joins with the fewest canes, and is dealt in', (t) => {
  const { h, go, last, until } = table(t, { net: true, settings: { canes: 2, secs: 6 } }, [{ id: 'a' }, { id: 'b', bot: 'normal' }]); h.start(); go(5); const M = h.M, n = M.n; h.M.players[0].canes = 1;
  const link = { sent: [], send(m) { this.sent.push(m); } }; h.late(h.add({ id: 'z', name: 'Zoe', color: 3, hat: 2 })); h.catchUp(link); assert.equal(link.sent[0].t, 'snap'); assert.equal(link.sent[0].M.players[2].canes, 1); assert.equal(h.M.n, n, 'the turn goes on'); assert.equal(last('turn').M.players.length, 3);
  until(() => h.phase === 'over' || h.M.players[h.M.turn].id === 'z', 60); h.close();
});

test('whoever is out may blow once for every tower, and everybody hears of it in time', (t) => {
  const { h, until, last, log } = table(t, { net: true, settings: { canes: 3, secs: 10 } }, crowd(4)); h.start(); h.M.players[3].out = 1; h.M.players[3].canes = 0; h.M.turn = 0; h.M.T = { ...pile(['cube', 'wide', 'cube']), tick: h.clock() }; serve(h.M, h.clock() + 5); until(() => h.clock() > h.M.q.from + 20); const n = h.M.n;
  h.fromPlayer('p3', { t: 'wind', n, dir: -1 }); h.fromPlayer('p3', { t: 'wind', n, dir: 1 }); assert.equal(h.M.winds.length, 1); assert.ok(last('wind').wind.tick >= h.clock() + 30); assert.equal(last('wind').wind.dir, -1);
  tap(h, 'p0', { w: 0 }); assert.equal(h.M.winds.length, 0); assert.equal(h.M.players[3].puffed, -1, 'nobody saw it: it did not happen'); assert.equal(log.filter((m) => m.t === 'drop').at(-1).w, 0); h.close();
});

test('a match survives a reload of the host, also with a present in the air', (t) => {
  const store = {}; globalThis.localStorage = { setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] ?? null, removeItem: (k) => { delete store[k]; } };
  const { h, until, go } = table(t, { net: true, settings: { canes: 2, secs: 10 } }, [{ id: 'a' }, { id: 'b' }]); h.start(); const who = h.M.players[h.M.turn].id; until(mine(h, who)); tap(h, who); const n = h.M.n; assert.ok(h.M.drop); h.close();
  const saved = savedGame(); assert.ok(saved && saved.snap.drop, 'found again'); go(1); const log = [], two = new StackHost({ deliver: (m) => log.push(m), net: { broadcast() {}, close() {} }, saved }); two.roster.forEach((r) => { r.on = true; });
  assert.equal(two.phase, 'play'); assert.equal(two.M.n, n); go(9); assert.ok(two.M.n > n); two.close(); delete globalThis.localStorage;
});
