// The things that spoil an evening: a broken screen, a lost picture, the back
// button, an old browser. Needs a static server on 8123 and a PeerServer on 9000.
// Run: node tests/safety.e2e.cjs check|heal|gpu|back|old|soak
const { assert, ROOM: HOME, errs, test, phone } = require('./kit.cjs');
const part = process.argv[2] || 'check';
// three.js itself complains about a lost picture, and that is one of the things we do to it here.
const odd = (m) => m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text());
test(async (b) => {
  const open = async (o = {}) => { const p = await phone(b, { size: [320, 560], odd, ...(/heal|back/.test(part) ? {} : { draw: 0 }), ...o }); p.setDefaultTimeout(30000); return p; };
  const wait = (p, f, ms = 60000) => p.waitForFunction(f, null, { timeout: ms, polling: 60 });
  const at = (p, s) => wait(p, `(() => { const g = window.__game.game; return g.phase === 'aim' && g.stage === '${s}' && performance.now() > g.readyAt; })()`);
  const solo = async (p, url = HOME) => { await p.goto(url); await p.fill('#home-me input', 'Gran'); await p.click('#b-solo'); for (let k = 0; k < 2; k++) await p.locator('#roster .x').first().click(); await p.click('#b-start'); await at(p, 'move'); };
  const fire = (p) => p.evaluate(() => window.__game.game.fire());

  if (part === 'check') {
    const p = await open(); await p.goto(HOME); await p.waitForSelector('#home:not([hidden])'); await p.click('#b-check'); let seen = '', at = Date.now(); // it may take as long as it likes, as long as it gets on
    for (;;) { const [done, now] = await p.evaluate(() => [!!(window.__check && window.__check.done), document.body.innerText]).catch(() => [false, '']); if (done) break; if (now !== seen) { seen = now; at = Date.now(); } assert.ok(Date.now() - at < 90000, 'the Check page stands still at: ' + seen); await p.waitForTimeout(250); }
    const r = await p.evaluate(() => window.__check.results); console.log(JSON.stringify(r, null, 1), await p.evaluate(() => JSON.stringify(window.__check.out.log)));
    for (const k of ['rules', 'games', 'store', 'server', 'link']) assert.equal(r[k].state, 'ok', k + ': ' + r[k].text);
    assert.notEqual(r.draw.state, 'bad'); assert.equal(await p.locator('#list li').count(), 7); await p.click('#sound'); if (process.argv[3]) { await p.setViewportSize({ width: 390, height: 900 }); await p.screenshot({ path: process.argv[3] + '/check.png' }); }

  } else if (part === 'heal') {
    // Break the screen on purpose, in several ways. Each time the match must go on by itself.
    const p = await open(); await solo(p); const n = () => p.evaluate(() => window.__game.game.S.n);
    const breaks = { 'drawing one event': () => { const v = window.__game.view, o = v.event; let k = 0; v.event = function (e) { if (k++ < 1) throw new Error('on purpose'); v.event = o; return o.call(v, e); }; }, 'a frame while aiming': () => { const v = window.__game.view, o = v.setAim; v.setAim = () => { v.setAim = o; throw new Error('on purpose'); }; window.__game.game.dirty = true; }, 'half the match state': () => { window.__game.game.S.players = null; } };
    for (const [name, f] of Object.entries(breaks)) {
      const was = await n(); await at(p, 'move'); if (name !== 'half the match state') { await fire(p); await at(p, 'aim'); } await p.evaluate(f); if (name === 'drawing one event') await fire(p);
      await p.waitForTimeout(600); for (let k = 0; k < 60 && (await n()) <= was; k++) { await p.evaluate(() => { const g = window.__game.game; if (g.phase === 'aim' && performance.now() > g.readyAt) document.getElementById('fire').click(); /* like a finger: whatever goes wrong now is for the page to solve */ }); await p.waitForTimeout(400); }
      assert.ok(await n() > was, 'the match went on after breaking ' + name); console.log('ok healed after breaking', name);
    }
    assert.ok(errs.length >= 3 && errs.every((e) => /on purpose|null/.test(e)), errs.join('\n')); errs.length = 0;
    assert.equal(await p.evaluate(() => window.__game.ses.host.S.n - window.__game.game.S.n), 0);

  } else if (part === 'gpu') {
    // The phone takes the graphics chip away and gives it back.
    const p = await open(); await solo(p); await fire(p); await at(p, 'aim');
    const look = async () => { const buf = await p.screenshot({ clip: { x: 0, y: 90, width: 320, height: 170 } }); return p.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'); c.width = 64; c.height = 34; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 64, 34); const d = x.getImageData(0, 0, 64, 34).data, s = new Set(); for (let k = 0; k < d.length; k += 4) s.add((d[k] >> 4) * 256 + (d[k + 1] >> 4) * 16 + (d[k + 2] >> 4)); return s.size; }, 'data:image/png;base64,' + buf.toString('base64')); };
    const before = await look(); await p.evaluate(() => { const gl = window.__game.view.r.getContext(); window.__lose = gl.getExtension('WEBGL_lose_context'); window.__lose.loseContext(); }); await wait(p, 'window.__game.view.lost()'); await p.waitForTimeout(400);
    await p.evaluate(() => window.__lose.restoreContext()); await wait(p, '!window.__game.view.lost()'); await p.waitForTimeout(1500); const after = await look(); if (process.argv[3]) await p.screenshot({ path: process.argv[3] + '/gpu.png' });
    console.log('colours in the picture before and after:', before, after); assert.ok(after > before * 0.6, 'the picture came back'); await fire(p); await wait(p, 'window.__game.game.S.n > 0', 40000);
    // And if it does not come back, say so.
    await p.evaluate(() => window.__lose.loseContext()); await p.waitForSelector('#notice:not([hidden])', { timeout: 20000 }); assert.match(await p.textContent('#notice-t'), /Reload the page/);

  } else if (part === 'back') {
    const p = await open(); await solo(p); await p.goBack().catch(() => {}); await p.waitForSelector('#menu:not([hidden])'); assert.equal(await p.evaluate(() => window.__game.game.demo), false, 'still in the match');
    await p.goBack().catch(() => {}); assert.equal(await p.locator('#menu:not([hidden])').count(), 0, 'back again closes the menu'); await p.goBack().catch(() => {}); await p.click('#m-leave'); await p.waitForSelector('#home:not([hidden])');
    // A guest types the code by hand, then the page reloads: back in without a tap.
    const h = await open(), g = await open(); await h.goto(HOME); await h.fill('#home-me input', 'Host'); await h.click('#b-host'); await h.waitForSelector('#lobby:not([hidden])'); const code = await h.textContent('#code');
    await g.goto(HOME); await g.fill('#home-me input', 'Guest'); await g.click('#b-join'); await g.fill('#join-code', code.toLowerCase()); await g.click('#join-go'); await g.waitForSelector('#lobby:not([hidden])');
    // Boosted by the host; that must survive the reload too.
    await h.locator('#roster li', { hasText: 'Guest' }).locator('.boost').click(); await g.reload(); await g.waitForSelector('#lobby:not([hidden])'); assert.ok(g.url().includes('room=' + code)); await wait(h, `document.querySelectorAll('#roster li').length === 2 && /30%/.test(document.querySelector('#roster').textContent)`);
    // Leaving on purpose is leaving: a reload does not drag them back in.
    await g.goBack().catch(() => {}); await g.waitForSelector('#menu:not([hidden])'); await g.click('#m-leave'); await g.waitForSelector('#home:not([hidden])'); await g.reload(); await g.waitForSelector('#join:not([hidden])');
    // The host leaves by accident, and comes back to the same room.
    h.on('dialog', (d) => d.accept()); await h.goBack().catch(() => {}); await h.waitForSelector('#menu:not([hidden])'); await h.click('#m-leave'); assert.match(await h.textContent('#b-resume'), new RegExp(code)); await h.click('#b-resume'); await h.waitForSelector('#lobby:not([hidden])'); assert.equal(await h.textContent('#code'), code);

  } else if (part === 'old') {
    // No 3D at all, then a file that does not arrive.
    const p = await open(); await p.goto(HOME); await p.waitForSelector('#nope:not([hidden])'); assert.match(await p.textContent('#nope-t'), /Update it/); assert.equal(await p.evaluate(() => { const r = document.querySelector('#nope button').getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2).textContent; }), 'Try again', 'nothing lies over it');
    const q = await open(); await q.route('**/js/weapons.js', (r) => r.abort()); await q.goto(HOME); await q.waitForSelector('#nope:not([hidden])'); assert.match(await q.textContent('#nope-t'), /did not load/); errs.length = 0;

  } else if (part === 'soak') {
    // Match after match in one tab: memory on the graphics chip must not creep up.
    const p = await open({ viewport: { width: 200, height: 340 } }); await solo(p); const seen = [];
    for (let k = 0; k < 7; k++) {
      await p.evaluate(() => { const { ses, game } = window.__game, h = ses.host; for (let n = 0; n < 12 && !h.S.over; n++) { h.deadline = 0; h.set.secs = 1; if (h.phase === 'resolve' || h.phase === 'haunt') { h.until = 0; h.tick(); } h.stageAt = 0; h.live.clear(); for (const r of h.roster) r.bot = r.bot || 'normal'; h.tick(); } game.on.sync(); });
      for (let n = 0; n < 6; n++) { await p.evaluate(() => { const g = window.__game.game; for (let i = 0; i < 40; i++) g.frame(0.1); }); await p.waitForTimeout(150); }
      await p.evaluate(() => { const { ses } = window.__game; if (window.__game.game.film) window.__game.game.film.stop(true); ses.host.start(); }); await p.waitForTimeout(900);
      seen.push(await p.evaluate(() => { gc(); const m = window.__game.view.r.info; return { geo: m.memory.geometries, tex: m.memory.textures, prog: m.programs.length, heap: Math.round(performance.memory.usedJSHeapSize / 1e6), dom: document.querySelectorAll('*').length, kids: window.__game.view.scene ? window.__game.view.scene.children.length : 0 }; }));
    }
    console.log(seen.map((s) => JSON.stringify(s)).join('\n')); const a = seen[2], z = seen.at(-1);
    for (const k of ['geo', 'tex', 'prog', 'dom']) assert.ok(z[k] <= a[k] + (k === 'dom' ? 12 : 3), `${k} grows: ${a[k]} to ${z[k]}`); assert.ok(z.heap < a.heap + 25, 'memory grows');
  }
}, [part === 'old' ? '--disable-3d-apis' : '--js-flags=--expose-gc']);
