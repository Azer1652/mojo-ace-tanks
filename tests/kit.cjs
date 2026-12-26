// What every test in a browser needs: a browser, phones, waiting for something, fingers, and a room full of people.
// A test is  test(async (b) => { ... })  where b is the browser: see tests/scroll.e2e.cjs for a small one. It fails when something
// goes wrong in a page too, and then it tells what was on every screen. For a new game, start with tests/players.cjs.
// TELL=1 tells that also when all is well. BASE=<address> plays somewhere else than on http://localhost:8123/. `room` needs a PeerServer on port 9000 as well (tests/run.mjs starts both).
const path = require('node:path'), assert = require('node:assert/strict'), { chromium } = require('playwright'), light = require('./light.cjs');

const BASE = process.env.BASE || 'http://localhost:8123/', ROOM = BASE + '?peer=127.0.0.1:9000';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** What went wrong in the pages: whatever is in here at the end makes the test fail. */
const errs = [], pages = [];
const wrong = (m) => /resync|out of step/.test(m.text()) || (m.type() === 'error' && /Error|THREE/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text()));

/** Waits until fn, here in the test, gives something. */
async function until(what, fn, ms = 45000) { const from = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - from > ms) throw new Error('timed out: ' + what); await sleep(120); } }
/** A chromium without a graphics chip, in which two pages can find each other. */
const launch = (more = []) => chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns', ...more] });
/** Keeps an eye on the computer. The games count at most a tenth of a second for each picture: with less than ten a second, a page falls behind on the referee. */
const PACE = () => { const o = (window.__pace = { from: performance.now(), last: performance.now(), steps: 0, lost: 0, worst: 0, when: '' }), go = () => { const t = performance.now(), d = t - o.last; o.last = t; o.steps++; o.lost += Math.max(0, d - 100); if (d > o.worst) { const g = window.__game && window.__game.game; o.worst = d; o.when = !g || g.demo ? 'before the match' : g.S && g.clock ? `until ${Math.round(g.clock() / 1000)} s in the race` : 'during the match'; } requestAnimationFrame(go); }; requestAnimationFrame(go); };
/** A phone. size: [360, 740]. draw: the share of its time for drawing, or [share, least time between two pictures], see light.cjs; 0 for as much as it likes. odd: which messages are wrong. Anything else goes to Playwright. */
async function phone(b, { size = [360, 740], draw = [0.3, 200], odd = wrong, name = 'phone', ...more } = {}) {
  const p = await (await b.newContext({ viewport: { width: +size[0], height: +size[1] }, hasTouch: true, isMobile: true, ...more })).newPage(); p.nick = name; pages.push(p); p.setDefaultTimeout(60000); // now and then a borrowed computer stands still for half a minute
  p.on('pageerror', (e) => errs.push(p.nick + ': ' + (e.stack || e))); p.on('console', (m) => { if (odd(m)) errs.push(p.nick + ': ' + m.text().slice(0, 900)); });
  await p.addInitScript(PACE); if (draw) await p.addInitScript(light(...[draw].flat())); return p;
}
/** A phone on which the game is open, and somebody typed a name. */
async function open(b, name, { url = BASE, ...o } = {}) { const p = await phone(b, { name, ...o }); await p.goto(url); await p.fill('.screen:not([hidden]) .profile input', name); return p; }
/** Many devices on one computer: a picture a second is enough, everything else keeps its pace. */
const CROWD = [0.07, 1000];

/** Somebody hosts, the others come in with the link. Gives [host, ...guests], and host.code. */
async function room(b, [first, ...names], { host: extra = {}, ...o } = {}) {
  const host = await open(b, first, { url: ROOM, draw: CROWD, ...o, ...extra }); await host.click('#b-host'); await host.waitForSelector('#code:not(:empty)', { timeout: 20000 }); host.code = await host.textContent('#code');
  const guests = []; for (const n of names) guests.push(await join(b, n, host.code, o));
  await until('everyone in the lobby', () => host.evaluate((n) => window.__game.ses.host.roster.filter((r) => r.on && !r.bot).length >= n, names.length)); return [host, ...guests];
}
/** So many people are on the host's list. A phone that says nothing for ten seconds is taken off it, until it is back: on a computer that stands still now and then, look before the next match starts. */
const listed = (host, n) => until(`${n} people are on the list`, () => host.evaluate((n) => window.__game.ses.host.roster.filter((r) => r.on && !r.bot).length === n, n));
async function join(b, name, code, o = {}) { const p = await open(b, name, { url: `${ROOM}&room=${code}`, draw: CROWD, ...o }); await p.click('#join-go'); await p.waitForSelector('#lobby:not([hidden])', { timeout: 30000 }); return p; }

/** Which screens are open. */
const screens = (p) => p.evaluate(() => [...document.querySelectorAll('.screen, .veil')].filter((e) => !e.hidden).map((e) => e.id).join());
/** Whatever can be seen of these has to be on the screen, whole. Gives the ones that are not. */
const outside = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent && !e.closest('[hidden]')).filter((e) => { const r = e.getBoundingClientRect(); return !r.width || r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1; }).map((e) => e.id || e.className || e.tagName), sel);
/** Real fingers: [[x, y], ...] for touchStart and touchMove, [] for touchEnd. */
async function touch(p, type, points = []) { p.cdp = p.cdp || p.context().newCDPSession(p); await (await p.cdp).send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); }
/** One finger slides from here to there. */
async function swipe(p, [x, y], [u, v], steps = 12) { await touch(p, 'touchStart', [[x, y]]); for (let k = 1; k <= steps; k++) { await touch(p, 'touchMove', [[x + ((u - x) * k) / steps, y + ((v - y) * k) / steps]]); await p.waitForTimeout(16); } await touch(p, 'touchEnd'); }
/** Pictures for whoever asked for them: snapper(folder, 'golf-')(p, 'tee') */
const snapper = (folder, first = '') => async (p, name) => { if (folder) await p.screenshot({ path: `${folder}/${first}${name}.png` }); };

/** What every page thinks is going on: for finding out afterwards why somebody got stuck. */
async function tell() {
  for (const p of pages) if (!p.isClosed()) console.error('on', p.nick + ':', await Promise.race([sleep(5000).then(() => 'no answer'), p.evaluate(() => {
    const w = window.__game, g = w && w.game, id = (x) => document.getElementById(x); if (!g) return location.href; const S = g.S, seen = (e) => e && !e.hidden && e.textContent;
    return JSON.stringify({ screens: [...document.querySelectorAll('.screen, .veil')].filter((e) => !e.hidden).map((e) => e.id).join(), game: document.body.dataset.game, demo: !!g.demo, phase: g.phase, stage: g.stage, n: S && (S.n ?? S.h), clock: S && g.clock ? Math.round(g.clock()) : undefined, link: seen(id('link')) || undefined, status: seen(id('status')) || undefined, ...(({ from, steps, lost, worst, when }) => ({ 'steps a second': Math.round((steps / (performance.now() - from)) * 1000), 'seconds lost': +(lost / 1000).toFixed(1), 'longest standstill': +(worst / 1000).toFixed(1), when }))(window.__pace) });
  }).catch((e) => String(e).slice(0, 200))]));
}
/** The page that stood still the longest: tests/run.mjs passes that on when it was long. */
const slowest = async () => { let top = [0, '']; for (const p of pages) if (!p.isClosed()) top = await Promise.race([sleep(3000).then(() => top), p.evaluate(() => [window.__pace.worst / 1000, window.__pace.when]).then((w) => (w[0] > top[0] ? w : top))]).catch(() => top); return `${top[0].toFixed(1)} s ${top[1]}`; };
/** The whole test, from starting the browser to the last word. */
async function test(play, args = []) {
  const name = path.basename(process.argv[1]).split('.')[0]; let b;
  try { b = await launch(args); await play(b); assert.deepEqual(errs, []); if (process.env.TELL) await tell(); console.log('slowest page:', await slowest()); console.log('ALL OK', name, process.argv.slice(2).join(' ')); }
  catch (e) { console.error('FAIL', String((e && e.stack) || e).slice(0, 1800)); for (const x of errs) console.error('in a page:', x); await tell().catch(() => {}); process.exitCode = 1; }
  if (b) await Promise.race([b.close(), sleep(10000)]); process.exit();
}

module.exports = { assert, BASE, ROOM, CROWD, light, errs, wrong, sleep, until, launch, phone, open, room, join, listed, screens, outside, touch, swipe, snapper, test };
