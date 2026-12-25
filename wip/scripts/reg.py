import re
def ed(p, *prs):
    s=open(p).read()
    for a,b in prs:
        assert s.count(a)==1,(p,a,s.count(a)); s=s.replace(a,b)
    open(p,'w').write(s)
ed('js/sled/play.js',("    const p = this.F.T.now.s[i]; if (!p || p.fell || this.outs.has(i)) return; const a = this.lean(i);","    const p = this.F.T.now.s[i]; if (!p || p.fell || this.outs.has(i)) return; if (this.want) return this.F.press(i, t, this.want(i, t)); const a = this.lean(i);"))
ed('package.json',("tests/ice.test.mjs ","tests/ice.test.mjs tests/sled.test.mjs "))
ed('tests/list.mjs',("'tanks race kart golf box yule curl ice stack snow'","'tanks race kart golf box yule curl ice sled stack snow'"),("for (const g of ['race', 'kart', 'golf', 'box', 'yule', 'curl', 'ice', 'stack'","for (const g of ['race', 'kart', 'golf', 'box', 'yule', 'curl', 'ice', 'sled', 'stack'"),("for (const g of ['box', 'yule', 'curl', 'ice', 'stack'","for (const g of ['box', 'yule', 'curl', 'ice', 'sled', 'stack'"),("'ice shared', 'ice net', 'mishap ice']);","'ice shared', 'ice net', 'mishap ice']);\nadd('browser', 'sled', ['sled solo', 'sled solo 740,360', 'sled shared', 'sled net', 'mishap sled']);"),("'tanks', 'race', 'kart', 'golf', 'box', 'yule', 'curl', 'ice', 'stack'","'tanks', 'race', 'kart', 'golf', 'box', 'yule', 'curl', 'ice', 'sled', 'stack'"))
ed('tests/live.e2e.cjs',("yule,curl,ice,stack,snow   only","yule,curl,ice,sled,stack,snow   only"),("yule,curl,ice,stack,snow').split","yule,curl,ice,sled,stack,snow').split"))
ed('tests/webkit.e2e.cjs',("curl|ice|stack","curl|ice|sled|stack"),("'curl', 'ice', 'stack'","'curl', 'ice', 'sled', 'stack'"))
ed('.github/workflows/pages.yml',("curl ice stack snow","curl ice sled stack snow"))
ed('tests/mishap.e2e.cjs',("curl|ice|stack","curl|ice|sled|stack"),("'curl', 'ice', 'stack', 'snow', 'spoilt'","'curl', 'ice', 'sled', 'stack', 'snow', 'spoilt'"),("ice: 'Thin ice', ","ice: 'Thin ice', sled: 'Sled bumping', "),("kind === 'ice' ? ['setPeople', 'mood']","kind === 'ice' ? ['setPeople', 'mood'] : kind === 'sled' ? ['setTop', 'setRiders']"),("ice: 'js/ice/view.js', ","ice: 'js/ice/view.js', sled: 'js/sled/view.js', "),("      if (kind === 'stack') return","      if (kind === 'sled') return v.made === g.S.n && v.men.filter(Boolean).length === g.S.on.length && v.deck.children.length >= 3 && v.lift.children.length === 2 && !!v.dome && g.now() > 0;\n      if (kind === 'stack') return"))
ed('tests/sound.test.mjs',("'js/ice/sounds.js', ","'js/ice/sounds.js', 'js/sled/sounds.js', "))
ed('tests/sound.e2e.cjs',("{ ice } = await import('./js/ice/sounds.js'), ","{ ice } = await import('./js/ice/sounds.js'), { sled } = await import('./js/sled/sounds.js'), "),("() => ice[n](1)); ","() => ice[n](1)); A.pack('sled'); await get('sled'); for (const n in sled) await go('sled.' + n, () => sled[n](n === 'slide' ? 0.6 : 1)); "),("'curl', 'ice', 'stack', 'snow', 'orchestra'","'curl', 'ice', 'sled', 'stack', 'snow', 'orchestra'"),("['Thin ice', ['icecount', 'icego', 'icecrack', 'icesnap']], ","['Thin ice', ['icecount', 'icego', 'icecrack', 'icesnap']], ['Sled bumping', ['sledcount', 'sledgo', 'sledbump', 'sleddash']], "),("'Thin ice': 'ice', ","'Thin ice': 'ice', 'Sled bumping': 'sled', "))
ed('tests/players.cjs',("PLAYERS.stack = {","""PLAYERS.sled = {
  set: { Rounds: '3', 'The ice is': 'Slippery', Mountain: 'The Pudding' },
  /** Leans and dashes like a clever elf, for everybody on this device at once, and goes on when the score has been seen. */
  play: () => import(new URL('js/sled/bot.js', location.href)).then((B) => { const g = window.__game.game, minds = new Map(); window.__hand = setInterval(() => { const b = [...document.querySelectorAll('.sl-card .big')].find((e) => e.offsetParent); if (b) b.click(); }, 300);
    g.want = (i, at) => { const key = g.S.n + ':' + i; if (!minds.has(key)) minds.set(key, B.memory()); return B.wish(g.L, g.F.T.now, i, minds.get(key), B.SKILL.hard, at, Math.random, g.F.T.balls); }; }),
  going: () => { const g = window.__game.game, S = g.S; return S.r > 0 || S.h > 0 || !!g.closed || g.now() > 240; },
  who: () => { const g = window.__game.game, l = g.own.filter((i) => g.playing(i)); return l.length && g.now() > 0 && g.S.players[l[Math.floor(Math.random() * l.length)]].name; },
  /** This round is the last one, and the mountain has only seconds left. The same for everybody, or they would not see the same. */
  hurry: () => { const { game: g, ses } = window.__game, h = ses && ses.host; for (const M of [g.S, h && h.M]) if (M) { M.rounds = Math.min(M.rounds, M.r + 1); M.groups.length = Math.min(M.groups.length, M.h + 1); } if (h && h.M && h.phase === 'play' && !h.endAt) h.hurry(); },
};

PLAYERS.stack = {"""))
ed('tests/chaos.mjs',("import { wish, memory, SKILL } from '../js/ice/bot.js';","import { wish, memory, SKILL } from '../js/ice/bot.js';\nimport * as sledBot from '../js/sled/bot.js';"),("const stack = {\n","""const sled = {
  name: 'Sled bumping', id: (M) => M.id, step: (h) => `${h.M.n}:${h.phase}:${h.T ? h.T.base.s.map((p) => (p ? (p.fell ? 1 : 0) : '')).join('') + ':' + Math.floor(h.T.base.t / 240) : ''}:${[...h.ready]}`, state: (h) => h.M,
  set: (set, pick) => { set('Rounds', pick(['3', '3', '5'])); set('The ice is', pick(['Frosty', 'Slippery', 'Like soap'])); set('Mountain', pick(['Another one every round', 'The Doughnut', 'The Two Humps', 'The Merry-go-round'])); },
  /** Everybody on this phone steers about as well as a sleepy elf, and those who are out roll a snowball now and then. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.cardEl) return; if (!g.cardEl.hidden) { const b = g.cardEl.querySelectorAll('button')[0]; if (b && R() < 0.05) b.click(); return; }
    if (!g.tame) { g.tame = new Map(); g.want = (i, at) => { const key = g.S.n + ':' + i; if (!g.tame.has(key)) g.tame.set(key, sledBot.memory()); return sledBot.wish(g.L, g.F.T.now, i, g.tame.get(key), sledBot.SKILL.easy, at, R, g.F.T.balls); }; }
    if (g.own.length === 1 && g.outs.has(g.own[0]) && R() < 0.02) g.lob(R() * 300, R() * 500);
  },
};
const stack = {
"""),("yule, curl, ice, stack, snow };","yule, curl, ice, sled, stack, snow };"))
