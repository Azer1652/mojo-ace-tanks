// Something goes wrong while a game is being built, once. It has to start all the same.
// Run: node tests/mishap.e2e.cjs [tanks|race|kart|golf]
const { chromium } = require('playwright'), assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8123/', kinds = process.argv[2] ? [process.argv[2]] : ['tanks', 'race', 'kart', 'golf', 'spoilt'], NAMES = { tanks: 'Tanks', race: 'Race', kart: 'Kart race', golf: 'Mini golf' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // A guest's page is spoilt for good: nothing can be built on it any more. It has to get itself a fresh page and be back in the race, without a tap.
  if (kinds.includes('spoilt')) {
    const U = BASE + '?peer=127.0.0.1:9000', open = async (u, n) => { const p = await (await b.newContext({ viewport: { width: 300, height: 540 } })).newPage(); await p.addInitScript(require('./light.cjs')(0.15, 500)); await p.goto(u); await p.fill('.screen:not([hidden]) .profile input', n); return p; };
    const host = await open(U, 'Host'); await host.click('#b-host'); await host.waitForSelector('#code:not(:empty)', { timeout: 20000 }); const guest = await open(U, 'Ann'); await guest.click('#b-join'); await guest.fill('#join-code', await host.textContent('#code')); await guest.click('#join-go'); await guest.waitForSelector('#lobby:not([hidden])', { timeout: 30000 });
    await guest.evaluate(async () => { window.__spoilt = true; (await import(new URL('js/race/view.js', location.href))).View.prototype.landscape = () => { throw new Error('on purpose'); }; });
    await host.locator('#games-row button', { has: host.locator('b', { hasText: /^Race$/ }) }).click(); await host.click('#b-start'); const t = Date.now(); await guest.waitForFunction(() => window.__game && window.__game.game.demo === false, null, { timeout: 30000 });
    await guest.waitForFunction(() => { if (window.__spoilt || !window.__game) return false; const g = window.__game.game, v = g.view; return !g.demo && g.S && v.built === g.S.track && v.cars.length === g.S.players.length && g.S.me >= 0 && g.clock() > 0; }, null, { timeout: 60000 });
    console.log('ok a spoilt page gets itself a fresh one and is back in the race after', ((Date.now() - t) / 1000).toFixed(0), 's'); for (const p of [host, guest]) await p.context().close();
  }
  for (const kind of kinds.filter((k) => k !== 'spoilt')) for (const what of kind === 'tanks' ? ['touch', 'syncPlayers'] : kind === 'golf' ? ['setPlayers', 'mood'] : ['road', 'dress']) {
    const p = await (await b.newContext({ viewport: { width: 320, height: 568 } })).newPage(); await p.goto(BASE); await p.fill('#home-me input', 'Ann'); await p.click('#b-solo');
    if (kind !== 'tanks') await p.locator('#games-row button', { has: p.locator('b', { hasText: new RegExp(`^${NAMES[kind]}$`) }) }).click();
    // The first time only, and only in the match: the view of this game is made on the spot.
    await p.evaluate(async ([kind, what]) => {
      const P = (await import(new URL({ tanks: 'js/view.js', golf: 'js/golf/view.js' }[kind] || 'js/race/view.js', location.href))).View.prototype, was = P[what];
      P[what] = function (...a) { if (!window.__game.game.demo && !window.__broke) { window.__broke = true; throw new Error('on purpose'); } return was.apply(this, a); };
    }, [kind, what]);
    await p.click('#b-start');
    await p.waitForFunction((kind) => {
      const g = window.__game.game, v = g.view; if (!window.__broke || g.demo || !g.S) return false;
      return kind === 'golf' ? v.whole && v.course === g.C && g.can() : kind === 'tanks' ? v.tanks.length === g.S.players.length && g.phase === 'aim' : v.built === g.S.track && v.cars.length === g.S.players.length && g.lap && g.clock() > 0;
    }, kind, { timeout: 40000 }).catch(async (e) => { console.log(await p.evaluate(() => JSON.stringify([window.__broke, window.__errs]))); throw new Error(`${kind}, ${what}: ${e.message.slice(0, 200)}`); });
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('.screen')].every((e) => e.hidden)), 'no notice in the way'); console.log('ok', kind, 'recovers from', what); await p.context().close();
  }
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
