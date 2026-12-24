// Ghosts and talking tanks in a real browser. Needs a static server on 8123.
// Run: node tests/ghost.e2e.cjs solo|shared [width,height] [folder for screenshots]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const part = process.argv[2] || 'solo', [w, h] = (process.argv[3] || '360,740').split(',').map(Number), shots = process.argv[4], tag = (w < h ? 'p' : 'l') + '-gh-' + part;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = []; await p.addInitScript(require('./light.cjs')(0.4));
  p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text())) errs.push(m.text()); }); p.on('console', (m) => { if (/resync/.test(m.text())) errs.push(m.text()); });
  const snap = async (n) => { if (shots) await p.screenshot({ path: `${shots}/${tag}-${n}.png` }); };
  const at = (s) => p.waitForFunction((s) => { const g = window.__game.game; return g.phase === 'aim' && g.stage === s && performance.now() > g.readyAt; }, s, { timeout: 40000 });
  const inside = (sel) => p.evaluate((sel) => { const r = document.querySelector(sel).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }, sel);
  // Knocks players out on both copies of the match, as if it happened last round.
  const knock = (names) => p.evaluate((names) => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host.S]) for (const q of S.players) if (names.includes(q.name)) Object.assign(q, { alive: false, hp: 0, out: 1 }); g.chips(); }, names);
  await p.goto('http://localhost:8123/'); await p.fill('#home-me input', 'Arthur');
  // Remember everything the tanks say, and to whom the ghosts do what.
  await p.evaluate(() => { window.heard = []; new MutationObserver((l) => l.forEach((m) => m.addedNodes.forEach((n) => { if (n.className && /bubble|toast/.test(n.className)) window.heard.push(n.className.split(' ')[0] + ':' + n.textContent); }))).observe(document.body, { childList: true, subtree: true }); });

  if (part === 'solo') {
    await p.click('#b-solo'); await p.getByRole('button', { name: 'Last one standing' }).click(); await p.getByRole('button', { name: 'Off', exact: true }).click(); await p.click('#b-start'); await at('move');
    // Freeze the referee, so there is time to look at the panel.
    await p.evaluate(() => { const h = window.__game.ses.host, t = h.tick.bind(h); h.tick = () => { if (!window.paused) t(); }; });
    // Really knock ourselves out: straight up, no power, one health left.
    await p.evaluate(() => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host.S]) { const q = S.players[g.cur.i]; q.hp = 1; q.hand = ['cracker']; S.crates = []; S.players.forEach((o, i) => { if (i !== g.cur.i) o.hand = ['mound']; }); } });
    await p.locator('#fire').tap(); await at('aim'); await p.evaluate(() => { const c = window.__game.game.cur; c.w = 'cracker'; c.pitch = 85; c.power = 10; }); await p.locator('#fire').tap();
    await p.waitForFunction(() => window.__game.game.phase === 'resolve', null, { timeout: 20000 }); await p.evaluate(() => { window.paused = true; });
    await p.waitForSelector('#ghost:not([hidden])', { timeout: 40000 }); assert.equal(await p.evaluate(() => window.__game.game.S.players.filter((q) => q.alive).length), 3);
    const last = (await p.evaluate(() => window.heard)).filter((t) => t.startsWith('bubble')); assert.ok(last.length, 'last words'); await p.evaluate(() => { window.heard = []; });
    assert.ok(await inside('#ghost')); assert.equal(await p.locator('#ghost .what button').count(), 3); await p.waitForTimeout(700); await snap('panel');
    await p.locator('#ghost button', { hasText: 'Snowball' }).tap(); const names = await p.locator('#ghost .who button:not(.plain)').allTextContents(); assert.equal(names.length, 3); assert.ok(!names.includes('Arthur')); assert.ok(await inside('#ghost')); await snap('who');
    await p.locator('#ghost button', { hasText: 'Back' }).tap(); await p.locator('#ghost button', { hasText: 'Snowball' }).tap(); await p.locator('#ghost button', { hasText: names[0] }).tap();
    assert.match(await p.textContent('#ghost'), new RegExp('Snowball for ' + names[0])); await p.locator('#ghost button', { hasText: 'Change' }).tap(); await p.locator('#ghost button', { hasText: 'Snowball' }).tap(); await p.locator('#ghost button', { hasText: names[1] }).tap();
    await p.waitForFunction(() => window.__game.game.phase !== 'resolve', null, { timeout: 60000 }); // every elf has fired and everything has landed; the referee still waits
    const hp = await p.evaluate((n) => window.__game.game.S.players.find((q) => q.name === n).hp, names[1]);
    await p.evaluate(() => { window.paused = false; });
    // The referee waits again as soon as it is thrown, or the next volley may be there before we have looked.
    await p.waitForFunction(() => window.heard.some((t) => /threw a snowball/.test(t)) && (window.paused = true), null, { timeout: 20000 }); await p.waitForFunction(([n, hp]) => window.__game.game.S.players.find((q) => q.name === n).hp !== hp, [names[1], hp], { timeout: 20000 }); await snap('haunt'); // it has to land first, and a slow computer takes its time
    assert.equal(await p.evaluate((n) => window.__game.game.S.players.find((q) => q.name === n).hp, names[1]), hp - 5); await p.evaluate(() => { window.paused = false; });
    await p.waitForFunction(() => window.heard.filter((t) => t.startsWith('bubble')).length >= 3, null, { timeout: 50000 });
    const out = await p.evaluate(() => [...document.querySelectorAll('.bubble span')].filter((e) => e.offsetParent).some((e) => { const r = e.getBoundingClientRect(); return r.left < 0 || r.right > innerWidth; })); assert.ok(!out, 'bubbles stay on screen'); await snap('talk');
    assert.match(await p.textContent('#ghost'), /Haunt someone/, 'and again next round');
    console.log('ok ghost'); console.log((await p.evaluate(() => window.heard)).slice(0, 12).join(' | '));
    // Talking can be switched off.
    await p.locator('#b-menu').tap(); await p.locator('#m-talk').uncheck(); await p.locator('#m-close').tap(); assert.equal(await p.locator('.bubble').count(), 0);
    await p.evaluate(() => { const g = window.__game.game; g.speak(1, 'nope'); }); assert.equal(await p.locator('.bubble').count(), 0); console.log('ok quiet tanks');
  } else {
    // One phone, three people, take turns: the ghost gets the phone once a round.
    await p.click('#b-pass'); for (const n of ['Gran', 'Tom']) { await p.fill('#local-name', n); await p.click('#local-add'); }
    await p.getByRole('button', { name: 'Last one standing' }).click(); await p.click('#b-start');
    const pass = async () => { await p.waitForSelector('#pass:not([hidden])', { timeout: 40000 }); const n = await p.textContent('#pass-name'); await p.click('#pass-go'); return n; };
    const turn = async () => { await at('move'); await p.locator('#fire').tap(); await at('aim'); await p.locator('#fire').tap(); };
    const order = [await pass()]; await at('move'); await knock(['Gran']); await turn();
    order.push(await pass()); assert.ok(await inside('#ghost')); await snap('panel');
    await p.locator('#ghost button', { hasText: 'Drop a gift' }).tap(); await p.locator('#ghost button', { hasText: 'Arthur' }).tap();
    order.push(await pass()); const crates = await p.evaluate(() => window.__game.game.S.crates.length); await at('move'); await p.locator('#fire').tap();
    await p.waitForFunction(() => window.heard.some((t) => /Gran dropped a gift next to Arthur/.test(t)), null, { timeout: 15000 }); assert.equal(await p.evaluate(() => window.__game.game.S.crates.length), crates + 1); await at('aim'); await p.locator('#fire').tap();
    order.push(await pass()); await p.locator('#ghost button', { hasText: 'Skip' }).tap(); order.push(await pass());
    assert.deepEqual(order, ['Arthur', 'Gran 👻', 'Tom', 'Gran 👻', 'Arthur']); console.log('ok shared phone:', order.join(', '));
  }
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK ghost', part, w, h);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
