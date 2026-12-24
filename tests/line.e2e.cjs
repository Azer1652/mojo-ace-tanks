// The host's line to the introductions server breaks. Can someone still join?
//   half: the host notices, the server does not    hang: nobody notices    deaf: and new lines stay silent for a while
// Needs the static server on 8123 and a PeerServer on 9000. Run: node tests/line.e2e.cjs half|hang|deaf
const net = require('net'), { chromium } = require('playwright'), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const how = process.argv[2] || 'half', port = { half: 9101, hang: 9102, deaf: 9103 }[how];
let pairs = [], deaf = false; const pipe = net.createServer((c) => { if (deaf) return; const s = net.connect(9000, '127.0.0.1'), o = { c, s, cut: false }; pairs.push(o); c.on('data', (d) => o.cut || s.write(d)); s.on('data', (d) => o.cut || c.write(d)); c.on('close', () => o.cut || s.destroy()); s.on('close', () => o.cut || c.destroy()); c.on('error', () => {}); s.on('error', () => {}); });
pipe.listen(port, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] }), open = async (u) => { const p = await (await b.newContext({ viewport: { width: 300, height: 540 } })).newPage(); await p.addInitScript(require('./light.cjs')(0.1, 1000)); await p.goto(u); return p; }, B = `http://localhost:${process.env.PORT || 8123}/`;
  const host = await open(B + '?peer=127.0.0.1:' + port); await host.fill('#home-me input', 'Host'); await host.click('#b-host'); await host.waitForSelector('#code:not(:empty)'); const code = await host.textContent('#code');
  const say = async (w) => console.log(how, w, await host.evaluate(() => { const p = window.__game.ses.host.net.peer, s = p.socket && p.socket._socket; return JSON.stringify({ open: p.open, off: p.disconnected, gone: p.destroyed, ws: s ? s.readyState : null }); })); await say('at first');
  const ws = pairs.filter((o) => !o.c.destroyed);
  if (how === 'half') for (const o of ws) { o.cut = true; o.c.destroy(); } // the host notices, the server does not
  if (how === 'hang') for (const o of ws) o.cut = true; // nobody notices
  if (how === 'deaf') { deaf = true; for (const o of ws) { o.cut = true; o.c.destroy(); } setTimeout(() => (deaf = false), 15000); } // and new lines stay silent for a while
  await sleep(5000); await say('5 s later');
  const g = await open(B + '?peer=127.0.0.1:9000&room=' + code); await g.fill('#join-me input', 'Ann'); const t = Date.now(); await g.click('#join-go');
  const ok = await g.waitForSelector('#lobby:not([hidden])', { timeout: 100000 }).then(() => true, () => false); console.log(how, ok ? 'joined after ' + ((Date.now() - t) / 1000).toFixed(1) + ' s' : 'NOT joined in 100 s: ' + await g.textContent('#busy-n')); await say('at the end'); await b.close(); console.log(ok ? 'ALL OK line' : 'FAIL line', how); process.exit(ok ? 0 : 1);
});
