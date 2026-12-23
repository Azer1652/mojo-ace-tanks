import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as sim from '../js/sim.js';
import { WEAPONS } from '../js/weapons.js';
import { botCommand, botMove } from '../js/bot.js';

const roster = (n) => Array.from({ length: n }, (_, i) => ({ id: 'p' + i, name: 'P' + i, color: i, hat: 0, team: i % 2, bot: 'normal' }));
const match = (o = {}) => sim.createMatch({ seed: 7, map: 'hills', mode: 'party', rounds: 6, roster: roster(4), ...o });
const shot = (S, i, o) => { const p = S.players[i]; return sim.makeCommand(p.id, { yaw: p.yaw, pitch: 45, power: 60, w: 'snowball', ...o }); };

test('dsin matches Math.sin', () => {
  for (let d = -720; d <= 720; d += 0.7) assert.ok(Math.abs(sim.dsin(d) - Math.sin((d * Math.PI) / 180)) < 1e-6, 'at ' + d);
});

test('simulation avoids maths that differs between browsers', () => {
  const src = readFileSync(new URL('../js/sim.js', import.meta.url), 'utf8').replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '');
  const used = new Set([...src.matchAll(/Math\.(\w+)/g)].map((m) => m[1]));
  const windInfoOnly = ['atan2', 'PI']; // HUD helper, never feeds back into state
  for (const f of used) assert.ok(['floor', 'round', 'abs', 'sqrt', 'min', 'max', 'imul', ...windInfoOnly].includes(f), f);
});

test('full bot matches finish, on every map and mode, and replay identically', () => {
  for (const map of Object.keys(sim.MAPS)) for (const mode of ['party', 'last', 'royale']) for (const turns of [false, true]) for (const teams of [false, true]) {
    const cfg = { seed: 99, map, mode, turns, teams, rounds: 5, roster: roster(teams ? 6 : 5) };
    const A = sim.createMatch(cfg), B = sim.createMatch(cfg);
    let C = sim.loadState(sim.saveState(A)), guard = 0;
    while (!A.over) {
      assert.ok(++guard < 400, `never ended ${map} ${mode} ${turns} ${teams}`);
      const moves = sim.activeIds(A).map((id) => botMove(A, id));
      for (const S of [A, B, C]) { assert.equal(S.stage, 'move'); sim.applyMoves(S, JSON.parse(JSON.stringify(moves))); assert.equal(S.stage, 'aim'); }
      C = sim.loadState(sim.saveState(C)); // someone rejoins between driving and aiming
      const cmds = sim.activeIds(A).map((id) => botCommand(A, id, 'normal'));
      const ticks = sim.runRound(A, cmds);
      assert.ok(ticks < 60 * 60, 'round took ' + ticks / 60);
      sim.runRound(B, JSON.parse(JSON.stringify(cmds)));
      sim.runRound(C, cmds);
      C = sim.loadState(sim.saveState(C));
      assert.equal(sim.hashState(A), sim.hashState(B));
      assert.equal(sim.hashState(A), sim.hashState(C));
      for (const p of A.players) {
        assert.ok([p.x, p.y, p.z, p.hp].every(Number.isFinite));
        assert.ok(Math.hypot(p.x, p.z) <= (p.alive ? sim.landLimit(A.land) : sim.ARENA_R) + 0.01);
        assert.ok(p.hp >= 0 && p.hp <= 100);
      }
    }
    sim.winner(A);
  }
});

test('every weapon resolves and does something', () => {
  for (const w of Object.keys(WEAPONS).filter((k) => WEAPONS[k].tier >= 0)) {
    const S = match();
    const p = S.players[0];
    p.hand = [w]; p.hp = 50; S.crates = [];
    const before = S.H.slice();
    sim.startRound(S, [shot(S, 0, { w })]);
    const seen = new Set();
    while (sim.stepRound(S)) { S.events.forEach((e) => seen.add(e.e)); S.events.length = 0; }
    assert.ok(S.t < 60 * 20, w + ' took ' + S.t);
    assert.equal(p.hand.length, w === 'snowball' ? 1 : 0, w + ' consumed');
    if (w === 'cocoa') assert.equal(p.hp, 90);
    else if (w === 'chimney') assert.ok(seen.has('hop'));
    else assert.ok(before.some((h, k) => h !== S.H[k]), w + ' changed the ground');
  }
});

test('the aiming line never gives away where a shot lands', () => {
  const S = match(), p = S.players[0];
  for (const more of [false, true]) for (const pitch of [5, 20, 45, 70, 88]) for (const power of [5, 30, 60, 100]) for (const yaw of [0, 130, 250]) {
    const aim = { yaw, pitch, power }, full = sim.tracePath(S, p, aim, 'snowball', 700), hint = sim.aimHint(S, p, aim, 'snowball', more);
    assert.ok(hint.length <= Math.max(6, full.pts.length * 0.6), `${pitch} ${power} ${more}`);
  }
});

test('a tank jammed against the glass on a steep edge does not hold up the game', () => {
  const S = match({ roster: roster(2) }), p = S.players[0], q = S.players[1];
  // Ground that drops away ever more steeply towards the rim.
  const probe = (x, z) => sim.heightAt(S.H, x, z);
  for (let j = 0; j < sim.N; j++) for (let i = 0; i < sim.N; i++) { const x = i * sim.CELL - sim.HALF, z = j * sim.CELL - sim.HALF; S.H[j * sim.N + i] = 20 - 3 * Math.max(0, Math.sqrt(x * x + z * z) - 40); }
  p.x = -14.1; p.z = -43.7; p.y = probe(p.x, p.z); q.x = 0; q.z = 0; q.y = probe(0, 0); S.crates = [];
  const ticks = sim.runRound(S, [shot(S, 1, { yaw: 90, pitch: 45, power: 20 })]);
  assert.ok(ticks < 60 * 8, 'took ' + ticks / 60);
});

test('aim preview matches the real shell', () => {
  const S = match();
  const c = shot(S, 0, { pitch: 50, power: 55 }), p = S.players[0];
  const guess = sim.tracePath(S, p, c, 'snowball', 600);
  S.players.slice(1).forEach((q) => { q.alive = false; });
  sim.startRound(S, [c]);
  let hit = null;
  while (sim.stepRound(S)) { for (const e of S.events) if (e.e === 'boom' && !hit) hit = e; S.events.length = 0; }
  assert.ok(Math.hypot(hit.x - guess.x, hit.z - guess.z) < 0.01);
});

test('a direct hit scores, and a steep full-power shot rings the glass', () => {
  const S = match({ roster: roster(2) });
  const bot = botCommand(S, 'p0', 'hard');
  const me = S.players[0], foe = S.players[1];
  me.hand = []; foe.x = me.x + 12; foe.z = me.z; foe.y = sim.heightAt(S.H, foe.x, foe.z);
  assert.ok(bot);
  let best = 0;
  for (let k = 0; k < 6; k++) {
    const T = sim.loadState(sim.saveState(S));
    sim.runRound(T, [{ ...botCommand(T, 'p0', 'hard'), w: 'snowball' }]);
    best = Math.max(best, T.players[0].score);
  }
  assert.ok(best > 15, 'hard bot should hit at 12 units, scored ' + best);
  const T = match();
  sim.startRound(T, [shot(T, 0, { pitch: 80, power: 100 })]);
  let rang = false;
  while (sim.stepRound(T)) { if (T.events.some((e) => e.e === 'glass')) rang = true; T.events.length = 0; }
  assert.ok(rang);
});

test('driving and shooting are separate stages', () => {
  const S = match(), p = S.players[0], at = [p.x, p.z];
  // A shot carries no position, so firing can never move a tank.
  assert.deepEqual(Object.keys(sim.cleanCommand(S, { ...shot(S, 0, {}), x: 1, z: 1 }, 'p0')).sort(), ['id', 'pitch', 'power', 'w', 'yaw']);
  sim.applyMoves(S, [sim.makeMove('p0', { x: p.x + 3, z: p.z, hull: 90 })]);
  assert.ok(Math.abs(p.x - at[0] - 3) < 0.01 && Math.abs(p.y - sim.heightAt(S.H, p.x, p.z)) < 1e-6);
  assert.equal(S.stage, 'aim');
});

test('a gift is grabbed by driving past it, first come first served', () => {
  const S = match(), T = sim.loadState(sim.saveState(S)), [p, q] = S.players;
  for (const M of [S, T]) { M.crates = [{ id: 7, x: p.x + 5, z: p.z }]; M.players.forEach((o) => { o.hand = []; }); }
  assert.ok(sim.canReach(S, 'p0', 7) && !sim.canReach(S, 'p0', 99));
  assert.equal(sim.canReach(S, 'p2', 7), Math.hypot(S.players[2].x - p.x - 5, S.players[2].z - p.z) < sim.FUEL + sim.REACH + 0.5);
  for (const M of [S, T]) { assert.equal(sim.grabCrate(M, 'p0', 7), true); assert.equal(sim.grabCrate(M, 'p1', 7), false); }
  assert.equal(p.hand.length, 2); assert.equal(q.hand.length, 0);
  // Drives on and parks far from where the gift was: it keeps the weapons.
  const away = sim.makeMove('p0', { x: p.x - 6, z: p.z });
  for (const M of [S, T]) sim.applyMoves(M, [away]);
  assert.equal(p.hand.length, 2); assert.equal(sim.hashState(S), sim.hashState(T));
  assert.equal(sim.grabCrate(S, 'p0', 7), false, 'not once aiming has begun');
});

test('a gift you drive onto can be used in the same round', () => {
  const S = match(), p = S.players[0];
  S.crates = [{ id: 1, x: p.x + 4, z: p.z }]; p.hand = [];
  sim.applyMoves(S, [sim.makeMove('p0', { x: p.x + 4, z: p.z })]);
  assert.equal(p.hand.length, 2); assert.equal(S.crates.length, 0);
  assert.equal(sim.cleanCommand(S, shot(S, 0, { w: p.hand[0] }), 'p0').w, p.hand[0]);
});

test('commands from other phones are sanitised', () => {
  const S = match(), p = S.players[0];
  assert.equal(sim.cleanCommand(S, { yaw: NaN }, 'p0'), null);
  assert.equal(sim.cleanCommand(S, shot(S, 0, {}), 'nobody'), null);
  assert.equal(sim.cleanMove(S, { x: 'a', z: 0 }, 'p0'), null);
  assert.equal(sim.cleanMove(S, undefined, 'p0'), null);
  p.hand = [];
  const c = sim.cleanCommand(S, { ...shot(S, 0, {}), power: 9e9, w: 'cracker' }, 'p0');
  assert.ok(c.power === 100 && c.w === 'snowball');
  assert.ok(Math.abs(sim.cleanMove(S, { x: p.x + 500, z: p.z }, 'p0').x - p.x) <= sim.FUEL + 0.01);
});

test('battle royale: the island shrinks each round to a minimum', () => {
  for (const turns of [false, true]) {
    const S = match({ mode: 'royale', turns, roster: roster(3) }), sizes = [S.land];
    for (let k = 0; k < 10 * (turns ? 3 : 1); k++) {
      S.players.forEach((p) => { p.hp = 100; });
      const round = S.round;
      sim.applyMoves(S, sim.activeIds(S).map((id) => botMove(S, id)));
      sim.runRound(S, []);
      if (S.round === round) assert.equal(S.land, sizes.at(-1), 'only shrinks once everyone has had a turn'); else sizes.push(S.land);
    }
    assert.deepEqual(sizes, [46, 41, 36, 31, 26, 21, 16, 16, 16, 16, 16]);
    // Outside is open water; the middle is untouched ground.
    assert.ok(sim.heightAt(S.H, 20, 0) < 0.5 && sim.heightAt(S.H, 0, 0) > 1);
    assert.ok(S.crates.every((c) => Math.hypot(c.x, c.z) < 16));
  }
});

test('battle royale: being caught outside hurts but puts you back on land', () => {
  const S = match({ mode: 'royale', roster: roster(3) }), [a, b, c] = S.players;
  Object.assign(a, { x: 44, z: 0 }); Object.assign(b, { x: 38, z: 0 }); Object.assign(c, { x: 0, z: 45, hp: 30 });
  sim.applyMoves(S, []); sim.runRound(S, []);
  assert.equal(a.hp, 65); assert.ok(Math.hypot(a.x, a.z) <= sim.landLimit(S.land));
  assert.equal(b.hp, 100); assert.equal(b.x, 38);
  assert.equal(c.alive, false);
});

test('battle royale: one drive is always enough, and bots manage it', () => {
  assert.ok(sim.SHRINK + 2.2 < sim.FUEL * 0.6);
  let caught = 0, turns = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const S = match({ seed, mode: 'royale', map: Object.keys(sim.MAPS)[seed % 4], roster: roster(6) });
    for (let k = 0; k < 7; k++) {
      sim.applyMoves(S, sim.activeIds(S).map((id) => botMove(S, id)));
      for (const p of S.players) { turns++; if (Math.hypot(p.x, p.z) > sim.landLimit(sim.nextLand(S))) caught++; p.hp = 100; }
      sim.runRound(S, []); S.players.forEach((p) => { p.alive = true; });
    }
  }
  assert.ok(caught / turns < 0.05, `${caught} of ${turns} caught outside`);
});

test('shots play one at a time, and the order rotates', () => {
  const S = match({ roster: roster(5) }), firsts = [];
  for (let r = 0; r < 3; r++) {
    sim.applyMoves(S, []);
    sim.startRound(S, sim.activeIds(S).map((id) => botCommand(S, id, 'normal')));
    const order = []; let more = true;
    while (more) {
      const flying = new Set(S.proj.map((b) => b.o));
      more = sim.stepRound(S);
      for (const e of S.events) if (e.e === 'fire' || e.e === 'heal') { assert.equal(flying.size, 0, 'fired while another shell was in the air'); order.push(e.i); }
      assert.ok(new Set(S.proj.map((b) => b.o)).size <= 1);
      S.events.length = 0;
    }
    assert.deepEqual(order, [0, 1, 2, 3, 4].map((k) => (k + r) % 5)); firsts.push(order[0]);
    sim.finishRound(S);
  }
  assert.deepEqual(firsts, [0, 1, 2]);
});

test('a tank knocked out before its turn still fires', () => {
  const S = match({ roster: roster(2) }), [a, b] = S.players;
  sim.applyMoves(S, []);
  b.x = a.x + 9; b.z = a.z; b.y = sim.heightAt(S.H, b.x, b.z); b.hp = 1; a.hand = ['cracker'];
  const aim = { ...botCommand(S, 'p0', 'hard'), w: 'cracker' };
  sim.startRound(S, [aim, shot(S, 1, {})]);
  const seen = []; while (sim.stepRound(S)) { S.events.forEach((e) => seen.push(e)); S.events.length = 0; }
  const ko = seen.findIndex((e) => e.e === 'ko' && e.i === 1), late = seen.findIndex((e) => e.e === 'fire' && e.i === 1);
  assert.ok(ko >= 0 && late > ko && seen[late].last === true);
});

test('knockout modes: the last to fall wins, not the highest scorer', () => {
  const S = match({ mode: 'last', roster: roster(3) }), [a, b, c] = S.players;
  Object.assign(a, { alive: false, out: 1, score: 400 }); Object.assign(b, { alive: false, out: 6, score: 40 }); Object.assign(c, { alive: false, out: 6, score: 90 });
  assert.equal(sim.winner(S).i, 2);
  assert.deepEqual(sim.standings(S).map((s) => s.i), [2, 1, 0]);
  S.cfg.teams = true; assert.equal(sim.winner(S).team, 0); // p0 and p2, thanks to p2
  b.alive = true; assert.equal(sim.winner(S).team, 1); assert.equal(sim.standings(S)[0].i, 1);
});

test('battle royale: blasted off the edge mid-round, you are pulled out at once', () => {
  const S = match({ mode: 'royale', turns: true, roster: roster(4) });
  S.land = 26; const p = S.players[2]; Object.assign(p, { x: 30, z: 0 });
  sim.applyMoves(S, []); Object.assign(p, { x: 30, z: 0 }); sim.runRound(S, []);
  assert.equal(S.round, 1); assert.equal(p.hp, 65); assert.ok(Math.hypot(p.x, p.z) < 24);
});

test('late joiners get a tank in party mode', () => {
  const S = match();
  sim.runRound(S, [], [{ id: 'late', name: 'Uncle', color: 5, hat: 1, team: 0 }]);
  const p = S.players.find((q) => q.id === 'late');
  assert.ok(p && p.alive && p.hand.length >= 4);
});
