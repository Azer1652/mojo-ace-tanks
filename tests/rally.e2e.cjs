// Sleigh Rally in real browsers, with real fingers. Needs a static server and Playwright, and for `net` also a PeerServer on 9000.
// Run: node tests/rally.e2e.cjs solo|net [width,height] [folder for screenshots]
const { assert, test, open, room, until, touch: T, outside, snapper } = require('./kit.cjs'), { choose, play, hurry, results } = require('./players.cjs');
const part = process.argv[2] || 'solo', size = (process.argv[3] || '360,740').split(',').map(Number), [W, H] = size, snap = snapper(process.argv[4], `${part}-${W}-`);
/** What this device thinks is going on. */
const st = (p) => p.evaluate(() => {
  const { game: g, ses } = window.__game, S = g.S, h = ses && ses.host; if (!S || !g.K) return {}; const l = (k, i) => ({ h: k.c.h, d: k.c.d, dist: k.c.dist, v: Math.hypot(k.c.vx, k.c.vz), hp: k.c.hp, balls: k.c.balls, fuel: k.c.fuel, out: g.view.cars[i] ? g.view.cars[i].out : null, safe: k.c.safe });
  return { me: S.me, names: S.players.map((q) => q.name), t: S.wait ? -1e4 : g.clock(), cars: g.cars.map(l), own: l(g.cars[Math.max(0, S.me)], Math.max(0, S.me)), stick: !g.pad.hidden, status: document.getElementById('status').textContent, toasts: document.getElementById('toasts').textContent, host: h && h.K && { hits: h.K.hits, wrecks: h.K.wrecks, lost: h.K.lost } };
});
const started = (p, ms = 200) => until(`${p.nick} has started`, async () => (await st(p)).t > ms, 60000);
/** Nothing on the screen may cover anything else, or stick out. */
const HUD = '#hud button, #round, #clock, #status, #chips .chip, #r-map, #r-pos, .ra-b';
const tidy = async (p, what) => {
  assert.deepEqual(await outside(p, HUD), [], what);
  assert.deepEqual(await p.evaluate((sel) => { const list = [...document.querySelectorAll(sel)].filter((e) => e.offsetParent && e.textContent !== '' | e.tagName === 'CANVAS').map((e) => [e.id || e.className || e.textContent, e.getBoundingClientRect()]), out = []; for (let i = 0; i < list.length; i++) for (let j = 0; j < i; j++) { const [m, a] = list[i], [n, c] = list[j]; if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 1 && c.top < a.bottom - 1) out.push(m + ' over ' + n); } return out; }, HUD), [], what);
};
/** My sleigh stands here from now on, going this way, and nobody else is near: what a thumb does can then be measured. */
const put = (p, o) => p.evaluate((o) => { const { game: g, ses } = window.__game, c = g.cars[g.S.me].c, t = g.t; for (const h of [ses.host]) if (h && h.wheel && !h.quiet) { h.quiet = true; h.wheel = () => ({ aim: null, boost: false, fire: false }); h.move = (c) => { c.vx = c.vz = 0; return []; }; } g.K.balls = []; const k = Math.round(o.s / t.step), d = o.d || 0, h = t.h ? t.h[k] : Math.atan2(t.x[k + 1] - t.x[k], -(t.z[k + 1] - t.z[k])); Object.assign(c, { x: t.x[k] + Math.cos(h) * d, z: t.z[k] + Math.sin(h) * d, h, i: k, s: o.s, d, vx: Math.sin(h) * 15, vz: -Math.cos(h) * 15, ...o.c }); }, o);
const middle = async (p, sel) => { const r = await p.locator(sel).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

test(async (b) => {
  if (part === 'solo') {
    const p = await open(b, 'Mia', { size, draw: 0.5 });
    // Several people around one phone: then it is not in the list. Not even when it was what this phone played last.
    await p.evaluate(() => localStorage.setItem('mat-set', JSON.stringify({ game: 'rally' }))); await p.reload(); const listed = () => p.locator('#games-row button', { has: p.locator('b', { hasText: /^Sleigh Rally$/ }) }).count(); await p.click('#b-pass'); await until('the lobby', () => p.locator('#games-row button').count()); assert.equal(await listed(), 0, 'not on a phone that goes round'); assert.equal(await p.locator('#games-row button.on').count(), 1, 'another game is chosen instead'); await p.click('#lobby [data-home]');
    await p.click('#b-solo'); assert.equal(await listed(), 1); await choose(p, 'rally', until); await p.click('#b-start'); await until('the start', async () => (await st(p)).me >= 0); await started(p, 100); await tidy(p, 'the start'); assert.match((await st(p)).status, /[Dd]rag/, 'it says how it works'); await snap(p, 'start');
    // The thumb points, and up is up.
    const x = W * 0.3, y = H * 0.66, point = async (dx, dy) => { for (let k = 1; k <= 4; k++) await T(p, 'touchMove', [[x + (dx * k) / 4, y + (dy * k) / 4]]); };
    await T(p, 'touchStart', [[x, y]]); for (const [name, dx, dy, aim] of [['up', 0, -45, 0], ['right up', 35, -35, Math.PI / 4], ['left up', -35, -35, -Math.PI / 4]]) { await put(p, { s: 14 }); await point(dx, dy); await until(`the nose goes ${name}`, async () => turn((await st(p)).own.h, aim) < 0.2, 6000); await point(0, 0); }
    assert.ok((await st(p)).stick, 'the stick is there'); assert.ok(!(await st(p)).status, 'and the explanation is gone'); await tidy(p, 'with a thumb on the screen'); await T(p, 'touchEnd', []); await until('the stick goes', async () => !(await st(p)).stick); await put(p, { s: 10 }); await p.waitForTimeout(800); const h0 = (await st(p)).own.h; await p.waitForTimeout(300); assert.ok(turn((await st(p)).own.h, h0) < 0.02, 'let go: straight on');
    // The buttons, with the thumb still on the stick: throw, then boost.
    await put(p, { s: 10 }); const fire = await middle(p, '.ra-fire'), boost = await middle(p, '.ra-boost'); await T(p, 'touchStart', [[x, y]]); await point(0, -45); await T(p, 'touchStart', [[x, y - 45], fire]); await until('snowballs fly', async () => (await st(p)).own.balls < 6, 8000); assert.ok((await st(p)).stick); await snap(p, 'throw'); await T(p, 'touchEnd', []);
    await put(p, { s: 10, c: { fuel: 1 } }); await T(p, 'touchStart', [boost]); await until('the boost burns', async () => { const s = (await st(p)).own; return s.fuel < 0.6 && s.v > 23; }, 8000); await T(p, 'touchEnd', []); await until('and stops', () => p.evaluate(() => !window.__game.game.boosting));
    // One snowball too many: in pieces, and back again as good as new.
    await put(p, { s: 14, c: { hp: 5, safe: 0, balls: 0 } }); await p.evaluate(() => { const g = window.__game.game, c = g.cars[g.S.me].c, by = (g.S.me + 1) % g.cars.length, e = { id: -999999, by, t0: Math.round(g.clock()), x: c.x + Math.sin(c.h) * 9, z: c.z - Math.cos(c.h) * 9, h: c.h + Math.PI, far: 30 }; window.__game.ses.host.fly(e); });
    await until('in pieces', async () => (await st(p)).own.out, 8000); await p.waitForTimeout(250); await snap(p, 'wreck'); assert.match((await st(p)).toasts, /wrecked you/); assert.equal((await st(p)).host.lost.reduce((a, n) => a + n), 1); await until('back again', async () => { const s = (await st(p)).own; return !s.out && s.hp === 100 && s.balls === 8; }, 10000); await tidy(p, 'back again');
    await hurry(p, 'rally'); await play(p, 'rally'); await until('the results', () => results(p), 150000); await p.waitForTimeout(500); await snap(p, 'results'); console.log('ok', part, W, await results(p));
  }
  if (part === 'net') {
    const [tv, gran, tom] = await room(b, ['Screen', 'Gran', 'Tom'], { size, draw: 0.5, host: { size: [1100, 620], hasTouch: false, isMobile: false } }), all = [tv, gran, tom]; await tv.click('#tv'); await until('two people', async () => (await tv.locator('#roster li').count()) === 2); await choose(tv, 'rally', until); await tv.click('#b-bot'); await tv.click('#b-start');
    for (const p of all) await until(`${p.nick} is in`, async () => (await st(p)).me !== undefined, 60000); await Promise.all(all.map((p) => started(p))); assert.equal((await st(tv)).me, -1); const names = (await st(tv)).names, G = names.indexOf('Gran'), O = names.indexOf('Tom'); await put(tv, { s: 0 }).catch(() => {}); await tidy(gran, 'Gran'); await snap(tv, 'tv');
    // Gran throws at Tom, who drives right in front of her. His phone says that it hit, and everybody hears so.
    await tom.evaluate(() => { window.__game.game.hands = () => ({ aim: null, boost: false, fire: false }); }); const fire = await middle(gran, '.ra-fire');
    await until('Gran hits Tom', async () => { await Promise.all([put(gran, { s: 14, c: { balls: 8, wait: 0 } }), put(tom, { s: 26, c: { safe: 0, out: 0 } })]); await T(gran, 'touchStart', [fire]); await gran.waitForTimeout(700); await T(gran, 'touchEnd', []); return (await st(tv)).host.hits[G] > 0; }, 40000); assert.equal((await st(tv)).host.hits[O], 0); await until('Tom feels it', async () => (await st(tom)).own.hp < 100, 5000); for (const p of [tv, gran]) await until(`${p.nick} sees how Tom is`, async () => (await st(p)).cars[O].hp < 100, 5000);
    // And then it is one too many.
    await until('Tom in pieces', async () => { await Promise.all([put(gran, { s: 14, c: { balls: 8, wait: 0 } }), put(tom, { s: 26, c: { safe: 0, out: 0, hp: 5 } })]); await T(gran, 'touchStart', [fire]); await gran.waitForTimeout(500); await T(gran, 'touchEnd', []); return (await st(tv)).host.wrecks[G] > 0; }, 40000); await until('Gran hears whom she wrecked', async () => /You wrecked Tom/.test((await st(gran)).toasts), 5000); await until('and he is back on everybody’s screen', async () => (await Promise.all(all.map(st))).every((s) => !s.cars[O].out), 15000);
    // Ramming: only whoever is rammed gets hurt, whatever each phone sees.
    await until('Gran rams Tom', async () => { const was = (await st(tom)).own.hp; await Promise.all([put(tom, { s: 26, c: { safe: 0, sore: 0, hp: 100 } }), put(gran, { s: 20, c: { hp: 100, safe: 0, vz: -45 } })]); await tom.waitForTimeout(600); const s = (await st(tom)).own; return s.hp < 95 && was !== undefined; }, 40000); assert.ok((await st(gran)).own.hp > 80, 'the one who came in hard hardly feels it'); await snap(gran, 'gran');
    for (const p of [gran, tom]) { await hurry(p, 'rally'); await play(p, 'rally'); } for (const p of all) await until(`${p.nick} sees the results`, () => results(p), 150000); const l = await Promise.all(all.map(results)); assert.ok(l.every((r) => r === l[0]), 'the same everywhere: ' + l.join(' / ')); await tv.waitForTimeout(500); await snap(tv, 'results'); console.log('ok net', l[0]);
  }
});
