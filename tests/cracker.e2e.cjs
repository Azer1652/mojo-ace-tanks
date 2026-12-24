// Boosting a player in the lobby, then pulling a cracker in a real browser.
// Needs a static server on 8123. Run: node tests/cracker.e2e.cjs [width,height] [folder for screenshots]
// SLOW=1 plays a phone that lags behind the host.
const { assert, BASE, test, phone } = require('./kit.cjs');
const [w, h] = (process.argv[2] || '360,740').split(',').map(Number), shots = process.argv[3], tag = w < h ? 'p' : 'l';
test(async (b) => {
  const p = await phone(b, { size: [w, h], ...(process.env.SLOW && { draw: 0 }) });
  const snap = async (n) => { if (shots) await p.screenshot({ path: `${shots}/${tag}-ck-${n}.png` }); };
  const at = (s) => p.waitForFunction((s) => { const g = window.__game.game; return g.phase === 'aim' && g.stage === s && performance.now() > g.readyAt; }, s, { timeout: 45000 });
  await p.goto(BASE); await p.evaluate(() => localStorage.setItem('mat-guide', '["Arthur"]')); await p.reload();
  await p.fill('#home-me input', 'Arthur'); await p.click('#b-solo');

  const boost = p.locator('#roster .boost'); assert.equal(await boost.count(), 1, 'people only, elves have a difficulty');
  for (const want of ['+30%', '+60%', '+100%']) { await boost.click(); assert.match(await boost.textContent(), new RegExp(want.replace('+', '\\+'))); }
  await p.getByRole('button', { name: 'Santas v Elves' }).click();
  const tight = await p.evaluate(() => { const li = document.querySelector('#roster li'), n = li.querySelector('b'); return { over: li.scrollWidth > li.clientWidth + 1, cut: n.scrollWidth > n.clientWidth + 1 }; }); assert.deepEqual(tight, { over: false, cut: false }, 'name, boost and team side by side'); await snap('teams');
  await p.getByRole('button', { name: 'Everyone for themselves' }).click();
  await boost.click(); assert.doesNotMatch(await boost.textContent(), /%/); await boost.click(); await snap('lobby');
  const wide = await p.evaluate(() => [...document.querySelectorAll('#roster li')].some((e) => e.scrollWidth > e.clientWidth + 1)); assert.ok(!wide, 'the row fits');
  await p.click('#b-start'); await at('move');
  assert.deepEqual(await p.evaluate(() => { const g = window.__game.game, q = g.S.players[g.cur.i]; return [q.hp, q.max, document.querySelector('.chip.me').style.getPropertyValue('--hp')]; }), [130, 130, '100%']);
  console.log('ok boost');

  // A quick first round, with the next rule decided so that it lasts.
  await p.evaluate(() => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host.S]) { S.pulled = ['double', 'gale', 'icy', 'wide', 'shields', 'overkill', 'gifts', 'parcel', 'cocoa']; for (const q of S.players) q.hand = []; } });
  // Watch every frame: nobody may have to drive while the cracker is open.
  await p.evaluate(() => { const box = document.getElementById('cracker'), g = window.__game.game; window.seen = { open: 0, clash: 0, banner: '' }; const f = () => { if (!box.hidden) { window.seen.open++; if (g.phase === 'aim') window.seen.clash++; } if (!document.getElementById('banner').hidden) window.seen.banner = document.getElementById('banner').textContent; requestAnimationFrame(f); }; f(); });
  await p.locator('#fire').tap(); await at('aim'); await p.locator('#fire').tap();
  if (process.env.SLOW) await p.evaluate(() => { const g = window.__game.game, f = g.frame.bind(g); g.frame = (dt) => f(g.phase === 'resolve' ? dt * 0.4 : dt); }); // a phone that cannot keep up
  await p.waitForFunction(() => window.seen.open || window.seen.banner.includes('Moon'), null, { timeout: 60000 }); await snap('pull');
  if (process.env.SLOW) {
    await at('move'); const s = await p.evaluate(() => window.seen); assert.equal(s.clash, 0); assert.match(s.banner, /Moon gravity/);
    console.log('ok slow phone: cracker cut short, rule shown as banner'); return;
  }
  // On a computer that falls behind, the next stage overtakes the cracker. Then the rule moves to a banner, which is checked below.
  await p.waitForFunction(() => { const c = document.getElementById('cracker'); return c.hidden || c.classList.contains('answer'); }, null, { timeout: 15000 }); await p.waitForTimeout(500);
  const joke = await p.evaluate(() => [document.getElementById('ck-q').textContent, document.getElementById('ck-a').textContent]); assert.ok(joke[0].length > 10 && joke[1].length > 4);
  await p.waitForFunction(() => { const c = document.getElementById('cracker'); return c.hidden || c.classList.contains('rule'); }, null, { timeout: 30000 }); await p.waitForTimeout(600); await snap('rule');
  if (await p.locator('#cracker').isVisible()) assert.match(await p.locator('#ck-rule').textContent(), /Moon gravity/);
  const over = await p.evaluate(() => { const r = document.getElementById('ck-box').getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth; }); assert.ok(!over, 'fits the screen');
  // One tap closes it. It also closes by itself after a while, so look and tap in one go: between looking and Playwright's tap it could be gone.
  const late = await p.evaluate(() => { const c = document.getElementById('cracker'); if (c.hidden) return true; const r = c.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (!c.contains(top)) throw new Error('something lies over the cracker'); for (const t of ['pointerdown', 'pointerup', 'click']) top.dispatchEvent(new (t === 'click' ? MouseEvent : PointerEvent)(t, { bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true })); return !c.hidden && 'still open'; });
  assert.notEqual(late, 'still open', 'one tap closes the cracker');
  await at('move');
  const seen = await p.evaluate(() => window.seen); assert.ok(late || seen.open > 5); assert.equal(seen.clash, 0, 'never driving with the cracker open');
  if (late) { assert.match(seen.banner, /Moon gravity/); assert.ok(await p.evaluate(() => window.__pace.lost) > 1500, 'the cracker was cut short, but this computer kept up'); } console.log(late ? 'note: stage overtook the cracker, rule shown as banner' : 'ok closed with a tap');
  const now = await p.evaluate(() => { const { game: g, ses } = window.__game; return { same: g.S.twist === ses.host.S.twist && g.S.twist === 'moon', round: document.getElementById('round').textContent, out: [...document.querySelectorAll('#hud header > *')].filter((e) => e.offsetParent).some((e) => e.getBoundingClientRect().right > innerWidth) }; });
  assert.ok(now.same); assert.match(now.round, /2\/8.*🌙/u); assert.ok(!now.out);
  await p.locator('#fire').tap(); await at('aim'); assert.match(await p.locator('#toasts').textContent(), /Moon gravity/); await snap('aim');
  await p.waitForTimeout(3400); await p.locator('#round').tap(); assert.match(await p.locator('#toasts').textContent(), /Moon gravity/, 'tap to read it again');
  console.log('ok cracker');
});
