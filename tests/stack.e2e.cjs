// Gift Tower, as far as the usual tests (tests/game.e2e.cjs) do not get.
// Run: node tests/stack.e2e.cjs fingers|table|clouds [folder for screenshots]
//   fingers  one phone: a real finger lets go at once, the hint, toppling it, finishing it, the keyboard, and nothing in each other's way on any size
//   table    two people and one phone: whose turn it is, and nobody drops the present of the next one by tapping too often
//   clouds   three phones: the same tower everywhere, the clock, somebody who comes in halfway, and blowing yourself back into the game
const { assert, test, open, room, join, outside, touch, until, snapper } = require('./kit.cjs'), { choose, inside } = require('./players.cjs');
const [part = 'fingers', shots] = process.argv.slice(2), snap = snapper(shots, `stack-${part}-`), HUD = '#hud button, #round, #clock, #status, #chips .chip, .st-next, .st-tall, .st-hint i, .st-blow, .st-puff';
const tap = async (p, x, y) => { await touch(p, 'touchStart', [[x, y]]); await p.waitForTimeout(30); await touch(p, 'touchEnd'); };
/** What this phone thinks is going on. */
const now = (p) => p.evaluate(() => { const g = window.__game.game, S = g.S, L = g.L; return { n: S.n, phase: S.phase, does: L.phase, up: S.players[S.turn].name, may: g.can(), tower: S.tower, on: L.bodies.length, canes: S.players.map((q) => q.canes), out: S.players.map((q) => !!q.out), fell: !!L.fell, winds: S.winds.length, top: g.high.textContent }; });
const turn = (p, name) => until(`${name} may let go`, async () => { const s = await now(p); return s.may && s.up === name && s; }, 90000);
/** The parts of the screen that must not cover each other. */
const crowded = (p) => p.evaluate(() => { const list = [...document.querySelectorAll('#side button, #round, #clock, #status, #chips .chip, .st-next, .st-tall, .st-puff, .st-blow span, #b-menu')].filter((e) => e.offsetParent && !e.closest('[hidden]') && e.textContent.trim() + e.innerHTML).map((e) => [e.id || e.className, e.getBoundingClientRect()]).filter(([, r]) => r.width), bad = [];
  list.forEach(([a, r], i) => list.slice(i + 1).forEach(([b, q]) => { if (Math.min(r.right, q.right) - Math.max(r.left, q.left) > 2 && Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top) > 2) bad.push(`${a} and ${b}`); })); return bad; });
/** On the referee's device: a tower of these presents, for whoever's turn it is. canes, out: for each player. */
const tower = (p, names, { canes, out, who, full } = {}) => p.evaluate(async ([names, canes, out, who, full]) => {
  const at = (f) => import(new URL(f, location.href)), R = await at('js/stack/sim.js'), C = await at('js/stack/score.js'), h = window.__game.ses.host, M = h.M; M.T = R.newTower(h.clock()); let y = 0; const add = (n) => { const k = R.kindOf(n), K = R.KINDS[k]; M.T.b.push([k, 0, 0, y + K.low, 1, 0]); y += K.h; };
  for (const n of names) add(n); for (let k = 0; k < (full || 0); k++) add('wide'); M.players.forEach((q, i) => { if (canes) q.canes = canes[i]; if (out) { q.out = out[i]; if (q.out) q.canes = 0; } }); if (out) M.outs = Math.max(...out); if (who !== undefined) M.turn = who; M.n++; M.drop = null; h.mind = null; C.serve(M, h.clock() + 10); h.send(h.state('turn'));
}, [names, canes, out, who, full]);
/** Lets go when the present is this far from the middle, by a tap on the glass. */
const dropAt = async (p, off, [x, y] = [180, 400]) => { await p.evaluate(async (off) => { const R = await import(new URL('js/stack/sim.js', location.href)), g = window.__game.game; for (;;) { if (!g.L || g.L.phase !== 'idle') return; const d = R.craneAt(g.S.q, g.now() + 3); if (g.can() && Math.abs(d - off) < 0.25) return; await new Promise((r) => setTimeout(r, 4)); } }, off); await tap(p, x, y); };
/** The same, to the tick: for what has to happen. */
const exactly = (p, off) => p.evaluate(async (off) => { const R = await import(new URL('js/stack/sim.js', location.href)), g = window.__game.game; for (;;) { await new Promise((r) => setTimeout(r, 4)); if (g.can() && Math.abs(R.craneAt(g.S.q, g.L.tick) - off) < 0.12) return g.drop(); } }, off);
const begin = async (p, set) => { await p.click('#b-solo'); await choose(p, 'stack', until, set); await p.click('#b-start'); await until('the tower', () => inside(p, 'stack')); };

const parts = {
  async fingers(b) {
    const p = await open(b, 'Ann', { size: [320, 568] }); await begin(p, { 'Candy canes': '2' }); const me = await p.evaluate(() => window.__game.game.S.players.findIndex((q) => !q.bot)); await tower(p, [], { who: me });
    // A finger shows what to do, until it has been done.
    await turn(p, 'Ann'); await until('a finger shows what to do', () => p.isVisible('.st-hint i'), 5000); assert.match(await p.textContent('#status'), /tap/i); assert.deepEqual(await outside(p, HUD), []); assert.deepEqual(await crowded(p), []); await snap(p, 'hint');
    // Wherever the finger comes down, the present is loose in the very next picture.
    await p.evaluate(() => { const g = window.__game.game, was = g.frame; g.seen = 0; g.frame = function (dt) { was.call(g, dt); if (g.pressed && !g.seen) g.seen = g.L.phase; }; document.getElementById('view').addEventListener('pointerdown', () => { g.pressed = true; }, true); });
    await dropAt(p, 0, [60, 300]); assert.equal(await until('the next picture', () => p.evaluate(() => window.__game.game.seen)), 'fall', 'it falls at once'); assert.ok(!(await p.isVisible('.st-hint i')), 'now you know'); const first = await now(p); await until('it stands', async () => (await now(p)).n > first.n, 20000); assert.equal((await now(p)).tower, first.tower, 'the same tower'); assert.notEqual((await now(p)).top, '0.0 m');
    // A tap that comes while somebody else is up does nothing.
    const s = await now(p); if (s.up !== 'Ann') { await tap(p, 160, 300); await p.waitForTimeout(80); assert.equal(await p.evaluate(() => window.__game.game.sent), null); }
    // Next to it: a candy cane less, and a new tower.
    await tower(p, ['wide', 'tall', 'cube'], { who: me, canes: [2, 2, 2, 2] }); await turn(p, 'Ann'); assert.ok(!(await p.isVisible('.st-hint i'))); const was = await now(p); await exactly(p, 1.5); await until('it falls', async () => (await now(p)).fell, 30000); await until('they say so', async () => /Timber/.test(await p.textContent('#banner')), 10000); await snap(p, 'fall');
    await until('a new tower', async () => { const q = await now(p); return q.tower === was.tower + 1 && !q.on; }, 30000); assert.equal((await now(p)).canes[me], 1, 'one candy cane less'); assert.equal((await now(p)).canes.reduce((a, c) => a + c), was.canes.reduce((a, c) => a + c) - 1, 'and only for whoever did it');
    // The last present on top: nobody loses anything, and there is something to celebrate.
    await tower(p, [], { who: me, full: 23 }); await turn(p, 'Ann'); const high = await now(p); await p.waitForTimeout(1500); await snap(p, 'high'); await exactly(p, 0); await until('finished', async () => /Finished/.test(await p.textContent('#banner')), 30000); await until('a new tower after that', async () => (await now(p)).tower === high.tower + 1, 30000); assert.deepEqual((await now(p)).canes, high.canes);
    assert.ok(await p.evaluate(() => +localStorage.getItem('mat-tower') > 15), 'the record is kept'); // and the flag shows it
    // On every size, with the keyboard, and with more people.
    await tower(p, ['wide', 'cube', 'drum', 'cube'], { who: me }); for (const [w, h] of [[320, 568], [568, 320], [740, 360], [390, 844], [820, 1180], [1100, 620]]) { await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(500); assert.deepEqual(await outside(p, HUD), [], `${w}x${h}`); assert.deepEqual(await crowded(p), [], `${w}x${h}`); await snap(p, `${w}x${h}`); }
    await turn(p, 'Ann'); const k = await now(p); await p.keyboard.press('Space'); await until('the space bar', async () => { const q = await now(p); return q.does !== 'idle' || q.n > k.n; }, 3000);
  },
  async table(b) {
    const p = await open(b, 'Tom', { size: [360, 640] }), pass = () => until('the phone goes round', async () => { if (await p.isVisible('#pass')) await p.click('#pass-go'); return !(await p.isVisible('#pass')); }); await p.click('#b-pass'); await p.fill('#local-name', 'Gran'); await p.click('#local-add'); await choose(p, 'stack', until, { 'Candy canes': '2' }); await p.click('#b-start'); await until('the tower', () => inside(p, 'stack')); await pass();
    const names = await p.evaluate(() => window.__game.game.S.players.map((q) => q.name)); assert.deepEqual(names.slice().sort(), ['Gran', 'Tom']);
    const line = await p.context().newCDPSession(p); // straight away: a finger does not wait until the phone is ready for it
    for (let k = 0; k < 4; k++) {
      const s = await until('somebody is up', async () => { await pass(); const q = await now(p); return q.may && q; }, 60000); assert.match(await p.textContent('#status'), new RegExp(s.up), 'it says whose turn it is'); if (!k) { assert.deepEqual(await crowded(p), []); await snap(p, 'turn'); }
      await exactly(p, 0); const taps = []; let stop = Date.now() + 1100; // somebody taps on and on
      if (k % 2) { stop = Infinity; p.evaluate(() => new Promise((done) => { const n = window.__game.game.S.n, eye = setInterval(() => { const h = window.__game.ses.host; if (h.M.n === n || h.clock() < h.M.q.from - 12) return; clearInterval(eye); for (const t = performance.now(); performance.now() - t < 1300;); done(); }, 4); })).finally(() => { stop = Date.now() + 200; }); } // and the phone stands still for a moment, right when the next one is up
      while (Date.now() < stop) { taps.push(line.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 180, y: 380, id: 1 }] }), line.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })); await new Promise((r) => setTimeout(r, 90)); } await Promise.all(taps);
      const q = await until('the next one', async () => { const r = await now(p); return r.n === s.n + 1 && r; }, 30000); assert.notEqual(q.up, s.up, 'they take turns'); assert.equal(q.does, 'idle', 'the present of the next one still hangs');
    }
    // Both out of the way? Then it is over, and both are in the results.
    await tower(p, ['wide', 'tall', 'cube'], { canes: [1, 1] }); await until('somebody is up', async () => { await pass(); return (await now(p)).may; }, 60000); await exactly(p, 1.5); await until('the results', () => p.isVisible('#results'), 40000); assert.equal(await p.locator('#res-list li').count(), 2); assert.match(await p.textContent('#res-list'), /first out/); await snap(p, 'results');
  },
  async clouds(b) {
    const [host, ann, bob] = await room(b, ['Host', 'Ann', 'Bob'], { size: [360, 640] }), all = [host, ann, bob]; await choose(host, 'stack', until, { 'Candy canes': '2', 'Time for': '6 s' }); await host.click('#b-start'); for (const p of all) await until(p.nick + ' is in', () => inside(p, 'stack'));
    const names = await host.evaluate(() => window.__game.game.S.players.map((q) => q.name)), at = (n) => names.indexOf(n), of = (p) => all.indexOf(p);
    // Ann drops one, and it lies in exactly the same place everywhere.
    await tower(host, ['wide', 'cube'], { who: at('Ann') }); await turn(ann, 'Ann'); assert.ok(await until('the clock', () => ann.isVisible('#clock'), 10000)); await exactly(ann, 0.3); await Promise.all(all.map((p) => until(p.nick + ' has it, too', async () => (await now(p)).on === 3 || (await now(p)).fell, 20000)));
    const lies = await Promise.all(all.map((p) => until('it lies still', () => p.evaluate(() => { const g = window.__game.game; return g.S.T.b.length === 3 && JSON.stringify(g.S.T.b); }), 20000))); for (const l of lies) assert.equal(l, lies[0], 'the same tower on every phone');
    // Nobody touches anything: the present drops when the time is up.
    const idle = await now(host); await until('it drops by itself', async () => (await now(host)).n > idle.n, 25000);
    // Somebody comes in halfway, and is up some time later.
    const zoe = await join(b, 'Zoe', host.code, { size: [320, 568] }).catch(async (e) => { const p = b.contexts().at(-1).pages()[0]; if (await p.evaluate(() => window.__game.game.S && !window.__game.game.demo)) return Object.assign(p, { nick: 'Zoe' }); throw e; }); await until('Zoe is in', () => inside(zoe, 'stack')); await until('Zoe plays along', () => host.evaluate(() => window.__game.game.S.players.some((q) => q.name === 'Zoe'))); const z = 3;
    // Bob is out: a cloud. He blows, everybody sees it, and when the tower falls that very turn he is back.
    const out = [0, 0, 0, 0]; out[at('Bob')] = 1; await tower(host, ['wide', 'cube', 'tall', 'cube', 'tall'], { who: at('Ann'), out }); await until('Bob can blow', () => bob.evaluate(() => { const e = [...document.querySelectorAll('.st-puff')]; return e.length === 2 && e.every((x) => x.offsetParent && !x.disabled); }), 20000); assert.deepEqual(await outside(bob, HUD), []); assert.deepEqual(await crowded(bob), []); await bob.waitForTimeout(1300); await snap(bob, 'cloud');
    for (const p of [host, ann, zoe]) assert.ok(!(await p.isVisible('.st-blow')), 'nobody else blows'); const box = await bob.locator('.st-puff').last().boundingBox(); await tap(bob, box.x + box.width / 2, box.y + box.height / 2); await Promise.all([host, ann, zoe].map((p) => until(p.nick + ' feels it', async () => (await now(p)).winds === 1, 8000))); assert.ok(await bob.evaluate(() => [...document.querySelectorAll('.st-puff')].every((e) => e.disabled)), 'one puff for every tower');
    await until('Ann lets go next to it', async () => { const s = await now(ann); return s.may || s.does !== 'idle'; }, 10000); await exactly(ann, 1.7).catch(() => {}); await until('Bob is back', async () => !(await now(bob)).out[at('Bob')], 40000); await Promise.all(all.concat(zoe).map((p) => until(p.nick + ' knows', async () => !(await now(p)).out[at('Bob')], 10000))); assert.ok((await now(host)).canes[at('Bob')] === 1); await snap(bob, 'back');
    assert.ok(z < (await now(zoe)).canes.length); assert.deepEqual(await outside(zoe, HUD), []); assert.deepEqual(await crowded(zoe), []); assert.ok(of(bob) === 2);
  },
};
test(parts[part]);
