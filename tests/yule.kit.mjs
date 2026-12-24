// What the tests of Yule Nukem share.
import { level, ORDER } from '../js/yule/levels.js';
import { cellAt } from '../js/yule/world.js';
import { Yule, slim } from '../js/yule/host.js';

export const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const LEVELS = ORDER.map(level), every = (l) => new Set(l.doors.map((d) => d.id)), at = (l, t) => cellAt(l, t.x, t.y);
/** The referee with a clock of our own. people: ids; elves: how sharp. */
export function night(people, elves = [], o = {}) {
  const real = Date.now, luck = Math.random; let now = 1e12; Date.now = () => now; Math.random = dice(o.seed || 7); const heard = [], net = o.net ? { broadcast() {}, close() {} } : null;
  const host = new Yule({ net, local: () => people.map((id) => ({ id })), solo: !net && people.length === 1, deliver: (m) => heard.push(m), settings: { game: 'yule', level: 'workshop', ...o.set }, demo: o.demo }); clearInterval(host.timer); host.save = () => {};
  for (const id of people) host.add({ id, name: id, color: 0, hat: 0, local: !net || id === people[0] }); for (const l of elves) host.addBot(l);
  const me = (id, to = {}) => { const S = host.S, i = S.players.findIndex((p) => p.id === id), k = host.men[i], h = Object.assign({}, k.h, to); host.fromPlayer(id, { t: 'me', n: S.id, up: k.falls, l: slim(h) }); return host.men[i]; };
  return { host, heard, me, on(ms, fn) { for (let t = 0; t < ms && host.phase !== 'over'; t += 50) { now += 50; host.tick(); if (fn) fn(now); } }, events: (e) => heard.filter((m) => m.t === 'ev').flatMap((m) => m.l).filter((x) => x.e === e), end() { Date.now = real; Math.random = luck; host.close(); } };
}
