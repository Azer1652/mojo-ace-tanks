// Something goes wrong while a game is being built, once. It has to start all the same.
// Run: node tests/mishap.e2e.cjs [tanks|race|kart|rally|golf|box|yule|curl|ice|drop|bomb|sled|stack|snow]
const { assert, BASE, room, test, phone } = require('./kit.cjs'), kinds = process.argv[2] ? [process.argv[2]] : ['tanks', 'race', 'kart', 'rally', 'golf', 'box', 'yule', 'curl', 'ice', 'drop', 'bomb', 'sled', 'stack', 'snow', 'spoilt'], NAMES = { tanks: 'Tanks', race: 'Race', kart: 'Kart race', rally: 'Sleigh Rally', golf: 'Mini golf', box: 'Silent Fight', yule: 'Yule Nukem', curl: 'Curling', ice: 'Thin ice', drop: 'Chimney drop', bomb: 'Bauble Bombers', sled: 'Sled bumping', stack: 'Gift Tower', snow: 'Snowball Fight' };
test(async (b) => {
  // A guest's page is spoilt for good: nothing can be built on it any more. It has to get itself a fresh page and be back in the race, without a tap.
  if (kinds.includes('spoilt')) {
    const odd = () => false, [host, guest] = await room(b, ['Host', 'Ann'], { size: [300, 540], draw: [0.15, 500], odd });
    await guest.evaluate(async () => { window.__spoilt = true; (await import(new URL('js/race/view.js', location.href))).View.prototype.landscape = () => { throw new Error('on purpose'); }; });
    await host.locator('#games-row button', { has: host.locator('b', { hasText: /^Race$/ }) }).click(); await host.click('#b-start'); const t = Date.now(); await guest.waitForFunction(() => window.__game && window.__game.game.demo === false, null, { timeout: 30000 });
    await guest.waitForFunction(() => { if (window.__spoilt || !window.__game) return false; const g = window.__game.game, v = g.view; return !g.demo && g.S && v.built === g.S.track && v.cars.length === g.S.players.length && g.S.me >= 0 && g.clock() > 0; }, null, { timeout: 60000 });
    console.log('ok a spoilt page gets itself a fresh one and is back in the race after', ((Date.now() - t) / 1000).toFixed(0), 's'); for (const p of [host, guest]) await p.context().close();
  }
  for (const kind of kinds.filter((k) => k !== 'spoilt')) for (const what of kind === 'tanks' ? ['touch', 'syncPlayers'] : kind === 'golf' ? ['setPlayers', 'mood'] : kind === 'box' ? ['fight', 'portrait'] : kind === 'yule' ? ['heroes', 'weapon'] : kind === 'curl' ? ['setPlayers', 'mood'] : ['ice', 'drop'].includes(kind) ? ['setPeople', 'mood'] : kind === 'bomb' ? ['setTop', 'setMen'] : kind === 'sled' ? ['setTop', 'setRiders'] : kind === 'stack' ? ['setMatch', 'setRecords'] : kind === 'snow' ? ['square', 'fresh'] : ['road', 'dress']) {
    const p = await phone(b, { size: [320, 568], odd: () => false /* what we break, it reports */ }); await p.goto(BASE); await p.fill('#home-me input', 'Ann'); await p.click('#b-solo');
    if (kind !== 'tanks') await p.locator('#games-row button', { has: p.locator('b', { hasText: new RegExp(`^${NAMES[kind]}$`) }) }).click();
    // The first time only, and only in the match: the view of this game is made on the spot.
    await p.evaluate(async ([kind, what]) => {
      const P = (await import(new URL({ tanks: 'js/view.js', golf: 'js/golf/view.js', box: 'js/box/view.js', yule: 'js/yule/view.js', curl: 'js/curl/view.js', ice: 'js/ice/view.js', drop: 'js/drop/view.js', bomb: 'js/bomb/view.js', sled: 'js/sled/view.js', stack: 'js/stack/view.js', snow: 'js/snow/view.js' }[kind] || 'js/race/view.js', location.href))).View.prototype, was = P[what];
      P[what] = function (...a) { if (!window.__game.game.demo && !window.__broke) { window.__broke = true; throw new Error('on purpose'); } return was.apply(this, a); };
    }, [kind, what]);
    await p.click('#b-start');
    await p.waitForFunction((kind) => {
      const g = window.__game.game, v = g.view; if (!window.__broke || g.demo || !g.S) return false;
      if (kind === 'box') return g.S.phase === 'pick' && v.men.length === 1 && [...document.querySelectorAll('.bx-grid button')].filter((e) => e.offsetParent && !e.disabled).length === 8;
      if (kind === 'yule') return g.live() && v.on && v.people.length === g.S.players.length && !!v.held && v.cn > 5;
      if (kind === 'curl') return v.made === g.S.id && v.kit.size === g.S.players.length && v.sweepers.length === 2 && v.C && v.stage.children.length > 4 && v.dome;
      if (kind === 'ice') return v.made === g.S.n && v.men.filter(Boolean).length === g.S.on.length && v.layers.length === g.L.n && !!v.water && !!v.dome && g.now() > 0;
      if (kind === 'drop') return v.made === g.S.n && v.men.filter(Boolean).length === g.S.on.length && v.houses.length === g.st.houses.length && !!v.ground && g.now() > 0;
      if (kind === 'bomb') return v.made === g.S.n && v.men.filter(Boolean).length === g.S.on.length && v.stage.children.length >= 3 && !!v.floor && !!v.G && g.now() > 0;
      if (kind === 'sled') return v.made === g.S.n && v.men.filter(Boolean).length === g.S.on.length && v.deck.children.length >= 3 && v.lift.children.length === 2 && !!v.dome && g.now() > 0;
      if (kind === 'stack') return v.id === g.S.id && v.people.size === g.S.players.length && !!v.records[0] === !!g.S.record.high && !!g.L && g.S.phase === 'play';
      if (kind === 'snow') return g.S.phase === 'play' && g.clock() > 0 && v.men.length === g.S.players.length && v.men.every(Boolean) && v.mine.length === 1 && g.me.length === 1 && !!g.pair[0].man();
      return kind === 'golf' ? v.whole && v.course === g.C && g.can() : kind === 'tanks' ? v.tanks.length === g.S.players.length && g.phase === 'aim' : v.built === g.S.track && v.cars.length === g.S.players.length && g.lap && g.clock() > 0;
    }, kind, { timeout: 40000 }).catch(async (e) => { console.log(await p.evaluate(() => JSON.stringify([window.__broke, window.__errs]))); throw new Error(`${kind}, ${what}: ${e.message.slice(0, 200)}`); });
    assert.ok(await p.evaluate(() => [...document.querySelectorAll('.screen')].every((e) => e.hidden)), 'no notice in the way'); console.log('ok', kind, 'recovers from', what); await p.context().close();
  }
});
