// The referee of the gift tower. One tower for everybody, in turns. A phone only has to say at which tick it let go: every device works out the
// same fall, so the referee knows at once whether the tower will stand, and nothing is lost when a phone drops out while its present is in the air.
import { Room, steady } from '../room.js';
import { play, keep, topOf, FULL, READY, TPS } from './sim.js';
import { newMatch, join, serve, settleDrop, result, INTRO, AFTER } from './score.js';
import { think } from './bot.js';

const AWAY = 6000; // after this an elf lets go for a phone that dropped out
const MIND = 7; // ms of thinking per tick, for all elves together
const GRACE = 45; // ticks that a drop just before the bell may still be on its way
const BLOW = 42; // ticks between "here comes the wind" and the wind

export class StackHost extends Room {
  static kind = 'stack';
  static least = 1;
  static beat = 50;
  static defaults = { canes: 0, secs: 10, sway: 'normal', puffs: true };

  setUp() { this.M = null; this.mind = null; this.t0 = 0; this.breath = new Map(); }
  restore({ snap, clock }) { this.M = snap; this.phase = snap.phase; this.t0 = Date.now() - (clock * 1000) / TPS; }
  keeps() { return this.M && this.phase !== 'lobby' ? { snap: this.M, clock: this.clock() } : null; }
  /** Ticks since the match began. */
  clock() { return Math.floor(((Date.now() - this.t0) * TPS) / 1000); }
  state(t) { return { t, game: 'stack', M: this.M, tick: this.clock() }; }
  catchUp(link) { link.send(this.state('snap')); }
  late(r) { if (this.phase === 'play') { join(this.M, r); this.send(this.state('turn')); } }

  hear(id, m, link) {
    const M = this.M; if (this.phase !== 'play' || !M) return;
    if (m.t === 'wind') { const p = M.players.find((q) => q.id === id); if (p && m.n === M.n) this.blow(p, m.dir); return; }
    if (m.t !== 'drop') return;
    const t = this.clock(), q = M.q, p = M.players[M.turn];
    if (m.n === M.n && M.drop && p.id === id && M.drop.tick === m.tick) return; // sent twice
    const ok = m.n === M.n && !M.drop && p.id === id && Number.isInteger(m.tick) && m.tick >= q.from + READY && m.tick <= t + 30 && Number.isInteger(m.w) && m.w >= 0 && m.w <= M.winds.length;
    if (ok) this.strike(m.tick, m.w); else if (link) this.catchUp(link); // out of step: show them how things really are
  }

  // ---------- match flow ----------
  start() {
    if (this.roster.length < 1) return;
    this.openCup(); this.breath.clear(); this.mind = null; this.ticked = Date.now(); this.t0 = Date.now();
    this.M = { id: Math.floor(Math.random() * 2 ** 31), ...newMatch(this.roster, { ...this.set, secs: this.net ? this.set.secs : 0 }, Math.floor(Math.random() * 2 ** 30)) }; this.phase = 'play';
    serve(this.M, INTRO);
    this.lobby(); // first, so everyone knows who wears the crown
    this.send(this.state('start')); this.save();
  }
  /** Somebody lets go. Works out how it ends and tells everyone. */
  strike(tick, w) {
    const M = this.M, q = M.q, at = q.until ? Math.min(tick, q.until) : tick;
    for (const g of M.winds.splice(w)) { const p = M.players.find((r) => r.id === g.id); if (p) { p.puffed = -1; p.puffs--; } } // a puff that the dropper never saw did not happen
    const L = play(M.T, q, M.winds, at), fell = !!L.fell, T = fell ? null : keep(L), full = !fell && T.b.length >= FULL;
    M.drop = { tick: at, rest: L.tick, next: L.tick + (fell ? AFTER.fell : full ? AFTER.full : L.perfect ? AFTER.perfect : AFTER.still), to: { fell, perfect: !fell && L.perfect, full, T, high: fell ? 0 : Math.round(topOf(L) * 100) / 100 } };
    this.mind = null; this.send({ t: 'drop', n: M.n, w, drop: M.drop }); this.save();
  }
  /** Whoever is out may blow at the tower once, for as long as it stands. If it falls that very turn, they are back in. */
  blow(p, dir) {
    const M = this.M, t = this.clock(); if (!M.puffs || !p.out || p.puffed === M.tower || M.drop || M.winds.length > 1 || M.T.b.length < 2 || t < M.q.from || (M.q.until && t > M.q.until - BLOW)) return;
    p.puffed = M.tower; p.puffs++; const wind = { tick: t + BLOW, dir: dir < 0 ? -1 : 1, id: p.id }; M.winds.push(wind); this.mind = null; // an elf has to think again
    this.send({ t: 'wind', n: M.n, wind, i: M.winds.length - 1 });
  }
  /** Does an elf let go for this one? */
  elf(p) { const r = this.roster.find((q) => q.id === p.id); return !r ? 'normal' : r.bot || (!r.on && Date.now() - r.left > AWAY ? 'normal' : null); }

  tick() {
    const now = Date.now(), gap = now - (this.ticked || now); this.ticked = now; const M = this.M;
    if (!M || this.phase !== 'play') return;
    const people = this.roster.filter((r) => !r.bot), here = people.some((r) => r.on), waits = people.length && !here;
    // The device slept, or nobody is connected: the clock waits. Whoever is there hears what time it is.
    if (gap > 3000 || waits) { this.t0 += gap; this.stood = true; if (waits) return; }
    if (this.stood) { this.stood = false; this.send(this.state('turn')); }
    const t = this.clock(), q = M.q;
    if (M.drop) { if (t >= M.drop.next) this.next(); return; }
    this.puffs(t); if (M.drop) return;
    const p = M.players[M.turn], level = this.elf(p);
    if (level) this.ponder(p, level, t); else this.mind = null;
    if (!M.drop && q.until && t > q.until + GRACE) this.strike(q.until, M.winds.length); // time is up; every phone has already let go by itself
  }
  /** An elf thinks a little, and lets go when the moment has come. */
  ponder(p, level, t) {
    const M = this.M, q = M.q, from = performance.now(); let m = this.mind;
    if (!m || m.n !== M.n || m.winds !== M.winds.length) { const soon = Math.max(t + 12, q.from + 35 + Math.floor(Math.random() * (M.secs ? 60 : 90))); this.mind = m = { n: M.n, winds: M.winds.length, at: 0, plan: think(M.T, q, M.winds.slice(), level, soon) }; }
    while (!m.at && performance.now() - from < MIND) { const r = steady(() => m.plan.next(), () => ({ done: true, value: t + 30 })); if (r.done) { m.at = r.value; while (m.at < t - 12 && !(q.until && m.at + q.period > q.until)) m.at += q.period; } } // a slow phone thinks longer than it takes the balloon to come by: then the next time round
    if (m.at && t >= m.at) this.strike(Math.max(q.from + READY, m.at, t - 40), M.winds.length);
  }
  /** Elves that are out like to blow, too. */
  puffs(t) {
    const M = this.M; if (!M.puffs || M.T.b.length < 3) return;
    for (const p of M.players) { if (!p.out || p.puffed === M.tower || !this.elf(p)) continue; let b = this.breath.get(p.id); if (!b || b.tower !== M.tower) this.breath.set(p.id, (b = { tower: M.tower, at: 3 + Math.floor(Math.random() * 7) })); if (M.T.b.length >= b.at && t > M.q.from + 10) { b.at++; this.blow(p, Math.random() < 0.5 ? -1 : 1); } }
  }
  next() {
    const M = this.M, at = M.drop.next; this.mind = null;
    if (settleDrop(M)) { M.phase = this.phase = 'over'; const r = result(M); this.send(this.state('end')); this.settle(r); return; } // settle also saves: a reload must not cost anyone the result
    serve(M, Math.max(at, this.clock()) + 34); this.send(this.state('turn')); this.save();
  }
}
