// Mini golf in real browsers, with real fingers. Needs a static server and
// Playwright, and for `net` and `tv` also a PeerServer on 9000.
// Run: node tests/golf.e2e.cjs solo|shared|net|tv [width,height] [folder for screenshots]
// or with three holes, an easy, a middling and a hard one, to play just those: node tests/golf.e2e.cjs bowl,leap,loop
// PORT chooses the static server (8123).
const { chromium } = require('playwright');
const share = require('./light.cjs');
const assert = require('node:assert/strict');
const part = process.argv[2] || 'solo', [w, h] = (process.argv[3] || (part === 'net' || part === 'tv' ? '320,568' : '360,740')).split(',').map(Number), shots = process.argv[4];
const BASE = `http://localhost:${process.env.PORT || 8123}/`, URL_ = BASE + '?peer=localhost:9000';
const until = async (what, fn, ms = 40000) => { const t = Date.now(); for (;;) { const v = await fn(); if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await new Promise((r) => setTimeout(r, 100)); } };
const errs = [];
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-features=WebRtcHideLocalIpsWithMdns'] });
  const open = async (name, url = BASE) => {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true })).newPage(); p.nick = name;
    await p.addInitScript(part === 'net' || part === 'tv' ? share(0.07, 1000) : share(0.5));
    p.on('pageerror', (e) => errs.push(name + ': ' + e.stack)); p.on('console', (m) => { if (/resync/.test(m.text()) || (m.type() === 'error' && /Error|THREE/.test(m.text()) && !/PeerJS|net::ERR/.test(m.text()))) errs.push(name + ': ' + m.text().slice(0, 700)); });
    p.cdp = await p.context().newCDPSession(p); await p.goto(url); await p.fill('.screen:not([hidden]) .profile input', name); return p;
  };
  const snap = async (p, n) => { if (shots) await p.screenshot({ path: `${shots}/${part}-${n}-${w}.png` }); };
  const T = (p, type, pts) => p.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const golf = async (p, holes = 3) => { await p.locator('#games-row button', { hasText: 'Mini golf' }).click(); await p.locator('#settings button', { hasText: new RegExp(`^${holes}$`) }).click(); };
  const st = (p) => p.evaluate(() => { const { game: g, ses, demo } = window.__game; return { can: !!g.C && !!g.S && g.can(), demo: !!demo || g.demo, golf: !!g.C, phase: g.S && g.S.phase, h: g.S && g.S.h, turn: g.turn, aim: g.aim, yaw: g.view.yaw, zoom: g.view.zoom, mine: g.S && g.mine ? g.mine().map((q) => q.id) : [], balls: g.C ? [...g.balls].map(([id, q]) => [id, q.x, q.z, q.n, q.in, q.roll]) : [], scores: g.S && g.S.scores, host: ses && ses.host && ses.host.M ? Object.entries(ses.host.M.balls).map(([id, q]) => [id, q.x, q.z, q.n, q.in, false]) : null, seen: g.view.course && g.S ? g.view.course.id === g.S.holes[g.S.h] : null, card: g.card ? !g.card.hidden : false, results: !document.getElementById('results').hidden, roster: ses && ses.last && ses.last.roster.length }; });
  /** Nothing on the screen may cover anything else, or stick out. */
  const tidy = async (p, what) => {
    const bad = await p.evaluate(() => {
      const list = [...document.querySelectorAll('#b-menu, #round, #clock, #chips .chip, #side > button, #status, .gf-power, .gf-card .sheet, .toast')].filter((e) => e.offsetParent && !e.hidden).map((e) => [e.id || e.className, e.getBoundingClientRect()]), out = [];
      for (const [n, r] of list) if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(n + ' sticks out');
      for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) { const [m, a] = list[i], [n, c] = list[j]; if (/sheet/.test(m + n) || (/toast/.test(m + n) && /chip/.test(m + n))) continue; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push(`${m} over ${n}`); }
      return out;
    }); assert.deepEqual(bad, [], what);
  };
  /** Drags back like a person would, for the putt that an elf of this level would make. */
  const ball = (p) => p.evaluate(() => { const g = window.__game.game, b = g.balls.get(g.turn); return g.view.spot(b.x, b.z); });
  /** Once the view has come to rest: where the ball is on the screen. On a slow computer that takes a few new pictures, not just a moment. */
  const settled = (p) => until('the view comes to rest', async () => { const a = await ball(p); await p.waitForTimeout(120); await p.evaluate(() => new Promise((ok) => { let n = 4; const next = () => (n-- ? requestAnimationFrame(next) : ok()); next(); })); const c = await ball(p); return a && c && Math.hypot(a.x - c.x, a.y - c.y) < 1.5 && c; });
  const swing = async (p, level = 'hard') => {
    await settled(p);
    const g = await p.evaluate(async (level) => {
      const { decide } = await import('./js/golf/bot.js'), { cupOf, speedOf } = await import('./js/golf/sim.js'), { game: g } = window.__game, ball = g.balls.get(g.turn), hit = decide(g.C, ball, level, cupOf(g.who(g.turn).boost), Math.ceil(g.now()) + 30), v = Math.hypot(hit.vx, hit.vz); let lo = 0, hi = 1; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (speedOf(m) < v) lo = m; else hi = m; }
      const at = g.view.spot(ball.x, ball.z), full = g.reach(at.y), a = Math.atan2(hit.vx, hit.vz) - g.view.yaw, L = 10 + Math.max(0.09, lo) * (full - 10); return { dx: Math.sin(a) * L, dy: Math.cos(a) * L, id: g.turn, n: ball.n, a, L, x: at.x, y: at.y };
    }, level);
    const { x, y } = g;
    await T(p, 'touchStart', [[x, y]]); for (let k = 1; k <= 5; k++) await T(p, 'touchMove', [[x + (g.dx * k) / 5, y + (g.dy * k) / 5]]); return g;
  };
  const release = (p) => T(p, 'touchEnd', []);
  /** Several browsers on one machine: draw coarsely, so that the game itself runs at a normal speed. */
  const light = (p) => p.evaluate(() => { const v = window.__game.view; v.adapt = () => {}; v.sun.castShadow = false; v.r.setPixelRatio(0.3); });
  const mine = (p, who) => until(p.nick + ' may putt', async () => { const s = await st(p); return s.can && (!who || s.turn === who) ? s : null; }).then((s) => { assert.ok(s.seen, 'the right hole on the screen'); return s; });
  const putted = async (p, g) => { await release(p); await until(p.nick + '’s putt counts', async () => (await st(p)).balls.some(([id, , , n]) => id === g.id && n > g.n), 5000).catch(async (e) => { console.error(JSON.stringify([g, await st(p)])); throw e; }); };
  /** Plays on until the scorecard or the results. */
  const finish = async (p, level) => { for (;;) { const s = await st(p); if (s.card || s.results || s.phase === 'over') return s; if (s.can) { assert.ok(s.seen, 'the right hole on the screen'); const g = await swing(p, level); await putted(p, g).catch((e) => { errs.push(String(e)); throw e; }); } await p.waitForTimeout(150); } };
  const agree = (a, c, what) => assert.deepEqual(a.map((r) => r.slice(0, 5)), c.map((r) => r.slice(0, 5)), what);

  if (part === 'solo') {
    const p = await open('Arthur'); await p.click('#b-solo'); await golf(p); await snap(p, 'lobby'); await p.click('#b-start');
    let s = await mine(p); await p.waitForTimeout(500); await tidy(p, 'at the tee'); await snap(p, 'tee');
    // Changing your mind costs nothing.
    const { x: cx, y: cy } = await settled(p); assert.ok(cx > 40 && cx < w - 40 && cy > 60 && h - cy > 100, `the ball has room around it: ${cx} ${cy}`); await T(p, 'touchStart', [[cx + 20, cy - 12]]); await release(p); /* a tap does nothing */ await T(p, 'touchStart', [[cx, cy]]); await T(p, 'touchMove', [[cx - 30, cy + 80]]); await p.waitForTimeout(250); s = await st(p); assert.ok(s.aim && s.aim.pull > 0.3, 'pulled back'); assert.ok(s.aim.yaw < s.yaw, 'finger left, ball right'); await tidy(p, 'while aiming'); await snap(p, 'aim');
    await T(p, 'touchMove', [[cx, cy + 3]]); await release(p); await p.waitForTimeout(200); s = await st(p); assert.equal(s.aim, null); assert.equal(s.balls.find((q) => q[0] === s.turn)[3], 0, 'no stroke'); console.log('ok cancel');
    // One finger that starts anywhere else turns the view with it, and never putts or zooms.
    for (const [px, py, dx] of [[w * 0.2, h * 0.3, 90], [w * 0.8, h * 0.72, -90], [0, 0, 60]]) { const at = await settled(p), [x, y] = px ? [px, py] : [at.x + 75, at.y] /* right beside the ball */, a = await st(p); await T(p, 'touchStart', [[x, y]]); for (let k = 1; k <= 6; k++) await T(p, 'touchMove', [[x + (dx * k) / 6, y + k * 12]]); const m = await st(p); assert.equal(m.aim, null, 'no putt'); await release(p); const c = await st(p); assert.ok((c.yaw - a.yaw) * Math.sign(dx) > 0.3, 'the view turns along'); assert.equal(c.zoom, a.zoom, 'and comes no closer'); assert.equal(c.balls.find((q) => q[0] === c.turn)[3], 0); }
    { // What was under the finger moves along with it.
      const far = () => p.evaluate(() => { const g = window.__game.game, b = g.balls.get(g.turn), v = g.view, a = v.dir; window.__far = window.__far || [b.x + Math.sin(a) * 9, b.z + Math.cos(a) * 9]; const s = v.spot(...window.__far); return s && s.x; }); await settled(p); const a = await far(); await T(p, 'touchStart', [[w * 0.3, h * 0.3]]); for (let k = 1; k <= 5; k++) await T(p, 'touchMove', [[w * 0.3 + k * 5, h * 0.3]]); await p.waitForTimeout(500); const c = await far(); await release(p); assert.ok(c > a + 8, `the course goes where the finger goes: ${a} ${c}`); console.log('ok one finger turns');
    }
    await settled(p); await snap(p, 'turned'); s = await st(p);
    // Two fingers only come closer, and never putt.
    await T(p, 'touchStart', [[cx - 40, cy], [cx + 40, cy]]); for (let k = 1; k <= 6; k++) await T(p, 'touchMove', [[cx - 40 - k * 5, cy - k * 8], [cx + 40 + k * 5, cy + k * 8]]); await release(p); const t = await st(p); assert.ok(t.yaw === s.yaw && t.zoom < s.zoom * 0.95, 'closer, not turned'); assert.equal(t.balls.find((q) => q[0] === t.turn)[3], 0); console.log('ok camera');
    await p.locator('.gf-eye').tap(); await p.waitForTimeout(1200); await tidy(p, 'the whole hole'); await snap(p, 'whole'); await p.locator('.gf-eye').tap();
    for (let k = 0; k < 3; k++) {
      s = await finish(p); s = await until('card or results', async () => { const q = await st(p); return (q.card || q.results) && q; });
      if (k < 2) { await p.waitForTimeout(400); await tidy(p, 'scorecard'); await snap(p, 'card' + k); await p.locator('.gf-foot button').tap(); await until('next hole', async () => (await st(p)).h === k + 1); } console.log('ok hole', k + 1);
    }
    await until('results', async () => (await st(p)).results); await p.waitForTimeout(300); await snap(p, 'results'); assert.equal(await p.locator('#res-list li').count(), 4); assert.match(await p.textContent('#res-title'), /win|tie|share/i);
    await p.click('#b-again'); await mine(p); console.log('ok results and again');
  }

  if (part.includes(',')) { // By someone who is not too good at it, and who likes to see where the ball will roll.
    const ids = part.split(','), p = await open('Arthur'); await p.evaluate(async (ids) => { const { HOLES } = await import('./js/golf/courses.js'); localStorage.setItem('mat-holes', JSON.stringify(HOLES.map((h) => h.id).filter((id) => !ids.includes(id)))); }, ids); // all others have been played: then these come first
    await p.click('#b-solo'); await golf(p); await p.click('#b-start');
    for (let k = 0; k < 3; k++) {
      let s = await mine(p); assert.equal(await p.evaluate(() => window.__game.game.C.id), ids[k], 'the holes that were not played yet'); await p.waitForTimeout(300); await tidy(p, ids[k]); await p.evaluate(() => { const g = window.__game.game; g.helper.add(g.turn); });
      const g = await swing(p, 'normal'); assert.ok(await until('the path is drawn', () => p.evaluate(() => { const g = window.__game.game; return g.trail && g.trail.length > 2 && g.trail.every((q) => Number.isFinite(q[0]) && Number.isFinite(q[1])); })), ids[k]); await p.waitForTimeout(500); await snap(p, ids[k] + '-aim'); await putted(p, g); await p.waitForTimeout(900); await snap(p, ids[k] + '-roll');
      s = await finish(p, 'normal'); s = await until('card or results', async () => { const q = await st(p); return (q.card || q.results) && q; }); console.log('ok', ids[k], Object.values(s.scores)[0].at(-1), 'strokes'); if (k < 2) { await p.locator('.gf-foot button').tap(); await until('next hole', async () => (await st(p)).h === k + 1); }
    }
    assert.deepEqual(await p.evaluate(() => JSON.parse(localStorage.getItem('mat-holes')).slice(-3)), ids, 'remembered for the next match');
  }

  if (part === 'shared') {
    const p = await open('Mia'); await p.click('#b-pass'); await golf(p); for (const n of ['Tom', 'Eva']) { await p.fill('#local-name', n); await p.click('#local-add'); } await p.click('#b-start');
    let s = await mine(p); const ids = s.mine, seen = []; assert.equal(ids.length, 3); await p.waitForTimeout(400); await snap(p, 'turn'); await tidy(p, 'a turn');
    for (let k = 0; k < 4; k++) { s = await mine(p); if (seen.length && !s.balls.every((q) => q[4])) { const last = s.balls.find((q) => q[0] === seen.at(-1)); assert.ok(s.turn !== seen.at(-1) || s.balls.filter((q) => !q[4]).length === 1, 'someone else is next ' + last); } seen.push(s.turn); const g = await swing(p, 'easy'); await putted(p, g); await until('turn passes', async () => { const q = await st(p); return q.phase !== 'play' || q.card || !q.balls.find((r) => r[0] === g.id)[5]; }); await p.waitForTimeout(1100); if ((await st(p)).phase !== 'play') break; }
    assert.equal(new Set(seen.slice(0, 3)).size, Math.min(3, seen.length), 'each their turn: ' + seen); console.log('ok turns');
    // The phone reloads in the middle of a hole.
    if ((await st(p)).phase === 'play') { const was = (await st(p)).host; await p.reload(); await p.click('#b-again-one', { timeout: 30000 }); await until('back', async () => (await st(p)).golf && (await st(p)).balls.length === 3); agree((await st(p)).host, was, 'nothing was lost'); console.log('ok reload'); }
    s = await finish(p); await until('card', async () => (await st(p)).card); await p.waitForTimeout(400); await tidy(p, 'scorecard'); await snap(p, 'card'); await p.locator('.gf-foot button').tap(); await until('second hole', async () => (await st(p)).h === 1); s = await mine(p); assert.equal(s.turn, ids[1], 'someone else begins'); console.log('ok next hole');
  }

  if (part === 'net' || part === 'tv') {
    const host = await open('Host', URL_); await host.click('#b-host'); await host.waitForSelector('#lobby:not([hidden])'); const code = await host.textContent('#code'); await golf(host); if (part === 'tv') await host.locator('#tv').check();
    const guests = await Promise.all(['Ann', 'Bob'].map((n) => open(n, URL_ + '&room=' + code))); await Promise.all(guests.map((p) => p.click('#join-go'))); const n = part === 'tv' ? 2 : 3; await until('all in the lobby', async () => (await st(guests[1])).roster === n && (await st(host)).roster === n);
    await host.click('#b-start'); const players = part === 'tv' ? guests : [host, ...guests], all = [host, ...guests]; await Promise.all(players.map((p) => mine(p))); await snap(host, 'start'); await Promise.all(all.map(light)); await tidy(guests[0], 'guest');
    if (part === 'tv') assert.equal((await st(host)).turn, null, 'the TV only watches');
    const still = () => until('all balls still', async () => (await Promise.all(all.map(st))).every((s) => s.balls.every((q) => !q[5])));
    await Promise.all(players.map(async (p) => putted(p, await swing(p, 'easy')))); await new Promise((r) => setTimeout(r, 500)); await snap(host, 'roll'); await still(); const truth = (await st(host)).host; for (const p of all) agree((await st(p)).balls, truth, p.nick + ' sees the same'); console.log('ok same everywhere');
    { // The host tells how things stand while someone is pulling back: they just go on. And when that putt then gets lost on the way, it goes once more.
      const tell = () => host.evaluate(() => { const h = window.__game.ses.host; for (const l of h.net.links) h.catchUp(l); });
      const who = await until('a guest who may putt', async () => { for (const p of guests) { const q = await st(p); if (q.can) return p; if (q.balls.filter((x) => q.mine.includes(x[0])).every((x) => x[4]) && p === guests.at(-1)) { const r = await st(guests[0]); if (r.balls.filter((x) => r.mine.includes(x[0])).every((x) => x[4])) return 'both are in'; } } });
      if (who === 'both are in') console.log('SKIPPED undisturbed, lost and found: both guests holed out at once');
      else {
        const g = await swing(who, 'easy'); await tell(); await new Promise((r) => setTimeout(r, 600)); const s = await st(who); assert.ok(s.aim && s.turn === g.id, 'still aiming'); console.log('ok undisturbed');
        await who.evaluate(() => { const g = window.__game.game, send = g.send; g.send = (...a) => { if (a[1].t === 'putt') { g.send = send; window.__lost = true; } else send.apply(g, a); }; });
        await release(who); await until('a putt is lost', () => who.evaluate(() => window.__lost), 6000); await new Promise((r) => setTimeout(r, 600)); const n = async () => (await st(host)).host.find((q) => q[0] === g.id)[3]; assert.equal(await n(), g.n, 'the host knows nothing'); await tell(); await until('the putt arrives after all', async () => (await n()) > g.n, 6000); console.log('ok lost and found');
      }
      await still();
    }
    // Someone comes in halfway, and someone else drops out for a moment.
    // Meanwhile the match stays at this hole: no elf putts for who is away, there is all the time in the world, and a scorecard waits. On a slow computer it would be at the next hole before they are back.
    await host.evaluate(() => { const h = window.__game.ses.host, { elf, next } = h; h.deadline = 0; h.next = () => {}; h.elf = function (p) { const r = this.roster.find((q) => q.id === p.id); return r && !r.bot ? null : elf.call(this, p); }; h.free = () => { h.elf = elf; h.next = next; h.until = Date.now() + 14000; }; });
    const zoe = await open('Zoe', URL_ + '&room=' + code); await zoe.click('#join-go'); await until('Zoe watches', async () => (await st(zoe)).balls.length === n); assert.equal((await st(zoe)).turn, null); await tidy(zoe, 'watching'); await snap(zoe, 'late'); await light(zoe);
    const [ann, bob] = guests, gone = Date.now(); await bob.reload(); /* and back in by itself, without a tap */ await until('Bob is back', async () => { const s = await st(bob); return s.golf && s.balls.length === n; }, 100000).catch(async (e) => { console.log(await bob.evaluate(() => [...document.querySelectorAll('.screen')].filter((x) => !x.hidden).map((x) => x.id + ': ' + x.innerText.slice(0, 200)).join())); throw e; }); await host.evaluate(() => window.__game.ses.host.free()); await light(bob); console.log('ok late, and back after', ((Date.now() - gone) / 1000).toFixed(0), 's');
    if (part === 'net') { // the host's phone reloads
      const was = (await st(host)).scores; await host.reload(); await host.click('#b-resume'); await until('the host is back', async () => (await st(host)).golf); await light(host); assert.deepEqual((await st(host)).scores, was); await until('Ann is connected again', () => ann.locator('#link').isHidden()); await until('everyone is on', () => host.evaluate(() => window.__game.ses.host.roster.every((r) => r.on))); console.log('ok host reload');
    }
    await Promise.all(players.map((p) => finish(p, 'hard'))); await Promise.all([...all, zoe].map((p) => until(p.nick + ' sees the card', async () => (await st(p)).card))); await snap(ann, 'card'); await Promise.all([...players, zoe].map((p) => p.locator('.gf-foot button').tap()));
    await Promise.all([...all, zoe].map((p) => until(p.nick + ' at the second hole', async () => (await st(p)).h === 1))); const s = await mine(zoe); assert.equal(s.scores[s.turn].length, 1, 'a score for the hole Zoe missed'); console.log('ok card, and Zoe plays');
    // Bob leaves for good: an elf putts on, and the match comes to an end.
    await bob.context().close(); const left = [...players.filter((p) => p !== bob), zoe]; for (let k = 1; k < 3; k++) { await Promise.all(left.map((p) => finish(p, 'hard'))); if (k < 2) { await Promise.all(left.map((p) => until(p.nick + ' card', async () => (await st(p)).card, 60000))); await Promise.all(left.map((p) => p.locator('.gf-foot button').tap())); await until('hole 3', async () => (await st(host)).h === 2); } }
    await Promise.all([host, ann, zoe].map((p) => until(p.nick + ' sees the results', async () => (await st(p)).results, 60000))); const lists = await Promise.all([host, ann, zoe].map((p) => p.textContent('#res-list'))); assert.equal(lists[0], lists[1]); assert.equal(lists[1], lists[2]); await snap(host, 'results'); console.log('ok results', lists[0]);
  }
  assert.deepEqual(errs, []); console.log('PASS', part); await b.close();
})().catch((e) => { console.error(e, errs.slice(0, 5)); process.exit(1); });
