// The rules of Sleigh Rally: driving, ramming, snowballs, falling to pieces, the elves
// and the referee. Run with npm test.
import test from 'node:test';
import assert from 'node:assert';
import { getTrack, locate, spot, wrap, VERGE } from '../js/race/track.js';
import * as C from '../js/race/car.js';
import * as R from '../js/rally/sim.js';
import { Rally } from '../js/rally/host.js';

const t = getTrack('yard'), fresh = (slot = 0) => R.fit(C.newCar(t, slot));
/** A sleigh at s metres, d metres from the middle, that goes along with the road at v. */
const on = (s, d = 0, v = 20) => { const p = spot(t, s, d); return Object.assign(fresh(), { x: p.x, z: p.z, h: p.h, s, d, dist: s, i: locate(t, p.x, p.z).i, vx: Math.sin(p.h) * v, vz: -Math.cos(p.h) * v, road: p.h }); };
const drive = (c, inp, ticks, o) => { const seen = []; for (let k = 0; k < ticks; k++) seen.push(...R.step(c, typeof inp === 'function' ? inp(c, k) : inp, t, o)); return seen; };
const calm = (level) => (c, k) => R.think(c, 0, t, C.skill(level), level, 0.4, (k * 1000) / 60, [], null, true);

test('Toy Yard is a proper track', () => {
  assert.equal(t.name, 'Toy Yard'); const need = 2 * (t.wide + VERGE) + 5;
  for (let i = 0; i < t.n; i++) for (let j = i + 1; j < t.n; j++) if (Math.min(j - i, t.n - j + i) * t.step > 60) assert.ok(Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]) > need, `the road runs into itself at ${(i / t.n).toFixed(2)} and ${(j / t.n).toFixed(2)}`);
  assert.ok(1 / Math.max(...t.k.map(Math.abs)) > t.wide + 1, 'no bend is tighter than the road is wide'); assert.ok(t.pads.every((p) => Math.abs(p.d) + 2.3 < t.wide) && t.gifts.length === 16);
  const time = Object.fromEntries(['easy', 'normal', 'hard'].map((l) => { const c = fresh(), go = calm(l); let k = 0, off = 0; for (; c.dist < 2 * t.len && k < 60 * 120; k++) { R.step(c, go(c, k), t, { top: C.skill(l).top }); off += c.off; } assert.ok(c.dist >= 2 * t.len && off < 60, `${l} gets round, on the road: ${off}`); return [l, k]; }));
  assert.ok(time.hard < time.normal && time.normal < time.easy && time.easy < time.hard * 1.35, JSON.stringify(time));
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
test('ramming: whoever comes in hardest does the damage', () => {
  const s = 30, slow = on(s, 0, 6), fast = on(s - 2.5, 0, 26), was = { ...slow }, r = R.ram(slow, fast, 1), q = R.ram(fast, was, 0); assert.ok(r.took > 8 && q.took < r.took / 3, `${r.took} against ${q.took}`); assert.ok(C.speed(slow) > 12, 'and pushes the other one along'); assert.equal(slow.by, 1);
  const hp = slow.hp; R.ram(slow, on(s - 2, 0, 40), 1); assert.equal(slow.hp, hp, 'not again at once'); assert.equal(R.ram(on(s), on(s + 4), 1), null, 'nobody that far away');
  const hit = (tough) => { const c = on(s, 0, 6); R.ram(c, on(s - 2.5, 0, 26), 1, tough); return R.FULL - c.hp; }; assert.ok(Math.abs(hit(R.tough(100)) - hit(1) / 2) < 0.01, '💪 takes half');
  // Pushed into the wall: that hurts, and whoever pushed gets the credit.
  const c = on(s, 6), p = spot(t, s, 6); c.vx += Math.cos(p.h) * 14; c.vz += Math.sin(p.h) * 14; c.pushed = 1.3; c.by = 3; c.hp = 9; const seen = drive(c, { aim: null }, 40); assert.ok(seen.includes('crash') && seen.includes('wreck')); assert.equal(c.by, 3);
});
test('in pieces, and two seconds later as good as new', () => {
  const c = on(30, 5); c.hp = 5; c.balls = 0; assert.ok(R.splat(c, 2, 1)); assert.ok(c.out > 0 && !R.hurt(c, 50), 'nobody can wreck a wreck'); const at = { x: c.x, z: c.z }; let k = 0; for (; !R.step(c, { aim: 1, boost: true }, t).includes('back'); k++) assert.ok(k < 200 && Math.hypot(c.x - at.x, c.z - at.z) < 0.01);
  assert.ok(k > 100 && k < 140, 'about two seconds: ' + k); assert.ok(c.hp === R.FULL && c.balls === R.BALLS && c.safe > 2 && Math.abs(c.d) < t.wide / 2 && !c.out); assert.ok(!R.splat(c, 2, 1) && c.hp === R.FULL, 'nobody can touch you for a moment'); drive(c, { aim: null }, 170); R.splat(c, 2, 1); assert.ok(c.hp < R.FULL);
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
  Object.assign(c, { balls: 0, hp: 20, fuel: 0 }); for (const k of Object.keys(R.TREATS)) R.enjoy(c, k); assert.deepEqual([c.balls, c.hp, c.fuel], [R.BALLS, 65, 1]);
  const p = JSON.parse(JSON.stringify(R.parcel(Object.assign(c, { out: 1 }), 5000))); assert.ok(C.sane(p) && p[9] === 65 && p[8] & R.MORE.out, 'and everybody hears how a sleigh is doing');
});

// ---------- the referee, on a clock of our own ----------
let now = 1.7e12; const timers = new Set(), real = { now: Date.now, set: globalThis.setInterval, clear: globalThis.clearInterval }, net = { send() {}, broadcast() {}, close() {} };
function fake(fn) { Date.now = () => now; globalThis.setInterval = (f, ms) => { const h = { f, ms, at: now + ms }; timers.add(h); return h; }; globalThis.clearInterval = (h) => timers.delete(h); try { fn(); } finally { Date.now = real.now; globalThis.setInterval = real.set; globalThis.clearInterval = real.clear; timers.clear(); } }
const run = (ms, each) => { const end = now + ms; while (now < end) { now += 10; for (const h of [...timers]) if (now >= h.at) { h.at += h.ms; h.f(); } if (each) each(); } };
const make = (o = {}) => { const out = [], h = new Rally({ net, room: 'TEST', token: 't', deliver: (m) => { out.push(m); if (m.t === 'go') for (const p of h.S.players) if (!p.bot) h.fromPlayer(p.id, { t: 'here', n: m.n }); }, settings: { laps: 2 }, ...o }); h.of = (k) => out.filter((m) => m.t === k); return h; };
const until = (h, what, max = 400000) => { const end = now + max; while (!what()) { assert.ok(now < end, 'takes too long'); run(100); } };

test('elves race, throw, wreck each other and all get home', () => fake(() => {
  const h = make(); for (const l of ['normal', 'normal', 'hard', 'hard', 'easy', 'hard']) h.addBot(l); h.start(); assert.equal(h.S.track, 'yard'); let max = 0; until(h, () => { max = Math.max(max, h.K ? h.K.balls.length : 0); return h.of('end').length || h.of('over').length || h.phase === 'over'; }); const v = h.verdict();
  assert.ok(h.of('toss').length > 20 && max < 40, `${h.of('toss').length} thrown, ${max} in the air`); assert.ok(v.hits.reduce((a, n) => a + n) > 5); assert.equal(v.lost.reduce((a, n) => a + n), h.of('wreck').length); assert.ok(h.of('got').length > 5, 'they pick things up'); assert.ok(h.cars.every((k) => k.done), 'home'); assert.ok(h.of('toss').every((m) => Object.keys(m.e).length === 7), 'nothing private goes over the wire');
}));
test('a phone says what happens to its own sleigh, and only that', () => fake(() => {
  const h = make(); for (const [id, name] of [['a', 'Ann'], ['b', 'Bob']]) h.add({ id, name, color: 0, hat: 0 }); h.start(); until(h, () => h.phase === 'race'); run(4000); const S = h.S, i = S.players.findIndex((p) => p.id === 'a'), j = 1 - i, say = (id, m) => h.fromPlayer(id, { n: S.id, ...m }), e = { id: 1000001, by: j, t0: 100, x: 1, z: 2, h: 0, far: 30, extra: 'x' };
  say('a', { t: 'toss', e }); assert.equal(h.K.balls[0].by, i, 'you cannot throw in somebody else’s name'); assert.ok(!('extra' in h.of('toss')[0].e)); say('a', { t: 'hit', e: e.id }); assert.equal(h.K.hits[i], 0, 'nor hit yourself'); say('b', { t: 'hit', e: e.id }); say('b', { t: 'hit', e: e.id }); assert.deepEqual([h.K.hits[i], h.of('hit').length], [1, 1], 'once');
  say('b', { t: 'wreck', by: i }); say('b', { t: 'wreck', by: j }); say('b', { t: 'wreck', by: 99 }); assert.deepEqual([h.K.wrecks[i], h.K.wrecks[j], h.K.lost[j]], [1, 0, 3]); assert.deepEqual(h.of('wreck').map((m) => m.by), [i, -1, -1]); assert.deepEqual(h.star(), { id: 'a', icon: '💥' });
  say('a', { t: 'box', k: 3 }); say('b', { t: 'box', k: 3 }); say('b', { t: 'box', k: 99 }); assert.equal(h.of('got').length, 1, 'whoever was first'); for (const m of [{ t: 'toss' }, { t: 'toss', e: { x: 'a' } }, { t: 'toss', e: { ...e, far: 1e9 } }, { t: 'hit' }, { t: 'wreck' }, { t: 'box' }]) say('a', m); assert.equal(h.of('toss').length, 1);
  // Somebody who comes back gets it all: who is how sore, and what lies where.
  const w = JSON.parse(JSON.stringify(h.word())); assert.ok(w.rally.boxes.length === t.gifts.length && w.cars.every((l) => l.length === 10)); const k = h.keeps(); assert.ok(k.snap.rally.wrecks[i] === 1 && JSON.stringify(k).length < 6000);
}));
