// What the tests of the snowball fight share: the referee with a clock of our own, and somebody who plays along the way a phone does.
import { SnowHost } from '../js/snow/host.js';

export const dice = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** people: ids; elves: how sharp, or [how sharp, team]. o: { net, seed, set, demo, teams } */
export function square(people, elves = [], o = {}) {
  const real = Date.now, luck = Math.random; let now = 1e12; Date.now = () => now; Math.random = dice(o.seed || 7); const heard = [], net = o.net ? { broadcast() {}, close() {} } : null, kept = { cup: null };
  const make = (saved) => { const h = new SnowHost({ net, room: 'TEST', local: () => people.map((id) => ({ id })), solo: !net && people.length === 1, deliver: (m) => heard.push(JSON.parse(JSON.stringify(m))), settings: { game: 'snow', cup: 0, ...o.set }, demo: o.demo, saved, keepCup: (c) => { kept.cup = c; } }); clearInterval(h.timer); h.save = () => {}; return h; };
  const T = { host: make(), heard, kept, on(ms, fn, stop = () => false) { for (let t = 0; t < ms && !stop(); t += 33) { now += 33; T.host.tick(); if (fn) fn(now); } return T; }, skip(ms) { now += ms; }, events: (e) => heard.filter((m) => m.t === 'ev').flatMap((m) => m.l).filter((x) => x.e === e), last: (t) => heard.filter((m) => m.t === t).at(-1), end() { Date.now = real; Math.random = luck; T.host.close(); },
    reload() { const h = T.host, s = JSON.parse(JSON.stringify({ set: h.set, roster: h.roster, ...h.keeps() })); h.close(); T.host = make(s); return T; } };
  for (const id of people) { const r = T.host.add({ id, name: id, color: 0, hat: 0, local: !net || id === people[0] }); if (o.teams) r.team = o.teams[id]; } for (const l of elves) { T.host.addBot([l].flat()[0]); if (Array.isArray(l)) T.host.roster.at(-1).team = l[1]; }
  return T;
}
