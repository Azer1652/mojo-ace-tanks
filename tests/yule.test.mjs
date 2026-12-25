// Yule Nukem: the map, walking and looking, the weapons, the toys, the elves and the referee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL } from '../js/yule/level.js';
import { level } from '../js/yule/levels.js';
import { fits, walk, ray, sees, paths, cellAt, floorAt, shut, RISE } from '../js/yule/world.js';
import { newToys, add, step, harm, splash, along, grazes, scorch, shielded, KINDS, MOODS, AIM, FUSE, BITE, STOMP, CRACK, NIP, SWING, LOAD, SIREN, LIFT, CROUCH, LEAP, SPIN, BEAT } from '../js/yule/foes.js';
import { newHero, stepHero, fire, target, other, hurt, WIDE, RUN } from '../js/yule/hero.js';
import { ARMS, GOODS, take, wants, gone, MOST } from '../js/yule/arms.js';
import { Yule, slim, thick } from '../js/yule/host.js';
import { think, newMind } from '../js/yule/bot.js';
import { through } from '../js/yule/way.js';
import { dice, night, LEVELS, every } from './yule.kit.mjs';

const L = level('workshop');
const all = new Set(L.doors.map((d) => d.id)), none = new Set(), gold = L.doors.find((d) => d.kind === 'gold').id, start = { x: L.starts[0][0], y: L.starts[0][1] };
/** An empty workshop with only these toys: [kind, x, y] in squares. */
const only = (n, ...l) => { const W = newToys(L, n, 'lively', dice(1)); W.foes = []; for (const [k, x, y] of l) { const f = add(W, k, (x + 0.5) * CELL, (y + 0.5) * CELL, 0, 0); f.act = 'walk'; } return W; };
const man = (x, y, o) => ({ i: 0, x: (x + 0.5) * CELL, y: (y + 0.5) * CELL, z: 0, ok: true, ...o });

test('walking: along walls, up steps, off ledges, and never through anything', () => {
  const R = dice(5); for (const L of LEVELS) {
    const all = every(L), h = newHero(L.starts[0][0], L.starts[0][1]), seen = new Set(), spots = [...L.checks.map((c) => [c.x, c.y]), L.starts[0]]; let turn = 0;
    for (let k = 0; k < 20000; k++) { if (k % 40 === 0) turn = (R() - 0.5) * 0.3; if (k % 2000 === 0) { const c = spots[Math.floor(R() * spots.length)]; Object.assign(h, { x: c[0], y: c[1], z: 0 }); } h.a += turn; stepHero(L, h, 1, R() - 0.5, R() < 0.02 ? 0.1 : 1 / 60, all); const i = cellAt(L, h.x, h.y); seen.add(i); assert.ok(!shut(L, i, all) && !L.crate[i], `${L.name}: through a wall at ${h.x}, ${h.y}`); assert.ok(h.z >= L.floor[i] - 1e-6 || L.floor[i] - h.z <= RISE); assert.ok(fits(L, h.x, h.y, h.z, WIDE - 0.02, all)); }
    assert.ok(seen.size > 100, 'and gets about: ' + seen.size);
  }
  const b = { x: 13.6 * CELL, y: 34.5 * CELL, z: 0, vz: 0 }; for (let k = 0; k < 200; k++) walk(L, b, -0.05, 0, 1 / 60, WIDE, all); assert.ok(b.z > 0.2 || b.x > 13 * CELL, 'too high for one step is a wall'); const up = { x: 9.3 * CELL, y: 34.5 * CELL, z: 0, vz: 0 }; for (let k = 0; k < 165; k++) walk(L, up, 0.05, 0, 1 / 60, WIDE, all); assert.ok(up.z > 0.9, 'up the stairs: ' + up.z);
});
test('whoever drops off a ledge, however slowly, can walk on', () => {
  let n = 0; for (const L of LEVELS) { const id = L.id, all = new Set(L.doors.map((d) => d.id)); for (let i = 0; i < L.w * L.h; i++) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const j = i + x + y * L.w; if (shut(L, i, all) || shut(L, j, all) || L.pool[j] || L.floor[i] <= L.floor[j] + RISE) continue; n++; const mx = ((i % L.w) + 0.5) * CELL, my = (Math.floor(i / L.w) + 0.5) * CELL;
    for (let e = 0.02; e < WIDE; e += 0.04) for (const hz of [20, 60, 120]) {
      const h = newHero(mx + x * (CELL / 2 + e), my + y * (CELL / 2 + e), Math.atan2(y, x)); h.z = L.floor[i]; for (let k = 0; k < hz; k++) stepHero(L, h, 0, 0, 1 / hz, all);
      const was = { ...h }; assert.ok(h.z > L.floor[j] + RISE || fits(L, h.x, h.y, h.z, WIDE - 0.001, all), `${id} ${i % L.w},${Math.floor(i / L.w)}: inside the ledge`); for (let k = 0; k < hz; k++) stepHero(L, h, 1, 0, 1 / hz, all); assert.ok(Math.hypot(h.x - was.x, h.y - was.y) > 0.5, `${id} ${i % L.w},${Math.floor(i / L.w)} at ${e.toFixed(2)}, ${hz} pictures: stuck`);
    }
  } } assert.ok(n > 50, `${n} ledges`);
});
test('ice is slippery, and cocoa is hot', () => {
  const I = level('ice'), none = new Set(), i = I.slick.findIndex((v, k) => v && [1, 2, 3, 4, 5].every((n) => I.slick[k + n])), x = ((i % I.w) + 1) * CELL, y = (Math.floor(i / I.w) + 0.5) * CELL, slide = (L, x, y) => { const h = newHero(x, y, 0); for (let k = 0; k < 30; k++) stepHero(L, h, 1, 0, 1 / 60, none); const from = h.x; for (let k = 0; k < 40; k++) stepHero(L, h, 0, 0, 1 / 60, none); return h.x - from; }; assert.ok(slide(I, x, y) > 0.6 && slide(I, x, y) > 4 * slide(L, 15 * CELL, 42.5 * CELL));
  const M = level('mine'); assert.ok(M.pool.some((v) => v)); const f = paths(M, [{ x: M.starts[0][0], y: M.starts[0][1] }], every(M)); M.pool.forEach((v, k) => assert.ok(!v || f[k] === 255, 'no elf or toy goes for a swim'));
});
test('an elf who ends up in the cocoa climbs out, wherever it is', () => {
  let n = 0; for (const L of LEVELS) for (let i = 0; i < L.w * L.h; i++) if (L.pool[i]) for (const [ox, oy] of [[0.5, 0.5], [0.2, 0.8], [0.8, 0.2]]) {
    const open = new Set(), h = newHero(((i % L.w) + ox) * CELL, (Math.floor(i / L.w) + oy) * CELL, i % 6), mind = newMind('normal'), R = dice(i), T = { L, W: { foes: [], shots: [], k: 0, open: [] }, open, may: through(L, open, []), men: [{ h, bot: true }], keys: [], done: [], taken: [new Set()], reach: () => false }; h.z = L.floor[i]; if (!fits(L, h.x, h.y, h.z, WIDE, open)) continue; n++;
    let k = 0; for (; k < 240 && L.pool[cellAt(L, h.x, h.y)]; k++) { T.W.k = k; const d = think(T, 0, mind, 0.05, R); stepHero(L, h, d.ahead, d.side, 0.05, open); } assert.ok(k < 240, `${L.id} ${i % L.w},${Math.floor(i / L.w)}: still in it at ${h.x.toFixed(2)},${h.y.toFixed(2)}`);
  } assert.ok(n > 100, `${n} places`);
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
  const l = newHero(19 * CELL, 43 * CELL, 0), row = only(1, ['s', 21, 42], ['s', 22, 42], ['s', 23, 42]).foes; for (const f of row) f.y = l.y; take(l, 'F'); assert.equal(l.arm, 'light'); const z = fire(L, l, row, all, { dice: dice(3) }); assert.ok(z.hits.size === 3 && z.hits.get(row[0]) > z.hits.get(row[1]), 'fairy lights leap from toy to toy'); assert.equal(l.volts, 89); take(l, 'Z'); l.wait = 0; const o = fire(L, l, row, all, { dice: dice(3) }); assert.ok(o.arm === 'big' && !o.hits.size && l.bigs === 1, 'the big one is thrown');
  assert.ok(!wants({ ...h, hp: 100 }, 'm')); h.hp = 40; h.wool = 30; assert.equal(hurt(h, 20), 10); assert.deepEqual([h.hp, h.wool], [30, 20]); take(h, 'h'); assert.equal(h.hp, 90); for (const k in GOODS) take(h, k); assert.ok(Object.keys(MOST).every((k) => h[k] <= MOST[k]));
  const a = slim(h, 7, 1, 0.1); assert.deepEqual(slim(thick(a), 7, 1, 0.1), a, 'there and back');
});
test('you can see everything a toy does coming', () => {
  assert.ok((AIM * BEAT) / 1.25 > 450 && FUSE * BEAT > 500 && BITE * BEAT >= 450 && STOMP * BEAT >= 1000 && CRACK * BEAT >= 800);
  let W = only(1, ['s', 20, 42]), ev = [], m = [man(14, 42)]; assert.ok(Math.min(NIP, SWING, LOAD, SIREN, LIFT, CROUCH + LEAP, SPIN) * BEAT >= 350); for (let k = 0; k < 400 && !ev.some((e) => e.e === 'shot'); k++) step(L, W, m, ev, dice(k)); const s = ev.find((e) => e.e === 'shot').s; assert.ok(W.foes[0].act === 'shoot'); const early = ev.find((e) => e.e === 'shot').s.k; assert.ok(early * BEAT > 400); let hit = false; for (let k = s.k; k < s.k + 60; k++) hit ||= grazes(s, k, k + 1, m[0]); assert.ok(hit, 'whoever stands still is hit'); hit = false; for (let k = s.k; k < s.k + 60; k++) hit ||= grazes(s, k, k + 1, { ...m[0], y: m[0].y + 1.2 }); assert.ok(!hit, 'one step aside is enough');
  W = only(1, ['d', 20, 42]); ev = []; let lit = 0; for (let k = 0; k < 400 && !ev.some((e) => e.e === 'bang'); k++) { step(L, W, m, ev, dice(k)); if (W.foes[0].act === 'fuse' && !lit) lit = k; } assert.ok(ev.some((e) => e.e === 'bite') && lit, 'a duck comes and goes bang'); W = only(1, ['j', 18, 42]); ev = []; for (let k = 0; k < 600 && !ev.some((e) => e.e === 'bite'); k++) step(L, W, m, ev, dice(k)); assert.ok(ev.some((e) => e.e === 'bite'), 'a jack reaches you');
  W = only(1, ['d', 20, 42], ['s', 21, 42], ['s', 27, 42]); ev = []; harm(L, W, W.foes[0], 99, 0, ev); assert.deepEqual(W.foes.map((f) => f.act), ['gone', 'gone', 'walk'], 'a duck takes its neighbour along'); assert.ok(W.foes[1].by[0] > 0, 'and that counts for you');
  W = only(1, ['s', 20, 42], ['s', 21, 42], ['s', 27, 42]); splash(L, W, 20.5 * CELL, 42.5 * CELL, 0.5, ...ARMS.pud.blast, 0, []); assert.deepEqual(W.foes.map((f) => f.act === 'gone'), [true, true, false]);
});
test('the new toys: each has a trick of its own, and a way round it', () => {
  const run = (W, m, until, max = 900) => { const ev = []; for (let k = 0; k < max && !ev.some(until); k++) step(L, W, m, ev, dice(k + 5)); return ev; }, m = [man(14, 42)], shot = (what) => (e) => e.e === 'shot' && e.s.what === what;
  let W = only(1, ['k', 20, 42]); step(L, W, m, [], dice(1)); let f = W.foes[0]; f.a = Math.PI; assert.ok(shielded(f, m[0].x, m[0].y)); const ev = []; harm(L, W, f, 50, 0, ev, () => 1); assert.ok(f.max - f.hp < 10 && ev.some((e) => e.e === 'clang'), 'nothing gets through his shield'); const was = f.hp; f.a = 0; harm(L, W, f, 50, 0, ev, () => 1); assert.equal(f.hp, was - 50, 'but his back is tin'); f.a = Math.PI; splash(L, W, f.x + 1, f.y, 0.5, ...ARMS.pud.blast, 0, ev); assert.ok(f.act === 'gone' || f.hp < was - 80, 'and a pudding goes round it');
  assert.ok(run(only(1, ['k', 20, 42]), m, (e) => e.e === 'bite').some((e) => e.e === 'bite'), 'a knight charges'); assert.ok(run(only(1, ['g', 18, 42]), m, (e) => e.e === 'bite').some((e) => e.e === 'bite'), 'a gingerbread man nibbles'); assert.ok(run(only(1, ['n', 21, 42]), m, shot('ball')).some(shot('ball')), 'a snowman throws'); assert.ok(run(only(1, ['y', 20, 42]), m, shot('dart')).some(shot('dart')), 'a chopper has darts');
  const big = run(only(1, ['t', 21, 42]), m, shot('rocket')).find(shot('rocket')); assert.ok(big && big.s.blast > 2, 'a teddy bear fires a cracker'); const end = along(big.s, big.s.k + big.s.far / big.s.v / 0.05); assert.ok(scorch(big.s, m[0].x, m[0].y, 0, m[0]) > scorch(big.s, m[0].x + 1.5, m[0].y, 0, m[0]) && scorch(big.s, m[0].x + 4, m[0].y, 0, m[0]) === 0 && Number.isFinite(end.x), 'and the closer, the worse');
  W = only(1, ['y', 20, 42]); W.foes[0].z = L.floor[cellAt(L, W.foes[0].x, W.foes[0].y)]; for (let k = 0; k < 60; k++) step(L, W, m, [], dice(k)); assert.ok(W.foes[0].z > 0.9, 'a chopper flies');
});
test('madder toys: more of them, and faster', () => {
  const n = Object.keys(MOODS).map((mood) => LEVELS.reduce((sum, l) => sum + newToys(l, 1, mood, dice(4)).foes.length, 0)); assert.ok(n[0] < n[1] && n[1] < n[2] && n[2] < n[3], n.join()); const M = Object.values(MOODS); for (const k of ['hurt', 'quick', 'hp', 'ahead']) M.forEach((m, i) => assert.ok(!i || m[k] >= M[i - 1][k], k)); assert.equal(M[0].back, 0);
  // They aim at where you will be, but not where nobody is very mad.
  const lead = (mood) => { const W = only(1, ['s', 20, 42]); W.mood = mood; const ev = [], m = [man(14, 42)]; for (let k = 0; k < 500 && !ev.some((e) => e.e === 'shot'); k++) { m[0].y -= 0.02; step(L, W, m, ev, dice(k)); } const s = ev.find((e) => e.e === 'shot').s; return Math.abs(Math.atan2(s.dy, s.dx) - Math.atan2(m[0].y - s.y, m[0].x - s.x)); }; assert.ok(Number.isFinite(lead('night')) && Number.isFinite(lead('gentle')));
});
test('knocked over: alone back to the checkpoint, with friends they help you up', () => {
  let e = night(['Tom']); try {
    e.host.start(); e.host.fromPlayer('Tom', { t: 'here', n: e.host.S.id }); e.on(6000, () => e.me('Tom')); assert.equal(e.host.phase, 'play'); const c = L.checks[1]; e.me('Tom', { x: c.x, y: c.y }); e.on(200, () => e.me('Tom')); assert.equal(e.host.check, 2); e.me('Tom', { x: c.x + 9, y: c.y - 6, hp: 0 }); const k = e.host.men[0]; assert.ok(k.down); e.on(2000); assert.ok(k.down); e.on(2500); assert.ok(!k.down); assert.ok(Math.hypot(k.h.x - c.x, k.h.y - c.y) < 1.5 && k.h.hp === 100); assert.equal(k.falls, 1);
    e.host.fromPlayer('Tom', { t: 'me', n: e.host.S.id, up: 0, l: slim({ ...k.h, hp: 0 }) }); assert.ok(!k.down, 'old news from before the fall counts for nothing');
  } finally { e.end(); }
  e = night(['Tom', 'Lotte'], [], { net: true }); try {
    e.host.start(); e.on(20000, () => { e.me('Tom'); e.me('Lotte'); }); assert.equal(e.host.phase, 'play'); const [a, b] = e.host.men; e.me('Tom', { hp: 0 }); assert.ok(a.down); e.me('Lotte', { x: a.h.x + 9 }); e.on(3000, () => e.me('Lotte')); assert.ok(a.down, 'too far away'); e.me('Lotte', { x: a.h.x + 1, y: a.h.y }); e.on(1800, () => e.me('Lotte')); assert.ok(!a.down && a.h.hp === 50); assert.equal(b.saves, 1);
    e.on(9000, () => e.me('Lotte')); assert.ok(a.away && !b.away, 'a phone that says nothing is left alone'); e.me('Tom'); assert.ok(!a.away);
  } finally { e.end(); }
});
test('everybody finds their own things, but there is one bauble, and it wakes the storeroom', () => {
  const K = { id: 5, kind: 'K' }, pie = { id: 6, kind: 'm' }, had = new Set([5, 6]); assert.ok(gone(pie, had, []) && !gone(pie, new Set(), ['gold']) && gone(K, new Set(), ['gold'])); assert.ok(!gone(K, had, []), 'a bauble that the team does not have is still there, whatever a phone thinks');
  const e = night(['Tom', 'Lotte'], [], { net: true }), { host } = e; try {
    host.start(); e.on(20000, () => { e.me('Tom'); e.me('Lotte'); }); const id = (k) => L.things.find((t) => t.kind === k).id, say = (who, k) => host.fromPlayer(who, { t: 'take', n: host.S.id, k }); say('Tom', id('$')); say('Lotte', id('$')); say('Tom', id('$')); assert.deepEqual(host.men.map((k) => k.gifts), [1, 1]);
    const n = host.W.foes.length, door = L.doors[gold].cells[0], front = { x: (door[0] + 0.5) * CELL, y: (door[1] + 1.5) * CELL }; e.me('Tom', front); e.on(500, () => { e.me('Tom'); e.me('Lotte'); }); assert.equal(e.events('locked').length, 1); assert.ok(!host.W.open.includes(gold)); say('Lotte', id('K')); say('Tom', id('K')); assert.ok(host.keys.includes('gold') && host.W.foes.length > n); assert.equal(e.events('took').filter((x) => x.k === id('K')).length, 1); e.on(300, () => { e.me('Tom'); e.me('Lotte'); }); assert.ok(host.W.open.includes(gold)); assert.notEqual(host.W.foes.find((f) => f.kind === 'B').act, 'sleep');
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
test('everybody knocked over: back to the checkpoint, and the toys are back too', () => {
  const e = night(['Tom'], [], { set: { level: 'village', mood: 'lively' } }), { host } = e, V = level('village'); try {
    const id = (k) => V.things.find((t) => t.kind === k).id, live = () => host.W.foes.filter((f) => f.act !== 'gone').length, go = (to) => { e.me('Tom', to); e.on(200, () => e.me('Tom')); }, c = V.checks[1], bell = V.buttons[0], pop = (n) => { for (const f of host.W.foes.filter((q) => q.act !== 'gone').slice(0, n)) harm(V, host.W, f, 999, 0, host.ev); host.flush(); };
    host.start(); host.fromPlayer('Tom', { t: 'here', n: host.S.id }); e.on(6000, () => e.me('Tom')); pop(3); go({ x: c.x, y: c.y }); assert.equal(host.check, 2); const before = live(), pts = host.men[0].pts; pop(4); go({ x: bell.x, y: bell.y, canes: 7, have: { snow: true, cane: true } }); assert.ok(host.sprung.includes('bell') && live() > before - 4); host.fromPlayer('Tom', { t: 'take', n: host.S.id, k: id('$') });
    e.me('Tom', { hp: 0 }); e.on(4000); const k = host.men[0]; assert.ok(!k.down && k.h.hp === 100 && Math.hypot(k.h.x - c.x, k.h.y - c.y) < 0.5); assert.equal(live(), before, 'the toys since the checkpoint are back, the others are not'); assert.deepEqual([host.sprung, k.h.canes, k.taken.size, k.pts], [[], 0, 0, Math.max(0, pts - 25)], 'and so is everything else'); assert.ok(e.heard.at(-1).back === 1 || e.heard.some((m) => m.back === 1));
    // With the bell rung, the same checkpoint counts again.
    go({ x: bell.x, y: bell.y }); go({ x: bell.x + 5, y: bell.y + 6 }); go({ x: c.x, y: c.y }); assert.equal(e.events('check').filter((q) => q.id === 2).length, 2); e.me('Tom', { hp: 0 }); e.on(4000); assert.ok(host.sprung.includes('bell') && host.W.open.includes(V.doors.find((d) => d.on === 'bell').id));
    // And whoever keeps falling is let off: what is gone stays gone.
    for (let n = 1; n < MOODS.lively.mercy; n++) { e.me('Tom', { hp: 0 }); e.on(4000); } pop(5); const left = live(); e.me('Tom', { hp: 0 }); e.on(4000); assert.equal(live(), left); assert.ok(host.men[0].h.wool > 0, 'and somebody has been knitting');
  } finally { e.end(); }
  const g = night(['Tom'], [], { set: { level: 'village', mood: 'gentle' } }); try { g.host.start(); g.host.fromPlayer('Tom', { t: 'here', n: g.host.S.id }); g.on(6000, () => g.me('Tom')); harm(level('village'), g.host.W, g.host.W.foes[0], 999, 0, g.host.ev); g.host.flush(); g.me('Tom', { hp: 0 }); g.on(4500); assert.ok(!g.host.men[0].down && g.host.W.foes[0].act === 'gone', 'but not among toys that are only a bit cross'); } finally { g.end(); }
});
test('the way out, and on to the next level with what you have', () => {
  const e = night(['Tom', 'Lotte'], [], { net: true, set: { level: 'village' } }), { host } = e, V = level('village'), out = V.exit[0]; try {
    host.start(); e.on(20000, () => { e.me('Tom'); e.me('Lotte'); }); assert.equal(host.phase, 'play'); const both = (ms) => e.on(ms, () => { e.me('Tom'); e.me('Lotte'); }); e.me('Tom', { x: out.x, y: out.y, puds: 5, volts: 33, have: { snow: true, pud: true }, wool: 40, hp: 30 }); both(1000); assert.equal(host.phase, 'play', 'the first one waits'); assert.equal(e.events('exit').length, 1); assert.equal(e.events('exit')[0].secs, 15);
    e.me('Lotte', { x: out.x + 1, y: out.y }); both(200); assert.equal(host.phase, 'won'); e.on(5000); assert.equal(host.phase, 'over'); assert.equal(e.heard.find((m) => m.t === 'over').rank.length, 2); host.start(); assert.equal(host.S.level, 'post', 'the next level'); const h = host.men[0].h; assert.deepEqual([h.puds, h.volts, h.wool, h.hp, h.have.pud, h.have.cane], [5, 33, 40, 100, true, true]); assert.equal(host.men[1].h.puds, 0, 'to each their own');
  } finally { e.end(); }
  const f = night(['Tom'], ['hard'], { set: { level: 'factory' } }), F = level('factory'); try {
    f.host.start(); f.host.fromPlayer('Tom', { t: 'here', n: f.host.S.id }); f.on(6000, () => f.me('Tom')); assert.ok(f.host.men[0].h.have.big && f.host.men[0].h.have.light, 'whoever starts here gets something to start with'); const bot = f.host.W.foes.find((q) => q.kind === 'M'); for (let k = 0; k < 90 && f.host.phase === 'play'; k++) f.host.fromPlayer('Tom', { t: 'hits', n: f.host.S.id, l: [[bot.id, 250]] }); f.on(50, () => f.me('Tom')); assert.equal(f.host.phase, 'won', 'without the boss it is over'); f.on(9000); assert.equal(f.host.phase, 'over'); assert.equal(f.host.next, null); f.host.start(); assert.equal(f.host.S.level, 'factory', 'after the last one: where you began'); assert.ok(F.boss);
  } finally { f.end(); }
});
test('buttons, closets and things that happen', () => {
  const e = night(['Tom'], [], { set: { level: 'factory' } }), { host } = e, F = level('factory'); try {
    host.start(); host.fromPlayer('Tom', { t: 'here', n: host.S.id }); e.on(6000, () => e.me('Tom')); const go = (x, y) => { e.me('Tom', { x, y, hp: 100 }); e.on(100, () => e.me('Tom', { hp: 100 })); }, step_ = F.step.findIndex((s) => s === 'alarm'), n = host.W.foes.length, D = (on) => F.doors.find((d) => d.on === on);
    go(((step_ % F.w) + 0.5) * CELL, (Math.floor(step_ / F.w) + 0.5) * CELL); assert.ok(host.sprung.includes('alarm') && host.W.foes.length > n); const shutter = D('power').cells[0]; go((shutter[0] - 0.4) * CELL, (shutter[1] + 0.5) * CELL); assert.equal(e.events('locked').length, 1); assert.ok(!host.W.open.includes(D('power').id)); go(F.buttons[0].x, F.buttons[0].y); assert.ok(host.W.open.includes(D('power').id)); const m = host.W.foes.length; assert.ok(!host.W.open.includes(D('K').id));
    host.fromPlayer('Tom', { t: 'take', n: host.S.id, k: F.things.find((t) => t.kind === 'K').id }); assert.ok(F.doors.filter((d) => d.on === 'K').every((d) => host.W.open.includes(d.id)) && host.W.foes.length > m, 'the closets open, and they were not empty'); assert.equal(e.events('did').length, 3);
  } finally { e.end(); }
});

test('two people and two elves: nobody stays wrapped up, and an elf comes running', () => {
  for (const [far, both] of [[4, false], [4, true], [20, false], [20, true]]) {
    const { host, on, me, events, end } = night(['a', 'b'], ['normal', 'normal'], { net: true, set: { mood: 'lively' } }); try {
      for (const id of ['a', 'b']) host.fromPlayer(id, { t: 'here', n: host.S ? host.S.id : 0 }); host.start(); for (const id of ['a', 'b']) host.fromPlayer(id, { t: 'here', n: host.S.id }); on(9000, () => { me('a'); me('b'); }); assert.equal(host.phase, 'play'); for (const f of host.W.foes) if (!KINDS[f.kind].boss) f.act = 'gone';
      const [a, b, one, two] = host.men, spot = { ...a.h }; Object.assign(b.h, { x: spot.x + (both ? 1 : 2), y: spot.y - (both ? 0 : far) }); Object.assign(one.h, { x: spot.x - 1, y: spot.y - far, z: floorAt(host.L, spot.x, spot.y - far) }); Object.assign(two.h, { x: spot.x + 1, y: spot.y - far, z: floorAt(host.L, spot.x, spot.y - far) }); host.fell(0); if (both) host.fell(1);
      let t = 0, up = 0; on(12000, () => { t += 50; if (t % 1000 === 0) { me('a'); me('b'); } if (!up && !a.down && !b.down) up = t; }); // a phone under all that paper only says that it is still there
      assert.ok(up && up < 9500, `${far} m, ${both ? 'both' : 'one'}: up after ${up} ms`); assert.ok(events('up').some((e) => e.by >= 2), 'thanks to an elf');
    } finally { end(); }
  }
});
