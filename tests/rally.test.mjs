// The rules of Sleigh Rally: driving, ramming, snowballs, falling to pieces, the elves
// and the referee. Run with npm test.
import test from 'node:test';
import assert from 'node:assert';
import { getTrack, locate, spot, wrap, VERGE } from '../js/race/track.js';
import * as C from '../js/race/car.js';
import * as R from '../js/rally/sim.js';
import { Rally } from '../js/rally/host.js';
import { PROTOCOL } from '../js/config.js';

const t = getTrack('yard'), fresh = (slot = 0) => R.fit(C.newCar(t, slot));
/** A sleigh at s metres, d metres from the middle, that goes along with the road at v. */
const on = (s, d = 0, v = 20) => { const p = spot(t, s, d); return Object.assign(fresh(), { x: p.x, z: p.z, h: p.h, s, d, dist: s, i: locate(t, p.x, p.z).i, vx: Math.sin(p.h) * v, vz: -Math.cos(p.h) * v, road: p.h }); };
const drive = (c, inp, ticks, o) => { const seen = []; for (let k = 0; k < ticks; k++) seen.push(...R.step(c, typeof inp === 'function' ? inp(c, k) : inp, t, o)); return seen; };
const calm = (level) => (c, k) => R.think(c, 0, t, C.skill(level), level, 0.4, (k * 1000) / 60, [], null, true);

test('every track is a proper one: wide enough, never into itself, and elves of every level get round', () => {
  assert.ok(Object.keys(R.YARDS).length >= 4); for (const key of Object.keys(R.YARDS)) {
    const t = getTrack(key), need = 2 * (t.wide + VERGE) + 5; assert.equal(t.name, R.YARDS[key].name);
    for (let i = 0; i < t.n; i += 2) for (let j = i + 1; j < t.n; j += 2) if (Math.min(j - i, t.n - j + i) * t.step > 60) assert.ok(Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]) > need, `${key}: the road runs into itself at ${(i / t.n).toFixed(2)} and ${(j / t.n).toFixed(2)}`);
    assert.ok(1 / Math.max(...t.k.map(Math.abs)) > t.wide + 1, key + ': no bend is tighter than the road is wide'); assert.ok(t.pads.every((p) => Math.abs(p.d) + 2.3 < t.wide) && t.gifts.length >= 16 && t.gifts.length <= 24); const canes = R.canesOf(t); assert.ok(canes.length > 15 && canes.length < 56 && canes.every((q) => Math.abs(q.d) < t.wide - 1 && q.s >= 0 && q.s < t.len), key + ': canes on the road');
    const time = Object.fromEntries(['easy', 'normal', 'hard'].map((l) => { const c = R.fit(C.newCar(t, 0)); let k = 0, off = 0; for (; c.dist < 2 * t.len && k < 60 * 120; k++) { R.step(c, R.think(c, 0, t, C.skill(l), l, 0.4, (k * 1000) / 60, [], null, true), t, { top: C.skill(l).top }); off += c.off; } assert.ok(c.dist >= 2 * t.len && off < 30, `${key}: ${l} gets round, ${off} in the snow`); return [l, k / 120]; }));
    assert.ok(time.hard < time.normal && time.normal < time.easy && time.easy < time.hard * 1.35 && time.normal > 22 && time.normal < 45, key + JSON.stringify(time));
  }
});
test('you go where you point, and straight on without a thumb', () => {
  for (const [name, aim] of [['up', 0], ['right', Math.PI / 2], ['down', Math.PI], ['left', -Math.PI / 2]]) { const c = on(20, 0, 5); c.h = aim + 0.8; c.vx = Math.sin(c.h) * 9; c.vz = -Math.cos(c.h) * 9; const far = Math.abs(wrap(c.h - aim)); drive(c, { aim }, 36); assert.ok(Math.abs(wrap(c.h - aim)) < far * 0.15, `${name}: ${c.h}`); }
  const c = on(20), h = c.h; drive(c, { aim: null }, 40); assert.equal(c.h, h, 'the nose stays where it was'); assert.ok(c.z < on(20).z - 5, 'this straight goes up the screen');
  const a = on(20), b = on(20); drive(a, { aim: a.h }, 60); drive(b, { aim: b.h, boost: true }, 60); assert.ok(b.dist > a.dist + 3 && b.fuel < 0.4 && a.fuel === 1, 'the boost is worth it, and is gone after a while'); drive(b, { aim: null }, 60 * 9); assert.ok(b.fuel > 0.7, 'and comes back');
  // Somebody who never touches the screen, or only mashes it, goes nowhere strange.
  for (const hand of [() => ({ aim: null }), (c, k) => ({ aim: Math.floor(k / 20) % 7, boost: k % 50 < 25 })]) { const c = fresh(); drive(c, hand, 60 * 40); assert.ok(Number.isFinite(c.x + c.z + c.h) && Math.abs(c.d) < t.wide + VERGE, 'still inside the walls'); assert.equal(c.hp, R.FULL, 'and a wall by itself does not hurt'); }
});
test('with a button for left and one for right you get round just as well', () => {
  for (const [turn, way] of [[-1, -1], [1, 1]]) for (const h of [0, 2, -2]) { const c = on(20); c.h = h; c.vx = Math.sin(h) * 15; c.vz = -Math.cos(h) * 15; drive(c, { aim: null, turn }, 15); assert.ok(wrap(c.h - h) * way > 0.2, 'left is left of the sleigh, whichever way it goes'); }
  // A thumb that presses 0.2 s late, and either way of steering.
  const laps = (way) => { const c = fresh(), seen = []; let k = 0, off = 0; for (; c.dist < 2 * t.len && k < 60 * 120; k++) { seen.push({ ...c }); const q = seen[Math.max(0, k - 12)], aim = calm('normal')(q, k).aim, e = wrap(aim - q.h); R.step(c, way === 'point' ? { aim } : { aim: null, turn: Math.abs(e) > 0.14 ? Math.sign(e) : 0 }, t); off += c.off; } assert.ok(off < 60, `${way}: ${off} in the snow`); return k; };
  const [a, b] = ['point', 'turn'].map(laps); assert.ok(b < a * 1.12, `${(a / 120).toFixed(1)} s a lap by pointing, ${(b / 120).toFixed(1)} s with buttons`);
});
test('whoever is behind catches up a little, and never overtakes because of it', () => {
  assert.equal(R.chase(0), 1); assert.equal(R.chase(-50), 1); assert.ok(R.chase(30) > 1.03 && R.chase(500) === R.chase(100) && R.chase(500) < 1.2);
  const gap = (help) => { const a = fresh(), b = fresh(), fast = calm('hard'), slow = calm('normal'); for (let k = 0; k < 60 * 70; k++) { R.step(a, fast(a, k), t, { top: C.skill('hard').top }); R.step(b, slow(b, k), t, { top: C.skill('normal').top * (help ? R.chase(a.dist - b.dist) : 1) }); } return a.dist - b.dist; }; const [without, helped] = [gap(false), gap(true)]; assert.ok(helped > 3 && helped < 45 && helped < without / 2, `${without.toFixed(0)} m behind without it, ${helped.toFixed(0)} with`);
});
test('the boost: whoever holds the button gets it once, and again only after letting go', () => {
  const c = on(20), hold = (ticks) => drive(c, (q) => ({ aim: q.road, boost: true }), ticks), count = (l, k) => l.filter((e) => e === k).length, free = (ticks) => drive(c, (q) => ({ aim: q.road }), ticks);
  let seen = hold(60 * 20); assert.deepEqual([count(seen, 'turbo'), count(seen, 'empty'), count(seen, 'nope')], [1, 1, 0], 'twenty seconds long: one boost, and one word that it is empty'); assert.ok(!c.burn && c.fuel === 1, 'and meanwhile it fills up');
  free(1); c.fuel = R.LIGHT / 2; seen = hold(60 * 3); assert.deepEqual([count(seen, 'turbo'), count(seen, 'nope')], [0, 1], 'with next to nothing in it, it does not even start'); free(1); seen = hold(30); assert.equal(count(seen, 'turbo'), 1, 'let go and press again: there it is');
  // Letting go in between costs nothing, and whoever picks up a rocket while holding on goes on at once.
  Object.assign(c, { fuel: 1 }); free(5); hold(20); free(5); assert.equal(count(hold(20), 'turbo'), 1); hold(60 * 3); assert.ok(c.spent); R.enjoy(c, 'boost'); assert.equal(count(hold(10), 'turbo'), 1, 'a rocket from the road');
});
test('ramming: whoever comes in hardest does the damage', () => {
  const s = 30, slow = on(s, 0, 6), fast = on(s - 2.5, 0, 26), was = { ...slow }, r = R.ram(slow, fast, 1), q = R.ram(fast, was, 0); assert.ok(r.took > 8 && q.took < r.took / 3, `${r.took} against ${q.took}`); assert.ok(C.speed(slow) > 12, 'and pushes the other one along'); assert.equal(slow.by, 1);
  const hp = slow.hp; R.ram(slow, on(s - 2, 0, 40), 1); assert.equal(slow.hp, hp, 'not again at once'); assert.equal(R.ram(on(s), on(s + 4), 1), null, 'nobody that far away');
  const hit = (tough) => { const c = on(s, 0, 6); R.ram(c, on(s - 2.5, 0, 26), 1, tough); return R.FULL - c.hp; }; assert.ok(Math.abs(hit(R.tough(100)) - hit(1) / 2) < 0.01, '💪 takes half');
  // Pushed into the wall: that hurts, and whoever pushed gets the credit.
  const c = on(s, 6), p = spot(t, s, 6); c.vx += Math.cos(p.h) * 14; c.vz += Math.sin(p.h) * 14; c.pushed = 1.3; c.by = 3; c.hp = 9; const seen = drive(c, { aim: null }, 40); assert.ok(seen.includes('crash') && seen.includes('wreck')); assert.equal(c.by, 3);
});
test('in pieces, and two seconds later as good as new', () => {
  const c = on(30, 5); c.hp = 5; c.balls = 0; assert.ok(R.splat(c, { by: 2 }, 1)); assert.ok(c.out > 0 && !R.hurt(c, 50), 'nobody can wreck a wreck'); const at = { x: c.x, z: c.z }; let k = 0; for (; !R.step(c, { aim: 1, boost: true }, t).includes('back'); k++) assert.ok(k < 200 && Math.hypot(c.x - at.x, c.z - at.z) < 0.01);
  assert.ok(k > 100 && k < 140, 'about two seconds: ' + k); assert.ok(c.hp === R.FULL && c.balls === R.BALLS && c.safe > 2 && Math.abs(c.d) < t.wide / 2 && !c.out); assert.ok(!R.splat(c, { by: 2 }, 1) && c.hp === R.FULL, 'nobody can touch you for a moment'); drive(c, { aim: null }, 170); R.splat(c, { by: 2 }, 1); assert.ok(c.hp < R.FULL);
});
test('snowballs fly straight, help a little with aiming, and count when they arrive late', () => {
  const me = on(30), foe = on(48, 1.2), aside = on(40, -7.5, 0), throwAt = (l) => { me.wait = 0; me.balls = 3; return R.toss(me, 0, 7, 1000, t, l.map((o, i) => ({ ...o, i: i + 1 }))); };
  const e = throwAt([foe]); assert.ok(e && me.balls === 2 && !R.toss(me, 0, 8, 1000, t, []), 'not two at the same time'); assert.ok(throwAt([aside]).h === throwAt([]).h, 'but it does not turn round for somebody beside you'); me.balls = 0; me.wait = 0; assert.equal(R.toss(me, 0, 9, 1000, t, []), null, 'none left'); drive(me, { aim: null }, 60 * 3); assert.equal(me.balls, 1, 'they come back by themselves');
  // Tick by tick, and all at once because the network was slow.
  const fly = (step, from) => { const b = { ...e }, c = { ...foe }; let got = 0; for (let at = 1000; at < 2000; at += 1000 / 60) { c.x = foe.x + (foe.vx * (at - 1000)) / 1000; c.z = foe.z + (foe.vz * (at - 1000)) / 1000; if (at >= from && Math.round((at * 60) / 1000) % step === 0 && R.hits(b, 1, c, at)) { got = at; break; } } return got; };
  assert.ok(fly(1, 0) > 1100, 'on time'); const c = { ...foe, x: foe.x + foe.vx * 0.3, z: foe.z + foe.vz * 0.3 }; assert.ok(R.hits({ ...e }, 1, c, 1000 + 480), 'late'); assert.ok(!R.hits({ ...e }, 0, c, 1480), 'never whoever threw it'); assert.ok(!R.hits({ ...e }, 1, on(48, -6), 1480), 'nor somebody on the other side of the road');
  const wall = on(30, 0); wall.h += Math.PI / 2; assert.ok(R.toss(wall, 0, 1, 0, t, []).far < 20, 'not through the walls'); assert.ok(R.ballAt(e, 1100).m > 5 && R.ballAt(e, 9000) === null && R.spent(e, 9000) && !R.spent(e, 1200));
});
test('what lies on the road does what it says', () => {
  const kinds = t.gifts.map((_, k) => R.kindOf(k)); for (const k of Object.keys(R.TREATS)) assert.ok(kinds.includes(k), k); const boxes = t.gifts.map(() => -1e9), g = t.gifts[5], c = on(g.s, g.d); assert.equal(R.treatAt(c, t, boxes, 0), 5); boxes[5] = 7000; assert.equal(R.treatAt(c, t, boxes, 6999), -1); assert.equal(R.treatAt(c, t, boxes, 7000), 5);
  Object.assign(c, { balls: 0, hp: 20, fuel: 0 }); for (const k of Object.keys(R.TREATS)) R.enjoy(c, k); assert.deepEqual([c.balls, c.hp, c.fuel], [R.BALLS, 65, 1]); for (const q of Object.values(R.TREATS)) assert.ok(q.icon && q.does && q.done && q.name);
  const p = JSON.parse(JSON.stringify(R.parcel(Object.assign(c, { out: 1 }), 5000))); assert.ok(C.sane(p) && p[9] === 65 && p[8] & R.MORE.out, 'and everybody hears how a sleigh is doing');
});
test('candy canes: along the road, one at a time, and out of a wreck', () => {
  const l = R.canesOf(t), backs = l.map(() => -1e9), c = on(l[6].s, l[6].d); assert.equal(R.caneAt(c, t, backs, 0), 6); backs[6] = 100; assert.notEqual(R.caneAt(c, t, backs, 99), 6); c.out = 1; assert.equal(R.caneAt(c, t, backs, 200), -1, 'not while in pieces');
  assert.ok([0, 1, 2, 3, 4, 5, 6].every((k) => R.prize(k) > R.prize(k + 1)) && R.prize(7) > 0, 'a better place is worth more, and the last one something too'); for (const d of [0, t.wide, -t.wide]) for (const [x, z] of R.spill(t, 40, d, 5)) assert.ok(Math.abs(locate(t, x, z).d) < t.wide, 'on the road, where one can get at them');
});
test('the workshop: enough for everybody, and everything in it does something', () => {
  for (let n = 2; n <= 8; n++) { const left = R.stock(n), kits = Array.from({ length: n }, () => ({})); for (let r = 0; r < 4; r++) { const s = { ...left }; for (const kit of kits) { const k = R.fancy(kit, s); assert.ok(k && s[k] > 0 && (kit[k] || 0) < R.BEST); s[k]--; kit[k] = (kit[k] || 0) + 1; } } }
  assert.ok(!R.may({ gun: R.BEST }, { gun: 2 }, 'gun') && !R.may({}, { gun: 0 }, 'gun') && !R.may({}, { gun: 2 }, 'constructor') && R.may({ gun: 1 }, { gun: 2 }, 'gun')); for (const p of Object.values(R.PARTS)) assert.ok(p.icon && p.name && p.does);
  const has = (kit, s = 20, d = 0, v = 20) => { const c = on(s, d, v); return R.fit(c, R.FULL, kit); }, far = (kit, ticks, o = {}) => { const c = has(kit, 20, o.d || 0); drive(c, (q) => ({ aim: q.road, boost: !!o.boost }), ticks); return c.dist; };
  assert.ok(far({ engine: 2 }, 100) > far({}, 100) + 1, 'engine'); assert.ok(far({ tank: 2 }, 150, { boost: true }) > far({}, 150, { boost: true }) + 3, 'rocket'); assert.ok(far({ runners: 2 }, 100, { d: t.wide + 1.5 }) > far({}, 100, { d: t.wide + 1.5 }) + 2, 'runners, in the snow');
  const sore = (kit, e) => { const c = has(kit); R.splat(c, e, 1); return R.FULL - c.hp; }; assert.ok(sore({ armour: 2 }, { by: 1 }) < sore({}, { by: 1 }) * 0.75, 'armour'); assert.ok(sore({}, { by: 1, big: 2 }) > sore({}, { by: 1 }) * 1.5, 'big snowballs'); const push = (armour) => { const c = on(30, 0, 6); R.ram(c, { ...on(27.5, 0, 26), armour }, 1, 1); return R.FULL - c.hp; }; assert.ok(push(2) > push(0) * 1.2, 'and it rams harder');
  const e = R.toss(has({ gun: 2 }), 0, 1, 0, t, []); assert.equal(e.big, 2); assert.ok(!R.toss(has({}), 0, 1, 0, t, []).big);
});
test('baubles behind you: only with a button for it, and they do nothing to you', () => {
  assert.equal(R.drop(on(30), 0, 1, 0), null, 'nothing to drop'); const c = R.fit(on(30), R.FULL, { drop: 1 }), e = R.drop(c, 0, 1, 500); assert.ok(e && c.mines === R.holds({ drop: 1 }) - 1 && Math.hypot(e.x - c.x, e.z - c.z) > 2, 'behind the sleigh'); assert.equal(R.drop(c, 0, 2, 500), null, 'one at a time');
  const at = (v) => Object.assign(on(30), { x: e.x, z: e.z, ...v }); assert.ok(R.onto(e, 1, at())); assert.ok(!R.onto(e, 0, at()), 'not your own'); assert.ok(!R.onto(e, 1, at({ safe: 1 })) && !R.onto(e, 1, at({ out: 1 })) && !R.onto(e, 1, at({ x: e.x + 4 }))); const foe = at(); R.bang(foe, e, 1); assert.ok(foe.hp < 80 && foe.by === 0 && C.speed(foe) < 15, 'it hurts and slows you down'); drive(c, { aim: null }, 60 * 12); assert.equal(c.mines, 2, 'they come back by themselves');
});

// ---------- the referee, on a clock of our own ----------
let now = 1.7e12; const timers = new Set(), real = { now: Date.now, set: globalThis.setInterval, clear: globalThis.clearInterval }, net = { send() {}, broadcast() {}, close() {} };
function fake(fn) { Date.now = () => now; globalThis.setInterval = (f, ms) => { const h = { f, ms, at: now + ms }; timers.add(h); return h; }; globalThis.clearInterval = (h) => timers.delete(h); try { fn(); } finally { Date.now = real.now; globalThis.setInterval = real.set; globalThis.clearInterval = real.clear; timers.clear(); } }
const run = (ms, each) => { const end = now + ms; while (now < end) { now += 10; for (const h of [...timers]) if (now >= h.at) { h.at += h.ms; h.f(); } if (each) each(); } };
const make = (o = {}) => { const out = [], h = new Rally({ net, room: 'TEST', token: 't', deliver: (m) => { out.push(m); if (m.t === 'go') for (const p of h.S.players) if (!p.bot) h.fromPlayer(p.id, { t: 'here', n: m.n }); }, settings: { yardLaps: 2 }, ...o }); h.of = (k) => out.filter((m) => m.t === k); return h; };
const until = (h, what, max = 400000) => { const end = now + max; while (!what()) { assert.ok(now < end, 'takes too long'); run(100); } };

test('elves race, throw, wreck each other and all get home', () => fake(() => {
  const h = make(); for (const l of ['normal', 'normal', 'hard', 'hard', 'easy', 'hard']) h.addBot(l); h.start(); assert.equal(h.S.track, 'yard'); let max = 0; until(h, () => { max = Math.max(max, h.K ? h.K.balls.length : 0); return h.phase === 'card'; }); const v = h.K, home = h.of('home').length;
  assert.ok(h.of('toss').length > 20 && max < 40, `${h.of('toss').length} thrown, ${max} in the air`); assert.ok(v.hits.reduce((a, n) => a + n) > 5); assert.equal(v.lost.reduce((a, n) => a + n), h.of('wreck').length); assert.ok(h.of('got').length > 5 && h.of('cane').length > 20, 'they pick things up'); assert.ok(home >= 0); assert.ok(h.cars.every((k) => k.done), 'home'); assert.ok(h.of('toss').every((m) => Object.keys(m.e).length === 8), 'nothing private goes over the wire');
}));
test('a phone says what happens to its own sleigh, and only that', () => fake(() => {
  const h = make(); h.happen = () => {}; /* their phones say it all */ for (const [id, name] of [['a', 'Ann'], ['b', 'Bob']]) h.add({ id, name, color: 0, hat: 0 }); h.start(); until(h, () => h.phase === 'race'); run(4000); const S = h.S, i = S.players.findIndex((p) => p.id === 'a'), j = 1 - i, say = (id, m) => h.fromPlayer(id, { n: S.id, ...m }), e = { id: 1000001, by: j, t0: 100, x: 1, z: 2, h: 0, far: 30, extra: 'x' };
  say('a', { t: 'toss', e }); assert.equal(h.K.balls[0].by, i, 'you cannot throw in somebody else’s name'); assert.ok(!('extra' in h.of('toss')[0].e)); say('a', { t: 'hit', e: e.id }); assert.equal(h.K.hits[i], 0, 'nor hit yourself'); say('b', { t: 'hit', e: e.id }); say('b', { t: 'hit', e: e.id }); assert.deepEqual([h.K.hits[i], h.of('hit').length], [1, 1], 'once');
  say('b', { t: 'wreck', by: i }); say('b', { t: 'wreck', by: j }); say('b', { t: 'wreck', by: 99 }); assert.deepEqual([h.K.wrecks[i], h.K.wrecks[j], h.K.lost[j]], [1, 0, 3]); assert.deepEqual(h.of('wreck').map((m) => m.by), [i, -1, -1]); assert.deepEqual(h.star(), { id: 'a', icon: '💥' });
  say('a', { t: 'box', k: 3 }); say('b', { t: 'box', k: 3 }); say('b', { t: 'box', k: 99 }); assert.equal(h.of('got').length, 1, 'whoever was first'); for (const m of [{ t: 'toss' }, { t: 'toss', e: { x: 'a' } }, { t: 'toss', e: { ...e, far: 1e9 } }, { t: 'hit' }, { t: 'wreck' }, { t: 'box' }]) say('a', m); assert.equal(h.of('toss').length, 1);
  // Somebody who comes back gets it all: who is how sore, and what lies where.
  const w = JSON.parse(JSON.stringify(h.word())); assert.ok(w.rally.boxes.length === t.gifts.length && w.cars.every((l) => l.length === 10)); const k = h.keeps(); assert.ok(k.snap.rally.wrecks[i] === 1 && JSON.stringify(k).length < 9000);
}));

// ---------- a few races in a row ----------
const people = (h, ...l) => { for (const [id, name] of l) h.add({ id, name, color: 0, hat: 0 }); }, sum = (h) => Object.values(h.M.men).reduce((a, m) => a + m.canes, 0);
/** Everybody is home: on with it. */
const homeAll = (h) => { until(h, () => h.phase === 'race'); run(500); h.cars.forEach((k, i) => { k.done = k.done || { time: 40000 + i * 900, best: 20000, guess: false }; }); until(h, () => h.phase !== 'race', 5000); };
test('three races, a workshop in between, and whoever has the most canes wins', () => fake(() => {
  const h = make({ settings: { races: 3, yardLaps: 1 } }), done = []; h.onResult = (r) => done.push(r); for (const l of ['normal', 'normal', 'hard', 'easy']) h.addBot(l); h.start(); const tracks = [], ids = new Set(); let last = '', grid = []; const lit = [];
  until(h, () => { if (h.phase === 'grid' && !ids.has(h.S.id)) { ids.add(h.S.id); tracks.push(h.S.track); grid = h.S.players.map((p) => h.M.men[p.id].canes); assert.ok(!h.M.r || grid.every((n, i) => !i || n >= grid[i - 1]), 'fewest canes in front: ' + grid); } if (h.phase !== last) lit.push((last = h.phase)); return h.phase === 'over'; }, 900000);
  assert.deepEqual([tracks[0], tracks.length, new Set(tracks).size], ['yard', 3, 3], tracks.join()); assert.equal(lit.filter((p) => p === 'card').length, 2, lit.join()); assert.equal(lit.filter((p) => p === 'shop').length, 2); assert.ok(Object.values(h.M.men).every((m) => Object.values(m.kit).reduce((a, n) => a + n, 0) === 2), 'two things each'); const v = h.verdict(), l = v.rows.map((r) => h.M.men[h.S.players[r.i].id].canes); assert.ok(l.every((n, i) => !i || n <= l[i - 1]), 'in order of canes: ' + l); assert.ok(l.every((n) => n >= 0) && Object.values(h.M.men).reduce((a, m) => a + m.won, 0) === 3);
}));
test('what a place, a wreck and a cane are worth, and nobody goes below zero', () => fake(() => {
  const h = make(); people(h, ['a', 'Ann'], ['b', 'Bob']); h.happen = () => {}; /* their phones say it all */ h.start(); until(h, () => h.phase === 'race'); run(3000); const S = h.S, i = S.players.findIndex((p) => p.id === 'a'), j = 1 - i, say = (id, m) => h.fromPlayer(id, { n: S.id, ...m }), men = h.M.men;
  say('a', { t: 'cane', k: 2 }); say('b', { t: 'cane', k: 2 }); say('b', { t: 'cane', k: 3 }); say('b', { t: 'cane', k: 999 }); say('b', { t: 'cane', k: -4 }); assert.deepEqual([men.a.canes, men.b.canes, h.of('cane').length], [1, 1, 2], 'whoever was first'); run(R.REGROW + 200); say('b', { t: 'cane', k: 2 }); assert.equal(men.b.canes, 2, 'it grows back');
  men.b.canes = 8; say('b', { t: 'wreck', by: i, s: 40, d: 0 }); const w = h.of('wreck').at(-1); assert.deepEqual([men.a.canes, men.b.canes, w.l.length], [1 + R.WRECK, 8 - R.SPILL, R.SPILL]); assert.deepEqual(w.purse[i], men.a.canes); say('b', { t: 'cane', k: w.l[0].id }); say('a', { t: 'cane', k: w.l[0].id }); assert.deepEqual([men.a.canes, men.b.canes], [1 + R.WRECK, 9 - R.SPILL], 'you may have your own back'); say('b', { t: 'wreck', by: j }); say('b', { t: 'wreck', by: j }); assert.equal(men.b.canes, 0); assert.equal(h.of('wreck').at(-1).l.length, 0);
  say('a', { t: 'drop', e: { id: 1000009, x: 1, z: 2 } }); assert.equal(h.K.drops.length, 0, 'not without having taken them'); men.a.kit.drop = 1; say('a', { t: 'drop', e: { id: 1000009, x: 1, z: 2 } }); say('a', { t: 'bang', e: 1000009 }); assert.equal(h.K.drops.length, 1); say('b', { t: 'bang', e: 1000009 }); assert.deepEqual([h.K.drops.length, h.of('bang')[0].by], [0, i]);
}));
test('the start waits for somebody who reads how it works, but not for ever', () => fake(() => {
  const start = (say, gone) => { const h = make({ deliver: () => {} }); people(h, ['a', 'Ann'], ['b', 'Bob']); h.start(); const from = now, b = h.roster.find((r) => r.id === 'b'); run(300); h.fromPlayer('a', { t: 'here', n: h.S.id }); if (gone) { b.on = false; run(1500); b.on = true; } if (say) h.fromPlayer('b', { t: 'read', n: h.S.id }); run(1000); if (say === 'then here') { run(9000); assert.equal(h.phase, 'grid', 'still reading'); h.fromPlayer('b', { t: 'here', n: h.S.id }); } until(h, () => h.phase === 'race', 60000); return (now - from) / 1000; };
  { const h = make({ deliver: () => {} }); people(h, ['a', 'Ann'], ['b', 'Bob']); h.start(); const from = now; run(300); h.fromPlayer('a', { t: 'here', n: h.S.id }); h.fromPlayer('b', { t: 'read', n: h.S.id }); run(14000); assert.equal(h.phase, 'grid', 'a slow phone that is still building'); h.fromPlayer('b', { t: 'read', n: h.S.id }); run(20000); assert.equal(h.phase, 'grid', 'the time to read starts when there is something to read'); while (h.phase === 'grid' && now - from < 90000) { h.fromPlayer('b', { t: 'read', n: h.S.id }); run(1000); } until(h, () => h.phase === 'race', 60000); assert.ok(now - from < 52000, `and nobody can hold it up for ever: ${(now - from) / 1000} s`); }
  const quiet = start(''), slow = start('read'), away = start('read', true), quick = start('then here'); assert.ok(quiet < 18 && slow > quiet + 9 && slow < 34, `${quiet} s for a phone that says nothing, ${slow} s for somebody who reads`); assert.ok(away > quiet + 9, `also when that phone stood still for a moment: ${away} s`); assert.ok(quick > 13 && quick < 17, `and off we go when they are done: ${quick} s`);
}));
test('a host that stands still while it builds the landscape has not been waiting for anybody', () => fake(() => {
  for (const first of ['the referee', 'the messages']) for (const word of ['read', 'here']) {
    const h = make({ deliver: () => {} }); people(h, ['a', 'Ann'], ['b', 'Bob']); h.start(); run(100); now += 15000; const say = () => { h.fromPlayer('a', { t: 'here', n: h.S.id }); if (word === 'read') h.fromPlayer('b', { t: 'read', n: h.S.id }); }; // Bob has nothing to show yet, or reads
    if (first === 'the referee') h.tick(); say(); run(1500); assert.equal(h.phase, 'grid', `${first} first, ${word}: nobody has seen the road yet`); run(8000); assert.equal(h.phase, 'grid', `${first} first, ${word}: still waiting for Bob`); assert.deepEqual(h.S.players.filter((p) => h.busy.has(p.id)).map((p) => p.name), ['Bob']);
    h.fromPlayer('b', { t: 'here', n: h.S.id }); run(3800); assert.equal(h.phase, 'grid'); run(400); assert.equal(h.phase, 'race'); h.close();
  }
}));
test('the workshop: in turn, one each, and nobody waits for whoever is not there', () => fake(() => {
  const h = make(); people(h, ['a', 'Ann'], ['b', 'Bob'], ['c', 'Cis']); h.start(); homeAll(h); assert.equal(h.phase, 'card'); const n = () => h.S.id, say = (id, m) => h.fromPlayer(id, { n: n(), ...m }); assert.ok(h.S.players.every((p) => h.M.men[p.id].race.prize > 0)); for (const id of ['a', 'b']) say(id, { t: 'ready' }); run(400); assert.equal(h.phase, 'card', 'not before everybody has seen it'); say('c', { t: 'ready' }); run(400); assert.equal(h.phase, 'shop');
  const W = () => h.M.shop, [x, y, z] = W().order; assert.ok(h.M.men[x].canes <= h.M.men[y].canes && h.M.men[y].canes <= h.M.men[z].canes); say(y, { t: 'pick', k: 'gun' }); assert.deepEqual(W().picks, {}, 'not your turn'); say(x, { t: 'pick', k: 'nonsense' }); say(x, { t: 'pick', k: 'gun' }); say(x, { t: 'pick', k: 'tank' }); assert.deepEqual(W().picks, { [x]: 'gun' }); assert.deepEqual([W().stock.gun, h.M.men[x].kit], [0, { gun: 1 }]); run(200); assert.equal(W().open, 2, 'straight on'); say(y, { t: 'pick', k: 'gun' }); assert.ok(!W().picks[y], 'there was only one');
  run(5200); assert.equal(W().open, 3, 'whoever thinks for long does not keep the next one waiting'); say(z, { t: 'pick', k: 'engine' }); run(3000); assert.equal(h.phase, 'shop'); run(14000); assert.ok(W() === null || W().picks[y], 'in the end everybody gets something'); until(h, () => h.phase === 'grid' || h.phase === 'race', 9000); assert.equal(h.M.r, 1); assert.notEqual(h.S.track, 'yard'); assert.deepEqual(h.S.players.map((p) => p.id), [x, y, z], 'fewest canes in front'); assert.ok(h.of('go').length === 2 || h.of('snap').length || h.of('start').length === 2);
}));
test('whoever comes in halfway drives from the next race on, and somebody who left is missed by nobody', () => fake(() => {
  const h = make(); people(h, ['a', 'Ann'], ['b', 'Bob']); h.start(); until(h, () => h.phase === 'race'); h.M.men.a.canes = 30; h.M.men.b.canes = 7; const link = { sent: [], send(m) { this.sent.push(m); } }; h.hello({ t: 'hello', v: PROTOCOL, id: 'c', name: 'Cis', color: 4, hat: 0 }, link); assert.ok(link.sent.some((m) => m.t === 'snap'), 'they can watch meanwhile'); homeAll(h); assert.ok(!h.S.players.some((p) => p.id === 'c')); const least = Math.min(h.M.men.a.canes, h.M.men.b.canes); for (const id of ['a', 'b']) h.fromPlayer(id, { t: 'ready', n: h.S.id }); run(400);
  assert.equal(h.phase, 'shop'); assert.ok(h.M.shop.order.includes('c'), h.M.shop.order.join()); assert.equal(h.M.men.c.canes, least, 'with as many canes as the last one'); until(h, () => h.M.r === 1 && h.phase === 'race', 60000); assert.equal(h.S.players.length, 3); assert.ok(JSON.stringify(h.word()).length < 12000);
}));
test('the referee’s phone reloads: between two races, too', () => fake(() => {
  for (const where of ['race', 'card', 'shop']) {
    const h = make(); people(h, ['a', 'Ann'], ['b', 'Bob']); h.addBot('normal'); h.start(); if (where !== 'race') homeAll(h); else until(h, () => h.phase === 'race'); if (where === 'shop') { for (const id of ['a', 'b']) h.fromPlayer(id, { t: 'ready', n: h.S.id }); run(1500); } assert.equal(h.phase, where); const kept = JSON.parse(JSON.stringify({ roster: h.roster, ...h.keeps() })), canes = sum(h); h.close();
    const g = make(); g.roster = kept.roster; g.restore(kept); assert.equal(g.phase, where); assert.equal(sum(g), canes); const link = { sent: [], send(m) { this.sent.push(m); } }; g.catchUp(link); assert.deepEqual(link.sent.map((m) => m.t), where === 'race' ? ['snap'] : ['snap', where]); if (where === 'race') continue; until(g, () => g.M.r === 1 && g.phase === 'race', 120000); g.close();
  }
}));
test('elves of every level share the canes fairly', () => fake(() => {
  const place = { easy: [], normal: [], hard: [] }; for (let k = 0; k < 4; k++) { const h = make({ settings: { races: 3, yardLaps: 1 } }); for (const l of ['easy', 'easy', 'normal', 'normal', 'hard', 'hard']) h.addBot(l); h.start(); until(h, () => h.phase === 'over', 900000); h.order().forEach((i, p) => place[h.S.players[i].bot].push(p)); h.close(); }
  const mean = (l) => l.reduce((a, n) => a + n) / l.length; assert.ok(mean(place.hard) < mean(place.easy) - 0.8, JSON.stringify(Object.fromEntries(Object.entries(place).map(([k, l]) => [k, mean(l)]))));
}));
