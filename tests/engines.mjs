// The same matches in the engines of Chrome (node) and of Safari (bun): both must come to exactly the same end.
// Usage: node tests/engines.mjs <first seed> [how many]   Needs bun: npm i bun, with NODE_PATH or PATH saying where it is.
import { spawn } from 'node:child_process';
const [from = 1, n = 700] = process.argv.slice(2), bun = (process.env.NODE_PATH || '').split(':').filter(Boolean).map((d) => d + '/.bin/bun');
const go = (cmd) => new Promise((ok) => { let out = ''; const p = spawn(cmd, ['tests/fuzz.mjs', from, n]); p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('error', () => ok(null)); p.on('close', (c) => ok({ c, out })); });
const [a, b] = await Promise.all([go(process.execPath), (async () => { for (const c of [...bun, 'bun']) { const r = await go(c); if (r) return r; } return { c: 1, out: 'bun is not here\n' }; })()]);
const print = (r) => (r.out.match(/fingerprint (\d+)/) || [])[1]; process.stdout.write('node: ' + a.out + 'bun:  ' + b.out);
if (a.c || b.c || !print(a) || print(a) !== print(b)) { console.log('FAILED: not the same in both engines'); process.exit(1); } console.log('ok the same in both engines');
