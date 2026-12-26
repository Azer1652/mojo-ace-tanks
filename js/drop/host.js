// The referee of the chimney drop. Every phone flies its own sleighs and says where they are, what they dropped and what they bumped into.
// This flies the elves and whoever dropped out, hands out what hangs in the air, and counts. Where a present lands follows from when
// it was let go, so whoever was first down a chimney is never a matter of whose message came first.
import { Room } from '../room.js';
import { street, along, fly, newSleigh, newSack, inSack, take, fill, tally, wider, fair, pack, unpack, sane, TPS, LONG, AFTER, FROZEN, TAIL, LOW, DROP, BUMP, STAR } from './sim.js';
import { SKILL, steer, mind } from './bot.js';

const COUNT = 5200, HOLD = 4000, PATIENCE = 12000; // the countdown; a phone that is still building waits here; but not for ever
const SILENT = 1500, LOOK = 12000; // when the computer takes the reins of somebody who is not heard of; how long the scores stay on the screen
const FRAME = 6; // a recording has one place for so many ticks
export const REACH = 1.55; // how close you have to be to a balloon to get it
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Who flies when. On one phone there is room for two at a time; elves are divided over the groups. */
export function groups(players, one, turn = 0) {
  const men = range(players.length).filter((i) => !players[i].bot), elves = range(players.length).filter((i) => players[i].bot); if (!one || men.length <= 2) return [range(players.length)];
  const n = Math.ceil(men.length / 2), out = range(n).map(() => []), go = men.map((_, k) => men[(k + turn) % men.length]); go.forEach((i, k) => out[Math.floor(k / 2)].push(i)); elves.forEach((i, k) => out[(k + turn) % n].push(i)); return out.map((l) => l.sort((a, b) => a - b));
}

export class DropHost extends Room {
  static kind = 'drop'; static least = 1; static beat = 50;
  static defaults = { flights: 3, air: 1 };

  setUp() { this.M = null; this.men = []; this.logs = []; this.tapes = []; this.took = []; this.cold = null; this.ran = 0; this.nextAt = 0; this.ready = new Set(); this.busy = new Set(); this.fresh = new Map(); }

  // ---------- a match ----------
  start() {
    if (!this.roster.length) return; this.openCup(); const zero = () => this.roster.map(() => 0);
    this.M = { id: Math.floor(Math.random() * 2 ** 31), go: 0, players: this.roster.map((r) => this.seat(r)), flights: this.set.flights, air: this.set.air, seed: Math.floor(Math.random() * 1e6), r: 0, h: 0, on: [], scores: zero(), got: zero(), hits: zero(), best: zero(), firsts: zero(), wins: zero(), last: null, phase: 'grid' };
    this.lobby(); this.line('start');
  }
  seat(r) { return { id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist }; }
  late(r) { const M = this.M; if (M && !M.players.some((p) => p.id === r.id)) (this.queue = this.queue || []).push(r.id); }
  /** Everybody in the air, for a new flight or for the next ones on a shared phone. */
  line(t = 'snap', quiet = false) {
    const M = this.M; if (!M.h) {
      for (const id of this.queue || []) { const r = this.roster.find((q) => q.id === id); if (!r || M.players.some((p) => p.id === id) || M.players.length >= 8) continue; const low = Math.min(...M.scores); M.players.push(this.seat(r)); M.scores.push(low); for (const k of ['got', 'hits', 'best', 'firsts', 'wins']) M[k].push(0); } this.queue = [];
      M.groups = groups(M.players, !this.net, M.r); M.got = M.players.map(() => 0); this.logs = M.players.map(() => []); this.tapes = M.players.map(() => null);
    }
    M.on = M.groups[M.h]; M.phase = 'grid'; M.go++; M.n = M.id + '.' + M.go; this.S = street(M.seed, M.r, M.air); this.took = []; this.cold = null; this.fresh.clear(); this.ran = -Math.floor((COUNT * TPS) / 1000); this.nextAt = 0; this.ready.clear();
    const at = M.on.slice().sort(() => Math.random() - 0.5); for (const i of M.on) { this.logs[i] = []; this.tapes[i] = null; }
    this.men = M.players.map((p, i) => (M.on.includes(i) ? { p: newSleigh(at.indexOf(i), at.length), m: mind(), sack: newSack(), here: !!p.bot, heard: Date.now(), at: -1e9, left: -1e9, back: -1e9, tape: [] } : null));
    this.goAt = Date.now() + COUNT; this.phase = 'grid'; this.lined = Date.now(); this.held = false; this.told = 0; this.busy = new Set(this.demo ? [] : M.on.map((i) => M.players[i]).filter((p) => !p.bot && this.present(p.id)).map((p) => p.id));
    if (!quiet) { this.send({ ...this.word(), t }); this.save(); }
  }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  clock() { return Date.now() - this.goAt; }
  now() { return Math.floor((this.clock() * TPS) / 1000); }
  /** Everything about this moment. */
  word() {
    const at = this.now(); return { t: 'snap', game: 'drop', M: this.M, clock: this.clock(), s: this.goAt, men: this.men.map((k, i) => k && [i, ...pack(k.p, at, inSack(k.sack, at))]).filter(Boolean), here: this.men.map((k) => (k && k.here ? 1 : 0)), logs: this.logs, tapes: this.tapes.map((l, i) => (this.M.on.includes(i) ? null : l)), took: this.took, cold: this.cold, ready: [...this.ready], left: this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0 };
  }
  /** Always as a 'snap', also when it is all over: that is what brings a fresh page into the game. */
  catchUp(link) { link.send(this.word()); }

  // ---------- what the phones say ----------
  hear(id, m, link) {
    const M = this.M; if (!M || m.n !== M.n) return; const i = M.players.findIndex((p) => p.id === id);
    if (m.t === 'ready' && M.phase === 'card') { this.ready.add(id); this.send({ t: 'ready', n: M.n, ids: [...this.ready] }); return; }
    if (m.t === 'here') { if (this.busy.delete(id) && this.phase === 'grid' && this.clock() > -HOLD) { this.goAt = Date.now() + HOLD; this.tellTime(); } return; }
    const k = this.men[i]; if (!k || (this.phase !== 'play' && this.phase !== 'grid')) return;
    if (m.t === 'pos' && sane(m.p)) { k.heard = Date.now(); if (k.here) { k.here = false; k.back = this.now() - 30; } if (m.p[0] >= k.at) { const at = this.now(); k.at = m.p[0] > at + 30 ? at : m.p[0]; /* a phone that far ahead has not heard yet that the clock was turned back */ unpack(k.p, m.p); k.sack = { n: Math.max(0, Math.min(5, m.p[4] | 0)), t: k.at }; } }
    else if (m.t === 'log') this.hearLog(i, m.l, link); else if (m.t === 'take') this.treat(i, m.id | 0, this.now());
  }
  /** What somebody says they dropped or bumped into. While the computer flew for them none of that happened, and then their phone should know. */
  hearLog(i, l, link) {
    if (!Array.isArray(l)) return; const k = this.men[i], log = this.logs[i], at = this.now(), good = [], said = (e) => log.some((q) => q[0] === e[0] && q[1] === e[1]); let bad = false;
    for (const e of l.slice(0, 40)) { if (!fair(this.S, e) || e[1] > at + 40 || (e[1] >= k.left && e[1] < (k.here ? 1e9 : k.back)) || (e[0] === DROP && log.some((q) => q[0] === DROP && q[1] !== e[1] && Math.abs(q[1] - e[1]) < 6)) || log.length > 160) { bad = true; continue; } if (!said(e)) { log.push(e); good.push(e); } }
    if (good.length) this.send({ t: 'log', n: this.M.n, i, l: good }); if (bad) { const w = { t: 'log', n: this.M.n, i, l: log, all: true }; if (link) link.send(w); else this.deliver(w); }
  }
  /** A balloon belongs to whoever is there first. Fresh presents are for everybody who touched it; the snow cloud is for one. */
  treat(i, id, at) {
    const t = this.S.treats[id], k = this.men[i]; if (!t || !k || this.phase !== 'play' || Math.abs(along(this.S, at) - t.x) > 26) return; if (t.k === 'sack') fill(k.sack, at); if (this.took.some((q) => q[0] === id)) return;
    this.took.push([id, i, at]); if (t.k === 'star') { this.logs[i].push([STAR, at]); this.cold = { i, till: at + FROZEN }; this.send({ t: 'log', n: this.M.n, i, l: [[STAR, at]] }); } this.send({ t: 'took', n: this.M.n, id, i, at, cold: t.k === 'star' ? this.cold : null });
  }

  // ---------- time goes by ----------
  tick() {
    const M = this.M; if (!M || this.phase === 'lobby' || this.phase === 'over') return; const now = Date.now(), gap = now - (this.beat || now); this.beat = now;
    // While this device itself stood still it could not hear anybody: that time is not their silence. (A page in the background still ticks once a second, so that does not count as standing still.)
    if (gap > 1200) for (const k of this.men) if (k) k.heard = Math.min(now, k.heard + gap);
    if (this.phase === 'card') { if ((this.nextAt && now >= this.nextAt) || this.everybody()) this.next(); return; }
    if (this.phase === 'grid') {
      const was = this.held; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || this.clock() > -HOLD); if (this.held) this.goAt = now + HOLD; if (this.held !== was || (this.clock() < -300 && now - this.told > 450)) this.tellTime();
      if (this.clock() >= 0) this.phase = M.phase = 'play';
    }
    // A device that was asleep does not make up for more than a few seconds: nobody saw them.
    const target = this.now(); if (target - this.ran > 4 * TPS) { this.goAt += ((target - this.ran - 6) * 1000) / TPS; for (const k of this.men) if (k) { k.heard = now; k.at = Math.min(k.at, this.now()); k.sack.t = Math.min(k.sack.t, k.at); } this.tellTime(); }
    for (const i of M.on) { const k = this.men[i]; if (!M.players[i].bot && !k.here && now - k.heard > (this.phase === 'play' ? SILENT : 2 * SILENT)) { k.here = true; k.left = this.now(); k.m = mind(); } }
    for (let to = Math.min(this.now(), LONG + AFTER); this.ran < to; ) this.step(++this.ran);
    this.tell(); if (this.ran >= LONG + AFTER) this.count();
  }
  tell() {
    const M = this.M, at = this.ran; if (this.fresh.size) { for (const [i, l] of this.fresh) this.send({ t: 'log', n: M.n, i, l }); this.fresh.clear(); }
    const m = { t: 'men', n: M.n, at: this.clock(), l: M.on.map((i) => { const k = this.men[i], t = k.here ? at : Math.max(k.at, -1e6); return [i, ...pack(k.p, t, inSack(k.sack, t))]; }) }; this.cast(m); this.deliver(m);
  }
  everybody() { const M = this.M, l = M.players.filter((p) => !p.bot && this.present(p.id)); return this.net ? l.length > 0 && l.every((p) => this.ready.has(p.id)) : this.ready.size > 0; }
  tellTime() { this.told = Date.now(); const M = this.M; this.send({ t: 'go', n: M.n, clock: this.clock(), s: this.goAt, w: this.held ? M.players.map((p, i) => (this.busy.has(p.id) ? i : -1)).filter((i) => i >= 0) : null }); }
  /** One tick for everybody who is flown here. */
  step(at) {
    const M = this.M, S = this.S; for (const i of M.on) {
      const k = this.men[i], q = M.players[i]; if (k.here) {
        const sk = SKILL[q.bot || 'normal'], sack = inSack(k.sack, at), w = steer(k.p, k.m, S, at, sk, { sack, shut: at < 1 || at > LONG || (this.cold && this.cold.i !== i && at < this.cold.till), boost: q.boost, treats: S.treats.filter((t) => !this.took.some((o) => o[0] === t.i)) }); k.p.tx = w.x; k.p.ty += Math.max(-0.45, Math.min(0.45, w.y - k.p.ty));
        const e = fly(k.p, S, at, !!q.assist); if (e && e.k === 'crow') take(k.sack, at); else if (e && e.k && at > 0 && at <= LONG) this.note(i, [BUMP, at]);
        if (w.drop && at > 0 && at <= LONG && k.p.dizzy <= at && take(k.sack, at)) this.note(i, [DROP, at, r2(along(S, at) + k.p.x + TAIL), r2(k.p.y - LOW)]);
        for (const t of S.treats) if (Math.abs(along(S, at) + k.p.x - t.x) < REACH && Math.abs(k.p.y - t.y) < REACH && !this.took.some((o) => o[0] === t.i)) this.treat(i, t.i, at);
      }
      if (M.groups.length > 1 && at >= 0 && at % FRAME === 0) k.tape.push(r2(k.p.x), r2(k.p.y));
    }
  }
  note(i, e) { this.logs[i].push(e); if (!this.fresh.has(i)) this.fresh.set(i, []); this.fresh.get(i).push(e); }

  // ---------- counting ----------
  wides() { return this.M.players.map((p) => wider(p.boost)); }
  count() {
    const M = this.M, T = tally(this.S, this.logs, this.wides()), last = M.h + 1 >= M.groups.length, flown = M.groups.slice(0, M.h + 1).flat(); for (const i of M.on) this.tapes[i] = this.men[i].tape;
    flown.forEach((i) => { M.got[i] = T[i].sum; }); if (last) { const most = Math.max(...M.got); M.players.forEach((_, i) => { M.scores[i] += M.got[i]; M.hits[i] += T[i].hits; M.firsts[i] += T[i].firsts; M.best[i] = Math.max(M.best[i], T[i].best); if (M.got[i] === most && most > 0) M.wins[i]++; }); }
    M.last = { flown, all: last, hits: T.map((q) => q.hits), best: T.map((q) => q.best), firsts: T.map((q) => q.firsts) }; M.over = last && M.r + 1 >= M.flights; M.phase = this.phase = 'card'; this.ready.clear(); this.nextAt = this.net || this.demo ? Date.now() + (this.demo ? 2500 : LOOK) : 0;
    if (M.over) { M.phase = this.phase = 'over'; this.send({ ...this.word(), t: 'over' }); this.save(); this.settle({ rows: this.rows(), star: this.star() }); } else { this.send({ ...this.word(), t: 'card' }); this.save(); }
  }
  next() { const M = this.M; if (++M.h >= M.groups.length) { M.h = 0; M.r++; } this.line(); }
  rows() { const M = this.M; return M.players.map((p, i) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key: M.scores[i] })).sort((a, b) => b.key - a.key); }
  /** Two extra points in the Family Cup for the longest series of the evening. */
  star() { const M = this.M, l = M.players.map((p, i) => ({ id: p.id, bot: p.bot, t: M.best[i] })).filter((q) => !q.bot && q.t > 1).sort((a, b) => b.t - a.t); return l.length ? { id: l[0].id, icon: '🎁' } : null; }

  // ---------- surviving a reload ----------
  keeps() { return this.M && { snap: { M: this.M, phase: this.phase, logs: this.logs, tapes: this.M.groups.length > 1 ? this.tapes : [], queue: this.queue } }; }
  /** A flight takes less than a minute. The one that was on when the host dropped out starts again. */
  restore({ snap }) {
    Object.assign(this, { M: snap.M, logs: snap.logs, tapes: snap.tapes || [], queue: snap.queue || [] }); const M = this.M; this.S = street(M.seed, M.r, M.air); while (this.tapes.length < M.players.length) this.tapes.push(null);
    if (snap.phase === 'over' || snap.phase === 'card') { this.phase = snap.phase; this.men = M.players.map((_, i) => (M.on.includes(i) ? { p: newSleigh(i, M.players.length), m: mind(), sack: newSack(), here: true, heard: 0, at: 0, left: 0, back: 0, tape: this.tapes[i] || [] } : null)); this.goAt = Date.now() - ((LONG + AFTER) * 1000) / TPS; this.ran = LONG + AFTER; this.nextAt = this.phase === 'card' && this.net ? Date.now() + 15000 : 0; return; }
    const got = M.got; this.line('snap', true); if (M.h) M.got = got; if (this.net) { this.goAt += 5000; this.lined += 5000; } // the others need a moment to find us again
  }
}
const r2 = (v) => Math.round(v * 100) / 100;
