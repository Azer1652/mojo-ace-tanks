// Virtual phones for sled bumping: a real referee and the real film on every phone, on virtual time, with lines that are slow, uneven and lose things.
// The other games that are a film (Bauble Bombers) use them as well, with a G of their own.
import { SledHost } from '../js/sled/host.js';
import { Tape, Phone } from '../js/sled/tape.js';
import { mountain, massOf, DASH, TPS } from '../js/sled/sim.js';
import { SKILL, wish, memory } from '../js/sled/bot.js';

export const dice = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const SLED = { Host: SledHost, settings: (top) => ({ rounds: 1, top }), tape: (M) => new Tape(mountain(M.top, M.on.length, M.seed), M.spots, M.players.map((q) => ({ mass: massOf(q.boost), assist: q.assist })), M.slip / 1000), mind: memory, wish: (F, i, m, level, k, rnd) => wish(F.T.L, F.T.now, i, m, SKILL[level], k, rnd, F.T.balls) };
/** lines: per phone { d: ms one way, j: how uneven, lose: part of the quick messages that never arrive } (the first one is the host's own, without a line). elves: how many.
 * Plays one round. seen: per phone per picture { t, at: [[x, z] or null], fell: [bool] }; truth: per tick the places that count; say: how many characters a second go to one phone. */
export function round(lines, { seed = 1, elves = 0, top = 'dome', secs = 60, hz = 60, level = 'normal' } = {}, G = SLED) {
  const real = Date.now, wait = globalThis.setInterval, dies = Math.random, rnd = dice(seed); let now = 1e12, bytes = 0, casts = 0; Date.now = () => now; globalThis.setInterval = () => 0; Math.random = dice(seed + 99);
  const post = [], later = (ms, f) => post.push([now + ms, f]), trip = (l) => l.d + rnd() * l.j + (rnd() < 0.02 ? l.j * 2 : 0);
  const phones = lines.map((l, n) => ({ l, id: 'p' + n, up: 0, down: 0, seen: [], events: [], off: rnd() * 16 }));
  const give = (p, m, quick) => { const s = JSON.stringify(m); if (p === phones[1] && quick) { bytes += s.length; casts++; } if (!p.l.d) return take(p, JSON.parse(s)); if (quick && rnd() < p.l.lose) return; let ms = trip(p.l); if (!quick) { ms = Math.max(ms, p.down - now + 0.01); p.down = now + ms; } later(ms, () => take(p, JSON.parse(s))); };
  const send = (p, m, quick) => { const s = JSON.stringify(m); if (!p.l.d) return host.hear(p.id, JSON.parse(s)); if (quick && rnd() < p.l.lose) return; let ms = trip(p.l); if (!quick) { ms = Math.max(ms, p.up - now + 0.01); p.up = now + ms; } later(ms, () => host.hear(p.id, JSON.parse(s))); };
  const net = { broadcast(m, except, quick) { for (const p of phones.slice(1)) give(p, m, quick); }, close() {} }, host = new G.Host({ net, deliver: (m) => { if (m.M || m.n) give(phones[0], m); }, settings: G.settings(top) });
  for (const p of phones) host.add({ id: p.id, name: p.id, color: 0, hat: 0 }); for (let k = 0; k < elves; k++) host.addBot(level);
  const take = (p, m) => {
    if (m.M) { p.M = m.M; const M = m.M; if (p.n === M.n) return; p.n = M.n; p.i = M.players.findIndex((q) => q.id === p.id); p.F = new Phone(G.tape(M), [p.i], { clock: m.clock, at: now }); p.m = G.mind(); p.w = 0; p.s = m.s; send(p, { t: 'here', n: p.n }); return; }
    if (!p.F || m.n !== p.n) return; if (m.t === 'go') { if (m.s !== p.s) { p.s = m.s; p.F.t0 = now - m.clock; p.F.down = []; p.F.late = []; } p.F.time(m.clock, m.l && m.l[p.i], now); } else if (m.t === 'men') { p.F.time(m.at, m.l[p.i], now); p.F.hear(m, now); } else if (m.t === 'ball') p.F.T.roll(m.b);
  };
  const truth = []; host.start(); const T = host.T, was = T.settle.bind(T); T.settle = (t, ev) => { while (T.base.t < t) { was(T.base.t + 1, ev); truth[T.base.t] = T.base.s.map((s) => s && [s.x, s.z, s.fell]); } }; let next = now; const fell = [];
  for (const end = now + secs * 1000; now < end && host.phase !== 'over'; ) {
    now += 1; for (let k = 0; k < post.length; k++) if (post[k][0] <= now) { const f = post[k][1]; post.splice(k--, 1); f(); }
    if (now >= next) { next = now + 33; host.tick(); }
    for (const p of phones) {
      if ((p.off += 1) < 1000 / hz) continue; p.off -= 1000 / hz; if (!p.F) continue; const F = p.F; F.sync(now, F.tick(now) < 0); const t = F.tick(now);
      if (t >= 0) { F.run(now, (i, k) => { const S = F.T.now; if (S.s[i].fell) return; const w = G.wish(F, i, p.m, level, k, rnd); if (w !== p.w) F.press(i, k, w); p.w = w & (DASH - 1); }); F.ease(1 / hz); const q = F.where(now); p.seen.push({ t: Math.min(t, F.ran), at: q.map((s, i) => s && [s.x + F.off[i].x, s.z + F.off[i].z]), fell: F.T.now.s.map((s) => !!(s && s.fell)), ms: now }); p.events.push(...F.ev.splice(0)); }
      if (now - (p.sent || 0) >= 32 || F.hurry) { p.sent = now; F.hurry = false; send(p, { t: 'th', n: p.n, at: Math.round(F.tick(now) * 10) / 10, l: F.word(p.i, F.ran) }, true); }
    }
  }
  Date.now = real; globalThis.setInterval = wait; Math.random = dies; return { phones, truth, host, say: casts ? bytes / casts : 0, casts: casts / Math.max(1, truth.length / TPS), secs: truth.length / TPS, fell };
}
/** How far what the phones showed was from what counts, in metres, for everybody else and for your own sled; how far things jumped from one picture to the next beyond what they could have moved; falls that did not happen. */
export function judge(r) {
  const own = [], others = [], jumps = []; let ghosts = 0; for (const p of r.phones) {
    const ghost = new Set(); let last = null; for (const s of p.seen) {
      const a = Math.floor(s.t), A = r.truth[a], B = r.truth[a + 1]; if (A && B) s.at.forEach((q, i) => { if (!q || !A[i] || B[i][2]) { if (q && s.fell[i] && B[i] && !B[i][2]) ghost.add(i); return; } if (s.fell[i]) { ghost.add(i); return; } const k = s.t - a, e = Math.hypot(q[0] - A[i][0] - (B[i][0] - A[i][0]) * k, q[1] - A[i][1] - (B[i][1] - A[i][1]) * k); (i === p.i ? own : others).push(e); if (last && last.at[i]) { const v = Math.hypot(q[0] - last.at[i][0], q[1] - last.at[i][1]); jumps.push(v / Math.max(0.5, (s.ms - last.ms) / (1000 / 60))); } }); last = s;
    }
    // A fall that was shown for a while and then was not one after all.
    for (const i of ghost) { const n = p.seen.filter((s) => s.fell[i] && r.truth[Math.floor(s.t)] && r.truth[Math.floor(s.t)][i] && !r.truth[Math.floor(s.t)][i][2]).length; if (n > 8) ghosts++; }
  }
  return { own, others, jumps, ghosts };
}
export const pct = (l, p) => { const s = l.slice().sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))] || 0; };
/** Referee and player on one device, which stands still for ms. pictures: does the page draw before the referee gets his turn, or after? t: a referee on virtual time (table), G: which game, w: a thumb.
 * Gives how many pictures it takes before a new thumb counts on the screen, how long before the referee has heard of it, and how far the film went back and forth. */
export function standstill(t, G, ms, pictures, w, w2) {
  const h = t.host; let F = null, i = 0, n = null, s = 0, sent = 0, want = 0, read = 0; const at = () => Date.now();
  const listen = () => { for (; read < t.heard.length; read++) { const m = t.heard[read]; if (m.M) { if (n === m.M.n) continue; n = m.M.n; i = m.M.players.findIndex((q) => !q.bot); F = new Phone(G.tape(m.M), [i], { clock: m.clock, at: at() }); s = m.s; h.hear(m.M.players[i].id, { t: 'here', n }); } else if (m.n !== n) continue; else if (m.t === 'go' && m.s !== s) { s = m.s; Object.assign(F, { t0: at() - m.clock, down: [], late: [], synced: 0 }); } else if (m.t === 'go') F.time(m.clock, m.l && m.l[i], at()); else if (m.t === 'men') { if (m.s === s) F.time(m.at, m.l[i], at()); F.hear(m, at()); } } };
  const picture = () => { listen(); F.sync(at(), F.tick(at()) < -30); if (F.tick(at()) < 0) return; F.run(at(), (j, k) => F.press(j, k, want)); if (at() - sent >= 28) { sent = at(); h.hear(h.M.players[i].id, { t: 'th', n, s, at: F.tick(at()), l: F.word(i, F.ran) }); } }, both = () => { if (pictures) picture(); h.tick(); listen(); if (!pictures) picture(); };
  const go = (time) => { for (let k = 0; k < time; k += 16) { t.sleep(16); both(); } }; h.start(); listen(); go(5400); want = w; go(700); const was = F.T.now.t, knew = h.T.at(i, h.now()); t.sleep(ms); both(); t.sleep(16); both(); const back = F.T.now.t; want = w2;
  let seen = 0, heard = 0; for (let k = 1; k < 200 && !(seen && heard); k++) { t.sleep(16); both(); if (!seen && F.T.at(i, F.T.now.t) === w2 && F.T.now.t <= F.tick(at()) + 2) seen = k; if (!heard && h.T.at(i, h.now()) === w2) heard = k; } go(400); const [a, b] = [F.T.now.s[i], h.T.now.s[i]]; return { knew, was, back, seen, heard, auto: h.auto() & (1 << i), kept: h.T.at(i, h.now()), apart: Math.hypot(a.x - b.x, a.z - b.z) };
}
