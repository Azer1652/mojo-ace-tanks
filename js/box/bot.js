// The elves in the ring. They only know what anyone can see, and see it a little late.
import { MOVES, GUARD, sees, wind, paused } from './sim.js';

/** late: ticks before they notice something. nerve: how often they do the right thing about it. rest: ticks between two ideas. taps: how fast they wriggle, per second.
    learn: how much they mind what the other keeps doing. */
const LEVELS = {
  easy: { late: 24, nerve: 0.35, rest: [34, 95], taps: 4.4, sly: 0.35, rash: 0.12, learn: 0.25 },
  normal: { late: 16, nerve: 0.5, rest: [24, 72], taps: 5.2, sly: 0.55, rash: 0.05, learn: 0.55 },
  hard: { late: 7, nerve: 0.8, rest: [9, 34], taps: 6.6, sly: 0.85, rash: 0, learn: 1 },
};
export const newMind = (level) => ({ level: LEVELS[level] ? level : 'normal', at: 30, let: 0, tap: 0, seen: '', met: '', jabs: 0, guards: 0 });

/** What fighter w presses at this tick: a list of buttons. m: their mind. R: a dice of its own, so that the fight's is left alone. */
export function think(F, w, m, R = Math.random) {
  const L = LEVELS[m.level], f = F.men[w], o = F.men[1 - w], out = [], k = F.k, go = (a) => { if (f.hold) { out.push('free'); m.let = 0; } out.push(a); };
  if (F.over) return out;
  if (f.act === 'down' || f.act === 'tied') { if (k >= m.tap) { m.tap = k + (60 / L.taps) * (0.6 + R() * 0.8); out.push('tap'); } return out; }
  if (f.hold && (k >= m.let || paused(F))) { out.push('free'); m.let = 0; } if (paused(F) || (f.act !== 'idle' && f.act !== 'block')) return out;
  const act = o.act + ':' + (k - o.t), t = o.t; // what they do now, and since when
  if (act !== m.met) { m.met = act; if (MOVES[o.act]) { m.jabs = o.act === 'jab' ? Math.min(5, m.jabs + 1) : 0; m.guards = 0; } else if (o.act === 'block') m.guards = Math.min(5, m.guards + 1); } // the same again and again?
  if (t >= L.late && act !== m.seen) { // something new to react to, once
    m.seen = act; const good = R() < L.nerve;
    if (good && o.act === 'open') { go('jab'); return rest(); }
    if (good && (o.act === 'wallop' || o.act === 'dirty') && wind(o) - t > MOVES.jab.wind + 4) { go('jab'); return rest(); }
    if (good && o.act === 'jab' && wind(o) - t > GUARD + 1 && !f.hold && !f.sneeze) { out.push('block'); m.let = k + 24; return rest(); }
    if (good && o.act === 'block') { go('wallop'); return rest(); }
    if (good && (o.act === 'tied' || o.act === 'slap' || o.act === 'achoo')) { go('wallop'); return rest(); }
  }
  if (k < m.at) return out;
  if (F.dirt && f.trick && (sees(F) ? R() < L.rash * 0.25 : F.ref.s === 'away' && R() < L.sly)) { go('dirty'); return rest(); }
  const r = R(), tired = f.air < 30, wise = R() < L.learn;
  if (wise && m.jabs > 2 && !f.hold && !f.sneeze && r < 0.75) { out.push('block'); m.let = k + 26 + Math.floor(R() * 26); return rest(); } if (wise && m.guards > 1 && !tired && r < 0.7) { go('wallop'); return rest(); }
  if (tired ? r < 0.2 : r < 0.5) go('jab'); else if (!tired && r < 0.72) go('wallop'); else if (r < 0.9 && !f.hold && !f.sneeze) { out.push('block'); m.let = k + 18 + Math.floor(R() * 34); }
  return rest();
  function rest() { m.at = k + L.rest[0] + Math.floor(R() * (L.rest[1] - L.rest[0])); return out; }
}
