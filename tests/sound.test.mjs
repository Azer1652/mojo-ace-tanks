// The sounds as far as they can be checked without a browser. Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SHEETS, MADE } from '../js/soundlist.js';
import { SONGS, SETS, compose } from '../js/music.js';
import { names } from '../js/samples.js';
import { names as yuleNames } from '../js/yule/sounds.js';
import { LAND } from '../js/stack/sounds.js';

const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('the files are the ones the list was made for, and small', () => {
  let all = 0; assert.deepEqual(readdirSync(new URL('../sounds', import.meta.url)).filter((f) => f.endsWith('.mp3')).sort(), Object.keys(SHEETS).map((f) => f + '.mp3').sort());
  for (const f of Object.keys(SHEETS)) { const u = new URL(`../sounds/${f}.mp3`, import.meta.url); all += statSync(u).size; assert.equal(createHash('sha1').update(readFileSync(u)).digest('hex').slice(0, 8), MADE[f], f + ': run art/sound/build.py again'); }
  // A phone fetches what every game uses, the carols, and only the game at hand.
  const size = (f) => statSync(new URL(`../sounds/${f}.mp3`, import.meta.url)).size, base = size('common') + size('orchestra'); for (const f of Object.keys(SHEETS)) if (f !== 'common' && f !== 'orchestra') assert.ok(base + size(f) < 1.4e6, `${f} with what goes along: ${base + size(f)}`); for (const [f, too] of [['snow', 'fort'], ['race', 'rally']]) assert.ok(base + size(f) + size(too) < 1.45e6, `${f} and ${too}: ${base + size(f) + size(too)}`); assert.ok(all < 4.6e6, `everything together: ${all}`);
});
test('every name is in one file only, and sounds do not overlap', () => {
  const seen = new Set();
  for (const [f, l] of Object.entries(SHEETS)) { const cuts = []; for (const [n, v] of Object.entries(l)) { assert.ok(!seen.has(n), n + ' is there twice'); seen.add(n); const t = v.slice(v[1] === 'loop' ? 2 : 1); assert.ok(t.length && t.length % 2 === 0, n); for (let k = 0; k < t.length; k += 2) cuts.push([t[k], t[k] + t[k + 1], n]); } cuts.sort((a, b) => a[0] - b[0]); for (let k = 1; k < cuts.length; k++) assert.ok(cuts[k][0] >= cuts[k - 1][1] + 0.06, `${f}: ${cuts[k - 1][2]} runs into ${cuts[k][2]}`); }
});
test('every sound the games ask for by name is there', () => {
  const have = names(), ask = (src, re) => [...src.matchAll(re)].map((m) => m[1]); let n = 0;
  for (const f of ['js/audio.js', 'js/race/sounds.js', 'js/rally/sounds.js', 'js/golf/sounds.js', 'js/box/sounds.js', 'js/yule/sounds.js', 'js/curl/sounds.js', 'js/ice/sounds.js', 'js/drop/sounds.js', 'js/bomb/sounds.js', 'js/sled/sounds.js', 'js/stack/sounds.js', 'js/snow/sounds.js', 'js/game.js']) for (const name of ask(read(f), /\b(?:S|drone)\('(\w+)'/g)) { assert.ok(have[name] || name === 'boom', `${f} asks for ${name}`); n++; } assert.ok(n > 60); for (const name of Object.values(yuleNames)) assert.ok(have[name], 'yule asks for ' + name); for (const name of LAND) assert.ok(have[name], 'a present lands with ' + name);
  const audio = read('js/audio.js'); for (const name of [...ask(audio, /^ {2}(\w+): '[a-z ]+'/gm), 'boom1', 'boom2', 'boom3', 'fire', 'firebig', 'gold', 'spark', 'slip', 'trample', 'bonk', 'hit', 'putt', 'chip', 'motor1', 'motor2', 'motor3']) assert.ok(have[name], name);
});
test('all bars of all carols add up, and so do the chords', () => {
  const beats = (b) => b.trim().split(/\s+/).reduce((a, t) => a + +(t.split(':')[1] || 1), 0);
  for (const [name, s] of Object.entries(SONGS)) {
    const bars = s.tune.split('|'), up = s.up ? beats(s.up) : 0; bars.forEach((b, k) => assert.ok(Math.abs(beats(b) - s.time) < 1e-6 || (k === bars.length - 1 && Math.abs(beats(b) + up - s.time) < 1e-6), `${name}, bar ${k + 1}: ${beats(b)} beats`));
    assert.equal(s.chords.split('|').length, bars.length, name);
  }
});
test('the band can play every note it is given', () => {
  const have = Object.keys(names());
  for (const list of Object.values(SETS)) for (const p of list) {
    const q = compose(p), notes = q.beats.flat(); assert.ok(q.beats.length * q.beat > 25, p + ' is long enough');
    for (const n of notes) {
      assert.ok(n.at >= 0 && n.at < 1.01 && n.v > 0 && n.v < 0.8 && n.l >= 0, JSON.stringify(n)); if (!n.n) { assert.ok(names()[n.i], n.i); continue; }
      const keys = have.filter((k) => k.replace(/\d+$/, '') === n.i && /\d\d$/.test(k)).map((k) => +k.slice(-2)); assert.ok(keys.length && Math.min(...keys.map((k) => Math.abs(k - n.n))) <= 7, `${p}: ${n.i} cannot play ${n.n}`);
    }
    assert.ok(Math.max(...q.beats.map((b) => b.length)) <= 24, p + ' is not too much for a phone');
  }
});
