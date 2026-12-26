// The rules of the race: tracks, cars, elves and the referee. Run with npm test.
import test from 'node:test';
import assert from 'node:assert';
import { TRACKS, getTrack, locate, spot, along, crossing, onRamp, lapped, VERGE, wrap } from '../js/race/track.js';
import * as C from '../js/race/car.js';
import { Race } from '../js/race/host.js';
import { PROTOCOL } from '../js/config.js';

const drive = (t, inp, o = {}, slot = 0) => { const c = C.newCar(t, slot), n = { wall: 0, turbo: 0, off: 0, ticks: 0 }; while (c.dist < (o.laps || 2) * t.len && n.ticks < 60 * 200) { for (const e of C.stepCar(c, inp(c, n.ticks), t, o)) n[e] = (n[e] || 0) + 1; if (c.off) n.off++; n.ticks++; assert.ok(Number.isFinite(c.x + c.z + c.h) && Math.abs(c.d) <= t.wide + VERGE, 'on the road, or beside it'); } return { c, ...n }; };

for (const key of Object.keys(TRACKS)) test(`${TRACKS[key].name} is a proper track`, () => {
  const t = getTrack(key), need = 2 * (t.wide + VERGE) + 5;
  for (let i = 0; i < t.n; i++) for (let j = i + 1; j < t.n; j++) if (Math.min(j - i, t.n - j + i) * t.step > 60) assert.ok(Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]) > need, `the road runs into itself at ${(i / t.n).toFixed(2)} and ${(j / t.n).toFixed(2)}`);
  assert.ok(1 / Math.max(...t.k.map(Math.abs)) > t.wide + 1, 'no bend is tighter than the road is wide');
  for (let i = 0; i < 300; i++) { const s = (i / 300) * t.len, d = ((i * 7) % 11) - 5, p = spot(t, s, d), q = locate(t, p.x, p.z); assert.ok(Math.abs(q.d - d) < 0.5 && Math.abs(q.s - s) < 1.5, 'there and back again'); }
  assert.ok(t.pads.every((p) => Math.abs(p.d) + 2.3 < t.wide));
  // Every elf gets round, the sharp ones faster, and all without touching the walls.
  const [easy, normal, hard] = ['easy', 'normal', 'hard'].map((l) => { const sk = C.skill(l), r = drive(t, (c, k) => C.autopilot(c, t, sk, 1.3, k / 60), { top: sk.top }); assert.ok(r.wall < 2 && r.off < 60, `${l} drives badly: ${r.wall} ${r.off}`); return r.ticks; });
  assert.ok(hard < normal && normal < easy && easy < hard * 1.35, `${hard} ${normal} ${easy}`);
});
test('steering, brakes and letting go', () => {
  const t = getTrack('ring'), c = C.newCar(t, 0); for (let k = 0; k < 120; k++) C.stepCar(c, { steer: 0 }, t); const v = C.speed(c); assert.ok(v > 15 && v <= C.TOP + 0.1);
  const h = c.h; for (let k = 0; k < 20; k++) C.stepCar(c, { steer: 1 }, t); assert.ok(wrap(c.h - h) > 0.1, 'right is clockwise');
  for (let k = 0; k < 70; k++) C.stepCar(c, { steer: 0, brake: true }, t); assert.ok(C.speed(c) < 1);
  // Hands off the wheel, and the nose stays exactly where it was: the car has no wishes of its own.
  for (const key of Object.keys(TRACKS)) { const t = getTrack(key); for (let s = 0; s < t.len; s += 9) for (const d of [-6, -3, 0, 3, 6]) for (const a of [-0.9, -0.3, 0, 0.3, 0.9]) { const p = spot(t, s, d), h = wrap(p.h + a), c = Object.assign(C.newCar(t, 0), { x: p.x, z: p.z, h, i: locate(t, p.x, p.z).i, s, d, road: p.h, vx: Math.sin(h) * 20, vz: -Math.cos(h) * 20 }); for (let k = 0; k < 40 && !C.stepCar(c, { steer: 0 }, t).includes('wall') && Math.abs(c.d) < t.wide + VERGE - 2; k++) assert.ok(Math.abs(wrap(c.h - h)) < 1e-9, `${key} steers by itself at ${s}`); } }
  // Someone who never steers still gets round, by way of the snow walls; with help, almost as fast as anyone.
  const nobody = drive(t, () => ({ steer: 0 })), help = drive(t, (c) => C.helped(0, c, t)); assert.ok(nobody.c.dist > 2 * t.len); assert.ok(help.ticks < nobody.ticks * 0.9 && help.wall === 0);
  // And someone who holds the wrong side all the time goes slowly, but goes nowhere strange.
  drive(t, (c, k) => ({ steer: k % 400 < 300 ? -1 : 1 }));
});
test('💪 helps to steer, more with every step', () => {
  assert.equal(C.guided(0), 0); assert.equal(C.guided(100), 1);
  for (const key of Object.keys(TRACKS)) { // someone who never touches the screen, and someone who only ever mashes it
    const t = getTrack(key), lap = (hand) => [30, 60, 100].map((b) => { const r = drive(t, (c, k) => C.helped(hand(k), c, t, C.guided(b))); assert.ok(r.c.dist >= 2 * t.len, 'home'); return r; });
    const idle = lap(() => 0), mash = lap((k) => [-1, 0, 1, 1, 0, -1, 0][Math.floor(k / 25) % 7]);
    for (const [a, b, c] of [idle, mash]) assert.ok(a.off > b.off && b.off >= c.off && a.ticks > c.ticks, `${key}: ${[a, b, c].map((r) => r.off + '/' + r.ticks)}`); assert.ok(idle[2].off < 30 && idle[2].wall === 0, key + ': +100 keeps to the road');
  }
});
test('sparks, turbo, boost and slipstream', () => {
  const t = getTrack('ring'), c = C.newCar(t, 0), field = { ...t, wide: 60, pads: [] }; for (let k = 0; k < 150; k++) C.stepCar(c, C.autopilot(c, t), field); c.hold = 0; const seen = []; let k = 0;
  while (k++ < 55) seen.push(...C.stepCar(c, { steer: 1 }, field)); assert.ok(seen.includes('spark')); seen.length = 0; for (k = 0; k < 20; k++) seen.push(...C.stepCar(c, { steer: 0 }, field)); assert.ok(seen.includes('turbo') && c.turbo > 0);
  const run = (o) => drive(t, (c) => C.autopilot(c, t), o).ticks; assert.ok(run({ top: C.faster(100) }) < run({ top: C.faster(0) }), '💪 is faster');
  const a = C.newCar(t, 0), b = { x: a.x + Math.sin(a.h) * 6, z: a.z - Math.cos(a.h) * 6 }; a.vx = Math.sin(a.h) * 20; a.vz = -Math.cos(a.h) * 20; let f = 1; for (k = 0; k < 90; k++) f = C.slipstream(a, [b]); assert.ok(f > 1.05); for (k = 0; k < 90; k++) f = C.slipstream(a, []); assert.equal(f, 1);
});
test('a car survives the trip to another phone', () => {
  const t = getTrack('pass'), c = C.newCar(t, 0); for (let k = 0; k < 400; k++) C.stepCar(c, C.autopilot(c, t), t); const p = JSON.parse(JSON.stringify(C.pack(c, 6666, 3))); assert.ok(C.sane(p)); const d = C.unpack(C.newCar(t, 5), p, t); assert.ok(Math.hypot(c.x - d.x, c.z - d.z) < 0.02 && Math.abs(d.dist - c.dist) < 0.1);
  for (let k = 0; k < 12; k++) C.stepCar(c, C.autopilot(c, t), t); const g = C.ahead(p, 6666 + 200); assert.ok(Math.hypot(g.x - c.x, g.z - c.z) < 0.7, 'and is where one would expect it a moment later');
  for (const bad of [null, [], [1, 2], Array(9).fill('x'), [1, NaN, 1, 1, 1, 1, 1, 1, 1], [1, 1e9, 1, 1, 1, 1, 1, 1, 1]]) assert.ok(!C.sane(bad));
});

test('jumps, slopes and whoever crosses the road', () => {
  const ring = getTrack('ring'); assert.ok(!ring.lively && !ring.hilly && !ring.movers.length, 'the track to start on stays simple');
  for (const key of Object.keys(TRACKS)) { const t = getTrack(key);
    for (const r of t.ramps) {
      assert.ok(Math.abs(r.d) + r.w < t.wide, 'a ramp fits on the road'); assert.ok(t.len - r.s > 32, 'and nobody starts on top of it'); // eight cars stand in the last 28 metres
      for (const p of [...t.pads, ...t.gifts, ...t.movers]) { const far = along(t, r.s, p.s); assert.ok(far < -r.long - 5 || far > 8, `${key}: nothing else on or right behind a ramp`); }
      // Straight over it: into the air, down again further on, still on the road and still going the same way.
      const s0 = r.s - r.long - 6, q = spot(t, s0, r.d), c = Object.assign(C.newCar(t, 0), { x: q.x, z: q.z, h: q.h, y: q.y, i: locate(t, q.x, q.z).i, s: lapped(t, s0), d: r.d, road: q.h, vx: Math.sin(q.h) * 26, vz: -Math.cos(q.h) * 26 }), seen = []; let top = 0, h = 0;
      for (let k = 0; k < 150 && !seen.includes('land'); k++) { seen.push(...C.stepCar(c, { steer: 0 }, t)); if (c.air) h = h || c.h; top = Math.max(top, c.up); } assert.ok(seen.indexOf('jump') >= 0 && seen.indexOf('jump') < seen.indexOf('land'), `${key}: ${seen}`); assert.ok(top > 1.5 && top < 5 && c.flew > 0.6 && c.flew < 1.6, `${key}: ${top} m, ${c.flew} s`); assert.ok(Math.abs(c.d) < t.wide && !seen.includes('wall')); assert.equal(c.h, h, 'nobody else turns the wheel');
      // From the side it is a wall.
      const e = spot(t, r.s - 0.8, r.d + r.w + 0.3), o = Object.assign(C.newCar(t, 0), { x: e.x, z: e.z, h: e.h - 0.6, y: e.y, i: locate(t, e.x, e.z).i, s: lapped(t, r.s - 0.8), d: r.d + r.w + 0.3, road: e.h, vx: Math.sin(e.h - 0.6) * 15, vz: -Math.cos(e.h - 0.6) * 15 }); C.stepCar(o, { steer: 0 }, t); C.stepCar(o, { steer: 0 }, t); C.stepCar(o, { steer: 0 }, t); assert.ok(o.up < 0.5 && o.d > r.d + r.w - 0.1, `${key}: not through the side ${o.up} ${o.d}`);
    }
    for (const m of t.movers) {
      assert.ok(m.reach < t.wide && !t.pads.some((p) => Math.abs(along(t, m.s, p.s)) < 8)); assert.ok(Math.abs(crossing(m, 1234) - crossing(m, 1234 + m.secs * 1000)) < 1e-6);
      const hit = (extra) => { const at = 5000, d = crossing(m, at), q = spot(t, m.s - 1, d), c = Object.assign(C.newCar(t, 0), { x: q.x, z: q.z, h: q.h, y: q.y, i: locate(t, q.x, q.z).i, s: lapped(t, m.s - 1), d, road: q.h, vx: Math.sin(q.h) * 20, vz: -Math.cos(q.h) * 20 }, extra); const n = C.stepCar(c, { steer: 0 }, t, { at }); return [n.includes('bonk'), C.speed(c)]; };
      const [ouch, v] = hit({}); assert.ok(ouch && v < 14 && v > 5, 'that slows you down: ' + v); assert.ok(!hit({ star: 3 })[0], 'not a star'); if (t.lively) assert.ok(!hit({ air: 0.3, vy: 1, y: spot(t, m.s - 1, 0).y + 2.5 })[0], 'nor somebody who jumps over');
    }
  }
  // Uphill is slower than downhill, by a lot.
  const t = getTrack('peak'), at = (part) => { const q = spot(t, part * t.len, 0), c = Object.assign(C.newCar(t, 0), { x: q.x, z: q.z, h: q.h, i: locate(t, q.x, q.z).i, s: part * t.len, road: q.h, vx: Math.sin(q.h) * 24, vz: -Math.cos(q.h) * 24 }); for (let k = 0; k < 90; k++) C.stepCar(c, C.autopilot(c, t), t); return C.speed(c); }; assert.ok(at(0.73) > at(0.4) * 1.2, `${at(0.73)} ${at(0.4)}`);
});
test('everyone sees the same jump, though nobody sends how high they are', () => {
  for (const key of ['lake', 'pass', 'market', 'peak']) { const t = getTrack(key), c = C.newCar(t, 0), o = C.newCar(t, 0), ref = C.newCar(t, 3); let p = C.pack(c, 0), worst = 0, high = 0, seen = 0;
    for (let k = 1; k < 60 * 45; k++) { C.stepCar(c, C.autopilot(c, t), t); if (k % 3 === 0) { p = JSON.parse(JSON.stringify(C.pack(c, (k * 1000) / 60))); C.unpack(ref, p, t); worst = Math.max(worst, Math.abs(ref.y - c.y)); }
      const a = C.ahead(p, (k * 1000) / 60), q = locate(t, a.x, a.z, o.i); Object.assign(o, a, { i: q.i, s: q.s, d: q.d, road: q.h }); C.hover(o, t, q, 1 / 60); high = Math.max(high, Math.abs(o.y - c.y)); if (c.up > 1.5 && o.up > 1) seen++; }
    assert.ok(high < 1.2 && worst < 1.8 && seen > 20, `${key}: another phone is off by ${high.toFixed(2)} m, the referee by ${worst.toFixed(2)} m, ${seen}`); }
});

// ---------- the referee, on a clock of our own ----------
let now = 1.7e12; const timers = new Set(), real = { now: Date.now, set: globalThis.setInterval, clear: globalThis.clearInterval };
function fake(fn) { Date.now = () => now; globalThis.setInterval = (f, ms) => { const h = { f, ms, at: now + ms }; timers.add(h); return h; }; globalThis.clearInterval = (h) => timers.delete(h); try { fn(); } finally { Date.now = real.now; globalThis.setInterval = real.set; globalThis.clearInterval = real.clear; timers.clear(); } }
const run = (ms, each) => { const end = now + ms; while (now < end) { now += 10; for (const h of [...timers]) if (now >= h.at) { h.at += h.ms; h.f(); } if (each) each(); } };
const net = { send() {}, broadcast() {}, close() {} };
const make = (o = {}) => { const out = [], h = new Race({ net, room: 'TEST', token: 't', deliver: (m) => { out.push(m); if (m.t === 'go') for (const p of h.S.players) if (!p.bot && !(h.slow || []).includes(p.id)) h.fromPlayer(p.id, { t: 'here', n: m.n }); }, settings: { track: 'ring', laps: 2 }, ...o }); h.out = out; h.of = (t) => out.filter((m) => m.t === t); return h; };
/** Somebody with a phone, as the referee knows them. */
const person = (h, id, o = {}) => ({ id, go(at = h.clock()) { const S = h.S, i = S.players.findIndex((p) => p.id === id), t = getTrack(S.track); if (this.S !== S.id) { this.S = S.id; this.c = C.newCar(t, i); this.ran = 0; this.fin = false; } while (this.ran < Math.floor(at * 0.06)) { this.ran++; C.stepCar(this.c, C.autopilot(this.c, t), t, o); } if (at > 0) h.fromPlayer(id, { t: 'pos', n: S.id, c: C.pack(this.c, at) }); if (!this.fin && this.c.dist > S.laps * t.len) { this.fin = true; h.fromPlayer(id, { t: 'fin', n: S.id, time: at, best: 20000 }); } } });

test('nobody is told to wait for nobody', () => fake(() => {
  const h = make(); h.slow = ['a', 'b']; for (const id of ['a', 'b']) h.add({ id, name: id, color: 0, hat: 0, local: true }); h.start(); run(5000); assert.deepEqual(h.of('go').at(-1).w, [0, 1], 'both are still busy');
  for (const id of ['a', 'b']) { now += 7; /* between two ticks of the referee */ h.fromPlayer(id, { t: 'here', n: h.S.id }); run(400); } assert.ok(h.of('go').every((m) => m.w === null || m.w.length), 'a name, or no message'); assert.equal(h.of('go').at(-1).w, null); run(6000); assert.equal(h.phase, 'race');
}));
test('a phone that stands still while it draws the landscape still gets its countdown', () => fake(() => {
  for (const before of [500, 1900, 3000]) { const h = make(); h.slow = ['a']; h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.addBot('easy'); h.start(); run(before); now += 5000; /* nothing runs at all, not even the referee, who lives on the same phone */ h.fromPlayer('a', { t: 'here', n: h.S.id }); assert.ok(h.clock() <= -3900, `after ${before} ms: ${h.clock()}`); assert.equal(h.of('go').at(-1).s, h.goAt); run(3000); assert.equal(h.phase, 'grid'); run(1100); assert.equal(h.phase, 'race'); h.close(); }
}));
test('a whole race with people and elves', () => fake(() => {
  const h = make(), a = person(h, 'a'), b = person(h, 'b', { top: 0.9 }); h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'Bob', color: 1, hat: 1 }); h.addBot('easy'); h.addBot('hard'); h.change({ cup: 3 }); h.start();
  let k = 0; run(80000, () => { if (h.phase === 'race' && k++ % 5 === 0) { a.go(); b.go(); } }); assert.equal(h.phase, 'over'); const v = h.of('over')[0], S = h.S; assert.equal(v.rows.length, 4); assert.ok(v.rows.every((r) => r.time > 40000 && r.time < 80000), JSON.stringify(v.rows)); assert.ok(v.rows.every((r, i) => !i || r.time >= v.rows[i - 1].time));
  const at = (id) => v.rows.findIndex((r) => S.players[r.i].id === id); assert.ok(at('a') < at('b')); assert.equal(h.cup.played, 1); assert.deepEqual(h.cup.table.map((e) => e.id).sort(), ['a', 'b'].sort(), 'elves are not in the cup'); assert.equal(h.of('home').length, 4); assert.equal(h.of('last').length, 1);
}));
test('someone drops out: the computer drives on and brings them home', () => fake(() => {
  const h = make(), a = person(h, 'a'), b = person(h, 'b'); h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'Bob', color: 1, hat: 1 }); h.start(); let k = 0; run(20000, () => { if (h.phase === 'race' && k++ % 5 === 0) { a.go(); if (h.clock() < 6000) b.go(); } });
  const i = h.S.players.findIndex((p) => p.id === 'b'), car = h.cars[i]; assert.ok(car.here); const d = car.c.dist; assert.ok(d > b.c.dist + 50);
  // Back again with an old position: the referee tells the phone where the car is by now.
  const n = h.out.length; h.fromPlayer('b', { t: 'pos', n: h.S.id, c: C.pack(b.c, h.clock()) }); assert.ok(car.here && h.out.slice(n).some((m) => m.t === 'snap')); b.c = JSON.parse(JSON.stringify(car.c)); b.ran = Math.floor(h.clock() * 0.06); b.go(); assert.ok(!car.here); assert.ok(car.c.dist > d - 5);
  run(60000, () => { if (h.phase === 'race' && k++ % 5 === 0) a.go(); }); assert.equal(h.phase, 'over'); assert.ok(h.verdict().rows.every((r) => r.time));
}));
test('slow people are not waited for forever, and nobody can claim a silly time', () => fake(() => {
  const h = make(), a = person(h, 'a'), b = person(h, 'b', { top: 0.3 }); h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'Bob', color: 1, hat: 1 }); h.start(); let k = 0; run(8000); h.fromPlayer('b', { t: 'fin', n: h.S.id, time: 1 }); h.cars.forEach((q) => { if (q.done) assert.ok(q.done.time > 1000); q.done = null; }); h.closeAt = 0;
  run(110000, () => { if (h.phase === 'race' && k++ % 5 === 0) { a.go(); b.go(); } }); assert.equal(h.phase, 'over'); const r = h.of('over')[0].rows; assert.ok(r[0].time && !r[1].time && r[1].short > 100);
}));
test('one phone: everyone drives in turn, and recordings keep them company', () => fake(() => {
  const h = make({ net: null, local: () => [] }); for (const id of ['a', 'b', 'c']) h.add({ id, name: id, color: 0, hat: 0, local: true }); h.addBot('easy'); h.start(); assert.equal(h.phase, 'pass');
  for (const [n, id] of ['a', 'b', 'c'].entries()) { assert.equal(h.S.heats[h.heat], id); run(3000); assert.equal(h.phase, 'pass', 'it waits for the phone to change hands'); h.fromPlayer(id, { t: 'ready', n: h.S.id }); const p = person(h, id, { top: 1 - n * 0.05 }); let k = 0; for (let s = 0; s < 90 && h.phase !== 'over' && h.S.heats[h.heat] === id; s++) run(1000, () => { if (h.phase === 'race' && h.S.heats[h.heat] === id && k++ % 5 === 0) p.go(); }); assert.equal(h.cars.filter((q) => q.tape).length, h.phase === 'over' ? 3 : n + 2); }
  assert.equal(h.phase, 'over'); const r = h.of('over')[0].rows; assert.ok(r.every((q) => q.time), JSON.stringify(r)); assert.deepEqual(r.map((q) => h.S.players[q.i].id).filter((id) => id.length === 1), ['a', 'b', 'c']);
}));
test('the host reloads in the middle of a race', () => fake(() => {
  const store = {}; globalThis.localStorage = { setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] ?? null, removeItem: (k) => { delete store[k]; } };
  const h = make(), a = person(h, 'a'), b = person(h, 'b'); h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'Bob', color: 1, hat: 1 }); h.addBot('normal'); h.start(); let k = 0; run(22000, () => { if (h.phase === 'race' && k++ % 5 === 0) { a.go(); b.go(); } }); h.save(); h.close(); const id = h.S.id, d = h.cars.map((q) => q.c.dist);
  now += 5000; const g = make({ saved: JSON.parse(store['mat-host']) }); assert.equal(g.S.id, id); assert.equal(g.phase, 'race'); const bob = Object.assign(person(g, 'b'), { S: id, c: b.c, ran: b.ran, fin: false }); run(1500, () => { if (k++ % 5 === 0) bob.go(); }); assert.ok(g.cars.every((q, i) => q.c.dist > d[i] + 60), 'everyone has driven on'); run(60000, () => { if (g.phase === 'race' && k++ % 5 === 0) bob.go(); }); assert.equal(g.phase, 'over'); assert.ok(g.verdict().rows.every((r) => r.time)); delete globalThis.localStorage;
}));
test('nobody is left behind at the start because their phone needs longer', () => fake(() => {
  const two = (slow) => { const h = make(); h.slow = slow; h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'Bob', color: 1, hat: 1 }); h.start(); return h; };
  let h = two([]); run(5900); assert.equal(h.phase, 'grid'); run(200); assert.equal(h.phase, 'race', 'six seconds when everyone is quick'); h.close();
  h = two(['b']); run(9000); assert.equal(h.phase, 'grid'); assert.ok(h.clock() <= -3900); const i = h.S.players.findIndex((p) => p.id === 'b'); assert.deepEqual(h.of('go').at(-1).w, [i], 'everyone can see whom we wait for');
  h.fromPlayer('b', { t: 'here', n: h.S.id }); run(300); const s = h.of('go').at(-1); assert.equal(s.w, null); assert.equal(s.s, h.goAt); run(3400); assert.equal(h.phase, 'grid'); run(400); assert.equal(h.phase, 'race'); h.close();
  h = two(['b']); run(17000); assert.equal(h.phase, 'race', 'but not for ever'); h.close();
  h = two(['b']); run(5000); h.roster.find((r) => r.id === 'b').on = false; run(4300); assert.equal(h.phase, 'race', 'nor for somebody who is gone'); h.close();
}));
test('elves alone on the television race to the end', () => fake(() => { const h = make(); h.addBot('easy'); h.addBot('hard'); h.start(); run(30000); assert.equal(h.phase, 'race'); run(40000); assert.equal(h.phase, 'over'); assert.ok(h.verdict().rows.every((r) => r.time)); assert.ok(h.of('go').length > 5 && h.of('go').every((m, i, l) => m.clock < 0 && (!i || m.clock > l[i - 1].clock)), 'the clock is told before the start'); }));
test('a full room: whoever lost their seat to an elf gets it back after the match, not during it', () => fake(() => {
  const h = make(), said = [], link = { send: (m) => said.push(m), close() {} }, knock = () => { said.length = 0; h.onMsg({ t: 'hello', v: PROTOCOL, id: 'late', name: 'Bob', color: 0, hat: 0 }, link); return said.find((m) => m.t === 'no'); };
  h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); for (let k = 0; k < 7; k++) h.addBot('hard'); h.start(); run(9000); assert.match(knock().why, /full.*elf's place/); assert.equal(h.roster.length, 8); h.home(h.S.players.findIndex((p) => p.id === 'a'), 30000, 14000); run(60000); assert.equal(h.phase, 'over');
  assert.equal(knock(), undefined); assert.equal(h.roster.length, 8); assert.ok(h.roster.some((r) => r.id === 'late')); assert.equal(h.S.players.length, 8); h.start(); assert.ok(h.S.players.some((p) => p.id === 'late'), 'and is in the next one');
}));
