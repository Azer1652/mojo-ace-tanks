// The rules of mini golf, without a screen: every hole can be played, no ball
// ever escapes or rolls forever, and the referee keeps its head.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOLES, hole, draw } from '../js/golf/courses.js';
import { newBall, putt, step, run, open, toGo, ahead, moverAt, cupOf, speedOf, groundAt, closed, height, grad, CUP, VMAX, TPS, OVER, MISSED } from '../js/golf/sim.js';
import { decide, SKILL } from '../js/golf/bot.js';
import { GolfHost } from '../js/golf/host.js';
import { newMatch, join, standings, star, result, praise, total } from '../js/golf/score.js';
import { BOT_LEVELS, savedGame } from '../js/room.js';

/** Random numbers that are the same every time. */
const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** An elf plays a hole: how many strokes? */
function play(C, level, rnd) {
  const b = newBall(C); let tick = Math.floor(rnd() * 900);
  while (!b.done) { const p = decide(C, b, level, CUP, tick, rnd); putt(b, p.vx, p.vz, tick); tick += run(C, b, CUP) + 60 + Math.floor(rnd() * 120); }
  return b.in ? b.n : C.limit + 1;
}

test('there are plenty of holes, all with sensible measures', () => {
  for (const h of HOLES) assert.equal(hole(h.id).level, h.level, h.id + ' keeps its level');
  assert.ok(HOLES.length >= 27); for (const l of [1, 2, 3]) assert.ok(HOLES.filter((h) => h.level === l).length >= 9, 'enough for three long matches without seeing one again'); assert.equal(new Set(HOLES.map((h) => h.id)).size, HOLES.length);
  for (const h of HOLES) {
    const C = hole(h.id);
    assert.ok(open(C, ...C.tee, 1) && open(C, ...C.hole, 1), h.id + ': tee and hole lie clear of the walls');
    assert.ok(toGo(C, ...C.tee) < 200, h.id + ': there is a way to the hole'); assert.equal(C.limit, h.par + OVER);
    assert.ok(![C.tee, C.hole].some((p) => groundAt(C, ...p)), h.id + ': both lie on plain felt');
    for (const p of C.pipes) assert.ok(open(C, ...p.in, 0.5) && open(C, ...p.out, 0.5), h.id + ': chimneys open onto the course');
    for (const p of C.patches) if (p.poly) { const s = p.poly.map(([x, z], i, a) => { const b = a[(i + 1) % a.length], c = a[(i + 2) % a.length]; return Math.sign((b[0] - x) * (c[1] - b[1]) - (b[1] - z) * (c[0] - b[0])); }); assert.equal(new Set(s).size, 1, h.id + ': patches are convex, or they cannot be drawn'); }
  }
});

test('three, six or nine holes: easy ones first, and new ones every match', () => {
  for (const n of [3, 6, 9]) for (let k = 0; k < 40; k++) {
    const d = draw(n); assert.equal(d.length, n); assert.equal(new Set(d).size, n);
    const levels = d.map((id) => hole(id).level); assert.deepEqual(levels, levels.slice().sort()); assert.equal(levels.filter((l) => l === 2).length, n / 3);
  }
  // Nothing comes back before everything has been played, and after that whatever was long ago comes first.
  for (const n of [3, 6, 9]) for (let k = 0; k < 20; k++) {
    const past = []; for (let m = 0; m < 27 / n; m++) past.push(...draw(n, past)); assert.equal(new Set(past).size, 27, 'all of them once');
    const next = draw(n, past); assert.ok(next.every((id) => !past.slice(-n).includes(id)), 'not the ones of just now');
  }
  assert.ok(new Set(Array.from({ length: 30 }, () => draw(3).join())).size > 15, 'another match, other holes');
});

test('elves of every level finish every hole, and par is fair', () => {
  assert.deepEqual(Object.keys(SKILL), Object.keys(BOT_LEVELS));
  const all = { easy: 0, normal: 0, hard: 0 };
  for (const h of HOLES) {
    const C = hole(h.id), rnd = dice(h.id.length * 1000 + h.par), avg = {};
    for (const level of Object.keys(SKILL)) { const N = level === 'hard' ? 8 : 16; let sum = 0, failed = 0; for (let k = 0; k < N; k++) { const n = play(C, level, rnd); sum += n; if (n > C.limit) failed++; } avg[level] = sum / N; all[level] += avg[level] - h.par; assert.ok(failed <= (level === 'easy' ? 3 : 1), `${h.id}: ${level} elf gave up ${failed} times`); }
    assert.ok(Math.abs(avg.normal - h.par) < 1.5, `${h.id}: par ${h.par}, a jolly elf takes ${avg.normal}`); assert.ok(avg.easy < h.par + 2, `${h.id}: a sleepy elf takes ${avg.easy}`);
  }
  assert.ok(all.easy > all.normal && all.normal > all.hard, 'sharper elves need fewer strokes');
});

test('a ball never leaves the course, never gets stuck and never rolls forever', () => {
  for (const h of HOLES) {
    const C = hole(h.id), rnd = dice(h.id.length + h.par * 7); let longest = 0;
    for (let k = 0; k < 120; k++) {
      const b = newBall(C); let tick = Math.floor(rnd() * 2000);
      for (let s = 0; s < C.limit && !b.done; s++) {
        const a = rnd() * 6.2832, v = rnd() < 0.3 ? speedOf(1) : speedOf(rnd()), x = b.x, z = b.z; putt(b, Math.sin(a) * v, Math.cos(a) * v, tick); let n = 0;
        while (step(C, b)) { n++; assert.ok(b.loop || open(C, b.x, b.z), `${h.id}: off the course at ${b.x}, ${b.z}`); assert.ok(b.x * b.x + b.z * b.z < 1e5 && !Number.isNaN(b.vx)); assert.ok(b.vx * b.vx + b.vz * b.vz < VMAX * VMAX * 4); }
        longest = Math.max(longest, n); tick += n + 30; assert.ok(open(C, b.x, b.z)); const g = groundAt(C, b.x, b.z); assert.ok(!g || (g.k !== 'water' && g.k !== 'pit'), 'fished out of the water, or the pit'); assert.ok(!b.air && !b.loop, 'at rest is at rest');
        // Not wedged anywhere: some putt from here gets it moving.
        if (!b.done) { const moved = [...Array(24).keys()].some((d) => { const q = { ...b }, v = d < 12 ? 7 : 14; putt(q, Math.sin(d / 1.91) * v, Math.cos(d / 1.91) * v, tick); run(C, q); return q.in || Math.abs(q.x - b.x) + Math.abs(q.z - b.z) > 1; }); assert.ok(moved, `${h.id}: stuck at ${b.x}, ${b.z} (from ${x}, ${z})`); }
      }
    }
    assert.ok(longest <= 23 * TPS, `${h.id}: rolled for ${longest / TPS} s`);
  }
});

test('every phone sees the same ball end up in the same place', () => {
  for (const h of HOLES) { const C = hole(h.id), rnd = dice(5); for (let k = 0; k < 25; k++) { const a = rnd() * 6.28, v = speedOf(rnd()), t = Math.floor(rnd() * 999), one = newBall(C), two = JSON.parse(JSON.stringify(newBall(C))); putt(one, Math.sin(a) * v, Math.cos(a) * v, t); putt(two, JSON.parse(JSON.stringify(Math.sin(a) * v)), Math.cos(a) * v, t); run(C, one); while (step(C, two)); assert.deepEqual([one.x, one.z, one.n, one.in], [two.x, two.z, two.n, two.in]); } }
});

const aimed = (id, x, z, vx, vz, tick = 0, cup = CUP) => { const C = hole(id), b = { ...newBall(C), x, z }, ev = []; putt(b, vx, vz, tick); run(C, b, cup, ev); return { b, ev: ev.map((e) => e.e) }; };
test('what is on the course does what it says', () => {
  assert.ok(aimed('snow', 0, 18, 0, 7).b.in, 'a gentle putt drops'); assert.ok(!aimed('snow', 0, 18, 0, 25).ev.slice(0, 1).includes('in'), 'a wild one skips across');
  const wet = aimed('pond', 0, 10, 0, 6); assert.deepEqual([wet.b.x, wet.b.z, wet.b.n], [0, 10, 2], 'water: back to where it was, and a stroke'); assert.ok(wet.ev.includes('splash'));
  const tube = aimed('chimney', -1.6, 14, 0, 8); assert.ok(tube.ev.includes('pipe') && tube.ev.includes('pop')); assert.ok(tube.b.x > 8, 'comes out on the other side');
  assert.ok(aimed('pudding', 0, 10, 0, 9).ev.includes('bump')); assert.ok(aimed('pudding', 0, 10, 0, 9).b.z < 10, 'puddings knock it back');
  const felt = aimed('snow', 0, 0, 0, 9).b.z, C = hole('train'), snow = { ...newBall(C), x: 3.5, z: 24 }; putt(snow, 0, 9, 0); run(C, snow); assert.ok(snow.z - 24 < felt * 0.6, 'deep snow stops a ball short');
  const g = hole('mill').gates[0], t = [...Array(300).keys()]; const shut = t.find((k) => closed(g, k)), free = t.find((k) => !closed(g, k) && !closed(g, k + 60) && !closed(g, k + 40)); assert.ok(aimed('mill', 0, 12.8, 0, 9, shut).b.z < 14 && aimed('mill', 0, 8, 0, 12, free).b.z > 14, 'the windmill lets a well timed ball through');
  const near = aimed('snow', 0.9, 18, 0, 7.5); assert.ok(!near.b.in && aimed('snow', 0.9, 18, 0, 7.5, 0, cupOf(100)).b.in, 'a boost makes the hole bigger');
  for (const h of HOLES) for (const m of hole(h.id).movers) for (let k = 0; k < 900; k += 7) { const a = moverAt(m, k), b = moverAt(m, k + 1); assert.ok(Math.hypot(a.ax - b.ax, a.az - b.az) < 0.4, 'nothing on the course jumps'); }
});

test('hills, jumps, pits, steps and loops', () => {
  const back = (q, x, z) => assert.deepEqual([q.b.x, q.b.z, q.b.n], [x, z, 2], 'back to where it was, and a stroke');
  // A pit takes slow balls. A ramp carries fast ones over it.
  const down = aimed('crack', 1.2, 8, 0, 9); assert.ok(down.ev.includes('fall')); back(down, 1.2, 8);
  const over = aimed('leap', 0, 0, 0, 15.5); assert.ok(over.ev.includes('land') && !over.ev.includes('fall') && over.b.z > 17, 'the great leap'); const short = aimed('leap', 0, 0, 0, 14); assert.ok(short.ev.includes('fall'), 'not enough'); back(short, 0, 0); assert.ok(aimed('leap', 0, 0, 0, 9).b.z < 12, 'does not even get up the ramp');
  // In the air nothing slows it down, and what is low passes under it.
  { const C = hole('leap'), b = newBall(C); putt(b, 0, 15.5, 0); let high = 0, v = null; while (step(C, b)) if (b.air) { high = Math.max(high, b.y); if (b.z > 13 && b.z < 16) { if (v !== null) assert.equal(b.vz, v); v = b.vz; } } assert.ok(high > 1.3 && high < 4, 'a good leap: ' + high); }
  // Steps go one way only.
  assert.ok(aimed('stairs', 0, 0, 0, 11).b.z > 15); const up = aimed('stairs', 0, 9, 0, -14); assert.ok(up.b.z > 7 && up.ev.includes('wall'), 'nobody rolls up the stairs');
  assert.ok(height(hole('stairs'), 0, 0) > height(hole('stairs'), 0, 29) + 3);
  // Around the loop, or back out of it. It takes the ball to the other side.
  const round = aimed('loop', -1.3, 5, 0, 14); assert.ok(round.ev.includes('looped') && round.b.z > 14); const slow = aimed('loop', -1.3, 5, 0, 10); assert.ok(slow.ev.includes('loop') && !slow.ev.includes('looped') && slow.b.z < 12, 'too slow for the loop');
  // Bowls pull a ball in, hills throw it off, wind blows it aside, and a bauble gives it a knock.
  assert.ok(aimed('bowl', -8.5, 20.5, 0, 1).b.in, 'rolls down into the bowl'); assert.ok(aimed('volcano', 0, 14.5, 0, 0.7).b.z < 14, 'rolls down again'); assert.ok(aimed('wind', -4, 8, 0, 9).b.x > -3.6);
  { const C = hole('baubles'), hit = [...Array(24).keys()].filter((k) => aimed('baubles', 0, 6, 0, 8, k * 10).ev.includes('knock')).length; assert.ok(hit > 3 && hit < 22, 'timing matters: ' + hit); assert.ok(C.movers.every((m) => m.reach + m.r < 5)); }
  // On felt no ball lies still on a slope that is too steep for it (deep snow holds it, and so does the brake that comes on after twelve seconds).
  for (const h of HOLES) { const C = hole(h.id), rnd = dice(3); for (let k = 0; k < 30; k++) { const b = newBall(C), a = rnd() * 6.28, v = speedOf(rnd()); putt(b, Math.sin(a) * v, Math.cos(a) * v, 0); if (run(C, b) < 12 * TPS && !b.in && !groundAt(C, b.x, b.z)) assert.ok(Math.hypot(...grad(C, b.x, b.z)) < 0.2, h.id); } }
});

test('the camera is pointed somewhere useful', () => { for (const h of HOLES) { const C = hole(h.id), [x, z] = ahead(C, ...C.tee); assert.ok(Math.hypot(x - C.tee[0], z - C.tee[1]) > 5, h.id); assert.ok(toGo(C, x, z) < toGo(C, ...C.tee)); } });

test('scores: ties, latecomers and the star', () => {
  const who = (id) => ({ id, name: id, color: 0, hat: 0 }), M = newMatch(['snow', 'hill', 'shop'], ['a', 'b', 'c'].map(who));
  Object.assign(M.scores, { a: [2, 2], b: [1, 3], c: [3, 4] }); M.h = 2; join(M, who('late'));
  assert.equal(total(M, 'late'), hole('snow').par + hole('hill').par + 2 * MISSED); for (const p of M.players) M.scores[p.id].push(4);
  assert.deepEqual(standings(M).map((r) => r.place), [1, 1, 3, 4]); const r = result(M); assert.equal(r.rows[0].key, r.rows[1].key); assert.deepEqual(r.star, { id: 'b', icon: '⛳' });
  M.scores.c[1] = 1; assert.equal(star(M), null, 'two holes in one: no single best'); assert.equal(praise(1, 3), 'Hole in one!');
});

/** A referee with its own clock. */
function table(t, opts, crowd) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  const log = [], out = [], net = opts.net && { broadcast: (m) => out.push(m), close() {} }, h = new GolfHost({ deliver: (m) => log.push(JSON.parse(JSON.stringify(m))), local: net ? undefined : () => [], ...opts, net });
  for (const p of crowd) h.add({ name: p.id, color: 1, hat: 1, ...p });
  return { h, log, go: (s) => { for (let k = 0; k < s * 10; k++) t.mock.timers.tick(100); }, last: (k) => log.filter((m) => m.t === k).at(-1) };
}
const tap = (h, id, vx, vz) => { const b = h.M.balls[id]; h.fromPlayer(id, { t: 'putt', h: h.M.h, n: b.n, x: b.x, z: b.z, vx, vz, tick: h.clock() }); };

test('a whole match of elves runs by itself', (t) => {
  const { h, log, go, last } = table(t, { settings: { holes: 6 } }, [{ id: 'e1', bot: 'easy' }, { id: 'e2', bot: 'normal' }, { id: 'e3', bot: 'hard' }]);
  h.start(); go(900); assert.equal(h.phase, 'over'); const M = last('end').M; assert.equal(M.holes.length, 6); assert.ok(M.players.every((p) => M.scores[p.id].length === 6 && M.scores[p.id].every((n, k) => n >= 1 && n <= hole(M.holes[k]).limit)));
  assert.equal(log.filter((m) => m.t === 'card').length, 5); h.close();
});

test('alone is enough, and nobody can cheat', (t) => {
  const { h, go, last, log } = table(t, { settings: { holes: 3 } }, [{ id: 'me', local: true }]); h.start(); go(4); assert.equal(h.phase, 'play');
  const bad = (o) => { const n = log.filter((m) => m.t === 'putt').length, b = h.M.balls.me; h.fromPlayer('me', { t: 'putt', h: 0, n: b.n, x: b.x, z: b.z, vx: 0, vz: 5, tick: 5, ...o }); assert.equal(log.filter((m) => m.t === 'putt').length, n, JSON.stringify(o)); };
  bad({ vz: 99 }); bad({ x: 4 }); bad({ n: 3 }); bad({ h: 1 }); bad({ vz: NaN }); bad({ tick: 'x' }); bad({ vx: null, vz: undefined }); assert.equal(h.M.balls.me.n, 0);
  for (let k = 0; k < 9 && h.phase === 'play'; k++) { tap(h, 'me', 0, 1); go(5); } // hardly moves: runs into the limit
  assert.equal(h.phase, 'card'); assert.deepEqual(h.M.scores.me, [hole(h.M.holes[0]).limit]); h.fromPlayer('me', { t: 'next' }); go(0.3); assert.equal(h.M.h, 1); assert.equal(last('hole').M.h, 1); h.close();
});

test('a phone that drops out is helped by an elf, and time runs out for dawdlers', (t) => {
  const { h, go, last } = table(t, { net: true, settings: { holes: 3, puttSecs: 60 } }, [{ id: 'a' }, { id: 'b' }]); h.start(); go(5);
  const b = h.roster.find((r) => r.id === 'b'); b.on = false; b.left = Date.now(); go(8); assert.equal(h.M.balls.b.n, 0, 'wait a little first'); go(12); assert.ok(h.M.balls.b.n > 0);
  tap(h, 'a', 0, 2); go(50); assert.equal(h.phase, 'card'); assert.equal(h.M.scores.a[0], Math.max(2, hole(h.M.holes[0]).par + MISSED)); assert.ok(last('card').left === 0);
  // Everybody gone: the match waits.
  h.roster.forEach((r) => { r.on = false; r.left = Date.now(); }); go(100); assert.equal(h.phase, 'card'); h.roster[0].on = true; go(15); assert.equal(h.phase, 'play'); h.close();
});

test('latecomers join at the next hole', (t) => {
  const { h, go } = table(t, { net: true, settings: { holes: 3, puttSecs: 0 } }, [{ id: 'a' }]); h.start(); go(3); const link = { sent: [], send(m) { this.sent.push(m); } };
  h.onMsg({ t: 'hello', v: 0, id: 'z', name: 'Zoe' }, link); assert.equal(link.sent[0].t, 'no', 'another version'); h.add({ id: 'z', name: 'Zoe', color: 3, hat: 2 });
  assert.ok(!h.M.balls.z); for (let k = 0; k < 8 && h.phase === 'play'; k++) { tap(h, 'a', 0, 1); go(5); } h.fromPlayer('a', { t: 'next' }); h.fromPlayer('z', { t: 'next' }); go(0.5);
  assert.equal(h.M.h, 1); assert.deepEqual(h.M.scores.z, [hole(h.M.holes[0]).par + MISSED]); assert.ok(h.M.balls.z); h.close();
});

test('a match survives a reload of the host', (t) => {
  const store = {}; globalThis.localStorage = { setItem: (k, v) => { store[k] = v; }, getItem: (k) => store[k] };
  const { h, go } = table(t, { net: true, settings: { holes: 3, puttSecs: 90 } }, [{ id: 'a' }, { id: 'b' }]); h.start(); go(5); tap(h, 'a', 0.5, 9); go(0.4); h.close();
  const saved = savedGame(); assert.ok(saved && saved.snap, 'found again'); go(3); const log = [], two = new GolfHost({ deliver: (m) => log.push(m), net: { broadcast() {}, close() {} }, saved });
  assert.equal(two.phase, 'play'); assert.deepEqual(two.M.balls.a.n, 1); two.roster.forEach((r) => { r.on = true; }); const link = { send: (m) => log.push(m) }; two.catchUp(link); assert.equal(log.at(-1).t, 'snap'); assert.ok(log.at(-1).left > 60);
  go(6); tap(two, 'a', 0, 3); assert.equal(two.M.balls.a.n, 2); two.close(); delete globalThis.localStorage;
});

test('every part of a pull counts: half of it is about half a hole, and no part is all or nothing', () => {
  const flat = { ...hole('snow'), segs: [], posts: [], hole: [0, -900] }, roll = (p) => { const b = newBall(flat); putt(b, 0, speedOf(p), 0); run(flat, b); return b.z; };
  const far = HOLES.map((h) => { const C = hole(h.id); return toGo(C, ...C.tee); }).sort((a, b) => a - b), usual = far[far.length >> 1], full = roll(1); assert.ok(full > usual * 1.3, 'enough for the longest holes');
  assert.ok(roll(0.5) > usual * 0.45 && roll(0.5) < usual * 0.65, `half a pull rolls ${roll(0.5).toFixed(1)} of ${usual}`); assert.ok(roll(0.1) < 1.6, 'a little tap stays a little tap');
  for (let p = 0.2; p < 0.99; p += 0.1) { const more = roll(p + 0.1) - roll(p); assert.ok(more > full * 0.04 && more < full * 0.16, `from ${Math.round(p * 100)}% on, a tenth more pull adds ${more.toFixed(1)}`); }
});
