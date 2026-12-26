// The referee of thin ice. Every phone moves its own people and says where they are and what they stepped on. This decides which
// tiles fall and when, drives the elves and whoever dropped out, hands out what lies on the ice, and counts.
import { Room } from '../room.js';
import { LAKES, lake, places, newRunner, run, nudge, careful, holds, pack, unpack, sane, under, WHOLE, TPS, COCOA, LIGHT } from './sim.js';
import { SKILL, wish, memory } from './bot.js';

const COUNT = 5200, HOLD = 4000, PATIENCE = 12000; // the countdown; a phone that is still building waits here; but not for ever
const SILENT = 1500, LOOK = 9000; // when the computer takes over somebody who is not heard of; how long the scores stay on the screen
const MELT = 55 * TPS, AWAY = 36, THROW = 150; // when the ice starts to melt by itself; how long a snowball flies; how often one may throw
export const GIFTS = ['cocoa', 'feather', 'frost'], NEAR = 0.95; // what lies on the ice; and how close you have to be to get it
const range = (n) => Array.from({ length: n }, (_, i) => i);

/** Who plays when. On one phone there is room for four at a time; elves are divided over the groups. */
export function groups(players, one, turn = 0) {
  const men = range(players.length).filter((i) => !players[i].bot), elves = range(players.length).filter((i) => players[i].bot); if (!one || men.length <= 4) return [range(players.length)];
  const n = Math.ceil(men.length / 4), out = range(n).map(() => []), go = men.map((_, k) => men[(k * (turn % 2 ? men.length - 1 : 1) + turn) % men.length]); go.forEach((i, k) => out[k % n].push(i)); elves.forEach((i, k) => out[(k + turn) % n].push(i)); return out.map((l) => l.sort((a, b) => a - b));
}
/** Points for a round: one for everybody who fell in before you. wet: per person the tick, Infinity for whoever never did. */
export const points = (on, wet) => on.map((i) => on.filter((j) => wet[j] < wet[i] - 2).length);

export class IceHost extends Room {
  static kind = 'ice'; static least = 2; static beat = 50;
  static defaults = { rounds: 5, hold: 42, lake: 'random' };

  setUp() { this.M = null; this.men = []; this.gone = []; this.gifts = []; this.ran = 0; this.endAt = this.nextAt = 0; this.dirty = new Set(); this.ready = new Set(); this.busy = new Set(); this.early = []; }

  // ---------- a match ----------
  start() {
    if (this.roster.length < 2) return; this.openCup();
    this.M = { id: Math.floor(Math.random() * 2 ** 31), go: 0, players: this.roster.map((r) => this.seat(r)), rounds: this.set.rounds, hold: this.set.hold, r: 0, h: 0, lake: '', on: [], spots: [], scores: this.roster.map(() => 0), wins: this.roster.map(() => 0), time: this.roster.map(() => 0), hops: this.roster.map(() => 0), last: null, phase: 'grid' };
    this.lakes = []; this.lobby(); this.line('start');
  }
  seat(r) { return { id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist }; }
  late(r) { const M = this.M; if (M && !M.players.some((p) => p.id === r.id)) (this.queue = this.queue || []).push(r.id); }
  /** Everybody onto fresh ice. */
  line(t = 'snap', quiet = false) {
    const M = this.M; if (!M.h) { for (const id of this.queue || []) { const r = this.roster.find((q) => q.id === id); if (!r || M.players.some((p) => p.id === id) || M.players.length >= 8) continue; const low = Math.min(...M.scores); M.players.push(this.seat(r)); M.scores.push(low); M.wins.push(0); M.time.push(0); M.hops.push(0); } this.queue = []; M.groups = groups(M.players, !this.net, M.r); M.got = M.players.map(() => 0); }
    // Every lake once before one comes back.
    if (!M.h) { if (LAKES[this.set.lake]) M.lake = this.set.lake; else { this.lakes = this.lakes || []; if (!this.lakes.length) { this.lakes = Object.keys(LAKES).sort(() => Math.random() - 0.5); if (this.lakes[0] === M.lake) this.lakes.push(this.lakes.shift()); } M.lake = this.lakes.shift(); } }
    M.on = M.groups[M.h]; M.phase = 'grid'; M.go++; M.n = M.id + '.' + M.go; const L = (this.L = lake(M.lake, M.on.length)), at = places(L, M.on.length, M.go), mix = M.on.slice().sort(() => Math.random() - 0.5); M.spots = M.players.map((_, i) => (M.on.includes(i) ? at[mix.indexOf(i)] : -1));
    this.gone = L.tiles.map(() => WHOLE); this.gifts = []; this.born = 0; this.dirty.clear(); this.early = []; this.ran = 0; this.endAt = this.nextAt = 0; this.ready.clear();
    this.men = M.players.map((p, i) => (M.spots[i] < 0 ? null : { p: newRunner(L, M.spots[i]), m: memory(), here: !!p.bot, heard: Date.now(), wet: 0, threw: -THROW, put: 0 }));
    this.goAt = Date.now() + COUNT; this.phase = 'grid'; this.lined = Date.now(); this.held = false; this.told = 0; this.busy = new Set(this.demo ? [] : M.on.map((i) => M.players[i]).filter((p) => !p.bot && this.present(p.id)).map((p) => p.id));
    if (!quiet) { this.send({ ...this.word(), t }); this.save(); }
  }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  clock() { return Date.now() - this.goAt; }
  now() { return Math.floor((this.clock() * TPS) / 1000); }
  /** Everything about this moment. */
  word() {
    const ice = []; this.gone.forEach((g, i) => { if (g !== WHOLE) ice.push(i, g); }); const at = this.now();
    return { t: 'snap', game: 'ice', M: this.M, clock: this.clock(), s: this.goAt, ice, men: this.men.map((k, i) => k && [i, ...pack(k.p, at)]).filter(Boolean), here: this.men.map((k) => (k && k.here ? 1 : 0)), wet: this.men.map((k) => (k ? k.wet : 0)), gifts: this.gifts, ready: [...this.ready], left: this.nextAt ? Math.max(0, this.nextAt - Date.now()) : 0, melt: this.ran > MELT };
  }
  catchUp(link) { link.send(this.word()); } // always a snap: a page that has just been opened shows nothing before it had one

  // ---------- what the phones say ----------
  hear(id, m, link) {
    const M = this.M; if (!M || m.n !== M.n) return; const i = M.players.findIndex((p) => p.id === id);
    if (m.t === 'ready' && M.phase === 'card') { this.ready.add(id); this.send({ t: 'ready', n: M.n, ids: [...this.ready] }); return; }
    if (m.t === 'here') { if (this.busy.delete(id) && this.phase === 'grid' && this.clock() > -HOLD) { this.goAt = Date.now() + HOLD; this.tellTime(); } return; }
    const k = this.men[i], at = this.now(); if (!k) return;
    if (m.t === 'ball' && this.phase === 'play' && k.wet) return this.lob(i, m.tile | 0, at);
    if (m.t === 'step') return this.steps(i, m.l, at); if (this.phase !== 'play' || k.wet) { if (m.t === 'pos' && this.phase === 'play') k.heard = Date.now(); return; }
    if (m.t === 'pos' && sane(m.p)) {
      // The computer may have run on for them. Then the phone has to come to us, not the other way round.
      if (k.here && Date.now() - k.heard > SILENT && (Math.hypot(m.p[1] - k.p.x, m.p[2] - k.p.z) > 2.5 || m.p[7] !== k.p.f)) { if (Date.now() - k.put > 1000) { k.put = Date.now(); const w = this.word(); if (link) link.send(w); else this.deliver(w); } return; }
      k.here = false; k.heard = Date.now(); if (m.p[0] >= (k.at || 0)) { k.at = m.p[0] > at + 30 ? at : m.p[0]; /* a phone that far ahead has not heard yet that the clock was turned back */ unpack(k.p, m.p); }
    } else if (k.here) return;
    else if (m.t === 'wet') this.sink(i, Math.max(at - 60, Math.min(at, m.at | 0)));
    else if (m.t === 'take') this.take(i, m.id, at);
  }
  /** Tiles that somebody says they stepped on. A clock that is a little ahead of ours may say so just before we start. */
  steps(i, l, at) {
    if (!Array.isArray(l)) return; const k = this.men[i]; if (this.phase === 'grid') { if (this.early.length < 60) this.early.push([i, l]); return; } if (this.phase !== 'play') return;
    for (const q of l.slice(0, 12)) { if (!Array.isArray(q) || !this.gone[q[0] | 0]) continue; if (k.wet || k.here) this.dirty.add(q[0] | 0); /* they were in the water, or the computer ran for them: this never happened, and their phone should know that */ else this.touch(q[0] | 0, Math.max(at - 60, Math.min(at + 6, q[1] | 0)), this.M.players[i].boost); }
  }
  /** Somebody touched a tile. */
  touch(i, at, boost = 0, soon = 0) { if (this.gone[i] !== WHOLE) return; this.gone[i] = Math.max(this.now() + 9, at + (soon || holds(this.M.hold, at, boost))); this.dirty.add(i); }
  take(i, id, at) {
    const g = this.gifts.find((q) => q.id === id), k = this.men[i]; if (!g || !k || k.wet) return; this.gifts = this.gifts.filter((q) => q !== g); this.send({ t: 'took', n: this.M.n, id, i, kind: g.kind, at });
    if (g.kind === 'cocoa') k.p.fast = at + COCOA; else if (g.kind === 'feather') k.p.light = at + LIGHT; else this.freeze(g.tile);
  }
  /** Two rings of fresh ice, holes and all. */
  freeze(tile) { const L = this.L, t = L.tiles[tile]; L.tiles.forEach((q, i) => { if (q.f === t.f && Math.max(Math.abs(q.q - t.q), Math.abs(q.r - t.r), Math.abs(q.q + q.r - t.q - t.r)) <= 2 && this.gone[i] !== WHOLE) { this.gone[i] = WHOLE; this.dirty.add(i); } }); }
  /** Whoever is out may throw a snowball at the ice, now and then. */
  lob(i, tile, at) { const k = this.men[i]; if (at < k.threw + THROW || this.gone[tile] !== WHOLE) return; k.threw = at; this.touch(tile, at, 0, AWAY + Math.round(this.M.hold * 0.8)); this.send({ t: 'ball', n: this.M.n, i, tile, at }); }
  sink(i, at) {
    const M = this.M, k = this.men[i]; if (k.wet) return; k.wet = Math.max(1, at); k.p.wet = k.wet; const left = M.on.filter((j) => !this.men[j].wet).length; this.send({ t: 'wet', n: M.n, i, at: k.wet, left }); if (left <= 1 && !this.endAt) this.endAt = Date.now() + (left ? 1500 : 1900);
  }

  // ---------- time goes by ----------
  tick() {
    const M = this.M; if (!M || this.phase === 'lobby' || this.phase === 'over') return; const now = Date.now(), gap = now - (this.ticked || now); this.ticked = now;
    if (gap > 1200) for (const k of this.men) if (k) k.heard = Math.min(now, k.heard + gap); // this device stood still itself: that is not their silence
    if (this.phase === 'card') { if (this.nextAt ? now >= this.nextAt || this.everybody() : this.everybody()) this.next(); return; }
    if (this.phase === 'grid') {
      const was = this.held; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || this.clock() > -HOLD); if (this.held) this.goAt = now + HOLD; if (this.held !== was || (this.clock() < -300 && now - this.told > 450)) this.tellTime();
      if (this.clock() < 0) return; this.phase = M.phase = 'play'; for (const k of this.men) if (k) k.heard = Math.max(k.heard, now); for (const [i, l] of this.early.splice(0)) this.steps(i, l, 0);
    }
    // A device that was asleep does not make up for more than a few seconds: nobody saw them.
    const target = this.now(); if (target - this.ran > 4 * TPS) { this.goAt += ((target - this.ran - 6) * 1000) / TPS; for (const k of this.men) if (k) { k.heard = now; k.at = Math.min(k.at || 0, this.now()); } this.tellTime(); }
    for (const i of M.on) { const k = this.men[i]; if (!M.players[i].bot && !k.here && !k.wet && now - k.heard > SILENT) k.here = true; }
    for (let to = this.now(); this.ran < to; ) this.step(++this.ran);
    this.tell(); if (this.endAt && now >= this.endAt) return this.count();
    // Nobody but elves left? Then nobody has to sit and watch until the end.
    const men = M.on.filter((i) => !M.players[i].bot); if (!this.demo && !this.endAt && men.length && men.every((i) => this.men[i].wet) && this.ran > Math.max(...men.map((i) => this.men[i].wet)) + 5 * TPS) this.hurry();
  }
  tell() {
    const M = this.M, at = this.ran; if (this.dirty.size) { const l = []; for (const i of this.dirty) l.push(i, this.gone[i]); this.dirty.clear(); this.send({ t: 'ice', n: M.n, l }); }
    const m = { t: 'men', n: M.n, at: this.clock(), l: M.on.filter((i) => !this.men[i].wet).map((i) => [i, ...pack(this.men[i].p, this.men[i].here ? at : this.men[i].at || at)]) }; this.cast(m); this.deliver(m);
  }
  hurry() { for (let k = 0; k < 90 * TPS && this.M.on.filter((i) => !this.men[i].wet).length > 1; k++) this.step(++this.ran, true); this.dirty.clear(); this.endAt = Date.now(); this.quiet = false; }
  everybody() { const M = this.M, l = M.players.filter((p) => !p.bot && this.present(p.id)); return this.net ? l.length > 0 && l.every((p) => this.ready.has(p.id)) : this.ready.size > 0; }
  tellTime() { this.told = Date.now(); const M = this.M; this.send({ t: 'go', n: M.n, clock: this.clock(), s: this.goAt, w: this.held ? M.players.map((p, i) => (this.busy.has(p.id) ? i : -1)).filter((i) => i >= 0) : null }); }
  /** One tick for everybody who is driven here, and for the lake. */
  step(at, quiet) {
    const M = this.M, L = this.L, all = M.on.map((i) => this.men[i].p);
    for (const i of M.on) {
      const k = this.men[i], p = M.players[i]; if (k.wet) { if (p.bot && !quiet && at > k.threw + THROW * 2.4 && at > k.wet + 200 && Math.random() < 0.004) this.bored(i, at); continue; } if (!k.here) continue;
      const sk = SKILL[p.bot || 'normal']; let w = wish(k.p, k.m, L, this.gone, at, all, sk, this.gifts); if (!p.bot && p.assist) w = careful(k.p, w, L, this.gone, at);
      const ev = run(k.p, w, L, this.gone, at); nudge(k.p, all); if (k.p.tile >= 0 && !(k.p.light > at)) { if (quiet) { if (this.gone[k.p.tile] === WHOLE) this.gone[k.p.tile] = at + holds(M.hold, at, p.boost); } else this.touch(k.p.tile, at, p.boost); }
      if (ev.includes('splash')) { if (quiet) k.wet = at; else this.sink(i, at); continue; }
      const g = this.gifts.find((q) => k.p.on && L.tiles[q.tile].f === k.p.f && Math.hypot(L.tiles[q.tile].x - k.p.x, L.tiles[q.tile].z - k.p.z) < NEAR); if (g && !quiet) this.take(i, g.id, at);
    }
    if (at >= MELT && at % 6 === 0) this.melt(at, quiet); if (!quiet) this.presents(at);
  }
  /** It cannot go on for ever: after a while the ice melts from the outside in. */
  melt(at, quiet) {
    if (!this.warm || this.warm.n !== this.M.n) { const L = this.L, l = L.tiles.map((t, i) => [Math.hypot(t.x - L.cx, t.z - L.cz) + (i % 5) * 0.25, i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i); this.warm = { n: this.M.n, l, step: Math.max(1, Math.ceil(l.length / (28 * 10))) }; if (!quiet) this.send({ t: 'melt', n: this.M.n }); }
    for (let k = 0; k < this.warm.step; k++) while (this.warm.l.length) { const i = this.warm.l.pop(); if (this.gone[i] === WHOLE) { this.gone[i] = at + 48; this.dirty.add(i); break; } }
  }
  presents(at) {
    const gone = this.gifts.filter((g) => this.gone[g.tile] <= at || g.till < at); if (gone.length) { this.gifts = this.gifts.filter((g) => !gone.includes(g)); for (const g of gone) this.send({ t: 'took', n: this.M.n, id: g.id, i: -1, kind: g.kind, at }); }
    if (at < 5 * TPS || at % (6 * TPS) || this.gifts.length > 1) return; const L = this.L, floors = this.M.on.map((i) => this.men[i]).filter((k) => !k.wet).map((k) => k.p.f), f = floors[Math.floor(Math.random() * floors.length)]; if (f === undefined) return;
    const free = L.tiles.map((_, i) => i).filter((i) => L.tiles[i].f === f && this.gone[i] === WHOLE && !this.M.on.some((j) => !this.men[j].wet && Math.hypot(this.men[j].p.x - L.tiles[i].x, this.men[j].p.z - L.tiles[i].z) < 2.4)); if (!free.length) return;
    const g = { id: ++this.born, kind: GIFTS[Math.floor(Math.random() * 3)], tile: free[Math.floor(Math.random() * free.length)], at, till: at + 11 * TPS }; this.gifts.push(g); this.send({ t: 'gift', n: this.M.n, g });
  }
  bored(i, at) { const M = this.M, L = this.L, l = M.on.map((j) => this.men[j]).filter((k) => !k.wet); if (!l.length) return; const v = l[Math.floor(Math.random() * l.length)].p, a = Math.random() * 6.3, t = under(L, v.f, v.x + Math.sin(a) * 2.6, v.z + Math.cos(a) * 2.6); if (t >= 0) this.lob(i, t, at); }

  // ---------- counting ----------
  count() {
    const M = this.M, wet = this.men.map((k) => (k ? k.wet || Infinity : 0)), got = points(M.on, wet), most = Math.max(...got);
    M.on.forEach((i, k) => { M.got[i] = got[k]; M.scores[i] += got[k]; if (got[k] === most && most > 0) M.wins[i]++; M.time[i] += Math.min(this.ran, this.men[i].wet || this.ran); M.hops[i] += this.men[i].p.hops; });
    M.last = { on: M.on.slice(), order: M.on.slice().sort((a, b) => wet[b] - wet[a]), wet: wet.map((w) => (w === Infinity ? 0 : w)) }; M.over = M.h + 1 >= M.groups.length && M.r + 1 >= M.rounds; M.phase = this.phase = 'card'; this.ready.clear(); this.endAt = 0; this.nextAt = this.net || this.demo ? Date.now() + (this.demo ? 2500 : LOOK) : 0;
    if (M.over) { M.phase = this.phase = 'over'; this.send({ ...this.word(), t: 'over' }); this.save(); this.settle({ rows: this.rows(), star: this.star() }); } else { this.send({ ...this.word(), t: 'card' }); this.save(); }
  }
  next() { const M = this.M; if (++M.h >= M.groups.length) { M.h = 0; M.r++; } this.line(); }
  rows() { const M = this.M; return M.players.map((p, i) => ({ id: p.id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key: M.scores[i] })).sort((a, b) => b.key - a.key); }
  /** Two extra points in the Family Cup for whoever stood on the ice the longest, all rounds together. */
  star() { const M = this.M, l = M.players.map((p, i) => ({ id: p.id, bot: p.bot, t: M.time[i] })).filter((q) => !q.bot && q.t > 0).sort((a, b) => b.t - a.t); return l.length ? { id: l[0].id, icon: '🧊' } : null; }

  // ---------- surviving a reload ----------
  keeps() { return this.M && { snap: { M: this.M, phase: this.phase, lakes: this.lakes, queue: this.queue } }; }
  /** A round takes less than a minute. The one that was on when the host dropped out starts again. */
  restore({ snap }) {
    Object.assign(this, { M: snap.M, lakes: snap.lakes || [], queue: snap.queue || [] }); const M = this.M; this.L = lake(M.lake, M.on.length); this.gone = this.L.tiles.map(() => WHOLE);
    if (snap.phase === 'over' || snap.phase === 'card') { this.phase = snap.phase; this.men = M.players.map((_, i) => (M.on.includes(i) ? { p: newRunner(this.L, M.spots[i]), m: memory(), here: true, heard: 0, wet: M.last.wet[i] || 0, threw: -THROW, put: 0 } : null)); this.goAt = Date.now() - 60000; this.nextAt = this.phase === 'card' && this.net ? Date.now() + 15000 : 0; return; }
    const keep = M.lake; if (!M.h) { this.lakes.unshift(keep); M.lake = ''; } this.line('snap', true); if (this.net) { this.goAt += 5000; this.lined += 5000; } // the others need a moment to find us again
  }
}
