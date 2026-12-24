// The rules of the kart race: what is in the boxes, what it does, bumping, and
// the referee. Run with npm test.
import test from 'node:test';
import assert from 'node:assert';
import { TRACKS, getTrack, spot } from '../js/race/track.js';
import * as C from '../js/race/car.js';
import * as I from '../js/kart/items.js';
import { Karts } from '../js/kart/host.js';

const on = (t, s, d = 0, v = 20) => { const c = C.newCar(t, 0), p = spot(t, s, d); return Object.assign(c, { x: p.x, z: p.z, h: p.h, y: p.y, s, d, dist: s, i: Math.round(s / t.step) % t.n, vx: Math.sin(p.h) * v, vz: -Math.cos(p.h) * v, road: p.h }); };
const many = (behind, o) => { const n = {}; for (let k = 0; k < 4000; k++) { const i = I.unwrap(behind, Math.random, o); assert.ok(I.ITEMS[i]); n[i] = (n[i] || 0) + 1; } return n; };

test('the further behind, the better the gift', () => {
  const first = many(0), mid = many(0.5), last = many(1); assert.ok(!first.reindeer && !first.star && !first.storm && first.pudding > 1200); assert.ok(last.star > 500 && last.storm > 300 && (last.pudding || 0) < 200); assert.ok(mid.snowball > 600 && !mid.storm);
  for (const b of [0, 0.4, 1]) { assert.ok(Object.keys(many(b, { friendly: true })).every((i) => !I.ITEMS[i].rough)); assert.ok(Object.keys(many(b, { alone: true })).every((i) => /candy|star|pudding/.test(i))); } assert.ok(I.ITEMS[I.unwrap(0, () => 0.999999)]);
});
test('boxes stand on the road, clear of the turbo strips', () => { for (const key of Object.keys(TRACKS)) { const t = getTrack(key); for (const g of t.gifts) { assert.ok(Math.abs(g.d) < t.wide - 0.8); for (const p of t.pads) assert.ok(Math.abs(p.s - g.s) > 8, `${key}: a box on a strip`); assert.ok(I.boxAt(on(t, g.s, g.d), t, t.gifts.map(() => 0), 1) >= 0); assert.equal(I.boxAt(on(t, g.s, g.d), t, t.gifts.map(() => 99), 1), -1); } } });
test('bumping pushes both apart, and a star wins', () => {
  const t = getTrack('ring'), a = on(t, 60, 0, 26), b = on(t, 61.5, 0.3, 15); let hard = 0; for (let k = 0; k < 40; k++) { const p = { ...a }, q = { ...b }; hard = Math.max(hard, I.bump(a, q)); I.bump(b, p); for (const c of [a, b]) C.stepCar(c, { steer: 0 }, t); }
  assert.ok(hard > 5); assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2.1, 'no longer inside each other'); assert.ok(C.speed(b) > 15 && Number.isFinite(a.x)); assert.equal(I.bump(on(t, 60), on(t, 61), true), -1); const s = on(t, 60); s.star = 3; assert.ok(I.bump(s, on(t, 61), true) >= 0); assert.equal(I.bump(on(t, 60), on(t, 70)), 0);
});
test('hits, baubles and stars', () => {
  const t = getTrack('ring'), c = on(t, 60); assert.equal(I.strike(c), 'spin'); assert.ok(c.spin > 0); assert.equal(I.strike(c), null, 'not twice in a row'); for (let k = 0; k < 60 * 4; k++) { I.wearOff(c); C.stepCar(c, C.autopilot(c, t), t); } assert.ok(c.spin <= 0 && c.safe === 0 && C.speed(c) > 15, 'and on we go');
  I.enjoy(c, 'shield'); assert.equal(I.strike(c), 'saved'); assert.equal(c.shield, 0); c.safe = 0; I.enjoy(c, 'star'); assert.equal(I.strike(c), null); assert.ok(I.pace(c) > 1 && !I.snowIn(c)); c.star = 0; assert.ok(I.snowIn(c) && I.pace(c) < 1); assert.ok(C.bitsOf(c) & C.BITS.storm);
});
test('a snowball reaches the car in front, a reindeer any car, a pudding waits', () => {
  for (const key of Object.keys(TRACKS)) { const t = getTrack(key);
    const drive = (kind, gapTo, shift = 0) => { const a = on(t, 40, 1), b = on(t, 40 + gapTo, 1 + shift), e = I.release(kind, a, 0, 1000, t, 1); for (let k = 0; k < 60 * 9; k++) { const at = 1000 + k / 0.06; C.stepCar(b, C.autopilot(b, t, C.skill('hard'), 0, 0, kind === 'snowball' ? 1 + shift : null), t); if (I.touches(e, 1, b, at, t)) return at - 1000; if (!I.where(e, at, t, b)) return null; } return null; };
    assert.ok(drive('snowball', 18) > 0, key + ': a snowball hits whoever is straight ahead'); assert.equal(drive('snowball', 18, -4), null, key + ': and misses who is not'); for (const g of [15, 60, 90]) assert.ok(drive('reindeer', g) > 0, `${key}: the reindeer gets there from ${g} m`);
    const a = on(t, 80, -1), e = I.release('pudding', a, 0, 0, t); assert.ok(!I.touches(e, 0, a, 100, t)); assert.ok(I.touches(e, 1, on(t, 80 - 3.4, -1), 5e6, t)); assert.ok(I.touches(e, 0, on(t, 80 - 3.4, -1), 5e6, t), 'your own pudding counts too'); }
});

// ---------- the referee, on a clock of our own ----------
let now = 1.7e12; const timers = new Set(), real = { now: Date.now, set: globalThis.setInterval, clear: globalThis.clearInterval };
function fake(fn) { Date.now = () => now; globalThis.setInterval = (f, ms) => { const h = { f, ms, at: now + ms }; timers.add(h); return h; }; globalThis.clearInterval = (h) => timers.delete(h); try { fn(); } finally { Date.now = real.now; globalThis.setInterval = real.set; globalThis.clearInterval = real.clear; timers.clear(); } }
const run = (ms, each) => { const end = now + ms; while (now < end) { now += 10; for (const h of [...timers]) if (now >= h.at) { h.at += h.ms; h.f(); } if (each) each(); } };
const make = (o = {}) => { const out = [], h = new Karts({ net: { send() {}, broadcast() {}, close() {} }, room: 'TEST', token: 't', deliver: (m) => { if (m.t !== 'cars') out.push(m); if (m.t === 'go') for (const p of h.S.players) if (!p.bot) h.fromPlayer(p.id, { t: 'here', n: m.n }); }, settings: { track: 'ring', laps: 3 }, ...o }); h.out = out; h.of = (t) => out.filter((m) => m.t === t); return h; };

test('elves among themselves: boxes, throwing, hitting, finishing', () => fake(() => {
  const used = {}; let hits = 0, laps = 0; for (let n = 0; n < 6; n++) { const h = make({ settings: { track: Object.keys(TRACKS)[n % 5], laps: 3 } }); h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); for (const l of ['easy', 'normal', 'normal', 'normal', 'hard', 'hard', 'hard']) h.addBot(l); h.start(); let close = 1e9, stuck = 0; run(190000, () => { if (h.phase === 'race' && h.clock() > 8000) { const live = h.cars.filter((k) => !k.done); for (const a of live) for (const b of live) if (a !== b) { const d = Math.hypot(a.c.x - b.c.x, a.c.z - b.c.z); close = Math.min(close, d); if (d < 1 && Math.abs(a.c.up - b.c.up) < 1.5) stuck++; } } });
    assert.equal(h.phase, 'over', 'the race ends'); assert.ok(h.verdict().rows.every((r) => r.time), JSON.stringify(h.verdict().rows)); assert.ok(stuck < 40, `cars inside each other: ${stuck}`); for (const m of h.of('use')) used[m.item] = (used[m.item] || 0) + 1; hits += h.of('hit').length; laps++; assert.equal(h.K.hits.reduce((a, b) => a + b, 0), h.K.hurt.reduce((a, b) => a + b, 0)); assert.ok(h.K.things.length <= 30); h.close(); }
  assert.deepEqual(Object.keys(used).sort(), Object.keys(I.ITEMS).sort(), 'everything gets used: ' + JSON.stringify(used)); assert.ok(hits > laps * 4, `${hits} hits in ${laps} races`); console.log(`# six races of eight: ${JSON.stringify(used)}, ${hits} hits`);
}));
test('a phone picks up, throws and is hit; nobody gets something for nothing', () => fake(() => {
  const h = make(); h.add({ id: 'a', name: 'Ann', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'Bob', color: 1, hat: 1 }); h.start(); run(6500); const S = h.S, i = (id) => S.players.findIndex((p) => p.id === id), say = (id, m) => h.fromPlayer(id, { n: S.id, ...m });
  say('a', { t: 'use' }); assert.equal(h.of('use').length, 0, 'empty hands'); say('a', { t: 'box', k: 2 }); say('b', { t: 'box', k: 2 }); assert.equal(h.of('got').length, 2, 'two at the same time both get something'); run(1000); say('b', { t: 'box', k: 2 }); assert.equal(h.of('got').length, 2, 'but then the box is gone'); say('b', { t: 'box', k: 999 }); say('b', { t: 'box' }); assert.ok(h.of('got').length <= 3);
  h.K.hold[i('a')] = { item: 'pudding', at: 0 }; say('a', { t: 'use' }); const e = h.of('use')[0].e; assert.equal(e.kind, 'pudding'); say('b', { t: 'hit', e: e.id }); assert.equal(h.K.hits[i('a')], 1); assert.equal(h.K.hurt[i('b')], 1); say('b', { t: 'hit', e: e.id }); assert.equal(h.of('hit').length, 1, 'once only');
  h.K.hold[i('b')] = { item: 'star', at: 0 }; const w = JSON.parse(JSON.stringify(h.word())); assert.equal(w.game, 'kart'); assert.equal(w.kart.hold[i('b')], 'star'); assert.equal(w.kart.boxes.length, getTrack('ring').gifts.length);
}));
test('puddings stay for the next driver on a shared phone, and everything survives a reload', () => fake(() => {
  const store = {}; globalThis.localStorage = { setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] ?? null, removeItem: (k) => { delete store[k]; } };
  const h = make({ net: null, local: () => [], settings: { track: 'ring', laps: 2 } }); h.add({ id: 'a', name: 'a', color: 0, hat: 0, local: true }); h.add({ id: 'b', name: 'b', color: 0, hat: 0, local: true }); h.start(); h.fromPlayer('a', { t: 'ready', n: h.S.id }); run(8000); const i = h.S.players.findIndex((p) => p.id === 'a'); h.K.hold[i] = { item: 'pudding', at: 0 }; h.use(i);
  h.home(i, 40000, 20000); run(5000); assert.equal(h.heat, 1); assert.equal(h.phase, 'pass'); assert.equal(h.K.things.length, 1); h.save(); h.close(); const g = make({ net: null, local: () => [], saved: JSON.parse(store['mat-one']) }); assert.equal(g.K.things.length, 1); assert.equal(g.phase, 'pass'); g.close();
  const m = make(); m.add({ id: 'a', name: 'a', color: 0, hat: 0, local: true }); m.addBot('hard'); m.start(); run(15000); m.save(); m.close(); const q = make({ saved: JSON.parse(store['mat-host']) }); assert.deepEqual(q.K.hits, m.K.hits); run(3000); assert.equal(q.phase, 'race'); q.close(); delete globalThis.localStorage;
}));
