// The rules of thin ice, without a screen: the lakes, running and hopping, the elves, and a referee that never gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LAKES, lake, places, newRunner, run, nudge, careful, holds, under, footing, pack, unpack, sane, WHOLE, TPS } from '../js/ice/sim.js';
import { SKILL, wish, memory } from '../js/ice/bot.js';
import { IceHost, groups, points } from '../js/ice/host.js';

const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fresh = (L) => L.tiles.map(() => WHOLE), still = { x: 0, z: 0, hop: false };

test('every lake is one piece, has room for everybody, and every place finds its tile', () => {
  for (const key in LAKES) for (const n of [2, 4, 8]) {
    const L = lake(key, n), top = L.tiles.map((_, i) => i).filter((i) => L.tiles[i].f === 0), seen = new Set([top[0]]), list = [top[0]]; for (const i of list) for (const j of L.near[i]) if (!seen.has(j)) { seen.add(j); list.push(j); }
    assert.equal(seen.size, top.length, `${key}: you can walk everywhere`); assert.ok(L.tiles.length > 180 && L.tiles.length < 440, `${key}: ${L.tiles.length} tiles`); assert.ok(L.reach < 16, `${key} fits on the screen: ${L.reach}`);
    L.tiles.forEach((t, i) => assert.equal(under(L, t.f, t.x + 0.3, t.z - 0.3), i)); for (let turn = 0; turn < 3; turn++) { const p = places(L, n, turn); assert.equal(new Set(p).size, n); for (const i of p) { assert.equal(L.tiles[i].f, 0); assert.ok(L.near[i].length >= 2, 'nobody starts at a dead end'); } }
  }
});
test('you run, slide on a little, and hop over one hole but not over three', () => {
  const L = lake('pond', 2), gone = fresh(L), c = L.find(0, 0, 0), p = newRunner(L, c); for (let k = 0; k < 40; k++) run(p, { x: 1, z: 0 }, L, gone, k); assert.ok(p.vx > 4 && p.x > 2, 'it gets going'); const at = p.x; for (let k = 0; k < 40; k++) run(p, still, L, gone, k); assert.ok(p.x - at > 0.3 && p.x - at < 1.2, `slides on: ${p.x - at}`);
  const over = (holes) => { const g = fresh(L); for (let q = 0; q < holes; q++) g[L.find(0, q, 0)] = 0; const r = newRunner(L, L.find(0, -2, 0)), ev = []; let t = 1, up = false; while (t < 200 && !ev.includes('floor') && !ev.includes('land')) { const edge = g[under(L, 0, r.x + 0.55, r.z)] === 0; ev.push(...run(r, { x: 1, z: 0, hop: edge && !up }, L, g, t++)); up = up || edge; } return ev.at(-1); };
  assert.equal(over(1), 'land'); assert.equal(over(3), 'floor');
});
test('the ice gives way under you, you land on the layer below, and after the last one you are wet', () => {
  const L = lake('pond', 2), gone = fresh(L), p = newRunner(L, L.find(0, 0, 0)), seen = []; let t = 0;
  while (!p.wet && t < 60 * 20) { t++; for (const e of run(p, still, L, gone, t)) seen.push([e, t, p.f]); if (p.tile >= 0 && gone[p.tile] === WHOLE) gone[p.tile] = t + holds(42, t); }
  assert.deepEqual(seen.map((e) => e[0]), ['fall', 'floor', 'fall', 'floor', 'fall', 'splash']); assert.ok(seen[0][1] >= 43 && seen[0][1] < 52); assert.equal(p.y, 0); assert.deepEqual(run(p, { x: 1, z: 0, hop: true }, L, gone, t + 1), []);
  assert.ok(holds(42, 0, 100) > 70, 'a small child gets longer'); assert.ok(holds(42, 3600) < 30, 'the longer it takes, the thinner');
});
test('a toe on the edge is enough, and in the first moment without ice you can still hop', () => {
  const L = lake('pond', 2), gone = fresh(L), i = L.find(0, 0, 0), j = L.find(0, 1, 0), mid = (L.tiles[i].x + L.tiles[j].x) / 2; gone[j] = 0; assert.equal(footing(L, gone, 0, mid + 0.2, 0, 5), i); assert.equal(footing(L, gone, 0, mid + 0.5, 0, 5), -1);
  const p = newRunner(L, i); gone[i] = 10; for (const n of L.near[i]) gone[n] = 0; let t = 5; while (t < 13) run(p, still, L, gone, t++); assert.ok(p.on, 'it hangs in the air for a moment'); assert.deepEqual(run(p, { x: 0, z: 0, hop: true }, L, gone, t), ['hop']);
});
test('who wants help is not steered into a hole', () => {
  const L = lake('pond', 2), rnd = dice(5); let wet = 0; for (let g = 0; g < 12; g++) { const gone = fresh(L), p = newRunner(L, places(L, 1, g)[0]), a = { a: 0 }; for (let t = 1; t < 60 * 6 && !p.wet && p.f === 0; t++) { if (t % 25 === 1) a.a = rnd() * 6.3; run(p, careful(p, { x: Math.sin(a.a), z: Math.cos(a.a) }, L, gone, t), L, gone, t); if (t === 60 * 6 - 1) wet += p.f; } if (p.f) wet++; } assert.equal(wet, 0, 'nobody runs off the edge of whole ice');
});
test('people do not stand in each other', () => { const L = lake('pond', 2), a = newRunner(L, L.find(0, 0, 0)), b = newRunner(L, L.find(0, 0, 0)); b.x += 0.05; for (let k = 0; k < 60; k++) { nudge(a, [a, b]); nudge(b, [a, b]); } assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 0.7); });
test('a place survives the trip over the network, and rubbish does not', () => { const L = lake('ring', 3), p = newRunner(L, 5); Object.assign(p, { x: 1.234, vx: -2.345, hops: 3, fast: 400 }); const l = JSON.parse(JSON.stringify(pack(p, 100))), q = unpack(newRunner(L, 0), l); assert.ok(sane(l)); assert.ok(Math.abs(q.x - p.x) < 0.01 && q.hops === 3 && q.on && q.fast > 100); for (const bad of [null, [], [1, 2], l.map(() => 'x'), l.map(() => 1e9), [...l.slice(0, 10), NaN]]) assert.ok(!sane(bad)); });

/** Elves among themselves. Gives the order, the winner first. */
function battle(key, levels, seed) {
  const L = lake(key, levels.length), gone = fresh(L), rnd = dice(seed), ps = places(L, levels.length, seed).map((i) => newRunner(L, i)), ms = ps.map(memory), out = []; let t = 0;
  while (out.length < ps.length - 1 && t < 60 * 120) { t++; ps.forEach((p, i) => { if (p.wet) return; const ev = run(p, wish(p, ms[i], L, gone, t, ps, SKILL[levels[i]], [], rnd), L, gone, t); nudge(p, ps); if (p.tile >= 0 && gone[p.tile] === WHOLE) gone[p.tile] = t + holds(42, t); if (ev.includes('splash')) out.push(i); }); }
  ps.forEach((_, i) => { if (!out.includes(i)) out.push(i); }); return { order: out.reverse(), secs: t / TPS };
}
test('sharp elves outlast sleepy ones, and a round takes neither a moment nor for ever', () => {
  const keys = Object.keys(LAKES), won = (a, b, n) => { let w = 0; for (let k = 0; k < n; k++) { const lv = k % 2 ? [a, b] : [b, a]; if (lv[battle(keys[k % 6], lv, k + 1).order[0]] === a) w++; } return w / n; };
  const he = won('hard', 'easy', 60), ne = won('normal', 'easy', 60); assert.ok(he > 0.62, `hard against easy: ${he}`); assert.ok(ne > 0.5, `normal against easy: ${ne}`);
  for (const key of keys) for (const n of [2, 4, 8]) { const l = [1, 2, 3, 4].map((s) => battle(key, Array(n).fill('normal'), s).secs), mid = l.reduce((a, b) => a + b) / 4; assert.ok(mid > 12 && mid < 75, `${key} with ${n}: ${mid} s`); }
});
test('on one phone there is room for four at a time, and everybody plays as often', () => {
  const men = (n, e = 0) => Array.from({ length: n + e }, (_, i) => ({ id: 'p' + i, bot: i < n ? null : 'easy' })); assert.equal(groups(men(3, 2), true).length, 1); assert.equal(groups(men(8), false).length, 1);
  for (const [n, e] of [[5, 0], [6, 2], [7, 1], [8, 0]]) for (let turn = 0; turn < 4; turn++) { const g = groups(men(n, e), true, turn); assert.deepEqual(g.flat().sort((a, b) => a - b), Array.from({ length: n + e }, (_, i) => i)); for (const l of g) assert.ok(l.filter((i) => i < n).length <= 4 && l.length >= 2); }
  assert.deepEqual(points([0, 1, 2, 3], [100, 300, 101, Infinity]), [0, 2, 0, 3], 'together in the water, together on points');
});

/** A referee on virtual time, with phones that play: names → a function (host, id, now) that is called 20 times a second, or nothing for a phone that says nothing. */
function table(people, o = {}) {
  const real = Date.now, wait = globalThis.setInterval; let now = 1e12; Date.now = () => now; globalThis.setInterval = () => 0; const heard = [], net = o.net ? { broadcast(m) { void m; }, close() {} } : null;
  const host = new IceHost({ net, deliver: (m) => heard.push(m), settings: { rounds: 2, ...o.set }, local: () => people.map((id) => ({ id, name: id })), saved: o.saved }); globalThis.setInterval = wait;
  if (!o.saved) { for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !o.net }); for (let k = 0; k < (o.elves || 0); k++) host.addBot('normal'); }
  return { host, heard, on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 50) { now += 50; if (fn) fn(now); host.tick(); } }, sleep(ms) { now += ms; }, stall(ms) { now += ms; host.tick(); }, end() { Date.now = real; } };
}
/** A phone with an elf inside, that does everything over messages, as the real ones do. */
function phone(host, id) {
  let n = null, p, m, ran, i, L; return () => {
    const M = host.M; if (!M || M.phase !== 'play' && M.phase !== 'grid') { if (M && M.phase === 'card') host.hear(id, { t: 'ready', n: M.n }); return; } if (M.n !== n) { n = M.n; i = M.players.findIndex((q) => q.id === id); L = lake(M.lake, M.on.length); p = i >= 0 && M.spots[i] >= 0 ? newRunner(L, M.spots[i]) : null; m = memory(); ran = 0; host.hear(id, { t: 'here', n }); }
    if (!p || p.wet || host.phase !== 'play') return; const steps = []; while (ran < host.now()) { ran++; const ev = run(p, wish(p, m, L, host.gone, ran, [p], SKILL.normal), L, host.gone, ran); if (p.tile >= 0 && host.gone[p.tile] === WHOLE) steps.push([p.tile, ran]); if (ev.includes('splash')) host.hear(id, { t: 'wet', n, at: ran }); } if (steps.length) host.hear(id, { t: 'step', n, l: steps }); host.hear(id, { t: 'pos', n, p: pack(p, ran) });
  };
}
const add = (t, k) => t.heard.filter((m) => m.t === k);
test('a match by the referee, from the first round to the results', () => {
  const t = table(['Ann', 'Bob'], { net: true, elves: 2 }); try {
    t.host.start(); const hands = [phone(t.host, 'Ann'), phone(t.host, 'Bob')]; t.on(400000, () => hands.forEach((f) => f())); const M = t.host.M; assert.equal(t.host.phase, 'over'); assert.equal(M.r, 1); assert.equal(add(t, 'card').length, 1); assert.equal(add(t, 'over').length, 1);
    assert.ok(M.scores.reduce((a, b) => a + b) >= 5, `points: ${M.scores}`); /* the last ones often fall in together, and then they share */ assert.ok(add(t, 'gift').length, 'something lies on the ice now and then'); assert.ok(add(t, 'ice').length > 50); const w = add(t, 'wet'); assert.ok(w.length >= 5); for (const m of w) assert.ok(m.at > 0);
  } finally { t.end(); }
});
test('phones that say nothing hold nobody up: an elf runs on for them', () => {
  const t = table(['Ann', 'Bob', 'Cas'], { net: true }); try { t.host.start(); t.on(300000); assert.equal(t.host.phase, 'over'); assert.ok(t.host.M.time.every((s) => s > 5 * TPS), `not in the water at once: ${t.host.M.time}`); } finally { t.end(); }
});
test('a phone that comes back takes over again from where the elf brought it', () => {
  const t = table(['Ann', 'Bob'], { net: true }); try {
    t.host.start(); const a = phone(t.host, 'Ann'), b = phone(t.host, 'Bob'); t.on(5400 + 1500, () => { a(); b(); }); t.on(2500, b); const k = t.host.men[0]; assert.ok(!k.wet); assert.ok(k.here, 'the elf runs'); const put = []; t.host.deliver = (m) => put.push(m);
    t.host.hear('Ann', { t: 'pos', n: t.host.M.n, p: [t.host.now(), k.p.x + 6, k.p.z, k.p.y, 0, 0, 0, k.p.f, 0, 1, 0] }); assert.ok(put.some((m) => m.t === 'snap'), 'it hears where it is'); assert.ok(k.here);
    t.host.hear('Ann', { t: 'pos', n: t.host.M.n, p: pack(k.p, t.host.now()) }); assert.ok(!k.here, 'and has the reins again');
  } finally { t.end(); }
});
test('when the phone of the referee stands still for a moment, no elf runs for the others', () => {
  for (const ms of [1800, 2600, 3500, 6000]) { const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann'), b = phone(h, 'Bob'); t.on(5400 + 1500, () => { a(); b(); }); assert.ok(!h.men[0].here && !h.men[1].here); t.stall(ms); assert.ok(!h.men[0].here && !h.men[1].here, `they still run themselves after ${ms} ms`);
    t.on(2500, b); assert.ok(h.men[0].here || h.men[0].wet, 'whoever is really silent does get help');
  } finally { t.end(); } }
});
test('when the clock has been turned back after a standstill, the referee sees everybody run again at once', () => {
  for (const ms of [6000, 60000]) for (const first of [true, false]) { const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann'), b = phone(h, 'Bob'); t.on(5400 + 600, () => { a(); b(); }); const from = h.now(), q = { ...h.men[1].p }, say = (at, dx) => h.hear('Bob', { t: 'pos', n: h.M.n, p: pack({ ...q, x: q.x + dx }, at) }), late = () => say(from + Math.round((ms * TPS) / 1000), 0.1);
    t.sleep(ms); if (first) late(); h.tick(); if (!first) late(); assert.ok(h.now() < from + 60, 'what nobody saw has not happened'); t.sleep(66); h.tick(); say(h.now(), 0.3); assert.ok(Math.abs(h.men[1].p.x - q.x - 0.3) < 0.02, `after ${ms} ms, ${first ? 'before' : 'after'} the referee's turn: ${h.men[1].p.x - q.x}`);
  } finally { t.end(); } }
});
test('whoever opens the page again when it is all over gets to see the results', () => {
  const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); t.on(300000); assert.equal(h.phase, 'over'); const got = []; h.catchUp({ send: (m) => got.push(m) }); assert.equal(got[0].t, 'snap', 'a page that has just been opened shows nothing before it had one'); assert.equal(got[0].M.phase, 'over');
    const u = table([], { net: true, saved: JSON.parse(JSON.stringify({ set: h.set, roster: h.roster, ...h.keeps() })) }); try { assert.equal(u.host.phase, 'over'); const own = []; u.host.catchUp({ send: (m) => own.push(m) }); assert.equal(own[0].t, 'snap', 'the same for the host'); } finally { u.end(); }
  } finally { t.end(); }
});
test('what a phone stepped on and what the referee knows is the same ice', () => {
  const t = table(['Ann', 'Bob'], { net: true }), h = t.host; try {
    h.start(); const a = phone(h, 'Ann'), b = phone(h, 'Bob'), tile = h.M.spots[0], all = () => { a(); b(); }, n = h.M.n; t.on(3000, () => { h.hear('Ann', { t: 'here', n }); h.hear('Bob', { t: 'here', n }); }); assert.equal(h.phase, 'grid');
    h.hear('Ann', { t: 'step', n, l: [[tile, 1]] }); assert.equal(h.gone[tile], WHOLE, 'not before the start'); for (let k = 0; k < 90 && h.phase === 'grid'; k++) t.on(50); assert.equal(h.phase, 'play'); assert.ok(h.gone[tile] < 200, 'a clock that runs ahead does not save the first tile');
    // While the elf runs for her, her own steps do not count. Her phone is told what is true.
    t.on(1000, all); t.on(2500, b); assert.ok(h.men[0].here && !h.men[0].wet); const free = h.gone.findIndex((g, i) => g === WHOLE && i > 80); h.hear('Ann', { t: 'step', n, l: [[free, h.now()], [99999, 3], null] }); assert.equal(h.gone[free], WHOLE); t.on(50, b); assert.ok(add(t, 'ice').some((m) => m.l.some((v, k) => k % 2 === 0 && v === free && m.l[k + 1] === WHOLE)));
  } finally { t.end(); }
});
test('late arrivals play from the next round, and a reload starts the round again', () => {
  const t = table(['Ann', 'Bob'], { net: true }); let saved; try {
    t.host.start(); t.on(9000); t.host.late(t.host.add({ id: 'Zoe', name: 'Zoe', color: 3, hat: 1 })); t.on(200000, () => { if (t.host.M.r === 1 && !saved && t.host.phase === 'play') { const M = t.host.M; assert.equal(M.on.length, 3); assert.equal(M.players[2].name, 'Zoe'); saved = JSON.parse(JSON.stringify({ set: t.host.set, roster: t.host.roster, ...t.host.keeps() })); t.host.phase = 'over'; } }); assert.ok(saved);
  } finally { t.end(); }
  const u = table([], { net: true, saved: JSON.parse(JSON.stringify(saved)) }); try { assert.equal(u.host.phase, 'grid'); assert.equal(u.host.M.r, 1); assert.notEqual(u.host.M.n, saved.snap.M.n); assert.deepEqual(u.host.M.scores, saved.snap.M.scores); const w = u.host.word(); assert.equal(w.men.length, 3); u.on(200000); assert.equal(u.host.phase, 'over'); } finally { u.end(); }
});
test('on one phone the score card waits until somebody taps, and eight people play in two groups', () => {
  const names = ['a', 'b', 'c', 'd', 'e', 'f'], t = table(names, { set: { rounds: 1 } }); try { t.host.start(); t.on(120000); assert.equal(t.host.phase, 'card'); assert.equal(t.host.M.on.length, 3); const first = t.host.M.on.slice(); t.host.hear('a', { t: 'ready', n: t.host.M.n }); t.on(1000); assert.equal(t.host.M.h, 1); assert.ok(!t.host.M.on.some((i) => first.includes(i))); t.on(120000); assert.equal(t.host.phase, 'over'); } finally { t.end(); }
});
test('presents: cocoa makes quick, a feather makes light, and frost mends the ice; a snowball breaks it', () => {
  const t = table(['Ann', 'Bob', 'Cas'], { net: true, set: { lake: 'pond' } }); try {
    t.host.start(); for (const id of ['Ann', 'Bob', 'Cas']) t.host.hear(id, { t: 'here', n: t.host.M.n }); t.on(5300); const h = t.host, k = h.men[0], at = h.now(), mid = h.L.find(0, 0, 0); h.gifts.push({ id: 91, kind: 'cocoa', tile: 0, at, till: at + 999 }, { id: 92, kind: 'feather', tile: 0, at, till: at + 999 }, { id: 93, kind: 'frost', tile: mid, at, till: at + 999 }); k.here = false; for (let i = 0; i < 40; i++) h.gone[i] = 1; for (const id of [91, 92, 93, 93]) h.hear('Ann', { t: 'take', n: h.M.n, id }); assert.ok(k.p.fast > at && k.p.light > at); assert.equal(add(t, 'took').length, 3); assert.equal(h.gone[mid], WHOLE); assert.ok(h.gone[0] === 1);
    h.hear('Ann', { t: 'ball', n: h.M.n, tile: mid }); assert.equal(h.gone[mid], WHOLE, 'only from the water'); h.sink(0, at); h.hear('Ann', { t: 'ball', n: h.M.n, tile: mid }); assert.ok(h.gone[mid] < at + 120); h.gone[60] = WHOLE; h.hear('Ann', { t: 'ball', n: h.M.n, tile: 60 }); assert.equal(h.gone[60], WHOLE, 'not one after the other');
  } finally { t.end(); }
});
