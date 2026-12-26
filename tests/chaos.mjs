// Whole evenings of virtual family chaos: a three-match Family Cup during which
// phones reload, lock, lose their Wi-Fi and run slowly, the host's included.
// Usage: node --experimental-vm-modules --no-warnings tests/chaos.mjs <first seed> <how many> [calm|rough|storm] [game]
import { World, Phone, dice } from './lab.mjs';
import { autopilot } from '../js/race/car.js';
import { think as race } from '../js/rally/sim.js';
import { think } from '../js/golf/bot.js';
import { cupOf, speedOf } from '../js/golf/sim.js';
import { think as punch, newMind } from '../js/box/bot.js';
import { think as march, newMind as elf } from '../js/yule/bot.js';
import { think as eye } from '../js/stack/bot.js';
import { point, foes, aimAt } from '../js/snow/bot.js';
import { UP, SNOW, upAt } from '../js/snow/sim.js';
import { isOpen, inhales, noseAt, foeUp, foeAt, POST, RING, DOWN, GIANT } from '../js/snow/fort.js';
import { level } from '../js/yule/levels.js';
import { through } from '../js/yule/way.js';
import { KINDS } from '../js/yule/foes.js';
import { paths, cellAt } from '../js/yule/world.js';
import { think as slide } from '../js/curl/bot.js';
import { pullOf } from '../js/curl/sim.js';
import { wish, memory, SKILL } from '../js/ice/bot.js';
import { mind, steer, SKILL as FLYING } from '../js/drop/bot.js';
import { inSack } from '../js/drop/sim.js';
import * as sledBot from '../js/sled/bot.js';
import * as bombBot from '../js/bomb/bot.js';

const NAMES = ['Host', 'Gran', 'Tom', 'Lotte', 'Wim', 'Sofie', 'Bob', 'Ann'];
const LEVEL = { calm: 0, rough: 1, storm: 2.5 };

/** What the evening needs to know about each game: which match this is, whether anything moves, what to set in the lobby, and how someone plays. The tanks are written out below. */
const cars = {
  name: 'Race', id: (S) => S.id, step: (h) => h.S.id + ':' + h.heat + (h.phase === 'race' ? ':' + Math.floor(Math.max(...h.cars.map((k) => k.c.dist)) / 50) : ''),
  set: (set, pick) => { set('Track', pick(['Gingerbread Ring', 'Frozen Lake', 'Surprise'])); set('Laps', '2'); },
  /** Two thumbs, and not very precise ones. */
  play: (g, R) => { const k = g.S && g.cars && g.cars[g.S.me]; if (!k) return; const a = autopilot(k.c, g.t).steer + (R() - 0.5) * 0.3; g.touches.clear(); if (Math.abs(a) > 0.35) g.touches.set(1, { s: Math.sign(a), t: 0 }); },
};
const karts = { ...cars, name: 'Kart race', play: (g, R) => { cars.play(g, R); if (g.K && g.K.item && R() < 0.12) g.use(); } };
/** A thumb that points about right, one that hammers on the buttons, and between the races something from the workshop. */
const rally = {
  ...cars, name: 'Sleigh Rally', apart: true, id: (M) => M.id, state: (h) => h.M, step: (h) => `${h.M.r}:${h.S ? cars.step(h) : ''}:${h.M.shop ? h.M.shop.open + ':' + Object.keys(h.M.shop.picks).length : [...h.ready]}`, set: (set, pick) => { set('Races', pick(['1', '3', '3'])); set('Laps', pick(['1', '2'])); },
  play: (g, R) => { const k = g.S && g.cars && g.cars[g.S.me], sheet = [g.introEl, g.cardEl].find((e) => e && !e.hidden); if (sheet) { const l = [...sheet.querySelectorAll('button')].filter((b) => !b.disabled), b = l[Math.floor(R() * l.length)]; if (b && R() < 0.06) b.click(); return; } if (!k || !g.K) return; g.laying = R() < 0.1; g.last = { aim: race(k.c, g.S.me, g.t, {}, 'normal', 1, 0, [], null, true).aim + (R() - 0.5) * 0.3, t: Infinity }; g.firing = R() < 0.4; g.boosting = R() < 0.15; },
};
const golf = {
  name: 'Mini golf', id: (M) => M.id, step: (h) => `${h.M.id}:${h.M.h}:${Object.values(h.M.balls).map((b) => b.n)}:${[...h.ready]}`, state: (h) => h.M,
  set: (set, pick) => { set('Holes', '3'); set('Time for', pick(['1 min', '1½ min', 'No limit'])); },
  /** Looks at the ball for a while, then pulls back about as well as a sleepy elf. */
  play: (g, R) => {
    if (!g.S || !g.card) return; if (!g.card.hidden) { const b = g.card.querySelectorAll('button')[0]; if (b && R() < 0.05) b.click(); return; } if (!g.can() || R() > 0.06) return;
    const p = think(g.C, g.balls.get(g.turn), 'easy', cupOf(g.who(g.turn).boost), Math.ceil(g.now()), R); let r; do r = p.next(); while (!r.done); const v = Math.hypot(r.value.vx, r.value.vz); let lo = 0, hi = 1; for (let k = 0; k < 20; k++) { const m = (lo + hi) / 2; if (speedOf(m) < v) lo = m; else hi = m; }
    g.aiming(Math.atan2(r.value.vx, r.value.vz), Math.max(0.08, lo)); g.shoot();
  },
};
const box = {
  name: 'Silent Fight', id: (M) => M.id, step: (h) => `${h.M.id}:${h.M.n}:${h.phase}:${h.M.chosen}:${h.reel ? Math.floor(h.reel.sure.k / 120) : ''}`, state: (h) => h.M,
  set: (set, pick, count) => { set('More than two', pick(['Best fit', 'Knockout', 'Knockout', count > 4 ? 'Knockout' : 'All against all'])); /* eight people all against all is 28 fights */ set('The final', pick(['One bout', 'One bout', 'Best of 3'])); set('Dirty tricks', pick(['Of course', 'Of course', 'Fair and square'])); },
  /** Chooses somebody, says "ready!", boxes as well as an elf, and throws things when it is not their turn. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.jeers) return; const tap = (e) => { const b = [...e.querySelectorAll('button')].filter((q) => !q.disabled); if (b.length) b[Math.floor(R() * b.length)].click(); };
    if (!g.pick.hidden) { if (R() < 0.08) tap(g.pick); return; } for (const c of g.corners) if (!c.card.hidden && R() < 0.05) tap(c.card);
    if (!g.jeers.hidden && R() < 0.02) tap(g.jeers); if (!g.live()) return; if (g.mindOf !== S.id + ':' + S.n) { g.mindOf = S.id + ':' + S.n; g.minds = [0, 1].map(() => newMind('normal')); }
    for (const w of g.hands) for (const a of punch(g.R.F, w, g.minds[w], R)) g.press(w, a);
  },
};
const yule = {
  name: 'Yule Nukem', id: (S) => S.id, step: (h) => `${h.S.id}:${h.phase}:${h.turn}:${h.check}:${h.tries}:${h.sprung}:${h.keys}:${h.W.open}:${h.W.foes.filter((f) => f.act === 'gone').length}:${h.W.foes.map((f) => (KINDS[f.kind].boss ? Math.floor(f.hp / 40) : ''))}:${h.men.map((k) => k.taken.size + '-' + k.falls)}`,
  set: (set, pick) => { set('The toys are', pick(['A bit cross', 'Mad', 'Raving mad'])); set('Start at', pick(['1. The Village', '2. The Post Office', '3. Santa’s Workshop', '5. The Night Train', '8. The Cocoa Mine'])); },
  /** Plays about as well as an elf: from here on the thumbs do what an elf would. */
  play: (g, R) => {
    if (!g.pads || g.pads.tame) return; g.pads.tame = true; let mind, of; g.pads.read = (dt) => {
      const S = g.S, h = g.h; if (!S || !h || h.down || !g.live()) return { ahead: 0, side: 0, turn: 0, fire: false, looks: false }; if (of !== S.id) { of = S.id; mind = elf('normal'); } const MAP = level(S.level), open = [...g.open], may = through(MAP, open, S.keys), a = h.a; let way; const reach = (t) => (way ||= paths(MAP, [h], may))[cellAt(MAP, t.x, t.y)] < 40; /* not what is behind a secret wall */
      const d = march({ L: MAP, W: { foes: g.near, shots: [], k: Math.floor(g.clock() / 50), open }, open: g.open, may, men: g.men.map((k, i) => ({ h: i === S.me ? h : k, down: k.down, out: k.out, away: k.away || !!S.players[i].bot /* one of us leads: the elves follow people, and would wait for us while we wait for them */, bot: true })), keys: S.keys, done: S.done, taken: g.men.map((k) => k.taken), reach }, S.me, mind, dt, R), turn = h.a - a; h.a = a; return { ...d, turn, looks: true };
    };
  },
};
const curl = {
  name: 'Curling', id: (M) => M.id, step: (h) => `${h.M.id}:${h.M.e}:${h.M.k}:${h.phase}:${h.M.run ? h.M.run.tick : ''}:${[...h.ready]}`, state: (h) => h.M,
  set: (set, pick) => { set('Play', pick(['Santas v Elves', 'Santas v Elves', 'Everyone for themselves'])); set('Ends', '2'); set('Time for', pick(['25s', '40s', 'No limit'])); },
  /** Looks at the ice for a while, then throws about as well as a sleepy elf, and sweeps now and then. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.cardEl) return; if (!g.cardEl.hidden) { const b = g.cardEl.querySelectorAll('button')[0]; if (b && R() < 0.05) b.click(); return; } if (g.may()) { g.held = R() < 0.7; return; } if (!g.can() || R() > 0.06) return;
    const p = slide(S.stones, g.man(g.turn), S.sides, 'easy', S.order.length - S.k - 1, R); let r; do r = p.next(); while (!r.done); g.bend(r.value.w); g.aiming(Math.atan2(r.value.vx, r.value.vz), Math.max(0.07, pullOf(Math.hypot(r.value.vx, r.value.vz)))); g.shoot();
  },
};
const ice = {
  name: 'Thin ice', id: (M) => M.id, step: (h) => `${h.M.n}:${h.phase}:${h.wet ? h.wet.join() : ''}:${h.gone ? Math.floor(h.gone.filter((g) => g !== Infinity && g < 1e8).length / 6) : ''}:${[...h.ready]}`, state: (h) => h.M,
  set: (set, pick) => { set('Rounds', pick(['3', '3', '5'])); set('The ice is', pick(['thin', 'thinner', 'paper thin'])); set('Lake', pick(['Another one every round', 'The Doughnut', 'The Wedding Cake'])); },
  /** Everybody on this phone runs about as well as a sleepy elf, and those who are wet throw a snowball now and then. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.cardEl) return; if (!g.cardEl.hidden) { const b = g.cardEl.querySelectorAll('button')[0]; if (b && R() < 0.05) b.click(); return; }
    if (!g.tame) { g.tame = new Map(); g.want = (i, at) => { const key = g.S.n + ':' + i; if (!g.tame.has(key)) g.tame.set(key, memory()); return wish(g.men[i].p, g.tame.get(key), g.L, g.gone, at, g.men.filter(Boolean).map((k) => (k === g.men[i] ? k.p : { ...k.s, wet: k.wet })).filter((s) => s.x !== undefined), SKILL.easy, g.gifts, R); }; }
    if (g.own.length === 1 && g.men[g.own[0]].p.wet && R() < 0.02) g.lob(R() * 300, R() * 500);
  },
};
const drop = {
  name: 'Chimney drop', id: (M) => M.id, step: (h) => `${h.M.n}:${h.phase}:${h.logs ? h.logs.reduce((n, l) => n + (l ? l.length : 0), 0) >> 2 : ''}:${[...h.ready]}`, state: (h) => h.M,
  set: (set, pick) => { set('Flights', pick(['2', '2', '3'])); set('The sky is', pick(['calm', 'lively', 'wild'])); },
  /** Everybody on this phone flies about as well as a sleepy elf. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.cardEl) return; if (!g.cardEl.hidden) { const b = g.cardEl.querySelectorAll('button')[0]; if (b && R() < 0.05) b.click(); return; } if (g.closed || g.hold) return; if (!g.tame) g.tame = new Map(); const at = Math.floor(g.now()); if (at < -100) return;
    for (const i of g.own) { const k = g.men[i], key = S.n + ':' + i; if (!k) continue; if (!g.tame.has(key)) g.tame.set(key, mind(R)); const w = steer(k.p, g.tame.get(key), g.st, at, FLYING.easy, { sack: inSack(k.sack, at), shut: at < 1, boost: S.players[i].boost, treats: g.st.treats.filter((t) => !g.asked.has(t.i)) }, R); k.p.tx = w.x; k.p.ty = w.y; if (w.drop) g.letGo(i); }
  },
};

const bomb = {
  name: 'Bauble Bombers', id: (M) => M.id, step: (h) => `${h.M.n}:${h.phase}:${h.T ? h.T.base.s.map((p) => (p ? (p.fell ? 1 : 0) : '')).join('') + ':' + Math.floor(h.T.base.t / 240) : ''}:${[...h.ready]}`, state: (h) => h.M,
  set: (set, pick) => { set('Rounds', pick(['3', '3', '5'])); set('Snow falls after', pick(['1 min', '1½ min', '2½ min'])); set('Board', pick(['Another one every round', 'Town Square', 'Frozen Pond', 'Toy Workshop', 'Rooftops'])); },
  /** Everybody on this phone walks and lays baubles like a sleepy elf, and those who are out throw one onto the board now and then. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.cardEl) return; if (!g.cardEl.hidden) { const b = g.cardEl.querySelectorAll('button')[0]; if (b && R() < 0.05) b.click(); return; }
    if (!g.tame) { g.tame = new Map(); g.want = (i, at) => { const key = g.S.n + ':' + i; if (!g.tame.has(key)) g.tame.set(key, bombBot.memory()); return bombBot.wish(g.L, g.F.T.now, i, g.tame.get(key), bombBot.SKILL.easy, at, R, g.F.T.balls, false); }; }
    if (g.own.some((i) => g.outs.has(i)) && R() < 0.02) g.lob(R() * 300, R() * 500, g.own.find((i) => g.outs.has(i)));
  },
};
const sled = {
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
  name: 'Gift Tower', id: (M) => M.id, step: (h) => `${h.M.id}:${h.M.n}:${h.phase}:${!!h.M.drop}`, state: (h) => h.M,
  set: (set, pick) => { set('Candy canes', pick(['1', '1', 'Best fit'])); set('Time for each', pick(['6 s', '10 s', '20 s'])); set('The tower', pick(['Steady', 'Wobbly', 'Very wobbly'])); },
  /** Lets go about when a sleepy elf would. Now and then somebody forgets, and whoever is out blows. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.L || !g.puff) return; if (g.blower && R() < 0.03) return g.puff(R() < 0.5 ? -1 : 1); if (!g.can()) return; const n = `${S.id}:${S.n}:${S.winds.length}`;
    if (g.planned !== n) { g.planned = n; const p = eye(S.T, S.q, S.winds, 'easy', Math.ceil(g.now()) + 10, R); let r; do r = p.next(); while (!r.done); g.dropAt = R() < 0.06 ? Infinity : r.value; } // the clock lets go for whoever forgets
    if (g.now() >= g.dropAt || (g.dropAt === Infinity && !S.q.until && R() < 0.02)) g.drop();
  },
};
const snow = {
  name: 'Snowball Fight', id: (S) => S.id, step: (h) => `${h.S.id}:${h.S.r}:${h.phase}:${Math.floor(h.k / 300)}:${[...h.busy]}`,
  /** Somewhere to throw at when a fort has to be stormed: his nose, an elf, the wall. */
  mark: (g, i, R) => { const Z = g.storm.Z, up = Z.foes.find((f) => f.act !== DOWN && foeUp(f, g.k) > 0.3), p = isOpen(Z.g, g.k + 40) || inhales(Z.g, g.k + 40) ? noseAt(Z.g, g.k + 40) : up ? { ...foeAt(up, Z.stage) } : null; if (p && up && p.x === foeAt(up, Z.stage).x) p.y += 1.4; if (p) return p; const c = Math.floor(R() * 12); return Z.wall[c] ? { x: POST[c].s * RING, y: 0.5, z: POST[c].c * RING } : { x: 0, y: GIANT.mid, z: 0 }; },
  set: (set, pick) => { set('Play', process.env.FORT ? 'Storm the fort' : pick(['Santas v Elves', 'Santas v Elves', 'Everyone for themselves', 'Storm the fort', 'Storm the fort'])); set('The giant', pick(['Easy', 'Normal', 'Hard'])); set('Surprises from the elves', pick(['On', 'On', 'Off'])); set('Time for each round', '1 min'); set('Rounds', pick(['1', 'Best of 3'])); set('Surprises from the sleigh', pick(['On', 'On', 'Off'])); },
  /** A finger on the snow: comes up, aims about as well as a sleepy elf, lets go. Runs now and then, and taps when there is snow on it. */
  play: (g, R) => {
    const S = g.S; if (!S || !g.pair) return; for (const s of g.pair) {
      if (s.askEl && !s.askEl.hidden) { const b = s.askEl.querySelectorAll('button')[0]; if (b && R() < 0.06) b.click(); continue; } const m = g.men[s.i]; if (s.i < 0 || !m || !g.live()) continue; if (m.act === SNOW) { if (R() < 0.5) { s.press({}); s.release({}); } continue; }
      if (g.storm) { const T = g.storm, q = T.g, soon = q.hit - g.k, low = q.kind && q.kind !== 'boulder' && !q.choke && soon < 45 && soon > -45; if (T.flees(s.i) && R() < 0.2) { g.run(s.i, m.p ? -1 : 1); continue; } if (low && R() < 0.6) { if (s.held) s.release({}); continue; } if (!s.held) { const pal = T.pals(s.i).find((j) => j >= 0); if (pal !== undefined && R() < 0.04) T.help(s.i, pal); else if (R() < 0.03) g.run(s.i, R() < 0.5 ? -1 : 1); else if (R() < 0.15) { s.press({}); s.at_ = snow.mark(g, s.i, R); } continue; } const p = s.at_ || (s.at_ = snow.mark(g, s.i, R)), a = aimAt(g.forts[s.i], 0, p.x, p.y, p.z, m.load || 'snow'); s.slide((m.yaw - a.yaw + (R() - 0.5) * 0.06) * 250, (m.pitch - a.pitch) * 300); if (m.act === UP && R() < 0.15) s.release({}); continue; }
      if (!s.held) { if (R() < 0.05) g.run(s.i, R() < 0.5 ? -1 : 1); else if (R() < 0.15) s.press({}); continue; } const who = foes(g.F, s.i); if (!who.length) continue; const i = who.reduce((a, b) => (upAt(g.men[b], g.k) > upAt(g.men[a], g.k) ? b : a)), a = point(g.F, s.i, { i }, g.k, m.load || 'snow'); if (!a) continue;
      s.slide((m.yaw - a.yaw + (R() - 0.5) * 0.06) * 250, (m.pitch - a.pitch) * 300); if (m.act === UP && R() < 0.15) s.release({});
    }
  },
};
const OTHERS = { race: cars, kart: karts, rally, golf, box, yule, curl, ice, drop, bomb, sled, stack, snow };

export async function evening(seed, mood = 'rough', o = {}) {
  const K = OTHERS[o.game], state = (h) => (K && K.state ? K.state(h) : h.S);
  const W = new World(seed), R = dice(seed * 7919 + 1), pick = (a) => a[Math.floor(R() * a.length)], chance = (p) => R() < p, level = LEVEL[mood];
  const count = o.people || 2 + Math.floor(R() * (chance(0.3) ? 7 : 4)), one = o.one ?? (chance(0.15) && !(K && K.apart)), tv = !one && (o.tv ?? chance(0.2)), people = [], stats = { faults: {}, taps: 0 };
  const finished = new Set(); let code = '', stop = false, calm = false, trouble = '', matches = 0, over = false;
  const fail = (t) => { if (!trouble) trouble = `${((W.now - 1.8e12) / 1000).toFixed(0)}s: ${t}`; stop = true; };
  const type = (p, sel, v) => { const i = p.doc.querySelector(sel); i.value = v; i.fire('input'); };

  /** One person with a phone (or, now and then, everyone around one phone). They only do what a real one can: look at the screen and touch it. */
  class Person {
    constructor(name, host) { this.name = name; this.host = host; this.phone = new Phone(W, name, { fps: pick([10, 14, 20, chance(0.3) ? 4 : 12]) }); this.busy = false; this.since = 0; people.push(this); if (K) { const drive = () => { if (stop) return; W.after(120, drive); const p = this.phone; if (p.win && !p.frozen && p.game && !p.game.demo) K.play(p.game, R); }; drive(); } this.pace = 300 + R() * 1200; }
    async arrive() { await this.phone.open(this.host || !code || chance(0.4) ? '' : '?room=' + code); W.after(500, () => this.live()); }
    live() { if (stop) return; W.after(this.pace * (0.6 + R()), () => this.live()); const p = this.phone; if (!p.win || p.frozen) return; if (level && !calm && this.settled && chance(0.0035 * level)) return this.mishap(); this.act(p); }
    act(p) {
      const g = p.game, see = (id) => p.$(id).shown, tap = (id) => { stats.taps++; p.$(id).click(); };
      if (see('notice')) { W.note(this.name, 'reads:', p.$('notice-t').textContent); this.notices = (this.notices || 0) + 1; return tap('notice-ok'); }
      if (see('home')) {
        this.settled = false;
        if (this.host) { const back = ['b-resume', 'b-again-one'].find(see); if (back) { W.note('host resumes'); return tap(back); } if (this.hosted) return fail('the host lost the match: no way back to it'); type(p, '#home-me input', this.name); this.hosted = true; return tap(one ? 'b-pass' : 'b-host'); }
        type(p, '#home-me input', this.name); return tap('b-join');
      }
      if (see('join')) { this.settled = false; if (!code) return; if (p.$('join-code').value !== code) p.$('join-code').value = code; type(p, '#join-me input', this.name); return tap('join-go'); }
      if (see('lobby')) { this.settled = true; if (this.host) this.lobby(p, tap); return; }
      if (see('busy')) return;
      this.settled = true;
      if (see('film')) { if (chance(calm || p.$('f-skip').textContent === 'Continue' ? 0.5 : 0.06)) tap('f-skip'); return; } // the podium waits for a tap once the winner is known
      if (see('results')) { this.done = p.ses.last && p.ses.last.cup ? p.ses.last.cup.played : 0; if (this.host) this.results(p, tap); return; }
      if (see('pass')) return tap('pass-go');
      if (see('ghost') && chance(0.4)) { const b = pick(p.$('ghost').querySelectorAll('button')); if (b) b.click(); }
      if (chance(0.03)) { tap('b-emote'); const b = pick(p.$('emotes').children); if (b && b.shown) b.click(); }
      if (K || g.phase !== 'aim') return;
      const c = g.cur;
      if (g.stage === 'move') { // drive about, often towards a gift
        if (g.joy[0] || g.joy[1]) { if (chance(0.5)) g.joy = [0, 0]; else return; } else if (c.fuel > 3 && chance(0.6)) { const k = pick(g.S.crates.concat({ x: 0, z: 0 })); g.aimBy(((Math.atan2(k.x - c.x, -(k.z - c.z)) * 180) / Math.PI - c.yaw + 720) % 360, 0); g.joy = [0, 1]; return; }
        if (chance(0.7)) tap('fire'); return;
      }
      if (!this.aimed || chance(0.4)) { this.aimed = true; const cards = p.$('hand').children; if (cards.length && chance(0.8)) pick(cards).click(); const foe = pick(g.S.players.filter((q) => q.alive && q.id !== c.id)); if (foe) g.aimBy(((Math.atan2(foe.x - c.x, -(foe.z - c.z)) * 180) / Math.PI - c.yaw + 720) % 360 + (R() - 0.5) * 12, (R() - 0.5) * 20, (R() - 0.5) * 50); return; }
      if (chance(0.95)) { this.aimed = false; tap('fire'); }
    }
    lobby(p, tap) {
      code = p.$('code').textContent; const h = p.ses.host, set = (label, text) => { for (const w of p.$('settings').children) if (w.textContent.startsWith(label)) for (const b of w.querySelectorAll('button')) if (b.textContent === text) b.click(); };
      if (h.cup && h.cup.done) { over = true; return; }
      if (one && h.roster.filter((r) => !r.bot).length < count) { p.$('local-name').value = NAMES[h.roster.length]; return tap('local-add'); }
      if (K && h.set.game !== o.game) { for (const b of p.$('games-row').children) if (b.textContent.endsWith(K.name)) b.click(); return; }
      if (!this.ready) {
        if (h.roster.filter((r) => !r.bot).length < count - (this.tvOn ? 1 : 0)) return;
        this.ready = true; if (K) K.set(set, pick, count); const mode = pick(['Most points', 'Most points', 'Last one standing', 'Battle royale']); set('Goal', mode); set('Rounds', '5'); set('Family Cup', '3 matches'); set('Firing', chance(0.25) ? 'Take turns' : 'All at once'); set('Time', pick(['20s', '30s', '30s', '45s'])); if (chance(0.25)) set('Teams', 'Santas v Elves');
        for (let k = Math.floor(R() * 3); k--;) tap('b-bot');
        W.note('settings', JSON.stringify(h.set)); return;
      }
      if (tv && !this.tvOn) { this.tvOn = true; p.$('tv').checked = true; p.$('tv').fire('change'); return; }
      if (p.$('b-start').disabled && this.tvOn) return tap('b-bot'); // one guest and a TV: add an elf
      if (!p.$('b-start').disabled && chance(0.5)) { matches++; W.note('start', matches); tap('b-start'); }
    }
    results(p, tap) {
      const cup = p.ses.host.cup; if (cup && cup.done) { over = true; return; }
      if (!chance(0.25)) return; if (chance(0.15)) { W.note('back to the lobby'); return tap('b-lobby'); }
      matches++; W.note('again', matches); tap('b-again');
    }
    mishap() {
      const p = this.phone, kind = pick(one ? ['reload', 'crash', 'pocket'] : this.host ? ['reload', 'crash', 'pocket', 'wifi', 'blip', 'line'] : ['reload', 'crash', 'pocket', 'pocket', 'wifi', 'blip', 'blip', 'server']);
      stats.faults[kind] = (stats.faults[kind] || 0) + 1; this.settled = false; W.note(this.name, '***', kind); if (this.host) this.woe = W.now;
      if (kind === 'reload' || kind === 'crash') { p.kill(kind === 'crash'); W.after(1500 + R() * (kind === 'crash' ? 12000 : 2500), () => p.open(this.host ? '' : p.search)); } // same tab, same address
      else if (kind === 'pocket') { p.freeze(); W.after(2000 + R() * (chance(0.4) ? 60000 : 8000), () => { if (p.frozen) { W.note(this.name, 'is back'); p.wake(); } }); }
      else if (kind === 'wifi') p.lose(12000 + R() * 25000);
      else if (kind === 'blip') p.lose(500 + R() * 5000);
      else if (kind === 'line') { for (const q of p.peers) { const e = W.ids.get(q.id); if (e && e.peer === q) e.dead = true; } } // nobody can find the host any more, and nobody says so
      else { W.serverUp = false; W.after(5000 + R() * 30000, () => { W.serverUp = true; }); }
    }
  }

  const host = new Person('Host', true); await host.arrive(); await W.run(6000);
  if (!one) for (let k = 1; k < count; k++) { const q = new Person(NAMES[k]); await q.arrive(); await W.run(R() * 4000); }

  // Nothing may stand still for long, whatever happened.
  let key = '', moved = W.now; const LIMIT = 150e3;
  const watch = () => {
    if (stop) return; W.after(1000, watch);
    const h = host.phone.win && host.phone.ses && host.phone.ses.host, k = h ? h.phase + (!state(h) ? '' : K ? K.step(h) : h.S.n + h.S.cfg.seed) + (h.cup ? h.cup.played : '') + (h.phase === 'over' ? host.phone.$('results').hidden : '') : 'gone';
    // In the lobby the host waits until everybody is in. That takes as long as a phone is in a pocket, or without Wi-Fi or a server. But whoever could be in has to get in.
    const outside = h && h.phase === 'lobby' && !one ? people.filter((q) => !q.host && !h.roster.some((r) => r.name === q.name)) : []; for (const q of people) if (!outside.includes(q)) q.knocks = 0;
    for (const q of outside) if (W.serverUp && !host.phone.frozen && q.phone.win && !q.phone.frozen && W.now > Math.max(q.phone.offline, host.phone.offline) && ++q.knocks > LIMIT / 1000) fail(`${q.name} could be in the lobby for ${LIMIT / 1000}s, but does not get in`);
    if (k !== key || host.phone.frozen) { key = k; moved = W.now; } else if (outside.length) moved += 1000; else if (W.now - moved > LIMIT) fail(`stuck for ${LIMIT / 1000}s at "${key}"`);
    // Whoever's turn it is must have the controls in their hands.
    if (!K) for (const q of people) {
      const p = q.phone, g = p.win && !p.frozen && p.ses && p.game, id = g && !one && (q.host ? !tv || !q.tvOn : true) && h && h.S && (h.roster.find((r) => r.name === q.name) || {}).id;
      const idle = id && !g.demo && g.S && g.S.cfg.seed === h.S.cfg.seed && g.S.n === h.S.n && h.staged() && g.stage === h.phase && g.phase === 'wait' && !h.done.has(id) && (h.S.cfg.turns ? h.S.players[h.S.turn].id === id : h.S.players.some((x) => x.id === id && x.alive));
const cut = host.phone.frozen || !p.win || !p.$('link').hidden || W.now < Math.max(p.offline, host.phone.offline) + 5000; // they can see that the connection is gone
      q.idle = idle && !cut ? (q.idle || 0) + 1 : 0; if (q.idle > (g && g.locked.has(id) ? 25 : 5)) fail(`it is ${q.name}'s turn, but there are no controls`);
    }
    if (h && state(h) && (K ? h.phase === 'over' : h.S.over && h.phase !== 'lobby')) finished.add(K ? K.id(state(h)) : h.S.cfg.seed);
    if (h) { const ids = h.roster.map((r) => r.id), names = h.roster.filter((r) => !r.bot).map((r) => r.name); if (new Set(ids).size !== ids.length || new Set(names).size !== names.length) fail('someone is in the game twice: ' + names); if (h.roster.length > 8) fail('too many tanks'); }
  };
  watch();
  const t0 = W.now; while (!over && !stop && W.now - t0 < 6 * 3600e3 && W.errors.length < 1) await W.run(1000);
  if (!over && !stop && !W.errors.length) fail('the evening never ended');

  // Peace returns. Every phone must now show the same ending.
  calm = true; W.serverUp = true;
  if (over && !W.errors.length) {
    for (const q of people) if (q.phone.frozen) q.phone.wake();
    await W.run(130e3);
    const h = host.phone.ses.host, cup = h.cup, want = JSON.stringify(cup.table.map((e) => [e.id, e.pts]));
    if (cup.played !== 3 || !cup.done) fail('cup did not finish: ' + cup.played);
    if (finished.size !== 3) fail(`${finished.size} matches were finished, but the cup counts ${cup.played}`);
    for (const q of people) {
      const p = q.phone; if (!p.win || !p.ses) { fail(`${q.name} is not in the game at the end (${p.win ? p.doc.querySelectorAll('.screen').filter((e) => !e.hidden).map((e) => e.id) : 'closed'})`); continue; }
      const c = p.ses.last && p.ses.last.cup; if (!c || JSON.stringify(c.table.map((e) => [e.id, e.pts])) !== want) fail(`${q.name} has another cup table`);
      if (K) { const list = (x) => x.$('res-list').textContent; if (!list(p) || list(p) !== list(host.phone)) fail(`${q.name} sees another result: ${list(p)} instead of ${list(host.phone)}`); } else if (h.S && p.game.S && !p.game.film && JSON.stringify(p.game.S.players.map((x) => [x.id, x.score])) !== JSON.stringify(h.S.players.map((x) => [x.id, x.score]))) fail(`${q.name} has other scores`);
      if (!state(h)) fail('the host is not at the results'); else if (p.$('results').hidden) fail(`${q.name} does not see the results`); else if (!/the cup!/.test(p.$('f-title').textContent)) fail(`${q.name} never saw who won the cup`);
    }
    const humans = one ? count : people.filter((q) => !(q.host && tv)).length; if (cup.table.length !== humans) fail(`${cup.table.length} people in the cup, expected ${humans}`);
  }
  stop = true;
  return { seed, mood, count, tv, one, matches, minutes: Math.round((W.now - t0) / 6e4), faults: stats.faults, taps: stats.taps, notices: people.reduce((a, q) => a + (q.notices || 0), 0), bad: W.errors[0] || trouble, log: W.log, W, people };
}

if (process.argv[1] && process.argv[1].endsWith('chaos.mjs')) {
  const [from = 1, n = 10, mood = 'rough', game = 'tanks'] = process.argv.slice(2), all = {}; let bad = 0, taps = 0, faults = 0, mins = 0; const t = performance.now();
  for (let s = +from; s < +from + +n; s++) {
    let r; try { r = await evening(s, mood, { game }); } catch (e) { r = { bad: 'lab broke: ' + e.stack.split('\n').slice(0, 3).join(' | '), log: [] }; }
    if (r.bad) { bad++; console.log(`BAD seed ${s} ${mood}: ${r.bad}\n   ${JSON.stringify({ count: r.count, tv: r.tv, one: r.one, matches: r.matches })}\n   ${r.log.slice(-(process.env.LOG || 6)).join('\n   ')}`); }
    for (const k in r.faults || {}) { all[k] = (all[k] || 0) + r.faults[k]; faults += r.faults[k]; } taps += r.taps || 0; mins += r.minutes || 0;
  }
  console.log(`${bad ? 'FAILED' : 'ok'} ${n - bad}/${n} ${mood} ${game === 'tanks' ? '' : game + ' '}evenings (${(mins / 60).toFixed(1)} h of play, ${taps} taps, ${faults} mishaps ${JSON.stringify(all)}) in ${((performance.now() - t) / 1000).toFixed(0)}s`);
  process.exitCode = bad ? 1 : 0;
}
