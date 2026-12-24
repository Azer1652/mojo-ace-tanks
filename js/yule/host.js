// The referee of Yule Nukem. The toys live here, and so do the elves, the doors and the points.
// Everyone's own phone walks and shoots for its own player, decides whether something hit them,
// and says so. That way a slow line never costs anybody a shot, or a life.
import { Room } from '../room.js';
import { CELL } from './level.js';
import { level, after, LEVELS, ORDER as LIST } from './levels.js';
import { cellAt, sees } from './world.js';
import { through } from './way.js';
import { newToys, seeded, add, twin, crowd, step, wake, harm, splash, burst, doors, pack, grazes, along, scorch, KINDS, MOODS, BEAT, DT } from './foes.js';
import { ARMS, ORDER, GOODS, MOST, wants, take } from './arms.js';
import { newHero, stepHero, fire, hurt, strikes, EYE, FULL } from './hero.js';
import { newMind, think } from './bot.js';

export const COUNT = 5200; const HOLD = 3300, PATIENCE = 12000; // ms: the countdown; how long it still takes once the last phone is ready; how long we wait for that phone
const SILENT = 4000; // so long without news from a phone, and the toys leave its player alone
export const TURN = 100000; // on a shared phone, for one player
const ALONE = 3.2, WAIT = 11, HELP = 1.4, SAFE = 2.5; // seconds: back on your feet without friends, with friends, with a friend next to you; and left in peace after that
const LEAVE = 15; // seconds the others still have when somebody is at the way out
export const refills = (L) => L.things.filter((t) => GOODS[t.kind] && GOODS[t.kind].give && !GOODS[t.kind].arm && L.part[cellAt(L, t.x, t.y)] === L.lair);
export const PRIZE = { secret: 100, help: 40, fall: -25 };

/** A hero in as few numbers as possible, and back. After the 13 that are the hero: how often they have shot, whether they are walking, and how far up they aim. */
const GEAR = ['ice', 'canes', 'puds', 'volts', 'bigs'], BAG = ORDER.slice(1);
export const slim = (h, shots = 0, busy = 0, p = 0) => [Math.round(h.x * 100), Math.round(h.y * 100), Math.round(h.z * 100), Math.round(h.a * 1000), h.hp, h.wool, ORDER.indexOf(h.arm), BAG.reduce((n, k, i) => n + (h.have[k] ? 1 << i : 0), 0), h.ice, h.canes, h.puds, h.volts, h.bigs, shots, busy, Math.round(p * 1000)];
export const thick = (l, h = newHero(0, 0)) => { Object.assign(h, { x: l[0] / 100, y: l[1] / 100, z: l[2] / 100, a: l[3] / 1000, hp: l[4], wool: l[5], arm: ORDER[l[6]] || 'snow', have: { snow: true } }); BAG.forEach((k, i) => { h.have[k] = !!(l[7] & (1 << i)); }); GEAR.forEach((k, i) => { h[k] = l[8 + i]; }); return h; };
const fine = (L, l) => Array.isArray(l) && l.length === 16 && l.every(Number.isFinite) && l[0] > 0 && l[1] > 0 && l[0] < L.w * CELL * 100 && l[1] < L.h * CELL * 100;

export class Yule extends Room {
  static kind = 'yule'; static least = 1; static beat = BEAT;
  static defaults = { mood: 'lively', level: LIST[0] };

  setUp() { this.S = null; this.W = null; this.men = []; this.busy = new Set(); this.goAt = 0; this.until = 0; this.puds = []; this.ev = []; this.next = null; this.gear = {}; }
  /** The level we are in. */
  get L() { return level(this.S.level); }

  // ---------- one night among the toys ----------
  start() {
    if (this.roster.length < this.constructor.least) return; this.openCup(); const people = this.roster.filter((r) => !r.bot);
    if (!this.next) this.gear = {}; // from the beginning
    this.S = { id: Math.floor(Math.random() * 2 ** 31), mood: MOODS[this.set.mood] ? this.set.mood : 'lively', level: this.next || (LEVELS[this.set.level] ? this.set.level : LIST[0]), players: this.roster.map((r) => this.seat(r)),
      heats: !this.net && people.length > 1 ? people.map((r) => r.id) : null }; // several people on one phone play in turns
    const S = this.S, n = S.heats ? S.players.length - S.heats.length + 1 : S.players.length;
    this.W = newToys(this.L, n, S.mood, seeded(S.id)); this.check = 0; this.keys = []; this.turn = 0; this.puds = []; this.ev = []; this.base = 0; this.won = false; this.sprung = []; this.ends = null; this.wiped = this.leave = this.tries = 0; this.found = 0;
    this.men = S.players.map((p, i) => this.body(p, i)); this.remember(); this.lobby(); this.line('start');
  }
  seat(r) { return { id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist }; }
  body(p, i) {
    const at = this.spot(i), h = newHero(at.x, at.y), had = this.gear[p.id]; for (const k of this.L.kit || '') take(h, k);
    if (had) { const g = thick(had); for (const k of ['wool', ...GEAR]) h[k] = Math.min(MOST[k], Math.max(h[k], g[k])); for (const k of BAG) h.have[k] = !!(h.have[k] || g.have[k]); h.arm = g.arm; } // whatever you had left in the level before
    return { h, mind: newMind(p.bot || 'normal'), heard: Date.now(), away: false, out: !!this.S.heats && !p.bot && p.id !== this.S.heats[this.turn], down: 0, help: 0, safe: 0, shots: 0, pitch: 0, busy: 0, pts: 0, pops: 0, falls: 0, gifts: 0, saves: 0, taken: new Set() };
  }
  /** Where player i begins: at the start, or round the last checkpoint. */
  spot(i) { const L = this.L; if (!this.check) { const s = L.starts[(i * 3 + 1) % L.starts.length]; return { x: s[0], y: s[1] }; } const c = L.checks[this.check - 1], a = i * 2.4; return i ? { x: c.x + Math.cos(a) * 1.1, y: c.y + Math.sin(a) * 1.1 } : { x: c.x, y: c.y }; }
  /** Everybody ready? On a shared phone, first the right person has to take it. */
  line(t = 'snap') {
    const S = this.S, now = Date.now(); this.base = this.W.k; this.phase = S.heats ? 'pass' : 'grid'; this.goAt = now + COUNT - this.W.k * BEAT; this.lined = now; this.held = false;
    this.busy = new Set(S.heats || this.demo ? [] : S.players.filter((p) => !p.bot && this.present(p.id)).map((p) => p.id)); this.send({ ...this.word(), t }); this.save();
  }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  /** Milliseconds in this level. In the countdown it is still before `base`. */
  clock() { return this.phase === 'pass' ? this.base * BEAT - COUNT : Date.now() - this.goAt; }
  word() {
    return { t: 'snap', game: 'yule', S: this.S, phase: this.phase, clock: this.clock(), s: this.goAt, base: this.base, turn: this.S.heats ? this.S.heats[this.turn] : null, left: this.turnEnds ? Math.max(0, this.turnEnds - this.W.k * BEAT) : null, W: pack(this.W), keys: this.keys, done: this.sprung, check: this.check, wait: this.held ? [...this.busy] : null, over: this.phase === 'over' ? this.ends : null,
      men: this.men.map((m) => ({ l: slim(m.h, m.shots, m.busy, m.pitch), out: m.out, down: m.down, away: m.away, pts: m.pts, pops: m.pops, falls: m.falls, gifts: m.gifts, saves: m.saves, taken: [...m.taken] })) };
  }
  catchUp(link) { link.send(this.word()); }
  /** Somebody comes in halfway: the more the merrier. */
  late(r) { const S = this.S; if (!S || S.heats || this.phase === 'over' || S.players.some((p) => p.id === r.id)) return; const p = this.seat(r); S.players.push(p); this.men.push(this.body(p, S.players.length - 1)); this.send(this.word()); this.save(); }
  /** Only for phones that already have the whole picture. */
  report(m, quick) { this.deliver(m); for (const l of this.links.keys()) l.send(m, quick); }

  // ---------- what the players say ----------
  hear(id, m, link) {
    const S = this.S; if (!S || this.phase === 'over' || m.n !== S.id) return;
    if (m.t === 'ready' && this.phase === 'pass') { this.phase = 'grid'; this.goAt = Date.now() + 3300 - this.base * BEAT; this.tellTime(); return; }
    if (m.t === 'here') { if (this.busy.delete(id) && this.phase === 'grid' && this.clock() - this.base * BEAT > -HOLD) { this.goAt = Date.now() + HOLD - this.base * BEAT; this.tellTime(); } return; }
    const i = S.players.findIndex((p) => p.id === id), k = this.men[i]; if (!k || k.out || S.players[i].bot) return; k.heard = Date.now(); k.away = false;
    if (m.t === 'me') { if (!fine(this.L, m.l) || k.down || m.up !== k.falls) return; thick(m.l, k.h); k.shots = m.l[13]; k.busy = m.l[14]; k.pitch = m.l[15] / 1000; if (this.phase === 'grid' || k.h.hp > 0) return; this.fell(i); return; }
    if (this.phase !== 'play' && this.phase !== 'won') return;
    if (m.t === 'hits' && Array.isArray(m.l)) for (const q of m.l.slice(0, 40)) { const f = this.foe(q[0]); if (f && q[1] > 0) harm(this.L, this.W, f, Math.min(260, q[1]), i, this.ev); }
    else if (m.t === 'lob' && fine(this.L, m.l)) this.report({ t: 'lob', n: S.id, i, l: m.l });
    else if (m.t === 'blast' && [m.x, m.y, m.z].every(Number.isFinite)) this.boom(m.x, m.y, m.z, i, m.big ? 'big' : 'pud');
    else if (m.t === 'take') this.takes(i, m.k); else if (m.t === 'ow') { const s = this.W.shots.find((q) => q.id === m.s); this.ev.push({ e: 'ow', s: m.s, i }); if (s && !s.done) { s.done = true; if (s.blast) this.crack(s, k.h, i); } } else if (m.t === 'down' && m.up === k.falls && !k.down) this.fell(i);
    this.flush();
  }
  foe(id) { return this.W.foes.find((f) => f.id === id); }
  /** A pudding of player i lands, or a big bauble. */
  boom(x, y, z, i, arm = 'pud') { const [r, n] = ARMS[arm].blast, p = this.S.players[i]; this.ev.push({ e: 'boom', x, y, z, r, i, ...(arm === 'big' ? { big: 1 } : {}) }); splash(this.L, this.W, x, y, z, r, n * (1 + (p.boost || 0) / 100), i, this.ev); }
  /** One of the toys' crackers bursts at p, against player `direct` or against a wall. Phones work out for themselves what that does to their player; this is for the elves. */
  crack(s, p, direct = -1) { const open = doors(this.W); this.men.forEach((k, i) => { if (!this.S.players[i].bot || k.down || k.out || i === direct) return; const n = scorch(s, p.x, p.y, p.z, k.h); if (n && sees(this.L, { x: p.x, y: p.y, z: p.z + 0.3 }, { x: k.h.x, y: k.h.y, z: k.h.z + 1 }, open)) this.ouch(i, n); }); }
  /** When a boss calls for help, there is something to eat and to shoot with in his hall again. */
  refill(taken) { for (const t of refills(this.L)) taken.delete(t.id); }
  takes(i, id) {
    const t = this.L.things.find((q) => q.id === id), k = this.men[i], G = t && GOODS[t.kind]; if (!G || k.taken.has(id) || (G.key && this.keys.includes(G.key))) return; k.taken.add(id);
    if (G.points) { k.pts += G.points; k.gifts++; } if (G.key) { this.keys.push(G.key); k.pts += 50; } this.ev.push({ e: 'took', i, k: id }); this.happens(t.kind, i); this.save();
  }
  /** Something happens for the first time: toys come out, doors open. on: see `also` in level.js. */
  happens(on, i = null) {
    const W = this.W, L = this.L; if (this.sprung.includes(on)) return; const toys = L.things.filter((t) => t.on === on), shut_ = L.doors.filter((d) => d.on === on && !W.open.includes(d.id)), b = L.buttons.some((q) => q.on === on); if (!toys.length && !shut_.length && !b) return; this.sprung.push(on); this.ev.push({ e: 'did', on, i });
    for (const d of shut_) { W.open.push(d.id); this.ev.push({ e: 'open', d: d.id, i }); } const more = crowd(W), come = (f) => { f.act = 'walk'; f.cool = 14; this.ev.push({ e: 'new', f: f.id }); };
    for (const t of toys) { const f = add(W, t.kind, t.x, t.y, L.floor[cellAt(L, t.x, t.y)], 0); f.of = t.of; come(f); if (KINDS[t.kind].hp < 100 && Math.random() < more) { const o = twin(L, W, f); if (o) come(o); } }
  }

  // ---------- falling over and getting up ----------
  fell(i) { const k = this.men[i]; if (k.down) return; k.down = this.W.k || 1; k.help = 0; k.falls++; k.h.hp = 0; k.pts = Math.max(0, k.pts + PRIZE.fall); this.ev.push({ e: 'down', i, n: k.falls }); }
  up(i, by) {
    const k = this.men[i], at = by === undefined ? this.spot(i) : k.h; Object.assign(k.h, { x: at.x, y: at.y, vx: 0, vy: 0, hp: by === undefined ? FULL : 50, down: false }); if (by === undefined) k.h.z = 0; k.down = 0; k.safe = this.W.k + SAFE / DT; k.heard = Date.now(); if (by !== undefined) { this.men[by].saves++; this.men[by].pts += PRIZE.help; }
    this.ev.push({ e: 'up', i, l: slim(k.h), by: by ?? null });
  }
  floor(i) {
    const k = this.men[i], S = this.S, near = this.men.findIndex((o, j) => j !== i && !o.down && !o.out && !o.away && Math.hypot(o.h.x - k.h.x, o.h.y - k.h.y) < 1.8), gone = (this.W.k - k.down) * DT;
    k.help = near >= 0 ? k.help + DT : Math.max(0, k.help - DT); if (k.help >= HELP) return this.up(i, near); if (this.wiped) return;
    if (S.heats && !S.players[i].bot) { if (gone > 2) this.pass(); return; } if (gone > (this.men.some((o) => !o.down && !o.out && !o.away) ? WAIT : ALONE)) this.up(i);
  }
  /** Is this a night on which the toys come back when nobody is left standing? Not for beginners. */
  strict() { const S = this.S; return !!MOODS[S.mood].back && !S.heats && !S.players.every((p) => !p.bot && p.assist); }
  /** At the start and at every checkpoint: how things are, to go back to. */
  remember() { this.mark = { toys: this.W.foes.filter((f) => f.act !== 'gone').map((f) => f.id), ids: this.W.ids, open: [...this.W.open], sprung: [...this.sprung], keys: [...this.keys], found: this.found, men: this.men.map((k) => ({ l: slim(k.h), taken: [...k.taken], pts: k.pts, pops: k.pops, gifts: k.gifts })) }; }
  /** Everybody was wrapped up at once: back to how it was at the last checkpoint. */
  back() {
    const S = this.S, W = this.W, m = this.mark, L = this.L, M = MOODS[S.mood], was = W.foes, soft = ++this.tries >= M.mercy, heal = soft ? 0 : M.back, live = new Set(soft ? was.filter((f) => f.act !== 'gone').map((f) => f.id) : m.toys), boss = was.find((f) => KINDS[f.kind].boss); this.flush();
    W.foes = [...newToys(L, W.n, W.mood, seeded(S.id)).foes.map((f, i) => (live.has(f.id) ? f : was[i])), ...was.filter((f) => f.id >= W.first && (soft || f.id < m.ids))]; const now = W.foes.find((f) => KINDS[f.kind].boss); if (boss && now) { now.hp = Math.round(boss.hp + (now.max - boss.hp) * heal); now.by = heal < 1 ? boss.by : {}; now.angry = heal < 1 ? boss.angry : 0; } if (heal === 1) W.called = 0;
    Object.assign(W, { shots: [], set: undefined, field: undefined, home: undefined }); if (!soft) { W.open = [...m.open]; this.sprung = [...m.sprung]; this.keys = [...m.keys]; this.found = m.found; } this.puds = []; this.wiped = this.leave = 0;
    this.men.forEach((k, i) => { const q = m.men[i], at = this.spot(i); if (q && !soft) { thick(q.l, k.h); Object.assign(k, { taken: new Set(q.taken), pts: Math.max(0, q.pts + PRIZE.fall), pops: q.pops, gifts: q.gifts }); } k.h.wool = Math.max(k.h.wool, Math.min(100, (this.tries - 1) * 25)); /* somebody at home has been knitting */ if (soft) this.refill(k.taken); Object.assign(k.h, { x: at.x, y: at.y, z: 0, vx: 0, vy: 0, hp: FULL, down: false }); Object.assign(k, { down: 0, help: 0, safe: W.k + SAFE / DT, heard: Date.now() }); });
    this.send({ ...this.word(), back: this.tries }); this.save();
  }
  /** The shared phone goes to the next in line, who carries on where this one stopped. */
  pass() {
    this.flush(); if (this.phase !== 'play') return; /* it was over at the very last moment */ const S = this.S, was = this.men[S.players.findIndex((p) => p.id === S.heats[this.turn])]; this.turn = (this.turn + 1) % S.heats.length; const i = S.players.findIndex((p) => p.id === S.heats[this.turn]), k = this.men[i], at = was.down ? this.spot(0) : was.h;
    k.h = { ...was.h, have: { ...was.h.have }, x: at.x, y: at.y, z: was.down ? 0 : was.h.z, vx: 0, vy: 0, hp: was.down ? FULL : Math.max(60, was.h.hp), down: false }; k.taken = new Set([...was.taken]); was.out = true; was.down = 0; Object.assign(k, { out: false, down: 0, safe: this.W.k + 60, heard: Date.now() }); this.line();
  }

  // ---------- the clock ----------
  tick() {
    const S = this.S, now = Date.now(); if (!S) return;
    if (this.phase === 'grid') {
      const was = this.held, left = () => this.clock() - this.base * BEAT; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || left() > -HOLD); if (this.held) this.goAt = now + HOLD - this.base * BEAT; if (this.held !== was || (left() < -300 && now - (this.told || 0) > 450)) this.tellTime();
      if (left() >= 0) { this.phase = 'play'; this.turnEnds = S.heats ? this.base * BEAT + TURN : 0; for (const k of this.men) k.heard = Math.max(k.heard, now); this.tellTime(); }
    }
    if (this.phase === 'won' && now > this.until) return this.finish(); if (this.phase !== 'play' && this.phase !== 'won') return;
    let to = Math.floor(this.clock() / BEAT); if (to - this.W.k > 50) { this.goAt = now - (this.W.k + 1) * BEAT; to = this.W.k + 1; this.tellTime(); } // this phone was asleep, and so was the workshop
    while (this.W.k < to && (this.phase === 'play' || this.phase === 'won')) this.beat(now);
    if (this.phase !== 'play' && this.phase !== 'won') return; this.flush(); if (now - (this.cast_ || 0) > 95) { this.cast_ = now; this.news(); } if (now - (this.kept || 0) > 1500) { this.kept = now; this.save(); }
  }
  tellTime() { this.told = Date.now(); this.report({ t: 'go', n: this.S.id, phase: this.phase, clock: this.clock(), s: this.goAt, base: this.base, w: this.held ? this.S.players.map((p, i) => (this.busy.has(p.id) ? i : -1)).filter((i) => i >= 0) : null }); }
  flush() { for (const e of this.ev) if (e.e === 'gone') this.popped(this.foe(e.id)); /* which may add to the list */ else if (e.e === 'new') { const f = this.foe(e.f); Object.assign(e, { kind: f.kind, x: f.x, y: f.y, z: f.z, a: f.a, hp: f.max }); } if (this.ev.length) this.report({ t: 'ev', n: this.S.id, k: this.W.k, l: this.ev.splice(0) }); }
  /** Where everybody and everything is. Old news in a moment. */
  news() {
    const f = this.W.foes.filter((q) => q.act !== 'gone' && q.act !== 'sleep').map((q) => [q.id, Math.round(q.x * 100), Math.round(q.y * 100), Math.round(q.z * 100), Math.round((q.a % 6.2832) * 100), q.act, q.t, Math.round((q.hp / q.max) * 100)]);
    this.report({ t: 'w', n: this.S.id, at: this.clock(), k: this.W.k, p: this.men.map((m) => (m.out ? null : [...slim(m.h, m.shots, m.busy, m.pitch), m.down, Math.round((m.help / HELP) * 100), m.away ? 1 : 0, m.pts])), f }, true);
  }
  beat(now) {
    const S = this.S, W = this.W, L = this.L, open = doors(W), ev = this.ev, from = ev.length, king = W.foes.find((f) => KINDS[f.kind].boss);
    if (king && king.act === 'gone' && this.phase === 'play' && !ev.length) { this.popped(king); this.flush(); return; } // this phone went out just as he fell
    this.men.forEach((k, i) => { if (S.players[i].bot || k.out) return; if (this.phase === 'play' && !k.away && now - k.heard > SILENT) k.away = true; });
    if (!this.demo && this.men.every((k, i) => S.players[i].bot || k.out || k.away)) { W.k++; return; } // nobody is watching
    this.elves(open, ev); step(L, W, this.men.map((k, i) => ({ i, x: k.h.x, y: k.h.y, z: k.h.z, ok: !k.out && !k.down && !k.away && k.safe < W.k && this.phase === 'play' })), ev); this.lobs(open, ev);
    for (const s of W.shots) this.men.forEach((k, i) => { if (S.players[i].bot && !k.down && !k.out && !s.done && grazes(s, W.k - 1, W.k, k.h)) { s.done = true; ev.push({ e: 'ow', s: s.id, i }); this.ouch(i, s.hurt); if (s.blast) this.crack(s, k.h, i); } });
    for (const s of W.fell) this.crack(s, along(s, s.k + s.far / s.v / DT));
    this.men.forEach((k, i) => { if (k.out) return; if (k.down) this.floor(i); else if (!k.away) this.around(i, k, open, ev); }); if (this.phase !== 'play' && this.phase !== 'won') return;
    if (this.phase === 'play') { this.exits(); if (this.strict() && this.men.every((k) => k.out || k.away || k.down)) { if (!this.wiped) this.wiped = W.k; else if ((W.k - this.wiped) * DT > ALONE) return this.back(); } else this.wiped = 0; }
    for (const e of ev.slice(from)) { if (e.e === 'call') this.men.forEach((k) => this.refill(k.taken)); if (e.e === 'bite' && S.players[e.i].bot) this.ouch(e.i, e.hurt); }
    if (this.turnEnds && W.k * BEAT > this.turnEnds && this.phase === 'play' && !W.foes.some((f) => f.act === 'aim' || f.act === 'fuse' || f.act === 'bite')) this.pass();
  }
  /** Hurts an elf. */
  ouch(i, n) { const k = this.men[i]; if (k.down || k.safe > this.W.k) return; hurt(k.h, n / (1 + (this.S.players[i].boost || 0) / 125)); if (k.h.hp <= 0) this.fell(i); }
  popped(f) {
    const K = KINDS[f.kind], all = Object.values(f.by).reduce((a, b) => a + b, 0); let best = -1; for (const [i, n] of Object.entries(f.by)) { const k = this.men[i]; if (!k) continue; k.pts += Math.round((K.points * n) / all); if (best < 0 || n > f.by[best]) best = i; } if (best >= 0) this.men[best].pops++;
    if (f.of && !this.W.foes.some((o) => o.of === f.of && o.act !== 'gone')) this.happens(f.of + '!');
    if (K.boss) { for (const o of this.W.foes) if (o.act !== 'gone') burst(this.L, this.W, o, null, []); this.win(8000); }
  }
  win(ms) { if (this.won) return; this.won = true; this.phase = 'won'; this.until = Date.now() + ms; this.turnEnds = 0; this.ev.push({ e: 'won' }); this.save(); }
  /** The way out: as soon as everybody who can walk is there, or a little after the first. */
  exits() {
    const S = this.S, L = this.L; if (!L.exit.length || L.boss) return; const all = this.men.filter((k) => !k.out && !k.away && !k.down), people = all.filter((k) => !S.players[this.men.indexOf(k)].bot), on = people.length ? people : all, there = on.filter((k) => L.exit.some((q) => Math.hypot(q.x - k.h.x, q.y - k.h.y) < 1.7)); if (!there.length) { this.leave = 0; return; }
    if (there.length === on.length || !people.length || (this.leave && (this.W.k - this.leave) * DT > LEAVE)) return this.win(3200); if (!this.leave) { this.leave = this.W.k; this.ev.push({ e: 'exit', i: this.men.indexOf(there[0]), secs: LEAVE }); }
  }
  /** What somebody walks into: doors, checkpoints, and for elves whatever lies on the floor. */
  around(i, k, open, ev) {
    const L = this.L, h = k.h, bot = this.S.players[i].bot, cx = Math.floor(h.x / CELL), cy = Math.floor(h.y / CELL);
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      const id = x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : L.door[y * L.w + x]; if (id < 0 || this.W.open.includes(id)) continue; const D = L.doors[id], reach = D.kind === 'secret' ? 0.42 : 1.1, dx = Math.max(0, Math.abs(h.x - (x + 0.5) * CELL) - CELL / 2), dy = Math.max(0, Math.abs(h.y - (y + 0.5) * CELL) - CELL / 2); if (D.kind === 'closet' || dx > reach || dy > reach || (D.kind === 'secret' && bot)) continue;
      if (D.kind === 'shutter' || (D.kind !== 'door' && D.kind !== 'secret' && !this.keys.includes(D.kind))) { if (!bot && !(this.W.k < (k.said || 0))) { k.said = this.W.k + 80; ev.push({ e: 'locked', i, d: id }); } continue; }
      this.W.open.push(id); doors(this.W); ev.push({ e: 'open', d: id, i }); if (D.kind === 'secret') { k.pts += PRIZE.secret; k.gifts++; this.found++; }
      if (L.boss && D.cells.some(([a, b]) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([p, q]) => { const j = (b + q) * L.w + a + p; return !L.wall[j] && L.part[j] === L.lair; }))) for (const f of this.W.foes) if (KINDS[f.kind].boss) wake(L, this.W, f, ev); // he hears it
    }
    for (const b of L.buttons) if (!this.sprung.includes(b.on) && Math.hypot(b.x - h.x, b.y - h.y) < 0.75) this.happens(b.on, i); const s = L.step[cy * L.w + cx]; if (s) this.happens(s, i);
    // A new checkpoint, or the last one again with a key or a door that is open now.
    for (const c of L.checks) if ((c.id > this.check || (c.id === this.check && this.keys.length + this.sprung.length > this.mark.keys.length + this.mark.sprung.length)) && Math.hypot(c.x - h.x, c.y - h.y) < 3.2 && Math.abs(c.y - h.y) < 2.2) { this.check = c.id; ev.push({ e: 'check', id: c.id, i }); this.tries = 0; this.remember(); }
    if (bot) for (const t of L.things) if (GOODS[t.kind] && t.kind !== '$' && !k.taken.has(t.id) && Math.hypot(t.x - h.x, t.y - h.y) < 0.9 && !(GOODS[t.kind].key && this.keys.includes(GOODS[t.kind].key)) && wants(h, t.kind)) { take(h, t.kind); this.takes(i, t.id); }
  }
  elves(open, ev) {
    const S = this.S, W = this.W, L = this.L; if (!S.players.some((p) => p.bot)) return;
    const T = { L, W, open, may: through(L, open, this.keys), men: this.men.map((k, i) => ({ h: k.h, down: k.down, out: k.out, away: k.away, bot: S.players[i].bot })), keys: this.keys, done: this.sprung, taken: this.men.map((k) => k.taken), reach: (t) => W.field && W.field[cellAt(L, t.x, t.y)] < 14 };
    this.men.forEach((k, i) => {
      const p = S.players[i], h = k.h; if (!p.bot || k.down || k.out) return; const d = think(T, i, k.mind, DT); stepHero(L, h, d.ahead, d.side, DT, open); k.busy = Math.hypot(h.vx, h.vy) > 1 ? 1 : 0; if (!d.fire) return;
      const s = fire(L, h, W.foes, open, { boost: p.boost, help: true }); if (!s) return; k.shots++; k.pitch = s.p; if (ARMS[s.arm].speed) { const c = Math.cos(s.p), q = { x: h.x, y: h.y, z: h.z + EYE - 0.2, dx: Math.cos(s.a) * c, dy: Math.sin(s.a) * c, dz: Math.sin(s.p), v: ARMS[s.arm].speed, arm: s.arm, k: W.k, by: i, end: W.k + 60 }; this.puds.push(q); this.report({ t: 'lob', n: S.id, i, l: slim(h, k.shots, 0, s.p) }); } else for (const [f, n] of s.hits) harm(L, W, f, n * 0.8, i, ev);
    });
  }
  /** The elves' puddings in the air. */
  lobs(open, ev) {
    const W = this.W, L = this.L; if (!this.puds.length) return; const left = [];
    for (const q of this.puds) { const a = along(q, W.k - 1), b = along(q, W.k), f = W.foes.find((o) => o.act !== 'gone' && strikes(a.x, a.y, a.z, q.dx, q.dy, q.dz, { ...o, r: o.r + 0.2 }, b.m - a.m) >= 0), clear = sees(L, a, b, open); if (!f && clear && W.k < q.end) { left.push(q); continue; } const at = f || !clear ? a : b; this.boom(at.x, at.y, at.z, q.by, q.arm); }
    this.puds = left;
  }

  // ---------- the result ----------
  finish() {
    const S = this.S; this.phase = 'over'; this.turnEnds = 0; const rank = this.men.map((_, i) => i).sort((a, b) => this.men[b].pts - this.men[a].pts); this.ends = { rank, men: this.men.map((k) => ({ pts: k.pts, pops: k.pops, falls: k.falls, gifts: k.gifts, saves: k.saves })), secs: Math.round((this.W.k * BEAT) / 1000), toys: [this.W.foes.filter((f) => f.act === 'gone' && Object.keys(f.by).length).length, this.W.foes.length], secrets: [this.found, this.L.doors.filter((d) => d.kind === 'secret').length] };
    this.next = after(S.level); this.gear = {}; S.players.forEach((p, i) => { this.gear[p.id] = slim(this.men[i].h); }); // for the level after this one
    this.send({ t: 'over', n: S.id, ...this.ends }); this.save();
    this.settle({ rows: rank.map((i) => { const p = S.players[i]; return { id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key: this.men[i].pts }; }), star: this.star() });
  }
  /** Two extra points in the Family Cup for whoever found the most presents. */
  star() { const l = this.men.map((k, i) => [k.gifts, this.S.players[i]]).filter((q) => !q[1].bot).sort((a, b) => b[0] - a[0]); return l.length && l[0][0] && (!l[1] || l[0][0] > l[1][0]) ? { id: l[0][1].id, icon: '🎁' } : null; }

  // ---------- surviving a reload ----------
  keeps() { return this.S && { snap: { S: this.S, W: pack(this.W), phase: this.phase, base: this.base, turn: this.turn, turnEnds: this.turnEnds, keys: this.keys, check: this.check, won: this.won, sprung: this.sprung, found: this.found, tries: this.tries, mark: this.mark, next: this.next, gear: this.gear, ends: this.ends, men: this.men.map(({ mind, ...k }) => ({ ...k, taken: [...k.taken] })) } }; }
  restore({ snap }) {
    const now = Date.now(); Object.assign(this, { S: snap.S, W: snap.W, phase: snap.phase, base: snap.base, turn: snap.turn, turnEnds: snap.turnEnds, keys: snap.keys, check: snap.check, won: snap.won, sprung: snap.sprung, found: snap.found, tries: snap.tries || 0, mark: snap.mark, next: snap.next, gear: snap.gear || {}, wiped: 0, leave: 0, ends: snap.ends, puds: [], ev: [], held: false, until: now + 5000, lined: now });
    this.men = snap.men.map((k, i) => ({ ...k, taken: new Set(k.taken), mind: newMind(this.S.players[i].bot || 'normal'), heard: now + 6000, away: false })); this.goAt = now + 2600 - this.W.k * BEAT;
    if (this.phase === 'play' || this.phase === 'grid') { if (this.S.heats) this.phase = 'pass'; else this.phase = 'grid'; this.base = this.W.k; this.goAt = now + COUNT - this.base * BEAT; } // a moment to get your thumbs back in place
  }
}
