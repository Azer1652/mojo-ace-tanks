// The referee of the kart race: the race, plus who gets what from the gift boxes
// and what is lying or rolling on the road.
import { Race } from '../race/host.js';
import { getTrack } from '../race/track.js';
import { autopilot, ahead, BITS } from '../race/car.js';
import { BACK, unwrap, boxAt, release, touches, enjoy, strike, snowIn, wearOff, pace, bump, goodMoment, where } from './items.js';

const EAGER = { easy: 0.1, normal: 0.5, hard: 1 };
const TRAPS = 14; // at most this many puddings on the road

export class Karts extends Race {
  static kind = 'kart'; static defaults = { track: 'random', laps: 3, items: 'all' };

  grid() {
    super.grid(); const S = this.S, t = getTrack(S.track), left = S.heats && this.heat ? this.K.things.filter((e) => e.kind === 'pudding') : [];
    // On a shared phone, puddings stay on the road for whoever drives next.
    this.K = { boxes: t.gifts.map(() => -1e9), things: left.map((e) => ({ ...e, t0: -1e6 })), hold: S.players.map(() => null), hits: this.K && S.heats && this.heat ? this.K.hits : S.players.map(() => 0), hurt: this.K && S.heats && this.heat ? this.K.hurt : S.players.map(() => 0), last: this.K ? this.K.last : 0 };
  }
  word() { const { boxes, things, hold } = this.K; return { ...super.word(), kart: { boxes, things, hold: hold.map((h) => h && h.item) } }; }
  /** Everyone's { i, dist, d }, the leader first. */
  ranks() { return this.cars.map((k, i) => ({ i, dist: k.c.dist, d: k.c.d, gone: k.out || !!k.done || !!k.tape })).filter((r) => !r.gone).sort((a, b) => b.dist - a.dist); }

  hear(id, m, link) {
    super.hear(id, m, link); const S = this.S; if (!S || this.phase !== 'race' || m.n !== S.id) return;
    const i = S.players.findIndex((p) => p.id === id), k = this.cars[i]; if (!k || k.done || k.tape || k.out) return;
    if (m.t === 'box') this.open(i, m.k | 0); else if (m.t === 'use') this.use(i); else if (m.t === 'hit') this.hit(i, m.e | 0, !!m.saved);
    else if (m.t === 'ram' && this.cars[m.o | 0]) this.count(m.o | 0, i);
  }
  /** Car i drives through box b. Two who get there together both get something. */
  open(i, b) {
    const K = this.K, at = this.clock(), t = getTrack(this.S.track); if (!(b in K.boxes) || K.boxes[b] - at > 0 && K.boxes[b] - at < BACK - 500) return;
    K.boxes[b] = at + BACK; let item = null;
    if (!K.hold[i]) { const r = this.ranks(), p = r.findIndex((q) => q.i === i); item = unwrap(r.length > 1 ? p / (r.length - 1) : 0.5, Math.random, { friendly: this.set.items === 'kind', alone: !!this.S.heats || r.length < 2 }); K.hold[i] = { item, at }; }
    this.send({ t: 'got', n: this.S.id, i, k: b, item, back: Math.round(K.boxes[b]) }); return t;
  }
  use(i) {
    const K = this.K, h = K.hold[i], k = this.cars[i], at = this.clock(), t = getTrack(this.S.track); if (!h) return; K.hold[i] = null;
    const r = this.ranks(), p = r.findIndex((q) => q.i === i), m = { t: 'use', n: this.S.id, i, item: h.item };
    if (/snowball|reindeer|pudding/.test(h.item)) { m.e = { id: ++K.last, ...release(h.item, k.c, i, at, t, p > 0 ? r[p - 1].i : -1) }; K.things.push(m.e); const old = K.things.filter((e) => e.kind === 'pudding'); if (old.length > TRAPS) this.gone(old[0].id); }
    else if (h.item === 'storm') { m.on = r.slice(0, Math.max(0, p)).map((q) => q.i); for (const j of m.on) if (this.cars[j].here) snowIn(this.cars[j].c); }
    if (k.here) enjoy(k.c, h.item); this.send(m);
  }
  gone(id) { this.K.things = this.K.things.filter((e) => e.id !== id); this.send({ t: 'gone', n: this.S.id, e: id }); }
  /** Whoever drives car i says that thing e got them. */
  hit(i, id, saved) {
    const e = this.K.things.find((q) => q.id === id); if (!e) return; this.K.things = this.K.things.filter((q) => q !== e);
    this.send({ t: 'hit', n: this.S.id, i, e: id, by: e.by, kind: e.kind, saved }); if (!saved) this.count(e.by, i);
  }
  count(by, i) { if (by === i) return; this.K.hits[by]++; this.K.hurt[i]++; }

  // ---------- the cars that are driven here ----------
  pace(c) { return pace(c); }
  wheel(k, i, t, sk, at) {
    const K = this.K, c = k.c; let aim = null;
    const next = (list) => list.map((q) => ({ ...q, m: (q.s - c.s + t.len) % t.len })).filter((q) => q.m > 3 && q.m < 34).sort((a, b) => a.m - b.m || Math.abs(a.d - c.d) - Math.abs(b.d - c.d))[0];
    if (!K.hold[i] && !k.done) { const b = next(t.gifts.filter((_, j) => K.boxes[j] <= at)); if (b) aim = b.d; }
    // Sharp elves see a pudding coming.
    for (const e of K.things) if (e.kind === 'pudding' && k.own * 7 % 1 < (EAGER[this.S.players[i].bot] ?? 0.5)) { const a = e.x - c.x, b = e.z - c.z, f = a * Math.sin(c.h) - b * Math.cos(c.h), s = a * Math.cos(c.h) + b * Math.sin(c.h); if (f > 2 && f < 22 && Math.abs(s) < 2.4) aim = c.d + (s > 0 ? -3.4 : 3.4); }
    return autopilot(c, t, sk, k.own, at / 1000, aim);
  }
  happen(i, ev, at) {
    const S = this.S, K = this.K, k = this.cars[i], c = k.c, t = getTrack(S.track); wearOff(c); if (k.done) return;
    const feel = (id) => { const w = strike(c); if (id) { if (w) this.hit(i, id, w === 'saved'); } return w; };
    if (!S.heats) this.cars.forEach((o, j) => { if (j === i || o.out || o.done) return; const q = o.here || !o.news ? o.c : { ...ahead(o.news, at), up: o.c.up }; if (Math.abs(q.x - c.x) > 3 || Math.abs(q.z - c.z) > 3) return; if (bump(c, q, o.here || !o.news ? o.c.star > 0 : o.news[8] & BITS.star) < 0 && strike(c) === 'spin') this.count(j, i); });
    const b = boxAt(c, t, K.boxes, at); if (b >= 0) this.open(i, b);
    for (const e of K.things) if (touches(e, i, c, at, t)) feel(e.id);
    const h = K.hold[i]; if (h && at - h.at > 1300 && (k.tick = (k.tick || 0) + 1) % 6 === 0 && goodMoment(h.item, i, c, this.ranks(), t, S.players[i].bot ? EAGER[S.players[i].bot] : 0.5)) this.use(i);
  }
  tick() {
    super.tick(); if (this.phase !== 'race') return; const at = this.clock(), t = getTrack(this.S.track);
    for (const e of this.K.things) if (!where(e, at, t)) this.gone(e.id);
  }

  star() { const K = this.K, best = Math.max(...K.hits.map((n, i) => (this.S.players[i].bot ? 0 : n))); if (!best || this.S.heats) return super.star(); return { id: this.S.players[K.hits.findIndex((n, i) => n === best && !this.S.players[i].bot)].id, icon: '🎯' }; }
  verdict() { return { ...super.verdict(), hits: this.K.hits, hurt: this.K.hurt }; }
  keeps() { const k = super.keeps(); if (k) k.snap.kart = this.K; return k; }
  restore(saved) { this.K = saved.snap.kart; super.restore(saved); }
}
