// The host's phone stands still just as a race starts, and after that only gets a moment now and then.
// The other phone has to find its way back. Run a PeerServer on 9000, then: node tests/net.e2e.cjs [freeze ms] [block ms]
const { chromium } = require('playwright'), [freeze = 20000, block = 4000] = process.argv.slice(2).map(Number), BASE = (process.env.BASE || 'http://localhost:8123/') + '?peer=127.0.0.1:9000';
// Two phones on one computer without a graphics chip: one picture a second.
const LIGHT = () => setInterval(() => { const v = window.__game && window.__game.view; if (!v || !v.draw || v.light) return; v.light = true; v.adapt = () => {}; const d = v.draw.bind(v); let l = 0; v.draw = () => { if (performance.now() - l > 1000) { d(); l = performance.now(); } }; }, 50);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const open = async (url) => { const p = await (await b.newContext({ viewport: { width: 320, height: 568 } })).newPage(); await p.addInitScript(LIGHT); await p.goto(url); return p; };
  const host = await open(BASE); await host.fill('#home-me input', 'Host'); await host.click('#b-host'); await host.waitForSelector('#code:not(:empty)');
  const guest = await open(BASE + '&room=' + (await host.textContent('#code'))); await guest.fill('#join-me input', 'Ann'); await guest.click('#join-go'); await guest.waitForSelector('#lobby:not([hidden])');
  await host.locator('#games-row button', { has: host.locator('b', { hasText: /^Race$/ }) }).click(); await guest.waitForTimeout(500);
  host.evaluate(([freeze, block]) => {
    const stall = (ms) => { const end = performance.now() + ms; while (performance.now() < end); }, till = performance.now() + freeze + 80000;
    stall(freeze); document.getElementById('b-start').click(); (function again() { if (!block || performance.now() > till) return; stall(block); setTimeout(again, 60); })();
  }, [freeze, block]).catch(() => {});
  const t = Date.now(), secs = () => ((Date.now() - t) / 1000).toFixed(1);
  await guest.waitForSelector('#link:not([hidden])', { timeout: 30000 }); console.log('ok the guest notices after', secs(), 's');
  await guest.waitForSelector('#link', { state: 'hidden', timeout: 90000 }); console.log('ok connected again after', secs(), 's');
  await guest.waitForFunction(() => { const g = window.__game.game; return document.body.dataset.game === 'race' && !g.demo && g.S; }, null, { timeout: 60000 }); console.log('ok in the race after', secs(), 's');
  await b.close();
})().catch((e) => { console.error('FAIL', e.message.slice(0, 400)); process.exit(1); });
