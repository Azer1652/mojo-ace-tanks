// The race referee. Everyone's own phone drives their own car and says where it
// is; this passes the positions on, drives the elves and whoever dropped out,
// and decides the result. A phone's own clock times its own race, so a slow
// connection costs nobody a hundredth of a second.
import { Room } from '../room.js';
import { TRACKS, getTrack } from './track.js';
import { DT, newCar, stepCar, slipstream, autopilot, skill, faster, mercy, pack, unpack, sane, bitsOf } from './car.js';

const COUNT = 6000; // from the start message to GO, in ms
const HOLD = 4000, PATIENCE = 12000; // a phone that is still building the landscape holds the countdown here, but not for ever
const SILENT = 3000; // after this long without news, the computer takes the wheel
const TICK = DT * 1000;

export class Race extends Room {
  static kind = 'race'; static least = 1; static beat = 50;
  static defaults = { track: 'random', laps: 3 };
  static last = 40000; // how long the others may still drive once the first person is home

  setUp() { this.S = null; this.cars = []; this.ran = 0; this.closeAt = this.endAt = 0; }

  // ---------- one race ----------
  start() {
    const people = this.roster.filter((r) => !r.bot);
    if (this.roster.length < this.constructor.least) return;
    const track = this.pick(this.S && this.S.track);
    this.openCup();
    const field = this.roster.slice().sort(() => Math.random() - 0.5); // a new grid every race
    this.S = {
      id: Math.floor(Math.random() * 2 ** 31), track, laps: this.set.laps,
      // Several people on one phone drive one after another, against recordings of those before them.
      heats: !this.net && people.length > 1 ? people.map((r) => r.id) : null,
      players: field.map((r) => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist })),
    };
    this.heat = 0; this.tapes = {}; this.lobby(); this.line();
  }
  /** Which track is next. last: the one before. */
  pick(last) { const keys = Object.keys(TRACKS); return TRACKS[this.set.track] ? this.set.track : keys.filter((k) => k !== last)[Math.floor(Math.random() * (keys.length - (last ? 1 : 0)))]; }
  /** Everyone to the grid. */
  line() { this.grid(); this.send({ ...this.word(), t: 'start' }); this.save(); }
  grid() {
    const S = this.S, t = getTrack(S.track), turn = S.heats && S.heats[this.heat];
    this.cars = S.players.map((p, i) => ({ c: newCar(t, i), own: (p.id.length * 0.37 + i * 1.71) % 7, heard: Date.now(), done: this.cars[i] && S.heats ? this.cars[i].done : null, lap: 0, best: null, here: !!p.bot, tape: this.tapes[p.id] || null, out: !!turn && !p.bot && p.id !== turn && !this.tapes[p.id], put: 0 }));
    if (turn) this.cars.forEach((k, i) => { if (S.players[i].id === turn) k.done = null; });
    this.rec = {}; this.ran = 0; this.closeAt = this.endAt = 0; this.phase = turn ? 'pass' : 'grid'; this.goAt = Date.now() + COUNT;
    this.busy = new Set(turn || this.demo ? [] : S.players.filter((p) => !p.bot && this.present(p.id)).map((p) => p.id)); this.lined = this.ticked = Date.now(); this.held = false; // whoever does not see the road yet
  }
  /** First the others and then our own screen: that one builds the landscape at once, and until it is done nobody would hear that we begin. */
  send(m) { if (this.net) this.net.broadcast(m); this.deliver(m); }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  clock() { return this.phase === 'pass' ? -COUNT : Date.now() - this.goAt; }
  /** The race as it stands, for a phone that knows nothing yet. */
  word() {
    const S = this.S, at = this.clock();
    return { t: 'snap', game: this.constructor.kind, race: S, heat: this.heat, turn: S.heats ? S.heats[this.heat] : null, wait: this.phase === 'pass', clock: at, s: this.goAt, cars: this.cars.map((k) => (k.out ? null : this.parcel(k.c, at, 0))), done: this.cars.map((k) => k.done), left: this.closeAt ? Math.max(0, this.closeAt - Date.now()) : null };
  }
  catchUp(link) { link.send(this.word()); if (this.phase === 'over') link.send(this.verdict()); }

  hear(id, m, link) {
    const S = this.S; if (!S || this.phase === 'over' || m.n !== S.id) return;
    if (m.t === 'ready' && this.phase === 'pass') { this.phase = 'grid'; this.goAt = Date.now() + 3600; this.tellTime(); return; }
    if (m.t === 'here') { if (this.busy.delete(id) && this.phase === 'grid' && this.clock() > -HOLD) { this.goAt = Date.now() + HOLD; this.held = this.held && this.busy.size > 0; this.tellTime(); } return; } // while this phone draws a landscape for the first time it cannot move the start along: do that now, or the countdown is over before anyone saw it
    const i = S.players.findIndex((p) => p.id === id), k = this.cars[i]; if (!k || k.tape || k.out) return;
    if (m.t === 'pos' && this.phase === 'grid') return; // somebody left while we stood still. They are on their way back
    if (m.t === 'pos' && sane(m.c)) {
      // The computer may have driven on for them. Then the phone has to come to us, not the other way round.
      if (k.here && m.c[7] < k.c.dist - 8) { if (Date.now() - k.put > 1500) { k.put = Date.now(); const w = this.word(); if (link) link.send(w); else this.deliver(w); } return; }
      k.here = false; k.heard = Date.now(); k.news = m.c; unpack(k.c, m.c, getTrack(S.track));
    } else if (m.t === 'fin' && this.phase === 'race' && (!k.done || k.here)) {
      const now = this.clock(), time = typeof m.time === 'number' && m.time > now - 20000 && m.time < now + 2000 && m.time > 5000 ? m.time : now;
      this.home(i, time, typeof m.best === 'number' && m.best > 5000 && m.best <= time ? m.best : null);
    }
  }
  /** Car i has finished. */
  home(i, time, best) {
    const S = this.S, k = this.cars[i], first = !this.cars.some((q, j) => q.done && !S.players[j].bot);
    k.done = { time: Math.round(time), best: best && Math.round(best) };
    this.send({ t: 'home', n: S.id, i, ...k.done });
    if (first && !S.players[i].bot && !S.heats && this.racing().length) { const left = this.constructor.last; this.closeAt = Date.now() + left; this.send({ t: 'last', n: S.id, left }); }
    this.save();
  }
  /** People still on their way, or elves if there is nobody else. */
  racing() { const all = this.S.players.every((p) => p.bot); return this.cars.map((_, i) => i).filter((i) => (all || !this.S.players[i].bot) && !this.cars[i].done && !this.cars[i].out); }

  tick() {
    if (this.phase === 'grid') {
      // Nobody is left behind at the start because their phone needs longer.
      const now = Date.now(), was = this.held, gap = now - this.ticked; this.ticked = now; if (gap > 1200) this.lined += gap; // this device stood still itself, building the landscape: that is not waiting for the others, and what they said meanwhile is still to come
      for (const id of this.busy) if (now - this.lined > this.patience(id) || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || this.clock() > -HOLD); if (this.held) this.goAt = now + HOLD;
      // Until the start, keep telling everyone how long it is. A phone that was slow to get ready can then set its clock right.
      if (this.held !== was || (this.clock() < -300 && now - (this.told || 0) > 450)) this.tellTime();
    }
    if (this.phase === 'grid' && this.clock() >= 0) { this.phase = 'race'; for (const k of this.cars) k.heard = Math.max(k.heard, Date.now()); }
    if (this.phase !== 'race') return;
    const now = Date.now(), at = this.clock(), target = Math.floor(at / TICK), S = this.S;
    this.cars.forEach((k, i) => { if (!S.players[i].bot && !k.tape && !k.here && !k.done && now - k.heard > SILENT) k.here = true; });
    // A device that was asleep makes up for lost time, up to a point.
    if (target - this.ran > 60 * 60) this.ran = target - 60 * 60;
    while (this.ran < target) this.step(++this.ran * TICK);
    const l = this.cars.map((k, i) => (k.out ? null : k.tape ? play(k.tape, at) : k.here || !k.news ? this.parcel(k.c, this.ran * TICK, bitsOf(k.c, k.done)) : k.news)).map((p, i) => p && [i, ...p]).filter(Boolean);
    const m = { t: 'cars', n: S.id, at: Math.round(at), l }; this.cast(m); this.deliver(m);
    if (S.heats) for (const q of l) if (!this.cars[q[0]].tape) this.film(q[0], q.slice(1));
    if (now - (this.kept || 0) > 2000) { this.kept = now; this.save(); }
    if (!this.endAt) { if (!this.racing().length) this.endAt = now + 3000; else if (this.closeAt && now > this.closeAt + 700) this.endAt = now; }
    if (this.endAt && now >= this.endAt) this.finish();
  }
  /** How long the start waits for somebody's phone, in ms. */
  patience() { return PATIENCE; }
  tellTime() { this.told = Date.now(); this.send({ t: 'go', n: this.S.id, clock: this.clock(), s: this.goAt, w: this.held ? this.S.players.map((p, i) => (this.busy.has(p.id) ? i : -1)).filter((i) => i >= 0) : null }); }
  film(i, p) { const id = this.S.players[i].id; (this.rec[id] = this.rec[id] || []).push(p); }
  /** One tick for every car that is driven here. */
  step(at) {
    const S = this.S, t = getTrack(S.track), lead = Math.max(...this.cars.map((k) => (k.out ? -1e9 : k.c.dist))), men = this.cars.filter((k, i) => !S.players[i].bot && !k.out && !k.done);
    const ref = men.length ? Math.max(...men.map((k) => k.c.dist)) : lead;
    this.cars.forEach((k, i) => {
      if (!k.here || k.tape || k.out) return;
      const p = S.players[i], sk = skill(p.bot || 'normal'), was = k.c.dist, inp = this.wheel(k, i, t, sk, at);
      // Elves ease off a little when far ahead of everyone, and hurry when left behind.
      const pace = p.bot ? sk.top * (1 + Math.max(-0.08, Math.min(0.06, (ref - was) / 700))) : 0.97 * mercy(lead - was);
      this.happen(i, this.move(k.c, inp, t, { top: k.done ? 0.6 : pace * this.pace(k.c) * faster(p.boost) * slipstream(k.c, this.cars.filter((q) => q !== k && !q.out).map((q) => q.c)), at }), at);
      this.laps(i, was, at, t);
    });
  }
  wheel(k, i, t, sk, at) { return autopilot(k.c, t, sk, k.own, at / 1000); }
  /** For other kinds of races: how a car moves, and what the others need to know about it. */
  move(c, inp, t, o) { return stepCar(c, inp, t, o); }
  parcel(c, at, bits) { return pack(c, at, bits); }
  /** For other kinds of races: extra speed, and whatever else happens to a car that is driven here. */
  pace() { return 1; }
  happen() {}
  /** Counts laps for the cars driven here. */
  laps(i, was, at, t) {
    const k = this.cars[i], d = k.c.dist, n = Math.floor(d / t.len); if (k.done || d < 0 || n <= Math.floor(was / t.len) || n <= k.lap) return;
    const time = at - ((d - n * t.len) / Math.max(1, d - was)) * TICK; if (n > 0) { const lap = time - (k.lapAt || 0); k.best = k.best ? Math.min(k.best, lap) : lap; } k.lap = n; k.lapAt = time;
    if (n >= this.S.laps) this.home(i, time, k.best);
  }

  // ---------- the result ----------
  finish() {
    const S = this.S;
    // Elves still on the road drive on out of sight, so that they have a time too.
    for (let k = 0; k < 60 * 90 && this.cars.some((q, i) => S.players[i].bot && !q.done && !q.tape); k++) { this.step(++this.ran * TICK); if (S.heats && k % 3 === 0) this.cars.forEach((q, i) => { if (S.players[i].bot && !q.tape) this.film(i, pack(q.c, this.ran * TICK, bitsOf(q.c, q.done))); }); }
    if (S.heats) {
      Object.assign(this.tapes, this.rec); const next = this.heat + 1;
      if (next < S.heats.length) { this.heat = next; return this.line(); }
    }
    this.decide();
  }
  /** Everybody has raced: who won? */
  decide() {
    this.phase = 'over'; this.send(this.verdict()); this.save();
    this.settle({ rows: this.order().map((i) => { const p = this.S.players[i]; return { id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key: this.worth(i) }; }), star: this.star() });
  }
  /** What counts for the Family Cup: more is better. */
  worth(i) { const k = this.cars[i]; return k.done ? -k.done.time : -1e9 + k.c.dist; }
  /** Two extra points in the Family Cup for the fastest lap. */
  star() { const fast = this.cars.map((k, i) => ({ id: this.S.players[i].id, best: k.done && k.done.best, bot: this.S.players[i].bot })).filter((q) => q.best && !q.bot).sort((a, b) => a.best - b.best)[0]; return fast ? { id: fast.id, icon: '⏱️' } : null; }
  order() { return this.cars.map((_, i) => i).sort((a, b) => { const p = this.cars[a], q = this.cars[b]; return p.done && q.done ? p.done.time - q.done.time : p.done ? -1 : q.done ? 1 : q.c.dist - p.c.dist; }); }
  verdict() { const len = getTrack(this.S.track).len, end = len * this.S.laps; return { t: 'over', n: this.S.id, rows: this.order().map((i) => ({ i, time: this.cars[i].done ? this.cars[i].done.time : null, best: this.cars[i].done ? this.cars[i].done.best : null, short: this.cars[i].done ? 0 : Math.max(1, Math.round(end - this.cars[i].c.dist)) })) }; }

  // ---------- surviving a reload ----------
  keeps() { return this.S && { snap: { S: this.S, phase: this.phase, heat: this.heat, tapes: this.S.heats ? thin(this.tapes) : {}, goAt: this.goAt, ran: this.ran, closeAt: this.closeAt, cars: this.cars.map(({ c, own, done, lap, lapAt, best, here, out }) => ({ c, own, done, lap, lapAt, best, here, out })) } }; }
  restore({ snap }) {
    Object.assign(this, { S: snap.S, phase: snap.phase, heat: snap.heat, tapes: snap.tapes, goAt: snap.goAt, ran: snap.ran, closeAt: snap.closeAt, rec: {}, busy: new Set(), held: false });
    // The driver on this device has been away. The others have driven on, and will tell us where they are.
    this.cars = snap.cars.map((k, i) => ({ ...k, heard: this.roster.some((r) => r.id === this.S.players[i].id && r.local) ? 0 : Date.now() + 6000, put: 0, tape: this.tapes[this.S.players[i].id] || null }));
    if (this.S.heats && this.phase !== 'over') this.grid(); // on a shared phone, whoever was driving starts again
    else if (this.closeAt) this.closeAt = Math.max(this.closeAt, Date.now() + 15000);
  }
}
/** A recording at a moment of the race. */
function play(tape, at) { let a = 0, b = tape.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (tape[m][0] <= at) a = m; else b = m - 1; } return tape[a]; }
const thin = (tapes) => Object.fromEntries(Object.entries(tapes).map(([id, l]) => [id, l.filter((_, k) => k % 4 === 0)]));
