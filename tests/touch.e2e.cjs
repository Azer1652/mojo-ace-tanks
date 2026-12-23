// Real touch gestures on a phone-sized browser. Needs a static server on 8123
// and Playwright. Run: node tests/touch.e2e.cjs [width,height] [folder for screenshots]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const [w, h] = (process.argv[2] || '360,740').split(',').map(Number), shots = process.argv[3], tag = w < h ? 'p' : 'l';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.stack));
  const snap = async (n) => { if (shots) await p.screenshot({ path: `${shots}/${tag}-${n}.png` }); };
  await p.goto('http://localhost:8123/'); await p.fill('#home-me input', 'Arthur'); await p.click('#b-solo'); await p.click('#b-start');
  const at = (s) => p.waitForFunction((s) => { const g = window.__game.game; return g.phase === 'aim' && g.stage === s && performance.now() > g.readyAt; }, s, { timeout: 30000 });
  const get = () => p.evaluate(() => { const { game: g, view: v } = window.__game, c = g.cur; return { x: c.x, z: c.z, yaw: c.yaw, pitch: c.pitch, power: c.power, eye: { ...g.eye }, zoom: v.zoom, hand: g.S.players[c.i].hand.length, crates: g.S.crates.length }; });
  const cdp = await p.context().newCDPSession(p), T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const drag = async (from, to, steps = 8, ms = 25) => { await T('touchStart', from); for (let k = 1; k <= steps; k++) { await T('touchMove', from.map(([x, y], i) => [x + ((to[i][0] - x) * k) / steps, y + ((to[i][1] - y) * k) / steps])); await p.waitForTimeout(ms); } await T('touchEnd', []); };
  const box = async (s) => { const r = await p.locator(s).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2, r]; };

  // Drive straight past a gift without stopping.
  await at('move');
  const start = await p.evaluate(() => { const g = window.__game.game, h = window.__game.ses.host, c = g.cur, a = (c.yaw * Math.PI) / 180; for (const S of [g.S, h.S]) { S.crates = [{ id: 900, x: c.x + Math.sin(a) * 4.5 + Math.cos(a) * 1.5, z: c.z - Math.cos(a) * 4.5 + Math.sin(a) * 1.5 }]; S.H.fill(5); } h.trips = []; window.__game.view.refresh(); return { x: c.x, z: c.z, hand: g.S.players[c.i].hand.length }; });
  const [jx, jy] = await box('#joy'); await T('touchStart', [[jx, jy]]); await T('touchMove', [[jx, jy - 45]]);
  await p.waitForFunction(() => !window.__game.game.S.crates.length, null, { timeout: 8000 });
  const during = await get(); assert.equal(during.hand, start.hand + 2, 'two weapons, while still driving'); await snap('gift');
  await p.waitForTimeout(700); await T('touchEnd', []);
  const past = await get(); assert.ok(Math.hypot(past.x - start.x, past.z - start.z) > 7.6, 'drove on past the gift');
  await p.locator('#fire').tap(); await at('aim'); assert.equal((await get()).hand, start.hand + 2);
  console.log('ok gift grabbed in passing');

  // One finger aims and the camera holds still.
  const mx = w * 0.55, my = h * (w < h ? 0.36 : 0.45), a = await get(); await p.waitForTimeout(900); await snap('aim');
  await drag([[mx, my]], [[mx - 40, my - 30]]); const one = await get();
  assert.ok(Math.abs(one.yaw - a.yaw) > 1.5 && one.pitch > a.pitch); assert.equal(one.eye.yaw, a.eye.yaw, 'camera stays while aiming');
  // Two fingers move the camera and leave the aim exactly alone.
  await drag([[mx - 50, my], [mx + 50, my]], [[mx - 130, my + 55], [mx + 10, my + 55]]); const two = await get();
  for (const k of ['yaw', 'pitch', 'power', 'x', 'z']) assert.equal(two[k], one[k], k + ' unchanged by two fingers');
  assert.ok(Math.abs(two.eye.yaw - one.eye.yaw) > 10 && two.eye.tilt > one.eye.tilt + 5 && two.zoom < one.zoom, 'camera turned, tilted and zoomed');
  await p.waitForTimeout(900); await snap('orbit');
  // From the side, the tank itself must stay on the screen.
  const where = () => p.evaluate(() => { const { view: v, game: g } = window.__game; return g.S.players.map((q, i) => { const k = v.tanks[i], u = v.pos.clone().set(k.x, k.y + 1, k.z).project(v.camera); return { me: i === g.cur.i, x: (u.x + 1) / 2, y: ((1 - u.y) / 2) * innerHeight }; }); });
  await p.evaluate(() => window.__game.game.look(70, 0)); await p.waitForTimeout(1200); await snap('side');
  const mine = (await where()).find((q) => q.me); assert.ok(mine.x > 0.06 && mine.x < 0.94, 'own tank visible from the side: ' + mine.x);
  await p.locator('#b-view').tap(); await p.waitForTimeout(1800); await snap('map');
  const top = await p.evaluate(() => document.getElementById(innerWidth < innerHeight ? 'hand' : 'steps').getBoundingClientRect().top); for (const q of await where()) assert.ok(q.y < top + 6, 'overview tank above the controls');
  assert.equal(await p.evaluate(() => window.__game.view.tanks[window.__game.game.cur.i].far.textContent), '', 'no distance to yourself'); await p.locator('#b-view').tap(); await p.waitForTimeout(300); assert.ok(await p.isHidden('#hint'), 'hint goes once used');
  await p.locator('#b-eye').tap(); const back = await get(); assert.equal(back.zoom, 1); assert.equal(back.yaw, one.yaw); assert.ok(await p.isHidden('#b-eye'));
  console.log('ok camera is separate from aim');

  // Pull the arrow in the side view.
  const [sx, sy] = await box('#slice'); await drag([[sx, sy]], [[sx + 35, sy - 5]]); const far = await get(); assert.ok(far.power > back.power + 5 && far.pitch < back.pitch, 'pulling out: more power, flatter');
  await drag([[sx, sy]], [[sx - 45, sy - 20]]); const steep = await get(); assert.ok(steep.pitch > far.pitch + 8, 'pulling up: steeper'); assert.equal(steep.yaw, back.yaw);
  // Point at the nearest rival: everything should agree that it is in line.
  await p.evaluate(() => { const g = window.__game.game, c = g.cur, q = g.S.players.filter((o, i) => i !== c.i && o.alive).sort((m, n) => Math.hypot(m.x - c.x, m.z - c.z) - Math.hypot(n.x - c.x, n.z - c.z))[0]; g.aimBy((Math.atan2(q.x - c.x, -(q.z - c.z)) * 180) / Math.PI - c.yaw, 0); });
  await p.waitForTimeout(1200); assert.equal(await p.locator('.tag.lined').count(), 1); await p.locator('#b-view').tap(); await p.waitForTimeout(1600); await snap('map2'); await p.locator('#b-view').tap(); await p.waitForTimeout(1200); await snap('lined');
  console.log('ok side view');
  const out = await p.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.offsetParent && !e.closest('#hand') && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().bottom > innerHeight + 1)).map((e) => e.id || e.className));
  assert.deepEqual(out, [], 'everything on screen'); assert.deepEqual(errs, []);
  await b.close(); console.log('ALL OK touch', w, h);
})().catch((e) => { console.error('FAIL', w, h, e.message.slice(0, 700)); process.exit(1); });
