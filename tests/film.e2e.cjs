// The shot of the match, the Family Cup and its podium. Needs a static server on 8123.
// Run: node tests/film.e2e.cjs replay|cup [width,height] [folder for screenshots]
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const part = process.argv[2] || 'replay', [w, h] = (process.argv[3] || '360,740').split(',').map(Number), shots = process.argv[4], tag = (w < h ? 'p' : 'l') + '-film-' + part;
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(), errs = []; await p.addInitScript(require('./light.cjs')(0.4));
  p.on('pageerror', (e) => errs.push(e.stack)); p.on('console', (m) => { if (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text())) errs.push(m.text()); }); p.on('console', (m) => { if (/resync|no replay/.test(m.text())) errs.push(m.text()); });
  const snap = async (n) => { if (shots) await p.screenshot({ path: `${shots}/${tag}-${n}.png` }); };
  const film = (f, ms = 40000) => p.waitForFunction(f, null, { timeout: ms, polling: 50 });
  const at = (s) => film(`(() => { const g = window.__game.game; return g.phase === 'aim' && g.stage === '${s}' && performance.now() > g.readyAt; })()`);
  const fits = (sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null && e.textContent).every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }), sel);
  const tidy = async () => assert.deepEqual(await p.evaluate(() => { const box = document.querySelector('#results .sheet').getBoundingClientRect(); return [...document.querySelectorAll('#results :is(li, li *, section, button)')].filter((e) => e.offsetParent && e.getBoundingClientRect().width).filter((e) => { const r = e.getBoundingClientRect(); return r.left < box.left || r.right > box.right; }).map((e) => e.outerHTML.slice(0, 80)); }), [], 'results stay inside their card');
  // Makes this the last turn of the match, with everyone close enough to hit something.
  const last = () => p.evaluate(() => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host.S]) { S.round = S.cfg.rounds; if (S.cfg.turns) S.turn = S.players.length - 1; S.crates = []; S.players.forEach((q, i) => { q.x = i * 5 - 7; q.z = 4 + (i % 2) * 5; q.hand = ['coal', 'bauble']; q.score = 90 - i * 20; }); } g.view.refresh(); });
  await p.goto('http://localhost:8123/'); await p.fill('#home-me input', 'Gran');

  if (part === 'replay') {
    await p.click('#b-solo'); assert.equal(await p.locator('#settings', { hasText: 'Family Cup' }).count(), 0, 'no cup against elves only');
    await p.getByRole('button', { name: 'Off', exact: true }).click(); await p.click('#b-start'); await film('!window.__game.game.demo'); await last();
    await at('move'); await p.locator('#fire').tap(); await at('aim');
    // A direct hit, so that there is something to show.
    await p.evaluate(() => { const g = window.__game.game, c = g.cur, S = g.S, q = S.players[1]; c.yaw = (Math.atan2(q.x - c.x, -(q.z - c.z)) * 180 / Math.PI + 360) % 360; c.pitch = 45; c.power = 24; c.w = 'coal'; }); await p.locator('#fire').tap();
    await film('window.__game.game.film'); const kept = await p.evaluate(() => { const g = window.__game.game; return { hash: JSON.stringify(g.film.back.players), over: g.film.back.over, who: g.shot.name, dmg: g.shot.dmg }; });
    assert.ok(kept.over); assert.equal(await p.textContent('#f-title'), kept.who); assert.match(await p.textContent('#f-tag'), /Shot of the match/); assert.ok(await fits('#f-top, #f-skip')); await p.waitForTimeout(500); await snap('1');
    await film('window.__game.game.film.t > window.__game.game.film.p.fired + 14'); await snap('2');
    await film('window.__game.game.film.t > window.__game.game.film.p.key - 9'); await snap('3');
    await film('window.__game.game.film.t > window.__game.game.film.p.key + 4'); assert.match(await p.textContent('#f-note'), new RegExp(kept.dmg + ' damage')); assert.ok(await fits('#f-top, #f-note, #f-skip')); await snap('4');
    await p.waitForSelector('#results:not([hidden])', { timeout: 30000 }); assert.equal(await p.locator('#film:not([hidden])').count(), 0);
    assert.equal(await p.evaluate(() => JSON.stringify(window.__game.game.S.players)), kept.hash, 'the match itself is untouched'); await p.waitForTimeout(400); await snap('5'); await tidy(); console.log('ok replay by', kept.who, kept.dmg);
    // Again, and skip it this time.
    await p.locator('#b-watch').click(); await film('window.__game.game.film'); assert.equal(await p.locator('#results:not([hidden])').count(), 0); await p.locator('#f-skip').tap(); await p.waitForSelector('#results:not([hidden])', { timeout: 5000 }); console.log('ok watch again and skip');
    // A new match interrupts a replay without leaving anything behind.
    await p.locator('#b-watch').click(); await film('window.__game.game.film'); await p.evaluate(() => window.__game.ses.host.start()); await at('move'); assert.deepEqual(await p.evaluate(() => [!!window.__game.game.film, document.body.classList.contains('film'), window.__game.game.shot]), [false, false, null]); console.log('ok interrupted by a new match');
  } else {
    await p.click('#b-pass'); for (const n of ['Tom', 'Auntie Annemarie', 'Bob']) { await p.fill('#local-name', n); await p.click('#local-add'); }
    await p.getByRole('button', { name: '3 matches' }).click(); assert.equal(await p.locator('#cup-card:not([hidden])').count(), 0);
    const match = async () => {
      await film('!window.__game.game.demo && document.getElementById("pass").hidden === false'); await last(); await p.evaluate(() => { const { game: g, ses } = window.__game; document.getElementById('pass').hidden = true; ses.host.beginStage(); });
      await p.click('#pass-go'); await at('move'); await p.locator('#fire').tap(); await at('aim'); await p.locator('#fire').tap();
    };
    const rows = () => p.locator('#res-cup li').evaluateAll((l) => l.map((e) => e.querySelector('b').textContent + ' ' + e.querySelector('strong').textContent));
    await p.click('#b-start'); await match(); await p.waitForFunction(() => window.__game.game.film || !document.getElementById('results').hidden, null, { timeout: 40000 }); if (await p.evaluate(() => !!window.__game.game.film)) await p.locator('#f-skip').tap();
    await p.waitForSelector('#res-cup:not([hidden])'); const first = await rows(); assert.equal(first.length, 4); assert.ok(first[0].endsWith(' 10') || first[0].endsWith(' 12'), first.join()); assert.equal(await p.textContent('#b-again'), 'Next match'); assert.match(await p.textContent('#res-cup'), /After match 1 of 3/); await p.evaluate(() => { for (const q of window.__game.game.S.players) { q.kos = 12; q.score = 1234; q.name = 'WWWWWWWWWWWWWW'; } window.__game.game.on.over(window.__game.game.S); }); await p.waitForTimeout(1700); if (await p.locator('#film:not([hidden])').count()) await p.locator('#f-skip').tap(); await p.waitForSelector('#results:not([hidden])'); await tidy(); await p.waitForTimeout(300); await snap('1'); await tidy();
    // The lobby shows the table, survives a reload of the page, and can pause the cup.
    await p.locator('#b-lobby').click(); await p.waitForSelector('#cup-card:not([hidden])'); await snap('2'); assert.equal(await p.locator('#settings button', { hasText: '3 matches' }).getAttribute('class'), 'on');
    await p.reload(); await p.click('#b-pass'); await p.waitForSelector('#cup-card:not([hidden])'); assert.match(await p.textContent('#cup-card'), /After match 1 of 3/); for (const n of ['tom', 'Auntie Annemarie', 'Bob']) { await p.fill('#local-name', n); await p.click('#local-add'); }
    const cupOff = p.locator('#settings .opt', { hasText: 'Family Cup' }).getByRole('button', { name: 'Off' }); await cupOff.click(); assert.match(await p.textContent('#cup-card'), /paused/); await p.locator('#settings button', { hasText: '3 matches' }).click(); assert.ok(!/paused/.test(await p.textContent('#cup-card'))); console.log('ok cup carries on after a reload:', first.join(', '));
    // On to the final: the leader wears the crown, and it counts double.
    await p.evaluate(() => { window.__game.ses.host.cup.played = 2; }); await p.click('#b-start'); await film('!window.__game.game.demo'); assert.match(await p.textContent('#banner'), /double points/); const king = await p.evaluate(() => { const g = window.__game.game; return g.S.players.filter((q) => g.view.leaders.has(q.id)).map((q) => q.name); }); assert.deepEqual(king, [first[0].replace(/ \d+$/, '')]);
    await match(); await film('window.__game.game.phase === "resolve"'); await p.waitForTimeout(400); await snap('3');
    await film('window.__game.game.film && window.__game.game.film.constructor.name === "Replay" || document.querySelector("#film.podium")'); if (!(await p.locator('#film.podium').count())) await p.locator('#f-skip').tap();
    await p.waitForSelector('#film.podium:not([hidden])'); await film('/Third/.test(document.getElementById("f-title").textContent)'); await p.waitForTimeout(500); await snap('4');
    await film('window.__game.game.film.won'); await p.waitForTimeout(2600); assert.match(await p.textContent('#f-title'), /(wins|share) the cup!/); assert.ok(await fits('#f-top, #f-skip')); await snap('5'); assert.equal(await p.textContent('#f-skip'), 'Continue');
    await p.locator('#f-skip').tap(); await p.waitForSelector('#results:not([hidden])'); const end = await rows(); assert.equal(end.length, 4, 'tom and Tom are the same person: ' + end.join()); assert.match(await p.textContent('#res-cup'), /counted double/); assert.equal(await p.textContent('#b-again'), 'Start a new cup'); await p.waitForTimeout(300); await snap('6'); await tidy(); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('mat-cup')).done), true, 'kept, in case the page reloads now');
    await p.locator('#b-again').click(); await film('window.__game.game.phase !== "over"'); assert.equal(await p.evaluate(() => window.__game.game.view.leaders.size), 0); console.log('ok podium:', end.join(', '));
  }
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK film', part, w, h);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
