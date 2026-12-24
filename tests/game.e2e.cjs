// The usual tests for any game: everything that has to work, whatever the game is about. A new game only needs an entry in tests/players.cjs.
// Run: node tests/game.e2e.cjs <game> alone|shared|phones [folder for screenshots]
//   alone    against elves: every setting, upright and sideways, a page that reloads halfway, the results, and once more
//   shared   two people and one phone, which goes round
//   phones   a TV that hosts and two phones, one of which drops out and comes back. The same results everywhere, and then another game
const { assert, test, open, room, outside, screens, until, snapper, ROOM } = require('./kit.cjs'), { PLAYERS, choose, inside, play, going, who, hurry, stop, results } = require('./players.cjs');
const [kind, part = 'alone', shots] = process.argv.slice(2), snap = snapper(shots, `${kind}-${part}-`), HUD = '#hud button, #round, #clock, #status, #chips .chip, #race canvas'; assert.ok(PLAYERS[kind], `tests/players.cjs has no "${kind}"`);
const starts = (p) => until(`${p.nick} is in the ${kind}`, () => inside(p, kind)), fine = async (p, what) => assert.deepEqual(await outside(p, HUD), [], what);
const over = (p) => until(`${p.nick} sees the results`, () => results(p), 150000);

const parts = {
  async alone(b) {
    const p = await open(b, 'Ann', { draw: 0.5 }); await p.click('#b-solo'); await choose(p, kind, until, {});
    // Every button in the lobby does something, and none sticks out.
    const n = await p.locator('#settings .opt').count(); for (let i = 0; i < n; i++) { const o = p.locator('#settings .opt').nth(i); for (let k = 0; k < Math.min(4, await o.locator('button').count()); k++) { const x = o.locator('button').nth(k); await x.click(); await until('the setting is chosen', () => x.evaluate((e) => e.classList.contains('on')), 5000); } }
    assert.ok(await p.evaluate(() => { const l = document.querySelector('#lobby'); return l.scrollWidth <= l.clientWidth + 1; }), 'the lobby is not wider than the phone'); await snap(p, 'lobby');
    await choose(p, kind, until); await p.click('#b-start'); await starts(p); await play(p, kind); await until('it gets going', () => going(p, kind), 90000);
    await fine(p, 'upright'); await snap(p, 'upright'); await p.setViewportSize({ width: 740, height: 360 }); await p.waitForTimeout(600); await fine(p, 'sideways'); await snap(p, 'sideways'); await p.setViewportSize({ width: 360, height: 740 });
    // The page reloads halfway: the match is still there.
    const who = () => p.evaluate(() => window.__game.game.S.players.map((q) => q.name).join()), was = await who(); await p.reload(); await p.click('#b-again-one'); await starts(p); assert.equal(await who(), was, 'the same match'); await play(p, kind); await until('it goes on', () => going(p, kind), 90000);
    await hurry(p, kind); await over(p); await stop(p); await p.waitForTimeout(300); await snap(p, 'results'); assert.equal(await p.locator('#res-list li').count(), was.split(',').length, 'everyone is in the results'); assert.match(await results(p), /Ann/);
    await p.click('#b-again'); await starts(p); await until('a new match', async () => !(await screens(p))); await p.click('#b-menu'); assert.ok((await p.textContent('#m-help-t')).trim(), 'the menu explains the game'); await p.click('#m-leave'); await until('home again', () => p.evaluate(() => !!window.__game.game.demo && !document.getElementById('home').hidden));
  },
  async shared(b) {
    const p = await open(b, 'Tom', { draw: 0.5 }), had = new Set(); await p.click('#b-pass'); await p.fill('#local-name', 'Gran'); await p.click('#local-add'); await p.click('#b-bot'); await choose(p, kind, until); await p.click('#b-start'); await starts(p); await play(p, kind); // the first may already have the phone in hand
    await until('the results', async () => {
      if (await p.isVisible('#pass')) { await snap(p, 'pass'); await p.click('#pass-go'); await play(p, kind); p.hurried = false; }
      if (await results(p)) return true; const n = await inside(p, kind) && await who(p, kind); if (n) had.add(n); if (!p.hurried && n && await going(p, kind)) { p.hurried = true; await hurry(p, kind); }
    }, 240000); await stop(p); await snap(p, 'results'); assert.deepEqual([...had].sort(), ['Gran', 'Tom'], 'both of them had a turn'); assert.match(await results(p), /Gran/); assert.match(await results(p), /Tom/); assert.equal(await p.locator('#res-list li').count(), 3);
  },
  async phones(b) {
    const [tv, gran, tom] = await room(b, ['Screen', 'Gran', 'Tom'], { size: [320, 568], host: { size: [1100, 620], hasTouch: false, isMobile: false } }), all = [tv, gran, tom]; await tv.click('#tv'); await choose(tv, kind, until); await tv.click('#b-start');
    for (const p of all) await starts(p); for (const p of [gran, tom]) await play(p, kind); await Promise.all(all.map((p) => until(`${p.nick} sees everyone play`, () => going(p, kind), 120000))); for (const p of all) { await fine(p, p.nick); await snap(p, p.nick); }
    // Tom's page is gone for a moment.
    await tom.goto('about:blank'); await tom.waitForTimeout(1500); await tom.goto(`${ROOM}&room=${tv.code}`); await tom.waitForFunction(() => window.__game); if (await tom.isVisible('#join-go')) await tom.click('#join-go'); await starts(tom); await until('Tom has a seat again', () => tv.evaluate(() => window.__game.ses.host.roster.filter((r) => r.on && !r.bot).length === 2)); await play(tom, kind); await until('Tom plays on', () => going(tom, kind), 120000);
    for (const p of all) await hurry(p, kind); await Promise.all(all.map(over)); await tv.waitForTimeout(1500); const ends = await Promise.all(all.map(results)); for (const e of ends) assert.equal(e, ends[0], 'the same results everywhere'); assert.match(ends[0], /Gran/); assert.match(ends[0], /Tom/); await snap(tv, 'results');
    // And on to another game, in the same room.
    const next = kind === 'tanks' ? 'race' : 'tanks'; for (const p of all) await stop(p); await tv.evaluate(() => window.__game.ses.host.toLobby()); await choose(tv, next, until); await tv.click('#b-start'); await Promise.all(all.map((p) => until(`${p.nick} is in the ${next}`, () => inside(p, next))));
  },
};
test(parts[part]);
