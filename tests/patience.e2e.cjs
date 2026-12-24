// Joining when the host is not there for a moment: frozen, or away in another app to share the link.
// Needs a static server on 8123, a PeerServer on 9000 and Playwright. Run: node tests/patience.e2e.cjs [freeze|away|wrong|cut ...]
const { chromium } = require('playwright'); const assert = require('node:assert/strict');
const BASE = process.env.BASE || 'http://localhost:8123/?peer=127.0.0.1:9000', which = process.argv.length > 2 ? process.argv.slice(2) : ['freeze', 'away', 'wrong', 'cut'];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] }), errs = [];
  const open = async (name, extra = '') => {
    const p = await (await b.newContext({ viewport: { width: 300, height: 560 }, hasTouch: true, isMobile: true })).newPage();
    p.on('pageerror', (e) => errs.push(name + ': ' + e.stack)); await p.goto(BASE + extra); await p.waitForFunction(() => window.__game && window.__game.view); await p.evaluate(() => { window.__game.view.r.render = () => {}; }); // only the joining matters here, and drawing five pages takes time
     await p.fill('.screen:not([hidden]) .profile input', name); return p;
  };
  const host = async () => { const h = await open('Host'); await h.click('#b-host'); await h.waitForSelector('#lobby:not([hidden])'); await h.waitForFunction(() => window.__game.ses.net.peer.open); return [h, await h.textContent('#code')]; };
  const inLobby = (p, ms) => p.waitForSelector('#lobby:not([hidden])', { timeout: ms }), said = (p) => p.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]) p, .toast, .notice')].map((e) => e.textContent).join(' | '));
  const parts = {
    // The host's screen stands still for 45 seconds, just after the guest knocked. The guest used to give up after 41.
    async freeze() {
      const [h, code] = await host(), g = await open('Ann', '&room=' + code), t = Date.now();
      await h.evaluate(() => { const net = window.__game.ses.net; net.peer.on('connection', () => { if (window.froze) return; window.froze = true; const t = Date.now(); while (Date.now() - t < 45000); }); });
      await g.click('#join-go'); await inLobby(g, 80000); assert.ok(Date.now() - t > 40000, 'the host really was frozen'); return `in after ${((Date.now() - t) / 1000).toFixed(0)} s`;
    },
    // The host is in another app: gone from the server for 25 seconds. Whoever has the link waits and gets in.
    async away() {
      const [h, code] = await host(), g = await open('Ann', '&room=' + code);
      await h.evaluate(() => { const p = window.__game.ses.net.peer, back = p.reconnect.bind(p); p.reconnect = () => {}; p.disconnect(); setTimeout(() => { p.reconnect = back; back(); }, 25000); });
      const t = Date.now(); await g.click('#join-go'); await g.waitForFunction(() => /as soon as they are back/.test(document.getElementById('busy-n').textContent), null, { timeout: 15000 });
      await inLobby(g, 60000); assert.ok(Date.now() - t > 15000); await h.waitForFunction(() => window.__game.ses.host.roster.length === 2); return `in after ${((Date.now() - t) / 1000).toFixed(0)} s`;
    },
    // A code typed wrong still gets a quick answer.
    async wrong() {
      const g = await open('Ann'), t = Date.now(); await g.click('#b-join'); await g.fill('#join input[maxlength="4"], #join-code', 'QQQQ'); await g.click('#join-go');
      await g.waitForFunction(() => document.body.innerText.includes('No game found with code QQQQ'), null, { timeout: 30000 }); return `told after ${((Date.now() - t) / 1000).toFixed(0)} s`;
    },
    // A host that stands still for 9 seconds with everyone in the lobby loses nobody for good.
    async cut() {
      const [h, code] = await host(), g = await open('Ann', '&room=' + code); await g.click('#join-go'); await inLobby(g, 30000);
      await h.evaluate(() => { const t = Date.now(); while (Date.now() - t < 14000); }); const t = Date.now();
      await g.waitForFunction(() => { const l = window.__game.ses.net.link; return document.getElementById('link').hidden && l && Date.now() - l.seen < 3000; }, null, { timeout: 30000 }); await h.waitForFunction(() => window.__game.ses.host.roster.filter((r) => r.here !== false).length === 2); return `whole again ${((Date.now() - t) / 1000).toFixed(0)} s after waking`;
    },
  };
  const res = await Promise.all(which.map((k) => parts[k]().then((r) => { console.log('ok', k, r); return true; }, async (e) => { console.log('FAIL', k, e.message.slice(0, 400)); return false; })));
  await b.close(); if (errs.length) console.log(errs.join('\n')); if (errs.length || res.includes(false)) process.exit(1); console.log('ALL OK patience', which.join(' '));
})().catch((e) => { console.log('FAIL', e.message); process.exit(1); });
