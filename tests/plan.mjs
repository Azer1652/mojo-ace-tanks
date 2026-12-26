// Which tests does a change need, and which computer does which? GitHub asks this first, see .github/workflows/check.yml.
// Usage: node tests/plan.mjs [--all] [--since <commit>]   shows the plan. Without --since: since the last check on GitHub that
// was fine, or else since what is live. --github also hands the plan to GitHub.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, appendFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TESTS, KINDS } from './list.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The tanks were here first, and live in js/ itself. Every other game has a folder of its own.
export const GAMES = ['tanks', ...readdirSync(join(ROOT, 'js')).filter((d) => existsSync(join(ROOT, 'js', d, 'play.js')))];
const run = (cmd, ...a) => execFileSync(cmd, a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();

// ---------- who uses what ----------
const uses = new Map(); // every script, and the scripts it asks for
const look = (dir) => { for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) if (e.isDirectory()) look(dir + '/' + e.name); else if (e.name.endsWith('.js')) uses.set(`${dir}/${e.name}`, [...readFileSync(join(ROOT, dir, e.name), 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)].map((m) => join(dir, m[1]))); };
look('js');
/** Everything that these scripts need, and what that needs in turn. */
const reach = (from) => { const seen = new Set(), todo = [...from]; while (todo.length) { const f = todo.pop(); if (seen.has(f) || f === 'js/games.js') continue; seen.add(f); todo.push(...(uses.get(f) || [])); } return seen; };
const own = (g) => (g === 'tanks' ? ['js/game.js', 'js/view.js', 'js/host.js'] : [...uses.keys()].filter((f) => f.startsWith(`js/${g}/`)));
const needs = Object.fromEntries(GAMES.map((g) => [g, reach(own(g))])), shell = reach(['js/main.js']), checks = new Set([...reach(['js/check.js']), 'js/tour.js', 'check.html']);

/** What a changed file is about: some of the games, the check page, nothing, or (null) everything. */
export function about(f) {
  if (/^(README\.md|AGENTS\.md|CLAUDE\.md|docs\/|\.gitignore|art\/|icons\/|sounds\/LICENSE|tests\/seconds\.json)/.test(f)) return [];
  if (/^tests\/[a-z]+\.test\.mjs$/.test(f)) return []; // those always run
  let m = f.match(/^tests\/([a-z]+)\.e2e\.cjs$/); if (m) return ['test:' + m[1]];
  m = f.match(/^(?:css|sounds)\/([a-z]+)\.(?:css|mp3)$/); if (m && GAMES.includes(m[1])) return GAMES.filter((g) => g === m[1] || own(m[1]).some((o) => m[1] !== 'tanks' && needs[g].has(o)));
  if (shell.has(f)) return null; const l = GAMES.filter((g) => needs[g].has(f)); if (checks.has(f)) l.push('check'); return l.length ? l : null; // a file that nobody knows may matter to anyone
}
/** The tests for these changed files. */
export function choose(files) {
  const what = new Set(); for (const f of files) { const a = about(f); if (!a) return { all: true, why: f, what: [], tests: TESTS }; for (const x of a) what.add(x); }
  const file = (n) => n.split(' ')[0].replace('kart', 'race').replace('relay', 'live'); return { all: false, what: [...what], tests: TESTS.filter((t) => t.name === 'rules' || t.about.some((g) => what.has(g)) || what.has('test:' + file(t.name))) };
}

// ---------- who does what ----------
const TARGET = 150, MOST = 20; // seconds of work for one computer, and how many of them GitHub lends us at the same time
/** Tests over n computers: the longest first, and always to whoever has the least to do. secs: how long that computer is busy. */
function pack(kind, tests, n) {
  const share = Array.from({ length: n }, () => ({ sum: 0, tests: [] })); for (const t of [...tests].sort((a, b) => b.secs - a.secs)) { const s = share.reduce((a, q) => (q.sum < a.sum ? q : a)); s.sum += t.secs; s.tests.push(t); }
  return share.map((s) => ({ tests: s.tests.map((t) => t.name).join(';'), secs: Math.round(Math.max(s.sum / KINDS[kind], s.tests[0].secs)) }));
}
/** Fair shares: one more computer for whoever would be the last to finish, until it is enough or there are no more. */
export function divide(tests) {
  const longest = (share) => Math.max(...share.map((s) => s.secs)), kinds = Object.keys(KINDS).map((kind) => ({ kind, l: tests.filter((t) => t.kind === kind) })).filter((k) => k.l.length); for (const k of kinds) k.share = pack(k.kind, k.l, 1);
  for (let n = kinds.length; n < MOST; n++) { // one test cannot be split: with that alone on a computer, it is as quick as it gets
    const more = kinds.filter((k) => longest(k.share) > Math.max(TARGET, ...k.l.map((t) => t.secs))); if (!more.length) break; const k = more.reduce((a, q) => (longest(q.share) > longest(a.share) ? q : a)); k.share = pack(k.kind, k.l, k.share.length + 1);
  }
  return kinds.flatMap(({ kind, share }) => share.map((s, k) => ({ kind, name: `${kind} ${k + 1} of ${share.length}`, ...s })));
}

/** The last commit in this history that a check on GitHub liked, or else what is live. Whatever came before was tested then. */
function since() {
  let live = null; try { live = run('git', 'merge-base', 'HEAD', 'origin/main'); } catch { /* unknown: then everything */ }
  // (Tests that only then turned out to fail kept it from being fine, so nothing gets lost on the way.)
  try { const good = new Set(JSON.parse(run('gh', 'api', `repos/${process.env.GITHUB_REPOSITORY || '{owner}/{repo}'}/actions/workflows/check.yml/runs?status=success&per_page=60`)).workflow_runs.filter((r) => r.event !== 'schedule').map((r) => r.head_sha)); return run('git', 'rev-list', '-n', '200', 'HEAD').split('\n').find((c) => good.has(c) || c === live) || live; } catch { return live; }
}

/** Every file that is different now, whether committed or not. */
export const changed = (from) => [run('git', 'diff', '--name-only', from), run('git', 'ls-files', '--others', '--exclude-standard')].join('\n').split('\n').filter(Boolean);

if (process.argv[1] && process.argv[1].endsWith('plan.mjs')) {
  const args = process.argv.slice(2), at = args.indexOf('--since'); let from = null, files = [], p = { all: true, why: 'asked for', what: [], tests: TESTS };
  if (!args.includes('--all')) { from = at >= 0 ? args[at + 1] : since(); if (from) { files = changed(from); p = choose(files); } else p.why = 'nothing to compare with'; }
  const share = divide(p.tests), text = `${p.all ? `Everything (${p.why})` : `Only what changed since ${from.slice(0, 7)}: ${p.what.join(', ').replace(/test:/g, 'the test ') || 'the rules'}`}. ${p.tests.length} of ${TESTS.length} tests, on ${share.length} computers, about ${(Math.max(...share.map((s) => s.secs)) / 60).toFixed(1)} minutes of testing.`;
  console.log(text); for (const s of share) console.log(`  ${s.name.padEnd(16)} ${String(s.secs).padStart(4)} s  ${s.tests.replace(/;/g, ' · ')}`);
  if (args.includes('--github')) { appendFileSync(process.env.GITHUB_OUTPUT, `share=${JSON.stringify(share)}\nall=${p.all}\n`); appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + '\n'); }
}
