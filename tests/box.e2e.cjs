// Silent Fight, as far as the usual tests (tests/game.e2e.cjs) do not get.
// Run: node tests/box.e2e.cjs fingers|table|crowd [folder for screenshots]
//   fingers  one phone: choosing a boxer, every button with a real finger, the keyboard, and getting up again
//   table    two people and one phone: flat between them, or each holding a side
//   crowd    three phones: whoever is not boxing throws things, and everybody sees the same fight
const { assert, test, open, room, outside, touch, until, snapper } = require('./kit.cjs'), { choose, inside } = require('./players.cjs');
const [part = 'fingers', shots] = process.argv.slice(2), snap = snapper(shots, `box-${part}-`), HUD = '#hud button, .bx-bars, .bx-ref, .bx-hint, .bx-sheet, #round, #clock';
/** The middle of a button that can be pressed. n: the how-manieth of them. */
const at = (p, sel, n = 0) => until(sel, () => p.evaluate(([sel, n]) => { const e = [...document.querySelectorAll(sel)].filter((x) => x.offsetParent && !x.disabled)[n]; if (!e) return null; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y); return top && (e === top || e.contains(top)) ? [x, y] : null; }, [sel, n]));
const tap = async (p, sel, n) => { const s = await at(p, sel, n); await touch(p, 'touchStart', [s]); await p.waitForTimeout(30); await touch(p, 'touchEnd'); };
/** What boxer w is doing according to this phone. */
const man = (p, w) => p.evaluate((w) => { const { R } = window.__game.game, f = R.F.men[w]; return { act: f.act, seq: f.seq, hp: f.hp, k: R.F.k }; }, w);
/** Did boxer w do this, some time after tick `from`? The page writes it down, for a test only looks now and then. */
const diary = (p) => p.evaluate(() => { const g = window.__game.game; if (g.acts) return; g.acts = [[], []]; setInterval(() => { if (!g.R) return; g.R.F.men.forEach((f, w) => { const l = g.acts[w]; if (l[l.length - 1] !== f.act) l.push(f.act); }); }, 8); });
const did = (p, w, act) => until(`boxer ${w}: ${act}`, () => p.evaluate(([w, act]) => window.__game.game.acts[w].includes(act), [w, act]), 20000), forget = (p) => p.evaluate(() => { for (const l of window.__game.game.acts) l.length = 0; });
const live = (p) => until('the bell', () => p.evaluate(() => { const g = window.__game.game; return g.live && g.live(); }), 90000), hands = (p) => p.evaluate(() => window.__game.game.hands);
/** Hands free: nobody can punch while they are being hit. */
/** The guard is up and stays up: at least a second. On a computer that stood still, the referee may put a punch from before a little later, and then it comes first. */
const firm = (p, w) => { let from = 0; return until('the guard stays up', async () => { if ((await man(p, w)).act !== 'block') { from = 0; return false; } from = from || Date.now(); return Date.now() - from > 1000; }, 6000); };
const ready = (p, ...ws) => until('hands free', async () => { for (const w of ws) if ((await man(p, w)).act !== 'idle') return false; return true; }, 20000);
/** The elves in the ring only stand there. */
const calm = (p) => p.evaluate(() => { const h = window.__game.ses.host, was = h.nextBout; const still = () => { for (const m of h.minds) { m.at = 1e9; Object.defineProperty(m, 'seen', { get: () => m.met, set() {} }); /* nothing is ever new to them */ } h.jeerAt = Infinity; }; h.nextBout = function () { was.call(h); still(); }; still(); });

const parts = {
  async fingers(b) {
    const p = await open(b, 'Ann', { size: [360, 640] }); await p.click('#b-solo'); await choose(p, 'box', until); await p.click('#b-start'); await until('choosing', () => inside(p, 'box')); await calm(p); // before the first bout, or on a slow computer somebody is on the floor already
    // Eight to choose from. A tap shows who it is, and only the button decides.
    assert.equal(await p.locator('.bx-grid button').count(), 8); const free = await p.evaluate(() => [...document.querySelectorAll('.bx-grid button')].filter((e) => !e.disabled).map((e) => e.dataset.man)); assert.equal(free.length, 8, 'the elves take what is left');
    const who = free[free.length - 1]; await tap(p, `.bx-grid [data-man=${who}]`); await until('that one is shown', () => p.evaluate((k) => document.querySelector('.bx-grid .on').dataset.man === k, who)); assert.deepEqual(await outside(p, HUD), []); await p.waitForTimeout(600); await snap(p, 'choose'); await tap(p, '.bx-pick .big');
    await until('two in the ring', () => p.evaluate(() => !!window.__game.game.S.two)); assert.ok(await p.evaluate((k) => window.__game.game.S.players.find((q) => !q.bot).man === k, who)); await p.waitForTimeout(800); assert.deepEqual(await outside(p, HUD), []); await snap(p, 'versus');
    await live(p); await diary(p); const [w] = await hands(p);
    for (const [button, act] of [['.bx-b.jab', 'jab'], ['.bx-b.wallop', 'wallop']]) { await ready(p, w); await tap(p, button); await did(p, w, act); }
    // Holding the shield is blocking, letting go is not, also when the finger has slid off it.
    await ready(p, w); const s = await at(p, '.bx-b.block'); await touch(p, 'touchStart', [s]); await did(p, w, 'block'); await p.waitForTimeout(500); await firm(p, w); await touch(p, 'touchMove', [[s[0] + 90, s[1] - 60]]); await touch(p, 'touchEnd'); await until('the guard is down', async () => (await man(p, w)).act === 'idle', 5000); assert.deepEqual(await outside(p, HUD), []);
    // An elf stood in and held up the gloves: whoever comes back does not stay behind them.
    await ready(p, w); await forget(p); await p.evaluate((w) => { const h = window.__game.ses.host; h.button([h.reel.F.k + 1, w, 'block', h.number()]); }, w); await did(p, w, 'block'); await until('nobody holds the gloves up', async () => (await man(p, w)).act === 'idle', 5000);
    // Keys: a tap and a hold.
    await forget(p); await p.keyboard.press('d'); await did(p, w, 'jab'); await ready(p, w); await p.keyboard.down('a'); await did(p, w, 'block'); await p.waitForTimeout(300); assert.equal((await man(p, w)).act, 'block'); await p.keyboard.up('a'); await until('the guard is down again', async () => (await man(p, w)).act === 'idle', 5000);
    // A dirty trick while the penguin looks: caught. The lamp and the marks show it.
    await p.evaluate((w) => { const h = window.__game.ses.host, R = h.reel; R.sure.men[w].trick = 'poke'; R.rewind(); h.tell(); }, w); await until('the penguin looks', () => p.evaluate(() => { const r = window.__game.game.R.F.ref; return r.s === 'watch'; })); await forget(p); await tap(p, '.bx-b.dirty'); await did(p, w, 'dirty');
    // Down: the whole pad says TAP. Tapping gets them up.
    await p.evaluate((w) => { const h = window.__game.ses.host, R = h.reel; R.sure.men[w].hp = 1; R.rewind(); h.tell(); const m = h.minds[1 - w]; m.at = 0; m.level = 'hard'; m.seen = ''; }, w); await did(p, w, 'down'); await calm(p); const t = await at(p, '.bx-tap'); await snap(p, 'down'); await until('up again', async () => { await touch(p, 'touchStart', [t]); await touch(p, 'touchEnd'); return !['down', 'hurt'].includes((await man(p, w)).act); }, 20000); await did(p, w, 'rise');
    await p.setViewportSize({ width: 640, height: 360 }); await p.waitForTimeout(500); assert.deepEqual(await outside(p, HUD), []); await snap(p, 'sideways');
  },
  async table(b) {
    const p = await open(b, 'Tom', { size: [390, 844] }); await p.click('#b-pass'); await p.fill('#local-name', 'Gran'); await p.click('#local-add'); await choose(p, 'box', until); await p.click('#b-start'); await until('choosing', () => inside(p, 'box'));
    for (let k = 0; k < 2; k++) { await until('the next one chooses', () => p.evaluate((k) => window.__game.game.S.chosen.length === k, k)); await tap(p, '.bx-pick .big'); }
    // Nothing starts before both have said so. Two fingers at once, one at each end.
    await until('two in the ring', () => p.evaluate(() => !!window.__game.game.S.two)); await p.waitForTimeout(700); assert.equal(await p.locator('.bx-corner:visible').count(), 2); assert.deepEqual(await outside(p, HUD), []); await snap(p, 'ready'); const [a, c] = [await at(p, '.bx-card .big', 0), await at(p, '.bx-card .big', 1)]; assert.ok(Math.abs(a[1] - c[1]) > 300, 'one at each end'); await touch(p, 'touchStart', [a, c]); await touch(p, 'touchEnd'); await live(p); await diary(p); assert.deepEqual(await hands(p), [0, 1]);
    const both = async (sel) => [await at(p, sel, 0), await at(p, sel, 1)], ends = await both('.bx-b.jab'); assert.ok(Math.abs(ends[0][1] - ends[1][1]) > 300 && Math.abs(ends[0][0] - ends[1][0]) > 100, 'the far side is upside down'); assert.equal(await p.locator('.bx-b:visible').count(), 8); assert.deepEqual(await outside(p, HUD), []);
    await touch(p, 'touchStart', await both('.bx-b.jab')); await did(p, 0, 'jab'); await did(p, 1, 'jab'); await touch(p, 'touchEnd'); await snap(p, 'flat');
    // Turned on its side, everybody has two rows of buttons at their own end.
    await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(500); assert.equal(await p.locator('.bx-corner:visible').count(), 1); assert.equal(await p.locator('.bx-b:visible').count(), 8); assert.deepEqual(await outside(p, HUD), []); await snap(p, 'sideways');
    const lie = await p.evaluate(() => [...document.querySelectorAll('.bx-b')].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()).map((r) => [r.left, r.top, r.right, r.bottom])); for (const [i, r] of lie.entries()) for (const q of lie.slice(i + 1)) assert.ok(r[2] <= q[0] + 1 || q[2] <= r[0] + 1 || r[3] <= q[1] + 1 || q[3] <= r[1] + 1, 'no button lies on another');
    await ready(p, 0, 1); await forget(p); const two = await both('.bx-b.block'); assert.ok(Math.abs(two[0][0] - two[1][0]) > 300, 'one at each side'); await touch(p, 'touchStart', two); await did(p, 0, 'block'); await did(p, 1, 'block'); await touch(p, 'touchEnd');
    // One keyboard for two.
    await ready(p, 0, 1); await forget(p); await p.keyboard.press('w'); await p.keyboard.press('ArrowUp'); await did(p, 0, 'wallop'); await did(p, 1, 'wallop');
  },
  async crowd(b) {
    const all = await room(b, ['Ann', 'Gran', 'Tom'], { size: [320, 568] }), [ann] = all; await choose(ann, 'box', until); await ann.click('#b-start'); await Promise.all(all.map((p) => until(p.nick + ' may choose', () => inside(p, 'box'))));
    // On a computer that stands still for long the twenty seconds may be over by now, and then the phone has chosen all by itself.
    await Promise.all(all.map((p) => until(p.nick + ' has chosen', () => p.evaluate(() => { const b = document.querySelector('.bx-pick'), e = b.querySelector('.big'); if (b.hidden || (e && e.disabled)) return true; if (e) e.click(); return false; })))); await Promise.all(all.map((p) => until('two in the ring', () => p.evaluate(() => !!window.__game.game.S.two)))); const of = await Promise.all(all.map(hands)), fan = all.find((_, i) => !of[i].length), boxers = all.filter((p) => p !== fan); assert.ok(fan && boxers.length === 2, 'two box, one watches');
    await Promise.all(all.map(live)); for (const p of all) await diary(p); assert.equal(await fan.locator('.bx-b:visible').count(), 0, 'the crowd has no boxing gloves'); assert.equal(await fan.locator('.bx-j:visible').count(), 4); assert.deepEqual(await outside(fan, HUD), []); await snap(fan, 'watching');
    // A snowball: it flies for a moment, everybody sees it land, and then the thrower has to wait.
    const heard = (p) => p.evaluate(() => { const g = window.__game.game; if (g.heardAll) return; g.heardAll = []; const was = g.felt; g.felt = function (e, F) { g.heardAll.push(e.e + (e.w ?? '')); return was.call(g, e, F); }; }); for (const p of all) await heard(p);
    await tap(fan, '.bx-j.snow1'); await Promise.all(all.map((p) => until(p.nick + ' sees it land', () => p.evaluate(() => window.__game.game.heardAll.includes('snow1')), 30000))); assert.ok(await fan.evaluate(() => document.querySelector('.bx-jeers').classList.contains('off')), 'one at a time'); await snap(fan, 'thrown');
    // The boxers punch: the others see it as well, and it is the same fight everywhere (whatever is "out of step" makes this test fail).
    for (const p of boxers) await forget(p); await forget(fan); const [w] = await hands(boxers[0]); await ready(boxers[0], w); await tap(boxers[0], '.bx-b.wallop'); await Promise.all(all.map((p) => did(p, w, 'wallop'))); await ready(boxers[1], 1 - w); await tap(boxers[1], '.bx-b.jab'); await Promise.all(all.map((p) => did(p, 1 - w, 'jab'))); await snap(boxers[0], 'boxing');
    const now = await Promise.all(all.map((p) => p.evaluate(() => { const g = window.__game.game; return [g.S.n, Math.round(g.clock())]; }))); assert.ok(now.every((x) => x[0] === now[0][0]) && Math.max(...now.map((x) => x[1])) - Math.min(...now.map((x) => x[1])) < 4000, 'one clock: ' + now);
  },
};
test(parts[part]);
