// Someone who can play each game. With this, a game gets all of the usual tests: alone, on one shared phone, on several phones
// (tests/game.e2e.cjs), in Safari's engine (tests/webkit.e2e.cjs), and between different browsers (tests/live.e2e.cjs).
//
// A new game needs one entry here, under its name in js/games.js, and its lines in tests/list.mjs. Every function runs inside the page:
//   set     what to choose in the lobby for a short match: { label: button }
//   play    from now on this device plays by itself, by the same road as a finger. Whatever it repeats goes into window.__hand.
//   going   is everyone really playing?
//   who     whose turn is it on this device? A name, or nothing.
//   hurry   (if a match takes long) jump to just before the end. Runs on each device, also on the one with the referee.
const PLAYERS = {
  tanks: {
    set: { Goal: 'Most points', Rounds: '5', 'Time to aim': 'No limit' },
    play: () => { window.__hand = setInterval(() => { const g = window.__game.game; if (g.cur && g.phase === 'aim' && performance.now() > g.readyAt) document.getElementById('fire').click(); }, 400); },
    going: () => window.__game.game.S.n >= 1,
    who: () => { const g = window.__game.game; return g.cur && g.S.players[g.cur.i].name; },
    hurry: () => { const { game: g, ses } = window.__game; for (const S of [g.S, ses.host && ses.host.S]) if (S) S.cfg.rounds = 3; },
  },
  race: {
    set: { Track: 'Gingerbread Ring', Laps: '2' },
    /** Two thumbs, no more. */
    play: () => import(new URL('js/race/car.js', location.href)).then((C) => { const g = window.__game.game; g.hands = () => { if (!g.S || !g.cars[g.S.me]) return { steer: 0, brake: false }; const a = C.autopilot(g.cars[g.S.me].c, g.t); return { steer: Math.abs(a.steer) > 0.35 ? Math.sign(a.steer) : 0, brake: !!a.brake }; }; }),
    going: () => { const g = window.__game.game; return g.view.cars.length === g.cars.length && g.cars.every((k) => !k.on || k.c.dist > 60 || k.done); },
    who: () => { const S = window.__game.game.S; return S.players[S.me] && !S.wait && S.players[S.me].name; },
    hurry: () => { const g = window.__game.game, S = g.S, c = g.cars[S.me] && g.cars[S.me].c; if (!c) return; c.dist += Math.max(0, S.laps - 1 - Math.floor(c.dist / g.t.len)) * g.t.len; g.lap.n = S.laps - 1; },
  },
  golf: {
    set: { Holes: '3' },
    /** Putts like a clever elf. */
    play: () => Promise.all(['js/golf/bot.js', 'js/golf/sim.js'].map((f) => import(new URL(f, location.href)))).then(([B, R]) => { window.__hand = setInterval(() => {
      const g = window.__game.game; if (!g.C || !g.S || !g.can || !g.can() || g.view.course !== g.C) return; const hit = B.decide(g.C, g.balls.get(g.turn), 'hard', R.cupOf(g.who(g.turn).boost), Math.ceil(g.now()) + 5), v = Math.hypot(hit.vx, hit.vz); let lo = 0, hi = 1; for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (R.speedOf(m) < v) lo = m; else hi = m; }
      g.aim = { yaw: Math.atan2(hit.vx, hit.vz), pull: lo }; g.shoot(); }, 700); }),
    going: () => window.__game.game.S.h >= 1,
    who: () => { const g = window.__game.game; return g.turn && g.who(g.turn) && g.who(g.turn).name; },
    hurry: () => { const h = window.__game.ses.host; if (h) h.M.holes.length = Math.min(h.M.holes.length, h.M.h + 1); },
  },
  box: {
    set: { 'More than two': 'Knockout', 'The final': 'One bout' },
    /** Boxes like a clever elf, and taps on whatever asks for a tap. */
    play: () => import(new URL('js/box/bot.js', location.href)).then((B) => { let bout = '', minds; window.__hand = setInterval(() => {
      const g = window.__game.game, S = g.S; if (!S || g.demo) return; const b = [...document.querySelectorAll('.bx-pick > .big, .bx-card .big')].find((e) => e.offsetParent && !e.disabled); if (b) b.click(); if (!g.live()) return;
      if (bout !== S.id + ':' + S.n) { bout = S.id + ':' + S.n; minds = [0, 1].map(() => B.newMind('hard')); } for (const w of g.hands) for (const a of B.think(g.R.F, w, minds[w])) g.press(w, a); }, 50); }),
    going: () => { const { S, R } = window.__game.game; return S.n > 1 || S.phase === 'after' || S.phase === 'over' || (!!R && R.F.k > 90); },
    who: () => { const g = window.__game.game; return g.live && g.live() && g.hands.length && g.S.two[g.hands[Math.floor(Math.random() * g.hands.length)]].name; }, // two of them may be at it together
    /** The bell rings after a few seconds, in this bout and in all that follow. */
    hurry: () => { const h = window.__game.ses.host; if (!h || h.short) return; h.short = setInterval(() => { const s = window.__game.ses; if (!s || s.host !== h) return clearInterval(h.short); const R = h.reel; if (h.phase !== 'fight' || !R || R.sure.over || R.F.over || R.sure.left < 480) return; R.sure.left = 300; R.rewind(); h.tell(); }, 400); },
  },
};
PLAYERS.yule = {
  set: { 'The toys are': 'A bit cross', 'Start at': '1. The Village' },
  /** Walks, turns and shoots like a clever elf, with the same two thumbs as anybody. */
  play: () => Promise.all(['js/yule/bot.js', 'js/yule/levels.js', 'js/yule/world.js', 'js/yule/way.js'].map((f) => import(new URL(f, location.href)))).then(([B, { level }, { paths, cellAt }, { through }]) => {
    const g = window.__game.game; let mind, of; g.pads.read = (dt) => {
      const S = g.S, h = g.h; if (!S || !h || h.down || !g.live()) return { ahead: 0, side: 0, turn: 0, fire: false, looks: false }; if (of !== S.id) { of = S.id; mind = B.newMind('hard'); } const L = level(S.level), open = [...g.open], may = through(L, open, S.keys), a = h.a; let way; const reach = (t) => (way ||= paths(L, [h], may))[cellAt(L, t.x, t.y)] < 40;
      const d = B.think({ L, W: { foes: g.near, shots: [], k: Math.floor(g.clock() / 50), open }, open: g.open, may, men: g.men.map((k, i) => ({ h: i === S.me ? h : k, down: k.down, out: k.out, away: k.away, bot: true })), keys: S.keys, done: S.done, taken: g.men.map((k) => k.taken), reach }, S.me, mind, dt), turn = h.a - a; h.a = a; return { ...d, turn, looks: true };
    };
  }),
  going: () => { const g = window.__game.game, S = g.S; return S.phase === 'won' || S.phase === 'over' || (S.phase === 'play' && !S.hold && g.clock() > S.base * 50 + 2500); },
  who: () => { const g = window.__game.game, S = g.S; return g.live && g.live() && S.players[S.me].name; },
  /** Straight to the way out, or to a boss who is tired. On a shared phone, first the next one gets a turn. */
  hurry: () => import(new URL('js/yule/levels.js', location.href)).then(({ level }) => {
    const { game: g, ses } = window.__game, h = ses.host, out = () => { const S = g.S, q = level(S.level).exit[0]; if (h && h.W) for (const f of h.W.foes) if ('BUM'.includes(f.kind)) f.hp = Math.min(f.hp, 80); if (q && g.h && !g.h.down) Object.assign(g.h, { x: q.x, y: q.y + 0.5, z: 0, vx: 0, vy: 0 }); };
    if (!h || !h.S.heats) return out(); h.turnEnds = h.W.k * 50 + 1500; const t = setInterval(() => { if (h.phase === 'over') clearInterval(t); else if (h.turn && g.live()) { clearInterval(t); setTimeout(out, 2500); } }, 200);
  }),
};
PLAYERS.kart = PLAYERS.race;
PLAYERS.rally = {
  ...PLAYERS.race, set: { Races: '3', Laps: '1' },
  /** A thumb that points as an elf would, three buttons, and whatever there is to tap in between: how it works, the scores, and something from the workshop. */
  play: () => import(new URL('js/rally/sim.js', location.href)).then((R) => {
    const g = window.__game.game; window.__hand = setInterval(() => { const l = [...document.querySelectorAll('.ra-card .big, .ra-shelf button:enabled')].filter((e) => e.offsetParent); if (l.length) l[Math.floor(Math.random() * l.length)].click(); }, 500);
    g.hands = () => { const k = g.S && g.cars[g.S.me]; if (!k || !g.K) return { aim: null, steer: 0 }; const w = R.think(k.c, g.S.me, g.t, {}, 'hard', 1, g.clock(), g.cars.map((q, i) => ({ i, x: q.c.x, z: q.c.z, vx: q.c.vx, vz: q.c.vz, s: q.c.s, d: q.c.d, dist: q.c.dist, out: !!(q.bits & 3072) || !!g.S.done[i] })), g.K); g.last = { aim: w.aim, t: performance.now() }; return { ...w, steer: 0, brake: false }; }; }),
  going: () => { const g = window.__game.game; return g.M.r > 0 || !!g.S.over || g.clock() > 3000; },
  /** This race is the last one, for everybody, and it goes to this lap. */
  hurry: () => { const { game: g, ses } = window.__game, h = ses && ses.host; for (const o of [g, h]) if (o && o.S && o.M) { if (!o.S.over && (!h || !/card|shop/.test(h.phase))) o.M.of = Math.min(o.M.of, o.M.r + 1); else o.M.of = Math.min(o.M.of, o.M.r + 2); o.S.laps = 1; } },
};
PLAYERS.curl = {
  set: { Play: 'Santas v Elves', Ends: '2', 'Time for each': 'No limit' },
  /** Throws like a clever elf, sweeps for its own team, and goes on when the score has been seen. */
  play: () => Promise.all(['js/curl/bot.js', 'js/curl/sim.js'].map((f) => import(new URL(f, location.href)))).then(([B, R]) => { window.__hand = setInterval(() => {
    const g = window.__game.game, S = g.S; if (!S || g.demo) return; const b = [...document.querySelectorAll('.cu-card .big')].find((e) => e.offsetParent); if (b) return b.click(); if (g.may && g.may()) { g.held = true; return; }
    if (!g.can || !g.can()) return; const p = g.man(g.turn), hit = B.decide(S.stones, p, S.sides, 'hard', S.order.length - S.k - 1); g.bend(hit.w); g.aiming(Math.atan2(hit.vx, hit.vz), R.pullOf(Math.hypot(hit.vx, hit.vz))); g.shoot(); }, 300); }),
  going: () => { const S = window.__game.game.S; return S.e > 0 || S.phase !== 'play' || S.k >= 2; },
  who: () => { const g = window.__game.game, r = g.S && g.S.run, id = g.turn || (r && g.seats.has(r.id) ? r.id : null); return id && g.man(id).name; }, // aiming takes a hand like this no time at all, so also while the stone slides
  /** Two more stones, and no more ends. */
  hurry: () => { const { game: g, ses } = window.__game; for (const M of [g.S, ses.host && ses.host.M]) if (M) { M.ends = Math.min(M.ends, M.e + 1); M.order.length = Math.min(M.order.length, M.k + 2); } },
};
PLAYERS.ice = {
  set: { Rounds: '3', 'The ice is': 'thinner', Lake: 'The Duck Pond' },
  /** Runs like a clever elf, for everybody on this device at once, and goes on when the score has been seen. */
  play: () => import(new URL('js/ice/bot.js', location.href)).then((B) => { const g = window.__game.game, minds = new Map(); window.__hand = setInterval(() => { const b = [...document.querySelectorAll('.ic-card .big')].find((e) => e.offsetParent); if (b) b.click(); }, 300);
    g.want = (i, at) => { const key = g.S.n + ':' + i; if (!minds.has(key)) minds.set(key, B.memory()); return B.wish(g.men[i].p, minds.get(key), g.L, g.gone, at, g.men.filter(Boolean).map((k) => (k === g.men[i] ? k.p : { ...k.s, wet: k.wet })).filter((s) => s.x !== undefined), B.SKILL.hard, g.gifts); }; }),
  going: () => { const g = window.__game.game, S = g.S; return S.r > 0 || S.h > 0 || !!g.closed || g.now() > 240; },
  who: () => { const g = window.__game.game, l = g.own.filter((i) => g.playing(i)); return l.length && g.now() > 0 && g.S.players[l[Math.floor(Math.random() * l.length)]].name; },
  /** This round is the last one, and the ice is as thin as paper. */
  hurry: () => { const { game: g, ses } = window.__game; for (const M of [g.S, ses.host && ses.host.M]) if (M) { M.rounds = Math.min(M.rounds, M.r + 1); M.groups.length = Math.min(M.groups.length, M.h + 1); M.hold = 14; } },
};
PLAYERS.drop = {
  set: { Flights: '2', 'The sky is': 'lively' },
  /** Flies like a clever elf, for everybody on this device, and goes on when the score has been seen. */
  play: () => Promise.all(['js/drop/bot.js', 'js/drop/sim.js'].map((f) => import(new URL(f, location.href)))).then(([B, R]) => { const minds = new Map(); let card = 0; window.__hand = setInterval(() => {
    const g = window.__game.game, S = g.S; if (!S || g.demo || document.body.dataset.game !== 'drop') return; /* the next game has other hands */ if (++card % 10 === 0) { const b = [...document.querySelectorAll('.dr-card .big')].find((e) => e.offsetParent); if (b) b.click(); } const at = Math.floor(g.now());
    for (const i of g.own) { const k = g.men[i], key = S.n + ':' + i; if (!k || !g.playing(i) || g.hold || at < -100) continue; if (!minds.has(key)) minds.set(key, B.mind()); const w = B.steer(k.p, minds.get(key), g.st, at, B.SKILL.hard, { sack: R.inSack(k.sack, at), shut: at < 1, boost: S.players[i].boost, treats: g.st.treats.filter((t) => !g.asked.has(t.i)) }); k.p.tx = w.x; k.p.ty = w.y; if (w.drop) g.letGo(i); } }, 33); }),
  going: () => { const g = window.__game.game, S = g.S; return !!S && (S.phase === 'over' || S.r > 0 || S.h > 0 || !!g.closed || g.now() > 240); },
  who: () => { const g = window.__game.game, l = g.own.filter((i) => g.playing(i)); return l.length && g.now() > 0 && g.S.players[l[Math.floor(Math.random() * l.length)]].name; },
  /** This flight is the last one, and the street ends soon. */
  hurry: () => { const { game: g, ses } = window.__game; for (const M of [g.S, ses.host && ses.host.M]) if (M) { M.flights = Math.min(M.flights, M.r + 1); M.groups.length = Math.min(M.groups.length, M.h + 1); } },
};

PLAYERS.bomb = {
  set: { Rounds: '3', 'Snow falls after': '1 min', Board: 'Town Square' },
  /** Walks and lays baubles like a clever elf, for everybody on this device at once, and goes on when the score has been seen. */
  play: () => import(new URL('js/bomb/bot.js', location.href)).then((B) => { const g = window.__game.game, minds = new Map(); window.__hand = setInterval(() => { const b = [...document.querySelectorAll('.sl-card .big')].find((e) => e.offsetParent); if (b) b.click(); }, 300);
    g.want = (i, at) => { const key = g.S.n + ':' + i; if (!minds.has(key)) minds.set(key, B.memory()); return B.wish(g.L, g.F.T.now, i, minds.get(key), B.SKILL.hard, at, Math.random, g.F.T.balls, false); }; }),
  going: () => { const g = window.__game.game, S = g.S; return S.r > 0 || S.h > 0 || !!g.closed || g.now() > 240; },
  who: () => { const g = window.__game.game, l = g.own.filter((i) => g.playing(i)); return l.length && g.now() > 0 && g.S.players[l[Math.floor(Math.random() * l.length)]].name; },
  /** This round is the last one, and the snow starts falling at once. The same for everybody, or they would not see the same. */
  hurry: () => { const { game: g, ses } = window.__game, h = ses && ses.host; for (const M of [g.S, h && h.M]) if (M) { M.rounds = Math.min(M.rounds, M.r + 1); M.groups.length = Math.min(M.groups.length, M.h + 1); } if (h && h.M && h.phase === 'play' && !h.endAt) h.hurry(); },
};

PLAYERS.sled = {
  set: { Rounds: '3', 'The ice is': 'Slippery', Mountain: 'The Pudding' },
  /** Leans and dashes like a clever elf, for everybody on this device at once, and goes on when the score has been seen. */
  play: () => import(new URL('js/sled/bot.js', location.href)).then((B) => { const g = window.__game.game, minds = new Map(); window.__hand = setInterval(() => { const b = [...document.querySelectorAll('.sl-card .big')].find((e) => e.offsetParent); if (b) b.click(); }, 300);
    g.want = (i, at) => { const key = g.S.n + ':' + i; if (!minds.has(key)) minds.set(key, B.memory()); return B.wish(g.L, g.F.T.now, i, minds.get(key), B.SKILL.hard, at, Math.random, g.F.T.balls); }; }),
  going: () => { const g = window.__game.game, S = g.S; return S.r > 0 || S.h > 0 || !!g.closed || g.now() > 240; },
  who: () => { const g = window.__game.game, l = g.own.filter((i) => g.playing(i)); return l.length && g.now() > 0 && g.S.players[l[Math.floor(Math.random() * l.length)]].name; },
  /** This round is the last one, and the mountain has only seconds left. The same for everybody, or they would not see the same. */
  hurry: () => { const { game: g, ses } = window.__game, h = ses && ses.host; for (const M of [g.S, h && h.M]) if (M) { M.rounds = Math.min(M.rounds, M.r + 1); M.groups.length = Math.min(M.groups.length, M.h + 1); } if (h && h.M && h.phase === 'play' && !h.endAt) h.hurry(); },
};

PLAYERS.stack = {
  set: { 'Candy canes': '1' },
  /** Lets go when a clever elf would. When it has to be over soon, it is all thumbs. */
  play: () => Promise.all(['js/stack/bot.js', 'js/stack/sim.js'].map((f) => import(new URL(f, location.href)))).then(([B, R]) => { let n = -1, at = 0; window.__hand = setInterval(() => {
    const g = window.__game.game, S = g.S, L = g.L; if (!S || !L || !g.can || !g.can()) return; const soon = Math.ceil(g.now()) + 20;
    if (n !== S.n || at < soon - 90) { n = S.n; at = soon; if (window.__thumbs) while (Math.abs(R.craneAt(S.q, at)) < 2.7 && at < soon + 200) at++; else at = B.decide(S.T, S.q, S.winds, 'hard', soon); }
    if (g.now() >= at) g.drop(); }, 30); }),
  going: () => { const S = window.__game.game.S; return S.n >= 4 || S.phase === 'over'; }, // with one candy cane each it can be over sooner
  who: () => { const g = window.__game.game, S = g.S; return S && S.phase === 'play' && g.up() && g.seats.has(g.up().id) && g.up().name; },
  hurry: () => { window.__thumbs = true; const h = window.__game.ses.host; if (!h || !h.M) return; const M = h.M; for (const p of M.players) p.canes = Math.min(p.canes, 1);
    M.players.forEach((p, i) => { if (p.bot && !p.out && i !== M.turn && M.players.filter((q) => !q.out).length > 2) { p.canes = 0; p.out = ++M.outs; } }); }, // and most of the elves have had enough
};

PLAYERS.snow = {
  set: { Play: 'Santas v Elves', 'Time for each round': '1 min', Rounds: '1' },
  /** A finger in each half of the screen: comes up, slides to where a clever elf would aim, lets go, and taps when there is snow on it. */
  play: () => Promise.all(['js/snow/bot.js', 'js/snow/sim.js', 'js/snow/mates.js'].map((f) => import(new URL(f, location.href)))).then(([B, R, M]) => { const mind = [{ at: 0 }, { at: 0 }]; window.__hand = setInterval(() => {
    const g = window.__game.game, S = g.S; if (!S || g.demo || !g.pair) return; const next = [...document.querySelectorAll('.sn-ask .big, .sn-card .big')].find((e) => e.offsetParent && !e.disabled); if (next) return next.click();
    g.pair.forEach((s, n) => {
      const m = g.men[s.i], w = mind[n], r = s.rect, now = performance.now(); if (s.i < 0 || !m) return; const id = 90 + n, send = (type, x, y) => s.pad.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: id, clientX: x, clientY: y, isPrimary: true })), mid = [r.x + r.w / 2, r.y + r.h / 2];
      if (w.down && (!s.finger || !g.live())) { send('pointerup', w.x, w.y); w.down = false; } if (!g.live()) return;
      if (m.act === R.SNOW) { send('pointerdown', ...mid); send('pointerup', ...mid); w.down = false; return; }
      // Against the giant: the same finger, but what to do and where to aim is what a sharp elf on our side would think of.
      if (g.storm) {
        if (w.r !== g.S.r) { w.r = g.S.r; w.mind = { level: 'hard', at: 0 }; } const turn = r.turn ? -1 : 1, one = Math.max(280, Math.min(560, Math.min(r.w, r.h * 1.25)));
        for (const o of M.mate(g.F, s.i, w.mind, g.k)) { if (o === 'up') { if (!w.down) { [w.x, w.y] = mid; send('pointerdown', w.x, w.y); w.down = true; w.since = now; } } else if (o === 'throw') { if (w.down) send('pointerup', w.x, w.y); w.down = false; } else if (o.run !== undefined) { const b = s.runs[o.run > m.p ? 1 : 0]; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); } else if (w.down && m.act === R.UP) { w.x += Math.max(-60, Math.min(60, ((m.yaw - o.yaw) * one) / 1.2 * turn)); w.y += Math.max(-60, Math.min(60, ((m.pitch - o.pitch) * one) / 0.95 * turn)); send('pointermove', w.x, w.y); } }
        if (w.down && m.act !== R.UP && now - w.since > 900) { send('pointerup', w.x, w.y); w.down = false; } return;
      }
      if (!w.down) { if (now < w.at) return; const list = B.foes(g.F, s.i); if (!list.length) return; if (Math.random() < 0.12) { const b = s.runs[Math.floor(Math.random() * 2)]; b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); w.at = now + 400; return; } w.who = list.sort((a, b) => R.upAt(g.men[b], g.k) - R.upAt(g.men[a], g.k) + Math.random() - 0.5)[0]; [w.x, w.y] = mid; send('pointerdown', w.x, w.y); w.down = true; w.until = now + 500 + Math.random() * 500; return; }
      const a = B.point(g.F, s.i, { i: w.who }, g.k, m.load || 'snow'); if (a) { const turn = r.turn ? -1 : 1, one = Math.max(280, Math.min(560, Math.min(r.w, r.h * 1.25))), k = g.S.sides ? 1.2 : 1.7; w.x += Math.max(-60, Math.min(60, ((m.yaw - a.yaw) * one) / k * turn)); w.y += Math.max(-60, Math.min(60, ((m.pitch - a.pitch) * one) / 0.95 * turn)); send('pointermove', w.x, w.y); }
      if (now > w.until) { send('pointerup', w.x, w.y); w.down = false; w.at = now + 300 + Math.random() * 700; }
    }); }, 90); }),
  going: () => { const g = window.__game.game, S = g.S; return S.r > 0 || S.phase === 'rest' || S.phase === 'over' || (S.phase === 'play' && g.k > 300); },
  /** Everybody plays at the same time. Two people at one phone: now the one, now the other. */
  who: () => { const g = window.__game.game, S = g.S; return S && S.phase === 'play' && g.me.length > 0 && S.players[g.me[Math.floor(performance.now() / 1000) % g.me.length]].name; },
  hurry: () => { const { ses, game: g } = window.__game, h = ses.host; if (h && h.S && h.S.fort) { const F = h.S.fort; if (h.phase === 'play') F.used = Math.max(F.used, F.limit - h.k - 240); return; } for (const S of [g.S, h && h.S]) if (S && S.phase === 'play') S.secs = Math.min(S.secs, Math.ceil(g.k / 60) + 4); },
};

/** In the lobby of the host: this game, and a short match. Also for Safari, which cannot do as much as Playwright. */
async function choose(p, kind, until, set = PLAYERS[kind].set) {
  await until(kind + ' can be chosen', () => p.evaluate(async (k) => {
    const h = window.__game.ses.host; if (h.set.game === k) return true; const { GAMES } = await import(new URL('js/games.js', location.href)), b = [...document.querySelectorAll('#games-row button')].find((e) => e.offsetParent && (e.querySelector('b') || e).textContent === GAMES[k].name); if (b) b.click(); return false;
  }, kind));
  for (const label in set) await p.evaluate(([l, v]) => { const w = [...document.querySelectorAll('#settings .opt')].find((e) => e.textContent.startsWith(l)), b = w && [...w.querySelectorAll('button')].find((e) => e.textContent === v); if (b) b.click(); return !!b; }, [label, set[label]]); // not every setting is there for someone alone
}
/** This device is in the match. */
const inside = (p, kind) => p.evaluate((k) => { const g = window.__game.game; return document.body.dataset.game === k && !g.demo && !!g.S; }, kind);
/** Starts playing on this device, or takes over again after a new page or another driver. */
const play = async (p, kind) => { await p.evaluate(() => { clearInterval(window.__hand); }); await p.evaluate(PLAYERS[kind].play); };
const going = (p, kind) => p.evaluate(PLAYERS[kind].going), who = (p, kind) => p.evaluate(PLAYERS[kind].who), hurry = (p, kind) => PLAYERS[kind].hurry && p.evaluate(PLAYERS[kind].hurry), stop = (p) => p.evaluate(() => { clearInterval(window.__hand); });
/** The results, as they can be read. Nothing while there are none. */
const results = (p) => p.evaluate(() => (document.getElementById('results').hidden ? '' : [...document.querySelectorAll('#res-list li')].map((e) => e.textContent).join(' | ')));
module.exports = { PLAYERS, choose, inside, play, going, who, hurry, stop, results };
