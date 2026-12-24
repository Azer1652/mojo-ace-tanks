// Why does joining fail? Lets a guest join a host again and again and writes down
// every step of the connection on both sides, and how long each browser froze.
// Run: node tests/join.trace.cjs <guest browser> <rounds> <name=address[,nodraw]>...
const pw = require('playwright'), safari = require('./safari.cjs');
const [kind = 'iphone', rounds = '2', ...sites] = process.argv.slice(2), QUERY = process.env.QUERY || '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ARGS = { args: [...(process.env.ANGLE ? ['--use-angle=' + process.env.ANGLE] : process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--disable-features=WebRtcHideLocalIpsWithMdns'] };

/** Runs inside the page. Wraps the browser's own connections, so the game itself is unchanged. */
const spy = () => {
  if (window.__trace) return; const log = (window.__trace = []), say = (...a) => log.push([Date.now(), a.join(' ')]); let n = 0, last = performance.now(), frame = last; window.__lag = { worst: 0, sum: 0, frames: 0, slowest: 0 };
  setInterval(() => { const t = performance.now(), d = t - last - 50; last = t; if (d > 0) { window.__lag.sum += d; window.__lag.worst = Math.max(window.__lag.worst, d); } if (d > 700) say('FROZE for', Math.round(d), 'ms'); }, 50);
  const tick = () => { const t = performance.now(); window.__lag.frames++; window.__lag.slowest = Math.max(window.__lag.slowest, t - frame); frame = t; requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  const RTC = window.RTCPeerConnection, pcs = (window.__pcs = []), short = (c) => { const m = /^\S+ \d+ (\S+) \d+ (\S+) (\d+) typ (\w+)/.exec((c || '').replace('candidate:', '')); return m ? `${m[4]} ${m[1]} ${m[2]}:${m[3]}` : c || 'end'; };
  window.RTCPeerConnection = class extends RTC {
    constructor(...a) {
      super(...a); const id = 'pc' + ++n; this.__id = id; pcs.push(this); say(id, 'made');
      for (const [e, k] of [['iceconnectionstatechange', 'iceConnectionState'], ['connectionstatechange', 'connectionState'], ['icegatheringstatechange', 'iceGatheringState'], ['signalingstatechange', 'signalingState']]) this.addEventListener(e, () => say(id, k, this[k]));
      this.addEventListener('icecandidate', (e) => say(id, 'my address', e.candidate ? short(e.candidate.candidate) : 'end')); this.addEventListener('datachannel', (e) => { say(id, 'channel arrived', e.channel.label); this.watch(e.channel); });
    }
    watch(c) { for (const k of ['open', 'close', 'error']) c.addEventListener(k, () => say(this.__id, 'channel', c.label.slice(0, 6), k)); let first = true; c.addEventListener('message', () => { if (first) say(this.__id, 'first message on', c.label.slice(0, 6)); first = false; }); }
    createDataChannel(...a) { const c = super.createDataChannel(...a); say(this.__id, 'make channel', a[0].slice(0, 6)); this.watch(c); return c; }
    async setLocalDescription(...a) { const r = await super.setLocalDescription(...a); say(this.__id, 'local', this.localDescription && this.localDescription.type); return r; }
    async setRemoteDescription(d) { say(this.__id, 'got', d.type); const r = await super.setRemoteDescription(d); say(this.__id, 'took', d.type); return r; }
    async addIceCandidate(c) { try { const r = await super.addIceCandidate(c); say(this.__id, 'their address', short(c && c.candidate)); return r; } catch (e) { say(this.__id, 'their address REFUSED', short(c && c.candidate), e.message); throw e; } }
    close() { say(this.__id, 'closed in', this.iceConnectionState); super.close(); }
  };
  const WS = window.WebSocket; window.WebSocket = class extends WS {
    constructor(...a) { super(...a); say('server: calling'); this.addEventListener('open', () => say('server: open')); this.addEventListener('close', (e) => say('server: closed', e.code)); this.addEventListener('message', (e) => { let t = '?'; try { t = JSON.parse(e.data).type; } catch { /* not ours */ } if (t !== 'HEARTBEAT') say('server says', t); }); }
    send(d) { let t = '?'; try { t = JSON.parse(d).type; } catch { /* not ours */ } if (t !== 'HEARTBEAT') say('to server', t); super.send(d); }
  };
};
const pairs = async () => { const out = []; for (const pc of window.__pcs || []) { if (pc.signalingState === 'closed') continue; const s = await pc.getStats(), by = {}; s.forEach((r) => { by[r.id] = r; }); s.forEach((r) => { if (r.type === 'candidate-pair') { const a = by[r.localCandidateId] || {}, b = by[r.remoteCandidateId] || {}; out.push(`${pc.__id} ${r.state}${r.nominated ? '*' : ''} ${a.candidateType}:${a.address || '?'} > ${b.candidateType}:${b.address || '?'} sent ${r.requestsSent} answered ${r.responsesReceived}`); } }); } return out; };

(async () => {
  let guest, page; const b = await pw.chromium.launch(ARGS), table = [];
  if (kind === 'iphone' || kind === 'safari') { guest = await safari.launch(kind); } else { const g = await pw.chromium.launch(ARGS); page = () => g.newContext({ viewport: { width: 300, height: 540 }, hasTouch: true }).then((c) => c.newPage()); }
  for (let r = 0; r < +rounds; r++) for (const site of sites) {
    const [name, rest] = site.split(/=(.*)/s), [base, how] = rest.split(','), c = await b.newContext({ viewport: { width: 300, height: 540 }, hasTouch: true }), host = await c.newPage(); host.setDefaultTimeout(60000); await host.addInitScript(spy);
    let joined = null, why = '', drops = 0; const t0 = Date.now();
    try {
      await host.goto(base + QUERY); if (how === 'nodraw') await host.evaluate(() => { const v = window.__game.view; v.r.render = () => {}; });
      await host.fill('#home-me input', 'Host'); await host.click('#b-host'); await host.waitForSelector('#code:not(:empty)'); const code = await host.textContent('#code');
      const p = guest || await page(); await p.goto(base + (QUERY ? QUERY + '&' : '?') + 'room=' + code); await p.evaluate(spy); await p.fill('#join-me input', 'Guest'); const t = Date.now(); await p.click('#join-go');
      while (Date.now() - t < 250000) { const s = await p.evaluate(() => ({ lobby: !document.getElementById('lobby').hidden, home: !document.getElementById('home').hidden, note: document.getElementById('notice').hidden ? '' : document.getElementById('notice-t').textContent })); if (s.lobby) { joined = (Date.now() - t) / 1000; break; } if (s.home || s.note) { why = s.note || 'back home'; break; } await sleep(200); }
      const stats = await Promise.race([p.evaluate(pairs).catch((e) => ['no stats: ' + e.message]), sleep(8000).then(() => ['no answer'])]);
      if (joined !== null) { await host.click('#b-start', { timeout: 20000 }).catch(() => { why += ' could not start'; }); for (let k = 0; k < 25; k++) { await sleep(1000); if (await p.evaluate(() => !document.getElementById('link').hidden)) drops++; } }
      const look = (q) => Promise.race([q.evaluate(() => ({ trace: window.__trace, lag: window.__lag })), sleep(25000).then(() => ({ trace: [], lag: 'NO ANSWER' }))]), H = await look(host), G = await look(p);
      const lag = (l) => (typeof l === 'string' ? l : `worst freeze ${Math.round(l.worst)} ms, slowest frame ${Math.round(l.slowest)} ms, ${l.frames} frames`);
      table.push([name + (how ? ' ' + how : ''), joined === null ? 'FAILED: ' + why : `joined in ${joined.toFixed(1)} s`, drops ? `cut off for ${drops} s` : '', 'HOST ' + lag(H.lag), 'GUEST ' + lag(G.lag)].join(' | ')); console.log('\n#### ' + table.at(-1)); for (const s of Array.isArray(stats) ? stats : [stats]) console.log('   pair', s);
      const all = [...H.trace.map((q) => [q[0], 'host ', q[1]]), ...G.trace.map((q) => [q[0], 'GUEST', q[1]])].sort((x, y) => x[0] - y[0]); for (const [at, who, what] of all) if (at >= t - 500 && at < t + 80000) console.log(`   ${((at - t) / 1000).toFixed(2).padStart(7)} ${who} ${what}`);
      if (!guest) await p.context().close();
    } catch (e) { table.push(`${name} | BROKE after ${((Date.now() - t0) / 1000).toFixed(0)} s: ${String(e.message).slice(0, 160)}`); console.log('\n#### ' + table.at(-1)); }
    await Promise.race([c.close(), sleep(20000)]);
  }
  console.log('\n======== all of them'); for (const l of table) console.log(l); process.exit(0);
})().catch((e) => { console.error('BROKE', e); process.exit(1); });
