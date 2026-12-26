// Safari's engine on Linux: every game on one phone, from the lobby to the results and back. No Mac needed.
// Usage: apt install webkit2gtk-driver xvfb, serve this folder on port 8123, then
//   xvfb-run -a node tests/webkit.e2e.cjs [tanks|race|kart|rally|golf|box|yule|curl|ice|drop|bomb|sled|stack|snow] [port for the driver]     how to play them: tests/players.cjs
const assert = require('node:assert/strict'), safari = require('./safari.cjs'), { PLAYERS, choose, inside, play, going, hurry, stop, results } = require('./players.cjs'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kinds = process.argv[2] ? [process.argv[2]] : Object.keys(PLAYERS), BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const until = async (what, fn, ms = 60000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(200); } };
let p;
(async () => {
  p = await safari.launch('webkit', +process.argv[3] || 4470); await p.goto(BASE);
  // No graphics chip here: draw two pictures a second, everything else keeps its pace.
  await until('the page', () => p.evaluate(() => !!(window.__game && window.__game.view)));
  await p.evaluate(() => { localStorage.setItem('mat-guide', '["Ann"]'); setInterval(() => { const v = window.__game.view; if (!v || !v.draw || v.__light) return; v.__light = true; const draw = v.draw.bind(v); let last = 0; v.draw = () => { if (performance.now() - last > 500) { draw(); last = performance.now(); } }; }, 50); });
  await p.fill('#home-me input', 'Ann'); await p.click('#b-solo');
  const screens = () => p.evaluate(() => [...document.querySelectorAll('.screen')].filter((e) => !e.hidden).map((e) => e.id).join()), fine = async (what) => assert.deepEqual(await p.errors(), [], what);
  for (const kind of kinds) {
    await choose(p, kind, until, ['golf', 'box', 'yule', 'curl', 'ice', 'drop', 'bomb', 'sled', 'stack', 'snow'].includes(kind) ? undefined : {}); await p.click('#b-start'); const t = Date.now(); await until(kind + ' starts', () => inside(p, kind)); await fine(kind + ' starts');
    await play(p, kind); await until(kind + ' gets going', () => going(p, kind), 90000); if (kind !== 'golf') await hurry(p, kind); // every hole is another one
    await until(kind + ' has results', async () => (await screens()) === 'results', 200000); await fine(kind + ' to the results'); const rows = await results(p); assert.ok(rows.includes(' | ')); await stop(p);
    await p.click('#b-lobby'); await until('back in the lobby', async () => (await screens()) === 'lobby'); await sleep(1500); await fine('back in the lobby after ' + kind); console.log('ok', kind, 'in', ((Date.now() - t) / 1000).toFixed(0), 's:', rows);
  }
  await p.close(); console.log('ALL OK webkit', kinds.join(' '));
})().catch(async (e) => { console.error('FAIL', e.message.slice(0, 1200)); if (p) { console.log(await p.errors().catch(() => '')); console.log(await p.evaluate(() => { const g = window.__game.game; return JSON.stringify({ phase: g.phase, n: g.S && g.S.n, h: g.S && g.S.h, screens: [...document.querySelectorAll('.screen')].filter((x) => !x.hidden).map((x) => x.id) }); }).catch(() => '')); await p.close().catch(() => {}); } process.exit(1); });
