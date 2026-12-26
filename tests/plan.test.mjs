// The planner may only leave out what cannot matter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROTOCOL } from '../js/config.js';
import { readFileSync, readdirSync } from 'node:fs';
import { TESTS, KINDS, QUICK } from './list.mjs';
import { GAMES, about, choose, divide } from './plan.mjs';

const names = (files) => choose(files).tests.map((t) => t.name);

test('no test is forgotten', () => {
  assert.equal(new Set(TESTS.map((t) => t.name)).size, TESTS.length); const files = new Set(TESTS.map((t) => t.name.split(' ')[0]));
  for (const f of readdirSync(new URL('.', import.meta.url))) { const m = f.match(/^(.+)\.e2e\.cjs$/); if (m && m[1] !== 'engine' /* only for Macs */) assert.ok(files.has(m[1]), `${f} is not in tests/list.mjs`); }
  for (const t of TESTS) { assert.ok(KINDS[t.kind] && t.secs > 0, t.name); for (const g of t.about) assert.ok(g === 'check' || GAMES.includes(g), t.name); }
  for (const g of GAMES) for (const kind of Object.keys(KINDS)) assert.ok(TESTS.some((t) => t.kind === kind && t.about.includes(g)), `${g} has no test of the kind "${kind}"`);
  for (const g of GAMES) if (!['tanks', 'race', 'kart', 'golf'].includes(g)) for (const part of g === 'rally' /* never on one phone */ ? ['alone', 'phones'] : ['alone', 'shared', 'phones']) assert.ok(TESTS.some((t) => t.name === `game ${g} ${part}`), `${g} needs its usual tests: see tests/players.cjs`);
  for (const l of Object.values(QUICK)) for (const n of l) assert.ok(TESTS.some((t) => t.name === n), n);
});

test('a new game tells old tabs to refresh, because they do not know it', () => {
  assert.deepEqual({ games: GAMES.length, PROTOCOL }, { games: 14, PROTOCOL: 22 }, 'one more game? Then add one to PROTOCOL in js/config.js, and to both numbers here');
});

test('every game plays an evening before the site goes live, and all of them are counted', () => {
  const yml = readFileSync(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8'); assert.deepEqual(yml.match(/ G="(.+)"/)[1].split(' ').sort(), GAMES.filter((g) => g !== 'tanks').sort()); assert.ok(yml.includes('= "$(echo $G | wc -w)"'), 'counted by hand goes wrong with the next game');
});

test('everything is done once, in fair shares', () => {
  for (const tests of [TESTS, choose(['js/golf/view.js']).tests, choose(['README.md']).tests]) {
    const share = divide(tests); assert.deepEqual(share.flatMap((s) => s.tests.split(';')).sort(), tests.map((t) => t.name).sort()); assert.ok(share.length <= 20, 'more computers than GitHub lends');
    for (const s of share) for (const n of s.tests.split(';')) assert.equal(TESTS.find((t) => t.name === n).kind, s.kind);
  }
  // Twenty computers is all we get, so every new game makes the shares a little longer. What a game may cost: about fifty seconds of everybody's time.
  const longest = Math.max(...divide(TESTS).map((s) => s.secs)); assert.ok(longest < 50 * GAMES.length, `the longest share takes ${longest} s: a game has more tests than twenty computers can do in time`);
});

test('a change gets the tests it needs', () => {
  const golf = names(['js/golf/view.js']); assert.ok(golf.length < TESTS.length / 3); for (const n of ['rules', 'golf solo', 'golf net', 'evening storm golf 1', 'webkit golf', 'live golf', 'safety check']) assert.ok(golf.includes(n), n); assert.ok(!golf.some((n) => /race|kart |tanks/.test(n)), golf.join());
  for (const f of ['js/race/car.js', 'css/race.css', 'sounds/race.mp3', 'js/toys/race.js']) assert.deepEqual(about(f).filter((g) => g !== 'check').sort(), ['kart', 'race', 'rally'], f + ': the kart race and the rally are races too');
  assert.deepEqual(about('js/kart/items.js'), ['kart']); assert.ok(about('js/sim.js').includes('golf'), 'golf borrows from the tanks'); assert.deepEqual(about('js/bot.js'), ['tanks']);
  assert.deepEqual(names(['README.md', 'AGENTS.md', 'CLAUDE.md', 'docs/testing.md', 'art/golf.py']), ['rules']); assert.ok(names(['tests/ghost.e2e.cjs']).includes('ghost solo')); assert.ok(names(['tests/live.e2e.cjs']).includes('relay chromium,webkit golf'));
  // What every game uses, and whatever nobody has heard of, needs everything.
  for (const f of ['js/room.js', 'js/main.js', 'js/games.js', 'js/config.js', 'js/toys.js', 'index.html', 'css/style.css', 'vendor/three.min.js', 'tests/list.mjs', 'tests/light.cjs', 'tests/lab.mjs', '.github/workflows/check.yml', 'package.json', 'js/new.js']) assert.ok(choose(['js/golf/view.js', f]).all, f);
});
