// The referee of Sleigh Rally: the race, plus snowballs, what lies on the road, and who
// wrecked whom. Everybody's own phone decides what happens to their sleigh and says so;
// for the elves, and for whoever dropped out, that is done here.
import { Race } from '../race/host.js';
import { getTrack } from '../race/track.js';
import { BITS, ahead } from '../race/car.js';
import { BACK, MORE, fit, step, chase, think, ram, toss, hits, splat, spent, treatAt, enjoy, kindOf, parcel, tough, OUT, AIMS } from './sim.js';

const START = 3500; // ms after "Go!" before the elves dare to throw

export class Rally extends Race {
  static kind = 'rally'; static defaults = { track: 'random', laps: 3 };

  pick() { return 'yard'; }
  setUp() { super.setUp(); this.K = null; }
  grid() {
    super.grid(); const n = this.S.players.length, none = () => Array(n).fill(0); this.cars.forEach((k) => fit(k.c)); this.far = false; this.seen = null;
    this.K = { boxes: getTrack(this.S.track).gifts.map(() => -1e9), balls: [], hits: none(), wrecks: none(), lost: none(), last: 0 };
  }
  word() { const { boxes, balls } = this.K; return { ...super.word(), rally: { boxes, balls: balls.map(bare) } }; }
  parcel(c, at, bits) { return parcel(c, at, bits); }

  hear(id, m, link) {
    super.hear(id, m, link); const S = this.S; if (!S || m.n !== S.id) return; const i = S.players.findIndex((p) => p.id === id), k = this.cars[i]; if (!k) return;
    if (m.t === 'pos') { if (k.news === m.c && typeof m.c[9] === 'number') { k.c.hp = m.c[9]; k.c.out = m.c[8] & MORE.out ? OUT : 0; k.c.safe = 0; } return; }
    if (this.phase !== 'race' || k.done) return;
    if (m.t === 'toss') { const e = m.e; if (e && ['x', 'z', 'h', 'far', 't0', 'id'].every((q) => Number.isFinite(e[q])) && e.far < 60) this.fly({ id: e.id, by: i, t0: e.t0, x: e.x, z: e.z, h: e.h, far: e.far }); }
    else if (m.t === 'hit') this.got(i, m.e); else if (m.t === 'wreck') this.wreck(i, m.by | 0); else if (m.t === 'box') this.open(i, m.k | 0);
  }
  fly(e) { this.K.balls.push(e); this.send({ t: 'toss', n: this.S.id, e: bare(e) }); }
  /** Snowball id got sleigh i, says whoever drives it. */
  got(i, id) { const e = this.K.balls.find((q) => q.id === id); if (!e || e.by === i) return; this.K.balls = this.K.balls.filter((q) => q !== e); this.K.hits[e.by]++; this.send({ t: 'hit', n: this.S.id, i, e: id, by: e.by }); }
  wreck(i, by) { const K = this.K, on = by !== i && !!this.cars[by]; K.lost[i]++; if (on) K.wrecks[by]++; this.send({ t: 'wreck', n: this.S.id, i, by: on ? by : -1 }); }
  open(i, b) { const K = this.K, at = this.clock(); if (!(b in K.boxes) || K.boxes[b] > at) return; K.boxes[b] = Math.round(at + BACK); this.send({ t: 'got', n: this.S.id, i, k: b, back: K.boxes[b] }); }

  // ---------- the sleighs that are driven here ----------
  /** Everybody as they are at this moment. */
  field(at) {
    if (this.seen === at) return this.all; this.seen = at;
    return (this.all = this.cars.map((k, i) => { const near = k.here || !k.news, q = near ? k.c : ahead(k.news, at); return { i, x: q.x, z: q.z, vx: q.vx, vz: q.vz, dist: q.dist, s: k.c.s, d: k.c.d, out: k.out || !!k.done || k.c.out > 0 || k.c.safe > 0 || (!near && !!(k.news[8] & (BITS.done | MORE.out | MORE.safe))) }; }));
  }
  wheel(k, i, t, sk, at) { const p = this.S.players[i], w = think(k.c, i, t, sk, p.bot || 'normal', k.own, at, this.field(at), this.K.boxes, this.far || k.done); if (at < START) w.fire = false; k.w = w; return w; }
  move(c, inp, t, o) { return step(c, inp, t, { ...o, top: (o.top || 1) * chase(this.far ? 0 : Math.max(...this.cars.map((k) => k.c.dist)) - c.dist) }); }
  happen(i, ev, at) {
    const k = this.cars[i], c = k.c; if (k.done || this.far) return; const S = this.S, K = this.K, t = getTrack(S.track), hard = tough(S.players[i].boost); let gone = ev.includes('wreck');
    this.field(at).forEach((o) => { if (o.i === i || o.out || gone || Math.abs(o.x - c.x) > 3 || Math.abs(o.z - c.z) > 3) return; const r = ram(c, o, o.i, hard); if (r && r.wreck) gone = true; });
    for (const e of K.balls) if (!gone && hits(e, i, c, at)) { gone = splat(c, e.by, hard); this.got(i, e.id); break; }
    if (gone) return this.wreck(i, c.by);
    const b = treatAt(c, t, K.boxes, at); if (b >= 0) { enjoy(c, kindOf(b)); this.open(i, b); }
    if (k.w && k.w.fire) { const e = toss(c, i, -++K.last, at, t, Math.random() < (AIMS[S.players[i].bot] ?? 0.4) ? this.field(at).filter((o) => o.i !== i && !o.out) : []); if (e) this.fly(e); }
  }
  tick() { super.tick(); if (this.phase === 'race' && this.K) { const at = this.clock(); this.K.balls = this.K.balls.filter((e) => !spent(e, at)); } }

  /** Nobody fights any more while the last elves drive home out of sight. */
  finish() { this.far = true; super.finish(); }
  star() { const l = this.K.wrecks.map((n, i) => (this.S.players[i].bot ? 0 : n)), best = Math.max(...l); return best ? { id: this.S.players[l.indexOf(best)].id, icon: '💥' } : super.star(); }
  verdict() { const { hits, wrecks, lost } = this.K; return { ...super.verdict(), hits, wrecks, lost }; }
  keeps() { const k = super.keeps(); if (k) k.snap.rally = { ...this.K, balls: [] }; return k; }
  restore(saved) { this.K = saved.snap.rally; super.restore(saved); }
}
/** A snowball without what only concerns this device. */
const bare = ({ id, by, t0, x, z, h, far }) => ({ id, by, t0, x, z, h, far });
