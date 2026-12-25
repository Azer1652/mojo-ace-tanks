// Every level of Yule Nukem: can you get everywhere, do the toys behave, and can it be won?
import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, KEYS, BOSSES } from '../js/yule/level.js';
import { level, after, ORDER } from '../js/yule/levels.js';
import { fits, paths, cellAt, shut, RISE } from '../js/yule/world.js';
import { newToys, add, step, doors, KINDS } from '../js/yule/foes.js';
import { newHero, WIDE } from '../js/yule/hero.js';
import { GOODS, take } from '../js/yule/arms.js';
import { next } from '../js/yule/way.js';
import { dice, night, LEVELS, every, at } from './yule.kit.mjs';

const none = new Set();
for (const L of LEVELS) test(`${L.name}: closed all round, and everything can be reached`, () => {
  const start = { x: L.starts[0][0], y: L.starts[0][1] }, done = [], keys = [], text = (i) => `${i % L.w}, ${Math.floor(i / L.w)}`; assert.ok(L.starts.length >= 8); for (const [x, y] of L.starts) assert.ok(fits(L, x, y, 0, WIDE, none));
  for (let x = 0; x < L.w; x++) for (const y of [0, L.h - 1]) assert.ok(L.wall[y * L.w + x], 'a hole in the edge'); for (let y = 0; y < L.h; y++) for (const x of [0, L.w - 1]) assert.ok(L.wall[y * L.w + x], 'a hole in the edge');
  for (let i = 0; i < L.wall.length; i++) if (!L.wall[i]) { const x = i % L.w, y = Math.floor(i / L.w); assert.ok(L.parts.some((p) => x >= p.at[0] && y >= p.at[1] && x <= p.at[2] && y <= p.at[3]), `no part of the level at ${text(i)}`); }
  // Walk about, take what there is, press what can be pressed, and see whether that opens the rest.
  const walked = () => { const seen = new Set([at(L, start)]), q = [...seen]; while (q.length) { const i = q.pop(); for (const j of [i + 1, i - 1, i + L.w, i - L.w]) { const D = L.doors[L.door[j]]; if (seen.has(j) || L.wall[j] || L.crate[j] || L.pool[j] || L.floor[j] > L.floor[i] + RISE || (D && (/gold|red/.test(D.kind) ? !keys.includes(D.kind) : /shutter|closet/.test(D.kind) && !done.includes(D.on)))) continue; seen.add(j); q.push(j); } } return seen; };
  let seen; for (let more = true; more;) { more = false; seen = walked(); const now = (on) => { if (!done.includes(on)) { done.push(on); more = true; } }; for (const t of L.things) if (GOODS[t.kind] && seen.has(at(L, t))) { now(t.kind); if (KEYS[t.kind] && !keys.includes(KEYS[t.kind])) keys.push(KEYS[t.kind]); } for (const b of L.buttons) { assert.ok(b.x !== undefined, 'nobody can get at this button'); if (seen.has(at(L, b))) now(b.on); } L.step.forEach((on, i) => { if (on && seen.has(i)) now(on); }); for (const of of new Set(L.things.filter((t) => t.of).map((t) => t.of))) if (L.things.every((t) => t.of !== of || ((!t.on || done.includes(t.on)) && seen.has(at(L, t))))) now(of + '!'); }
  for (const t of L.things) { const i = at(L, t); assert.ok(seen.has(i), `${t.kind} at ${text(i)}`); if (!KINDS[t.kind]) continue; assert.ok(!t.on || done.includes(t.on), `${t.kind} waits for ${t.on}`); assert.ok(!L.crate[i] && fits(L, t.x, t.y, L.floor[i], KINDS[t.kind].r * 0.9, none), `no room for ${t.kind} at ${text(i)}`); }
  for (const D of L.doors) { assert.ok(!/shutter|closet/.test(D.kind) || done.includes(D.on), `${D.kind} ${D.on} never opens`); for (const [x, y] of D.cells) { const side = (dx, dy) => { const j = (y + dy) * L.w + x + dx; return L.wall[j] || L.door[j] === D.id; }; assert.ok((side(1, 0) && side(-1, 0)) || (side(0, 1) && side(0, -1)), `a door that hangs loose at ${x}, ${y}`); } }
  L.checks.forEach((c, k) => { assert.equal(c.id, k + 1); assert.ok(seen.has(at(L, c)) && Math.hypot(c.x - start.x, c.y - start.y) > 8); }); assert.ok(L.checks.length > 0 && L.doors.some((d) => d.kind === 'secret')); for (const e of L.exit) assert.ok(seen.has(at(L, e))); assert.ok(L.exit.length > 0 !== !!L.boss, 'a way out, or a boss');
  // Wherever you walk or fall down, there is always a way on: nobody ends up in a pit.
  const fine = new Set((L.exit.length ? L.exit : [start]).map((e) => at(L, e))), todo = [...fine]; while (todo.length) { const j = todo.pop(); for (const i of [j + 1, j - 1, j + L.w, j - L.w]) if (!fine.has(i) && !L.wall[i] && !L.crate[i] && !L.pool[i] && L.floor[j] <= L.floor[i] + RISE) { fine.add(i); todo.push(i); } } assert.deepEqual([...seen].filter((i) => !fine.has(i) && !L.pool[i]).map(text), [], 'no way out from here');
  // Something is behind the secret wall, and the way to the end does not lead through it.
  const plain = paths(L, [start], new Set(L.doors.filter((d) => d.kind !== 'secret').map((d) => d.id))); assert.ok(L.things.some((t) => t.kind === '$' && plain[at(L, t)] === 255)); for (const t of L.things) if (KEYS[t.kind]) assert.ok(plain[at(L, t)] < 255 || L.w > 100); for (const e of L.exit) assert.ok(plain[at(L, e)] < 255 || L.w > 100);
  // The arrow always knows what to do next, until it is done.
  const open = new Set(L.doors.filter((d) => d.kind === 'door').map((d) => d.id)), h = newHero(start.x, start.y), got = [], had = [], taken = new Set(), foes = L.things.filter((t) => t.kind === L.boss).map((t) => ({ ...t, act: 'sleep' })), way = []; for (const k of L.kit || '') take(h, k);
  for (let k = 0; k < 30; k++) { const n = next(L, h, { open: [...open], keys: got, done: had, foes, taken, arms: false }); assert.ok(n, 'where to now? ' + way); way.push(n.name); Object.assign(h, { x: n.x, y: n.y }); if (n.name === 'The way out' || KINDS[L.boss]?.name === n.name) break; const t = L.things.find((q) => GOODS[q.kind] && q.x === n.x && q.y === n.y), b = L.buttons.find((q) => q.x === n.x && q.y === n.y); if (t) { taken.add(t.id); take(h, t.kind); if (KEYS[t.kind]) got.push(KEYS[t.kind]); } const on = t ? t.kind : b ? b.on : L.step[at(L, n)]; had.push(on); for (const d of L.doors) if (d.on === on) open.add(d.id); }
  assert.match(way.at(-1), L.boss ? new RegExp(KINDS[L.boss].name) : /way out/);
});
test('nine levels, one after the other', () => { assert.equal(ORDER.length, 9); assert.equal(after(ORDER[0]), ORDER[1]); assert.equal(after(ORDER.at(-1)), null); assert.deepEqual(LEVELS.map((l) => l.boss || '').join(''), 'BUM'); assert.equal(new Set(LEVELS.map((l) => l.name)).size, 9); assert.deepEqual([...new Set(LEVELS.flatMap((l) => l.things.map((t) => t.kind).filter((k) => KINDS[k])))].sort(), Object.keys(KINDS).sort(), 'every toy is somewhere'); assert.ok([...BOSSES].every((k) => KINDS[k].boss)); });
for (const L of LEVELS) test(`${L.name}: toys never walk through walls or cocoa${L.boss ? ', and the boss stays at home' : ''}`, () => {
  const R = dice(9), W = newToys(L, 4, 'wild', R), ev = [], h = newHero(L.starts[0][0], L.starts[0][1]), spots = [...L.checks, ...(L.boss ? [L.den, L.den] : L.exit)]; W.open = [...every(L)]; for (const t of L.things) if (t.on) add(W, t.kind, t.x, t.y, L.floor[at(L, t)], 0); for (const f of W.foes) f.act = KINDS[f.kind].boss ? 'roar' : 'walk';
  for (let k = 0; k < 3000; k++) { if (k % 400 === 0) { const c = spots[(k / 400) % spots.length]; Object.assign(h, { x: c.x + (L.boss ? 2 + (k / 400) % 3 : 0), y: c.y, z: 0 }); } step(L, W, [{ i: 0, x: h.x, y: h.y, z: 0, ok: true }], ev, R); for (const f of W.foes) { if (f.act === 'gone') continue; const i = cellAt(L, f.x, f.y), K = KINDS[f.kind]; assert.ok(!shut(L, i, doors(W)) && (K.fly || (!L.crate[i] && !L.pool[i])), `${f.kind} in a wall at ${f.x / CELL}, ${f.y / CELL}`); if (K.boss) assert.equal(L.part[i], L.lair); } }
  if (L.boss) { assert.ok(ev.some((e) => e.e === 'boom'), 'the ground shakes'); assert.ok(ev.some((e) => e.e === 'shot' && e.s.from === W.foes.find((f) => f.kind === L.boss).id), 'the boss shoots'); }
});
for (const [k, id] of ORDER.entries()) test(`elves get to the end of ${level(id).name}`, () => {
  for (const [elves, mood, seed] of [[['easy'], 'gentle', 1 + k], [['normal', 'easy', 'hard'], 'lively', 2 + k], ...(k % 4 === 2 ? [[Array(8).fill('normal'), 'night', 3]] : [])]) {
    const e = night([], elves, { demo: true, seed, set: { mood, level: id } }); try { e.host.start(); let big = 0; e.on(15 * 60e3, (t) => { if (t % 30000 === 0) big = Math.max(big, JSON.stringify(e.host.keeps()).length); }); assert.equal(e.host.phase, 'over', `${elves} ${mood} ${seed}`); assert.ok(big < 60000, 'too much to remember: ' + big); const m = e.heard.find((q) => q.t === 'over'); assert.equal(m.rank.length, elves.length); assert.ok(m.men[m.rank[0]].pts > 100); } finally { e.end(); }
  }
});
