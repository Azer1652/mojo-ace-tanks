// Somebody whose line to the host never comes about sees after half a minute what goes wrong, with what both phones know, and it goes away
// when they are in. Needs the static server on 8123 and a PeerServer on 9000.
//   node tests/why.e2e.cjs [folder for pictures]
const { assert, room, phone, ROOM, until, snapper, test, sleep } = require('./kit.cjs'), [folder] = process.argv.slice(2), snap = snapper(folder, 'why-');
/** Whatever the host's phone tells about where it can be reached gets lost, until the test says otherwise. */
const LOST = () => { let P; Object.defineProperty(window, 'Peer', { get: () => P, set: (O) => { P = class extends O { connect(id, o) { const c = super.connect(id, o), pc = c.peerConnection; if (!window.__found) { pc.onicecandidate = null; pc.addIceCandidate = async () => {}; } return c; } }; } }); };
test(async (b) => {
  const [host] = await room(b, ['Host', 'Ann'], { size: [360, 640] }), gran = await phone(b, { name: 'Gran', size: [320, 568] }); await gran.addInitScript(LOST);
  await gran.goto(`${ROOM}&room=${host.code}`); await gran.fill('.screen:not([hidden]) .profile input', 'Gran'); const t = Date.now(); await gran.click('#join-go'); await sleep(8000); assert.ok(await gran.isHidden('#why'), 'not at once');
  const text = await until('what goes wrong', async () => (await gran.isVisible('#why')) && /^Host: v/m.test(await gran.textContent('#why pre')) && gran.textContent('#why pre'), 90000); console.log(`after ${((Date.now() - t) / 1000).toFixed(0)} s\n${text}`); assert.ok(Date.now() - t > 25000);
  const steps = await gran.$$eval('#why li', (l) => l.map((e) => e.textContent)); assert.equal(steps.length, 3); assert.match(steps[0], /✅.*online/); assert.match(steps[1], /✅.*answers/); assert.match(steps[2], /❌.*cannot reach/);
  assert.match(text, /^This phone: v\d+/m); assert.match(text, /1 in already/); assert.ok((text.match(/addresses: own /g) || []).length === 2, 'both phones say where they are');
  for (const size of [[320, 568], [740, 360]]) { await gran.setViewportSize({ width: size[0], height: size[1] }); await sleep(300); assert.ok(await gran.evaluate(() => [...document.querySelectorAll('#why, #why pre, #why li')].every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth + 1; })), 'as wide as the screen; down you can scroll'); assert.ok(await gran.evaluate(() => { const e = document.querySelector('#busy [data-home]'); e.scrollIntoView(); const r = e.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === e; }), 'the way back can be tapped'); await snap(gran, size.join('x')); }
  await gran.evaluate(() => { window.__found = true; }); await gran.waitForSelector('#lobby:not([hidden])', { timeout: 60000 }); assert.ok(await gran.isHidden('#why')); console.log('ok and in after all');
});
