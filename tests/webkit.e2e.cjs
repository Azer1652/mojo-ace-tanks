// Safari's engine on Linux: every game on one phone, from the lobby to the results and back. No Mac needed.
// Usage: apt install webkit2gtk-driver xvfb, serve this folder on port 8123, then
//   xvfb-run -a node tests/webkit.e2e.cjs [tanks|race|kart|golf] [port for the driver]
const assert = require('node:assert/strict'), safari = require('./safari.cjs'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kinds = process.argv[2] ? [process.argv[2]] : ['tanks', 'race', 'kart', 'golf'], BASE = process.env.BASE || 'http://127.0.0.1:8123/';
const until = async (what, fn, ms = 60000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(200); } };
let p;
(async () => {
  p = await safari.launch('webkit', +process.argv[3] || 4470); await p.goto(BASE);
  // No graphics chip here: draw two pictures a second, everything else keeps its pace.
  await until('the page', () => p.evaluate(() => !!(window.__game && window.__game.view)));
  await p.evaluate(() => { localStorage.setItem('mat-guide', '["Ann"]'); setInterval(() => { const v = window.__game.view; if (!v || !v.draw || v.light) return; v.light = true; const draw = v.draw.bind(v); let last = 0; v.draw = () => { if (performance.now() - last > 500) { draw(); last = performance.now(); } }; }, 50); });
  await p.fill('#home-me input', 'Ann'); await p.click('#b-solo');
  const screens = () => p.evaluate(() => [...document.querySelectorAll('.screen')].filter((e) => !e.hidden).map((e) => e.id).join()), fine = async (what) => assert.deepEqual(await p.errors(), [], what);
  for (const kind of kinds) {
    await p.evaluate((k) => { const s = window.__game.ses.host.set; if (s.game !== k) [...document.querySelectorAll('#games-row button')][['tanks', 'race', 'kart', 'golf'].indexOf(k)].click(); }, kind);
    await until(kind + ' chosen', () => p.evaluate((k) => window.__game.ses.host.set.game === k, kind)); await p.click('#b-start'); const t = Date.now();
    await until(kind + ' starts', () => p.evaluate((k) => { const g = window.__game.game; return document.body.dataset.game === k && !g.demo && !!g.S; }, kind)); await fine(kind + ' starts');
    if (kind === 'tanks') {
      await p.evaluate(() => { window.__hand = setInterval(() => { const g = window.__game.game; if (g.cur && g.phase === 'aim' && performance.now() > g.readyAt) document.getElementById('fire').click(); }, 400); });
      await until('two rounds of tanks', () => p.evaluate(() => window.__game.game.S.n >= 2), 80000); await p.evaluate(() => { const h = window.__game.ses.host; h.S.cfg.rounds = window.__game.game.S.cfg.rounds = window.__game.game.S.n + 1; });
    } else if (kind === 'golf') {
      await p.evaluate(() => { const at = (f) => import(new URL(f, location.href)); Promise.all([at('js/golf/bot.js'), at('js/golf/sim.js')]).then(([B, R]) => { window.__hand = setInterval(() => {
        const g = window.__game.game; if (!g.C || !g.S || !g.can || !g.can() || g.view.course !== g.C) return; const hit = B.decide(g.C, g.balls.get(g.turn), 'hard', R.cupOf(g.who(g.turn).boost), Math.ceil(g.now()) + 5), v = Math.hypot(hit.vx, hit.vz); let lo = 0, hi = 1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (R.speedOf(m) < v) lo = m; else hi = m; }
        g.aim = { yaw: Math.atan2(hit.vx, hit.vz), pull: lo }; g.shoot(); }, 600); }); });
      await until('two holes of golf', () => p.evaluate(() => window.__game.game.S.h >= 2), 150000); await p.evaluate(() => { const h = window.__game.ses.host; h.M.holes.length = Math.min(h.M.holes.length, h.M.h + 1); });
    } else {
      await p.evaluate(() => { import(new URL('js/race/car.js', location.href)).then((C) => { const g = window.__game.game; g.hands = () => { const a = g.S && g.cars[g.S.me] ? C.autopilot(g.cars[g.S.me].c, g.t) : { steer: 0 }; return { steer: Math.abs(a.steer) > 0.35 ? Math.sign(a.steer) : 0, brake: false }; }; }); });
      await until('everyone is on their way', () => p.evaluate(() => window.__game.game.cars.every((k) => k.c.dist > 80)), 90000); await p.evaluate(() => { const g = window.__game.game, S = g.S, c = g.cars[S.me].c; c.dist += (S.laps - 1 - Math.floor(c.dist / g.t.len)) * g.t.len; g.lap.n = S.laps - 1; });
    }
    await until(kind + ' has results', async () => (await screens()) === 'results', 150000); await fine(kind + ' to the results'); const rows = await p.evaluate(() => [...document.querySelectorAll('#res-list li')].map((e) => e.textContent)); assert.ok(rows.length > 1); await p.evaluate(() => clearInterval(window.__hand));
    await p.click('#b-lobby'); await until('back in the lobby', async () => (await screens()) === 'lobby'); await sleep(1500); await fine('back in the lobby after ' + kind); console.log('ok', kind, 'in', ((Date.now() - t) / 1000).toFixed(0), 's:', rows.join(' | '));
  }
  await p.close(); console.log('ALL OK webkit', kinds.join(' '));
})().catch(async (e) => { console.error('FAIL', e.message.slice(0, 1200)); if (p) { console.log(await p.errors().catch(() => '')); console.log(await p.evaluate(() => { const g = window.__game.game; return JSON.stringify({ phase: g.phase, n: g.S && g.S.n, h: g.S && g.S.h, screens: [...document.querySelectorAll('.screen')].filter((x) => !x.hidden).map((x) => x.id) }); }).catch(() => '')); await p.close().catch(() => {}); } process.exit(1); });
