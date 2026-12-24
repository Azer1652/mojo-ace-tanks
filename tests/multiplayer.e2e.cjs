// Real browsers, real WebRTC, local PeerServer. Needs: a static server on 8123,
// a PeerServer on 9000, and Playwright. Run: node tests/multiplayer.e2e.cjs drop
// and the same with: reload, host, crash, ghost, cup, podium, lobby, shared  (independent, can run together)
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const URL_ = 'http://localhost:8123/?peer=localhost:9000';
const st = (p) => p.evaluate(() => { const { game, ses } = window.__game, S = game.S; return { phase: game.phase, stage: game.stage, demo: game.demo, n: S && S.n, players: S && S.players.map((q) => [q.id, q.hp, q.score, q.x, q.z, q.hand.length]), names: S && S.players.map((q) => q.name), roster: ses && ses.last && ses.last.roster.map((r) => [r.name, r.on]) }; });
const until = async (what, fn, ms = 45000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await new Promise((r) => setTimeout(r, 150)); } };
const part = process.argv[2] || 'drop';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const errs = [];
  // These machines have no graphics chip, and four phones share one. Draw one picture a second; everything else keeps its pace.
  const light = require('./light.cjs')(0.07, 1000);
  const open = async (name, url = URL_) => {
    const c = await b.newContext({ viewport: { width: 220, height: 400 }, hasTouch: true, isMobile: true });
    await c.addInitScript(light); const p = await c.newPage(); p.nick = name;
    p.on('pageerror', (e) => errs.push(name + ': ' + e.stack)); p.on('console', (m) => { if (/resync/.test(m.text()) || (m.type() === 'error' && /Error/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text()))) errs.push(name + ': ' + m.text()); });
    await p.goto(url); await p.fill('.screen:not([hidden]) .profile input', name); return p;
  };
  const aim = (p, n) => until(p.nick + ' can aim round ' + n, async () => { const s = await st(p); return s.phase === 'aim' && s.stage === 'aim' && s.n === n; });
  // Presses the big button once it is live.
  const press = (p) => until(p.nick + ' presses the button', () => p.evaluate(() => { const g = window.__game.game; if (performance.now() < g.readyAt) return false; g.fire(); return true; }));
  const fire = async (p) => { await p.evaluate(() => window.__game.game.aimBy(Math.random() * 20 - 10, 5, Math.random() * 20)); await press(p); };
  const park = (ps, n) => Promise.all(ps.map(async (p) => {
    await until(p.nick + ' can drive in round ' + n, async () => { const s = await st(p); return s.phase === 'aim' && s.stage === 'move' && s.n === n; });
    // Holds the stick until the tank has really moved, however slow this machine is. Something may be in the way, so not for ever.
    await p.evaluate(() => new Promise((done) => { const g = window.__game.game, c = g.cur, x = c.x, z = c.z, t = Date.now(); g.joy = [0.3, 1]; const look = setInterval(() => { if (g.cur !== c || Math.hypot(c.x - x, c.z - z) > 2 || Date.now() - t > 6000) { clearInterval(look); done(); } }, 50); })); await press(p);
  }));
  const same = async (ps, n) => { const all = await Promise.all(ps.map(async (p) => { await until(p.nick + ' at ' + n, async () => (await st(p)).n === n); return JSON.stringify((await st(p)).players); })); all.forEach((a, i) => assert.equal(a, all[0], ps[i].nick + ' disagrees with host at ' + n)); };

  const host = await open('Host'); await host.click('#b-host');
  await host.waitForSelector('#lobby:not([hidden])'); const code = await host.textContent('#code');
  const [ann, bob] = await Promise.all(['Ann', 'Bob'].map((n) => open(n, URL_ + '&room=' + code)));
  await Promise.all([ann, bob].map((p) => p.click('#join-go')));
  await until('three in lobby', async () => ((await st(host)).roster || []).length === 3);
  await until('Ann sees three', async () => ((await st(ann)).roster || []).length === 3);
  console.log('ok lobby', code);

  if (part === 'ghost') await host.locator('#settings button', { hasText: 'Last one standing' }).click();
  if (part === 'reload') await host.locator('#settings button', { hasText: 'Battle royale' }).click();
  if (part === 'cup' || part === 'podium') { await host.locator('#settings button', { hasText: '3 matches' }).click(); await until('Ann sees the setting', () => ann.locator('#settings button.on', { hasText: '3 matches' }).count()); }
  await host.click('#b-start');
  const all = [host, ann, bob];
  // The next cracker gives everyone a shield, to check that it stops a ghost's snowball.
  // A phone that has not heard of the start yet still shows the film behind the menu: changing that one would change nothing.
  if (part === 'ghost') { const seed = (p) => p.evaluate(() => { const S = window.__game.game.S; return S && S.cfg.seed; }), theirs = await host.evaluate(() => window.__game.ses.host.S.cfg.seed); for (const p of all) await until(p.nick + ' has the match', async () => (await seed(p)) === theirs); }
  if (part === 'ghost') for (const p of all) await p.evaluate(() => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host && ses.host.S]) if (S) S.pulled = ['moon', 'double', 'gale', 'icy', 'wide', 'overkill', 'gifts', 'parcel', 'cocoa']; });
  if (part === 'shared') {
  // A host whose browser closed, and who taps Practise first, can still go back to the people waiting.
  host.on('dialog', (d) => d.accept()); const code2 = await host.evaluate(() => window.__game.ses.host.room); await host.reload(); await host.click('#b-solo'); await host.click('#b-start'); await until('the host practises', async () => { const s = await st(host); return !s.demo && s.phase === 'aim'; });
  await host.reload(); await host.waitForSelector('#b-again-one:not([hidden])'); assert.match(await host.textContent('#b-resume'), new RegExp(code2)); await host.click('#b-resume'); await until('everyone is back', async () => (await host.evaluate(() => window.__game.ses.host.roster.filter((r) => r.on && !r.bot).length)) === all.length, 40000);
  console.log('ok practice does not hide the room that waits'); for (const p of all) await p.close();
  // Two people on one phone, back to the lobby and on.
  const one = await open('Gran'); await one.click('#b-pass'); await one.fill('#local-name', 'Tom'); await one.click('#local-add'); await one.click('#b-start'); await one.click('#pass-go'); await until('Gran drives', async () => (await st(one)).phase === 'aim');
  await one.evaluate(() => window.__game.ses.host.toLobby()); await one.waitForSelector('#lobby:not([hidden])'); await one.waitForTimeout(700); await one.click('#b-start'); await one.click('#pass-go', { timeout: 20000 }); await until('someone drives again', async () => (await st(one)).phase === 'aim');
  // And that phone's browser gets closed halfway: the match is still there.
  const was = await one.evaluate(() => { const S = window.__game.ses.host.S; return { seed: S.cfg.seed, n: S.n, who: S.players.map((p) => p.name).join() }; });
  await one.reload(); await one.waitForSelector('#b-again-one:not([hidden])'); assert.equal(await one.isVisible('#b-resume'), false); await one.click('#b-again-one'); await one.click('#pass-go', { timeout: 20000 });
  await until('someone drives after the reload', async () => (await st(one)).phase === 'aim'); assert.deepEqual(await one.evaluate(() => { const S = window.__game.ses.host.S; return { seed: S.cfg.seed, n: S.n, who: S.players.map((p) => p.name).join() }; }), was);
  console.log('ok a shared phone picks its match up again');
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK', part); return;
  }
  if (part === 'lobby') {
  // The host goes back to change something, one time after another. Everyone must be able to play each time.
  const can = (k) => Promise.all(all.map((p) => until(`${p.nick} has the controls in match ${k}`, async () => { const s = await st(p); return !s.demo && s.phase === 'aim' && s.stage === 'move' && s.n === 0; }, 20000)));
  await can(1); for (const p of all) await press(p); await Promise.all(all.map((p) => aim(p, 0)));
  for (let k = 2; k < 4; k++) { await host.evaluate(() => window.__game.ses.host.toLobby()); await Promise.all(all.map((p) => p.waitForSelector('#lobby:not([hidden])'))); await host.waitForTimeout(700); await host.locator('#settings button', { hasText: k === 2 ? 'Battle royale' : 'Take turns' }).click(); await host.click('#b-start'); if (k === 2) await can(k); else await until('the first player has the controls', async () => (await Promise.all(all.map(st))).some((s) => !s.demo && s.phase === 'aim' && s.n === 0), 20000); }
  console.log('ok back to the lobby and on');
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK', part); return;
  }
  if (part === 'cup' || part === 'podium') {
  // The last round of the last match: everyone sees the same shot, the same points and the same podium.
  await Promise.all(all.map((p) => until(p.nick + ' at the next drive', async () => { const s = await st(p); return s.n === 0 && s.stage === 'move' && s.phase === 'aim'; })));
  for (const p of all) await p.evaluate(() => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host && ses.host.S]) if (S) { S.round = S.cfg.rounds; S.crates = []; S.players.forEach((q, i) => { q.x = i * 6 - 6; q.z = 0; q.hand = ['coal']; q.score = 30 * i; }); } if (ses.host) ses.host.cup.played = 2; if (g.cur) { const q = g.S.players[g.cur.i]; g.cur.x = q.x; g.cur.z = q.z; } });
  await Promise.all(all.map(press)); await Promise.all(all.map((p) => aim(p, 0)));
  await Promise.all(all.map((p) => p.evaluate(() => { const g = window.__game.game, c = g.cur, q = g.S.players[(c.i + 1) % 3]; c.yaw = (Math.atan2(q.x - c.x, -(q.z - c.z)) * 180 / Math.PI + 360) % 360; c.pitch = 45; c.power = 26; c.w = 'coal'; }))); await Promise.all(all.map(press));
  const film = (p) => p.evaluate(() => { const g = window.__game.game; return g.film && g.shot && [g.shot.id, g.shot.w, g.shot.dmg, g.film.p.key, document.getElementById('f-title').textContent].join(); });
  const saw = await Promise.all(all.map((p) => until(p.nick + ' sees the replay', () => film(p)))); assert.equal(new Set(saw).size, 1, saw.join(' | ')); console.log('ok same shot of the match on three phones:', saw[0]);
  if (part === 'podium') { // the host's phone reloads right now: nobody may miss the podium
  host.on('dialog', (d) => d.accept()); await host.reload(); await host.click('#b-resume'); assert.equal(await until('the host sees the replay again', () => film(host)), saw[0]); await host.evaluate(() => document.getElementById('f-skip').click());
  await until('the host sees the podium again', () => host.evaluate(() => /the cup!/.test(document.getElementById('f-title').textContent))); await host.evaluate(() => document.getElementById('f-skip').click()); assert.match(await host.locator('#res-cup ol').textContent(), /\+2[0-9]/);
  await until('all back', async () => ((await st(host)).roster || []).filter(([, on]) => on).length === 3, 40000); console.log('ok the podium survives a reload');
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK', part); return; }
  await Promise.all(all.map((p) => until(p.nick + ' sees the winner', () => p.evaluate(() => window.__game.game.film && window.__game.game.film.won && document.getElementById('f-title').textContent)))); const crowned = await Promise.all(all.map((p) => p.textContent('#f-title'))); assert.equal(new Set(crowned).size, 1); assert.match(crowned[0], /the cup!/);
  await Promise.all(all.map((p) => p.evaluate(() => document.getElementById('f-skip').click()))); const tables = await Promise.all(all.map((p) => p.locator('#res-cup ol').textContent())); assert.equal(new Set(tables).size, 1); assert.match(tables[0], /\+2[0-9]/); console.log('ok same cup table:', crowned[0], tables[0]);
  // A phone that reloads now still gets the whole ceremony. The others follow the host into the next match.
  await bob.reload(); await until('Bob gets the replay too', () => film(bob)); await host.click('#b-again');
  await Promise.all(all.map((p) => until(p.nick + ' is in the next match', async () => { const s = await st(p); return s.n === 0 && s.stage === 'move' && s.phase === 'aim'; }))); for (const p of all) assert.deepEqual(await p.evaluate(() => [!!window.__game.game.film, window.__game.game.view.leaders.size, document.getElementById('results').hidden]), [false, 0, true], p.nick);
  console.log('ok late reload, then a new cup for all');
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK', part); return;
  }
  const start = (await st(host)).players;
  await park(all, 0); await Promise.all(all.map((p) => aim(p, 0))); await same(all, 0);
  const parked = (await st(host)).players;
  assert.ok(parked.some((q, i) => Math.hypot(q[3] - start[i][3], q[4] - start[i][4]) > 1), 'someone drove');
  // Aiming has begun: neither the stick nor a forged message may move a tank.
  await ann.evaluate(() => { const { game, ses } = window.__game, c = game.cur; game.joy = [0, 1]; for (const stage of ['move', 'aim']) for (const t of ['done', 'live']) ses.net.send({ t, n: game.S.n, stage, c: { x: c.x + 5, z: c.z }, a: { x: c.x + 5, z: c.z } }); });
  await ann.waitForTimeout(700);
  for (const p of all) assert.deepEqual((await st(p)).players, parked);
  const annId = await ann.evaluate(() => [...window.__game.game.seats][0]);
  for (const p of [host, bob]) assert.equal(await p.evaluate((id) => { const g = window.__game.game; return g.pose(g.S.players.find((q) => q.id === id)).x; }, annId), parked.find((q) => q[0] === annId)[3], 'Ann looks parked to ' + p.nick);
  console.log('ok driving ends before aiming starts');
  await Promise.all(all.map(fire)); await same(all, 1);
  if (part === 'reload') for (const p of all) assert.equal(await p.evaluate(() => window.__game.game.S.land), 41, p.nick + ' sees the smaller island');
  console.log('ok volley 1 identical on three phones');

  if (part === 'drop') {
  // Bob's connection dies mid-aim; a new player joins mid-match.
  await park(all, 1); await Promise.all(all.map((p) => aim(p, 1)));
  await bob.evaluate(() => window.__game.ses.net.peer.destroy());
  const cat = await open('Cat', URL_ + '&room=' + code); await cat.click('#join-go');
  await until('Bob is back', async () => { const r = (await st(host)).roster; return r && r.some(([n, on]) => n === 'Bob' && on) && (await st(bob)).phase === 'aim'; });
  await until('Cat is watching', async () => !(await st(cat)).demo && (await st(cat)).n === 1);
  await Promise.all(all.map(fire)); all.push(cat); await same(all, 2);
  assert.ok((await st(host)).names.includes('Cat'));
  console.log('ok reconnect and late join');

  } else if (part === 'ghost') {
  // Bob is out. He haunts Ann from his own phone, and nobody has to wait for him.
  const bobId = await bob.evaluate(() => [...window.__game.game.seats][0]);
  await Promise.all(all.map((p) => until(p.nick + ' at the next drive', async () => { const s = await st(p); return s.n === 1 && s.stage === 'move' && s.phase === 'aim'; })));
  const kill = (S, id) => { const q = S.players.find((o) => o.id === id); q.alive = false; q.hp = 0; q.out = 1; };
  for (const p of all) await p.evaluate(`((kill, id) => { const { game: g, ses } = window.__game; kill(g.S, id); if (ses.host) kill(ses.host.S, id); if (g.seats.has(id)) { g.phase = 'wait'; g.cur = null; g.show(null); } g.status(); })(${kill}, '${bobId}')`);
  await bob.locator('#ghost button', { hasText: 'Snowball' }).click(); await bob.locator('#ghost button', { hasText: 'Ann' }).click(); assert.match(await bob.textContent('#ghost'), /Snowball for Ann/);
  const annHas = (p) => p.evaluate((id) => { const S = window.__game.game.S, q = S.players.find((o) => o.id === id); return { hp: q.hp, shield: q.shield, twist: S.twist, gifts: q.st.crates }; }, annId), before = await annHas(host);
  await until('host heard Bob', () => host.evaluate(() => window.__game.ses.host.haunts.size === 1));
  const two = [host, ann]; await park(two, 1); await Promise.all(two.map((p) => aim(p, 1)));
  await same(all, 1); const after = await annHas(bob); console.log('Ann before and after:', JSON.stringify(before), JSON.stringify(after));
  assert.equal(after.twist, 'shields'); if (after.gifts === before.gifts) assert.equal(after.hp + after.shield, before.hp + before.shield - 5, 'a shield takes the snowball first');
  for (const p of all) assert.equal(await p.evaluate((id) => window.__game.game.S.players.find((q) => q.id === id).st.haunts, bobId), 1, p.nick + ' saw it');
  assert.match(await bob.textContent('#ghost'), /Haunt someone/, 'free to choose again');
  await Promise.all(two.map(fire)); await same(all, 2);
  console.log('ok ghost on a phone of its own');

  } else if (part === 'reload') {
  // Ann reloads her page and gets her own tank back. Bob leaves for good.
  await park(all, 1); await Promise.all(all.map((p) => aim(p, 1)));
  await ann.reload(); await aim(ann, 1); // straight back in, without a tap
  await bob.close();
  await until('host notices Bob left', async () => (await st(host)).roster.some(([n, on]) => n === 'Bob' && !on));
  const rest = [host, ann]; await Promise.all(rest.map(fire)); await same(rest, 2);
  console.log('ok page reload; autopilot covers a player who left');

  } else if (part === 'crash') {
  // The host's browser dies without a word: the server still thinks the room is taken.
  await park(all, 1); await Promise.all(all.map((p) => aim(p, 1)));
  const c = await b.newContext({ viewport: { width: 220, height: 400 }, storageState: await host.context().storageState() }), again = await (await c.addInitScript(light), c.newPage()); again.nick = 'Host again'; again.on('pageerror', (e) => errs.push(e.stack));
  await again.goto(URL_); assert.match(await again.textContent('#b-resume'), new RegExp(code)); const t = Date.now(); await again.click('#b-resume');
  await until('the room is ours again', () => again.evaluate(() => window.__game.ses.net.peer.open), 9000); console.log('ok same room code after', Date.now() - t, 'ms'); await host.context().close();
  const now = [again, ann, bob]; await until('everyone found the way back', async () => ((await st(again)).roster || []).filter(([, on]) => on).length === 3, 40000);
  await Promise.all(now.map((p) => aim(p, 1))); await Promise.all(now.map(fire)); await same(now, 2);
  console.log('ok the match goes on after a crash');

  } else {
  // The host reloads and picks the same room back up.
  await park(all, 1); await Promise.all(all.map((p) => aim(p, 1)));
  host.on('dialog', (d) => d.accept()); await host.reload(); await host.click('#b-resume');
  await Promise.all(all.map((p) => until(p.nick + ' resumes', async () => { const s = await st(p); return s.phase === 'aim' && s.stage === 'aim' && s.n === 1; }, 40000)));
  await until('all reconnected', async () => (await st(host)).roster.filter(([, on]) => on).length === 3, 30000);
  await Promise.all(all.map(fire)); await same(all, 2);
  console.log('ok host reload');
  }
  assert.deepEqual(errs, []);
  await b.close(); console.log('ALL OK', part);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
