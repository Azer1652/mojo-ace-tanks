// The rules of the chimney drop, without a screen: the streets, flying, falling, counting, the elves, and a referee that never gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TPS, LONG, AFTER, SACK, REFILL, TOP, TAIL, LOW, FROZEN, HOUSES, BRICK, PAY, DROP, BUMP, STAR, dice, street, along, roofAt, airAt, hits, lift, newSleigh, fly, fallen, falling, land, landing, wider, times, tally, newSack, inSack, take, fill, wrapped, pack, unpack, sane, fair } from '../js/drop/sim.js';
import { SKILL, steer, mind } from '../js/drop/bot.js';
import { DropHost, groups } from '../js/drop/host.js';

const seeds = Array.from({ length: 12 }, (_, i) => i * 37 + 1), kinds = [0, 1, 2].flatMap((r) => [0, 1, 2].map((w) => [r, w]));
test('a street is the same everywhere, full of chimneys, and different every time', () => {
  for (const s of seeds) for (const [r, w] of kinds) {
    const S = street(s, r, w); assert.ok(S.houses.length > 30, `${S.houses.length} houses`); assert.ok(S.pots.length > 28, `${S.pots.length} chimneys`); assert.ok(S.folk.length > 3); assert.ok(S.houses.at(-1).x < S.end + 4); assert.ok(S.treats.some((t) => t.k === 'sack'), 'fresh presents on the way'); assert.ok(S.treats.some((t) => t.k === 'star'), 'a snow cloud on the way');
    for (let i = 1; i < S.houses.length; i++) { const a = S.houses[i - 1], b = S.houses[i]; assert.ok(b.x - b.w - a.x - a.w > 1.3, 'houses do not stand in each other'); assert.notEqual(a.k, b.k); } for (const p of S.pots) { const y = roofAt(S, p.x).y; assert.ok(p.y > y + 0.7 && p.y < y + 3.6, `chimney at ${p.y}, roof at ${y}`); assert.ok(p.w * 2 > 1.4); }
    for (const a of S.air) assert.ok(a.y < TOP - 0.5 && a.y > 4, `${a.k} at ${a.y}`);
  }
  assert.ok(street(1, 2, 2).air.length > street(1, 0, 0).air.length, 'more in the way later'); assert.ok(street(1, 2).V > street(1, 0).V, 'and faster'); assert.notDeepEqual(street(1, 0).houses.map((h) => h.k), street(2, 0).houses.map((h) => h.k)); assert.ok(new Set(seeds.flatMap((s) => street(s, 1, 1).houses.map((h) => h.k))).size === Object.keys(HOUSES).length, 'every house turns up');
});
test('there is always a way through', () => {
  const step = 3, up = 0.35 * step * 0.9; for (const s of seeds.slice(0, 7)) for (const [r, w] of kinds) {
    const S = street(s, r, w), n = 48, at = (k) => 1 + (k * (TOP - 1)) / (n - 1); let can = Array(n).fill(true); for (let t = 0; t <= LONG; t += step) {
      const x = along(S, t), next = can.map((_, k) => { let ok = false; for (let q = 0; q < n && !ok; q++) ok = can[q] && Math.abs(at(q) - at(k)) <= up; if (!ok) return false; const y = at(k), roof = Math.max(roofAt(S, x - 1.5).y, roofAt(S, x).y, roofAt(S, x + 1.6).y); if (y < roof + 0.5) return false; for (const [d, q] of [[1.3, 0.55], [-0.9, 0.62]]) { const h = hits(S, x + d, y, q, t); if (h && h.k !== 'crow') return false; } return true; }); can = next; assert.ok(can.some(Boolean), `seed ${s} flight ${r} wild ${w}: stuck at ${x.toFixed(1)}`);
    }
  }
});
test('a sleigh follows the hand, slides over snow, and a bump costs a moment and no more', () => {
  const S = street(5, 0, 1), p = newSleigh(); p.ty = 14; for (let t = -400; t < -340; t++) fly(p, S, t); assert.ok(Math.abs(p.y - 14) < 0.2, `up in a second: ${p.y}`); p.ty = 99; p.tx = 99; for (let t = -340; t < -200; t++) fly(p, S, t); assert.ok(p.y <= TOP + 1e-9 && p.x < 4.5);
  const low = newSleigh(), seen = {}; let dizzy = 0; for (let t = 1; t < LONG; t++) { low.ty = 1.2; const e = fly(low, S, t); if (e) seen[e.k || e] = (seen[e.k || e] || 0) + 1; if (low.dizzy > t) dizzy++; assert.ok(low.y >= roofAt(S, along(S, t) + low.x).y, 'never inside a house'); assert.ok(Number.isFinite(low.y)); } assert.ok(seen.skid > 20 && (seen.pot > 2 || seen.wall > 2), JSON.stringify(seen)); assert.ok(dizzy < LONG * 0.6, 'even the worst pilot has the reins half of the time'); assert.ok(low.bumps < 24, `${low.bumps} bumps`);
  // With help the roofs lift you: no more walls.
  const kid = newSleigh(); let wall = 0; for (const s of seeds) { const T = street(s, 0, 1); Object.assign(kid, newSleigh()); for (let t = 1; t < LONG; t++) { kid.ty = Math.min(kid.ty, 6); const e = fly(kid, T, t, true); if (e && e.k === 'wall') wall++; } } assert.ok(wall <= 2, `${wall} walls with help`);
});
test('warm smoke lifts you, and the crow steals only once', () => {
  let up = 0, crow = 0; for (const s of seeds) { const S = street(s, 2, 2); for (const h of S.houses) if (h.stacks) { up++; assert.ok(lift(S, h.stacks[0][0], h.stacks[0][1] + 1) > 0); assert.equal(lift(S, h.stacks[0][0], 2), 0); } for (const a of S.air) if (a.k === 'crow') { const p = newSleigh(); let n = 0; for (let t = Math.floor(a.at) - 200; t < a.at + 200; t++) { p.ty = p.y = Math.min(TOP, airAt(a, t).y); p.dizzy = 0; const e = fly(p, S, t); if (e && e.k === 'crow' && e.a === a.i) n++; } if (n) crow++; assert.ok(n <= 1); } } assert.ok(up > 3 && crow > 1, `${up} stacks, ${crow} crows`);
});
/** Lets a present go so that it comes down exactly here. */
const aim = (S, x, y, deep) => { const t = falling(deep), at = Math.round(((x - TAIL) / S.V) * TPS - t); return [DROP, at, x - (S.V * t) / TPS, y + deep]; };
test('a present falls down the chimney you aimed at, and otherwise ends somewhere sensible', () => {
  const S = street(3, 1, 0), c = S.pots.find((p) => p.k === 'wide'), q = S.pots.find((p) => p.k === 'slim'); for (const p of [c, q]) for (const deep of [1, 3, 6]) { const e = aim(S, p.x, p.y, deep), l = land(S, e[1], e[2], e[3]); assert.equal(l.k, 'in', `${p.k} from ${deep}`); assert.equal(l.p, p.i); assert.ok(Math.abs(l.deep - deep) < 0.2); assert.ok(Math.abs(l.t - e[1] - falling(deep)) < 1.1); }
  const e = aim(S, c.x + c.w + BRICK + 0.8, c.y, 2); assert.equal(land(S, e[1], e[2], e[3]).k, 'roof'); const w = aim(S, c.x + c.w + 0.5, c.y, 2); assert.notEqual(land(S, w[1], w[2], w[3]).k, 'in'); assert.equal(land(S, w[1], w[2], w[3], wider(100)).k, 'in', 'a 💪 makes the chimney wider');
  const met = S.folk.filter((f) => [6, 9, 12].some((d) => { const h = aim(S, f.x, 0, d), l = land(S, h[1], h[2], h[3]); return l.k === 'head' && l.f === f.i; })); assert.ok(met.length > S.folk.length * 0.4, `${met.length} of ${S.folk.length} heads can be hit`); const g = [DROP, 5, 2, 8]; assert.equal(land(S, ...g.slice(1)).k, 'snow'); assert.ok(fallen(S, { x: 0, y: 9 }, 60).y < 2);
});
test('points: narrow is worth more than wide, high more than low, first more than second, and a series multiplies', () => {
  const S = street(3, 1, 0), wide = S.pots.filter((p) => p.k === 'wide'), slim = S.pots.find((p) => p.k === 'slim'), gold = S.pots.find((p) => p.k === 'gold'), coal = S.pots.find((p) => p.k === 'coal'), one = (e) => tally(S, [[e]], [0])[0].sum; assert.ok(gold && coal && slim);
  assert.equal(one(aim(S, wide[0].x, wide[0].y, 2)), PAY.wide + PAY.first); assert.equal(one(aim(S, slim.x, slim.y, 2)), PAY.slim + PAY.first); assert.equal(one(aim(S, gold.x, gold.y, 2)), PAY.gold + PAY.first); assert.equal(one(aim(S, wide[1].x, wide[1].y, 5)), PAY.wide + 5 + PAY.first); assert.deepEqual([1, 2, 3, 5, 6, 20].map(times), [1, 1, 2, 2, 3, 3]);
  const row = wide.slice(0, 7).map((p) => aim(S, p.x, p.y, 2)), T = tally(S, [row], [0])[0]; assert.equal(T.sum, 15 * (2 + 3 * 2 + 2 * 3)); assert.equal(T.best, 7); assert.equal(T.hits, 7);
  // A bump, a miss and a naughty house end the series. The same chimney twice is full.
  assert.equal(tally(S, [[...row, [BUMP, row[3][1] + 1]]], [0])[0].best < 7, true); const bad = tally(S, [[aim(S, wide[0].x, wide[0].y, 2), aim(S, wide[1].x, wide[1].y, 2), aim(S, coal.x, coal.y, 2)]], [0])[0]; assert.equal(bad.sum, 20); assert.equal(bad.row, 0);
  const twice = aim(S, wide[0].x, wide[0].y, 3), full = tally(S, [[row[0], twice]], [0])[0]; assert.equal(full.hits, 1); assert.ok(full.marks.some((m) => m.full && m.pts === 0)); assert.equal(tally(S, [[[STAR, 100]]], [0])[0].sum, PAY.star); assert.equal(tally(S, [[aim(S, coal.x, coal.y, 2)]], [0])[0].sum, 0, 'never less than nothing');
});
test('who was first does not depend on who was heard first, and everybody gets the same count', () => {
  const S = street(3, 1, 0), p = S.pots.find((q) => q.k === 'wide'), a = aim(S, p.x, p.y, 2), b = [DROP, a[1] - 12, a[2], a[3]]; b[2] = a[2] + 0.2; assert.equal(landing(S, b, 0).k, 'in'); const T = tally(S, [[a], [b]], [0, 0]); assert.equal(T[1].firsts, 1); assert.equal(T[0].firsts, 0); assert.equal(tally(S, [[a]], [0])[0].firsts, 1, 'until we hear of the other one');
  assert.equal(tally(S, [[a], [b]], [0, 0], b[1] + 2)[1].sum, 0, 'not while it is still falling');
  const rnd = dice(4), logs = [0, 1, 2].map((i) => S.pots.slice(0, 20).filter(() => rnd() < 0.7).map((q) => aim(S, q.x + (rnd() - 0.5) * 3, q.y, 2 + i))), mix = logs.map((l) => l.slice().sort(() => rnd() - 0.5)); assert.deepEqual(tally(S, logs, [0, 0, 0]).map((t) => [t.sum, t.hits, t.best, t.firsts]), tally(S, JSON.parse(JSON.stringify(mix)), [0, 0, 0]).map((t) => [t.sum, t.hits, t.best, t.firsts]));
});
test('the sack: five presents, and a new one is wrapped every two seconds', () => {
  const s = newSack(); assert.equal(inSack(s, 0), SACK); for (let k = 0; k < SACK; k++) assert.ok(take(s, 100 + k * 9)); assert.ok(!take(s, 140)); assert.equal(inSack(s, 100 + REFILL + 1), 1); assert.ok(wrapped(s, 100 + REFILL / 2) > 0.4); assert.ok(take(s, 100 + REFILL + 1)); assert.equal(inSack(s, 100 + 3 * REFILL), 2); fill(s, 700); assert.equal(inSack(s, 700), SACK); assert.equal(inSack(s, 9000), SACK); assert.equal(wrapped(s, 9000), 1);
});
test('a place survives the trip over the network, and rubbish does not', () => {
  const S = street(3, 1, 0), p = newSleigh(1, 3); Object.assign(p, { x: 1.234, y: 7.891, dizzy: 130 }); const l = JSON.parse(JSON.stringify(pack(p, 100, 3))), q = unpack(newSleigh(), l); assert.ok(sane(l)); assert.ok(Math.abs(q.y - p.y) < 0.01 && q.dizzy === 130 && l[4] === 3); for (const bad of [null, [], [1, 2], ['x', 0, 0, 0, 0], [1, 99, 5, 0, 5], [1, 0, NaN, 0, 5], [1, 0, 99, 0, 5]]) assert.ok(!sane(bad));
  assert.ok(fair(S, [DROP, 600, along(S, 600) + TAIL, 8])); assert.ok(fair(S, [BUMP, 30])); for (const bad of [null, 'x', [], [DROP, 600, along(S, 600) + 20, 8], [DROP, 600, along(S, 600), 80], [DROP, 1e6, 1, 1], [STAR, 5], [BUMP, 'x'], [BUMP, -4], [DROP, 600, null, 3]]) assert.ok(!fair(S, bad), JSON.stringify(bad));
});

/** Elves over one street, without a referee. */
function flight(S, levels, seed, boost = 0) {
  const rnd = dice(seed), men = levels.map((l, i) => ({ p: newSleigh(i, levels.length), m: { ...mind(), way: rnd() - 0.5 }, sk: SKILL[l], sack: newSack(), log: [] })); for (let t = 1; t <= LONG; t++) for (const k of men) { const w = steer(k.p, k.m, S, t, k.sk, { sack: inSack(k.sack, t), boost, treats: [] }, rnd); k.p.tx = w.x; k.p.ty += Math.max(-0.45, Math.min(0.45, w.y - k.p.ty)); const e = fly(k.p, S, t); if (e && e.k === 'crow') take(k.sack, t); else if (e && e.k) k.log.push([BUMP, t]); if (w.drop && k.p.dizzy <= t && take(k.sack, t)) k.log.push([DROP, t, along(S, t) + k.p.x + TAIL, k.p.y - LOW]); } return tally(S, men.map((k) => k.log), men.map(() => wider(boost)));
}
test('elves: sharp ones do much better than sleepy ones, a sleepy one still delivers, and a 💪 helps', () => {
  const mean = (l, boost = 0) => { let sum = 0, hit = 0, bumps = 0, n = 0; for (const s of seeds.slice(0, 8)) for (const r of [0, 2]) for (const t of flight(street(s, r, 1), [l, l], s, boost)) { sum += t.sum; hit += t.hits / Math.max(1, t.marks.length); bumps += t.bumps; n++; } return [sum / n, hit / n, bumps / n]; }, e = mean('easy'), m = mean('normal'), h = mean('hard');
  assert.ok(e[0] > 120 && e[0] * 1.5 < m[0] && m[0] * 1.3 < h[0], `points ${[e, m, h].map((q) => Math.round(q[0]))}`); assert.ok(e[1] > 0.35 && e[1] < 0.72 && h[1] > 0.7 && h[1] < 0.97, `hits ${e[1]} ${h[1]}`); assert.ok(h[2] < 2.5 && e[2] > h[2], `bumps ${e[2]} ${h[2]}`); assert.ok(mean('easy', 100)[1] > e[1] + 0.05);
});
test('on one phone there is room for two at a time, and everybody flies as often', () => {
  const men = (n, e = 0) => Array.from({ length: n + e }, (_, i) => ({ id: 'p' + i, bot: i < n ? null : 'easy' })); assert.equal(groups(men(2, 4), true).length, 1); assert.equal(groups(men(8), false).length, 1);
  for (const [n, e] of [[3, 0], [4, 2], [5, 1], [8, 0], [7, 1]]) for (let turn = 0; turn < 4; turn++) { const g = groups(men(n, e), true, turn); assert.deepEqual(g.flat().sort((a, b) => a - b), Array.from({ length: n + e }, (_, i) => i)); for (const l of g) { const k = l.filter((i) => i < n).length; assert.ok(k >= 1 && k <= 2); } }
});

/** A referee on virtual time. Phones only talk to it in messages, as the real ones do. */
function table(people, o = {}) {
  const real = Date.now, wait = globalThis.setInterval; let now = 1e12; Date.now = () => now; globalThis.setInterval = () => 0; const heard = [], net = o.net ? { broadcast() {}, close() {} } : null;
  const host = new DropHost({ net, deliver: (m) => heard.push(JSON.parse(JSON.stringify(m))), settings: { flights: 2, ...o.set }, local: () => people.map((id) => ({ id, name: id })), saved: o.saved }); globalThis.setInterval = wait;
  if (!o.saved) { for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !o.net }); for (let k = 0; k < (o.elves || 0); k++) host.addBot('normal'); }
  return { host, heard, of: (t) => heard.filter((m) => m.t === t), on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 50) { now += 50; if (fn) fn(now); host.tick(); } }, sleep(ms) { now += ms; }, stall(ms) { now += ms; host.tick(); }, end() { Date.now = real; } };
}
/** A phone with an elf inside. lose: how many of its messages never arrive. */
function phone(host, id, lose = 0) {
  let n = null, p, m, ran, i, S, sack, last; const rnd = dice(id.charCodeAt(0)), say = (w) => { if (rnd() >= lose) host.hear(id, w); }, f = () => {
    const M = host.M; if (!M || (M.phase !== 'play' && M.phase !== 'grid')) { if (M && M.phase === 'card') host.hear(id, { t: 'ready', n: M.n }); return; } if (M.n !== n) { n = M.n; i = M.players.findIndex((q) => q.id === id); S = street(M.seed, M.r, M.air); p = M.on.includes(i) ? newSleigh(0, 1) : null; m = mind(); sack = newSack(); ran = Math.floor(host.now()); f.log = []; last = -99; host.hear(id, { t: 'here', n }); }
    if (!p) return; const out = []; while (ran < host.now() && ran < LONG) { ran++; const w = steer(p, m, S, ran, SKILL.normal, { sack: inSack(sack, ran), treats: [] }, rnd); p.tx = w.x; p.ty += Math.max(-0.45, Math.min(0.45, w.y - p.ty)); const e = fly(p, S, ran); if (e && e.k && e.k !== 'crow' && ran > 0) out.push([BUMP, ran]); if (w.drop && ran > 0 && ran > last + 9 && p.dizzy <= ran && take(sack, ran)) { last = ran; out.push([DROP, ran, Math.round((along(S, ran) + p.x + TAIL) * 100) / 100, Math.round((p.y - LOW) * 100) / 100]); } } f.log.push(...out); if (out.length) host.hear(id, { t: 'log', n, l: out }); say({ t: 'pos', n, p: pack(p, ran, inSack(sack, ran)) });
  }; f.log = []; return f;
}
test('a match by the referee, from the first flight to the results, and every phone counts the same', () => {
  const t = table(['Ann', 'Bob'], { net: true, elves: 2 }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann', 0.3), b = phone(h, 'Bob', 0.3); let took = 0; t.on(400000, () => { a(); b(); took += 50; }); assert.equal(h.phase, 'over'); assert.ok(took > 118000 && took < 160000, `two flights in ${took / 1000} s`); assert.equal(t.of('card').length, 1); assert.equal(t.of('over').length, 1); const M = h.M; assert.ok(M.scores.every((s) => s > 60), `points ${M.scores}`);
    // Whatever was sent bit by bit adds up to what the referee counted.
    const n = M.n, logs = M.players.map(() => []); for (const m of t.of('log')) if (m.n === n) logs[m.i].push(...m.l); const T = tally(street(M.seed, M.r, M.air), logs, M.players.map(() => 0)); assert.deepEqual(T.map((q) => q.sum), M.got); assert.deepEqual(T[0].marks.length, a.log.filter((e) => e[0] === DROP).length); assert.ok(t.of('took').length > 0, 'elves like balloons'); assert.ok(JSON.stringify(t.of('over')[0]).length < 40000, 'a snapshot stays small');
  } finally { t.end(); }
});
test('phones that say nothing hold nobody up: an elf flies on for them', () => {
  const t = table(['Ann', 'Bob', 'Cas'], { net: true }); try { t.host.start(); t.on(300000); assert.equal(t.host.phase, 'over'); assert.ok(t.host.M.scores.every((s) => s > 100), `they deliver: ${t.host.M.scores}`); } finally { t.end(); }
});
test('a phone that comes back takes over again, and what the elf did stays done', () => {
  const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann'), b = phone(h, 'Bob'); t.on(5400 + 9000, () => { a(); b(); }); assert.ok(!h.men[0].here); const mine = h.logs[0].length; t.on(9000, b); const k = h.men[0]; assert.ok(k.here, 'the elf flies'); assert.ok(h.logs[0].length > mine, 'and drops presents');
    for (let q = 0; q < 40 && h.logs[0].some((e) => e[0] === DROP && h.now() - e[1] < 12); q++) t.on(50, b); // two presents at the very same moment are refused, so not right after one of the elf's
    const n = h.M.n, S = h.S, all = h.logs[0].length;
    // It was asleep and still says what it did meanwhile: that never happened, and it hears so.
    const link = { said: [], send(m) { this.said.push(m); } }, at = h.now() - 200; h.hear('Ann', { t: 'log', n, l: [[DROP, at, along(S, at) + TAIL, 9]] }, link); assert.equal(h.logs[0].length, all); assert.ok(link.said.some((m) => m.all && m.l.length === all));
    h.hear('Ann', { t: 'pos', n, p: [h.now(), 0, 9, 0, 4] }); assert.ok(!h.men[0].here, 'has the reins again'); const now = h.now(); h.hear('Ann', { t: 'log', n, l: [[DROP, now, along(S, now) + TAIL, 9]] }, link); assert.equal(h.logs[0].length, all + 1); h.hear('Ann', { t: 'log', n, l: [[DROP, now, along(S, now) + TAIL, 9]] }, link); assert.equal(h.logs[0].length, all + 1, 'the same thing twice is one thing');
  } finally { t.end(); }
});
test('when the phone of the referee stands still for a moment, no elf grabs the reins of the others', () => {
  for (const ms of [1800, 2600, 3500, 6000]) { const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann'), b = phone(h, 'Bob'); t.on(5400 + 9000, () => { a(); b(); }); assert.ok(!h.men[0].here && !h.men[1].here); const n = h.logs[0].length, m = h.logs[1].length; t.stall(ms);
    assert.ok(!h.men[0].here && !h.men[1].here, `they still fly themselves after ${ms} ms`); assert.deepEqual([h.logs[0].length, h.logs[1].length], [n, m], 'and nothing fell that they did not drop'); t.on(4000, b); assert.ok(h.men[0].here, 'whoever is really silent does get help');
  } finally { t.end(); } }
});
test('when the clock has been turned back after a standstill, the referee sees everybody fly again at once', () => {
  for (const ms of [6000, 60000]) for (const first of [true, false]) { const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann'), b = phone(h, 'Bob'); t.on(5400 + 3000, () => { a(); b(); }); const from = h.now(), q = { ...h.men[1].p }, say = (at, dy) => h.hear('Bob', { t: 'pos', n: h.M.n, p: pack({ ...q, y: q.y + dy }, at, 5) }), late = () => say(from + Math.round((ms * TPS) / 1000), 0.1);
    t.sleep(ms); if (first) late(); h.tick(); if (!first) late(); assert.ok(h.now() < from + 60, 'what nobody saw has not happened'); t.sleep(66); h.tick(); say(h.now(), 0.3); assert.ok(Math.abs(h.men[1].p.y - q.y - 0.3) < 0.02, `after ${ms} ms, ${first ? 'before' : 'after'} the referee's turn: ${h.men[1].p.y - q.y}`);
  } finally { t.end(); } }
});
test('a balloon is for the first one there, and the snow cloud freezes the others for a moment', () => {
  const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const say = () => { for (const id of ['Ann', 'Bob']) { h.hear(id, { t: 'here', n: h.M.n }); h.hear(id, { t: 'pos', n: h.M.n, p: [h.now(), 0, 12, 0, 1] }); } }, star = h.S.treats.find((q) => q.k === 'star'), sack = h.S.treats.find((q) => q.k === 'sack'); h.hear('Ann', { t: 'take', n: h.M.n, id: star.i }); assert.equal(h.took.length, 0, 'not from the other end of the street');
    const till = (x) => { for (let k = 0; k < 4000 && along(h.S, h.now()) < x; k++) t.on(50, say); }; for (const q of [star, sack].sort((a, b) => a.x - b.x)) { till(q.x); h.hear('Bob', { t: 'take', n: h.M.n, id: q.i }); h.hear('Ann', { t: 'take', n: h.M.n, id: q.i }); if (q.k === 'sack') { assert.equal(inSack(h.men[0].sack, h.now()), SACK, 'fresh presents for both'); assert.equal(inSack(h.men[1].sack, h.now()), SACK); } else { assert.equal(h.cold.i, 1); assert.ok(h.cold.till <= h.now() + FROZEN); } } assert.deepEqual(h.took.map((q) => q[1]), [1, 1]); assert.equal(h.logs[1].filter((e) => e[0] === STAR).length, 1); assert.equal(h.logs[0].filter((e) => e[0] === STAR).length, 0);
  } finally { t.end(); }
});
test('late arrivals fly from the next flight, and a reload starts the flight again', () => {
  const t = table(['Ann', 'Bob'], { net: true, set: { flights: 3 } }), h = t.host; let saved; try {
    h.start(); t.on(9000); h.late(h.add({ id: 'Zoe', name: 'Zoe', color: 3, hat: 1 })); t.on(200000, () => { if (h.M.r === 1 && !saved && h.phase === 'play') { assert.equal(h.M.on.length, 3); assert.equal(h.M.players[2].name, 'Zoe'); assert.equal(h.M.scores[2], Math.min(...h.M.scores.slice(0, 2)), 'she starts level with the last one'); saved = JSON.parse(JSON.stringify({ set: h.set, roster: h.roster, ...h.keeps() })); h.phase = 'over'; } }); assert.ok(saved);
  } finally { t.end(); }
  const u = table([], { net: true, saved: JSON.parse(JSON.stringify(saved)) }); try { assert.equal(u.host.phase, 'grid'); assert.equal(u.host.M.r, 1); assert.notEqual(u.host.M.n, saved.snap.M.n); assert.deepEqual(u.host.M.scores, saved.snap.M.scores); assert.equal(u.host.word().men.length, 3); u.on(300000); assert.equal(u.host.phase, 'over'); assert.equal(u.host.M.r, 2); } finally { u.end(); }
});
test('on one phone two fly at a time, the others see their recording, and the score card waits for a tap', () => {
  const t = table(['a', 'b', 'c', 'd', 'e'], { set: { flights: 1 } }), h = t.host; let saved; try {
    h.start(); const S = h.M.seed; t.on(120000); assert.equal(h.phase, 'card'); assert.ok(h.M.on.length <= 2); const first = h.M.on.slice(), got = h.M.got.slice(); t.on(60000); assert.equal(h.phase, 'card', 'it waits'); h.hear('a', { t: 'ready', n: h.M.n }); t.on(1000); assert.equal(h.M.h, 1); assert.equal(h.M.seed, S, 'the same street'); assert.ok(!h.M.on.some((i) => first.includes(i))); const w = h.word(); for (const i of first) { assert.ok(w.tapes[i].length > (LONG / 6) * 1.9, 'a recording of all of it'); assert.ok(w.logs[i].length); assert.equal(w.M.got[i], got[i]); }
    t.on(9000); saved = JSON.parse(JSON.stringify({ set: h.set, roster: h.roster, ...h.keeps() })); for (let k = 0; k < 3; k++) { t.on(120000); if (h.phase === 'card') h.hear('a', { t: 'ready', n: h.M.n }); } assert.equal(h.phase, 'over'); assert.ok(h.M.scores.every((s) => s > 0));
  } finally { t.end(); }
  const u = table(['a', 'b', 'c', 'd', 'e'], { saved }); try { assert.equal(u.host.M.h, 1); assert.ok(u.host.word().tapes.filter(Boolean).length >= 1, 'the recordings are still there'); for (let k = 0; k < 4; k++) { u.on(120000); if (u.host.phase === 'card') u.host.hear('a', { t: 'ready', n: u.host.M.n }); } assert.equal(u.host.phase, 'over'); } finally { u.end(); }
});
test('a page that opens when it is all over is told so with a snapshot: only that brings it into the game', () => {
  const t = table(['Ann', 'Bob'], { net: true }); try { t.host.start(); t.on(300000); assert.equal(t.host.phase, 'over'); const got = []; t.host.catchUp({ send: (m) => got.push(m) }); assert.equal(got[0].t, 'snap'); assert.equal(got[0].M.phase, 'over'); } finally { t.end(); }
});
test('everybody may leave in the middle, and the referee still gets to the end', () => {
  const t = table(['Ann', 'Bob'], { net: true, elves: 1 }), h = t.host; try { h.start(); const a = phone(h, 'Ann'); t.on(20000, a); for (const r of h.roster) if (!r.bot) r.on = false; t.on(300000); assert.equal(h.phase, 'over'); assert.ok(LONG + AFTER < 60 * TPS); } finally { t.end(); }
});
