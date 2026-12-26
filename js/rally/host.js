// The referee of Sleigh Rally: a few short races in a row, with a workshop in between, and
// candy canes for your place, for wrecking others and for what you pick up. Everybody's own
// phone decides what happens to their sleigh and says so; for the elves, and for whoever
// dropped out, that is done here.
import { Race } from '../race/host.js';
import { getTrack } from '../race/track.js';
import { BITS, ahead, newCar } from '../race/car.js';
import { BACK, MORE, YARDS, REGROW, LIES, STAYS, WRECK, SPILL, fit, step, chase, think, ram, toss, hits, splat, spent, treatAt, enjoy, kindOf, parcel, tough, canesOf, caneAt, spill, drop, onto, bang, prize, stock, may, fancy, OUT, AIMS, PARTS } from './sim.js';

const START = 3500; // ms after "Go!" before the elves dare to throw
const LOOK = 14000, NEXT = 5000, CHOOSE = 14000, ALONE = 60000, SHUT = 2600; // how long the scores stay; when the next one may choose, too; how long the last one has; and whoever is there with only elves; a look at what everybody took
const READING = 26000, ENOUGH = 45000; // how long the start waits for somebody who reads how it works, and at most, however often they say so
const none = (n) => Array(n).fill(0), near = (q, c, far) => Math.hypot(q.x - c.x, q.z - c.z) < far;

export class Rally extends Race {
  static kind = 'rally'; static defaults = { yard: 'random', races: 3, yardLaps: 2 }; static last = 30000;

  setUp() { super.setUp(); this.K = this.M = null; this.queue = []; this.bag = []; this.reading = new Map(); this.ready = new Set(); this.nextAt = 0; }

  // ---------- a few races in a row ----------
  start() {
    if (this.roster.length < this.constructor.least) return; this.openCup(); this.bag = []; this.queue = [];
    this.M = { id: Math.floor(Math.random() * 2 ** 31), r: 0, of: this.demo ? 1 : this.set.races, men: {}, shop: null };
    for (const r of this.roster) this.M.men[r.id] = this.man(0); this.next(this.roster.slice().sort(() => Math.random() - 0.5));
  }
  /** What we know about somebody. canes: how many they have; won, wrecks, hits, lost, sweets: in all races together; kit: what they took from the workshop; race: where the canes of this race came from. */
  man(canes) { return { canes, won: 0, wrecks: 0, hits: 0, lost: 0, sweets: 0, kit: {}, race: null }; }
  /** The next race. field: who is in it, whoever starts in front first. */
  next(field) {
    this.S = { id: Math.floor(Math.random() * 2 ** 31), track: this.pick(this.S && this.S.track), laps: this.set.yardLaps, heats: null, players: field.map((r) => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: !!r.assist })) };
    this.M.shop = null; for (const m of Object.values(this.M.men)) m.race = { place: 0, prize: 0, wreck: 0, road: 0, lost: 0, was: m.canes }; this.heat = 0; this.tapes = {}; this.cars = []; this.lobby(); this.line();
  }
  /** Every track once before one comes back. The first race ever is on the plain one. */
  pick(last) {
    const all = Object.keys(YARDS); if (YARDS[this.set.yard]) return this.set.yard; if (!last) this.bag = all.filter((k) => k !== 'yard').sort(() => Math.random() - 0.5).concat('yard');
    if (!this.bag.length) { this.bag = all.sort(() => Math.random() - 0.5); if (this.bag.at(-1) === last) this.bag.unshift(this.bag.pop()); } return this.bag.pop();
  }
  /** Whoever comes in during a match drives along from the next race on. */
  late(r) { if (this.M && !this.M.men[r.id] && !this.queue.includes(r.id)) this.queue.push(r.id); }
  /** Everybody for the next race, whoever has the fewest canes in front. */
  field() {
    const men = this.M.men, l = this.join(this.S.players);
    return l.map((p) => ({ p, at: men[p.id].canes + Math.random() * 0.5 })).sort((a, b) => a.at - b.at).map((q) => q.p);
  }
  /** These people as they are now, and whoever came in meanwhile, with as many canes as whoever has the fewest. */
  join(who) {
    const men = this.M.men, l = who.map((p) => ({ ...p, ...(this.roster.find((r) => r.id === p.id) || {}) })), least = Math.min(...l.map((p) => men[p.id].canes));
    for (const id of this.queue) { const r = this.roster.find((q) => q.id === id); if (r && !men[id] && l.length < 8) { men[id] = this.man(least); l.unshift(r); } } this.queue = []; return l;
  }
  grid() {
    super.grid(); const S = this.S, n = S.players.length, t = getTrack(S.track); this.cars.forEach((k, i) => { k.c = newCar(t, i); fit(k.c, undefined, this.who(i).kit); }); this.far = false; this.seen = null; this.reading.clear();
    this.K = { boxes: t.gifts.map(() => -1e9), canes: canesOf(t).map(() => -1e9), balls: [], drops: [], spilt: [], hits: none(n), wrecks: none(n), lost: none(n), last: 0 };
  }
  /** The person or elf in sleigh i. */
  who(i) { return this.M.men[this.S.players[i].id]; }
  /** Somebody new whose phone was busy for so long that the line broke comes back in a moment. */
  present(id) { return super.present(id) || (this.phase === 'grid' && this.reading.has(id) && this.roster.some((r) => r.id === id && Date.now() - r.left < 8000)); }
  patience(id) { return this.reading.get(id) || super.patience(id); }
  word() { const { boxes, canes, balls, drops, spilt } = this.K; return { ...super.word(), M: this.M, rally: { boxes, canes, balls: balls.map(bare), drops, spilt } }; }
  /** Whatever comes after a race, for whoever just came in. */
  catchUp(link) { link.send(this.word()); if (this.phase === 'over') link.send(this.verdict()); else if (this.phase === 'card') link.send(this.cardWord()); else if (this.phase === 'shop') link.send(this.shopWord()); }
  parcel(c, at, bits) { return parcel(c, at, bits); }

  // ---------- what the phones say ----------
  hear(id, m, link) {
    super.hear(id, m, link); const S = this.S; if (!S || m.n !== S.id) return;
    if (m.t === 'ready' && this.phase === 'card') { this.ready.add(id); return this.send({ t: 'ready', n: S.id, ids: [...this.ready] }); }
    if (m.t === 'pick' && this.phase === 'shop') return this.take(id, String(m.k)); // also for whoever only came in now
    const i = S.players.findIndex((p) => p.id === id), k = this.cars[i]; if (!k) return;
    if (m.t === 'pos') { if (k.news === m.c && typeof m.c[9] === 'number') { k.c.hp = m.c[9]; k.c.out = m.c[8] & MORE.out ? OUT : 0; k.c.safe = 0; } return; }
    if (m.t === 'read') { if (this.phase === 'grid' && this.clock() < -500) { this.busy.add(id); this.reading.set(id, Math.min(ENOUGH, Date.now() - this.lined + READING)); } return; } // a phone says so at once, and again when the words are on the screen. Also when we had given up on it because it stood still
    if (this.phase !== 'race' || k.done) return;
    if (m.t === 'toss') { const e = m.e; if (e && ['x', 'z', 'h', 'far', 't0', 'id'].every((q) => Number.isFinite(e[q])) && e.far < 60) this.fly({ id: e.id, by: i, t0: e.t0, x: e.x, z: e.z, h: e.h, far: e.far, big: this.who(i).kit.gun || 0 }); }
    else if (m.t === 'drop') { const e = m.e; if (e && ['x', 'z', 'id'].every((q) => Number.isFinite(e[q])) && this.who(i).kit.drop) this.lay({ id: e.id, by: i, t0: Math.round(this.clock()), x: e.x, z: e.z, big: this.who(i).kit.drop }); }
    else if (m.t === 'hit') this.got(i, m.e); else if (m.t === 'bang') this.blow(i, m.e); else if (m.t === 'wreck') this.wreck(i, m.by | 0, m); else if (m.t === 'box') this.open(i, m.k | 0); else if (m.t === 'cane') this.sweet(i, m.k | 0);
  }
  fly(e) { this.K.balls.push(e); this.send({ t: 'toss', n: this.S.id, e: bare(e) }); }
  /** Snowball id got sleigh i, says whoever drives it. */
  got(i, id) { const e = this.K.balls.find((q) => q.id === id); if (!e || e.by === i) return; this.K.balls = this.K.balls.filter((q) => q !== e); this.K.hits[e.by]++; this.who(e.by).hits++; this.send({ t: 'hit', n: this.S.id, i, e: id, by: e.by }); }
  /** A bauble lies on the road. */
  lay(e) { const l = this.K.drops; if (l.some((q) => q.id === e.id)) return; l.push(e); if (l.length > 40) l.shift(); this.send({ t: 'drop', n: this.S.id, e }); }
  blow(i, id) { const e = this.K.drops.find((q) => q.id === id); if (!e || e.by === i) return; this.K.drops = this.K.drops.filter((q) => q !== e); this.send({ t: 'bang', n: this.S.id, i, e: id, by: e.by }); }
  /** Sleigh i fell to pieces, and some of its canes roll over the road. */
  wreck(i, by, at) {
    const K = this.K, on = by !== i && !!this.cars[by], c = this.cars[i].c, t = getTrack(this.S.track), me = this.who(i), n = Math.min(SPILL, me.canes), s = Number.isFinite(at.s) ? at.s : c.s, d = Number.isFinite(at.d) ? at.d : c.d, till = Math.round(this.clock() + LIES);
    K.lost[i]++; me.lost++; me.canes -= n; me.race.lost += n; if (on) { K.wrecks[by]++; const w = this.who(by); w.wrecks++; w.canes += WRECK; w.race.wreck += WRECK; }
    const l = spill(t, s, d, n).map(([x, z]) => ({ id: -++K.last, x, z, till })); K.spilt.push(...l); this.send({ t: 'wreck', n: this.S.id, i, by: on ? by : -1, l, purse: this.purse() });
  }
  open(i, b) { const K = this.K, at = this.clock(); if (!(b in K.boxes) || K.boxes[b] > at) return; K.boxes[b] = Math.round(at + BACK); this.send({ t: 'got', n: this.S.id, i, k: b, back: K.boxes[b] }); }
  /** Somebody picks up a cane: k is one that always lies there or, below zero, a spilt one. Whoever is first has it. */
  sweet(i, k) {
    const K = this.K, at = this.clock(), me = this.who(i); let back = 0; if (k < 0) { if (!K.spilt.some((q) => q.id === k && q.till > at)) return; K.spilt = K.spilt.filter((q) => q.id !== k); } else { if (!(k in K.canes) || K.canes[k] > at) return; back = K.canes[k] = Math.round(at + REGROW); }
    me.canes++; me.sweets++; me.race.road++; this.send({ t: 'cane', n: this.S.id, i, k, back, purse: this.purse() });
  }
  purse() { return this.S.players.map((p) => this.M.men[p.id].canes); }

  // ---------- the sleighs that are driven here ----------
  /** Everybody as they are at this moment. */
  crowd(at) {
    if (this.seen === at) return this.all; this.seen = at;
    return (this.all = this.cars.map((k, i) => { const near = k.here || !k.news, q = near ? k.c : ahead(k.news, at); return { i, x: q.x, z: q.z, vx: q.vx, vz: q.vz, dist: q.dist, s: k.c.s, d: k.c.d, armour: k.c.kit.armour, out: k.out || !!k.done || k.c.out > 0 || k.c.safe > 0 || (!near && !!(k.news[8] & (BITS.done | MORE.out | MORE.safe))) }; }));
  }
  wheel(k, i, t, sk, at) { const p = this.S.players[i], w = think(k.c, i, t, sk, p.bot || 'normal', k.own, at, this.crowd(at), this.K, this.far || k.done); if (at < START) w.fire = w.drop = false; k.w = w; return w; }
  move(c, inp, t, o) { return step(c, inp, t, { ...o, top: (o.top || 1) * chase(this.far ? 0 : Math.max(...this.cars.map((k) => k.c.dist)) - c.dist) }); }
  happen(i, ev, at) {
    const k = this.cars[i], c = k.c; if (k.done || this.far) return; const S = this.S, K = this.K, t = getTrack(S.track), hard = tough(S.players[i].boost); let gone = ev.includes('wreck');
    this.crowd(at).forEach((o) => { if (o.i === i || o.out || gone || Math.abs(o.x - c.x) > 3 || Math.abs(o.z - c.z) > 3) return; const r = ram(c, o, o.i, hard); if (r && r.wreck) gone = true; });
    for (const e of K.balls) if (!gone && hits(e, i, c, at)) { gone = splat(c, e, hard); this.got(i, e.id); break; }
    for (const e of K.drops) if (!gone && onto(e, i, c)) { gone = bang(c, e, hard); this.blow(i, e.id); break; }
    if (gone) return this.wreck(i, c.by, c); if (c.out > 0) return;
    const b = treatAt(c, t, K.boxes, at); if (b >= 0) { enjoy(c, kindOf(b)); this.open(i, b); }
    const q = caneAt(c, t, K.canes, at); if (q >= 0) this.sweet(i, q); const e = K.spilt.find((q) => near(q, c, 2.2)); if (e) this.sweet(i, e.id);
    if (k.w && k.w.fire) { const e = toss(c, i, -++K.last, at, t, Math.random() < (AIMS[S.players[i].bot] ?? 0.4) ? this.crowd(at).filter((o) => o.i !== i && !o.out) : []); if (e) this.fly(e); }
    if (k.w && k.w.drop) { const e = drop(c, i, -++K.last, at); if (e) this.lay(e); }
  }
  tick() {
    super.tick(); if (this.phase === 'race' && this.K) { const K = this.K, at = this.clock(); K.balls = K.balls.filter((e) => !spent(e, at)); K.drops = K.drops.filter((e) => at - e.t0 < STAYS); K.spilt = K.spilt.filter((e) => e.till > at); }
    else if (this.phase === 'card') { const men = this.S.players.filter((p) => !p.bot && this.present(p.id)); if (Date.now() > this.nextAt || (men.length && men.every((p) => this.ready.has(p.id)))) this.openShop(); }
    else if (this.phase === 'shop') this.shopping();
  }

  // ---------- after a race ----------
  /** Nobody fights any more while the last elves drive home out of sight. */
  finish() { this.far = true; super.finish(); }
  decide() {
    const M = this.M; super.order().forEach((i, place) => { const m = this.who(i); m.race.place = place + 1; m.race.prize = prize(place); m.canes += m.race.prize; if (!place) m.won++; });
    if (M.r + 1 >= M.of) return super.decide();
    this.phase = 'card'; this.ready = new Set(); this.nextAt = Date.now() + LOOK; this.send(this.cardWord()); this.save();
  }
  cardWord() { return { t: 'card', n: this.S.id, M: this.M, ready: [...this.ready], left: Math.max(0, this.nextAt - Date.now()) }; }

  // ---------- the workshop ----------
  /** Everybody takes one thing. Whoever has the fewest canes chooses first, and the next one may join in as soon as they have, or after a few seconds. */
  openShop() {
    const M = this.M, l = this.field(), order = l.map((p) => p.id), now = Date.now(); this.S.next = this.pick(this.S.track); this.phase = 'shop';
    M.shop = { stock: stock(order.length), order, open: 1, picks: {}, who: l.map((r) => { const id = r.id; return { id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null }; }), next: this.S.next };
    this.opened = now; this.nextAt = 0; this.shutAt = 0; this.send(this.shopWord()); this.save();
  }
  shopWord() { return { t: 'shop', n: this.S.id, M: this.M, left: this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0 }; }
  take(id, k) {
    const M = this.M, W = M.shop, at = W.order.indexOf(id); if (at < 0 || at >= W.open || W.picks[id] || !may(M.men[id].kit, W.stock, k)) return;
    W.stock[k]--; W.picks[id] = k; const kit = M.men[id].kit; kit[k] = (kit[k] || 0) + 1; this.send(this.shopWord()); this.save();
  }
  shopping() {
    const W = this.M.shop, now = Date.now(), busy = W.order.slice(0, W.open).filter((id) => !W.picks[id]);
    const alone = this.S.players.concat(W.who).filter((p) => !p.bot && this.present(p.id)).map((p) => p.id), limit = new Set(alone).size < 2 ? ALONE : CHOOSE;
    // Elves know at once what they want, and so do we for whoever is not there. In the end, everybody gets something.
    const late = W.open === W.order.length && this.nextAt && now > this.nextAt; for (const id of busy) { const p = W.who.find((q) => q.id === id); if (late || ((p.bot || !this.present(id)) && now - this.opened > 700)) this.take(id, fancy(this.M.men[id].kit, W.stock) || ''); }
    const all = W.order.slice(0, W.open).every((id) => W.picks[id]);
    if (W.open < W.order.length) { if (all || now - this.opened > NEXT) { W.open++; this.opened = now; if (W.open === W.order.length) this.nextAt = now + limit; this.send(this.shopWord()); } }
    else if (all) { if (!this.shutAt) this.shutAt = now + SHUT; if (now > this.shutAt) this.leaveShop(); } else if (!this.nextAt) { this.nextAt = now + limit; this.send(this.shopWord()); }
  }
  leaveShop() { const l = this.join(this.M.shop.who.map((w) => ({ ...w, ...this.S.players.find((p) => p.id === w.id) }))); this.M.r++; this.bag.push(this.S.next); this.next(l); }

  // ---------- the result ----------
  /** After the last race, whoever has the most canes has won. When it is equal, whoever came in first. */
  order() { const l = super.order(); return this.M.r + 1 < this.M.of || this.phase !== 'over' ? l : l.map((i, place) => [i, place]).sort((a, b) => this.who(b[0]).canes - this.who(a[0]).canes || a[1] - b[1]).map(([i]) => i); }
  worth(i) { return this.who(i).canes; }
  star() { const l = this.S.players.map((p) => (p.bot ? 0 : this.M.men[p.id].wrecks)), best = Math.max(...l); return best ? { id: this.S.players[l.indexOf(best)].id, icon: '💥' } : super.star(); }
  verdict() { return { ...super.verdict(), M: this.M }; }

  // ---------- surviving a reload ----------
  keeps() { const k = super.keeps(); if (k) Object.assign(k.snap, { rally: { ...this.K, balls: [] }, M: this.M, bag: this.bag, queue: this.queue }); return k; }
  restore(saved) {
    const { rally, M, bag, queue } = saved.snap; Object.assign(this, { K: rally, M, bag, queue, ready: new Set(), nextAt: Date.now() + LOOK, opened: Date.now(), shutAt: 0 }); super.restore(saved);
    if (this.phase === 'shop') this.nextAt = 0;
  }
}
/** A snowball without what only concerns this device. */
const bare = ({ id, by, t0, x, z, h, far, big }) => ({ id, by, t0, x, z, h, far, big });
