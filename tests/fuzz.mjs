// Random matches with random (and nonsensical) commands. Prints one fingerprint
// for the lot, which must be the same in every JavaScript engine.
// Usage: node tests/fuzz.mjs <first seed> <how many>
import { trial } from '../js/trial.js';
const [from = 1, n = 200] = process.argv.slice(2).map(Number), used = {}, t0 = performance.now(); let print = 0, bad = 0, volleys = 0, longest = 0, slow = 0;
for (let s = from; s < from + n; s++) {
  const t = performance.now(); let r; try { r = trial(s); } catch (e) { r = { print: 0, volleys: 0, longest: 0, used: {}, problems: ['crash: ' + String(e.stack).split('\n').slice(0, 3).join(' | ')] }; }
  if (r.problems.length) { bad++; if (bad < 8) console.log(`BAD seed ${s}: ${r.problems.slice(0, 3).join('; ')}`); }
  print = Math.imul(print ^ r.print, 16777619) >>> 0; volleys += r.volleys; longest = Math.max(longest, r.longest); slow = Math.max(slow, (performance.now() - t) / Math.max(1, r.volleys) / 2);
  for (const k in r.used) used[k] = (used[k] || 0) + r.used[k];
}
const few = Object.entries(used).sort((a, b) => a[1] - b[1])[0];
console.log(`${bad ? 'FAILED' : 'ok'} ${n - bad}/${n} matches, ${volleys} volleys, ${Object.keys(used).length} weapons (rarest: ${few}), longest shot ${(longest / 60).toFixed(1)}s, at most ${slow.toFixed(0)} ms a volley, fingerprint ${print} in ${((performance.now() - t0) / 1000).toFixed(0)}s`);
process.exitCode = bad ? 1 : 0;
