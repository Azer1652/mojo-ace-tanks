// The first-round guide on a shared phone: everyone gets their own, Skip ends it
// for one person only, and half-finished ones carry on. Needs a static server on
// 8123 and Playwright. Run: node tests/guide.e2e.cjs [folder for screenshots]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const shots = process.argv[2];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 240, height: 480 }, hasTouch: true, isMobile: true })).newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text())) errs.push(m.text()); });
  const hit = (id) => p.evaluate((id) => document.getElementById(id).click(), id);
  await p.goto('http://localhost:8123/'); await p.fill('#home-me input', 'Arthur'); await hit('b-pass'); await p.fill('#local-name', 'Gran'); await hit('local-add'); await hit('b-start');
  // Takes the phone when it is handed over and drives nowhere.
  const turn = async (name) => {
    await p.waitForFunction((n) => !document.getElementById('pass').hidden && document.getElementById('pass-name').textContent === n, name, { timeout: 30000 }); await hit('pass-go');
    for (const s of ['move', 'aim']) {
      await p.waitForFunction((s) => { const g = window.__game.game; return g.phase === 'aim' && g.stage === s && performance.now() > g.readyAt; }, s, { timeout: 15000 });
      if (s === 'move') { assert.ok(await p.isHidden('#guide'), 'no guide while driving'); await hit('fire'); }
    }
  };
  const text = () => p.evaluate(() => (document.getElementById('guide').hidden ? null : document.getElementById('g-text').textContent));
  await turn('Arthur'); assert.match(await text(), /one finger/); if (shots) await p.screenshot({ path: shots + '/g-shared.png' });
  const r = await p.locator('#g-skip').boundingBox(); assert.ok(r.width >= 44 && r.height >= 44 && r.x >= 0 && r.x + r.width <= 240, 'Skip is easy to tap');
  await p.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2); assert.equal(await text(), null, 'Skip'); await hit('fire');
  await turn('Gran'); assert.match(await text(), /one finger/, 'the next player gets their own');
  await p.evaluate(() => window.__game.game.guide.did('aim', 99)); await p.waitForFunction(() => /arrow/.test(document.getElementById('g-text').textContent)); await hit('fire'); assert.equal(await text(), null, 'gone once fired');
  console.log('ok a guide for each player');
  await turn('Arthur'); assert.equal(await text(), null, 'skipped for good');
  await hit('how-guide'); assert.match(await text(), /one finger/, 'back on request'); await hit('g-skip'); await hit('fire');
  await turn('Gran'); assert.match(await text(), /arrow/, 'carries on at the second gesture');
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK guide');
})().catch((e) => { console.error('FAIL', e.message.slice(0, 600)); process.exit(1); });
