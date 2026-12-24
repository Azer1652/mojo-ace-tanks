// The film of a fight that several devices are making together. Everybody works out
// the same fight from the same buttons. A button that comes in late is put in where it
// belongs, and the last moments are played again. So your own punch starts at once,
// and still nobody is a frame ahead of anybody else.
//
// A button is [tick, who, what, number, by]: who is 0, 1 or, for the crowd, -1.
import { copy, run } from './sim.js';

const order = (a, b) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3];
const name = (e) => `${e.k} ${e.e} ${e.w} ${e.a || e.trick || e.n || ''}`;

export class Reel {
  /** F: a fight in which nothing will change any more up to its tick. q: buttons after that. */
  constructor(F, q = []) { this.sure = copy(F); this.q = q.map((e) => e.slice()).sort(order); this.guess = new Set(); this.ev = []; this.shown = new Map(); this.rewind(); }
  rewind() { this.F = copy(this.sure); this.used = 0; this.again = false; } // used: how many of q are in F
  /** Puts in a button. guess: it was pressed here, and the referee has not said yet when it counts. → the button as it was put in */
  add(e, guess) {
    e = e.slice(); if (e[0] <= this.sure.k) e[0] = this.sure.k + 1;
    const had = this.q.findIndex((o) => o[1] === e[1] && o[3] === e[3]);
    if (had >= 0) { const o = this.q[had]; this.guess.delete(o); if (o[0] === e[0]) { if (guess) this.guess.add(o); return o; } this.q.splice(had, 1); if (had < this.used) this.again = true; }
    let i = this.q.length; while (i && order(e, this.q[i - 1]) < 0) i--;
    this.q.splice(i, 0, e); if (guess) this.guess.add(e); if (i < this.used || e[0] < this.F.k) this.again = true;
    return e;
  }
  /** The fight at tick k. */
  to(k) {
    if (this.again || k < this.F.k) this.rewind();
    const rest = this.q.slice(this.used); run(this.F, k, rest, this.ev); this.used = this.q.length - rest.length; return this.F;
  }
  /** Up to and including tick k everything is certain: no button from before that will turn up any more. */
  settle(k) {
    if (k <= this.sure.k) return this.sure;
    // A button of ours that the referee has not answered yet will count later than we thought.
    for (const e of this.guess) if (e[0] <= k) { e[0] = k + 1; this.again = true; }
    if (this.again) this.q.sort(order);
    const n = this.q.length; run(this.sure, k, this.q); this.used -= n - this.q.length; if (this.used < 0 || this.F.k < this.sure.k) this.again = true;
    return this.sure;
  }
  /** What has happened that has not been told before. Playing the last moments again tells nothing twice. */
  news() {
    const out = []; for (const e of this.ev) { const n = name(e); if (!this.shown.has(n)) { this.shown.set(n, e.k); out.push(e); } } this.ev = [];
    if (this.shown.size > 200) for (const [n, k] of this.shown) if (k < this.sure.k - 60) this.shown.delete(n);
    return out;
  }
}
/** A number for the whole state of a fight. Two devices with the same number have the same fight. */
export function print(F) { const s = JSON.stringify(F); let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; }
