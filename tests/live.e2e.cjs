// The real thing: real browsers of different makes in one match, introduced by
// the real public server. Needs an internet connection and Playwright.
// Run: node tests/live.e2e.cjs <address of the game> <host browser> <guest browser>...
// Browsers: chromium, firefox and, on a Mac, safari or iphone (Safari in a simulator; one of these at a time)
const pw = require('playwright'), safari = require('./safari.cjs');
const assert = require('node:assert/strict');
const [base = 'http://localhost:8123/', ...kinds] = process.argv.slice(2);
const ARGS = { chromium: { args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] } /* these machines cannot look each other up by name */, firefox: { headless: false /* it has no 3D otherwise; use xvfb-run */, firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disable-fail-if-major-performance-caveat': true, 'media.peerconnection.ice.obfuscate_host_addresses': false } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, ms = 90000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(200); } };
let report = async () => {};
(async () => {
  const errs = [], seats = [], soft = [];
  for (const [k, kind] of (kinds.length ? kinds : ['chromium', 'chromium']).entries()) {
    if (!ARGS[kind]) { const p = await safari.launch(kind); p.nick = (k ? 'Guest ' + k : 'Host') + ' (' + kind + ')'; seats.push({ b: p, p, kind }); continue; }
    const b = await pw[kind].launch(ARGS[kind]), c = await b.newContext({ viewport: { width: 300, height: 540 }, hasTouch: true }), p = await c.newPage(); p.nick = (k ? 'Guest ' + k : 'Host') + ' (' + kind + ')'; p.setDefaultTimeout(60000);
    p.on('pageerror', (e) => errs.push(p.nick + ': ' + (e.stack || e))); p.on('console', (m) => { if (/resync/.test(m.text()) || (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR|cert/i.test(m.text()))) errs.push(p.nick + ': ' + m.text()); }); seats.push({ b, p, kind });
  }
  // When someone gets stuck: what does every seat think is going on?
  report = async () => { for (const { p } of seats) console.log('state', p.nick, JSON.stringify(await Promise.race([sleep(20000).then(() => 'no answer'), p.evaluate(() => {
    const w = window.__game, g = w && w.game, h = w && w.ses && w.ses.host, id = (x) => document.getElementById(x); if (!g) return location.href;
    return { shown: document.visibilityState, screens: [...document.querySelectorAll('.screen')].filter((e) => !e.hidden).map((e) => e.id), link: id('link').hidden ? 'fine' : id('link').textContent, demo: g.demo, phase: g.phase, stage: g.stage, n: g.S && g.S.n, hash: g.S && g.S.players.map((q) => q.x.toFixed(2)).join(), locked: [...g.locked], seats: [...g.seats], cur: !!g.cur, readyIn: g.readyAt - performance.now(), frames: g.view.r ? g.view.r.info.render.frame : -1, host: h && { phase: h.phase, done: [...h.done.keys()], roster: h.roster.map((r) => [r.id, r.name, r.on]) } };
  }).catch((e) => String(e))]))); };
  // First every browser checks itself, as a phone would.
  for (const { p, kind } of seats.filter((s, i) => seats.findIndex((q) => q.kind === s.kind) === i)) {
    await p.goto(base + 'check.html'); await p.waitForFunction('window.__check && window.__check.done', null, { timeout: 120000 }); const { results: r, out } = await p.evaluate(() => ({ results: window.__check.results, out: { fps: window.__check.out.fps, relay: window.__check.out.relay, hard: window.__check.out.hard, kinds: window.__check.out.kinds } }));
    console.log('---', kind, JSON.stringify(out)); for (const id in r) console.log({ ok: '✅', meh: '⚠️ ', bad: '❌' }[r[id].state], id + ':', r[id].text);
    for (const id of ['rules', 'draw', 'server', 'link']) if (r[id].state === 'bad') soft.push(`${kind} ${id}: ${r[id].text}`);
  }
  assert.deepEqual(soft, []);
  // Then they play each other.
  const [host, ...guests] = seats.map((s) => s.p), all = [host, ...guests];
  const st = (p) => p.evaluate(() => { const { game: g, ses } = window.__game, S = g.S; return { phase: g.phase, stage: g.stage, demo: g.demo, n: S && S.n, ready: performance.now() > g.readyAt, cur: !!g.cur, players: S && JSON.stringify(S.players.map((q) => [q.id, q.hp, q.shield, q.score, q.x, q.y, q.z])), seats: ses && ses.last ? ses.last.roster.filter((r) => r.on).length : 0 }; });
  await host.goto(base); await host.fill('#home-me input', 'Host'); await host.click('#b-host'); await host.waitForSelector('#lobby:not([hidden])'); const code = await host.textContent('#code'); console.log('room open on the real server');
  for (const [k, p] of guests.entries()) { await p.goto(base + '?room=' + code); await p.fill('#join-me input', 'Guest ' + (k + 1)); const t = Date.now(); await p.click('#join-go'); await p.waitForSelector('#lobby:not([hidden])', { timeout: 250000 }); /* as long as the game itself keeps knocking: a Mac that also runs an iPhone can stand still for a minute */ console.log('ok', p.nick, 'joined in', ((Date.now() - t) / 1000).toFixed(1), 's'); }
  await until('everyone in the lobby', async () => (await st(host)).seats === all.length); await host.evaluate(() => [...document.querySelectorAll('#settings button')].find((b) => b.textContent === 'No limit').click()); await host.click('#b-start');
  const fired = {}, tap = (p, stage) => p.evaluate((move) => { const g = window.__game.game, c = g.cur; if (move) { c.x += Math.random() * 2 - 1; c.z += Math.random() * 2 - 1; } else { c.yaw = Math.random() * 360; c.pitch = 30 + Math.random() * 40; c.power = 30 + Math.random() * 60; const h = g.S.players[c.i].hand; c.w = h[Math.floor(Math.random() * h.length)] || 'snowball'; } g.fire(); }, stage === 'move');
  // Still, or again, in the previous stage with the controls in hand: the connection dropped while they tapped. A person taps again.
  const nudge = async (p, s) => { if (s.phase !== 'aim' || !s.ready || !s.cur || !fired[p.nick] || Date.now() - fired[p.nick] < 4000) return; console.log('⚠️ ', p.nick, 'had to tap again in volley', s.n + 1, s.stage); fired[p.nick] = Date.now(); await tap(p, s.stage); };
  for (let n = 0; n < 3; n++) for (const stage of ['move', 'aim']) {
    await Promise.all(all.map((p) => until(`${p.nick} can ${stage} in volley ${n}`, async () => {
      const s = await st(p); if (s.demo || s.phase !== 'aim' || !s.ready) return false; if (s.stage === stage && s.n === n) return true;
      await nudge(p, s); return false;
    }, 120000)));
    const seen = await Promise.all(all.map((p) => st(p))); for (const [i, s] of seen.entries()) assert.equal(s.players, seen[0].players, `${all[i].nick} sees something else in volley ${n} (${stage})`);
    await Promise.all(all.map((p) => { fired[p.nick] = Date.now(); return tap(p, stage); }));
    if (stage === 'aim') console.log('ok volley', n + 1, 'fired by', kinds.join(' + '));
  }
  await Promise.all(all.map((p) => until(p.nick + ' at the end', async () => { const s = await st(p); if (s.n === 3) return true; await nudge(p, s); return false; }, 120000))); const end = await Promise.all(all.map(st)); for (const s of end) assert.equal(s.players, end[0].players);
  for (const { p } of seats) if (p.errors) errs.push(...await p.errors());
  assert.deepEqual(errs, []); for (const { b } of seats) await b.close(); console.log('ALL OK live', kinds.join(' '));
})().catch(async (e) => { console.error('FAIL', String(e.stack || e).slice(0, 1500)); await report().catch(() => {}); process.exit(1); });
