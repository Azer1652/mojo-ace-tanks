// Real touch gestures on a phone-sized browser. Needs a static server on 8123
// and Playwright. Run: node tests/touch.e2e.cjs [width,height] [folder for screenshots]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const [w, h] = (process.argv[2] || '360,740').split(',').map(Number), shots = process.argv[3], tag = w < h ? 'p' : 'l';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text())) errs.push(m.text()); });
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
  const during = await get(), gift = await p.evaluate(() => { const { game: g, ses } = window.__game, q = g.S.players[g.cur.i], h = ses.host.S.players.find((o) => o.id === q.id), pick = (o) => [o.hand.join(), o.hp, o.shield].join('|'); return { shield: q.shield, same: pick(q) === pick(h), toast: document.getElementById('toasts').textContent, bubble: window.__game.view.tanks[g.cur.i].sh }; });
  assert.ok(during.hand > start.hand, 'a new weapon, while still driving'); assert.ok(during.hand - start.hand + gift.shield / 30 >= 2, 'and more in the same gift'); assert.ok(gift.same, 'host agrees'); assert.match(gift.toast, /opened a gift: .+( and | \+)/); await snap('gift');
  // Wait for the distance, not the clock: a slow machine draws, and so drives, slower.
  await p.waitForFunction(([x, z]) => { const c = window.__game.game.cur; return Math.hypot(c.x - x, c.z - z) > 7.8; }, [start.x, start.z], { timeout: 8000 }).catch(async () => { throw new Error('stuck after the gift: ' + JSON.stringify(await p.evaluate(([x, z]) => { const g = window.__game.game, c = g.cur; return { went: Math.hypot(c.x - x, c.z - z), fuel: c.fuel, r: Math.hypot(c.x, c.z), near: Math.min(...g.S.players.filter((q, i) => i !== c.i).map((q) => { const o = g.pose(q); return Math.hypot(o.x - c.x, o.z - c.z); })) }; }, [start.x, start.z]))); });
  await T('touchEnd', []);
  const past = await get(); assert.ok(Math.hypot(past.x - start.x, past.z - start.z) > 7.6, 'drove on past the gift');
  await p.locator('#fire').tap(); await at('aim'); assert.equal((await get()).hand, during.hand);
  console.log('ok gift grabbed in passing');

  // The first-round guide asks for each gesture and moves on once it is made.
  const guide = (re) => p.waitForFunction((re) => !document.getElementById('guide').hidden && new RegExp(re).test(document.getElementById('g-text').textContent), re, { timeout: 6000 });
  await guide('one finger'); if (shots) { await p.waitForTimeout(700); await snap('guide1'); }
  // One finger aims and the camera holds still.
  const mx = w * 0.55, my = h * (w < h ? 0.36 : 0.45), a = await get(); await p.waitForTimeout(900); await snap('aim');
  await drag([[mx, my]], [[mx - 40, my - 30]]); const one = await get();
  assert.ok(Math.abs(one.yaw - a.yaw) > 1.5 && one.pitch > a.pitch); assert.equal(one.eye.yaw, a.eye.yaw, 'camera stays while aiming');
  await guide('arrow'); await p.waitForTimeout(700); await snap('guide2');
  const spot = await p.evaluate(() => { const r = document.getElementById('g-spot').getBoundingClientRect(), s = document.getElementById('slice').getBoundingClientRect(), t = window.__game.game.pad.tip; return Math.hypot(r.x - s.x - t[0], r.y - s.y - t[1]); }); assert.ok(spot < 4, 'the ghost hand is on the arrow: ' + spot);
  // Two fingers move the camera and leave the aim exactly alone.
  await drag([[mx - 50, my], [mx + 50, my]], [[mx - 130, my + 55], [mx + 10, my + 55]]); const two = await get();
  for (const k of ['yaw', 'pitch', 'power', 'x', 'z']) assert.equal(two[k], one[k], k + ' unchanged by two fingers');
  assert.ok(Math.abs(two.eye.yaw - one.eye.yaw) > 10 && two.eye.tilt > one.eye.tilt + 5 && two.zoom < one.zoom, 'camera turned, tilted and zoomed');
  await p.waitForTimeout(900); await snap('orbit');
  // From the side, the tank itself must stay on the screen.
  const where = () => p.evaluate(() => { const { view: v, game: g } = window.__game; return g.S.players.map((q, i) => { const k = v.tanks[i], u = v.pos.clone().set(k.x, k.y + 1, k.z).project(v.camera); return { me: i === g.cur.i, x: (u.x + 1) / 2, y: ((1 - u.y) / 2) * innerHeight }; }); });
  await p.evaluate(() => window.__game.game.look(70, 0)); await p.waitForTimeout(1200); await snap('side');
  const mine = (await where()).find((q) => q.me); assert.ok(mine.x > 0.06 && mine.x < 0.94, 'own tank visible from the side: ' + mine.x);
  await p.locator('#b-view').tap(); await p.waitForTimeout(1800); await snap('map'); assert.ok(await p.isHidden('#g-card'), 'guide steps aside for the map');
  const top = await p.evaluate(() => document.getElementById(innerWidth < innerHeight ? 'hand' : 'steps').getBoundingClientRect().top); 
  const low = await p.evaluate(async () => { // the whole edge of the map, not just where tanks happen to be
    const { view: v, game: g } = window.__game, { heightAt } = await import('./js/sim.js'); for (let i = 0; i < 300; i++) v.moveCamera(0.05); v.camera.updateMatrixWorld();
    return Math.max(...Array.from({ length: 72 }, (_, k) => { const x = Math.cos(k * 0.0873) * 45, z = Math.sin(k * 0.0873) * 45; return ((1 - v.pos.clone().set(x, heightAt(g.S.H, x, z) + 1, z).project(v.camera).y) / 2) * innerHeight; }));
  });
  assert.ok(low < top, `overview fits above the controls: ${low} < ${top}`);
  assert.equal(await p.evaluate(() => window.__game.view.tanks[window.__game.game.cur.i].far.textContent), '', 'no distance to yourself'); await p.locator('#b-view').tap(); await p.waitForTimeout(300); assert.ok(await p.isVisible('#g-card')); assert.equal(await p.locator('#g-dots .on').count(), 2, 'a gesture made early counts');
  await p.locator('#b-eye').tap(); const back = await get(); assert.equal(back.zoom, 1); assert.equal(back.yaw, one.yaw); assert.ok(await p.isHidden('#b-eye'));
  console.log('ok camera is separate from aim');

  // Pull the arrow in the side view.
  const [sx, sy] = await box('#slice'); await drag([[sx, sy]], [[sx + 35, sy - 5]]); const far = await get(); assert.ok(far.power > back.power + 5 && far.pitch < back.pitch, 'pulling out: more power, flatter');
  await guide('FIRE'); await snap('guide4'); await p.waitForFunction(() => document.getElementById('guide').hidden, null, { timeout: 8000 });
  console.log('ok guide'); await drag([[sx, sy]], [[sx - 45, sy - 20]]); const steep = await get(); assert.ok(steep.pitch > far.pitch + 8, 'pulling up: steeper'); assert.equal(steep.yaw, back.yaw);
  // Point at the nearest rival: everything should agree that it is in line.
  await p.evaluate(() => { const g = window.__game.game, c = g.cur, q = g.S.players.filter((o, i) => i !== c.i && o.alive).sort((m, n) => Math.hypot(m.x - c.x, m.z - c.z) - Math.hypot(n.x - c.x, n.z - c.z))[0]; g.aimBy((Math.atan2(q.x - c.x, -(q.z - c.z)) * 180) / Math.PI - c.yaw, 0); });
  await p.waitForTimeout(1200); assert.equal(await p.locator('.tag.lined').count(), 1); await p.locator('#b-view').tap(); await p.waitForTimeout(1600); await snap('map2'); await p.locator('#b-view').tap(); await p.waitForTimeout(1200); await snap('lined');
  console.log('ok side view');
  const out = await p.evaluate(() => [...document.querySelectorAll('#hud *')].filter((e) => e.offsetParent && !e.closest('#hand') && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1 || e.getBoundingClientRect().bottom > innerHeight + 1)).map((e) => e.id || e.className));
  assert.deepEqual(out, [], 'everything on screen'); assert.deepEqual(errs, []);
  await b.close(); console.log('ALL OK touch', w, h);
})().catch((e) => { console.error('FAIL', w, h, e.message.slice(0, 700)); process.exit(1); });
