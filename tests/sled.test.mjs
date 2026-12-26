// The rules of sled bumping, without a screen: the tops and how they crumble, bumps, presents, the elves, the film that every phone makes for itself, and a referee that never gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TOPS, GIFTS, TPS, DASH, COOL, WIND, SIZE, SHAKE, WARN, HEAVY, mountain, places, piece, ground, turned, carried, newRound, step, left, points, massOf, thumb, way, push, DX, DZ, copy, pack, unpack, throwOver, rolled } from '../js/sled/sim.js';
import { Tape, Phone, SURE } from '../js/sled/tape.js';
import { SKILL, wish, memory } from '../js/sled/bot.js';
import { SledHost, THROW } from '../js/sled/host.js';
import { round, judge, pct, dice, standstill, SLED } from './sled.kit.mjs';

const plain = (n) => Array.from({ length: n }, () => ({ mass: 1, assist: false })), SLIP = 0.028, E = thumb(1, 0), W = thumb(-1, 0);
/** A top without presents and snowmen, on which nothing falls: for looking at one thing at a time. */
const quiet = (key = 'dome', n = 2) => { const L = mountain(key, n, 3); L.gifts = []; for (const p of L.pieces) p.fall = 1e7; return L; };
/** Runs so many ticks with these thumbs. */
const go = (L, S, n, w, men = plain(S.s.length), balls = [], ev = []) => { for (let k = 0; k < n; k++) step(L, S, typeof w === 'function' ? w : (i) => w[i] || 0, men, balls, SLIP, ev); return ev; };

test('every top is whole at the start, has room for everybody, and falls to pieces from the outside in until nothing is left', () => {
  for (const key in TOPS) for (const n of [2, 4, 8]) for (const seed of [1, 7]) {
    const L = mountain(key, n, seed), area = (t) => { let c = 0; for (let x = -12; x <= 12; x += 0.5) for (let z = -12; z <= 12; z += 0.5) if (ground(L, x, z, t)) c++; return c; }; assert.deepEqual(L, mountain(key, n, seed), 'the same seed, the same top'); assert.ok(L.R < 14, `${key} fits on the screen`);
    for (let turn = 0; turn < 3; turn++) { const p = places(L, n, turn); assert.equal(p.length, n); p.forEach((a, i) => { assert.ok(ground(L, a.x, a.z, 0), `${key}: ${i} stands on something`); p.slice(0, i).forEach((b) => assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 2 * SIZE + 0.1, `${key} with ${n}: nobody starts in somebody else`)); }); }
    const sizes = [0, 20, 30, 40, 60].map((s) => area(s * TPS)); for (let k = 1; k < 5; k++) assert.ok(sizes[k] < sizes[k - 1], `${key}: ${sizes}`); assert.equal(sizes[4], 0, 'every round ends'); assert.equal(area(8 * TPS), sizes[0], 'nothing falls in the first moments'); assert.ok(sizes[1] > sizes[0] * 0.3);
    for (const p of L.pieces) { assert.ok(p.fall > SHAKE, 'you see it shake first'); assert.ok(piece(L, p.x, p.z) >= 0); } for (const g of L.gifts) assert.ok(GIFTS.includes(g.kind) && piece(L, g.x, g.z) >= 0 && g.till > g.at + 4 * TPS);
  }
});
test('a thumb is one number, and says where to and how hard', () => { for (let a = 0; a < 6.28; a += 0.3) for (const v of [0.2, 0.6, 1]) { const w = thumb(Math.sin(a) * v, Math.cos(a) * v); assert.ok(w > 0 && w <= 512); assert.ok(DX[way(w)] * Math.sin(a) + DZ[way(w)] * Math.cos(a) > 0.99); assert.ok(Math.abs(push(w) - v) < 0.13); } assert.equal(thumb(0, 0), 0); });
test('you lean and slide, slide on for a while, and come to rest', () => {
  const L = quiet(), S = newRound([{ x: -3, z: 0 }]); go(L, S, 6, [E]); assert.ok(S.s[0].vx > 0.5, 'it moves at once'); go(L, S, 30, [E]); const v = S.s[0].vx; assert.ok(v > 3 && v < 6.3, `quick: ${v}`); const x = S.s[0].x; go(L, S, 90, [0]); assert.ok(S.s[0].x - x > 0.8, `ice is slippery: ${S.s[0].x - x}`); assert.ok(Math.hypot(S.s[0].vx, S.s[0].vz) < 1.2 && !S.s[0].fell); go(L, S, 240, [0]); const at = S.s[0].x; go(L, S, 120, [0]); assert.ok(Math.abs(S.s[0].x - at) < 0.05, 'and then it stands still');
});
test('a dash: first you see it duck, then it shoots away, and then it needs a moment', () => {
  const L = quiet(), S = newRound([{ x: -4, z: 0 }]); go(L, S, 45, [0]); const ev = go(L, S, 1, [E + DASH]); assert.deepEqual(ev.map((e) => e[0]), ['duck']); const more = go(L, S, WIND, [E]); assert.deepEqual(more.map((e) => e[0]), ['launch']); assert.ok(S.s[0].vx > 7); assert.equal(go(L, S, 20, [E + DASH]).length, 0, 'not twice in a row'); assert.ok(S.s[0].cool > COOL - 40);
});
test('a bump throws the other one back, a dash much further, and a heavy one goes nowhere', () => {
  const hit = (dash, set = {}, men) => { const L = quiet(), S = newRound([{ x: -3, z: 0 }, { x: 0.4, z: 0 }]); Object.assign(S.s[1], set.b || {}); Object.assign(S.s[0], set.a || {}, { cool: 0 }); let k = 0; const ev = []; while (!ev.some((e) => e[0] === 'bump' && e[4] > 1) && k++ < 200) go(L, S, 1, [dash && k === 1 ? E + DASH : E, 0], men, [], ev); return { a: S.s[0], b: S.s[1], v: S.s[1].vx }; };
  const slow = hit(false).v, fast = hit(true).v; assert.ok(slow > 2.5, `${slow}`); assert.ok(fast > slow * 1.25, `${fast} and ${slow}`); assert.ok(hit(true, { b: { heavy: HEAVY } }).v < fast * 0.7, 'a pudding on your lap keeps you where you are'); assert.ok(hit(true, { a: { glove: 1 } }).v > fast + 3 || hit(true, { a: { glove: 1 } }).v > 10.5, 'a boxing glove'); assert.equal(hit(true, { a: { glove: 1 } }).a.glove, 0, 'is for one bump');
  const small = [{ mass: 1 }, { mass: massOf(100) }]; assert.ok(hit(true, {}, small).v < fast * 0.8, 'a small child is harder to push'); assert.equal(hit(true).b.by, 0, 'and it is known who did it');
});
test('whoever slides over the edge falls, whoever pushed gets the point, and with help you are braked', () => {
  const L = quiet(), S = newRound([{ x: 2, z: 0 }, { x: 4.6, z: 0 }]); Object.assign(S.s[0], { cool: 0 }); const ev = go(L, S, 1, [E + DASH, 0]); go(L, S, 100, [E, 0], undefined, [], ev); const f = ev.find((e) => e[0] === 'fell'); assert.ok(f, 'somebody fell'); assert.equal(f[2], 1); assert.equal(f[3], 0); assert.equal(S.s[0].ko, 1); assert.deepEqual(points([0, 1], S), [2, 0], 'one for being left, one for the push'); assert.ok(!S.s[0].fell, 'the last one does not slide off after all');
  for (const key in TOPS) { const Q = mountain(key, 4, 5); Q.gifts = []; Q.men = []; for (const p of Q.pieces) p.fall = 1e7; let out = 0; const spots = places(Q, 4), rnd = dice(3); for (let g = 0; g < 6; g++) { const T = newRound([spots[0], null, null, null]); let w = 0; go(Q, T, 900, () => { if (rnd() < 0.03) { const a = rnd() * 6.3; w = thumb(Math.sin(a), Math.cos(a)); } return w; }, [{ mass: 1, assist: true }, null, null, null]); if (T.s[0].fell) out++; } assert.equal(out, 0, `${key}: whoever wants help does not slide off by themselves`); }
});
test('the plate tips over, the merry-go-round turns, snowmen push you back', () => {
  const T = quiet('tilt'), a = newRound([{ x: 4, z: 0 }, { x: 3, z: 3 }]); go(T, a, 90, [0, 0]); assert.ok(a.tx > 0.8, `the plate leans: ${a.tx}`); assert.ok(a.s[0].vx > 0, 'and you slide');
  const M = quiet('spin', 2), b = newRound([{ x: 3, z: 0 }]); go(M, b, 300, [0]); const r = Math.hypot(b.s[0].x, b.s[0].z), way1 = Math.atan2(b.s[0].x, b.s[0].z) * 57.3 - 90, deg = turned(M, 300); assert.ok(r > 2 && r < 5, `${r}`); assert.ok(Math.abs(Math.abs(way1) - Math.abs(deg)) < 40 && way1 * deg > 0, `it takes you along: ${way1} of ${deg}`); const c = carried(M, { x: 3, z: 0 }, 300); assert.ok(Math.abs(Math.hypot(c.x, c.z) - 3) < 0.01);
  const N = mountain('snowmen', 2, 3), m = N.men[0], l = Math.hypot(m.x, m.z), S = newRound([{ x: 0, z: 0 }]); N.gifts = []; const ev = go(N, S, 120, [thumb(m.x / l, m.z / l)]); assert.ok(ev.some((e) => e[0] === 'man'), 'boing'); assert.ok(!S.s[0].fell);
});
test('presents do what they promise, and a snowball rolls over whoever is in the way', () => {
  const take = (kind) => { const L = quiet(), S = newRound([{ x: 0, z: 0 }, { x: 2.6, z: 0 }]); L.gifts = [{ id: 0, kind, x: 0, z: 0.5, at: 1, till: 999 }]; const ev = go(L, S, 2, [0, 0]); assert.ok(ev.some((e) => e[0] === 'gift' && e[3] === kind)); assert.equal(S.got, 1); return S; };
  assert.ok(take('pudding').s[0].heavy > 300); assert.ok(take('spikes').s[0].grip > 300); assert.equal(take('glove').s[0].glove, 1); assert.ok(take('gust').s[1].vx > 3, 'whoosh');
  const L = quiet(), S = newRound([{ x: 0, z: 0 }, { x: 0, z: -5 }]), b = throwOver(L, 1, 10, 14, 0, 0, 0); assert.equal(rolled(b, 10 + WARN - 1), null, 'you see it coming first'); const ev = go(L, S, 400, [0, 0], undefined, [b]); const e = ev.find((q) => q[0] === 'ball'); assert.ok(e && e[1] > 10 + WARN && e[2] === 0, 'it hits'); assert.ok(S.s[0].x < -1);
});

/** Elves among themselves. */
function battle(key, lv, seed, o = {}) {
  const L = mountain(key, lv.length, seed), rnd = dice(seed * 7 + 1), S = newRound(places(L, lv.length, seed)), ms = lv.map(memory), men = lv.map((_, i) => ({ mass: massOf(o.boost ? o.boost[i] : 0), assist: false })), ev = [], w = lv.map(() => 0);
  while (left(S) > 1 && S.t < 90 * TPS) { lv.forEach((k, i) => { w[i] = S.s[i].fell ? 0 : wish(L, S, i, ms[i], SKILL[k], S.t + 1, rnd, []); }); step(L, S, (i) => w[i], men, [], SLIP, ev); } return { S, L, ev, secs: S.t / TPS, pts: points(lv.map((_, i) => i), S) };
}
test('sharp elves beat sleepy ones, a strong sled helps a small child, and a round takes neither a moment nor for ever', () => {
  const keys = Object.keys(TOPS), won = (a, b, n, boost = 0) => { let w = 0; for (let k = 0; k < n; k++) { const f = k % 2, r = battle(keys[k % 6], f ? [a, b] : [b, a], k + 1, { boost: f ? [boost, 0] : [0, boost] }); w += r.pts[f ? 0 : 1] > r.pts[f ? 1 : 0] ? 1 : 0; } return w / n; };
  const he = won('hard', 'easy', 48), ne = won('normal', 'easy', 48), hn = won('hard', 'normal', 48), up = won('normal', 'normal', 48, 100); assert.ok(he > 0.8, `hard against easy: ${he}`); assert.ok(ne > 0.65, `normal against easy: ${ne}`); assert.ok(hn > 0.55, `hard against normal: ${hn}`); assert.ok(up > 0.62, `with 💪: ${up}`);
  let pushed = 0, falls = 0; for (const key of keys) for (const n of [2, 4, 8]) { const l = [1, 2, 3, 4, 5].map((s) => battle(key, Array(n).fill('normal'), s)), mid = l.reduce((a, r) => a + r.secs, 0) / 5; assert.ok(mid > 7 && mid < 50, `${key} with ${n}: ${mid} s`); for (const r of l) { assert.ok(r.secs < 60); for (const e of r.ev) if (e[0] === 'fell') { falls++; if (e[3] >= 0) pushed++; } } } assert.ok(pushed / falls > 0.8, `falling off is somebody's work: ${pushed} of ${falls}`);
});

test('the same thumbs make the same round on every device, however often it is worked out again', () => {
  for (const key in TOPS) {
    const n = 6, L = mountain(key, n, 11), spots = places(L, n, 1), rnd = dice(4), men = plain(n), log = []; for (let t = 1; t < 900; t++) for (let i = 0; i < n; i++) if (rnd() < 0.06) { const a = rnd() * 6.3; log.push([i, t, thumb(Math.sin(a), Math.cos(a)) + (rnd() < 0.3 ? DASH : 0)]); }
    const all = new Tape(L, spots, men, SLIP); for (const [i, t, w] of log) all.put(i, t, w); all.to(900); const at = pack(all.now);
    // The other device hears everything up to a quarter of a second late, and works it out again every time.
    const late = new Tape(L, spots, men, SLIP), post = log.map((l) => [l[1] + Math.floor(rnd() * 15), l]).sort((a, b) => a[0] - b[0]); let k = 0; for (let t = 1; t <= 920; t++) { while (k < post.length && post[k][0] <= t) late.put(...post[k++][1]); late.to(Math.min(900, t)); if (t > SURE) late.settle(Math.min(900, t) - SURE); } assert.deepEqual(pack(late.now), at, key);
    const S = unpack(JSON.parse(JSON.stringify(at)), copy(all.now, newRound(spots))); assert.deepEqual(pack(S), at, 'and it survives the trip'); assert.ok(at.every(Number.isInteger));
  }
});
test('a round on several phones looks the same on all of them, and your own sled does what you want at once', () => {
  const host = { d: 0, j: 0, lose: 0 }, L = (d, j = d * 0.3, lose = 0.02) => ({ d, j, lose }), all = (lines, o) => { const own = [], others = []; let ghosts = 0, falls = 0; for (const [seed, top] of [[1, 'dome'], [2, 'spin'], [3, 'tilt']]) { const r = round(lines, { seed, top, ...o }), j = judge(r); own.push(...j.own); others.push(...j.others); ghosts += j.ghosts; falls += r.host.T.base.s.filter((p) => p && p.fell).length * lines.length; } return { own, others, ghosts, falls }; };
  const home = all([host, L(25), L(25)], { elves: 1 }); assert.ok(pct(home.own, 0.99) < 0.06, `own ${pct(home.own, 0.99)}`); assert.ok(pct(home.others, 0.9) < 0.08 && pct(home.others, 0.99) < 0.3, `others ${pct(home.others, 0.9)}, ${pct(home.others, 0.99)}`); assert.equal(home.ghosts, 0, 'nobody falls and then did not');
  const far = all([host, L(80), L(80, 60, 0.08), L(60)]); assert.ok(pct(far.others, 0.5) < 0.08 && pct(far.others, 0.9) < 0.4, `far away ${pct(far.others, 0.5)}, ${pct(far.others, 0.9)}`); assert.ok(far.ghosts / far.falls < 0.12, `${far.ghosts} of ${far.falls}`);
});
test('a phone that stood still listens to your thumb again at once, although an elf was steering', () => {
  const L = quiet(), spots = places(L, 2), men = plain(2), R = new Tape(L, spots, men, SLIP), F = new Phone(new Tape(L, spots, men, SLIP), [0], { clock: 0, at: 0 }), none = () => {}, news = (at, a) => { const t = Math.floor((at * TPS) / 1000); R.to(t); R.settle(t - 18); F.hear({ ...R.say(), a }, at); };
  let at = 0; for (; at < 1500; at += 16) { F.run(at, none); if (at % 96 === 0) news(at, 0); } for (; at < 3500; at += 100) news(at, at > 2500 ? 1 : 0); // two seconds without a picture
  let pressed = 0; const dash = (i, t, late) => { if (!pressed && !late) { pressed = t; F.press(i, t, DASH); } }; F.run(at, dash); assert.ok(pressed > (at * TPS) / 1000 - 4, 'it counts from now on, not from back then'); assert.ok(F.T.now.s[0].wind > 0, 'and is seen at once');
  news(at + 5, 1); F.run(at + 16, none); assert.ok(F.T.now.s[0].wind > 0, 'old news about the elf does not take it back'); for (let k = 32; k <= 896; k += 16) F.run(at + k, none); news(at + 900, 1); F.run(at + 912, none); assert.equal(F.T.ins[0].length, 0, 'but when he goes on saying so, it is the elf who steers');
  const S = new Phone(new Tape(L, spots, men, SLIP), [0], { clock: 0, at: 0 }); for (at = 0; at < 1500; at += 16) S.run(at, none); pressed = 0; const first = []; S.run(at + 450, (i, t, late) => { first.push(late); if (!pressed && !late) { pressed = t; S.press(i, t, DASH); } }); assert.ok(first[0] && !first.at(-1)); assert.ok(S.T.now.s[0].wind > 0, 'half a second between two pictures: the dash is still to be seen');
});
test('a dash shows in the very next picture, and the others hear of it in time', () => {
  const L = quiet(), spots = places(L, 2), F = new Phone(new Tape(L, spots, plain(2), SLIP), [0], { clock: 0, at: 0 }); let w = 0, at = 0; for (at = 0; at < 1000; at += 16) F.run(at, () => {}); assert.ok(F.T.now.t > 55); F.run((at += 16), (i, k) => { if (!w) { w = 1; F.press(0, k, E + DASH); } }); assert.ok(F.ev.some((e) => e[0] === 'duck' && e[2] === 0), 'it ducks at once'); assert.ok(F.word(0, F.ran).some((q) => q[1] === E + DASH), 'and it is told');
});

/** A referee on virtual time. Phones are functions that are called 20 times a second. */
function table(people, o = {}) {
  const real = Date.now, wait = globalThis.setInterval; let now = 1e12; Date.now = () => now; globalThis.setInterval = () => 0; const heard = [], net = o.net ? { broadcast() {}, close() {} } : null, host = new SledHost({ net, deliver: (m) => heard.push(m), settings: { rounds: 2, ...o.set }, local: () => people.map((id) => ({ id, name: id })), saved: o.saved }); globalThis.setInterval = wait;
  if (!o.saved) { for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !o.net }); for (let k = 0; k < (o.elves || 0); k++) host.addBot('normal'); }
  return { host, heard, on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 33) { now += 33; if (fn) fn(now); host.tick(); } }, sleep(ms) { now += ms; }, end() { Date.now = real; } };
}
/** A phone with an elf inside, that only knows what the referee tells. */
function hand(host, id) {
  let n = null, m, w = 0, l = []; return () => { const M = host.M; if (!M) return; if (M.phase === 'card') { host.hear(id, { t: 'ready', n: M.n }); return; } if (M.n !== n) { n = M.n; m = memory(); w = 0; l = []; host.hear(id, { t: 'here', n }); } const i = M.players.findIndex((p) => p.id === id); if (i < 0 || !M.spots[i]) return; const S = host.T.now, t = host.now(); if (host.phase === 'play' && !S.s[i].fell) { const v = wish(host.L, S, i, m, SKILL.normal, t, Math.random, host.T.balls); if (v !== w) l.push([t, v]); w = v & (DASH - 1); } host.hear(id, { t: 'th', n, at: t, l: l.slice(-20) }); };
}
const add = (t, k) => t.heard.filter((m) => m.t === k), saved = (h) => JSON.parse(JSON.stringify({ set: h.set, roster: h.roster, ...h.keeps() }));
test('a match by the referee, from the first round to the results', () => {
  const t = table(['Ann', 'Bob'], { net: true, elves: 2 }); try {
    t.host.start(); const l = [hand(t.host, 'Ann'), hand(t.host, 'Bob')]; t.on(400000, () => l.forEach((f) => f())); const M = t.host.M; assert.equal(t.host.phase, 'over'); assert.equal(add(t, 'card').length, 1); assert.equal(add(t, 'over').length, 1); for (const m of [...add(t, 'card'), ...add(t, 'over')]) { const { on, fell } = m.M.last; assert.ok(on.filter((i) => !fell[i]).length <= 1, 'a round goes on until one is left'); for (const i of on) if (fell[i] && !m.M.players[i].bot) assert.ok(add(t, 'out').some((o) => o.n === m.M.n && o.i === i), 'everybody hears that somebody fell'); } // once all people are out the elves play on in one go, and only the score tells how it ended
    assert.ok(M.scores.reduce((a, b) => a + b) >= 8, `points: ${M.scores}`); assert.equal(M.top !== 'dome', true, 'another top every round');
  } finally { t.end(); }
});
test('phones that say nothing hold nobody up: an elf steers for them, until they are back', () => {
  const t = table(['Ann', 'Bob', 'Cas'], { net: true }); try { t.host.start(); t.on(16500); assert.equal(t.host.phase, 'play', 'it does not wait for ever'); t.on(1500); const k = t.host.men[0]; assert.ok(k.here, 'an elf steers'); if (!t.host.T.base.s[0].fell) { t.host.hear('Ann', { t: 'th', n: t.host.M.n, at: t.host.now(), l: [[t.host.now(), E]] }); assert.ok(!k.here, 'until the thumb is back'); } t.on(300000); assert.equal(t.host.phase, 'over'); } finally { t.end(); }
});
test('when the referee\'s own device stands still for a moment, no elf takes over from the others, and what they did meanwhile counts from when they did it', () => {
  for (const ms of [600, 1000, 1400, 1800, 2500, 4000, 6000]) for (const first of [true, false]) {
    const t = table(['Ann', 'Bob', 'Cas'], { net: true, set: { top: 'dome' } }), h = t.host; try {
      const say = (id, l, at = h.now(), s = h.goAt) => h.hear(id, { t: 'th', n: h.M.n, s, at, l }, id === 'Ann' ? undefined : {}), all = () => ['Ann', 'Bob', 'Cas'].forEach((id) => say(id, [])); h.start(); t.on(5300, () => ['Ann', 'Bob', 'Cas'].forEach((id) => h.hear(id, { t: 'here', n: h.M.n }))); t.on(800, all); assert.equal(h.phase, 'play'); assert.equal(h.auto(), 0);
      // Everything stands still here, and Bob and Cas go on. What they say waits in line, and comes in before or after our own clock ticks.
      const from = h.now(), s = h.goAt, sure = h.T.base.t; t.sleep(ms); const word = () => { say('Bob', [[from + 12, E]], from + (ms * TPS) / 1000, s); say('Cas', [], from + (ms * TPS) / 1000, s); }; if (first) h.tick(); assert.equal(h.auto(), 0, `${ms}: no elf steps in`); if (first) assert.equal(h.T.base.t, sure, 'nothing is certain before everybody has been heard'); word(); if (!first) h.tick(); assert.equal(h.auto(), 0, 'not for the one on this device either');
      if (first) { assert.equal(h.T.at(1, from + 11), 0); assert.equal(h.T.at(1, from + 12), E, `${ms}: from the moment itself`); } const x = h.T.base.s[1].x; t.on(700, () => { say('Ann', []); say('Bob', [[from + 12, E]]); say('Cas', []); }); assert.equal(h.auto(), 0); assert.ok(h.T.base.s[1].x > x + 0.3, 'Bob slides'); assert.ok(h.T.base.t > sure + 30, 'and it goes on'); assert.ok(h.now() - h.T.base.t < 30, 'as close behind as ever'); assert.ok(h.now() <= from + Math.min((ms * TPS) / 1000, 110) + 50, 'what nobody saw has not happened');
      say('Bob', [[from + 12, E], [h.now() - 2, W]]); assert.equal(h.T.at(1, h.now()), W, 'and he is heard as before');
    } finally { t.end(); }
  }
  // Alone, or together on one phone, the match waits.
  const t = table(['Ann', 'Bob'], {}), h = t.host; try { h.start(); t.on(5300, () => { for (const id of ['Ann', 'Bob']) h.hear(id, { t: 'here', n: h.M.n }); }); const two = () => { for (const id of ['Ann', 'Bob']) h.hear(id, { t: 'th', n: h.M.n, s: h.goAt, at: h.now(), l: [] }); }; t.on(800, two); const at = h.now(); t.sleep(3000); t.on(66, two); assert.ok(h.now() - at < 12, `${h.now() - at} ticks`); assert.equal(h.auto(), 0); } finally { t.end(); }
});
test('rubbish from a phone does nothing, and a thumb cannot change what is already certain', () => {
  const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const l = [hand(h, 'Ann'), hand(h, 'Bob')]; t.on(4000 + 3500, () => l.forEach((f) => f())); assert.equal(h.phase, 'play'); const n = h.M.n, was = pack(h.T.base); for (const bad of [null, 'x', [[1, 2, 3]], [[NaN, 5]], [[5, 99999]], [[-4, 3]], [[1.5, 3]], [{}], [[1e12, 3]]]) h.hear('Ann', { t: 'th', n, at: 'x', l: bad }); for (const m of [{ t: 'roll' }, { t: 'roll', x: 0, z: 0, fx: NaN, fz: 1 }, { t: 'roll', x: 0, z: 0, fx: 9, fz: 9 }, { t: 'zzz' }]) h.hear('Ann', { n, ...m }); assert.equal(h.T.balls.length, 0, 'only whoever is out rolls snowballs');
    h.men[0].seen = 0; h.hear('Ann', { t: 'th', n, at: h.now(), l: [[2, E + DASH]] }); assert.deepEqual(pack(h.T.base), was);
  } finally { t.end(); }
});
test('whoever is out rolls a snowball now and then', () => {
  const t = table(['Ann', 'Bob', 'Cas', 'Dik'], { net: true, set: { top: 'dome' } }), h = t.host; try {
    h.start(); t.on(5300, () => { for (const p of h.M.players) h.hear(p.id, { t: 'here', n: h.M.n }); }); t.on(33 * 30, () => { for (const p of h.M.players) h.hear(p.id, { t: 'th', n: h.M.n, at: h.now(), l: [] }); }); assert.equal(h.phase, 'play'); h.T.base.s[0].fell = 5; const roll = { t: 'roll', n: h.M.n, x: 0, z: 0, fx: 0, fz: 14 }; h.hear('Ann', roll); assert.equal(h.T.balls.length, 1); h.hear('Ann', roll); assert.equal(h.T.balls.length, 1, `not again within ${THROW / TPS} seconds`); assert.equal(add(t, 'ball').length, 1);
  } finally { t.end(); }
});
test('whoever opens the page again when it is all over gets to see the results', () => {
  const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); t.on(300000); assert.equal(h.phase, 'over'); const got = []; h.catchUp({ send: (m) => got.push(m) }); assert.equal(got[0].t, 'snap'); assert.equal(got[0].M.phase, 'over'); const u = table([], { net: true, saved: saved(h) }); try { assert.equal(u.host.phase, 'over'); const own = []; u.host.catchUp({ send: (m) => own.push(m) }); assert.equal(own[0].t, 'snap', 'the same for the host'); } finally { u.end(); }
  } finally { t.end(); }
});
test('late arrivals play from the next round, and a reload starts the round again', () => {
  const t = table(['Ann', 'Bob'], { net: true }); let s; try {
    t.host.start(); t.on(9000); t.host.late(t.host.add({ id: 'Zoe', name: 'Zoe', color: 3, hat: 1 })); t.on(200000, () => { if (t.host.M.r === 1 && !s && t.host.phase === 'play') { const M = t.host.M; assert.equal(M.on.length, 3); assert.equal(M.players[2].name, 'Zoe'); s = saved(t.host); t.host.phase = 'over'; } }); assert.ok(s);
  } finally { t.end(); }
  const u = table([], { net: true, saved: JSON.parse(JSON.stringify(s)) }); try { assert.equal(u.host.phase, 'grid'); assert.equal(u.host.M.r, 1); assert.notEqual(u.host.M.n, s.snap.M.n); assert.deepEqual(u.host.M.scores, s.snap.M.scores); assert.equal(u.host.M.top, s.snap.M.top); u.on(200000); assert.equal(u.host.phase, 'over'); } finally { u.end(); }
});
test('together on one phone everybody starts on the side where they sit', () => {
  const side = { 2: [[1, -1], [-1, 1]], 4: [[1, -1], [-1, -1], [1, 1], [-1, 1]] }; for (const top of ['dome', 'tilt', 'snowmen']) for (const n of [2, 4]) { const t = table(['a', 'b', 'c', 'd'].slice(0, n), { set: { top } }), h = t.host; try { h.start(); const M = h.M; assert.equal(new Set(M.spots.map((p) => `${p.x},${p.z}`)).size, n, 'nobody shares a place'); M.spots.forEach((p, i) => { const [x, z] = side[n][i]; assert.ok(p.x * x + p.z * z > 0, `${top}: ${i} of ${n} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`); }); } finally { t.end(); } }
});
test('on one phone the score card waits until somebody taps, and six people play in two groups', () => {
  const t = table(['a', 'b', 'c', 'd', 'e', 'f'], { set: { rounds: 1 } }), h = t.host; try { h.start(); t.on(120000); assert.equal(h.phase, 'card'); assert.equal(h.M.on.length, 3); const first = h.M.on.slice(); h.hear('a', { t: 'ready', n: h.M.n }); t.on(1000); assert.equal(h.M.h, 1); assert.ok(!h.M.on.some((i) => first.includes(i))); t.on(120000); assert.equal(h.phase, 'over'); } finally { t.end(); }
});
test('when only elves are left on the top, nobody has to sit and watch until the end', () => {
  const t = table(['Ann'], { elves: 5, set: { rounds: 1 } }), h = t.host; try { h.start(); let out = 0, card = 0; t.on(200000, () => { const S = h.T.base; if (!out && S.s[0].fell) out = Date.now(); if (!card && (h.phase === 'card' || h.phase === 'over')) card = Date.now(); }); assert.equal(h.phase, 'over'); assert.ok(!out || !card || card - out < 12000); } finally { t.end(); }
});
test('when a phone that plays by itself stands still for a moment, your thumb counts again in the very next picture', () => {
  for (const ms of [300, 600, 950, 1500, 2600, 7000]) for (const pictures of [true, false]) { const t = table(['Ann'], { elves: 1, set: { top: 'dome' } }); try { const r = standstill(t, SLED, ms, pictures, thumb(0.2, 0), thumb(-0.2, 0)), what = `${ms} ms, ${pictures ? 'picture' : 'referee'} first: ${JSON.stringify(r)}`; assert.equal(r.knew, thumb(0.2, 0), what); assert.ok(r.seen >= 1 && r.seen <= 2, what); assert.ok(r.heard >= 1 && r.heard <= 6, what); assert.equal(r.kept, thumb(-0.2, 0), what); assert.equal(r.auto, 0, what); assert.ok(r.apart < 0.4, what); if (ms > 900) assert.ok(r.back - r.was < 16, 'and what nobody saw has not happened. ' + what); } finally { t.end(); } }
});
