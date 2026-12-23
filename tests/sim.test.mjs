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
  for (const map of Object.keys(sim.MAPS)) for (const mode of ['party', 'last']) for (const turns of [false, true]) for (const teams of [false, true]) {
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
      assert.ok(ticks < 60 * 30, 'round timed out');
      sim.runRound(B, JSON.parse(JSON.stringify(cmds)));
      sim.runRound(C, cmds);
      C = sim.loadState(sim.saveState(C));
      assert.equal(sim.hashState(A), sim.hashState(B));
      assert.equal(sim.hashState(A), sim.hashState(C));
      for (const p of A.players) {
        assert.ok([p.x, p.y, p.z, p.hp].every(Number.isFinite));
        assert.ok(Math.hypot(p.x, p.z) <= sim.ARENA_R + 0.01);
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

test('late joiners get a tank in party mode', () => {
  const S = match();
  sim.runRound(S, [], [{ id: 'late', name: 'Uncle', color: 5, hat: 1, team: 0 }]);
  const p = S.players.find((q) => q.id === 'late');
  assert.ok(p && p.alive && p.hand.length >= 4);
});
