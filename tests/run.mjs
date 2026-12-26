// Runs tests from tests/list.mjs, several at the same time. What fails is done again at once, so that we know whether
// something is broken or it was a hiccup. A hiccup does not count as failed, but it is shown, and somebody has to look into it.
// Usage: node tests/run.mjs [what ...]   what: (part of) a name such as "golf solo" or "evening calm", or a kind: browser, rules,
//   safari, live. Without it: everything in a browser. JOBS=3 does three at a time.
//        node tests/run.mjs --quick      the rules, and one short test for each game that changed since the last push
//        node tests/run.mjs --learn <file with the log of a run> ...   takes over how long each test took
// Browser tests need Playwright and the package "peer" (NODE_PATH may say where they are). Servers are started, unless they run already.
import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { TESTS, KINDS, QUICK, SECONDS } from './list.mjs';
import { choose, changed, GAMES } from './plan.mjs';

const args = process.argv.slice(2), ROOT = fileURLToPath(new URL('..', import.meta.url)), GITHUB = !!process.env.GITHUB_ACTIONS; process.chdir(ROOT);
if (args[0] === '--learn') {
const took = {}; for (const f of args.slice(1)) for (const [, s, n] of readFileSync(f, 'utf8').matchAll(/ok +(\d+) s  (.+?) *$/gm)) (took[n] ||= []).push(+s);
  // Halfway to the new time: some computers are twice as fast as others.
  const mean = (l) => l.reduce((a, b) => a + b) / l.length, now = TESTS.map(({ name: n }) => [n, Math.round(!took[n] ? SECONDS[n] || 60 : SECONDS[n] ? (SECONDS[n] + mean(took[n])) / 2 : mean(took[n]))]).sort(([a], [b]) => (a < b ? -1 : 1));
  writeFileSync('tests/seconds.json', JSON.stringify(Object.fromEntries(now), null, 1) + '\n'); console.log('took over', Object.keys(took).length, 'times'); process.exit();
}

let todo;
if (args[0] === '--quick') {
  let mine; try { mine = changed('@{upstream}'); } catch { mine = changed('origin/main'); } const c = choose(mine), names = c.all ? QUICK.all : c.what.flatMap((w) => QUICK[w] || (GAMES.includes(w) && [`game ${w} alone`]) || TESTS.filter((t) => t.kind === 'browser' && w === 'test:' + t.name.split(' ')[0].replace('kart', 'race')).slice(0, 1).map((t) => t.name)); todo = ['rules', ...new Set(names)].map((n) => TESTS.find((t) => t.name === n));
} else {
  const want = args.flatMap((a) => a.split(';')).filter(Boolean), of = (w) => { const exact = TESTS.filter((t) => t.name === w); return exact.length ? exact : TESTS.filter((t) => (KINDS[w] ? t.kind === w : t.name === w || t.name.startsWith(w + ' '))); };
  for (const w of want) if (!of(w).length) { console.error(`There is no test "${w}". See tests/list.mjs.`); process.exit(2); }
  todo = want.length ? [...new Set(want.flatMap(of))] : TESTS.filter((t) => t.kind === 'browser');
}
todo.sort((a, b) => b.secs - a.secs); // the longest first, then the others fit in around it

// ---------- how each test is started ----------
const NODE = process.execPath, LIVE = 'chromium chromium firefox', LAB = ['--experimental-vm-modules', '--no-warnings', 'tests/chaos.mjs'], BASE = process.env.BASE || (todo.some((t) => t.kind === 'safari') ? 'http://127.0.0.1:8123/' : 'http://localhost:8123/');
/** lane: who does it. Those next to each other need a screen and a driver of their own. */
function command({ name, kind }, lane) {
  const [what, ...rest] = name.split(' '), screen = (cmd) => (process.platform === 'linux' ? ['xvfb-run', '-a', '-n', String(100 + lane * 10), ...cmd] : cmd), port = 4450 + lane * 10;
  if (what === 'rules') return { cmd: ['npm', 'test'] }; if (what === 'engines') return { cmd: [NODE, 'tests/engines.mjs', rest[0]] };
  if (what === 'evening') return { cmd: [NODE, ...LAB, String(+rest[2] + (process.env.GITHUB_RUN_NUMBER || 0) * 1000), { yule: '6', bomb: '4' }[rest[1]] || '12', rest[0], rest[1]] }; // other evenings every time
  if (what === 'start') return { cmd: [NODE, ...LAB.slice(0, 2), 'tests/start.mjs', ...rest] };
  if (what === 'webkit') return { cmd: screen([NODE, 'tests/webkit.e2e.cjs', rest[0], String(port)]) };
  if (what === 'relay') return { cmd: screen([NODE, 'tests/live.e2e.cjs', BASE, ...rest[0].split(',')]), env: { RELAY: '1', GAMES: rest[1], DRIVER: String(port) } };
  if (what === 'live') return { cmd: screen([NODE, 'tests/live.e2e.cjs', BASE, ...LIVE.split(' ')]), env: { GAMES: rest[0] } };
  return { cmd: [NODE, `tests/${what === 'kart' ? 'race' : what}.e2e.cjs`, ...rest], env: { KIND: what === 'kart' ? 'kart' : 'race' } };
}
const attempt = (t, lane) => new Promise((done) => {
  const { cmd, env } = command(t, lane), from = Date.now(); let out = '', late = false; const p = spawn(cmd[0], cmd.slice(1), { env: { ...process.env, ...env }, detached: true });
  const end = (sig) => { try { process.kill(-p.pid, sig); } catch { /* all gone already */ } }, stop = setTimeout(() => { late = true; end('SIGKILL'); }, 1000 * Math.max(360, t.secs * 3)); // with all the browsers it started
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (out += d)); p.on('error', (e) => { out += e; }); p.on('close', (c) => { clearTimeout(stop); end('SIGKILL'); done({ ok: c === 0, secs: Math.round((Date.now() - from) / 1000), out: out + (late ? '\ntook too long' : '') }); });
});

// ---------- servers ----------
const kids = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms)), has = (k) => todo.some((t) => t.kind === k);
const busy = (port) => new Promise((r) => { const s = createConnection(port, '127.0.0.1', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const server = async (port, cmd, a) => { if (await busy(port)) return; kids.push(spawn(cmd, a, { stdio: 'ignore' })); for (let k = 0; k < 60 && !(await busy(port)); k++) await sleep(250); if (!(await busy(port))) throw new Error('No server on port ' + port); };
const PEER = "require('peer').PeerServer({ host: '127.0.0.1', port: 9000, key: 'peerjs', path: '/' })";

// ---------- and go ----------
const failed = [], hiccups = [], slow = [], began = Date.now(), jobs = +process.env.JOBS || Math.min(...todo.map((t) => KINDS[t.kind]), Math.max(1, cpus().length)), line = (word, secs, name) => console.log(word.padEnd(6), `${secs} s`.padStart(6), '', name);
const show = (r) => { if (GITHUB) console.log('::group::What it said'); console.log(r.out.slice(-6000)); if (GITHUB) console.log('::endgroup::'); }, last = (r) => (r.out.match(/^.*(Error|FAIL|BAD|timed out|took too long).*$/m) || [r.out.trim().split('\n').at(-1)])[0].slice(0, 220);
try {
  if (has('safari')) await server(8123, NODE, ['tests/relay.cjs', '8123']); else if (has('browser') || (has('live') && /localhost:8123/.test(BASE))) await server(8123, 'python3', ['-m', 'http.server', '8123', '--bind', '127.0.0.1']);
  if (has('browser')) await server(9000, NODE, ['-e', PEER]);
  const queue = [...todo];
  await Promise.all(Array.from({ length: Math.min(jobs, queue.length) }, async (_, lane) => {
    await sleep(lane * 400); while (queue.length) {
      const t = queue.shift(); let r = await attempt(t, lane);
      if (!r.ok) {
        line('FAIL', r.secs, t.name); show(r); const first = last(r); console.log('       once more:', t.name); await sleep(1000 * (process.env.PAUSE || 0)); r = await attempt(t, lane);
        if (r.ok) { hiccups.push([t.name, first]); if (GITHUB) console.log(`::warning title=Hiccup in ${t.name}::It failed, and went well the second time. ${first}`); } else { failed.push([t.name, last(r)]); line('FAIL', r.secs, t.name + ' (again)'); show(r); if (GITHUB) console.log(`::error title=${t.name} fails::Twice in a row. ${last(r)}`); continue; }
      }
      const [, still, when] = r.out.match(/slowest page: ([\d.]+) s (.*)/) || []; line('ok', r.secs, t.name); if (still > 6) console.log(`       a page stood still for ${still} s, ${when}`); if (r.secs > t.secs * 1.4 + 15) slow.push(`${t.name}: ${r.secs} s, not ${t.secs}`);
    }
  }));
} finally { for (const k of kids) k.kill(); }
const mins = ((Date.now() - began) / 60000).toFixed(1), end = [`${todo.length - failed.length} of ${todo.length} tests are fine, in ${mins} minutes.`, ...failed.map(([n, w]) => `❌ ${n}: ${w}`), ...hiccups.map(([n, w]) => `⚠️ ${n} went wrong once, and well the second time: ${w}`), ...slow.map((s) => `🐌 ${s} (see --learn in tests/run.mjs)`)];
console.log('\n' + end.join('\n')); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, end.join('\n\n') + '\n');
console.log(failed.length ? `${failed.length} FAILED` : 'ALL OK'); process.exit(failed.length ? 1 : 0);
