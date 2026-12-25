// The curling referee. One stone at a time: a phone says how it let go of its stone, and whoever may
// sweep says how hard they are at it. Every device works out the same slide from that. When all lies
// still, the referee says where, and whose turn it is.
import { Room, steady } from '../room.js';
import { launch, step, levelAt, resting, distance, helped, SLOW, FAST, TPS, GLIDE } from './sim.js';
import { newMatch, join, split, line, lying, total, result, ringOf, onButton } from './score.js';
import { think, brush, SKILL } from './bot.js';

const AWAY = 12000; // after this an elf throws for a phone that dropped out
const CARD = 14000; // how long the score stays up if not everyone taps
const MIND = 10; // ms of thinking per tick
const AHEAD = 9; // ticks: sweeping starts a moment later for everybody, so that it starts at the same moment for everybody
const TIRED = 1300; // ms: a broom nobody hears from has stopped
const LOOK = 40; // ticks to look at how the stones lie, before the next one may go

export class CurlHost extends Room {
  static kind = 'curl';
  static least = 2;
  static beat = 50;
  static defaults = { sides: true, ends: 3, curlSecs: 40 };

  setUp() { this.M = null; this.L = null; this.mind = null; this.ready = new Set(); this.brooms = new Map(); this.t0 = 0; this.until = 0; this.deadline = 0; }
  restore({ snap, clock, left }) {
    this.M = snap; this.phase = snap.phase; this.t0 = Date.now() - (clock * 1000) / TPS; this.until = Date.now() + CARD; this.deadline = left ? Date.now() + left + 4000 : 0;
    if (snap.run) { this.L = launch(snap.stones, snap.run); }
  }
  keeps() { return this.M && this.phase !== 'lobby' ? { snap: this.M, clock: this.clock(), left: this.deadline ? Math.max(1, this.deadline - Date.now()) : 0 } : null; }
  /** Ticks since this end began. */
  clock() { return Math.floor(((Date.now() - this.t0) * TPS) / 1000); }
  state(t) { return { t, game: 'curl', M: this.M, tick: this.clock(), left: this.deadline ? Math.max(0.1, this.deadline - Date.now()) / 1000 : 0, ready: [...this.ready] }; }
  catchUp(link) { link.send(this.state('snap')); }
  get turn() { const M = this.M; return M && this.phase === 'play' && !M.run && M.k < M.order.length ? M.order[M.k] : null; }

  hear(id, m, link) {
    const M = this.M; if (!M) return;
    if (m.t === 'next' && this.phase === 'card') { this.ready.add(id); this.send({ t: 'ready', ids: [...this.ready] }); return; }
    if (this.phase !== 'play') return;
    if (m.t === 'aim') { if (this.turn === id && Number.isFinite(m.yaw) && Number.isFinite(m.pull)) { const a = { t: 'aim', id, k: M.k, yaw: m.yaw, pull: m.pull, w: Math.sign(m.w) || 0 }; this.deliver(a); this.cast(a); } return; } // everybody sees where it is going to go; nice, but nothing depends on it
    if (m.t === 'sweep') { if (M.run && m.k === M.k && m.e === M.e && this.may(id)) this.brooms.set(id, { lv: Math.max(0, Math.min(3, Math.floor(m.lv) || 0)), at: Date.now() }); return; }
    if (m.t !== 'throw' || m.e !== M.e || m.k !== M.k) return;
    const v = Math.sqrt(m.vx * m.vx + m.vz * m.vz), ok = this.turn === id && v >= SLOW - 0.01 && v <= FAST + 0.01 && m.vz > Math.abs(m.vx) && (m.w === 1 || m.w === -1 || m.w === 0) && Number.isInteger(m.tick) && m.tick >= 0 && m.tick < 1e8;
    if (ok) this.release(id, m.vx, m.vz, m.w, m.tick); else if (link && !(M.run && M.run.id === id)) this.catchUp(link); // out of step: show them how things really are
  }
  /** Who may sweep this stone: everyone in the team, or only whoever threw it. */
  may(id) { const M = this.M, r = M.run, p = M.players.find((q) => q.id === id); return !!(r && p && (M.sides ? p.t === r.t : id === r.id)); }

  // ---------- match flow ----------
  start() {
    if (this.roster.length < 2) return;
    this.openCup(); const { sides, ends } = this.set; this.M = { id: Math.floor(Math.random() * 2 ** 31), ...newMatch(this.roster, { sides: !!sides, ends }), first: Math.floor(Math.random() * 2) };
    split(this.M); this.end(); this.lobby(); // first, so everyone knows who wears the crown
    this.send(this.state('start'));
  }
  /** Clean ice, and a list of who throws when. Latecomers are in from here on. */
  end() {
    const M = this.M; for (const r of this.roster) join(M, r); this.ready.clear(); this.L = null; M.phase = this.phase = 'play'; M.k = 0; M.run = null; M.stones = []; M.order = line(M); M.open = 150; this.t0 = Date.now(); this.wait(M.open); // the walk to the ice is free
  }
  /** The next one may throw in so many ticks. */
  wait(ticks) { this.mind = null; this.brooms.clear(); this.deadline = this.net && this.set.curlSecs ? Date.now() + (ticks * 1000) / TPS + this.set.curlSecs * 1000 : 0; }
  release(id, vx, vz, w, tick) {
    const M = this.M, p = M.players.find((q) => q.id === id), now = this.clock(); [vx, vz] = helped(vx, vz, w, p.boost);
    M.run = { n: M.k, id, t: p.t, vx, vz, w, tick: Math.max(M.open - LOOK, Math.min(tick, now + 30), now - 90), sweeps: [] }; this.L = launch(M.stones, M.run); this.mind = null; this.brooms.clear(); this.swept = ''; this.brushed = 0; this.deadline = 0;
    this.send({ t: 'throw', e: M.e, k: M.k, run: M.run }); this.save();
  }
  /** Does an elf play for them now? */
  elf(p) { const r = this.roster.find((q) => q.id === p.id); return !r ? 'normal' : r.bot || (!r.on && Date.now() - r.left > AWAY ? 'normal' : null); }

  tick() {
    const now = Date.now(), gap = now - (this.ticked || now); this.ticked = now; const M = this.M; if (!M || (this.phase !== 'play' && this.phase !== 'card')) return;
    const people = this.roster.filter((r) => !r.bot), here = people.filter((r) => r.on), asleep = gap > 3000 || (people.length && !here.length);
    if (asleep && !M.run) { this.until += gap; if (this.deadline) this.deadline += gap; if (gap <= 3000) return; } // the device slept, or nobody is connected: the clocks wait
    if (this.phase === 'card') { if (now >= this.until || (here.length && here.every((r) => this.ready.has(r.id)))) this.next(); return; }
    const t = this.clock(); if (M.run) return this.slide(t);
    if (M.k >= M.order.length) return this.finish(); if (t < M.open) return;
    const id = this.turn, p = M.players.find((q) => q.id === id), late = this.deadline && now > this.deadline + 700, level = this.elf(p) || (late ? 'easy' : null); if (!level) { this.mind = null; return; }
    if (!this.mind) this.mind = { at: t + (late ? 0 : Math.floor(50 + Math.random() * 70)), plan: think(M.stones, p, M.sides, level, M.order.length - M.k - 1), hit: null };
    const m = this.mind, from = performance.now(); while (!m.hit && performance.now() - from < MIND) { const r = steady(() => m.plan.next(), () => ({ done: true, value: { vx: 0, vz: 7.4, w: 1 } })); if (r.done) m.hit = r.value; }
    if (m.hit && t >= m.at) this.release(id, m.hit.vx, m.hit.vz, m.hit.w, t);
  }
  /** A stone is on its way: listen to the brooms, and follow it. */
  slide(t) {
    const M = this.M, L = this.L, r = M.run, now = Date.now(); let k = 0;
    if (!L.over && L.k > GLIDE - AHEAD && t - L.tick < 120) this.sweeping(t, now);
    for (; !L.over && L.tick < t && k < 4000; k++) { const lv = levelAt(r.sweeps, L.tick); step(L, lv); }
    if (L.over && t >= L.tick + 6) this.rest();
  }
  sweeping(t, now) {
    const M = this.M, L = this.L, r = M.run; if (L.stones[L.cur].out) return;
    if (!(now < this.brushed)) { // the elves look up now and then
      this.brushed = now + 300; const p = M.players.find((q) => q.id === r.id), crew = M.players.filter((q) => this.may(q.id) && this.elf(q)); let lv = 0;
      for (const q of crew) lv = Math.max(lv, steady(() => brush(L, p, M.sides, this.elf(q), M.order.length - M.k - 1)) || 0); for (const q of crew) this.brooms.set(q.id, { lv: Math.min(lv, SKILL[this.elf(q)].broom), at: now });
    }
    let sum = 0; const who = []; for (const [id, b] of this.brooms) if (b.lv && now - b.at < TIRED) { sum += b.lv; who.push(id); }
    const lv = Math.min(3, sum), last = r.sweeps.length ? r.sweeps.at(-1)[1] : 0; if (lv === last && String(who) === this.swept) return; this.swept = String(who);
    if (lv !== last) r.sweeps.push([Math.max(t, L.tick) + AHEAD, lv]); if (r.sweeps.length > 400) return; // nobody rubs that nervously
    this.send({ t: 'sweep', e: M.e, k: M.k, at: lv !== last ? r.sweeps.at(-1) : null, who });
  }
  /** All lies still. */
  rest() {
    const M = this.M, L = this.L, r = M.run, s = M.stats[r.id], cur = L.stones[L.cur]; if (cur.out === 2) s.short++;
    L.stones.forEach((q, i) => { if (q.out && i !== L.cur && (M.sides ? q.t !== r.t : q.id !== r.id)) s.bumps++; }); if (!cur.out && onButton(cur)) s.bull++;
    for (let k = 0; k < r.sweeps.length; k++) s.sweep += r.sweeps[k][1] * ((k + 1 < r.sweeps.length ? r.sweeps[k + 1][0] : L.tick) - r.sweeps[k][0]) / 3 / TPS;
    M.stones = resting(L); M.run = null; this.L = null; M.k++; M.open = Math.max(this.clock(), L.tick) + LOOK; this.wait(LOOK);
    this.send({ t: 'rest', e: M.e, k: M.k, stones: M.stones, stats: M.stats, open: M.open, left: this.deadline ? (this.deadline - Date.now()) / 1000 : 0 }); this.save();
  }
  /** Every stone is thrown: count. */
  finish() {
    if (this.clock() < this.M.open + 20) return; const M = this.M, got = lying(M); for (const key of Object.keys(M.scores)) M.scores[key].push(got[key] || 0);
    for (const s of M.stones) { const d = distance(s); if (ringOf(s) < 4) M.stats[s.id].kept++; if (ringOf(s) < 4 && (!M.best || d < M.best.d)) M.best = { id: s.id, d, e: M.e }; }
    // Whoever scored goes first in the next end, which gives the others the last word. Everyone for themselves: whoever is behind has it.
    if (M.sides) { if (got.t0 || got.t1) M.first = got.t0 ? 0 : 1; M.thrown = [0, 1].map((t) => (M.thrown ? M.thrown[t] : 0) + Math.ceil(M.order.length / 2)); } else M.first = (M.first + 1) % M.players.length;
    this.deadline = 0; this.ready.clear();
    // Level after the last end? One more, but only one.
    if (M.sides && M.e === M.ends - 1 && !M.extra && total(M, 't0') === total(M, 't1')) { M.extra = true; M.ends++; }
    if (M.e < M.ends - 1) { M.phase = this.phase = 'card'; this.until = Date.now() + CARD; this.send(this.state('card')); return this.save(); }
    M.phase = this.phase = 'over'; this.send(this.state('end')); this.settle(result(M)); // also saves: a reload must not cost anyone the result
  }
  next() { this.M.e++; this.end(); this.send(this.state('clean')); this.save(); }
}
