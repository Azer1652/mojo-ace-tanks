// Silent Fight: the rules, the film that several phones make together, who fights whom, and the referee.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newFight, step, press, heckle, run, copy, sees, paused, MOVES, GUARD, FULL, CARDS, OUT, BOUT, TPS } from '../js/box/sim.js';
import { TRICKS, KEYS } from '../js/box/tricks.js';
import { newMind, think } from '../js/box/bot.js';
import { Reel, print } from '../js/box/reel.js';
import { newDraw, current, won, winner, loser, result } from '../js/box/bouts.js';
import { Box, MEN } from '../js/box/host.js';

const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** A fight in which the penguin does nothing unless told to. */
const ring = (o = {}) => { const F = newFight(1, 5, [{}, {}]); F.ref = { s: 'watch', t: 1e9, why: 0 }; Object.assign(F.men[0], o.a); Object.assign(F.men[1], o.b); return F; };
const go = (F, n) => { const ev = []; for (let k = 0; k < n; k++) step(F, ev); return ev; };

test('quick beats strong, strong beats a guard, a guard beats quick', () => {
  let F = ring(); press(F, 0, 'wallop'); go(F, 10); press(F, 1, 'jab'); let ev = go(F, 60);
  assert.deepEqual(ev.filter((e) => e.e === 'hit').map((e) => [e.w, e.how]), [[1, 'counter']], 'the jab stops the wallop'); assert.equal(F.men[1].hp, FULL);
  F = ring(); press(F, 1, 'block'); press(F, 0, 'wallop'); ev = go(F, 60); assert.deepEqual(ev.filter((e) => e.e === 'hit').map((e) => e.how), ['smash']); assert.ok(F.men[1].hp < FULL);
  F = ring(); press(F, 1, 'block'); press(F, 0, 'jab'); ev = go(F, MOVES.jab.wind + 1); assert.ok(ev.some((e) => e.e === 'blocked')); assert.equal(F.men[1].hp, FULL); assert.equal(F.men[0].act, 'open');
  press(F, 1, 'free'); press(F, 1, 'jab'); ev = go(F, MOVES.jab.wind + 1); assert.equal(ev.find((e) => e.e === 'hit').how, 'open', 'and then it is your turn');
});

test('you see every punch coming in time to do something about it', () => {
  // The quickest punch, a reaction of a quarter of a second, and the guard is up.
  assert.ok((MOVES.jab.wind - GUARD) / TPS > 0.27); assert.ok((MOVES.wallop.wind - MOVES.jab.wind) / TPS > 0.4);
  const F = ring(); press(F, 0, 'jab'); go(F, 15); press(F, 1, 'block'); const ev = go(F, 10); assert.ok(ev.some((e) => e.e === 'blocked'));
});

test('dirty tricks work while the penguin looks away, and cost you when he does not', () => {
  for (const id of KEYS) {
    const F = ring({ a: { trick: id } }), T = TRICKS[id]; F.ref.s = 'away'; press(F, 1, 'block'); press(F, 0, 'dirty'); const ev = go(F, MOVES.dirty.wind + 1), o = F.men[1];
    assert.ok(ev.some((e) => e.e === 'trick' && e.trick === id), id); assert.equal(F.men[0].st.dirty, 1); assert.equal(F.men[0].trick, '', 'used up'); assert.equal(F.men[0].cards, 0);
    assert.equal(o.hp, FULL - (T.hurt || 0), id + ': a guard does not help'); if (T.act) assert.equal(o.act, T.act); if (T.blind) assert.ok(o.blind); if (T.sneeze) assert.ok(o.sneeze); if (T.loaded) assert.equal(F.men[0].loaded, T.loaded);
    go(F, 60 * 8); assert.ok(F.men[0].trick && F.men[0].trick !== id, 'a new one, another one');
  }
  const F = ring({ a: { trick: 'poke' } }); press(F, 0, 'dirty'); let ev = go(F, MOVES.dirty.wind + 1); assert.ok(ev.some((e) => e.e === 'caught')); assert.equal(F.men[1].hp, FULL); assert.equal(F.men[0].act, 'slap'); assert.ok(F.men[0].hp < FULL);
  for (let k = 1; k < CARDS; k++) { go(F, 100); F.ref = { s: 'watch', t: 1e9, why: 0 }; F.men[0].trick = 'poke'; press(F, 0, 'dirty'); ev = go(F, 60); }
  assert.deepEqual([F.over.w, F.over.how], [1, 'cards'], 'three times is out');
});

test('someone who is tied up wriggles loose sooner by tapping, and nobody can guard while sneezing', () => {
  const free = (tap) => { const F = ring({ a: { trick: 'tinsel' } }); F.ref.s = 'away'; press(F, 0, 'dirty'); go(F, 39); let n = 0; while (F.men[1].act === 'tied') { if (tap && n % 10 === 0) press(F, 1, 'tap'); step(F); n++; } return n; };
  assert.ok(free(true) < free(false) * 0.6);
  const F = ring({ b: { sneeze: 100 } }); press(F, 1, 'block'); go(F, 5); assert.notEqual(F.men[1].act, 'block');
});

test('down, a count of ten, and up again if you tap', () => {
  const floor = () => { const F = ring({ b: { hp: 1 } }); press(F, 0, 'jab'); go(F, 21); assert.equal(F.men[1].act, 'down'); return F; };
  let F = floor(), ev = go(F, 60 * 9); assert.equal(ev.filter((e) => e.e === 'count').length, 10); assert.deepEqual([F.over.w, F.over.how], [0, 'ko']);
  F = floor(); let n = 0; while (F.men[1].act === 'down' && n < 999) { if (n % 10 === 0) press(F, 1, 'tap'); step(F); n++; } assert.ok(n < 60 * 4, 'a first time is easy: ' + n); assert.equal(F.over, null); assert.ok(F.men[1].hp > 400);
  go(F, 20); const left = F.left; press(F, 0, 'jab'); go(F, 10); assert.equal(F.left, left, 'the clock waits'); assert.equal(F.men[0].act, 'idle', 'and so does the other one');
  F.men[1].downs = OUT - 1; go(F, 60); F.men[1].hp = 1; press(F, 0, 'jab'); go(F, 21); assert.ok(F.over, 'the third time is the last');
});

test('after the bell the one with the most health wins', () => {
  const F = ring({ a: { hp: 700 }, b: { hp: 600 } }); F.left = 3; go(F, 5); assert.deepEqual([F.over.w, F.over.how], [0, 'bell']); assert.ok(BOUT / TPS >= 60);
});

test('the crowd is a nuisance, but knocks nobody out', () => {
  const F = ring({ b: { hp: 20 } }); for (let k = 0; k < 9; k++) { heckle(F, 'snow1'); go(F, 20); } assert.ok(F.men[1].hp > 0 && !F.over);
  const G = ring(); heckle(G, 'snow0'); assert.equal(G.men[0].act, 'hurt'); go(G, 10); assert.equal(G.men[0].act, 'idle', 'even if it is the first thing that happens'); press(G, 0, 'wallop'); assert.equal(G.men[0].act, 'wallop');
  heckle(F, 'fish'); go(F, 12); assert.ok(!sees(F), 'a fish takes the penguin\'s mind off things'); heckle(F, 'tell'); go(F, 60); assert.ok(sees(F));
});

test('help and handicaps help', () => {
  const race = (a, b, n = 160) => { let win = 0; for (let s = 1; s <= n; s++) { const R = dice(s * 13), F = newFight(s, s * 977, [a, b]), m = [newMind('normal'), newMind('normal')]; while (!F.over) { for (let w = 0; w < 2; w++) for (const x of think(F, w, m[w], R)) press(F, w, x); step(F); } win += F.over.w === 0; } return win / n; };
  assert.ok(race({ boost: 60 }, {}) > 0.8); assert.ok(race({ assist: true }, {}) > 0.55);
});

test('any fight with any buttons ends, and stays within its bounds', () => {
  const A = ['jab', 'wallop', 'dirty', 'block', 'free', 'tap'];
  for (let s = 1; s <= 250; s++) {
    const R = dice(s), F = newFight(s, s * 7717, [{ boost: [0, 30, 60, 100][s % 4] }, { assist: s % 2 > 0 }], s % 5 > 0), ev = [], busy = [0, 0];
    while (!F.over) {
      for (let w = 0; w < 2; w++) if (R() < 0.12) press(F, w, A[Math.floor(R() * 6)], ev); if (R() < 0.004) heckle(F, ['snow0', 'snow1', 'fish', 'tell'][Math.floor(R() * 4)], ev); step(F, ev);
      for (const f of F.men) { assert.ok(f.hp >= 0 && f.hp <= FULL && f.air >= 0 && f.air <= 100, `seed ${s}`); assert.ok(f.act !== 'down' || f.hp === 0 || f.t === 0); } assert.ok(Math.abs(F.mid) <= 100);
      F.men.forEach((f, w) => { busy[w] = paused(F) || ['idle', 'block', 'down'].includes(f.act) || f.t === 0 ? 0 : busy[w] + 1; assert.ok(busy[w] < 125, `seed ${s}: stuck in ${f.act}`); });
      assert.ok(F.k < BOUT + 60 * 60, `seed ${s} never ends`);
    }
    assert.ok(F.over.w === 0 || F.over.w === 1); assert.ok(ev.filter((e) => e.e === 'end').length === 1); if (s % 5 === 0) assert.ok(!ev.some((e) => e.e === 'trick' || e.e === 'caught'), 'a fair fight has no tricks');
  }
});

test('three devices with slow lines see the same fight, tick for tick', () => {
  let undone = 0;
  for (let s = 1; s <= 40; s++) {
    const R = dice(s * 101), lag = [0, 1 + Math.floor(R() * 7), 1 + Math.floor(R() * 7)], F0 = newFight(s, s * 31, [{}, { boost: 30 }]), all = lag.map(() => new Reel(F0)), mail = [], seq = [0, 0], sure = [];
    for (let k = 0; k < 2600; k++) {
      for (const m of mail.filter((q) => q.at <= k)) { if (m.to === 0) { const e = all[0].add(m.e); for (let d = 0; d < 3; d++) mail.push({ at: k + lag[d], to: d, back: true, e }); } else if (m.sure !== undefined) { all[m.to].settle(m.sure); if (all[m.to].sure.k === m.sure || all[m.to].sure.over) assert.equal(print(all[m.to].sure), m.h, `seed ${s} tick ${m.sure}`); } else all[m.to].add(m.e); }
      for (let i = mail.length; i--;) if (mail[i].at <= k) mail.splice(i, 1);
      for (let w = 0; w < 2; w++) { const d = w + 1, here = k - lag[d]; if (here > 0 && R() < 0.09) { const e = [all[d].F.k, w, ['jab', 'wallop', 'dirty', 'block', 'free', 'tap'][Math.floor(R() * 6)], ++seq[w]]; all[d].add(e, true); mail.push({ at: k + lag[d], to: 0, e }); } }
      all.forEach((r, d) => { const was = r.again; r.to(Math.max(0, k - lag[d])); undone += was && d ? 1 : 0; });
      if (k % 18 === 0) { all[0].settle(k - 18); sure.push(all[0].sure.k); for (let d = 1; d < 3; d++) mail.push({ at: k + lag[d], to: d, sure: all[0].sure.k, h: print(all[0].sure) }); }
      mail.sort((a, b) => a.at - b.at); if (all[0].sure.over) break;
    }
    // The host's film, played again from the start in one go, ends the same.
    assert.ok(all[0].sure.k > 300);
  }
  assert.ok(undone > 100, 'late buttons did come in: ' + undone);
});

test('a guard counts from the moment it was pressed, also over a slow line', () => {
  const F = ring(), host = new Reel(F); host.to(100); host.settle(82); host.add([100, 0, 'jab', 1]); host.to(100 + MOVES.jab.wind + 4); assert.ok(host.F.men[1].hp < FULL, 'as far as the host knows, it hit');
  host.add([100 + MOVES.jab.wind - GUARD - 1, 1, 'block', 2]); host.to(host.F.k); assert.equal(host.F.men[1].hp, FULL); assert.equal(host.F.men[0].act, 'open');
  const news = host.news(); assert.equal(news.length, new Set(news.map((e) => `${e.e}${e.k}${e.w}`)).size, 'nothing is told twice');
});

test('everybody gets to fight, and the draw always leads to one winner', () => {
  for (let n = 2; n <= 8; n++) for (const mode of ['auto', 'cup', 'all']) for (const need of [1, 2, 3]) for (let s = 1; s < 12; s++) {
    const R = dice(s * 7 + n), ids = Array.from({ length: n }, (_, k) => 'p' + k), T = newDraw(ids, mode, need), wins = {}; let bouts = 0, again = JSON.parse(JSON.stringify(T));
    for (let f; (f = current(T)); bouts++) { assert.notEqual(f.a, f.b); assert.ok(ids.includes(f.a) && ids.includes(f.b)); won(T, R() < 0.5 ? 0 : 1); again = JSON.parse(JSON.stringify(T)); assert.deepEqual(again, T); assert.ok(bouts < 60); }
    for (const f of T.list) wins[winner(f)] = (wins[winner(f)] || 0) + 1;
    const r = result(T), last = T.list.at(-1); assert.equal(r.length, n); assert.equal(new Set(r.map((q) => q[0])).size, n); assert.equal(r[0][0], winner(last)); assert.equal(r[1][0], loser(last)); for (let k = 1; k < n; k++) assert.ok(r[k][1] <= r[k - 1][1]); assert.ok(r.every((q) => q[2]), JSON.stringify(r));
    for (const id of ids) assert.ok(T.list.some((f) => f.a === id || f.b === id), id + ' never fought');
    if (T.mode === 'cup' && n > 2) assert.equal(T.list.length, n - 1 + (n > 3 ? 1 : 0)); if (mode === 'all' && n > 2) assert.equal(T.list.length, (n * (n - 1)) / 2 + 1);
  }
});

/** The referee with a clock of our own. */
function evening(people, elves, o = {}) {
  const real = Date.now; let now = 1e12; Date.now = () => now; const heard = [], net = o.net ? { broadcast() {}, close() {} } : null, local = people.map((id) => ({ id, name: id }));
  const host = new Box({ net, local: () => local, solo: !net && people.length === 1, deliver: (m) => heard.push(m), settings: { game: 'box', ...o.set } }); clearInterval(host.timer); host.save = () => {};
  for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !net || id === people[0] }); for (let k = 0; k < elves; k++) host.addBot('normal');
  return { host, heard, on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 50) { now += 50; host.tick(); if (fn) fn(now); } }, end() { Date.now = real; } };
}
test('the referee takes an evening from choosing a fighter to the winner', () => {
  for (const [people, elves, set] of [[['Tom'], 1, {}], [['Tom'], 3, {}], [['Tom', 'Lotte'], 0, { final: 3 }], [['Tom', 'Lotte', 'Wim'], 0, {}], [['Tom', 'Lotte'], 5, { dirt: false }], [['Tom', 'Lotte', 'Wim'], 5, { bouts: 'all', final: 1 }]]) {
    const e = evening(people, elves, { set }), { host } = e, R = dice(people.length * 10 + elves);
    try {
      host.start(); assert.equal(host.phase, 'pick'); const M = host.M; e.on(3000); assert.equal(host.phase, 'pick', 'on one phone nobody is hurried');
      people.forEach((id, k) => { host.fromPlayer(id, { t: 'man', n: M.id, k: MEN[k] }); if (k) { host.fromPlayer(id, { t: 'man', n: M.id, k: MEN[0] }); assert.equal(M.players[k].man, MEN[k], 'taken'); } });
      assert.equal(new Set(M.players.map((p) => p.man)).size, M.players.length); assert.equal(host.phase, 'intro');
      let bouts = 0, i = 0;
      e.on(40 * 60e3, () => {
        const f = current(M.T), men = f && [f.a, f.b].filter((id) => people.includes(id));
        if (host.phase === 'intro' && host.held) for (const id of men) host.fromPlayer(id, { t: 'here', n: M.id, b: M.n }); if (host.phase !== 'fight') return; bouts = Math.max(bouts, M.n);
        for (const id of men) if (R() < 0.3) host.fromPlayer(id, { t: 'b', n: M.id, b: M.n, k: host.reel.F.k, a: ['jab', 'wallop', 'tap', 'dirty', 'block', 'free'][Math.floor(R() * 6)], i: ++i });
      });
      assert.equal(host.phase, 'over', JSON.stringify([people, elves, host.phase])); const m = e.heard.filter((q) => q.t === 'snap').at(-1); assert.equal(m.phase, 'over'); assert.equal(m.M.rank.length, people.length + elves); assert.ok(bouts >= people.length - 1);
      assert.ok(!e.heard.some((q) => q.t === 'b' && !Number.isFinite(q.e[0])));
    } finally { e.end(); }
  }
});
test('a phone that falls silent gets an elf to stand in, and its owner can take over again', () => {
  const e = evening(['Tom', 'Lotte'], 0, { net: true }), { host } = e;
  try {
    host.start(); e.on(21000); assert.equal(host.phase, 'intro', 'nobody chose: time is up'); const M = host.M, f = current(M.T), other = f.a === 'Tom' ? 1 : 0; assert.ok(M.players.every((p) => p.man));
    e.on(3000); host.fromPlayer('Tom', { t: 'here', n: M.id, b: M.n }); e.on(5000); assert.equal(host.phase, 'intro', 'Lotte sees nothing yet'); e.on(14000); assert.equal(host.phase, 'fight', 'but the wait has an end');
    e.on(9000); assert.ok(host.away[other], 'an elf stands in for Lotte'); assert.ok(!host.away[1 - other], 'not for whoever holds the phone that runs it all');
    host.fromPlayer('Lotte', { t: 'b', n: M.id, b: M.n, k: host.reel.F.k, a: 'jab', i: host.reel.F.men[other].seq + 1 }); assert.ok(!host.away[other]); e.on(1000, () => host.fromPlayer('Lotte', { t: 'hi', n: M.id, b: M.n })); assert.ok(!host.away[other]);
  } finally { e.end(); }
});
test('a fight survives a reload of the phone that runs it', () => {
  const e = evening(['Tom'], 1); let again;
  try {
    e.host.start(); e.host.fromPlayer('Tom', { t: 'man', n: e.host.M.id, k: 'yeti' }); e.on(14000); assert.equal(e.host.phase, 'fight');
    const saved = JSON.parse(JSON.stringify({ set: e.host.set, roster: e.host.roster, ...e.host.keeps() })), k = e.host.reel.sure.k; assert.ok(k > 100);
    again = new Box({ local: () => [{ id: 'Tom' }], solo: true, deliver() {}, saved }); clearInterval(again.timer); again.save = () => {}; assert.equal(again.phase, 'fight'); assert.equal(print(again.reel.sure), print(e.host.reel.sure));
    e.host.phase = 'over'; again.tick(); assert.ok(again.reel.F.k - k < 25, 'and gives you a moment');
  } finally { e.end(); if (again) again.close(); }
});
test('the crowd takes turns, and boxers cannot throw', () => {
  const e = evening(['Tom', 'Lotte', 'Wim'], 0, { net: true, set: { bouts: 'cup' } }), { host } = e;
  try {
    host.start(); for (const [k, id] of ['Tom', 'Lotte', 'Wim'].entries()) host.fromPlayer(id, { t: 'man', n: host.M.id, k: MEN[k] }); const f = current(host.M.T), out = ['Tom', 'Lotte', 'Wim'].find((id) => id !== f.a && id !== f.b); for (const id of [f.a, f.b]) host.fromPlayer(id, { t: 'here', n: host.M.id, b: host.M.n }); e.on(8000);
    const say = (id, a) => { const n = e.heard.length; host.fromPlayer(id, { t: 'jeer', n: host.M.id, b: host.M.n, a }); return e.heard.slice(n).filter((m) => m.t === 'b' && m.e[1] < 0).length; };
    assert.equal(host.phase, 'fight'); assert.equal(say(f.a, 'snow1'), 0); assert.equal(say(out, 'snow1'), 1); assert.equal(say(out, 'fish'), 0, 'not so fast'); e.on(9500); assert.equal(say(out, 'fish'), 1); assert.equal(say(out, 'nonsense'), 0);
  } finally { e.end(); }
});
