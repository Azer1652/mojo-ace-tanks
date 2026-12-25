// The rules of curling, without a screen: the ice, the counting, the elves, and a referee that never gets stuck.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, step, finish, levelAt, resting, copy, helped, way, distance, speedOf, pullOf, TEE, R, HALF, BACK, HOG, HACK, HOUSE, GLIDE, TPS, SLOW, FAST } from '../js/curl/sim.js';
import { newMatch, join, split, line, count, worth, ringOf, lying, table, result, total } from '../js/curl/score.js';
import { decide, to, over, value } from '../js/curl/bot.js';
import { CurlHost } from '../js/curl/host.js';

const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const stone = (x, z, id = 'b', t = 1) => ({ id, t, x, z }), shot = (o) => ({ id: 'a', t: 0, tick: 0, ...o });

test('strength is spread evenly over the pull, and the rings are not hard to find', () => {
  const at = (pull) => { const L = finish(launch([], shot({ vx: 0, vz: speedOf(pull), w: 1 }))); return L.stones[0]; };
  assert.equal(at(0).out, 2, 'the softest throw does not get past the hog line'); assert.ok(at(1).out === 1, 'the hardest one slides right through');
  const inHouse = Array.from({ length: 101 }, (_, k) => at(k / 100)).filter((s) => !s.out && ringOf(s) < 4).length; assert.ok(inHouse > 22 && inHouse < 40, `a quarter to a third of the pull ends in the rings: ${inHouse}`);
  assert.ok(Math.abs(pullOf(speedOf(0.37)) - 0.37) < 1e-9); const mid = pullOf(TEE); assert.ok(mid > 0.3 && mid < 0.6, 'the middle is about halfway');
});
test('a turning stone bends off, more so at the end, and sweeping makes it go further and straighter', () => {
  const go = (w, lv) => finish(launch([], shot({ vx: 0, vz: 7, w })), lv).stones[0], a = go(1, 0), b = go(-1, 0), s = go(1, 3);
  assert.ok(Math.abs(a.x + b.x) < 1e-9 && a.x > 1 && a.x < 2.5, 'both ways alike'); assert.ok(s.z - a.z > 2.5 && s.z - a.z < 6, `sweeping helps: ${s.z - a.z}`); assert.ok(s.x < a.x);
  const L = launch([], shot({ vx: 0, vz: 7.4, w: 1 })), first = []; while (!L.over) { step(L, 0); first.push([L.stones[0].x, L.stones[0].z]); } const half = first.find((p) => p[1] > -14)[0]; assert.ok(half < first.at(-1)[0] * 0.35, 'most of the bend comes late');
  const early = finish(launch([], shot({ vx: 0, vz: 7, w: 1 })), [[0, 3], [GLIDE, 0]]).stones[0]; assert.equal(early.z, a.z, 'nobody sweeps while the stone is still being held');
});
test('a stone only bends when somebody asks for it, and the line on the ice does not lie', () => {
  for (const pull of [0.2, 0.42, 1]) { const s = finish(launch([], shot({ vx: 0, vz: speedOf(pull), w: 0 })), 0).stones[0]; assert.equal(s.x, 0, 'straight on'); }
  for (const w of [-1, 0, 1]) for (const [vx, vz] of [[0, TEE], [0.4, 8], [-0.3, 9.4]]) {
    const pts = way(vx, vz, w), L = launch([], shot({ vx, vz, w })), seen = []; while (!L.over) { step(L, 0); seen.push([L.stones[0].x, L.stones[0].z]); } for (const [x, z] of pts.slice(1)) assert.ok(seen.some((p) => p[0] === x && p[1] === z), 'where the stone really comes');
    assert.ok(pts.at(-1)[1] <= -HOUSE && pts.at(-1)[1] > -HOUSE - 2, 'as far as the rings, and no further');
  }
  assert.deepEqual(way(0, SLOW, 1).length, way(0, TEE, 1).length, 'how hard is for the bar to say');
});
test('stones knock each other away, nothing overlaps, and no push comes from nowhere', () => {
  const rnd = dice(3); let hits = 0;
  for (let n = 0; n < 250; n++) {
    const lie = []; for (let k = 0; k < 9; k++) { const s = stone((rnd() * 2 - 1) * 3.5, -7 + rnd() * 10); if (lie.every((q) => Math.hypot(q.x - s.x, q.z - s.z) > 2 * R + 0.01)) lie.push(s); }
    const L = launch(lie, shot({ vx: (rnd() - 0.5) * 1.4, vz: SLOW + rnd() * (FAST - SLOW), w: rnd() < 0.5 ? 1 : -1 })), ev = []; let was = 1e9;
    while (!L.over) { step(L, n % 4, ev); const e = L.stones.reduce((a, s) => a + s.vx * s.vx + s.vz * s.vz, 0); assert.ok(e <= was + 1e-9, 'it never speeds up'); was = e; assert.ok(L.k < 1500, 'it ends'); }
    hits += ev.filter((e) => e.e === 'hit').length; const left = resting(L);
    for (const s of left) { assert.ok(Number.isFinite(s.x) && Math.abs(s.x) + R <= HALF + 1e-9 && s.z - R <= BACK + 1e-9 && s.z > HACK); for (const q of left) if (q !== s) assert.ok(Math.hypot(q.x - s.x, q.z - s.z) > 2 * R - 0.03, 'stones do not end up inside each other'); }
  } assert.ok(hits > 150, `plenty of knocks: ${hits}`);
  const L = finish(launch([stone(0, 0)], shot({ ...over(0, 0, 9, 1) }))), [hit, cur] = L.stones; assert.equal(hit.out, 1, 'a hard throw clears the middle'); assert.ok(cur.out || distance(cur) < 3, 'and mostly stays there itself');
});
test('every device sees the same, also when it hears late about the sweeping', () => {
  const rnd = dice(8); for (let n = 0; n < 40; n++) {
    const lie = [stone(0.4, -4), stone(-1, 1), stone(1.7, 0.3)], T = shot({ ...to(rnd() * 3 - 1.5, rnd() * 3 - 2, n % 2 ? 1 : -1), tick: 777 }), sweeps = []; let at = T.tick + 70; for (let k = 0; k < 9; k++) { at += 5 + Math.floor(rnd() * 50); sweeps.push([at, Math.floor(rnd() * 4)]); }
    const a = finish(launch(lie, T), sweeps), L = launch(JSON.parse(JSON.stringify(lie)), JSON.parse(JSON.stringify(T))); for (let k = 0; k < 200; k++) step(L, levelAt(sweeps, L.tick)); const b = finish(copy(L), sweeps); assert.deepEqual(resting(b), resting(a));
  }
});
test('counting: only the best team scores, for every stone that is closer than the best of the others', () => {
  const c = (...s) => { const { t, n } = count(s); return [t, n]; };
  assert.deepEqual(c(), [-1, 0]); assert.deepEqual(c(stone(0, -5)), [-1, 0], 'outside the rings'); assert.deepEqual(c(stone(0, 4.1)), [1, 1], 'it only has to touch them');
  assert.deepEqual(c(stone(0, 0, 'a', 0), stone(1, 1, 'a', 0), stone(2, 1), stone(3, 0, 'a', 0)), [0, 2]);
  assert.deepEqual([stone(0, 0), stone(1.8, 0), stone(0, -2.9), stone(0, 4), stone(4.3, 4.3)].map(worth), [5, 3, 2, 1, 0]);
  const M = newMatch([{ id: 'a', team: 0 }, { id: 'b', team: 1 }], { sides: false, ends: 3 }); assert.deepEqual(lying(M, [stone(0, 0), stone(1.8, 0), stone(0, 4, 'a')]), { a: 1, b: 8 }); M.sides = true; assert.deepEqual(lying(M, [stone(0, 0), stone(1.8, 0), stone(0, 4, 'a', 0)]), { t0: 0, t1: 2 });
});
test('everybody throws, and both teams as often as each other', () => {
  const crowd = (n, team) => Array.from({ length: n }, (_, k) => ({ id: 'p' + k, name: 'P' + k, color: k, hat: k, team: team(k) }));
  for (let n = 2; n <= 8; n++) {
    const F = newMatch(crowd(n, () => 0), { sides: false, ends: 3 }), o = line(F); assert.ok(o.length >= 7 && o.length <= 12, `${n}: ${o.length} stones`); for (const p of F.players) assert.equal(o.filter((id) => id === p.id).length, o.length / n);
    const M = newMatch(crowd(n, () => 1), { sides: true, ends: 3 }); split(M); const T = [0, 1].map((t) => M.players.filter((p) => p.t === t).length); assert.ok(T[0] && T[1], 'nobody plays against an empty bench'); const seen = new Set();
    for (let e = 0; e < 2; e++) { M.first = e; const l = line(M); assert.ok(l.length >= 8 && l.length <= 14); l.forEach((id, k) => { assert.equal(M.players.find((p) => p.id === id).t, (k + e) % 2, 'by turns'); seen.add(id); }); M.thrown = [0, 1].map((t) => (M.thrown ? M.thrown[t] : 0) + l.length / 2); } assert.equal(seen.size, n, 'everybody has thrown');
  }
  const M = newMatch(crowd(4, (k) => k % 2), { sides: true, ends: 3 }); M.scores = { t0: [2], t1: [0] }; M.e = 1; join(M, { id: 'z', name: 'Z', team: 1 }); assert.equal(M.players.at(-1).t, 1); const F = newMatch(crowd(2, () => 0), { sides: false, ends: 3 }); F.e = 1; F.scores = { p0: [5], p1: [2] }; join(F, { id: 'z', name: 'Z' }); assert.deepEqual(F.scores.z, [3], 'a fair score for what they missed');
});
test('a boost pulls a stone towards the middle, but leaves a hard throw alone', () => {
  const far = (b, vx, vz, w) => { const [x, z] = helped(vx, vz, w, b); return distance(finish(launch([], shot({ vx: x, vz: z, w }))).stones[0]); };
  for (const [vx, vz, w] of [[0.5, 7.9, 1], [-0.7, 6.8, 1], [0.3, 6.5, -1], [0.3, 6.6, 0]]) assert.ok(far(100, vx, vz, w) < far(30, vx, vz, w) && far(30, vx, vz, w) < far(0, vx, vz, w)); assert.deepEqual(helped(0.2, 9.1, 1, 100), [0.2, 9.1]); assert.deepEqual(helped(0.2, 7, 1, 0), [0.2, 7]);
});
test('elves put a stone where they want it, and a sharp elf does that better than a sleepy one', () => {
  for (const w of [1, -1]) for (const [x, z] of [[0, 0], [2, -1], [-2, 1.5], [0.5, -5]]) { const s = finish(launch([], shot(to(x, z, w)))).stones[0]; assert.ok(Math.hypot(s.x - x, s.z - z) < 0.6, `to ${x} ${z}: ${s.x.toFixed(2)} ${s.z.toFixed(2)}`); }
  const rnd = dice(5), mean = (level) => { let sum = 0; for (let k = 0; k < 40; k++) { const s = finish(launch([], shot(decide([], { id: 'a', t: 0 }, false, level, 0, rnd)))).stones[0]; sum += s.out ? 8 : distance(s); } return sum / 40; }, [easy, normal, hard] = ['easy', 'normal', 'hard'].map(mean); assert.ok(hard < normal && normal < easy && hard < 0.9 && easy > 1.8, [easy, normal, hard].map((v) => v.toFixed(2)).join(' '));
  // With the last stone of the end, a stone of the others in the middle has to go.
  const last = (...lie) => { let won = 0; for (let k = 0; k < 20; k++) won += count(resting(finish(launch(lie, shot(decide(lie, { id: 'a', t: 0 }, true, 'hard', 0, rnd)))))).t === 0; return won; };
  const one = last(stone(0, 0)), two = last(stone(0, 0), stone(0.8, -1.3)); assert.ok(one >= 14 && two >= 7, `${one} and ${two} of 20`);
  assert.ok(value([stone(0, 0, 'a', 0)], { id: 'a', t: 0 }, true) > 0 && value([stone(0, 0)], { id: 'a', t: 0 }, true) < 0);
});

// ---------- the referee ----------
/** A room on made-up time. crowd: names; an elf is called 'elf:<level>'. go(seconds) lets time pass. */
function room(t, crowd, set = {}, net = true) {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] }); const heard = [], h = new CurlHost({ net: net ? { broadcast() {}, close() {} } : null, room: 'SNOW', deliver: (m) => heard.push(JSON.parse(JSON.stringify(m))), settings: set, local: net ? undefined : () => [] });
  crowd.forEach((n, k) => h.add({ id: n.startsWith('elf') ? n + k : n, name: n, color: k, hat: k, bot: n.startsWith('elf') ? n.split(':')[1] : null })); const go = (s) => { for (let k = 0; k < s * 20; k++) t.mock.timers.tick(50); };
  const until = (what, f, s = 400) => { for (let k = 0; k < s * 4; k++) { if (f()) return k / 4; go(0.25); } assert.fail('timed out: ' + what); }, toss = (id, o = {}) => h.fromPlayer(id, { t: 'throw', e: h.M.e, k: h.M.k, ...to(0, 0, 1), tick: h.clock(), ...o }, { send: (m) => heard.push({ back: id, ...m }) });
  return { h, heard, go, until, toss };
}
test('elves play whole matches, in teams and each for themselves, and the results add up', (t) => {
  for (const [crowd, set] of [[['elf:hard', 'elf:easy'], { sides: true, ends: 3 }], [['elf:normal', 'elf:normal', 'elf:hard', 'elf:easy', 'elf:easy'], { sides: false, ends: 2 }], [Array(8).fill('elf:normal'), { sides: true, ends: 2 }]]) {
    const { h, heard, until } = room(t, crowd, set); h.start(); const secs = until('the end', () => h.phase === 'over', 1500), M = h.M; assert.ok(secs > 60 && secs < 900, `${crowd.length} elves: ${secs} s`);
    const R_ = result(M); assert.equal(R_.rows.length, crowd.length); for (const l of Object.values(M.scores)) assert.equal(l.length, M.ends); assert.ok(Object.values(M.scores).some((l) => l.some((n) => n > 0)), 'somebody scored'); assert.ok(table(M)[0].sum >= table(M).at(-1).sum);
    assert.equal(heard.filter((m) => m.t === 'throw').length, heard.filter((m) => m.t === 'rest').length); assert.ok(heard.filter((m) => m.t === 'sweep').length > 3, 'elves sweep'); h.close(); t.mock.timers.reset();
  }
});
test('everything a phone needs to see the same thing goes over the line', (t) => {
  const { h, heard, until } = room(t, ['elf:hard', 'elf:normal', 'elf:normal'], { sides: true, ends: 2 }); h.start(); until('the end', () => h.phase === 'over', 900); let lie = [], run = null, n = 0;
  for (const m of heard) { if (m.t === 'start' || m.t === 'clean') lie = m.M.stones; else if (m.t === 'throw') run = { ...m.run, sweeps: [] }; else if (m.t === 'sweep') { if (m.at) run.sweeps.push(m.at); } else if (m.t === 'rest') { assert.deepEqual(resting(finish(launch(lie, run), run.sweeps)), m.stones); lie = m.stones; n++; } } assert.ok(n >= 16, String(n)); h.close();
});
test('people throw and sweep; only whose turn it is, and only for their own team', (t) => {
  const { h, heard, go, until, toss } = room(t, ['Ann', 'Bob', 'Cas', 'Dik'], { sides: true, ends: 2, curlSecs: 0 }); h.start(); go(3); const M = h.M, first = h.turn, other = M.players.find((p) => p.t !== M.players.find((q) => q.id === first).t).id, mate = M.players.find((p) => p.id !== first && p.t !== M.players.find((q) => q.id === other).t).id;
  toss(other); assert.ok(!M.run && heard.at(-1).back === other, 'not your turn: here is how things are'); for (const bad of [{ vz: 99 }, { vx: 9 }, { w: 3 }, { tick: 0.5 }, { vz: NaN }]) { toss(first, bad); assert.ok(!M.run, JSON.stringify(bad)); }
  toss(first); assert.ok(M.run); const alone = finish(launch(M.stones, M.run)).stones.at(-1).z, sweep = (id, lv) => h.fromPlayer(id, { t: 'sweep', e: M.e, k: M.k, lv }); go(2); sweep(other, 3); go(0.3); assert.deepEqual(M.run.sweeps, [], 'the others keep their brooms to themselves');
  for (let k = 0; k < 8; k++) { sweep(mate, 2); sweep(first, 2); go(0.4); } assert.equal(M.run.sweeps[0][1], 3, 'two brooms are better than one'); go(2); assert.equal(M.run.sweeps.at(-1)[1], 0, 'a broom that falls silent stops'); until('it lies still', () => !M.run); assert.ok(M.stones[0].z > alone + 1.5, `${M.stones[0].z} ${alone}`); assert.ok(M.stats[first].sweep > 2);
  toss(first, { k: 0 }); assert.ok(!M.run, 'an old message does nothing'); until('the next turn', () => h.turn && h.clock() >= M.open); toss(h.turn, { w: 0 }); assert.equal(M.run && M.run.w, 0, 'straight on is fine, too'); h.close();
});
test('whoever takes too long, or drops out, gets help; and nothing ever gets stuck', (t) => {
  const { h, go, until, toss } = room(t, ['Ann', 'Bob'], { sides: true, ends: 2, curlSecs: 25 }); h.start(); go(3); const who = h.turn; until('an elf throws when time is up', () => h.M.run, 40); assert.equal(h.M.run.id, who); until('and on', () => h.turn && h.turn !== who, 30);
  const off = h.roster.find((r) => r.id === h.turn); off.on = false; off.left = Date.now(); go(8); assert.ok(!h.M.run, 'wait a little first'); go(9); assert.ok(h.M.run || h.M.k > 1, 'then an elf does it');
  h.roster.forEach((r) => { r.on = false; r.left = Date.now(); }); until('the stone lies still', () => !h.M.run); const k = h.M.k; go(120); assert.equal(h.M.k, k, 'nobody there: everything waits'); h.roster.forEach((r) => { r.on = true; }); toss(h.turn); assert.ok(h.M.run, 'and they are back');
  h.remove('Bob'); until('all the way to the end, also with somebody who left for good', () => h.phase === 'over', 900); h.close();
});
test('a referee that reloads goes on where it was, also with a stone on its way', (t) => {
  const { h, go, until, toss } = room(t, ['Ann', 'Bob', 'elf:hard'], { sides: false, ends: 2, curlSecs: 0 }); h.start(); go(3); for (let k = 0; k < 90 && h.turn !== 'Ann'; k++) { if (h.turn === 'Bob') toss('Bob'); go(1); } toss('Ann'); go(3); h.fromPlayer('Ann', { t: 'sweep', e: 0, k: h.M.k, lv: 3 }); go(1); h.fromPlayer('Ann', { t: 'sweep', e: 0, k: h.M.k, lv: 0 }); go(0.3); assert.equal(h.M.run.sweeps.length, 2); const kept = JSON.parse(JSON.stringify({ set: h.set, roster: h.roster, ...h.keeps() })), want = finish(copy(h.L), h.M.run.sweeps); h.close(); go(4);
  const again = new CurlHost({ net: { broadcast() {}, close() {} }, room: 'SNOW', deliver: () => {}, saved: kept }); assert.equal(again.phase, 'play'); assert.ok(again.M.run); again.roster.forEach((r) => { r.on = true; }); for (let k = 0; k < 400 && again.M.run; k++) t.mock.timers.tick(50); assert.deepEqual(again.M.stones, resting(want)); assert.ok(again.M.stones.length); again.close();
});
test('latecomers are in from the next end, a tie gets one more end, and then it is a draw', (t) => {
  const { h, heard, go, until } = room(t, ['Ann', 'Bob'], { sides: true, ends: 2, curlSecs: 0 }); h.start(); go(3); h.hello({ t: 'hello', v: 1e9, id: 'x' }, { send() {} }); h.add({ id: 'Cas', name: 'Cas', color: 5, hat: 1 }); assert.equal(h.M.players.length, 2);
  // Nobody wants to win: everything is too short.
  const short = () => { if (h.turn) h.fromPlayer(h.turn, { t: 'throw', e: h.M.e, k: h.M.k, vx: 0, vz: SLOW, w: 1, tick: h.clock() }, { send() {} }); return false; }; until('the first card', () => h.phase === 'card' || short(), 300); assert.deepEqual(h.M.scores, { t0: [0], t1: [0] }); for (const id of ['Ann', 'Bob', 'Cas']) h.fromPlayer(id, { t: 'next' }); go(0.2); assert.equal(h.phase, 'play'); assert.equal(h.M.players.length, 3, 'Cas is in'); assert.equal(h.M.e, 1);
  until('a third end', () => h.M.e === 2 || (h.phase === 'card' && !h.ready.size && h.fromPlayer('Ann', { t: 'next' })) || short(), 400); assert.equal(h.M.ends, 3); until('it is over', () => h.phase === 'over' || short(), 400); assert.equal(result(h.M).teams, 'draw'); assert.equal(total(h.M, 't0'), 0); assert.ok(heard.some((m) => m.t === 'end')); assert.ok(h.M.stats.Ann.short > 1); h.close();
});
test('on one phone nobody is in a hurry', (t) => { const { h, go } = room(t, ['Ann', 'Bob'], { curlSecs: 20 }, false); h.start(); go(200); assert.equal(h.M.k, 0); assert.equal(h.deadline, 0); assert.ok(TPS && HOG); h.close(); });
