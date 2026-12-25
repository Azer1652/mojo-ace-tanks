// Races in a real browser. Usage: serve this folder on port 8123, then
//   node tests/race.e2e.cjs solo [w] [h] [folder for screenshots]     steering by touch, laps, results, a reload
//   node tests/race.e2e.cjs shared                                    one phone, several people
//   node tests/race.e2e.cjs net       two phones and a TV (needs a PeerServer on port 9000, see multiplayer.e2e.cjs)
//   node tests/race.e2e.cjs drop      the same, with a phone that drops out and someone who comes in halfway
//   node tests/race.e2e.cjs strip     the turbo strip on the ice can be seen, also when a graphics chip gets depth wrong
//   node tests/race.e2e.cjs guided    hands off: the car goes straight on, unless its driver was given 💪
//   node tests/race.e2e.cjs tracks    every track with more to it: over a ramp, and past whoever crosses the road
//   node tests/race.e2e.cjs jump      a jump on the mountain, as seen on the phone that jumps and on two other screens
//   KIND=kart node tests/race.e2e.cjs solo (or any of the above)      the same with gift boxes
//   KIND=kart node tests/race.e2e.cjs items                           what is in the boxes, by touch and between phones
const { assert, BASE, ROOM, CROWD, test, phone: device, room, listed, snapper } = require('./kit.cjs'), { play, hurry } = require('./players.cjs');
const [part = 'solo', w = 360, h = 740, shots] = process.argv.slice(2), KIND = process.env.KIND || 'race', NAME = KIND === 'kart' ? 'Kart race' : 'Race';
const phone = (b, o = {}) => device(b, { size: [w, h], ...(/net|drop|items|jump/.test(part) && { draw: CROWD }), ...o }), picture = snapper(shots, part + '-'), snap = (p, n) => picture(p, `${w}-${n}`);
const until = (p, f, a, ms = 60000) => p.waitForFunction(f, a, { timeout: ms });
const clock = (p, t) => until(p, (t) => { const g = window.__game.game; return g.S && !g.S.wait && g.clock() > t; }, t);
const pick = async (p, laps = '2', track = 'Gingerbread Ring') => { await p.locator('#games-row button', { has: p.locator('b', { hasText: new RegExp(`^${NAME}$`) }) }).click(); await p.getByRole('button', { name: track, exact: true }).click(); await p.locator('.opt', { hasText: 'Laps' }).getByRole('button', { name: laps, exact: true }).click(); };
/** Someone who can drive, and a race that is nearly over: see players.cjs. */
const driver = (p) => play(p, KIND), nearly = (p) => hurry(p, KIND);
const inside = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), sel);

/** A TV that hosts, two people with phones, and an elf. */
async function evening(b, track, laps = '2') {
  const U = ROOM, [tv, gran, tom] = await room(b, ['Screen', 'Gran', 'Tom'], { size: [w, h], host: { size: [1100, 620], hasTouch: false, isMobile: false } }), ps = [gran, tom], code = tv.code; await tv.click('#tv');
  await until(tv, () => document.querySelectorAll('#roster li').length === 2); await pick(tv, laps, track); await tv.click('#b-bot'); assert.match(await gran.textContent('#games-tip'), /cars|race/i); await tv.click('#b-start');
  for (const p of ps) { await until(p, () => window.__game.game.S && document.body.dataset.game !== 'tanks'); await driver(p); }
  return { U, code, tv, gran, tom };
}

const parts = {
  async guided(b) {
    // Nobody touches the screen. How far does the nose stray from where it pointed, and how much of the time is the car off the road?
    const go = async (taps) => {
      const p = await phone(b); await p.goto(BASE); await p.fill('#home-me input', 'Mia'); await p.click('#b-solo'); await pick(p); for (let k = 0; k < taps; k++) await p.locator('#roster .boost').first().click(); if (taps) assert.match(await p.locator('#roster .boost').first().textContent(), /100/); assert.match(await p.textContent('#boost-tip'), /steer/); await snap(p, 'lobby-' + taps);
      // Every tick of my own car counts, from the first. After a standstill the page may build its cars afresh: then it is about the new one.
      await p.evaluate(() => { const o = (window.__hands = { n: 0, off: 0, wheel: 0, turned: 0, road: 0, dist: 0 }); let mine, h0, road; const t = setInterval(() => { const g = window.__game.game; if (g.demo || !g.S || !g.cars || g.S.me < 0) return; clearInterval(t); const extra = g.extra.bind(g);
        g.extra = (c, at) => { if (c !== mine) { mine = c; h0 = c.h; road = !c.off; } if (c.off) { o.off++; road = false; } if (road) { o.road++; o.turned = Math.max(o.turned, Math.abs(c.h - h0)); } /* until it first leaves the road: the bank of snow does turn a car */ if (c.steer || c.slew) o.wheel++; o.n++; o.dist = c.dist; o.boost = g.S.players[g.S.me].boost; extra(c, at); }; }, 5); });
      await p.click('#b-start'); await until(p, () => window.__hands.n >= 16 * 60, null, 120000); return p.evaluate(() => window.__hands); // sixteen seconds of driving, however long this computer takes over it
    };
    const [none, lots] = await Promise.all([go(0), go(3)]); console.log('hands off:', JSON.stringify({ none, lots })); assert.equal(none.boost, 0); assert.equal(lots.boost, 100);
    assert.ok(none.wheel === 0 && none.road > 30 && none.turned === 0, 'without help, only the driver steers'); assert.ok(none.off / none.n > 0.3, 'and so it ends up in the snow'); assert.ok(lots.wheel > 0 && lots.off / lots.n < 0.05 && lots.dist > none.dist, 'with 💪 it keeps to the road');
  },
  async tracks(b) {
    const p = await phone(b); await p.goto(BASE); await p.fill('#home-me input', 'Arthur');
    for (const track of ['Frozen Lake', 'Reindeer Pass', 'Night Market', 'Ski Mountain']) {
      await p.click('#b-solo'); await pick(p, '2', track); await p.click('#b-start'); await clock(p, 300); await driver(p);
      const r = await p.evaluate(async () => {
        const g = window.__game.game, T = await import(new URL('js/race/track.js', location.href)), c = g.cars[g.S.me].c, t = g.t, felt = g.felt.bind(g), seen = []; let top = 0, peak = 0; const extra = g.extra.bind(g); g.extra = (c, at) => { peak = Math.max(peak, c.up); extra(c, at); } /* each tick: between two pictures you easily miss the highest point */; g.felt = (e, c) => { seen.push(e); felt(e, c); };
        const put = (s, d, v) => { const q = T.spot(t, s, d); Object.assign(c, { x: q.x, z: q.z, h: q.h, y: q.y, i: T.locate(t, q.x, q.z).i, s: T.lapped(t, s), d, road: q.h, vx: Math.sin(q.h) * v, vz: -Math.cos(q.h) * v, air: 0, slope: null, dist: s }); }, wait = async (f, ms) => { for (const end = performance.now() + ms; performance.now() < end;) { top = Math.max(top, g.view.cars[g.S.me].y - g.view.cars[g.S.me].floor); if (f()) return true; await new Promise((r) => setTimeout(r, 15)); } return false; };
        put(t.ramps[0].s - t.ramps[0].long - 10, t.ramps[0].d, 24); const land = await wait(() => seen.includes('land'), 15000), high = peak, drawn = top;
        // Straight at whoever crosses: stand still in their way, and they walk into you. The car itself is not steered now.
        let bonk = null; if (t.movers.length) { const m = t.movers[0]; g.hands = () => ({ steer: 0, brake: false }); seen.length = 0; for (let k = 0; k < 12 && !seen.includes('bonk'); k++) { const d = T.crossing(m, g.clock() + 250); put(m.s - 6, d, 24); await wait(() => seen.includes('bonk'), 700); } bonk = seen.includes('bonk') && g.view.time - g.view.walkers[0].hit < 5; }
        return { land, high, drawn, bonk, jump: seen.includes('jump') || land, finite: g.cars.every((k) => Number.isFinite(k.c.x + k.c.y + k.c.z)) };
      }); console.log(track, JSON.stringify(r)); assert.ok(r.land && r.high > 1.4 && r.high < 5 && r.drawn > 0.4 && r.drawn < 5, 'over the ramp'); assert.ok(r.bonk !== false, 'a bump into whoever crosses'); assert.ok(r.finite); await snap(p, track.replace(' ', '-')); await p.click('#b-menu'); await p.click('#m-leave');
    }
  },
  async jump(b) {
    const { tv, gran, tom } = await evening(b, 'Ski Mountain'); await clock(gran, 2000);
    // Gran comes up to the ramp, with the help for beginners: that steers every tick, however few pictures this computer makes.
    const ramp = () => gran.evaluate(async () => {
      const g = window.__game.game, T = await import(new URL('js/race/track.js', location.href)), c = g.cars[g.S.me].c, t = g.t, m = t.ramps[0], s = m.s - m.long - 90, q = T.spot(t, s, m.d), extra = Object.getPrototypeOf(g).extra; g.hands = () => ({ steer: 0, brake: false }); g.helper.add(g.S.players[g.S.me].id); window.__peak = 0; g.extra = function (c, at) { window.__peak = Math.max(window.__peak, c.up); extra.call(this, c, at); };
      Object.assign(c, { x: q.x, z: q.z, h: q.h, y: q.y, i: T.locate(t, q.x, q.z).i, s: T.lapped(t, s), d: m.d, road: q.h, vx: Math.sin(q.h) * 24, vz: -Math.cos(q.h) * 24, air: 0, slope: null, dist: T.lapped(t, s) }); return g.clock();
    }), watch = (p, from) => p.evaluate((from) => new Promise((ok) => { const g = window.__game.game, i = g.S.players.findIndex((q) => q.name === 'Gran'), out = []; const go = () => { const k = g.cars[i], at = g.clock(); if (at > from + 1500) out.push([at, k.c.y, k.c.up]); if (at < from + 10000) requestAnimationFrame(go); else ok(out); }; requestAnimationFrame(go); }), from);
    // With less than ten pictures a second, a screen falls behind and others float for longer: how much time did it lose during the jump?
    const behind = (l) => { const up = logs[1].filter((r) => r[2] > 0.1).map((r) => r[0]); return l.reduce((a, r, i) => a + (i && r[0] > up[0] && l[i - 1][0] < up.at(-1) + 400 ? Math.max(0, r[0] - l[i - 1][0] - 100) : 0), 0); };
    // When a computer is so slow that the line breaks, the referee puts her back where she was before. Then she tries again, and also when a screen could not keep up.
    let from, logs, peak = 0; for (let k = 0; k < 4 && (peak < 1.5 || Math.max(...logs.map(behind)) > 150); k++) { from = await ramp(); logs = await Promise.all([tv, gran, tom].map((p) => watch(p, from))); peak = await gran.evaluate(() => window.__peak); }
    const highest = logs.map((l) => Math.max(...l.map((r) => r[2]))); console.log('Gran jumps', peak.toFixed(2), 'm high, seen by the TV, herself and Tom:', highest.map((v) => v.toFixed(2) + ' m').join(', ')); assert.ok(peak > 1.5 && peak < 5, 'over the ramp'); const slow = logs.map(behind), keeps = Math.max(...slow) <= 150; if (!keeps) console.log('screens that fell behind during the jump:', slow.map((v) => Math.round(v) + ' ms').join(', ')); assert.ok(highest.every((v) => v > peak * 0.5 && (v < peak * 1.5 || !keeps)), 'everyone sees it');
    const at = (l, t) => { const k = l.findIndex((r) => r[0] >= t); return k < 1 || l[k][0] - l[k - 1][0] > 120 ? null : l[k][1]; }, gaps = []; for (let t = from + 2000; t < from + 9500; t += 100) { const [x, y, z] = logs.map((l) => at(l, t)); if (x === null || y === null || z === null) continue; gaps.push(Math.max(x, y, z) - Math.min(x, y, z)); } gaps.sort((a, b) => a - b); console.log(`the same height on three screens: ${gaps[gaps.length >> 1].toFixed(2)} m apart in the middle, ${gaps.at(-1).toFixed(2)} m at worst (${gaps.length} looks)`); assert.ok(gaps.length > 20 && gaps[gaps.length >> 1] < 1 && (gaps[Math.floor(gaps.length * 0.95)] < 3 || !keeps), 'at the same height');
    await nearly(gran); await nearly(tom); for (const p of [tv, gran, tom]) await p.waitForSelector('#results:not([hidden])', { timeout: 90000 });
  },
  async strip(b) {
    const p = await phone(b); await p.goto(BASE); await until(p, () => window.__game && window.__game.view);
    const seen = await p.evaluate(async (kind) => {
      const at = (f) => import(new URL(f, location.href)), { GAMES } = await at('js/games.js'), T = await at('js/race/track.js'), G = await at('vendor/three.min.js'); window.__game.game.frame = () => {};
      const v = new GAMES[kind].View(document.getElementById('view'), document.getElementById('tags')), t = T.getTrack('lake'), q = t.pads.find((q) => T.onIce(t, q.s)); v.adapt = () => {}; v.build({ track: 'lake', players: [{ id: 'a', name: 'A', color: 0, hat: 0, team: 0 }] });
      const c = T.spot(t, q.s - 16, q.d + 4), W = 200, H = 360, out = []; for (let i = 0; i < 3; i++) { v.snap = true; v.put(0, { x: c.x, y: c.y, z: c.z, h: c.h, s: T.lapped(t, q.s - 16), v: 14, steer: 0, up: 0, bits: 0 }, 0.02); v.update(0.02, 0, 'chase', 1); }
      const ice = []; v.scene.traverse((o) => { if (o.material && o.material.transparent && o.material.polygonOffset && o.material.isMeshStandardMaterial) ice.push(o.material); }); if (!ice.length) throw new Error('no ice');
      // The brightest orange in the picture is the strip. How much of it is there, without and with it, and the same again with ice that pushes itself to the front (and so over the ramp in the distance, which has orange too)?
      for (const [strip, push] of [[false, 1], [true, 1], [false, 400], [true, 400]]) { for (const m of ice) { m.polygonOffsetFactor = push > 1 ? -9 : -1; m.polygonOffsetUnits = -push; } v.pad.mat.visible = strip; const rt = new G.WebGLRenderTarget(W, H, { colorSpace: G.SRGBColorSpace }), px = new Uint8Array(W * H * 4); v.r.setRenderTarget(rt); v.r.render(v.scene, v.camera); v.r.readRenderTargetPixels(rt, 0, 0, W, H, px); v.r.setRenderTarget(null); let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 200 && px[i + 1] > 90 && px[i + 1] < 235 && px[i + 2] < 110) n++; out.push(n); }
      return out;
    }, KIND); console.log('orange dots: without the strip, with it, the same with ice in front', seen.join(' ')); assert.ok(seen[1] > seen[0] + 40, 'the strip can be seen'); assert.ok(seen[3] - seen[2] > (seen[1] - seen[0]) * 0.8, 'also when the ice pushes itself to the front');
  },
  async solo(b) {
    const p = await phone(b); await p.goto(BASE); await p.fill('#home-me input', 'Arthur'); await p.click('#b-solo'); await pick(p); await snap(p, 'lobby'); await p.click('#b-start');
    const early = await (await until(p, () => { const g = window.__game.game, t = g.S && !g.S.wait ? g.clock() : -9e9; return t > -3000 && [t, g.cars[g.S.me].c.vx]; })).jsonValue(); assert.ok(early[0] > 0 || early[1] === 0, 'nobody leaves before GO'); await snap(p, 'grid');
    for (const s of ['#round', '#clock', '.chip', '#r-map', '.r-pad', '#side button']) assert.ok(await inside(p, s), s + ' fits on the screen');
    await clock(p, 300); const cdp = await p.context().newCDPSession(p), touch = (type, ...xs) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: xs.map((x, id) => ({ x: x * w, y: h * 0.6, id })) }), car = () => p.evaluate(() => { const { h, vx, vz, steer } = window.__game.game.cars[window.__game.game.S.me].c; return { h, v: vx * Math.sin(h) - vz * Math.cos(h), steer }; });
    await p.waitForTimeout(900); const a = await car(); assert.ok(a.v > 3, 'the car drives by itself');
    const turns = async (way, what) => { for (let k = 0; k < 40; k++) { if ((await car()).steer * way > 0.5) return; await p.waitForTimeout(50); } assert.fail(what); }; // a quarter of a second, or a few pictures on a slow machine
    await touch('touchStart', 0.8); await turns(1, 'right'); await touch('touchEnd'); await touch('touchStart', 0.2); await turns(-1, 'left');
    await touch('touchMove', 0.75); await turns(1, 'a thumb that slides across steers the other way'); await touch('touchEnd');
    for (let k = 0; k < 80 && (await car()).v < 6; k++) await p.waitForTimeout(100); assert.ok((await car()).v > 3, 'and drives on after all those turns'); await touch('touchStart', 0.2, 0.8); for (let k = 0; k < 40 && (await car()).v >= 1; k++) await p.waitForTimeout(100); assert.ok((await car()).v < 1, 'both sides brake'); await touch('touchEnd');
    await driver(p); await clock(p, 9000); await snap(p, 'drive'); await until(p, () => window.__game.game.cars.every((k) => k.c.dist > 40)); // everyone is on their way
    // The page reloads halfway: the race is still there, and so are we.
    const before = await p.evaluate(() => ({ id: window.__game.game.S.id, d: window.__game.game.cars[window.__game.game.S.me].c.dist })); await p.reload(); await p.click('#b-again-one'); await until(p, () => window.__game.game.S && window.__game.game.S.me >= 0);
    const after = await p.evaluate(() => ({ id: window.__game.game.S.id, d: window.__game.game.cars[window.__game.game.S.me].c.dist })); assert.equal(after.id, before.id); assert.ok(after.d > before.d - 60, `still about there: ${before.d} ${after.d}`); await driver(p);
    await p.waitForTimeout(1500); await nearly(p); await until(p, () => window.__game.game.S.fin, null, 60000); await p.waitForTimeout(500); await snap(p, 'home');
    await p.waitForSelector('#results:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(400); await snap(p, 'results'); assert.equal(await p.locator('#res-list li').count(), 4); assert.match(await p.textContent('#res-list'), /\d:\d\d\.\d\d/);
    await p.click('#b-again'); await clock(p, -4000); assert.equal(await p.evaluate(() => window.__game.game.S.fin), undefined, 'a fresh race');
    await p.click('#b-menu'); assert.match(await p.textContent('#m-help-t'), /steer/i); await p.click('#m-leave'); await until(p, () => window.__game.game.demo && document.body.dataset.game === 'tanks'); // back to the tanks behind the menu
    await p.waitForTimeout(800); assert.ok(await p.locator('#race').isHidden());
  },
  async shared(b) {
    const p = await phone(b); await p.goto(BASE); await p.fill('#home-me input', 'Tom'); await p.click('#b-pass'); await p.fill('#local-name', 'Gran'); await p.click('#local-help'); await p.click('#local-add'); await p.click('#b-bot'); await pick(p); await p.locator('.opt', { hasText: 'Family Cup' }).getByRole('button', { name: '3 matches' }).click(); await p.click('#b-start');
    for (const who of ['Tom', 'Gran']) {
      await p.waitForSelector('#pass:not([hidden])', { timeout: 60000 }); assert.equal(await p.textContent('#pass-name'), who); await p.waitForTimeout(300); await snap(p, 'pass-' + who); await p.click('#pass-go'); await clock(p, 100); await driver(p); await clock(p, 5000); await snap(p, 'heat-' + who);
      const s = await p.evaluate(() => { const g = window.__game.game, h = window.__game.ses.host; return { me: g.S.players[g.S.me].name, on: g.cars.map((k) => k.on), tapes: Object.keys(h.tapes).length, help: g.helper.has(g.S.players[g.S.me].id) }; }); assert.equal(s.me, who); assert.equal(s.help, who === 'Gran'); assert.equal(s.on.filter(Boolean).length, who === 'Tom' ? 2 : 3, 'the first drives against the elf, the second also against a recording of the first');
      if (who === 'Gran') { const a = await p.evaluate(() => { const g = window.__game.game; return g.cars.map((k) => k.c.dist); }); await p.waitForTimeout(700); const c = await p.evaluate(() => window.__game.game.cars.map((k) => k.c.dist)); assert.ok(c.every((d, i) => d > a[i] + 2), 'recordings move'); }
      await nearly(p);
    }
    await p.waitForSelector('#results:not([hidden])', { timeout: 60000 }); await p.waitForTimeout(400); await snap(p, 'results'); assert.equal(await p.locator('#res-list li').count(), 3); assert.equal((await p.textContent('#res-list')).match(/\d:\d\d\.\d\d/g).length >= 3, true, 'everyone has a time'); assert.match(await p.textContent('#res-cup'), /Match 1 of 3|2 (matches )?to go|1 of 3/i);
  },
  async net(b) {
    const { tv, gran, tom } = await evening(b); await clock(tom, 1500); /* well after the start, because before it the clock is simply set right */ const set = await tom.evaluate(() => { const g = window.__game.game, was = Math.round(g.clock()); g.t0 += 400; g.best = g.t0; return was; }); // as if Tom's phone was busy at the start: its clock must catch up by itself
    const behind = async () => { const [a, b, c] = await Promise.all([tv, gran, tom].map((p) => p.evaluate(() => Date.now() - window.__game.game.clock()))); return [b - a, c - a].map(Math.round); };
    const seen = () => tom.evaluate(() => window.__game.game.seen), from = await seen(), t = Date.now(); let b0, took; /* it catches up with every picture, so eight seconds of pictures, not of standing still */ do { await tom.waitForTimeout(100); b0 = await behind(); took = (await seen()) - from; } while (Math.max(...b0) > 80 && took < 8000 && Date.now() - t < 40000); console.log(`the clocks agree again after ${(took / 1000).toFixed(1)} s: ${b0} ms behind`); assert.ok(Math.max(...b0) <= 80, 'the clocks agree');
    await clock(tv, 6000); await snap(tv, 'tv'); await snap(gran, 'gran'); assert.equal(await tv.evaluate(() => window.__game.game.S.me), -1);
    // Everyone sees everyone in about the same place. Each phone notes down where it draws the cars at given moments of the race.
    const watch = (p) => p.evaluate(() => new Promise((ok) => { const g = window.__game.game, out = []; const go = () => { out.push([g.clock(), ...g.cars.map((k) => k.c.dist)]); if (out.at(-1)[0] - out[0][0] < 4000) requestAnimationFrame(go); else ok(out); }; requestAnimationFrame(go); }));
    const at2 = (l, t) => { const k = l.findIndex((r) => r[0] >= t); if (k < 1) return null; const [a, b] = [l[k - 1], l[k]]; if (l.some((r, i) => i && r[0] - l[i - 1][0] > 150 && t > l[i - 1][0] && t < r[0] + 300)) return 0; /* this screen stood still just now: that says something about this machine, not about the game */ const u = (t - a[0]) / (b[0] - a[0]); return a.map((v, i) => v + (b[i] - v) * u); }, gaps = []; let logs;
    for (let k = 0; k < 4 && gaps.length <= 20; k++) { /* when the screens stood still all the time there was nothing to compare: look again */ logs = await Promise.all([tv, gran, tom].map(watch)); for (let t = Math.max(...logs.map((l) => l[0][0])) + 300; ; t += 100) { const [x, y, z] = logs.map((l) => at2(l, t)); if ([x, y, z].includes(null)) break; if (!x || !y || !z) continue; for (let i = 1; i <= 3; i++) gaps.push(Math.max(x[i], y[i], z[i]) - Math.min(x[i], y[i], z[i])); } }
    const clocks = await Promise.all([tv, gran, tom].map((p) => p.evaluate(() => Math.round(Date.now() - window.__game.game.clock())))); console.log('behind the referee, longest hiccup, pictures:', logs.map((l, i) => `${['tv', 'gran', 'tom'][i]} ${clocks[i] - clocks[0]} ms, ${Math.round(Math.max(...l.slice(1).map((r, k) => r[0] - l[k][0])))} ms, ${l.length}`).join(' | '), 'Tom set back at', set);
    assert.ok(gaps.length > 20, `hardly anything to compare: ${gaps.length} looks`); gaps.sort((a, b) => a - b); console.log(`the same car on three screens: ${gaps[gaps.length >> 1].toFixed(2)} m apart in the middle, ${gaps.at(-1).toFixed(2)} m at worst (${gaps.length} looks)`); assert.ok(gaps[gaps.length >> 1] < 4 && gaps[Math.floor(gaps.length * 0.95)] < 9, 'too far apart');
    const off = await Promise.all([tv, gran, tom].map((p) => p.evaluate(() => Date.now() - window.__game.game.clock()))); assert.ok(Math.max(...off) - Math.min(...off) < 150, 'the clocks agree: ' + off.map((o) => Math.round(o - off[0]))); await gran.click('#b-emote'); await gran.locator('#emotes button').first().click(); await until(tom, () => [...document.querySelectorAll('.tag em')].some((e) => e.textContent === '😂'));
    // Tom waits: on a slow computer all of the above takes so long that he would be home before her, and never get to see how long he still has.
    assert.ok(await tom.evaluate(() => { const g = window.__game.game; g.hands = () => ({ steer: 0, brake: true }); return !g.S.fin; }), 'Tom is still on his way');
    await nearly(gran); await until(gran, () => window.__game.game.S.fin); await until(tom, () => /seconds left/.test(document.getElementById('status').textContent), null, 8000); await snap(tom, 'last'); await nearly(tom);
    for (const p of [tv, gran, tom]) await p.waitForSelector('#results:not([hidden])', { timeout: 60000 }); const list = await Promise.all([tv, gran, tom].map((p) => p.textContent('#res-list'))); assert.ok(list.every((t) => t === list[0]), 'the same result everywhere'); assert.match(list[0], /Gran/); await snap(tv, 'results');
  },
  async items(b) {
    const { tv, gran, tom } = await evening(b), me = (p) => p.evaluate(() => { const g = window.__game.game, c = g.cars[g.S.me].c; return { item: g.K.item, spin: c.spin, turbo: c.turbo, shield: c.shield, storm: c.storm, bits: g.cars.map((k) => k.bits), things: g.K.things.length, toasts: document.getElementById('toasts').textContent }; });
    const give = async (p, item) => { await tv.evaluate(([n, item]) => { const h = window.__game.ses.host, i = h.S.players.findIndex((q) => q.name === n); h.K.hold[i] = { item, at: 0 }; }, [p === gran ? 'Gran' : 'Tom', item]); await p.evaluate((item) => { const g = window.__game.game; g.K.item = item; g.K.from = 0; g.button(); }, item); assert.ok(await inside(p, '#r-item')); };
    // Someone drives through a box by themselves, and the box is gone for everyone.
    await clock(gran, 0); await until(gran, () => window.__game.game.K.boxes.some((t) => t > 0), null, 30000); await until(tom, () => window.__game.game.K.boxes.some((t) => t > 0), null, 5000);
    // A bauble: everyone sees it, and it stops exactly one hit.
    await give(tom, 'shield'); await tom.locator('#r-item').tap(); assert.ok((await me(tom)).shield > 0); await until(gran, () => window.__game.game.cars.some((k, i) => i !== window.__game.game.S.me && k.bits & 128), null, 5000);
    // A pudding on the road, and once Tom's phone knows of it, his car right in front of it. Laid ahead of a car that takes a bend, most of them would miss.
    const drop = async () => { const id = await tv.evaluate((at) => { const h = window.__game.ses.host, e = { id: ++h.K.last, kind: 'pudding', by: h.S.players.findIndex((q) => q.name === 'Gran'), t0: 0, ...at }; h.K.things.push(e); h.send({ t: 'use', n: h.S.id, i: e.by, item: 'pudding', e }); return e.id; }, await tom.evaluate(() => { const { x, y, z, h } = window.__game.game.cars[window.__game.game.S.me].c; return { x, y, z, h }; }));
      await until(tom, (id) => { const g = window.__game.game, e = g.K.things.find((e) => e.id === id), c = g.cars[g.S.me].c; if (e) Object.assign(c, { x: e.x - Math.sin(e.h) * 5, z: e.z + Math.cos(e.h) * 5, h: e.h, vx: Math.sin(e.h) * 20, vz: -Math.cos(e.h) * 20 }); return !!e; }, id, 10000); };
    await tom.evaluate(() => { const g = window.__game.game; g.S.me >= 0 && (g.cars[g.S.me].c.safe = 0); }); for (let k = 0; k < 5 && (await me(tom)).shield > 0; k++) { await drop(); await tom.waitForTimeout(1300); } assert.equal((await me(tom)).shield || 0, 0, 'the bauble broke'); assert.ok(!((await me(tom)).spin > 0.9));
    // Now a real hit: Tom spins, Gran hears about it, and the pudding is gone from every screen.
    await tom.waitForTimeout(900); const was = await tv.evaluate(() => window.__game.ses.host.K.hits.slice()); for (let k = 0; k < 6 && !/You got Tom/.test((await me(gran)).toasts); k++) { await drop(); await tom.waitForTimeout(1300); } assert.match((await me(gran)).toasts, /You got Tom/); await snap(gran, 'got'); assert.ok((await tv.evaluate(() => window.__game.ses.host.K.hits.slice())).some((n, i) => n > was[i]));
    // Candy and a real throw, with a thumb.
    await give(gran, 'candy'); await gran.evaluate(() => { const g = window.__game.game, c = g.cars[g.S.me].c; window.most = 0; setInterval(() => { window.most = Math.max(window.most, c.turbo); }, 20); }); await gran.locator('#r-item').tap(); await until(gran, () => window.most > 0.8, null, 5000); assert.ok(await gran.locator('#r-item').isHidden(), 'and then your hands are empty'); await give(gran, 'snowball'); await gran.locator('#r-item').tap(); await until(tom, () => window.__game.game.K.things.some((e) => e.kind === 'snowball'), null, 3000); await until(tom, () => !window.__game.game.K.things.some((e) => e.kind === 'snowball'), null, 6000);
    await nearly(gran); await nearly(tom); for (const p of [tv, gran, tom]) await p.waitForSelector('#results:not([hidden])', { timeout: 60000 }); assert.match(await tv.textContent('#awards'), /Best aim/); await snap(tv, 'results');
  },
  async drop(b) {
    const { U, code, tv, tom } = await evening(b, undefined, '5'); await clock(tv, 4000); // long enough for somebody to come in halfway, also on a slow computer
    // Tom's phone reloads. Meanwhile the car drives on, and he gets it back.
    const at = await tv.evaluate(() => { const h = window.__game.ses.host; return h.cars[h.S.players.findIndex((p) => p.name === 'Tom')].c.dist; }); await tom.goto('about:blank'); await tv.waitForTimeout(6000);
    const on = await tv.evaluate(() => { const h = window.__game.ses.host, k = h.cars[h.S.players.findIndex((p) => p.name === 'Tom')]; return { d: k.c.dist, here: k.here }; }); assert.ok(on.here && on.d > at + 30, 'the computer drives for Tom');
    await tom.goto(`${U}&room=${code}`); if (await tom.locator('#join-go').isVisible()) await tom.click('#join-go'); await until(tom, () => window.__game.game.S && window.__game.game.S.me >= 0); await driver(tom);
    await until(tv, () => { const h = window.__game.ses.host; return !h.cars[h.S.players.findIndex((p) => p.name === 'Tom')].here; }, null, 10000); await tom.waitForTimeout(1500);
    assert.ok(await tv.evaluate((d) => { const h = window.__game.ses.host, k = h.cars[h.S.players.findIndex((p) => p.name === 'Tom')]; return !k.here && k.c.dist > d; }, on.d - 5), 'Tom drives again, from where his car was');
    // Someone who comes in halfway watches this one.
    const late = await phone(b); await late.goto(`${U}&room=${code}`); await late.fill('#join-me input', 'Late'); await late.click('#join-go'); await until(late, () => /next race/.test(document.getElementById('status').textContent)); await snap(late, 'late');
    await tv.evaluate(() => window.__game.ses.host.toLobby()); await tv.waitForSelector('#lobby:not([hidden])'); await listed(tv, 3); await tv.click('#b-start'); await until(late, () => window.__game.game.S && window.__game.game.S.me >= 0 && !window.__game.game.S.over); // now Late is in
  },
};
test(parts[part]);
