// Tries everything the game needs on this very phone, over its own connection.
import { peerOptions, ICE_SERVERS } from './config.js';
import { trial } from './trial.js';
import { unlock, sfx, sound } from './audio.js';

const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const within = (p, ms, why) => Promise.race([p, sleep(ms).then(() => { throw new Error(why); })]);
/** What matches 1 to 12 must come to on every phone. tests/sim.test.mjs keeps this up to date. */
export const FINGERPRINT = 1734096056;
const out = {}, peers = [];

const CHECKS = [
  { id: 'rules', name: 'Same battle as everyone else', run: async () => {
    let print = 0, most = 0;
    for (let s = 1; s <= 12; s++) { const t = performance.now(), r = trial(s); if (r.problems.length) throw new Error(r.problems[0]); most = Math.max(most, (performance.now() - t) / r.volleys / 2); print = Math.imul(print ^ r.print, 16777619) >>> 0; await sleep(0); }
    if (print !== FINGERPRINT) throw new Error(`This phone calculates differently (${print}). It would keep falling out of step. Use another phone or browser.`);
    return `12 test matches, all identical. ${most.toFixed(0)} ms a volley.`;
  } },
  { id: 'draw', name: '3D picture', run: async () => {
    const f = $('stage3d'); f.hidden = false; f.src = './';
    const w = await within((async () => { for (;;) { const g = f.contentWindow && f.contentWindow.__game; if (g && g.view && g.game.S) return f.contentWindow; await sleep(100); } })(), 20000, 'The game does not start in this browser. Update it, or use Chrome or Safari.');
    await sleep(1500);
    const n = await new Promise((done) => { let k = 0; const t = performance.now(), go = () => { k++; if (performance.now() - t > 4000) done((k * 1000) / (performance.now() - t)); else w.requestAnimationFrame(go); }; w.requestAnimationFrame(go); setTimeout(() => done((k * 1000) / 6000), 6000); });
    f.hidden = true; f.src = 'about:blank'; out.fps = n;
    if (n < 12) return { meh: `Only ${n.toFixed(0)} pictures a second. It works, but it will not be smooth. Do not let this phone host.` };
    return `${n.toFixed(0)} pictures a second.`;
  } },
  { id: 'store', name: 'Remembers your place', run: async () => {
    try { localStorage.setItem('mat-check', 'x'.repeat(200000)); localStorage.removeItem('mat-check'); } catch { return { meh: 'This looks like a private window. You can play, but after a reload the game will not know you. Use a normal window, above all to host.' }; }
    return 'After a reload you can carry on.';
  } },
  { id: 'server', name: 'Introductions server', run: async () => { const t = performance.now(); out.a = await within(open(), 15000, NO_SERVER); return `Answered in ${((performance.now() - t) / 1000).toFixed(1)} s.`; } },
  { id: 'link', name: 'Phone-to-phone connection', run: async () => { const t = performance.now(); await talk(false); return `Sent a whole match across in ${((performance.now() - t) / 1000).toFixed(1)} s.`; } },
  { id: 'far', name: 'Outside your own Wi-Fi', run: async () => {
    const kinds = await gather(); out.kinds = kinds;
    if (!kinds.has('srflx') && !kinds.has('relay')) return { meh: 'This network hides the phone. Playing together works if everyone is on the same Wi-Fi.' };
    let relay = kinds.has('relay'); if (relay) try { await talk(true); } catch { relay = false; } out.relay = relay;
    if (!relay) return { meh: 'Direct connections work, but the relay does not answer. Most networks are fine without it. If someone on mobile data cannot join, put them on the Wi-Fi.' };
    return 'Direct connections work, and so does the relay for difficult networks.';
  } },
];
const NO_SERVER = 'No answer. Check the internet connection. If other phones have the same problem, the server is down: play on one phone, or try again later.';

function open(relay) {
  return new Promise((ok, no) => {
    const o = peerOptions(); if (relay) o.config = { iceServers: ICE_SERVERS, iceTransportPolicy: 'relay' };
    const p = new window.Peer(o); peers.push(p); p.on('open', () => ok(p)); p.on('error', (e) => no(new Error(e.type === 'browser-incompatible' ? 'This browser cannot connect to other phones.' : NO_SERVER)));
  });
}
/** Two connections on this phone find each other the way two phones would, and send a match there and back. */
async function talk(relay) {
  const [a, b] = await within(Promise.all([open(relay), open(relay)]), 15000, NO_SERVER), text = 'snow'.repeat(24000);
  const trip = new Promise((ok) => {
    b.on('connection', (c) => c.on('data', (d) => c.send(d)));
    const c = a.connect(b.id, { reliable: true }); c.on('open', () => c.send(text)); c.on('data', (d) => ok(d === text));
  });
  try { if (!await within(trip, 15000, 'The phones could not find each other. Try another browser or network.')) throw new Error('The message arrived damaged.'); } finally { a.destroy(); b.destroy(); }
}
/** Which kinds of route this network offers. */
async function gather() {
  const pc = new RTCPeerConnection({ iceServers: peerOptions().config.iceServers }), kinds = new Set();
  const all = new Promise((ok) => { pc.onicecandidate = (e) => { if (!e.candidate) return ok(); const m = / typ (\w+)/.exec(e.candidate.candidate); if (m) kinds.add(m[1]); if (kinds.has('relay') && kinds.has('srflx')) ok(); }; });
  pc.createDataChannel('x'); await pc.setLocalDescription(await pc.createOffer()); await Promise.race([all, sleep(9000)]); pc.close(); return kinds;
}

async function check() {
  const v = $('verdict'); v.className = ''; v.textContent = 'Checking. This takes about half a minute.'; $('again').disabled = true;
  const rows = CHECKS.map((c) => { const li = document.createElement('li'); li.innerHTML = '<i>⏳</i><b></b><span></span>'; li.querySelector('b').textContent = c.name; return li; }); $('list').replaceChildren(...rows);
  const res = (window.__check = { done: false, results: {}, out });
  for (const [k, c] of CHECKS.entries()) {
    let state = 'ok', text;
    try { text = await c.run(); if (text.meh) { state = 'meh'; text = text.meh; } } catch (e) { state = 'bad'; text = e.message || String(e); }
    rows[k].className = state; rows[k].querySelector('i').textContent = { ok: '✅', meh: '⚠️', bad: '❌' }[state]; rows[k].querySelector('span').textContent = text; res.results[c.id] = { state, text };
  }
  for (const p of peers.splice(0)) p.destroy();
  const all = Object.values(res.results).map((r) => r.state), worst = all.includes('bad') ? 'bad' : all.includes('meh') ? 'meh' : 'ok';
  v.className = worst; v.textContent = { ok: 'All good. This phone is ready for battle!', meh: 'This phone can play. Read the yellow note below.', bad: 'Something is wrong. Read the red note below.' }[worst];
  if (location.hostname === 'localhost') fetch('/report?' + encodeURIComponent(JSON.stringify(res.results))).catch(() => {}); // for tests in a browser nobody can look into
  res.done = true; $('again').disabled = false;
}
$('again').onclick = check;
$('sound').onclick = () => { sound.on = true; unlock(); setTimeout(() => { sfx.tada(); $('sound').textContent = 'Heard it? If not, turn up the volume and check the silent switch'; }, 150); };
check();
