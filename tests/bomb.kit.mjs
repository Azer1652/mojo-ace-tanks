// What the tests of Bauble Bombers need: virtual phones (from sled.kit.mjs), elves among themselves, and a referee on virtual time.
import { BombHost } from '../js/bomb/host.js';
import { Tape } from '../js/sled/tape.js';
import { BOARDS, RULES, TPS, DASH, board, places, newRound, step, left, points } from '../js/bomb/sim.js';
import { SKILL, wish, memory } from '../js/bomb/bot.js';
import { dice } from './sled.kit.mjs';

export { round, judge, pct, dice, standstill } from './sled.kit.mjs';
export const PHONES = { Host: BombHost, settings: (top) => ({ waves: 1, board: top }), mind: memory, wish: (F, i, m, level, k, rnd) => wish(F.T.L, F.T.now, i, m, SKILL[level], k, rnd, F.T.balls), tape: (M) => new Tape(board(M.top, M.on.length, M.seed, M.secs), M.spots, M.players.map((q) => ({ boost: q.boost, assist: q.assist })), 0, RULES) };
export const KEYS = Object.keys(BOARDS), plain = (n) => Array.from({ length: n }, () => ({ boost: 0, assist: false }));
/** Elves among themselves. lv: how good each of them is. */
export function battle(key, lv, seed, o = {}) {
  const L = board(key, lv.length, seed, o.secs || 90), rnd = dice(seed * 7 + 1), men = lv.map((_, i) => ({ boost: o.boost ? o.boost[i] : 0, assist: !!(o.assist && o.assist[i]) })), S = newRound(places(L, lv.length), L, men), ms = lv.map(memory), ev = [], w = lv.map(() => 0);
  while (left(S) > 1 && S.t < L.last + 5) { lv.forEach((k, i) => { w[i] = S.s[i].fell ? 0 : wish(L, S, i, ms[i], SKILL[k], S.t + 1, rnd, [], men[i].assist); }); step(L, S, (i) => w[i], men, [], 0, ev); } return { S, L, ev, secs: S.t / TPS, pts: points(lv.map((_, i) => i), S) };
}
/** A referee on virtual time. Phones are functions that are called 30 times a second. */
export function table(people, o = {}) {
  const real = Date.now, wait = globalThis.setInterval; let now = 1e12; Date.now = () => now; globalThis.setInterval = () => 0; const heard = [], net = o.net ? { broadcast() {}, close() {} } : null, host = new BombHost({ net, deliver: (m) => heard.push(m.M ? structuredClone(m) : m), settings: { waves: 2, ...o.set }, local: () => people.map((id) => ({ id, name: id })), saved: o.saved }); globalThis.setInterval = wait;
  if (!o.saved) { for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !o.net }); for (let k = 0; k < (o.elves || 0); k++) host.addBot('normal'); }
  return { host, heard, on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 33) { now += 33; if (fn) fn(now); host.tick(); } }, sleep(ms) { now += ms; }, end() { Date.now = real; } };
}
/** A phone with an elf inside, that only knows what the referee tells. */
export function hand(host, id) {
  let n = null, m, w = 0, l = []; return () => { const M = host.M; if (!M) return; if (M.phase === 'card') { host.hear(id, { t: 'ready', n: M.n }); return; } if (M.n !== n) { n = M.n; m = memory(); w = 0; l = []; host.hear(id, { t: 'here', n }); } const i = M.players.findIndex((p) => p.id === id); if (i < 0 || !M.spots[i]) return; const S = host.T.now, t = host.now(); if (host.phase === 'play' && !S.s[i].fell) { const v = wish(host.L, S, i, m, SKILL.normal, t, Math.random, host.T.balls); if (v !== w) l.push([t, v]); w = v & (DASH - 1); } host.hear(id, { t: 'th', n, at: t, l: l.slice(-20) }); };
}
