// Gran's phone finds the host but never gets a line, as happened to a family with two phones on Wi-Fi and one on 4G. She has to come in by way of
// Ann, play along like everybody else, and find her way back when Ann's page goes. Needs the static server on 8123 and a PeerServer on 9000.
const { assert, room, join, phone, ROOM, CROWD, until, test } = require('./kit.cjs'), { choose, inside, play, going, results, hurry } = require('./players.cjs');
/** Every line to the host's phone gets lost, just after they have found each other. Lines to others are fine. */
const LOST = () => { let P; Object.defineProperty(window, 'Peer', { get: () => P, set: (O) => { P = class extends O { connect(id, o) { const c = super.connect(id, o); if (String(id).startsWith('mojo-ace-tanks-') && c && c.peerConnection) { c.peerConnection.onicecandidate = null; c.peerConnection.addIceCandidate = async () => {}; } return c; } }; } }); };
const line = (p) => p.evaluate(() => { const n = window.__game.ses.net; return { far: n.far, ways: n.ways && n.ways.size, up: !!(n.link && !n.link.dead) }; });
test(async (b) => {
  const [host, ann] = await room(b, ['Host', 'Ann'], { size: [320, 568] }), gran = await phone(b, { name: 'Gran', size: [320, 568], draw: CROWD }); await gran.addInitScript(LOST);
  await gran.goto(`${ROOM}&room=${host.code}`); await gran.fill('.screen:not([hidden]) .profile input', 'Gran'); const t = Date.now(); await gran.click('#join-go'); await gran.waitForSelector('#lobby:not([hidden])', { timeout: 60000 });
  assert.ok((await line(gran)).far, 'by way of somebody else'); assert.equal((await line(ann)).ways, 1); console.log('ok Gran is in after', ((Date.now() - t) / 1000).toFixed(1), 's'); await until('three in the room', () => host.evaluate(() => document.querySelectorAll('#roster li').length === 3));
  // A race: positions go over the quick lane, and Gran's car has to move on the others' screens too.
  const all = [host, ann, gran]; await choose(host, 'race', until); await host.click('#b-start'); await Promise.all(all.map((p) => until(p.nick + ' is in the race', () => inside(p, 'race'), 60000))); await Promise.all(all.map((p) => play(p, 'race')));
  const spot = () => ann.evaluate(() => { const g = window.__game.game, i = g.S.players.findIndex((q) => q.name === 'Gran'), k = [...g.view.cars.values()][i]; return k && [k.x, k.z]; }), from = await until("Gran's car is there", spot); await until("Ann sees Gran's car drive", async () => { const to = await spot(); return Math.hypot(to[0] - from[0], to[1] - from[1]) > 15; }, 90000); console.log('ok Gran drives');
  // Ann's page reloads in the middle of it. Gran comes back, by way of Ann again or of nobody.
  await ann.reload(); await until('Gran notices', async () => !(await line(gran)).up, 30000); await until('Ann is back', () => inside(ann, 'race'), 60000); await until('Gran is back', async () => { const l = await line(gran); return l.up && l.far && (await host.evaluate(() => window.__game.ses.host.roster.every((r) => r.on))); }, 90000); console.log('ok Gran is back');
  await play(ann, 'race'); await until('the race gets on', () => going(gran, 'race'), 90000); await until('Gran sees the results', async () => { await hurry(host, 'race'); return results(gran); }, 120000);
});
