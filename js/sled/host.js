// The referee of sled bumping. It hears every thumb, puts them on the film (see tape.js) at the tick at which they were felt, and tells everybody.
// What is a third of a second old is certain: only then somebody has really fallen off. It drives the elves and whoever dropped out, and counts.
// Bauble Bombers (js/bomb/host.js) has the same referee with other rules: whatever is only about sleds has a method of its own here.
import { Room } from '../room.js';
import { groups } from '../ice/host.js';
import { TOPS, mountain, places, points, left, massOf, throwOver, TPS } from './sim.js';
import { Tape, SURE, AHEAD } from './tape.js';
import { SKILL, wish, memory } from './bot.js';

const COUNT = 5200, HOLD = 4000, PATIENCE = 12000; // the countdown; a phone that is still building waits here; but not for ever
const QUIET = 420, SILENT = 1000, LOOK = 9000; // a thumb that is not heard of lets go; and then an elf takes over; how long the scores stay on the screen
const LEAD = 6; // elves make up their mind this many ticks ahead, so that every phone knows in time what they do
export const THROW = 5 * TPS; // how often somebody who is out may roll a snowball
const int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;

export class SledHost extends Room {
  static kind = 'sled'; static least = 2; static beat = 33;
  static defaults = { rounds: 5, slip: 28, top: 'random' };
  static tops = TOPS; static plain = 'dome'; static icon = '🛷'; static longest = 80 * TPS; // where it can be played; the first one; the star in the Family Cup; how long a round can take

  setUp() { this.M = null; this.T = null; this.men = []; this.ran = 0; this.endAt = this.nextAt = this.cast1 = 0; this.ready = new Set(); this.busy = new Set(); }

  // ---------- a match ----------
  start() {
    if (this.roster.length < 2) return; this.openCup(); const none = () => this.roster.map(() => 0);
    this.M = { id: Math.floor(Math.random() * 2 ** 31), go: 0, players: this.roster.map((r) => this.seat(r)), rounds: this.plan().rounds, ...this.extra(), r: 0, h: 0, top: '', seed: 0, on: [], spots: [], got: none(), scores: none(), wins: none(), time: none(), kos: none(), hits: none(), last: null, phase: 'grid' };
    this.tops = []; this.lobby(); this.line('start');
  }
  /** A place as you see it: x to the left, z to the top. */
  side(p) { return p; }
  /** How many rounds, and where, as the lobby has it. */
  plan() { return this.set; }
  /** What the phones have to know besides: the settings of this game. */
  extra() { return { slip: this.set.slip }; }
  make(M) { return mountain(M.top, M.on.length, M.seed); }
  starts(L, n, turn) { return places(L, n, turn); }
  tape(L) { const M = this.M; return new Tape(L, M.spots, M.players.map((p) => ({ mass: massOf(p.boost), assist: p.assist })), M.slip / 1000); }
  fair(w) { return (w & 1023) <= 512; }
  mind() { return memory(); }
  /** What elf i wants at tick t. */
  wish(i, S, k, level, t) { return wish(this.L, S, i, k.m, SKILL[level], t, Math.random, this.T.balls); }
  /** What somebody did in this round, for the prizes. */
  tally(i, p) { this.M.hits[i] += p.hits; }
  seat(r) { return { id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: !!r.assist && !r.bot }; }
  late(r) { const M = this.M; if (M && !M.players.some((p) => p.id === r.id)) (this.queue = this.queue || []).push(r.id); }
  /** Everybody onto a fresh top. */
  line(t = 'snap', quiet = false) {
    const M = this.M; if (!M.h) { for (const id of this.queue || []) { const r = this.roster.find((q) => q.id === id); if (!r || M.players.some((p) => p.id === id) || M.players.length >= 8) continue; const low = Math.min(...M.scores); M.players.push(this.seat(r)); M.scores.push(low); for (const k of ['wins', 'time', 'kos', 'hits']) M[k].push(0); } this.queue = []; M.groups = groups(M.players, !this.net, M.r); M.got = M.players.map(() => 0); }
    // Every top once before one comes back.
    if (!M.h) { const { tops, plain } = this.constructor, top = this.plan().top; if (tops[top]) M.top = top; else { this.tops = this.tops || []; if (!this.tops.length) { this.tops = Object.keys(tops).sort(() => Math.random() - 0.5); if (this.tops[0] === M.top) this.tops.push(this.tops.shift()); if (!M.top && !M.r) { this.tops = this.tops.filter((k) => k !== plain); this.tops.unshift(plain); } } M.top = this.tops.shift(); } } // the plain one first
    M.seed = 1 + Math.floor(Math.random() * 1e6); M.on = M.groups[M.h]; M.phase = 'grid'; M.go++; M.n = M.id + '.' + M.go; const L = this.make(M), at = this.starts(L, M.on.length, M.go), mix = this.seated(M.on.slice().sort(() => Math.random() - 0.5), at); M.spots = M.players.map((_, i) => (M.on.includes(i) ? at[mix.indexOf(i)] : null));
    this.film(L); this.ran = 0; this.endAt = this.nextAt = this.calm = 0; this.ready.clear(); this.goAt = Date.now() + COUNT; this.phase = 'grid'; this.lined = Date.now(); this.held = false; this.told = 0; this.busy = new Set(this.demo ? [] : M.on.map((i) => M.players[i]).filter((p) => !p.bot && this.present(p.id)).map((p) => p.id));
    if (!quiet) { this.send({ ...this.word(), t }); this.save(); }
  }
  /** Together on one phone you start on the side where you sit (see rest() in play.js): otherwise everybody first has to look for their own sled. l: who gets which place. */
  seated(l, spots) {
    const at = spots.map((p) => this.side(p)), M = this.M, men = M.on.filter((i) => !M.players[i].bot), side = men.length === 2 ? [[1, -1], [-1, 1]] : [[1, -1], [-1, -1], [men.length === 3 ? 0.4 : 1, 1], [-1, 1]]; if (this.net || this.demo || men.length < 2 || M.top === 'twins') return l;
    men.slice(0, 4).forEach((i, k) => { let best = -1, most = -1e9; at.forEach((p, n) => { const v = p.x * side[k][0] + p.z * side[k][1]; if (v > most && !men.slice(0, k).includes(l[n])) { most = v; best = n; } }); const was = l.indexOf(i); l[was] = l[best]; l[best] = i; }); return l;
  }
  film(L) { const M = this.M; this.L = L; this.T = this.tape(L); this.rush = false; this.men = M.players.map((p, i) => (M.spots[i] ? { m: this.mind(), here: !!p.bot, heard: Date.now(), seen: 0, late: null, w: 0, threw: -THROW, out: false } : null)); }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  clock() { return Date.now() - this.goAt; }
  now() { return Math.floor((this.clock() * TPS) / 1000); }
  /** Everything about this moment. */
  word() { return { t: 'snap', game: this.constructor.kind, M: this.M, clock: this.clock(), s: this.goAt, ...this.T.say(), a: this.auto(), balls: this.T.balls, ready: [...this.ready], left: this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0, w: this.waits() }; }
  catchUp(link) { link.send(this.word()); } // always a snap: a page that has just been opened shows nothing before it had one
  /** Whose sled is driven here at the moment, as bits. */
  auto() { let a = 0; this.men.forEach((k, i) => { if (k && k.here) a |= 1 << i; }); return a; }
  waits() { return this.held ? this.M.players.map((p, i) => (this.busy.has(p.id) ? i : -1)).filter((i) => i >= 0) : null; }

  // ---------- what the phones say ----------
  hear(id, m, link) {
    if (link) this.spoke = Date.now(); const M = this.M; if (!M || m.n !== M.n) return; const i = M.players.findIndex((p) => p.id === id);
    if (m.t === 'ready' && M.phase === 'card') { this.ready.add(id); this.send({ t: 'ready', n: M.n, ids: [...this.ready] }); return; }
    if (m.t === 'here') { if (this.busy.delete(id) && this.phase === 'grid' && this.clock() > -HOLD) { this.goAt = Date.now() + HOLD; this.tellTime(); } return; }
    const k = this.men[i]; if (!k || M.players[i].bot) return; if (m.t === 'th') this.thumb(i, k, m); else if (m.t === 'roll') this.lob(i, m);
  }
  /** The thumb of player i: the changes of the last while, most of which we know already. */
  thumb(i, k, m) {
    const t = Date.now(), now = (this.clock() * TPS) / 1000; k.heard = t; if (typeof m.at === 'number' && Number.isFinite(m.at) && (m.s === undefined || m.s === this.goAt)) { const l = now - m.at; k.late = k.late === null ? l : Math.min(k.late, l); } if (this.phase !== 'play' && this.phase !== 'grid') return;
    if (!Array.isArray(m.l)) return; const T = this.T, sure = T.base.t + 1, back = k.here; let last = null, old = m.s !== undefined && m.s !== this.goAt; k.here = false; // old: the phone does not know yet that the clock has been turned back
    for (const q of m.l.slice(-40)) { if (!Array.isArray(q) || !int(q[0], 0, 1e7) || !int(q[1], 0, 2047) || !this.fair(q[1])) continue; if (old && q[0] > now) continue; last = q; if (q[0] <= k.seen) continue; k.seen = q[0]; k.w = q[1] & 1023; T.put(i, Math.max(sure, Math.min(q[0], now + 30)), q[1]); }
    if (last && (back || k.let)) { k.let = false; k.w = last[1] & 1023; T.put(i, Math.max(sure, Math.floor(now) + (back ? LEAD + 1 : 1)), k.w); } // the elf lets go
    if (this.phase === 'play' && t - this.cast1 > 27) this.tell(); // straight on to the others: this is what makes a bump feel the same on both phones
  }
  /** Whoever is out may roll a big snowball over the top, now and then. It is seen coming from afar. x, z: over this place; d: from that side. */
  lob(i, m) {
    const k = this.men[i], at = this.now(), L = this.L; if (this.phase !== 'play' || this.endAt || !this.T.base.s[i].fell || at < k.threw + THROW || ![m.x, m.z, m.fx, m.fz].every((v) => typeof v === 'number' && Math.abs(v) < 60)) return; k.threw = at;
    const l = Math.hypot(m.x, m.z), f = l > L.R ? L.R / l : 1, b = throwOver(L, i, at, Math.round(m.fx * 64) / 64, Math.round(m.fz * 64) / 64, Math.round(m.x * f * 64) / 64, Math.round(m.z * f * 64) / 64); this.T.roll(b); this.send({ t: 'ball', n: this.M.n, b });
  }

  // ---------- time goes by ----------
  tick() {
    const M = this.M; if (!M || this.phase === 'lobby' || this.phase === 'over') return; const now = Date.now(), gap = now - (this.ticked || now); this.ticked = now;
    if (this.phase === 'card') { if (this.nextAt ? now >= this.nextAt || this.everybody() : this.everybody()) this.next(); return; }
    if (this.phase === 'grid') {
      const was = this.held; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || this.clock() > -HOLD); if (this.held) this.goAt = now + HOLD; if (this.held !== was || now - this.told > 300) this.tellTime();
      if (this.clock() < 0) return; this.phase = M.phase = 'play'; for (const k of this.men) if (k) k.heard = Math.max(k.heard, now);
    }
    // This device stood still for a moment. What the others said meanwhile is still waiting at the door: first let that in, and only then say what is certain. And they did not fall silent, so no elf steers for them.
    if (this.rush) return this.hurry(); const T = this.T, stood = gap > 250; this.slept = stood ? (this.slept || 0) + 1 : 0; // (a page that is not looked at ticks once a second: that is no standstill)
    if (stood && this.slept < 4) { for (const k of this.men) if (k) k.heard = Math.min(now, k.heard + gap); if (!this.calm && now - (this.spoke || 0) > 200) this.calm = now + 150; }
    // The phones go on by themselves for less than two seconds. Whatever is longer has not happened: the clock goes back to where they stopped. On one phone nobody goes on: when it sleeps, or somebody looks at something else, the match waits.
    const most = this.net ? T.base.t + AHEAD : gap > 900 ? this.ran + 2 : Infinity; if (this.now() > most) { this.goAt += Math.round(((this.now() - most + (this.net ? 12 : 0)) * 1000) / TPS); this.men.forEach((k, i) => { if (!k) return; k.late = null; if (k.here) return; k.seen = Math.min(k.seen, T.base.t); const l = T.ins[i]; while (l.length && l[l.length - 1][0] > this.now()) l.pop(); k.w = T.at(i, this.now()) & 1023; }); this.tellTime(); } // and neither has what a thumb did after that
    const at = this.now(); for (const i of M.on) { const k = this.men[i]; if (M.players[i].bot || k.here || k.out) continue; if (now - k.heard > SILENT) k.here = true; else if (now - k.heard > QUIET && !k.let) { k.let = true; if (k.w) T.put(i, at + 1, 0); k.w = 0; } }
    while (this.ran < at) this.drive(++this.ran); if (now >= this.calm) { this.calm = 0; const ev = []; T.settle(at - SURE, ev); this.certain(ev); } if (now - this.cast1 > 14) this.tell(); if (this.endAt && now >= this.endAt) return this.count();
    // Nobody but elves left? Then nobody has to sit and watch until the end.
    const men = M.on.filter((i) => !M.players[i].bot), S = T.base; if (!this.demo && !this.endAt && men.length && men.every((i) => S.s[i].fell) && S.t > Math.max(...men.map((i) => S.s[i].fell)) + 7 * TPS) this.hurry();
  }
  /** What the elves do at tick t. They decide a little ahead. */
  drive(t, lead = LEAD) {
    const M = this.M, T = this.T, S = T.to(t); for (const i of M.on) {
      const k = this.men[i], p = M.players[i]; if (S.s[i].fell) { if (p.bot && k.out && t > k.threw + THROW * 2 && t > S.s[i].fell + 4 * TPS && Math.random() < 0.004) this.bored(i, S); continue; } if (!k.here) continue;
      const w = this.wish(i, S, k, p.bot || 'normal', t); if (w !== k.w) { T.put(i, t + lead, w); k.w = w & 1023; }
    }
  }
  /** An elf who is out rolls a snowball at somebody. */
  bored(i, S) { const l = this.M.on.filter((j) => !S.s[j].fell); if (!l.length) return; const v = S.s[l[Math.floor(Math.random() * l.length)]], a = Math.random() * 6.3; this.lob(i, { x: v.x + Math.random() * 2 - 1, z: v.z + Math.random() * 2 - 1, fx: Math.sin(a) * 14, fz: Math.cos(a) * 14 }); }
  /** What has really happened. */
  certain(ev) { for (const e of ev) if (e[0] === 'fell') { this.men[e[2]].out = true; const n = left(this.T.base); this.send({ t: 'out', n: this.M.n, i: e[2], by: e[3], left: n }); if (n <= 1 && !this.endAt) this.endAt = Date.now() + 2300; } }
  tell() {
    const M = this.M, l = this.men.map((k) => { if (!k || k.late === null) return null; const v = Math.round(k.late * 10) / 10; k.late = null; return v; }), m = { t: 'men', n: M.n, s: this.goAt, at: this.clock(), ...this.T.say(), a: this.auto(), l }; this.cast1 = Date.now(); this.cast(m); this.deliver(m);
  }
  /** Plays the rest at top speed, a little in every beat: a slow phone must not stand still for it. */
  hurry() { this.rush = true; const T = this.T, t0 = Date.now(), most = this.constructor.longest; for (let k = 0; k < 600 && left(T.now) > 1 && this.ran < most; k++) { this.drive(++this.ran, 1); if (Date.now() - t0 > 18) break; } if (left(T.now) > 1 && this.ran < most) return; this.rush = false; T.settle(T.now.t, null); this.goAt = Date.now() - ((this.ran + 1) * 1000) / TPS; this.endAt = Date.now(); }
  everybody() { const M = this.M, l = M.players.filter((p) => !p.bot && this.present(p.id)); return this.net ? l.length > 0 && l.every((p) => this.ready.has(p.id)) : this.ready.size > 0; }
  tellTime() { this.told = Date.now(); this.send({ t: 'go', n: this.M.n, clock: this.clock(), s: this.goAt, w: this.waits(), l: this.men.map((k) => (k && k.late !== null ? Math.round(k.late * 10) / 10 : null)) }); for (const k of this.men) if (k) k.late = null; }

  // ---------- counting ----------
  count() {
    const M = this.M, S = this.T.base, got = points(M.on, S), most = Math.max(...got); M.on.forEach((i, k) => { const p = S.s[i]; M.got[i] = got[k]; M.scores[i] += got[k]; if (got[k] === most && most > 0) M.wins[i]++; M.time[i] += p.fell || S.t; M.kos[i] += p.ko; this.tally(i, p); });
    const at = (i) => S.s[i].fell || 1e9; M.last = { on: M.on.slice(), order: M.on.slice().sort((a, b) => at(b) - at(a)), fell: S.s.map((p) => (p ? p.fell : 0)), ko: S.s.map((p) => (p ? p.ko : 0)) }; M.over = M.h + 1 >= M.groups.length && M.r + 1 >= M.rounds; M.phase = this.phase = 'card'; this.ready.clear(); this.endAt = 0; this.nextAt = this.net || this.demo ? Date.now() + (this.demo ? 2500 : LOOK) : 0;
    if (M.over) { M.phase = this.phase = 'over'; this.send({ ...this.word(), t: 'over' }); this.save(); this.settle({ rows: this.rows(), star: this.star() }); } else { this.send({ ...this.word(), t: 'card' }); this.save(); }
  }
  next() { const M = this.M; if (++M.h >= M.groups.length) { M.h = 0; M.r++; } this.line(); }
  rows() { const M = this.M; return M.players.map((p, i) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key: M.scores[i] })).sort((a, b) => b.key - a.key); }
  /** Two extra points in the Family Cup for whoever pushed the most others off. */
  star() { const M = this.M, l = M.players.map((p, i) => ({ id: p.id, bot: p.bot, k: M.kos[i], t: M.time[i] })).filter((q) => !q.bot && q.k > 0).sort((a, b) => b.k - a.k || b.t - a.t); return l.length ? { id: l[0].id, icon: this.constructor.icon } : null; }

  // ---------- surviving a reload ----------
  keeps() { return this.M && { snap: { M: this.M, phase: this.phase, tops: this.tops, queue: this.queue } }; }
  /** A round takes less than a minute. The one that was on when the host dropped out starts again. */
  restore({ snap }) {
    Object.assign(this, { M: snap.M, tops: snap.tops || [], queue: snap.queue || [] }); const M = this.M;
    if (snap.phase === 'over' || snap.phase === 'card') { this.film(this.make(M)); this.T.base.s.forEach((p, i) => { if (p) { p.fell = M.last.fell[i]; this.men[i].out = p.fell > 0; } }); this.phase = snap.phase; this.goAt = Date.now() - 60000; this.nextAt = this.phase === 'card' && this.net ? Date.now() + 15000 : 0; return; }
    if (!M.h) { this.tops.unshift(M.top); M.top = this.tops[0]; } this.line('snap', true); if (this.net) { this.goAt += 5000; this.lined += 5000; } // the others need a moment to find us again
  }
}
