// What somebody reads who does not get in, and that it gives nobody's address away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { short, explain } from '../js/why.js';

test('addresses: at home in full, outside only a mark, the same for the same', () => {
  for (const a of ['192.168.1.23', '10.0.0.4', '172.20.1.1', '100.70.3.2', '169.254.1.1']) assert.equal(short(a), a);
  for (const a of ['81.243.17.99', '100.128.3.2', '172.32.1.1', '2a02:1810:c3f:9900:18b2:44ff:fe01:77']) { const s = short(a); assert.equal(s, short(a)); assert.ok(!s.includes(a.slice(7)), s); assert.ok(s.length < 14); }
  assert.notEqual(short('81.243.17.99'), short('81.243.17.98')); assert.equal(short('2a02:1810:c3f:9900:18b2:44ff:fe01:77'), short('2A02:1810:c3f:9900:1:2:3:4'), 'two phones in one house'); assert.equal(short('4f1c2a.local'), 'hidden'); assert.equal(short(undefined), 'hidden');
});
test('how far they got, in words', () => {
  const w = { step: 0, gone: false, tries: 2, spent: 31.5, mine: null, theirs: null }, words = (o) => explain({ ...w, ...o }).steps.map(([ok, t]) => `${ok ? '+' : '-'}${t}`);
  assert.deepEqual(words({}).map((s) => s[0]), ['-']); assert.deepEqual(words({ step: 1 }).map((s) => s[0]), ['+', '-']); assert.match(words({ step: 1 })[1], /does not answer/); assert.match(words({ step: 1, gone: true })[1], /not open/); assert.match(words({ step: 2 })[2], /^-.*cannot reach/); assert.deepEqual(words({ step: 3 }).map((s) => s[0]), ['+', '+', '+', '-']);
  assert.match(explain(w).text, /^Waiting 32s, try 2, step 0\nThis phone: no word$/);
});
test('whatever another phone sends, it stays a bit of text', () => {
  for (const theirs of [5, 'x', {}, { who: { a: 1 }, own: 'no', pairs: [null, {}, '<b>'.repeat(5000)], secs: 'soon' }, { own: Array(9999).fill('a'), states: 3 }]) { const { text } = explain({ step: 2, tries: 1, spent: 40, mine: null, theirs }); assert.equal(typeof text, 'string'); assert.ok(text.length < 3000, String(text.length)); }
});
