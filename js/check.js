// Tries everything the game needs on this very phone, over its own connection.
import { peerOptions, ICE_SERVERS, RELAYS } from './config.js';
import { trial } from './trial.js';
import { unlock, sfx, sound } from './audio.js';

const $ = (id) => document.getElementById(id), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Waits for p, but no longer than this. Seconds in which this phone itself stood still do not count: nobody could have answered then. */
const within = (p, ms, why) => { let left = ms, was = performance.now(), eye; return Promise.race([p, new Promise((_, no) => { eye = setInterval(() => { const t = performance.now(); left -= Math.min(500, t - was); was = t; if (left <= 0) no(new Error(why)); }, 200); })]).finally(() => clearInterval(eye)); };
/** For work that may take as long as it likes, as long as it gets on: run(tick) calls tick() with every step. Only a single step that takes too long is a problem. */
const moving = (run, ms, why) => { let last = performance.now(), eye; const late = () => { if (performance.now() - last > ms) throw new Error(why); }; return Promise.race([run(() => { late(); last = performance.now(); }), new Promise((_, no) => { eye = setInterval(() => { try { late(); } catch (e) { no(e); } }, 500); })]).finally(() => clearInterval(eye)); };
/** What matches 1 to 12 must come to on every phone. tests/sim.test.mjs keeps this up to date. */
export const FINGERPRINT = 1601478200;
const out = { log: [] }, peers = [];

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
    for (const e of w.document.querySelectorAll('.screen')) e.style.display = 'none'; // no menu in front of the picture
    await sleep(1500);
    const n = await new Promise((done) => { let k = 0; const t = performance.now(), go = () => { k++; if (performance.now() - t > 4000) done((k * 1000) / (performance.now() - t)); else w.requestAnimationFrame(go); }; w.requestAnimationFrame(go); setTimeout(() => done((k * 1000) / 6000), 6000); });
    out.fps = n;
    if (n < 12) return { meh: `Only ${n.toFixed(0)} pictures a second. It works, but it will not be smooth. Do not let this phone host.` };
    return `${n.toFixed(0)} pictures a second.`;
  } },
  { id: 'games', name: 'Every game, every track', run: async (say) => {
    const f = $('stage3d'), w = f.contentWindow; if (!w || !w.__game) throw new Error('The game does not start in this browser.');
    try {
      const s = w.document.createElement('script'); s.type = 'module'; s.src = 'js/tour.js'; w.document.head.append(s); const t = performance.now();
      await within((async () => { while (!w.__tour) await sleep(50); })(), 20000, 'Part of the game did not arrive. Check the internet connection and try again.');
      const n = await moving((tick) => w.__tour((k, of) => { tick(); say(`Building ${k} of ${of}`); }), 45000, 'Building the games takes this phone too long.'); // every new game makes this list longer, so no limit for all of it together
      return `Built all ${n} in ${((performance.now() - t) / 1000).toFixed(0)} s.`;
    } finally { f.hidden = true; f.src = 'about:blank'; }
  } },
  { id: 'store', name: 'Remembers your place', run: async () => {
    try { localStorage.setItem('mat-check', 'x'.repeat(200000)); localStorage.removeItem('mat-check'); } catch { return { meh: 'This looks like a private window. You can play, but after a reload the game will not know you. Use a normal window, above all to host.' }; }
    return 'After a reload you can carry on.';
  } },
  { id: 'server', name: 'Introductions server', run: async () => { const t = performance.now(); for (let k = 0; !out.a; k++) try { out.a = await within(open(), 12000, NO_SERVER); } catch (e) { out.log.push(`${e.message.slice(0, 20)} after ${((performance.now() - t) / 1000).toFixed(1)} s`); if (k || e.message !== NO_SERVER) throw e; await sleep(1000); /* one hiccup is no reason to send everybody home */ } return `Answered in ${((performance.now() - t) / 1000).toFixed(1)} s.`; } },
  { id: 'link', name: 'Phone-to-phone connection', run: async () => { const t = performance.now(); await talk(false); return `Sent a whole match across in ${((performance.now() - t) / 1000).toFixed(1)} s.`; } },
  { id: 'far', name: 'Playing from another network', run: async () => {
    const seen = await gather(), types = new Set(seen.map((c) => c.type)); out.kinds = [...types];
    if (RELAYS.length) try { await talk(true); out.relay = true; return 'The relay works, so this phone can join from any network.'; } catch { out.relay = false; }
    if (!types.has('srflx')) return { meh: 'This network hides the phone. Join the same Wi-Fi as the host.' };
    // The same phone showing a different door to every server: nobody can knock on that.
    const doors = {}; for (const c of seen) if (c.type === 'srflx' && !c.host.includes(':')) (doors[c.host] = doors[c.host] || new Set()).add(c.port);
    out.hard = Object.values(doors).some((d) => d.size > 1);
    if (out.hard) return { meh: 'This is a difficult network, as mobile data often is. If joining fails, use the same Wi-Fi as the host.' };
    return 'This network lets other phones in.' + (out.relay === false ? ' The relay does not answer, but this phone does not need it.' : '');
  } },
];
const NO_SERVER = 'No answer. Check the internet connection. If other phones have the same problem, the server is down: play on one phone, or try again later.';

function open(relay) {
  return new Promise((ok, no) => {
    const o = peerOptions(); if (relay) o.config = { iceServers: ICE_SERVERS, iceTransportPolicy: 'relay' };
    const p = new window.Peer(o); peers.push(p); p.on('open', () => ok(p)); p.on('error', (e) => { out.log.push(e.type + ': ' + e.message); no(new Error(e.type === 'browser-incompatible' ? 'This browser cannot connect to other phones.' : NO_SERVER)); });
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
/** The addresses at which this phone can be reached: its own, and those that servers outside see. */
async function gather() {
  const pc = new RTCPeerConnection({ iceServers: peerOptions().config.iceServers }), seen = [];
  const all = new Promise((ok) => { pc.onicecandidate = (e) => { if (!e.candidate) return ok(); const m = /^\S+ \d+ (\S+) \d+ (\S+) (\d+) typ (\w+)/.exec(e.candidate.candidate); if (m) seen.push({ proto: m[1], host: m[2], port: m[3], type: m[4] }); }; });
  pc.createDataChannel('x'); await pc.setLocalDescription(await pc.createOffer()); await Promise.race([all, sleep(8000)]); pc.close(); return seen;
}

async function check() {
  const v = $('verdict'); v.className = ''; v.textContent = 'Checking. This takes about half a minute.'; $('again').disabled = true;
  const rows = CHECKS.map((c) => { const li = document.createElement('li'); li.innerHTML = '<i>⏳</i><b></b><span></span>'; li.querySelector('b').textContent = c.name; return li; }); $('list').replaceChildren(...rows);
  const res = (window.__check = { done: false, results: {}, out });
  for (const [k, c] of CHECKS.entries()) {
    let state = 'ok', text;
    try { text = await c.run((t) => { rows[k].querySelector('span').textContent = t; }); if (text.meh) { state = 'meh'; text = text.meh; } } catch (e) { state = 'bad'; text = e.message || String(e); }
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
