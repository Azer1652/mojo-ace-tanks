import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as sim from '../js/sim.js';
import { trial } from '../js/trial.js';
import { TWISTS, JOKES } from '../js/twists.js';
import { SNOWBALL, scenes } from '../js/ghosts.js';
import { Talk, LINES, line } from '../js/talk.js';
import { Judge, plan, speed, caption } from '../js/replay.js';
import { newCup, award, rank, leaders, champions, isFinal, PLACE, SHOT_POINTS } from '../js/cup.js';
import { Host } from '../js/host.js';
import { WEAPONS } from '../js/weapons.js';
import { botCommand, botMove, botHaunt } from '../js/bot.js';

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
  let haunted = 0;
  for (const map of Object.keys(sim.MAPS)) for (const mode of ['party', 'last', 'royale']) for (const turns of [false, true]) for (const teams of [false, true]) {
    const cfg = { seed: 99, map, mode, turns, teams, rounds: 5, crackers: true, roster: roster(teams ? 6 : 5).map((r, i) => ({ ...r, boost: i === 1 ? 60 : 0 })) };
    const A = sim.createMatch(cfg), B = sim.createMatch(cfg);
    let C = sim.loadState(sim.saveState(A)), guard = 0;
    while (!A.over) {
      assert.ok(++guard < 400, `never ended ${map} ${mode} ${turns} ${teams}`);
      const moves = sim.activeIds(A).map((id) => botMove(A, id));
      const haunts = A.players.map((p) => { const h = sim.isGhost(A, p) && botHaunt(A, p.id); return h && { id: p.id, ...h }; }).filter(Boolean); if (haunts.length) haunted++;
      for (const S of [A, B, C]) { assert.equal(S.stage, 'move'); sim.applyMoves(S, JSON.parse(JSON.stringify(moves)), JSON.parse(JSON.stringify(haunts))); assert.equal(S.stage, 'aim'); }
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
        assert.ok(p.hp >= 0 && p.hp <= p.max);
      }
    }
    sim.winner(A);
  }
  assert.ok(haunted > 20, 'ghosts took part: ' + haunted);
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
    else if (w === 'armour') assert.equal(p.shield, 50);
    else if (w === 'santa') assert.ok(seen.has('swap') || seen.has('boom')); // a lonely landing just goes bang
    else if (WEAPONS[w].dig === 0) assert.ok(seen.has('boom') && !before.some((h, k) => h !== S.H[k]), w + ' leaves no crater');
    else assert.ok(before.some((h, k) => h !== S.H[k]), w + ' changed the ground');
  }
});

// Flat ground, no wind, and rivals placed relative to where a shot comes down.
function range(w, spots, o = {}) {
  const S = match({ roster: roster(spots.length + 1), ...o }), p = S.players[0];
  S.H.fill(6); S.wind = [0, 0]; S.crates = []; Object.assign(p, { x: -20, z: 0, y: 6, hp: 50, hand: [w] });
  const aim = shot(S, 0, { yaw: 90, pitch: 45, power: 60, w }), end = sim.tracePath(S, p, aim, w, 700);
  spots.forEach(([ahead, side], k) => Object.assign(S.players[k + 1], { x: end.x + ahead, z: end.z + side, y: 6 }));
  const log = []; sim.applyMoves(S, []); sim.startRound(S, [aim]);
  while (sim.stepRound(S)) { log.push(...S.events.map((e) => ({ ...e, t: S.t }))); S.events.length = 0; }
  return { S, p, foes: S.players.slice(1), end, log, of: (e) => log.filter((q) => q.e === e) };
}
const FAR = [0, 40];

test('new weapons: each does what its card says', () => {
  let r = range('frost', [[0, 0]]);
  assert.ok(r.foes[0].frozen && !r.p.frozen, 'frost freezes the one it hits');
  r = range('mistletoe', [[0, 0]]); assert.ok(r.p.hp > 65 && r.p.hp - 50 <= 100 - r.foes[0].hp, 'mistletoe gives health back');
  r = range('lights', [[4, 0], [12, 0], [20, 0], [28, 0]]);
  assert.equal(r.of('zap').length, 3); assert.deepEqual(r.foes.map((q) => q.hp < 100), [true, true, true, false], 'lights jump along three rivals');
  r = range('santa', [[5, 0], FAR]); assert.ok(Math.hypot(r.p.x - r.end.x - 5, r.p.z) < 0.5 && Math.abs(r.foes[0].x + 20) < 0.5, 'santa swaps places');
  r = range('wall', [FAR]); assert.ok(sim.heightAt(r.S.H, r.end.x, 5) > 10 && sim.heightAt(r.S.H, r.end.x, -5) > 10 && sim.heightAt(r.S.H, r.end.x + 6, 0) < 7, 'wall stands across the shot');
  r = range('train', [[14, 0], FAR]); assert.ok(r.of('boom')[0].x > r.end.x + 10 && r.foes[0].hp < 70, 'train drives on into someone');
  r = range('lord', [[10, 6], FAR]); assert.ok(r.of('leap').length >= 2 && r.foes[0].hp < 85, 'lord leaps at a rival');
  r = range('brandy', [[2, 0], FAR]); assert.ok(r.of('dmg').filter((e) => e.i === 1).length > 4 && r.foes[0].hp > 25, 'brandy burns bit by bit');
  r = range('geese', [FAR]); assert.equal(r.of('lay').length, 6); assert.equal(r.of('boom').length, 7);
  r = range('rings', [FAR]); { const x = r.of('boom').map((e) => e.x).sort((a, b) => a - b); assert.equal(x.length, 5); assert.ok(x[4] - x[0] > 6 && r.of('boom').every((e) => Math.abs(e.z) < 0.5), 'rings land in a line'); }
  r = range('lolly', [FAR]); assert.ok(r.end.z > 6, 'lolly curves right, ended at ' + r.end.z);
  r = range('chestnuts', [FAR]); assert.equal(r.of('boom').length, 6);
  r = range('hail', [FAR]); assert.equal(r.of('boom').length, 12);
  r = range('doves', [[6, 6], [6, -6]]); assert.ok(r.foes.every((q) => q.hp < 100), 'each dove finds someone');
  r = range('sneeze', [[1.5, 0]]); assert.ok(r.foes[0].x - r.end.x > 7 && r.foes[0].hp >= 65, 'sneeze moves more than it hurts: ' + (r.foes[0].x - r.end.x) + ', ' + r.foes[0].hp);
  r = range('bell', [[8, 0], [0, 8], [-8, 0]]); assert.ok(r.foes.every((q) => q.hp < 100), 'bell reaches everyone near');
  r = range('gatling', [[0, 0]]); assert.equal(r.of('pop').length, 23); assert.equal(r.of('boom').length, 24);
  r = range('silent', [[9, 0], [30, 0]]); assert.ok(r.of('boom')[0].t - r.of('hush')[0].t > 150 && r.foes[0].hp < 60 && r.foes[1].hp === 100, 'a long silence, then a very big bang');
  r = range('fruitcake', [[2, 0], FAR]); assert.equal(r.of('boom').length, 5); assert.ok(sim.heightAt(r.S.H, r.end.x, r.end.z) < 1);
  r = range('stampede', [[12, 9], [14, -9], FAR]); assert.ok(r.foes[0].hp < 80 && r.foes[1].hp < 80, 'the herd is wide');
  r = range('clementines', [FAR]); assert.equal(r.of('boom').length, 6);
  r = range('naughty', [[20, 20], [-10, -25], FAR]); assert.ok(r.foes.every((q) => q.hp < 100) && r.p.hp === 50, 'every rival, not you');
  r = range('blizzard', [FAR]); assert.equal(r.of('boom').length, 40);
  r = range('shovel', [FAR]); assert.ok(sim.heightAt(r.S.H, r.end.x, r.end.z) < 1, 'shovel digs right down');
});

test('a shield takes damage before health does, and counts as damage dealt', () => {
  const plain = range('bauble', [[0, 0]]), S = plain.S, took = 100 - plain.foes[0].hp;
  assert.ok(took > 35 && plain.p.score === took);
  for (const shield of [10, 60]) {
    const T = match({ roster: roster(2) }), [a, b] = T.players;
    T.H.fill(6); T.wind = [0, 0]; T.crates = []; Object.assign(a, { x: -20, z: 0, hand: ['bauble'] });
    const aim = shot(T, 0, { yaw: 90, pitch: 45, power: 60, w: 'bauble' }), end = sim.tracePath(T, { ...a, y: 6 }, aim, 'bauble', 700);
    Object.assign(b, { x: end.x, z: end.z, shield }); sim.applyMoves(T, []); sim.runRound(T, [aim]);
    assert.equal(b.shield, Math.max(0, shield - took)); assert.equal(b.hp, 100 - Math.max(0, took - shield)); assert.equal(a.score, took);
    assert.notEqual(sim.hashState(T), sim.hashState({ ...T, players: [a, { ...b, shield: b.shield + 1 }] }), 'phones compare shields too');
  }
  assert.ok(S);
});

test('a frozen tank misses exactly one drive', () => {
  const S = match(), p = S.players[0]; p.frozen = true;
  const m = sim.cleanMove(S, { x: p.x + 9, z: p.z, hull: 0 }, 'p0'); assert.ok(Math.abs(m.x - p.x) < 0.01, 'cannot drive');
  S.crates = [{ id: 5, x: p.x + 9, z: p.z }]; assert.equal(sim.canReach(S, 'p0', 5), false);
  const b = botMove(S, 'p0'); assert.ok(Math.hypot(b.x - p.x, b.z - p.z) < 0.02);
  sim.applyMoves(S, [m]); assert.equal(p.frozen, false); sim.runRound(S, []);
  assert.ok(Math.abs(sim.cleanMove(S, { x: p.x + 9, z: p.z, hull: 0 }, 'p0').x - p.x - 9) < 0.02, 'drives again');
});

test('gifts hold two to four things: weapons, health and shields', () => {
  const sizes = new Set(), mixes = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const S = match({ seed }), p = S.players[0]; Object.assign(p, { hp: 20, hand: [] });
    S.crates = [{ id: 1, x: p.x, z: p.z }]; S.events = []; sim.grabCrate(S, 'p0', 1);
    const e = S.events.find((q) => q.e === 'crate'), n = e.got.length + e.heal / sim.GIFT_HEAL + e.shield / sim.GIFT_SHIELD;
    assert.ok(e.got.length >= 1, 'always a weapon'); assert.equal(new Set(e.got).size, e.got.length, 'all different'); assert.deepEqual(p.hand, e.got); assert.equal(p.hp, 20 + e.heal); assert.equal(p.shield, e.shield);
    if (e.shield < sim.MAX_SHIELD && p.hp < 100) sizes.add(n);
    mixes.add(`${e.got.length > 1 ? 'W' : 'w'}${e.heal ? 'h' : ''}${e.shield ? 's' : ''}`);
  }
  assert.deepEqual([...sizes].sort(), [2, 3, 4]); assert.deepEqual([...mixes].sort(), ['W', 'Wh', 'Whs', 'Ws', 'wh', 'whs', 'ws'].sort());
});

test('nothing in a gift goes to waste', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const full = match({ seed }), p = full.players[0]; p.hand = Array(8).fill('bauble'); p.hp = 60;
    full.crates = [{ id: 1, x: p.x, z: p.z }]; sim.grabCrate(full, 'p0', 1); assert.equal(p.hand.length, 8); assert.ok(p.hp > 60 || p.shield > 0, 'full hand');
    const fit = match({ seed }), q = fit.players[0]; q.hand = [];
    fit.crates = [{ id: 1, x: q.x, z: q.z }]; sim.grabCrate(fit, 'p0', 1); assert.equal(q.hp, 100); assert.ok(q.hand.length + q.shield / 30 >= 2, 'full health');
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
  const got = p.hand.length;
  assert.ok(got >= 1); assert.equal(q.hand.length, 0); assert.equal(q.shield, 0);
  // Drives on and parks far from where the gift was: it keeps the weapons.
  const away = sim.makeMove('p0', { x: p.x - 6, z: p.z });
  for (const M of [S, T]) sim.applyMoves(M, [away]);
  assert.equal(p.hand.length, got); assert.equal(sim.hashState(S), sim.hashState(T));
  assert.equal(sim.grabCrate(S, 'p0', 7), false, 'not once aiming has begun');
});

test('a gift you drive onto can be used in the same round', () => {
  const S = match(), p = S.players[0];
  S.crates = [{ id: 1, x: p.x + 4, z: p.z }]; p.hand = [];
  sim.applyMoves(S, [sim.makeMove('p0', { x: p.x + 4, z: p.z })]);
  assert.ok(p.hand.length >= 1); assert.equal(S.crates.length, 0);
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
    const plans = sim.activeIds(S).map((id) => botCommand(S, id, 'normal')); sim.startRound(S, plans);
    const order = [], late = new Set(); let more = true; // knocked out before you could put on your armour or drink your cocoa: then you are skipped
    while (more) {
      const flying = new Set(S.proj.map((b) => b.o));
      more = sim.stepRound(S);
      for (const e of S.events) if (e.e === 'fire' || e.e === 'heal' || e.e === 'shield') { assert.equal(flying.size, 0, 'fired while another shell was in the air'); order.push(e.i); } else if (e.e === 'ko' && !order.includes(e.i) && sim.onSelf(WEAPONS[plans[e.i].w])) late.add(e.i);
      assert.ok(new Set(S.proj.map((b) => b.o)).size <= 1);
      S.events.length = 0;
    }
    const want = [0, 1, 2, 3, 4].map((k) => (k + r) % 5); assert.deepEqual(order, want.filter((k) => !late.has(k))); firsts.push(want[0]);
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

test('crackers: rounds 2, 5 and 8, never the same rule twice, each for one round', () => {
  for (const turns of [false, true]) {
    const S = match({ crackers: true, turns, rounds: 12, roster: roster(3) }), log = [];
    while (!S.over) {
      const T = sim.loadState(JSON.parse(JSON.stringify(sim.saveState(S))));
      sim.applyMoves(S, []); sim.startRound(S, []); while (sim.stepRound(S)); S.events.length = 0;
      sim.finishRound(S);
      for (const e of S.events) if (e.e === 'cracker') { assert.ok(TWISTS[e.twist] && JOKES[e.joke]); assert.equal(e.twist, S.twist); assert.equal(S.cracker, S.n); log.push([S.round, e.twist]); }
      // The host works the round out in one go. It must agree with the phones.
      sim.applyMoves(T, []); sim.runRound(T, []); assert.equal(sim.hashState(T), sim.hashState(S)); assert.equal(T.twist, S.twist);
      if (!S.over) assert.equal(!!S.twist, S.round % 3 === 2, `round ${S.round}`);
    }
    assert.deepEqual(log.map((l) => l[0]), [2, 5, 8, 11]); assert.equal(new Set(log.map((l) => l[1])).size, 4);
  }
  const off = match({ rounds: 5 }); while (!off.over) { sim.applyMoves(off, []); sim.runRound(off, []); assert.equal(off.twist, ''); }
});

test('crackers: every surprise rule does what it says', () => {
  const make = (twist) => { const S = match({ roster: roster(3) }); S.H.fill(6); S.crates = []; S.wind = [0, 0]; S.players.forEach((p, k) => { p.hp = 40; p.y = 6; p.hand = [['coal'], ['bauble', 'log'], []][k]; }); S.events = []; if (twist) sim.pullCracker(S, twist); return S; };
  const reach = (S) => { const p = S.players[0]; Object.assign(p, { x: -30, z: 0 }); const e = sim.tracePath(S, p, shot(S, 0, { yaw: 90, pitch: 45, power: 50 }), 'snowball', 900); return e.x - p.x; };
  assert.ok(reach(make('moon')) > reach(make()) * 1.5);
  const hit = (twist, ahead = 0) => { const S = make(twist), [a, b, c] = S.players; Object.assign(a, { x: -20, z: 0 }); Object.assign(c, { x: 0, z: 40 }); const aim = shot(S, 0, { yaw: 90, pitch: 45, power: 60 }), e = sim.tracePath(S, a, aim, 'snowball', 900); Object.assign(b, { x: e.x + ahead, z: 0.5, hp: 100 }); sim.applyMoves(S, []); sim.startRound(S, [aim]); while (sim.stepRound(S)) S.events.length = 0; return { lost: 100 - b.hp, slid: Math.hypot(b.x - e.x - ahead, b.z - 0.5) }; };
  assert.equal(hit('double').lost, hit().lost * 2);
  assert.ok(hit('icy', 2).slid > hit('', 2).slid * 1.5);
  assert.ok(hit('', 5.5).lost === 0 && hit('wide', 5.5).lost > 0);
  let S = match(); S.twist = 'gale'; S.cfg.crackers = true; S.round = 1; S.pulled = Object.keys(TWISTS).filter((k) => k !== 'gale'); sim.applyMoves(S, []); sim.runRound(S, []); assert.equal(S.twist, 'gale'); assert.ok(sim.windInfo(S).str >= 15);
  assert.ok(make('shields').players.every((p) => p.shield === 40));
  assert.ok(make('cocoa').players.every((p) => p.hp === 100));
  assert.ok(make('overkill').players.every((p) => WEAPONS[p.hand.at(-1)].tier === 4));
  assert.equal(make('gifts').crates.length, 4);
  assert.deepEqual(make('parcel').players.map((p) => p.hand), [[], ['coal'], ['bauble', 'log']]);
});

test('boosted players have more health and hit harder', () => {
  for (const boost of [0, 30, 60, 100]) {
    const S = match({ roster: roster(2).map((r, i) => ({ ...r, boost: i ? 0 : boost })) }), [a, b] = S.players;
    assert.equal(a.hp, 100 + boost); assert.equal(b.hp, 100);
    S.H.fill(6); S.crates = []; S.wind = [0, 0]; Object.assign(a, { x: -20, z: 0, y: 6, hp: 10, hand: ['cocoa'] });
    const aim = shot(S, 0, { yaw: 90, pitch: 45, power: 60 }), e = sim.tracePath(S, a, aim, 'snowball', 900); Object.assign(b, { x: e.x, z: 0 });
    sim.applyMoves(S, []); sim.runRound(S, [aim]); assert.equal(100 - b.hp, Math.round(WEAPONS.snowball.dmg * (1 + boost / 100)), 'boost ' + boost); assert.equal(a.score, 100 - b.hp);
    // Healing goes up to their own maximum, and they come back with it too.
    a.hp = 95 + boost; a.hand = ['cocoa']; sim.applyMoves(S, []); sim.runRound(S, [{ ...aim, w: 'cocoa' }]); assert.equal(a.hp, 100 + boost);
    a.alive = false; sim.applyMoves(S, []); sim.runRound(S, []); assert.ok(a.alive && a.hp === 100 + boost);
  }
  assert.equal(match({ roster: roster(2).map((r) => ({ ...r, boost: 9000 })) }).players[0].hp, 100, 'only the offered steps');
});

test('ghosts: only the knocked out, once a round, and only at the living', () => {
  const S = match({ mode: 'last', roster: roster(5) }), [a, b] = S.players;
  assert.equal(sim.cleanHaunt(S, { k: 'wind' }, 'p0'), null, 'alive'); a.alive = false;
  assert.deepEqual(sim.cleanHaunt(S, { k: 'snow', to: 'p1', x: 9 }, 'p0'), { id: 'p0', k: 'snow', to: 'p1' });
  for (const bad of [null, {}, { k: 'nuke', to: 'p1' }, { k: 'constructor' }, { k: 'snow' }, { k: 'snow', to: 'p0' }, { k: 'gift', to: 'nobody' }]) assert.equal(sim.cleanHaunt(S, bad, 'p0'), null, JSON.stringify(bad));
  const twice = { id: 'p0', k: 'snow', to: 'p1' };
  sim.applyMoves(S, [], [twice, twice]); assert.equal(b.hp, 100 - SNOWBALL); assert.equal(sim.cleanHaunt(S, twice, 'p0'), null);
  sim.runRound(S, []); assert.ok(sim.cleanHaunt(S, twice, 'p0'), 'again next round');
  const P = match(); P.players[0].alive = false; assert.equal(sim.cleanHaunt(P, twice, 'p0'), null, 'in party mode you just come back');
  const T = match({ mode: 'last', teams: true, roster: roster(4) }); T.players[0].alive = false;
  assert.equal(sim.cleanHaunt(T, { k: 'snow', to: 'p2' }, 'p0'), null, 'not at a teammate'); assert.ok(sim.cleanHaunt(T, { k: 'gift', to: 'p2' }, 'p0')); assert.ok(sim.cleanHaunt(T, { k: 'snow', to: 'p1' }, 'p0'));
});

test('ghosts annoy, but can never knock anyone out or win', () => {
  const S = match({ mode: 'last', roster: roster(8) }), v = S.players[0]; S.players.slice(2).forEach((p) => { p.alive = false; p.out = 1; });
  const all = S.players.slice(2).map((p) => ({ id: p.id, k: 'snow', to: 'p0' }));
  v.shield = 7; sim.applyMoves(S, [], all); assert.equal(v.shield, 0); assert.equal(v.hp, 100 - (3 * SNOWBALL - 7), 'only the first three hurt');
  assert.equal(S.events.filter((e) => e.e === 'haunt').length, 6);
  sim.runRound(S, []); v.hp = 3; S.twist = 'double'; sim.applyMoves(S, [], all); assert.ok(v.alive); assert.equal(v.hp, 1); assert.ok(S.players.slice(2).every((p) => p.score === 0 && p.st.haunts === 2));
});

test('ghosts: a gift lands beside someone, on land, and the wind really turns', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const S = match({ seed, mode: 'royale', roster: roster(4) }); S.land = seed % 2 ? 16 : 46; S.crates = []; S.players[0].alive = S.players[1].alive = false;
    const q = S.players[2], a = seed * 0.7, r = sim.landLimit(S.land) - 0.5; q.x = Math.sin(a) * r; q.z = Math.cos(a) * r; const was = S.wind.join();
    sim.applyMoves(S, [], [{ id: 'p0', k: 'gift', to: 'p2' }, { id: 'p1', k: 'wind' }]);
    assert.equal(S.crates.length, 1); const c = S.crates[0], d = Math.hypot(c.x - q.x, c.z - q.z);
    assert.ok(d > sim.REACH && d < 9, 'distance ' + d); assert.ok(Math.hypot(c.x, c.z) < sim.landLimit(S.land)); assert.notEqual(S.wind.join(), was); assert.ok(sim.windInfo(S).str >= 7);
  }
  assert.deepEqual(scenes([1, 2, 3, 4, 5].map((k) => ({ k: 'snow', to: 'p' + k }))).map((l) => l.length), [1, 1, 3]); assert.deepEqual(scenes([{ k: 'snow', to: 'a' }, { k: 'gift', to: 'a' }]).length, 1);
});

test('talking tanks: every phone says the same, about one remark a shot, and last words always', () => {
  for (const [k, l] of Object.entries(LINES)) { assert.ok(l.length >= 3, k); for (const t of l) assert.ok(t.length < 46, t); for (let n = 0; n < 99; n++) for (const who of ['Gran', '']) assert.ok(!/undefined|[{}]|^ | gets? no.*you| ,|, ?[.!?]/.test(line(k, n, who)), line(k, n, who)); }
  let shots = 0, lines = 0; const kinds = new Set();
  for (let seed = 1; seed <= 30; seed++) {
    const S = match({ seed, mode: 'last', roster: roster(5) }), T = sim.loadState(sim.saveState(S)), A = new Talk(), B = new Talk(), said = [[], []];
    for (let r = 0; r < 3 && !S.over; r++) {
      const cmds = sim.activeIds(S).map((id) => botCommand(S, id, 'normal'));
      [[S, A], [T, B]].forEach(([M, ear], k) => { sim.applyMoves(M, []); M.events.length = 0; sim.startRound(M, cmds); let more = true; while (more) { more = sim.stepRound(M); const kos = M.events.filter((e) => e.e === 'ko'), out = ear.hear(M.events, M); for (const e of kos) assert.ok(out.some((o) => o.i === e.i && LINES.ko.some((t) => o.text.startsWith(t.split('{')[0]))), 'last words'); if (!k) shots += M.events.filter((e) => e.e === 'fire').length; said[k].push(...out); M.events.length = 0; } sim.finishRound(M); M.events.length = 0; });
    }
    assert.deepEqual(said[0], said[1]); lines += said[0].length; for (const s of said[0]) for (const [k, l] of Object.entries(LINES)) if (l.includes(s.text)) kinds.add(k);
  }
  assert.ok(lines / shots > 0.45 && lines / shots < 1.25, `${lines} lines for ${shots} shots`);
  for (const k of ['hit', 'big', 'near', 'far', 'ko']) assert.ok(kinds.has(k), 'never heard ' + k);
});

test('shot of the match: the best shot is found, and plays back exactly the same', () => {
  let seen = 0, longest = 0; const kinds = new Set();
  for (let seed = 1; seed <= 26; seed++) {
    const S = match({ seed, map: Object.keys(sim.MAPS)[seed % 4], mode: ['party', 'royale', 'last'][seed % 3], teams: seed % 5 === 0, turns: seed % 7 === 0, rounds: 4, crackers: true, roster: roster(6) }), J = new Judge();
    for (let r = 0; r < 6 && !S.over; r++) {
      sim.applyMoves(S, sim.activeIds(S).map((id) => botMove(S, id))); S.events.length = 0;
      const cmds = sim.activeIds(S).map((id) => botCommand(S, id, 'hard')); J.start(S, cmds); sim.runRound(S, cmds, [], () => J.hear(S)); J.close();
    }
    const b = J.best && JSON.parse(JSON.stringify(J.best)); if (!b) continue; // as it arrives on a phone
    seen++; const p = plan(b); assert.ok(p, 'can be replayed'); assert.ok(p.fired < p.key && p.key <= p.end);
    let dmg = 0, kos = 0, t = 0, secs = 0; const w = [];
    while (t < p.end) { secs += 1 / 60 / speed(p, t); sim.stepRound(p.S); t++; for (const e of p.S.events) { if (e.e === 'fire') w.push([e.i, e.w]); if (e.o === b.i && b.hits.includes(e.i)) { if (e.e === 'dmg') dmg += e.amt + e.soak; if (e.e === 'ko') kos++; } } p.S.events.length = 0; }
    assert.deepEqual(w, [[b.i, b.w]], 'exactly one shot'); assert.ok(dmg > 0 && dmg <= b.dmg); if (p.end < p.key + 170) { assert.equal(dmg, b.dmg); assert.equal(kos, b.kos); }
    longest = Math.max(longest, secs); const c = caption(b); assert.ok(c.quip && c.stats[0] === b.dmg + ' damage'); kinds.add(c.quip);
  }
  assert.ok(seen >= 24, 'found ' + seen); assert.ok(longest < 15, 'longest replay ' + longest); assert.ok(kinds.size > 5);
});

test('shot of the match: skill beats firepower, people beat elves, friendly fire never counts', () => {
  const J = new Judge(), S = match({ teams: true }); S.players[0].bot = null; S.queue = [];
  const play = (i, w, evs, last) => { J.src = {}; S.events = [{ e: 'fire', i, w, last, x: S.players[i].x, z: S.players[i].z }, ...evs]; J.hear(S); J.close(); return J.best && J.best.w; };
  assert.equal(play(0, 'snowball', [{ e: 'dmg', i: 2, o: 0, amt: 90, soak: 0 }, { e: 'dmg', i: 0, o: 0, amt: 90, soak: 0 }]), null, 'own team and yourself');
  assert.equal(play(1, 'coal', [{ e: 'dmg', i: 0, o: 1, amt: 40, soak: 0 }]), 'coal'); assert.equal(play(0, 'snowball', [{ e: 'dmg', i: 1, o: 0, amt: 32, soak: 0 }]), 'snowball');
  assert.equal(play(0, 'fruitcake', [{ e: 'dmg', i: 1, o: 0, amt: 50, soak: 0 }]), 'snowball'); assert.equal(play(0, 'coal', [{ e: 'dmg', i: 1, o: 0, amt: 10, soak: 5 }, { e: 'ko', i: 1, o: 0 }]), 'coal'); assert.equal(J.best.kos, 1);
});

test('family cup: places, ties, elves, the shot bonus and a double final', () => {
  const people = [['a', 'Gran'], ['b', 'Tom'], ['c', 'Ann']], team = people.map(([id, name], k) => ({ id, name, color: k, hat: k, team: k % 2 })), elf = { id: 'bot-1', name: 'Tinsel', color: 7, hat: 0, bot: 'hard', team: 1 };
  const played = (scores, o = {}) => { const S = match({ roster: [...team, elf], ...o }); S.players.forEach((p, i) => { p.score = scores[i]; }); S.over = true; return S; }, cup = newCup(3);
  award(cup, sim.result(played([50, 80, 80, 999]), { id: 'a', icon: '🎬' })); const pts = () => Object.fromEntries(rank(cup).map((e) => [e.name, e.pts]));
  assert.deepEqual(pts(), { Tom: PLACE[0], Ann: PLACE[0], Gran: PLACE[2] + SHOT_POINTS }, 'a tie shares first place; the elf is not in it'); assert.deepEqual(leaders(cup).sort(), ['b', 'c']); assert.equal(isFinal(cup), false);
  award(cup, sim.result(played([90, 80, 10, 0]), { id: 'bot-1', icon: '🎬' })); assert.deepEqual(pts(), { Tom: 17, Gran: 17, Ann: 15 }); assert.ok(isFinal(cup)); assert.equal(cup.done, false);
  award(cup, sim.result(played([90, 10, 20, 0]), { id: 'c', icon: '🎬' })); assert.deepEqual(pts(), { Gran: 37, Ann: 33, Tom: 27 }, 'the final counts double'); assert.ok(cup.done && cup.double); assert.equal(champions(cup), 'Gran');
  const t = newCup(3); award(t, sim.result(played([10, 5, 10, 0], { teams: true }), null)); assert.deepEqual(rank(t).map((e) => [e.name, e.pts, e.rank]), [['Gran', 8, 1], ['Ann', 8, 1], ['Tom', 3, 3]]); assert.equal(champions(t), 'Gran and Ann');
});

test('family cup: someone on a shared phone, or away for a match, keeps their points', () => {
  const cup = newCup(5), go = (list) => { const S = match({ roster: list.map(([id, name], k) => ({ id, name, color: k, hat: 0, team: 0 })) }); S.players.forEach((p, i) => { p.score = 100 - i; }); award(cup, sim.result(S, null)); };
  go([['x1', 'Gran'], ['seat-1', 'Tom']]); go([['x1', 'Gran'], ['seat-9', ' tom'], ['y', 'Tom']]); go([['y', 'Tom']]);
  assert.deepEqual(rank(cup).map((e) => [e.id, e.pts]), [['x1', 20], ['y', 15], ['seat-9', 14]], 'two Toms at once stay apart'); assert.equal(cup.table.length, 3); assert.equal(cup.table.find((e) => e.id === 'x1').gain, 0);
});

test('family cup: the host adds up matches, can pause, and carries on another day', () => {
  let kept = null; const out = [], keepCup = (c) => { kept = c && JSON.parse(JSON.stringify(c)); };
  const play = (h) => { h.start(); for (let g = 0; !h.S.over && g < 90; g++) { h.phase = 'move'; h.trips = []; h.done.clear(); const real = h.beginStage; h.beginStage = () => {}; h.park(sim.activeIds(h.S), (id) => h.roster.find((r) => r.id === id)); h.beginStage = real; h.done.clear(); for (const id of sim.activeIds(h.S)) h.done.set(id, botCommand(h.S, id, 'hard')); h.fire(sim.activeIds(h.S), (id) => h.roster.find((r) => r.id === id)); } };
  const open = (cup) => { const h = new Host({ deliver: (m) => out.push(m), settings: { rounds: 2 }, cup, keepCup }); clearInterval(h.timer); h.add({ id: 'a', name: 'Gran', color: 1, hat: 0 }); h.add({ id: 'b', name: 'Tom', color: 2, hat: 0 }); h.addBot('hard'); return h; };
  let h = open(null); play(h); assert.equal(h.cup, null, 'off by default'); assert.equal(out.filter((m) => m.t === 'shot').length, 1); assert.equal(out.at(-1).cup, null);
  h.change({ cup: 3 }); play(h); assert.equal(kept.played, 1); assert.equal(kept.table.length, 2, 'no elves');
  h.change({ cup: 0 }); assert.equal(h.lobbyMsg().cup.paused, true); const was = JSON.stringify(h.cup.table); play(h); assert.equal(JSON.stringify(h.cup.table), was, 'a paused cup does not count'); h.change({ cup: 3 });
  h = open(JSON.parse(JSON.stringify(kept))); assert.equal(h.set.cup, 3); play(h); play(h); assert.ok(kept.done); assert.equal(kept.played, 3); const last = out.at(-1); assert.equal(last.t, 'lobby'); assert.ok(last.cup.done && last.playing);
  h.start(); assert.equal(h.cup.played, 0, 'then a new cup begins'); assert.equal(h.cup.table.length, 0); h.dropCup(); assert.equal(kept, null);
});

test('any settings, any weapon and any nonsense: matches end, phones agree, numbers stay sane', () => {
  for (let s = 5001; s <= 5060; s++) { const r = trial(s); assert.deepEqual(r.problems, [], 'seed ' + s); }
});

test('parking next to someone at the edge never pushes them off the island', () => {
  const S = sim.createMatch({ seed: 5, map: 'hills', mode: 'royale', rounds: 8, roster: ['a', 'b', 'c'].map((id, k) => ({ id, name: id, color: k, hat: k, team: 0 })) });
  S.land = sim.MIN_LAND; const max = sim.landLimit(S.land);
  S.players.forEach((p) => { p.x = max - 3; p.z = 0; }); sim.applyMoves(S, S.players.map((p) => sim.makeMove(p.id, { x: max, z: 0, hull: 0 })));
  for (const p of S.players) assert.ok(Math.hypot(p.x, p.z) <= max + 1e-9, `${p.id} at ${Math.hypot(p.x, p.z)}`);
  const hp = S.players.map((p) => p.hp); sim.runRound(S, []); assert.deepEqual(S.players.map((p) => p.hp), hp, 'nobody fell off');
});

test('the check page knows the right fingerprint', () => {
  let print = 0; for (let s = 1; s <= 12; s++) print = Math.imul(print ^ trial(s).print, 16777619) >>> 0;
  assert.equal(Number(/FINGERPRINT = (\d+)/.exec(readFileSync(new URL('../js/check.js', import.meta.url), 'utf8'))[1]), print);
});
