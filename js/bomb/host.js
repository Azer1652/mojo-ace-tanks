// The referee of Bauble Bombers. How it hears every thumb, puts them on the film and tells everybody is the same as in sled bumping (js/sled/host.js);
// here is what is different: the boards, the settings, the elves, and what somebody who is out may throw.
import { SledHost } from '../sled/host.js';
import { Tape } from '../sled/tape.js';
import { BOARDS, RULES, TPS, BOX, WALL, board, places, fair } from './sim.js';
import { SKILL, wish, memory } from './bot.js';

export const THROW = 6 * TPS; // how often somebody who is out may throw a bauble

export class BombHost extends SledHost {
  static kind = 'bomb'; static least = 2; static beat = 33;
  static defaults = { waves: 3, board: 'random', bombSecs: 90, ghosts: 1 };
  static tops = BOARDS; static plain = 'square'; static icon = '💣'; static longest = 240 * TPS;

  plan() { return { rounds: this.set.waves, top: this.set.board }; }
  extra() { return { secs: this.set.bombSecs, ghosts: this.set.ghosts }; }
  make(M) { return board(M.top, M.on.length, M.seed, M.secs); }
  starts(L, n) { return places(L, n); }
  tape(L) { const M = this.M; return new Tape(L, M.spots, M.players.map((p) => ({ boost: p.boost, assist: p.assist })), 0, RULES); }
  fair(w) { return fair(w); }
  mind() { return memory(); }
  wish(i, S, k, level, t) { return wish(this.L, S, i, k.m, SKILL[this.rush ? 'easy' : level], t, Math.random, this.T.balls, this.M.players[i].assist); }
  tally(i, p) { this.M.hits[i] += p.open; }
  /** On the board x goes to the right and z to the bottom. */
  side(p) { const L = this.make(this.M); return { x: (L.W - 1) / 2 - p.x, z: (L.H - 1) / 2 - p.z }; }
  /** Whoever is out may throw a small bauble back onto the board, now and then. c: on which square. */
  lob(i, m) {
    const k = this.men[i], at = this.now(), L = this.L, S = this.T.base; if (!this.M.ghosts || this.phase !== 'play' || this.endAt || !S.s[i].fell || at < k.threw + THROW || !Number.isInteger(m.c) || m.c < 0 || m.c >= L.N || L.pillar[m.c]) return; k.threw = at;
    const b = { at, i, c: m.c }; this.T.roll(b); this.send({ t: 'ball', n: this.M.n, b });
  }
  /** An elf who is out throws one close to somebody. */
  bored(i, S) { const l = this.M.on.filter((j) => !S.s[j].fell); if (!l.length) return; const L = this.L, v = S.s[l[Math.floor(Math.random() * l.length)]], x = Math.round(v.x) + Math.floor(Math.random() * 5) - 2, z = Math.round(v.z) + Math.floor(Math.random() * 5) - 2, c = z * L.W + x; if (x < 0 || z < 0 || x >= L.W || z >= L.H || L.pillar[c] || S.c[c] === BOX || S.c[c] === WALL) return; this.lob(i, { c }); }
}
