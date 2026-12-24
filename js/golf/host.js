// The mini golf referee. Everyone plays the same hole at the same time. A phone
// only has to say how it hit the ball: because every device works out the same
// roll, the referee knows at once where that ball will end up, and nothing is
// lost when a phone drops out while its ball is still rolling.
import { Room, steady } from '../room.js';
import { hole, draw } from './courses.js';
import { newBall, putt, run, cupOf, speedOf, TPS, MISSED } from './sim.js';
import { newMatch, join, result, star } from './score.js';
import { think } from './bot.js';

const AWAY = 12000; // after this an elf putts for a phone that dropped out
const CARD = 14000; // how long the scorecard stays up if not everyone taps
/** The holes played with this device as the referee, the latest at the end: so that every match brings new ones, also tomorrow. */
let past = null;
const played = () => { if (!past) { try { past = JSON.parse(localStorage.getItem('mat-holes')); } catch { /* private mode: then only until the page closes */ } if (!Array.isArray(past)) past = []; } return past; };
const remember = (holes) => { past = played().filter((id) => !holes.includes(id)).concat(holes); try { localStorage.setItem('mat-holes', JSON.stringify(past)); } catch { /* only a convenience */ } };
const MIND = 12; // ms of thinking per tick, for all elves together

export class GolfHost extends Room {
  static kind = 'golf';
  static least = 1;
  static beat = 100;
  static defaults = { holes: 6, puttSecs: 90 };

  setUp() { this.M = null; this.minds = new Map(); this.ready = new Set(); this.t0 = 0; this.until = 0; this.deadline = 0; }
  restore({ snap, clock, left }) {
    this.M = snap; this.phase = snap.phase; this.t0 = Date.now() - (clock * 1000) / TPS;
    this.until = Date.now() + CARD; this.deadline = left ? Date.now() + left + 4000 : 0;
  }
  keeps() { return this.M && this.phase !== 'lobby' ? { snap: this.M, clock: this.clock(), left: this.deadline ? Math.max(1, this.deadline - Date.now()) : 0 } : null; }
  /** Ticks since the first putt on this hole was possible. */
  clock() { return Math.floor(((Date.now() - this.t0) * TPS) / 1000); }
  state(t) { return { t, game: 'golf', M: this.M, tick: this.clock(), left: this.deadline ? Math.max(0.1, this.deadline - Date.now()) / 1000 : 0, ready: [...this.ready] }; }
  catchUp(link) { link.send(this.state('snap')); }

  hear(id, m, link) {
    if (m.t === 'next' && this.phase === 'card') { this.ready.add(id); this.send({ t: 'ready', ids: [...this.ready] }); return; }
    if (m.t !== 'putt' || this.phase !== 'play' || m.h !== this.M.h || this.shut()) return;
    const b = this.M.balls[id]; if (!b) return;
    const v = Math.sqrt(m.vx * m.vx + m.vz * m.vz), ok = !b.done && m.n === b.n && Math.abs(m.x - b.x) + Math.abs(m.z - b.z) < 0.01 && v <= speedOf(1) + 0.01 && v > 0.1 && Number.isInteger(m.tick) && m.tick >= 0 && m.tick < 1e8;
    if (ok) this.strike(id, m.vx, m.vz, m.tick);
    else if (link) this.catchUp(link); // out of step: show them how things really are
  }
  shut() { return this.deadline && Date.now() > this.deadline + 700; } // a putt just before the bell may still be on its way

  // ---------- match flow ----------
  start() {
    if (this.roster.length < 1) return;
    this.openCup();
    this.M = { id: Math.floor(Math.random() * 2 ** 31), ...newMatch(draw(this.set.holes, played()), this.roster) }; remember(this.M.holes);
    this.tee();
    this.lobby(); // first, so everyone knows who wears the crown
    this.send(this.state('start'));
  }
  /** Puts everyone on the tee, latecomers too. */
  tee() {
    const M = this.M, C = hole(M.holes[M.h]);
    for (const r of this.roster) join(M, r); // whoever is already in stays as they are
    this.minds.clear(); this.ready.clear();
    M.phase = this.phase = 'play'; M.balls = Object.fromEntries(M.players.map((p) => [p.id, { ...newBall(C), rest: 0 }]));
    this.t0 = Date.now(); this.deadline = this.net && this.set.puttSecs ? this.t0 + (this.set.puttSecs + 3) * 1000 : 0; // the tour of the hole is free
  }
  /** One putt: works out where it goes and tells everyone. */
  strike(id, vx, vz, tick) {
    const M = this.M, C = hole(M.holes[M.h]), p = M.players.find((q) => q.id === id), b = M.balls[id], ev = [], was = [b.x, b.z, vx, vz, tick, b.n, b.putts];
    putt(b, vx, vz, tick);
    const ticks = run(C, b, cupOf(p.boost), ev), s = M.stats[id];
    b.was = was; b.rest = Math.max(tick, this.clock()) + ticks;
    for (const e of ev) { if (e.e === 'splash') s.wet++; else if (e.e === 'fall') s.falls++; else if (e.e === 'wall') s.walls++; else if (e.e === 'bump') s.bumps++; }
    this.minds.delete(id);
    this.send({ t: 'putt', h: M.h, id, was, to: [b.x, b.z, b.n, b.in, b.done] });
    this.save();
  }
  /** Does an elf play this ball now? */
  elf(p) { const r = this.roster.find((q) => q.id === p.id); return !r ? 'normal' : r.bot || (!r.on && Date.now() - r.left > AWAY ? 'normal' : null); }

  tick() {
    const now = Date.now(), gap = now - (this.ticked || now); this.ticked = now;
    if (!this.M || (this.phase !== 'play' && this.phase !== 'card')) return;
    const people = this.roster.filter((r) => !r.bot), here = people.filter((r) => r.on);
    // The device slept, or nobody is connected: the clocks wait.
    if (gap > 3000 || (people.length && !here.length)) { this.until += gap; if (this.deadline) this.deadline += gap; if (gap <= 3000) return; }
    if (this.phase === 'card') { if (now >= this.until || (here.length && here.every((r) => this.ready.has(r.id)))) this.next(); return; }
    const M = this.M, t = this.clock(), out = this.deadline && now > this.deadline + 700, busy = M.players.filter((p) => !M.balls[p.id].done || t < M.balls[p.id].rest + 45);
    if (!busy.length || (out && !M.players.some((p) => t < M.balls[p.id].rest + 45))) return this.finish();
    if (!out) this.putts(t, busy.filter((p) => !M.balls[p.id].done && t > M.balls[p.id].rest + 15));
  }
  /** Lets the elves think a little, and putt when they are ready. */
  putts(t, waiting) {
    const M = this.M, C = hole(M.holes[M.h]), from = performance.now(), rush = !waiting.some((p) => !this.elf(p));
    for (const p of waiting) {
      const level = this.elf(p); if (!level) { this.minds.delete(p.id); continue; }
      let m = this.minds.get(p.id);
      if (!m) { const at = Math.max(t, M.balls[p.id].n ? 0 : 190) + Math.floor(rush ? 20 + Math.random() * 50 : 60 + Math.random() * 150); this.minds.set(p.id, (m = { at, plan: think(C, M.balls[p.id], level, cupOf(p.boost), at), hit: null })); }
      while (!m.hit && performance.now() - from < MIND) {
        const r = steady(() => m.plan.next(), () => ({ done: true, value: { vx: 0.01, vz: 8 } }));
        if (r.done) m.hit = r.value;
      }
      if (m.hit && t >= m.at - 8) this.strike(p.id, m.hit.vx, m.hit.vz, Math.max(m.at, t));
    }
  }
  /** Everyone is in, or out of strokes or time. */
  finish() {
    const M = this.M, C = hole(M.holes[M.h]);
    for (const p of M.players) { const b = M.balls[p.id]; M.scores[p.id].push(b.in ? Math.min(b.n, C.limit) : b.done ? C.limit : Math.min(C.limit, Math.max(b.n + 1, C.par + MISSED))); b.done = true; }
    this.deadline = 0; this.ready.clear();
    if (M.h < M.holes.length - 1) { M.phase = this.phase = 'card'; this.until = Date.now() + CARD; this.send(this.state('card')); return this.save(); }
    M.phase = this.phase = 'over'; M.star = star(M);
    this.send(this.state('end'));
    this.settle(result(M)); // also saves: a reload must not cost anyone the result
  }
  next() { this.M.h++; this.tee(); this.send(this.state('hole')); this.save(); }
}
