const { chromium } = require('playwright');
const S = { peerjs_eu: { urls: 'turn:eu-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' }, peerjs_us: { urls: 'turn:us-0.turn.peerjs.com:3478', username: 'peerjs', credential: 'peerjsp' }, peerjs_eu_tcp: { urls: 'turn:eu-0.turn.peerjs.com:3478?transport=tcp', username: 'peerjs', credential: 'peerjsp' },
  freestun: { urls: 'turn:freestun.net:3478', username: 'free', credential: 'free' }, freestun_tcp: { urls: 'turn:freestun.net:3478?transport=tcp', username: 'free', credential: 'free' }, freestun_tls: { urls: 'turns:freestun.net:5350', username: 'free', credential: 'free' },
  openrelay80: { urls: 'turn:openrelay.metered.ca:80', username: 'openrelayproject', credential: 'openrelayproject' }, openrelay443: { urls: 'turn:openrelay.metered.ca:443', username: 'openrelayproject', credential: 'openrelayproject' }, openrelay443tcp: { urls: 'turn:openrelay.metered.ca:443?transport=tcp', username: 'openrelayproject', credential: 'openrelayproject' },
  stun_google: { urls: 'stun:stun.l.google.com:19302' }, stun_cf: { urls: 'stun:stun.cloudflare.com:3478' } };
(async () => { const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://localhost:8123/manifest.webmanifest');
  await Promise.all(Object.entries(S).map(async ([name, s]) => console.log('PROBE', name, await p.evaluate(async (s) => {
    const stun = /^stun/.test(s.urls), cfg = { iceServers: [s], iceTransportPolicy: stun ? 'all' : 'relay' }, a = new RTCPeerConnection(cfg), c = new RTCPeerConnection(cfg), t = performance.now(), got = [], errs = new Set();
    for (const [x, y] of [[a, c], [c, a]]) { x.onicecandidate = (e) => { if (e.candidate) { got.push((/ typ (\w+)/.exec(e.candidate.candidate) || [])[1] + '@' + Math.round(performance.now() - t)); y.addIceCandidate(e.candidate).catch(() => {}); } }; x.onicecandidateerror = (e) => errs.add(e.errorCode + ' ' + e.errorText); }
    const d = a.createDataChannel('x'), done = new Promise((ok) => { c.ondatachannel = (e) => { e.channel.onmessage = (m) => ok('DATA after ' + Math.round(performance.now() - t) + ' ms'); }; }); d.onopen = () => d.send('hi');
    await a.setLocalDescription(await a.createOffer()); await c.setRemoteDescription(a.localDescription); await c.setLocalDescription(await c.createAnswer()); await a.setRemoteDescription(c.localDescription);
    const r = await Promise.race([done, new Promise((r) => setTimeout(() => r('no data'), 15000))]); return r + ' | ' + got.join(',') + ' | ' + [...errs].join('; ');
  }, s)))); await b.close(); })();
