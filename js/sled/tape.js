// How everybody can bump into everybody at once, and see the same. The round is a film that every device makes for itself from the thumbs of
// all players. The referee sends the last picture that is certain (a third of a second old) and all thumbs since; from there every device
// winds forward to now, with its own thumb at once and those of the others as they were last heard of. If a thumb turns out to have
// moved, the film is made again from where it was wrong, which takes a fraction of a millisecond, and what you see glides to the right place.
// It does not care which game it shows: the rules come along with it. Sled bumping and Bauble Bombers (js/bomb/) use it.
import { TPS, DASH, step, newRound, copy, pack, unpack } from './sim.js';

export const SURE = 18; // how many ticks back a picture is certain: thumbs that come in later than that count from then on
export const AHEAD = 110; // when nothing is heard for so many ticks, the picture stands still
const PAST = 160, TICK = 1000 / TPS; // how many pictures are kept to look back at
const SLED = { step, newRound, copy, pack, unpack, leap: 8 }; // leap: whoever turns out to be further away than this goes there at once

/** The film of one round. The referee has one, and so has every phone. */
export class Tape {
  constructor(L, spots, men, slip, rules = SLED) { const blank = () => rules.newRound(spots, L, men); Object.assign(this, { L, men, slip, R: rules, n: spots.length, base: blank(), now: blank(), was: blank(), ins: spots.map(() => []), balls: [], stale: false, past: [], seen: 0 }); this.thumbs = (i, t) => this.at(i, t); this.keep(this.now); }
  /** The thumb of player i at tick t. The last change before it counts; a dash only counts on its own tick. */
  at(i, t) { const l = this.ins[i]; for (let k = l.length - 1; k >= 0; k--) if (l[k][0] <= t) return l[k][0] === t ? l[k][1] : l[k][1] & (DASH - 1); return this.base.s[i] ? this.base.s[i].w : 0; }
  /** A change of thumb, at tick t. */
  put(i, t, w) { const l = this.ins[i]; let k = l.length; while (k && l[k - 1][0] > t) k--; if (k && l[k - 1][0] === t) { if (l[k - 1][1] === w) return; l[k - 1][1] = w | (l[k - 1][1] & DASH); } else l.splice(k, 0, [t, w]); if (t <= this.now.t) this.stale = true; }
  roll(b) { if (this.balls.some((q) => q.at === b.at && q.i === b.i)) return; this.balls.push(b); if (this.balls.length > 12) this.balls.shift(); if (b.at <= this.now.t) this.stale = true; }
  /** Winds on to tick t, and starts again from what is certain if something has changed. ev gets what happens on the way. */
  to(t, ev) { const { copy, step } = this.R; if (this.stale || t < this.now.t) { copy(this.base, this.now); this.stale = false; } while (this.now.t < t) { if (this.now.t === t - 1) copy(this.now, this.was); step(this.L, this.now, this.thumbs, this.men, this.balls, this.slip, ev); this.keep(this.now); } if (this.was.t !== t - 1) copy(this.now, this.was); return this.now; }
  /** Everything up to tick t is certain from now on. */
  settle(t, ev) { while (this.base.t < t) this.R.step(this.L, this.base, this.thumbs, this.men, this.balls, this.slip, ev); for (const l of this.ins) { let k = 0; while (k < l.length && l[k][0] <= this.base.t) k++; if (k) l.splice(0, k); } }
  keep(S) { const k = S.t % PAST, l = this.past[k] || (this.past[k] = { t: -1, p: new Float32Array(this.n * 4) }); l.t = S.t; for (let i = 0; i < this.n; i++) { const p = S.s[i]; if (p) { l.p[i * 4] = p.x; l.p[i * 4 + 1] = p.z; l.p[i * 4 + 2] = p.vx || 0; l.p[i * 4 + 3] = p.vz || 0; } } }
  back(t) { const l = this.past[((t % PAST) + PAST) % PAST]; return l && l.t === t ? l.p : null; }
  /** For the way over the network: the certain picture, and per player the thumbs since, counted from there. */
  say() { return { b: this.R.pack(this.base), h: this.ins.map((l) => l.flatMap(([t, w]) => [t - this.base.t, w])) }; }
}

/** The film on a phone: with a clock that finds out what time it is with the referee, and with soft corrections. own: which players sit here. */
export class Phone {
  constructor(tape, own, { clock, at }) { Object.assign(this, { T: tape, own, t0: at - clock, down: [], late: [], gone: 0, lag: 0, off: tape.base.s.map(() => ({ x: 0, z: 0 })), out: [], sent: own.map(() => 0), ran: tape.now.t, auto: 0, heard: at, fresh: -1, ev: [], drew: at, woke: 0, trust: 0 }); for (const i of own) this.out[i] = []; }
  /** What time it is with the referee, in ticks. */
  tick(at) { return (at - this.t0) / TICK; }
  /** The referee said `clock` (ms since the start), and that our thumbs come in `late` ticks after their time. Whoever compares the two ways knows how long one way takes. */
  time(clock, late, at) {
    const keep = (l, v) => { l.push(v); if (l.length > 24) l.shift(); }; this.heard = at; keep(this.down, at - this.t0 - clock); if (late !== null && late !== undefined) keep(this.late, late * TICK);
  }
  /** Puts the clock right, gently: a clock that jumps is seen, one that runs a little faster for a while is not. rush: nothing is moving yet. */
  sync(at, rush) {
    const dt = Math.min(200, at - (this.synced || at)); this.synced = at; if (!this.down.length) return; const best = (l) => Math.min(...l), d = best(this.down); let wrong = this.late.length ? (d - best(this.late)) / 2 : d; // above nought: we are ahead; the quickest message of the last ones is the best one
    const l = this.late.length ? best(this.late) + wrong : 0, most = (SURE - 5) * TICK; if (l > most) wrong -= l - most; // so far away that our thumbs would come too late: then live a little ahead
    if (Math.abs(wrong) < 1.5) return; const v = rush || Math.abs(wrong) > 1200 ? wrong : Math.sign(wrong) * Math.min(Math.abs(wrong), dt * Math.min(0.2, 0.02 + Math.abs(wrong) / 900)); this.t0 += v; for (const q of [this.down, this.late]) for (let k = 0; k < q.length; k++) q[k] += q === this.down ? -v : v;
  }
  /** Does an elf steer for player i, says the referee? If this phone has just woken up from standing still, that is old news: he will hear our thumbs any moment. */
  elf(i, at = this.drew) { return !!(this.auto & (1 << i)) && at > this.trust; }
  /** Our own thumb, from tick t on. */
  press(i, t, w) { const l = this.out[i], last = l.length ? l[l.length - 1][1] & (DASH - 1) : 0; if (w === last && w < DASH) return false; if (l.length && l[l.length - 1][0] === t) l[l.length - 1][1] = w | (l[l.length - 1][1] & DASH); else l.push([t, w]); while (l.length > 2 && l[0][0] < t - 60) l.shift(); if (!this.elf(i)) this.T.put(i, t, w); return true; }
  /** What the referee has to know: the changes of the last while, again and again, because some messages get lost. */
  word(i, t) { const l = this.out[i]; let k = l.length - 1; while (k > 0 && l[k - 1][0] > t - 26) k--; return l.slice(Math.max(0, k)); }
  /** News from the referee: what is certain, and everybody's thumbs since. */
  hear(m, at) {
    const T = this.T; if (m.b[0] < T.base.t || m.b[0] < this.fresh) return; this.fresh = m.b[0]; this.auto = m.a || 0; const shown = this.where(at); T.R.unpack(m.b, T.base); const b = T.base.t;
    m.h.forEach((l, i) => {
      if (!T.base.s[i]) return; const q = T.ins[i], own = this.own.includes(i), auto = !!(this.auto & (1 << i)), mine = own && !auto; q.length = 0;
      if (!mine) { const till = own && !this.elf(i, at) ? this.woke : Infinity; for (let k = 0; k < l.length; k += 2) if (b + l[k] < till) q.push([b + l[k], l[k + 1]]); if (till < Infinity) { let last = 0; for (const [t, w] of this.out[i]) if (t < till) last = w & (DASH - 1); T.put(i, till, last); for (const [t, w] of this.out[i]) if (t >= till) T.put(i, t, w); } return; }
      const o = this.out[i]; let last = 0; for (const [t, w] of o) if (t > b) q.push([t, w]); else last = w & (DASH - 1); if (last !== T.base.s[i].w) { if (q.length && q[0][0] === b + 1) return; q.unshift([b + 1, last]); } // it has not heard that yet, but it will
    });
    T.stale = true; T.to(Math.max(this.ran, b), this.ev); this.ran = T.now.t; this.mend(shown, at);
  }
  /** Where everybody is right now according to the film, without corrections. */
  where(at) { const n = this.T.now.s, w = this.T.was.s, f = this.part(at); return n.map((p, i) => p && { x: w[i].x + (p.x - w[i].x) * f, z: w[i].z + (p.z - w[i].z) * f }); }
  part(at) { return this.T.now.t ? Math.min(1, Math.max(0, this.tick(at) - this.T.now.t + 1)) : 1; }
  /** The film was wrong somewhere: what is on the screen stays where it is, and glides to the right place from there. */
  mend(shown, at) { const q = this.where(at); q.forEach((p, i) => { if (!p) return; const o = this.off[i]; o.x += shown[i].x - p.x; o.z += shown[i].z - p.z; const d = Math.hypot(o.x, o.z); if (d > this.T.R.leap) o.x = o.z = 0; }); }
  /** The round is over: this is how it ended. */
  close(b, at) { const T = this.T, shown = this.where(at); T.R.unpack(b, T.base); for (const l of T.ins) l.length = 0; T.R.copy(T.base, T.now); T.R.copy(T.base, T.was); T.stale = false; this.ran = T.now.t; this.ev.length = 0; this.mend(shown, at); }
  ease(dt) { const k = Math.exp(-dt * 11); for (const o of this.off) { o.x *= k; o.z *= k; if (Math.abs(o.x) + Math.abs(o.z) < 0.002) o.x = o.z = 0; } }
  /** The referee turned back the clock, because his device had stood still: what we have seen after tick t has not happened. Without this the picture would wait until the clock is there again, and our thumbs with it. */
  rewind(t) {
    const T = this.T; for (const i of this.own) { const l = this.out[i]; for (const q of [l, T.ins[i]]) while (q.length && q[q.length - 1][0] > t) q.pop(); if (!l.length) l.push([t, T.at(i, t) & (DASH - 1)]); }
    this.ran = t; this.woke = Math.min(this.woke, t); T.stale = true; T.to(t, this.ev);
  }
  /** Winds on to the picture after now. thumb(i, t, late): what our own people want at that tick, and whether that is one of the ticks we are only catching up with. What happens on the way ends up in this.ev, sometimes more than once. */
  run(at, thumb) {
    const T = this.T; let end = Math.floor(this.tick(at)) + 1; if (this.fresh >= 0) end = Math.min(end, this.fresh + AHEAD); const from = Math.max(end - 1, T.base.t); if (this.ran > end + 8 && this.ran > from) this.rewind(from);
    // Half a second or more without a picture: what our thumbs do now counts from now on, not from back then, and at once.
    const slept = at - this.drew > 500; this.drew = at; if (slept) { this.woke = end - 2; this.trust = at + 700; for (const i of this.own) if (this.auto & (1 << i)) { const l = this.out[i]; T.put(i, this.woke, l.length ? l[l.length - 1][1] & (DASH - 1) : 0); } }
    if (end > this.ran + 90) this.ran = end - 90; while (this.ran < end) { this.ran++; if (!slept || this.ran >= this.woke) for (const i of this.own) thumb(i, this.ran, end - this.ran > 3); } T.to(Math.max(this.ran, T.base.t), this.ev); return T.now;
  }
}
