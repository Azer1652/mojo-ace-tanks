// Yule Nukem: the map, walking and looking, the weapons, the toys, the elves and the referee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVEL as L, CELL } from '../js/yule/level.js';
import { fits, walk, ray, sees, paths, cellAt, floorAt, shut, RISE } from '../js/yule/world.js';
import { newToys, add, step, harm, splash, doors, along, grazes, KINDS, AIM, FUSE, BITE, STOMP, CRACK, BEAT } from '../js/yule/foes.js';
import { newHero, stepHero, fire, target, other, hurt, WIDE, RUN } from '../js/yule/hero.js';
import { ARMS, GOODS, take, wants, MOST } from '../js/yule/arms.js';
import { Yule, slim, thick, TRAPS } from '../js/yule/host.js';

const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const all = new Set(L.doors.map((d) => d.id)), none = new Set(), gold = L.doors.find((d) => d.kind === 'gold').id, start = { x: L.starts[0][0], y: L.starts[0][1] };
/** An empty workshop with only these toys: [kind, x, y] in squares. */
const only = (n, ...l) => { const W = newToys(L, n, 'lively', dice(1)); W.foes = []; for (const [k, x, y] of l) { const f = add(W, k, (x + 0.5) * CELL, (y + 0.5) * CELL, 0, 0); f.act = 'walk'; } return W; };
const man = (x, y, o) => ({ i: 0, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, z: 0, ok: true, ...o });

test('the map: everything can be reached, and the King only with the bauble', () => {
  const f = paths(L, [start], all), at = (t) => cellAt(L, t.x, t.y); assert.equal(L.starts.length, 8); for (const t of [...L.things, ...L.checks]) assert.ok(f[at(t)] < 255, JSON.stringify(t)); for (const [x, y] of L.starts) assert.ok(fits(L, x, y, 0, WIDE, none));
  const rest = new Set(all); rest.delete(gold); const g = paths(L, [start], rest), king = L.things.find((t) => t.kind === 'B'); assert.equal(g[at(king)], 255); for (const k of ['K', 'S', 'L']) assert.ok(g[at(L.things.find((t) => t.kind === k))] < 255, k);
  const plain = new Set(L.doors.filter((d) => d.kind === 'door').map((d) => d.id)), p = paths(L, [start], plain); assert.equal(L.doors.filter((d) => d.kind === 'secret').length, 2); assert.ok(L.things.some((t) => t.kind === '$' && p[at(t)] === 255), 'something is behind a secret wall'); for (const c of L.checks) assert.ok(c.id === L.checks.length - 1 || p[at(c)] < 255);
  for (const [k, list] of Object.entries(TRAPS)) for (const [kind, x, y] of list) { const i = y * L.w + x; assert.ok(f[i] < 255 && fits(L, (x + 0.5) * CELL, (y + 0.5) * CELL, L.floor[i], KINDS[kind].r, none), `whoever comes for ${k} has room to stand at ${x}, ${y}`); }
  for (let x = 0; x < L.w; x++) for (const y of [0, L.h - 1]) assert.ok(L.wall[y * L.w + x]); for (let y = 0; y < L.h; y++) for (const x of [0, L.w - 1]) assert.ok(L.wall[y * L.w + x]);
});
test('walking: along walls, up steps, off ledges, and never through anything', () => {
  const R = dice(5), h = newHero(start.x, start.y), seen = new Set(); let turn = 0;
  for (let k = 0; k < 60000; k++) { if (k % 40 === 0) turn = (R() - 0.5) * 0.3; if (k % 3000 === 0) { const c = L.checks[Math.floor(R() * L.checks.length)]; Object.assign(h, { x: c.x, y: c.y, z: 0 }); } h.a += turn; stepHero(L, h, 1, R() - 0.5, R() < 0.02 ? 0.1 : 1 / 60, all); const i = cellAt(L, h.x, h.y); seen.add(i); assert.ok(!shut(L, i, all) && !L.crate[i], `through a wall at ${h.x}, ${h.y}`); assert.ok(h.z >= L.floor[i] - 1e-6 || L.floor[i] - h.z <= RISE); assert.ok(fits(L, h.x, h.y, h.z, WIDE - 0.02, all)); }
  assert.ok(seen.size > 300, 'and gets about: ' + seen.size);
  const b = { x: 13.6 * CELL, y: 34.5 * CELL, z: 0, vz: 0 }; for (let k = 0; k < 200; k++) walk(L, b, -0.05, 0, 1 / 60, WIDE, all); assert.ok(b.z > 0.2 || b.x > 13 * CELL, 'too high for one step is a wall'); const up = { x: 9.3 * CELL, y: 34.5 * CELL, z: 0, vz: 0 }; for (let k = 0; k < 165; k++) walk(L, up, 0.05, 0, 1 / 60, WIDE, all); assert.ok(up.z > 0.9, 'up the stairs: ' + up.z);
});
test('looking: over crates, not through walls or closed doors', () => {
  const a = { x: 15.5 * CELL, y: 17.5 * CELL, z: 1.3 }, b = { x: 18.5 * CELL, y: 17.5 * CELL, z: 1.3 }; assert.ok(L.crate[cellAt(L, 16.5 * CELL, 17.5 * CELL)]); assert.ok(sees(L, a, b, none)); assert.ok(!sees(L, { ...a, z: 0.5 }, { ...b, z: 0.5 }, none));
  const D = L.doors.find((d) => d.kind === 'door'), [x, y] = D.cells[0], side = L.wall[y * L.w + x - 1] ? [0, 1] : [1, 0], p = { x: (x + 0.5 - side[0]) * CELL, y: (y + 0.5 - side[1]) * CELL, z: 1 }, q = { x: (x + 0.5 + side[0]) * CELL, y: (y + 0.5 + side[1]) * CELL, z: 1 }; assert.ok(!sees(L, p, q, none)); assert.ok(sees(L, p, q, all));
  const r = ray(L, start.x, start.y, 1, 1, 0, 0, 90, all); assert.ok(r.hit && L.wall[r.i] && floorAt(L, start.x + r.d - 0.01, start.y) === 0);
});
test('the weapons: what they do, what they eat, and what they do by themselves', () => {
  const h = newHero(19 * CELL, 43 * CELL, 0), W = only(1, ['s', 22, 42]); W.foes[0].y = h.y; const s = fire(L, h, W.foes, all, { dice: dice(3) }); assert.equal(s.arm, 'snow'); assert.equal(s.hits.get(W.foes[0]), ARMS.snow.hurt); assert.equal(fire(L, h, W.foes, all), null, 'not so fast'); h.wait = 0;
  const duck = only(1, ['d', 20, 42]).foes; duck[0].y = h.y; assert.ok(fire(L, h, duck, all, { dice: dice(3) }).p < -0.1, 'down at a duck, by itself'); h.wait = 0; const king = only(1, ['B', 22, 42]).foes; king[0].y = h.y; assert.ok(fire(L, h, king, all, { dice: dice(3) }).p > 0.1);
  h.a = 0.15; assert.equal(target(L, h, W.foes, all, false), null); assert.ok(target(L, h, W.foes, all, true), 'help looks further'); h.a = 0;
  assert.ok(take(h, 'S')); assert.deepEqual([h.arm, h.canes], ['cane', 10]); h.wait = 0; const near = only(1, ['j', 20, 42]).foes; near[0].y = h.y; assert.ok(fire(L, h, near, all, { dice: dice(3) }).hits.get(near[0]) > 60); h.canes = 0; h.wait = 0; assert.equal(fire(L, h, near, all).arm, 'snow', 'empty: the next one'); h.canes = 3; assert.equal(other(h), 'cane');
  h.ice = 2; h.wait = 0; h.arm = 'snow'; assert.ok(fire(L, h, W.foes, all).iced); assert.ok(h.wait < ARMS.snow.wait && h.ice === 1);
  assert.ok(!wants({ ...h, hp: 100 }, 'm')); h.hp = 40; h.wool = 30; assert.equal(hurt(h, 20), 10); assert.deepEqual([h.hp, h.wool], [30, 20]); take(h, 'h'); assert.equal(h.hp, 90); for (const k in GOODS) take(h, k); assert.ok(Object.keys(MOST).every((k) => h[k] <= MOST[k]));
  const a = slim(h, 7, 1, 0.1); assert.deepEqual(slim(thick(a), 7, 1, 0.1), a, 'there and back');
});
test('you can see everything a toy does coming', () => {
  assert.ok((AIM * BEAT) / 1.25 > 450 && FUSE * BEAT > 500 && BITE * BEAT >= 450 && STOMP * BEAT >= 1000 && CRACK * BEAT >= 800);
  let W = only(1, ['s', 20, 42]), ev = [], m = [man(14, 42)]; for (let k = 0; k < 400 && !ev.some((e) => e.e === 'shot'); k++) step(L, W, m, ev, dice(k)); const s = ev.find((e) => e.e === 'shot').s; assert.ok(W.foes[0].act === 'shoot'); let hit = false; for (let k = s.k; k < s.k + 60; k++) hit ||= grazes(s, k, k + 1, m[0]); assert.ok(hit, 'whoever stands still is hit'); hit = false; for (let k = s.k; k < s.k + 60; k++) hit ||= grazes(s, k, k + 1, { ...m[0], y: m[0].y + 1.2 }); assert.ok(!hit, 'one step aside is enough');
  W = only(1, ['d', 20, 42]); ev = []; let lit = 0; for (let k = 0; k < 400 && !ev.some((e) => e.e === 'bang'); k++) { step(L, W, m, ev, dice(k)); if (W.foes[0].act === 'fuse' && !lit) lit = k; } assert.ok(ev.some((e) => e.e === 'bite') && lit, 'a duck comes and goes bang'); W = only(1, ['j', 18, 42]); ev = []; for (let k = 0; k < 600 && !ev.some((e) => e.e === 'bite'); k++) step(L, W, m, ev, dice(k)); assert.ok(ev.some((e) => e.e === 'bite'), 'a jack reaches you');
  W = only(1, ['d', 20, 42], ['s', 21, 42], ['s', 27, 42]); ev = []; harm(L, W, W.foes[0], 99, 0, ev); assert.deepEqual(W.foes.map((f) => f.act), ['gone', 'gone', 'walk'], 'a duck takes its neighbour along'); assert.ok(W.foes[1].by[0] > 0, 'and that counts for you');
  W = only(1, ['s', 20, 42], ['s', 21, 42], ['s', 27, 42]); splash(L, W, 20.5 * CELL, 42.5 * CELL, 0.5, ...ARMS.pud.blast, 0, []); assert.deepEqual(W.foes.map((f) => f.act === 'gone'), [true, true, false]);
});
test('toys never walk through walls, and the King stays in his hall', () => {
  const R = dice(9), W = newToys(L, 4, 'wild', R), ev = [], h = newHero(start.x, start.y); W.open = [...all]; for (const f of W.foes) if (f.kind !== 'B') f.act = 'walk'; else f.act = 'roar';
  for (let k = 0; k < 6000; k++) { if (k % 500 === 0) { const c = k % 1000 ? L.checks[Math.floor(R() * 3)] : { x: 19 * CELL, y: 11.5 * CELL }; Object.assign(h, { x: c.x, y: c.y, z: 0 }); } step(L, W, [{ i: 0, x: h.x, y: h.y, z: 0, ok: true }], ev, R); for (const f of W.foes) { if (f.act === 'gone') continue; const i = cellAt(L, f.x, f.y); assert.ok(!shut(L, i, doors(W)) && !L.crate[i], `${f.kind} in a wall`); if (f.kind === 'B') assert.ok(f.y < 14 * CELL); } }
  assert.ok(ev.some((e) => e.e === 'shot' && e.s.what === 'nut') && ev.some((e) => e.e === 'boom'));
});

/** The referee with a clock of our own. people: ids; elves: how sharp. */
function night(people, elves = [], o = {}) {
  const real = Date.now, luck = Math.random; let now = 1e12; Date.now = () => now; Math.random = dice(o.seed || 7); const heard = [], net = o.net ? { broadcast() {}, close() {} } : null;
  const host = new Yule({ net, local: () => people.map((id) => ({ id })), solo: !net && people.length === 1, deliver: (m) => heard.push(m), settings: { game: 'yule', ...o.set }, demo: o.demo }); clearInterval(host.timer); host.save = () => {};
  for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !net || id === people[0] }); for (const l of elves) host.addBot(l);
  const me = (id, to = {}) => { const S = host.S, i = S.players.findIndex((p) => p.id === id), k = host.men[i], h = Object.assign({}, k.h, to); host.fromPlayer(id, { t: 'me', n: S.id, up: k.falls, l: slim(h) }); return host.men[i]; };
  return { host, heard, me, on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 50) { now += 50; host.tick(); if (fn) fn(now); } }, events: (e) => heard.filter((m) => m.t === 'ev').flatMap((m) => m.l).filter((x) => x.e === e), end() { Date.now = real; Math.random = luck; host.close(); } };
}
test('elves get to the end by themselves, alone and with eight', () => {
  for (const [elves, mood, from] of [[['easy'], 'gentle', 'yard'], [['normal'], 'lively', 'yard'], [['normal', 'easy', 'hard'], 'wild', 'yard'], [Array(8).fill('normal'), 'wild', 'yard'], [['easy'], 'lively', 'king']]) for (const seed of [1, 2, 3]) {
    const e = night([], elves, { demo: true, seed, set: { mood, from } }); try { e.host.start(); e.on(15 * 60e3); assert.equal(e.host.phase, 'over', `${elves} ${mood} ${from} ${seed}`); const m = e.heard.find((q) => q.t === 'over'); assert.equal(m.rank.length, elves.length); assert.ok(m.men[m.rank[0]].pts > 100); } finally { e.end(); }
  }
});
test('knocked over: alone back to the checkpoint, with friends they help you up', () => {
  let e = night(['Tom']); try {
    e.host.start(); e.host.fromPlayer('Tom', { t: 'here', n: e.host.S.id }); e.on(6000, () => e.me('Tom')); assert.equal(e.host.phase, 'play'); const c = L.checks[1]; e.me('Tom', { x: c.x, y: c.y }); e.on(200, () => e.me('Tom')); assert.equal(e.host.check, 1); e.me('Tom', { x: c.x + 9, y: c.y - 6, hp: 0 }); const k = e.host.men[0]; assert.ok(k.down); e.on(2000); assert.ok(k.down); e.on(2500); assert.ok(!k.down); assert.ok(Math.hypot(k.h.x - c.x, k.h.y - c.y) < 1.5 && k.h.hp === 100); assert.equal(k.falls, 1);
    e.host.fromPlayer('Tom', { t: 'me', n: e.host.S.id, up: 0, l: slim({ ...k.h, hp: 0 }) }); assert.ok(!k.down, 'old news from before the fall counts for nothing');
  } finally { e.end(); }
  e = night(['Tom', 'Lotte'], [], { net: true }); try {
    e.host.start(); e.on(20000, () => { e.me('Tom'); e.me('Lotte'); }); assert.equal(e.host.phase, 'play'); const [a, b] = e.host.men; e.me('Tom', { hp: 0 }); assert.ok(a.down); e.me('Lotte', { x: a.h.x + 9 }); e.on(3000, () => e.me('Lotte')); assert.ok(a.down, 'too far away'); e.me('Lotte', { x: a.h.x + 1, y: a.h.y }); e.on(1800, () => e.me('Lotte')); assert.ok(!a.down && a.h.hp === 50); assert.equal(b.saves, 1);
    e.on(9000, () => e.me('Lotte')); assert.ok(a.away && !b.away, 'a phone that says nothing is left alone'); e.me('Tom'); assert.ok(!a.away);
  } finally { e.end(); }
});
test('everybody finds their own things, but there is one bauble, and it wakes the storeroom', () => {
  const e = night(['Tom', 'Lotte'], [], { net: true }), { host } = e; try {
    host.start(); e.on(20000, () => { e.me('Tom'); e.me('Lotte'); }); const id = (k) => L.things.find((t) => t.kind === k).id, say = (who, k) => host.fromPlayer(who, { t: 'take', n: host.S.id, k }); say('Tom', id('$')); say('Lotte', id('$')); say('Tom', id('$')); assert.deepEqual(host.men.map((k) => k.gifts), [1, 1]);
    const n = host.W.foes.length, door = L.doors[gold].cells[0], front = { x: (door[0] + 0.5) * CELL, y: (door[1] + 1.5) * CELL }; e.me('Tom', front); e.on(500, () => { e.me('Tom'); e.me('Lotte'); }); assert.equal(e.events('locked').length, 1); assert.ok(!host.W.open.includes(gold)); say('Lotte', id('K')); say('Tom', id('K')); assert.ok(host.gold && host.W.foes.length > n); assert.equal(e.events('took').filter((x) => x.k === id('K')).length, 1); e.on(300, () => { e.me('Tom'); e.me('Lotte'); }); assert.ok(host.W.open.includes(gold)); assert.notEqual(host.W.foes.find((f) => f.kind === 'B').act, 'sleep');
    host.add({ id: 'Wim', name: 'Wim', color: 3 }); host.late(host.roster.at(-1)); assert.equal(host.men.length, 3, 'somebody comes in halfway'); assert.ok(e.heard.at(-1).men.length === 3); e.me('Wim'); const king = host.W.foes.find((f) => f.kind === 'B'); for (let k = 0; k < 90 && host.phase === 'play'; k++) host.fromPlayer('Wim', { t: 'hits', n: host.S.id, l: [[king.id, 200]] }); e.on(50, () => e.me('Wim')); assert.equal(host.phase, 'won'); e.on(9000); assert.equal(host.phase, 'over'); assert.equal(e.heard.find((m) => m.t === 'over').rank[0], 2);
  } finally { e.end(); }
});
test('one phone for all: whoever falls hands it on, and the next one carries on', () => {
  const e = night(['Tom', 'Lotte']), { host } = e; try {
    host.start(); assert.equal(host.phase, 'pass'); e.on(3000); assert.equal(host.phase, 'pass', 'nobody is hurried'); const go = (who) => { host.fromPlayer(who, { t: 'ready', n: host.S.id }); e.on(3600, () => e.me(who)); assert.equal(host.phase, 'play'); }; go('Tom'); assert.ok(host.men[1].out); e.me('Tom', { canes: 9, have: { snow: true, cane: true, pud: false }, arm: 'cane' }); const k = host.W.k; e.me('Tom', { hp: 0 }); e.on(2500); assert.equal(host.phase, 'pass'); assert.ok(host.men[0].out && !host.men[1].out); assert.deepEqual([host.men[1].h.canes, host.men[1].h.arm, host.men[1].h.hp], [9, 'cane', 100]); const still = host.W.k; e.on(5000); assert.equal(host.W.k, still, 'the workshop waits'); assert.ok(still > k); go('Lotte');
    e.on(110000, () => { const m = host.men[1]; if (host.phase === 'play') e.me('Lotte', { hp: 80 }); if (m.down) host.up(1); }); assert.equal(host.phase, 'pass', 'time is up'); assert.equal(host.S.heats[host.turn], 'Tom'); assert.equal(host.men[0].h.hp, 80);
  } finally { e.end(); }
});
test('a night survives a reload of the phone that runs it', () => {
  const e = night(['Tom'], ['normal']); let again; try {
    e.host.start(); e.host.fromPlayer('Tom', { t: 'here', n: e.host.S.id }); e.on(25000, () => e.me('Tom')); assert.equal(e.host.phase, 'play'); const saved = JSON.parse(JSON.stringify({ set: e.host.set, roster: e.host.roster, ...e.host.keeps() })); assert.ok(JSON.stringify(saved).length < 60000); again = new Yule({ local: () => [{ id: 'Tom' }], solo: true, deliver() {}, saved }); clearInterval(again.timer); again.save = () => {}; assert.equal(again.phase, 'grid'); assert.equal(again.W.k, e.host.W.k); assert.deepEqual(again.men.map((k) => k.pts), e.host.men.map((k) => k.pts)); const k = again.W.k; e.host.phase = 'over'; for (let t = 0; t < 9000; t += 50) { e.on(0); const n = Date.now() + 50; Date.now = () => n; again.fromPlayer('Tom', { t: 'me', n: again.S.id, up: again.men[0].falls, l: slim(again.men[0].h) }); again.tick(); } assert.equal(again.phase, 'play'); assert.ok(again.W.k > k + 40 && again.W.k < k + 100);
  } finally { e.end(); if (again) again.close(); }
});
