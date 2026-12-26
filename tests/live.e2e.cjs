// The real thing: real browsers of different makes in one match, introduced by
// the real public server. Needs an internet connection and Playwright.
// Run: node tests/live.e2e.cjs <address of the game> <host browser> <guest browser>...
// GAMES=check,tanks,race,kart,rally,golf,box,yule,curl,ice,drop,bomb,sled,stack,snow   only these, where 'check' is the check page in each kind of browser. Without it: everything.
// With RELAY=1 and tests/relay.cjs as the web server, webkit (see tests/safari.cjs) can take part too.
// Browsers: chromium, firefox and, on a Mac, safari or iphone (Safari in a simulator; one of these at a time)
const pw = require('playwright'), safari = require('./safari.cjs'), { PLAYERS, choose, inside, play, going, hurry, stop, results } = require('./players.cjs');
const assert = require('node:assert/strict');
const GAMES = (process.env.GAMES || 'check,tanks,race,kart,rally,golf,box,yule,curl,ice,drop,bomb,sled,stack,snow').split(',');
const [base = 'http://localhost:8123/', ...kinds] = process.argv.slice(2), QUERY = process.env.QUERY || ''; // QUERY='?peer=127.0.0.1:9000' for a server of your own
const ARGS = { chromium: { args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] } /* these machines cannot look each other up by name */, firefox: { headless: false /* it has no 3D otherwise; use xvfb-run */, firefoxUserPrefs: { 'webgl.force-enabled': true, 'webgl.disable-fail-if-major-performance-caveat': true, 'media.peerconnection.ice.obfuscate_host_addresses': false } } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (what, fn, ms = 90000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(200); } };
let report = async () => {};
/** Keeps a diary on every seat: who dialled, who answered, and when the page stood still. */
const DIARY = () => {
  if (window.__diary) return; const t0 = Date.now(), L = (window.__diary = []), say = (...a) => { L.push(((Date.now() - t0) / 1000).toFixed(0) + ' ' + a.join(' ')); if (L.length > 90) L.splice(30, 1); }; let last = t0;
  setInterval(() => { const n = Date.now(); if (n - last > 4000) say('stood still for', Math.round((n - last) / 1000), 's'); last = n; }, 1000);
  const P = window.Peer, follow = (c) => { c.on('open', () => say('line open')); c.on('close', () => say('line closed')); }; if (!P) return;
  window.Peer = class extends P { constructor(...a) { super(...a); say('dials'); for (const k of ['open', 'disconnected', 'close']) this.on(k, () => say('server', k)); this.on('error', (e) => say('error', e.type)); this.on('connection', (c) => { say('someone asks'); follow(c); }); } connect(...a) { const c = super.connect(...a); say('asks the host'); if (c) follow(c); return c; } };
};
const seats = []; // out here: whatever goes wrong, they get closed
(async () => {
  const errs = [], soft = [];
  for (const [k, kind] of (kinds.length ? kinds : ['chromium', 'chromium']).entries()) {
    if (!ARGS[kind]) { const p = await safari.launch(kind, (+process.env.DRIVER || 4444) + k); p.nick = (k ? 'Guest ' + k : 'Host') + ' (' + kind + ')'; seats.push({ b: p, p, kind }); continue; }
    const b = await pw[kind].launch(ARGS[kind]), c = await b.newContext({ viewport: { width: 300, height: 540 }, hasTouch: true }), p = await c.newPage(); p.nick = (k ? 'Guest ' + k : 'Host') + ' (' + kind + ')'; p.setDefaultTimeout(60000); if (kinds.includes('iphone')) await c.addInitScript(require('./light.cjs')(0.2, 500)); // one Mac is two devices here: leave the iPhone some of it
   
    p.on('pageerror', (e) => errs.push(p.nick + ': ' + (e.stack || e))); p.on('console', (m) => { if (/resync/.test(m.text()) || (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR|cert/i.test(m.text()))) errs.push(p.nick + ': ' + m.text()); }); seats.push({ b, p, kind });
  }
  // When someone gets stuck: what does every seat think is going on?
  report = async () => { for (const e of errs) console.log('error', e.slice(0, 900)); for (const { p } of seats) if (p.errors) for (const e of await p.errors().catch(() => [])) console.log('error', p.nick, String(e).slice(0, 900)); for (const { p } of seats) console.log('diary', p.nick, (await Promise.race([sleep(20000).then(() => ['no answer']), p.evaluate(() => window.__diary || [])]).catch((e) => [String(e)])).join(' / ')); for (const { p } of seats) console.log('state', p.nick, JSON.stringify(await Promise.race([sleep(20000).then(() => 'no answer'), p.evaluate(() => {
    const w = window.__game, g = w && w.game, h = w && w.ses && w.ses.host, id = (x) => document.getElementById(x); if (!g) return location.href;
    return { shown: document.visibilityState, screens: [...document.querySelectorAll('.screen')].filter((e) => !e.hidden).map((e) => e.id), link: id('link').hidden ? 'fine' : id('link').textContent, demo: g.demo, phase: g.phase, stage: g.stage, n: g.S && g.S.n, hash: g.S && g.S.players.map((q) => (q.x === undefined ? q.name : q.x.toFixed(2))).join(), locked: [...(g.locked || [])], seats: [...(g.seats || [])], game: document.body.dataset.game, net: (({ net: n } = {}) => n && { links: n.links && n.links.size, link: !!n.link, tried: n.tried, open: !!(n.peer && n.peer.open), off: !!(n.peer && n.peer.disconnected) })(window.__game.ses || {}), cur: !!g.cur, readyIn: g.readyAt - performance.now(), frames: g.view.r ? g.view.r.info.render.frame : -1, host: h && { phase: h.phase, done: h.done && h.done.keys ? [...h.done.keys()] : null, roster: h.roster.map((r) => [r.id, r.name, r.on]) } };
  }).catch((e) => String(e))]))); };
  // First every browser checks itself, as a phone would.
  if (!process.env.RELAY && GAMES.includes('check')) for (const { p, kind } of seats.filter((s, i) => seats.findIndex((q) => q.kind === s.kind) === i)) {
    await p.goto(base + 'check.html' + QUERY); await p.waitForFunction('window.__check && window.__check.done', null, { timeout: 400000 }); const { results: r, out } = await p.evaluate(() => ({ results: window.__check.results, out: { fps: window.__check.out.fps, relay: window.__check.out.relay, hard: window.__check.out.hard, kinds: window.__check.out.kinds } }));
    console.log('---', kind, JSON.stringify(out)); for (const id in r) console.log({ ok: '✅', meh: '⚠️ ', bad: '❌' }[r[id].state], id + ':', r[id].text);
    for (const id of ['rules', 'draw', 'server', 'link']) if (r[id].state === 'bad') soft.push(`${kind} ${id}: ${r[id].text}`);
  }
  assert.deepEqual(soft, []); if (GAMES.join() === 'check') { assert.deepEqual(errs, []); for (const { b } of seats) await b.close(); return console.log('ALL OK live check', kinds.join(' ')); }
  // Then they play each other.
  const [host, ...guests] = seats.map((s) => s.p), all = [host, ...guests];
  const st = (p) => p.evaluate(() => { const { game: g, ses } = window.__game, S = g.S; return { phase: g.phase, stage: g.stage, demo: g.demo, n: S && S.n, ready: performance.now() > g.readyAt, cur: !!g.cur, players: S && JSON.stringify(S.players.map((q) => [q.id, q.hp, q.shield, q.score, q.x, q.y, q.z])), seats: ses && ses.last ? ses.last.roster.filter((r) => r.on).length : 0 }; });
  await host.goto(base + QUERY); await host.evaluate(DIARY); await host.fill('#home-me input', 'Host'); await host.click('#b-host'); await host.waitForSelector('#lobby:not([hidden])'); const code = await host.textContent('#code'); console.log('room open on the real server');
  for (const [k, p] of guests.entries()) { await p.goto(base + (QUERY ? QUERY + '&' : '?') + 'room=' + code); await p.evaluate(DIARY); await p.fill('#join-me input', 'Guest ' + (k + 1)); const t = Date.now(); await p.click('#join-go'); await p.waitForSelector('#lobby:not([hidden])', { timeout: 250000 }); /* as long as the game itself keeps knocking: a Mac that also runs an iPhone can stand still for a minute */ console.log('ok', p.nick, 'joined in', ((Date.now() - t) / 1000).toFixed(1), 's'); }
  await until('everyone in the lobby', async () => (await st(host)).seats === all.length);
  if (GAMES.includes('tanks')) {
    await host.evaluate(() => [...document.querySelectorAll('#settings button')].find((b) => b.textContent === 'No limit').click()); await host.click('#b-start');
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
  }
  // And then the other games, in the same room.
  for (const kind of Object.keys(PLAYERS).filter((k) => k !== 'tanks' && GAMES.includes(k))) {
    await host.evaluate(() => { window.__game.ses.host.toLobby(); }); await Promise.all(all.map((p) => until(p.nick + ' back in the lobby', () => p.evaluate(() => !document.getElementById('lobby').hidden))));
    const { Track, ...set } = PLAYERS[kind].set; await choose(host, kind, until, set); await until('everyone is still on the list', async () => (await st(host)).seats === all.length); await host.click('#b-start'); const t = Date.now(); // on any track
    await Promise.all(all.map((p) => until(`${p.nick} is in the ${kind}`, () => inside(p, kind), 120000))); for (const p of all) await play(p, kind);
    await Promise.all(all.map((p) => until(`${p.nick} sees everyone play`, () => going(p, kind), 150000)));
    if (kind !== 'golf') for (const p of all) await hurry(p, kind); // the rest of the laps would only take time, but every hole is another one
    await Promise.all(all.map((p) => until(`${p.nick} sees the results of the ${kind}`, () => results(p), 260000)));
    await sleep(1500); const ends = await Promise.all(all.map(results)); for (const e of ends) assert.equal(e, ends[0], `the same results in the ${kind}`); for (const p of all) await stop(p);
    console.log('ok', kind, 'played by', kinds.join(' + '), 'in', ((Date.now() - t) / 1000).toFixed(0), 's:', ends[0].slice(0, 160));
  }
  for (const { p } of seats) if (p.errors) errs.push(...await p.errors());
  assert.deepEqual(errs, []); for (const { b } of seats) await b.close(); console.log('ALL OK live', kinds.join(' '), GAMES.join(' '));
})().catch(async (e) => { console.error('FAIL', String(e.stack || e).slice(0, 1500)); await report().catch(() => {}); for (const { b } of seats) await Promise.race([sleep(40000), b.close()]).catch(() => {}); process.exit(1); });
