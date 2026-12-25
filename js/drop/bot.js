// The elves at the reins. Each looks a little way ahead, picks a height with nothing in the way, and works out when to let go:
// a sleepy one gets that wrong by a metre or more, a sharp one hardly ever.
import { TPS, TOP, TAIL, LOW, along, airAt, falling, wider } from './sim.js';

/** off: how far wide of the mark, in metres. dare: how often it goes for a chimney. blind: how often it does not see something coming. fooled: by a grumpy house. deep: from how high it likes to drop. x: where in the pack. */
export const SKILL = {
  easy: { off: 2.1, dare: 0.42, blind: 0.34, fooled: 0.3, deep: 2.6, x: -0.8, treat: 0.3 },
  normal: { off: 1.3, dare: 0.64, blind: 0.16, fooled: 0.1, deep: 3.4, x: 0.4, treat: 0.6 },
  hard: { off: 0.76, dare: 0.86, blind: 0.05, fooled: 0, deep: 4.9, x: 1.8, treat: 0.9 },
};
export const mind = (rnd = Math.random) => ({ pot: 0, go: false, err: 0, seen: -1, y: 9, at: 0, dim: new Map(), way: rnd() - 0.5, up: rnd() * 3.4 - 1.2, ran: -1 });
const bell = (rnd) => (rnd() + rnd() + rnd() + rnd() - 2) * 1.22; // about one, now and then two

/** What is in the way at height h, from here to a few metres ahead. The nearer, the worse. */
export function trouble(p, m, S, tick, h) {
  const x = along(S, tick) + p.x, slow = Math.abs(h - p.y) * S.V / 16 + 0.6; let c = 0, was = p.y;
  for (let d = -1; d < 17; d += d < 2 ? 0.75 : 1.5) {
    const y = d >= slow ? h : p.y + ((h - p.y) * Math.max(0, d)) / slow, lo = Math.min(y, was), hi = Math.max(y, was), f = S.over[Math.max(0, Math.floor((x + d) * 2))] || 0, g = S.over[Math.max(0, Math.floor((x + d + 0.8) * 2))] || 0, w = d > 7 ? 8 : d > 3 ? 32 : 90; if (Math.max(f, g) + 0.95 > y) c += w;
    for (const a of S.air) { if (m.dim.get(a.i) === true) continue; const s = tick + (d / S.V) * TPS, q = airAt(a, s), dx = x + d - q.x; if (dx > 14 || dx < -14) continue; const dy = q.y > hi ? q.y - hi : q.y < lo ? lo - q.y : 0; if (a.k === 'cloud' ? Math.abs(dx) < 5 && dy < 2.35 : a.k === 'geese' ? dx > -2.6 && dx < 6.2 && dy < 2.95 : a.k === 'crow' ? Math.abs(dx) < 2.2 && dy < 1.9 : dx > -12.6 && dx < 3.8 && dy < 1.4) c += w; }
    was = y;
  }
  return c;
}
/** What the elf wants at this tick: { x, y, drop }. o: { sack, shut (cannot drop now), boost, treats: the balloons that still hang there }. */
export function steer(p, m, S, tick, sk, o, rnd = Math.random) {
  const x0 = along(S, tick), x = x0 + p.x, out = { x: p.tx, y: m.y, drop: false };
  // Which chimney is next, and is it worth a present?
  let P = S.pots[m.pot]; while (P && P.x < x + TAIL + 0.3) P = S.pots[++m.pot];
  if (P && m.seen !== m.pot) { m.seen = m.pot; m.go = P.k === 'coal' ? rnd() < sk.fooled : rnd() < (o.sack < 2 ? sk.dare * 0.7 : P.k === 'gold' ? (1 + sk.dare) / 2 : sk.dare); m.err = bell(rnd) * sk.off; }
  if (tick >= m.at) {
    m.at = tick + 9 + Math.floor(rnd() * 5); for (const a of S.air) if (!m.dim.has(a.i) && a.x - x < 30) m.dim.set(a.i, rnd() < sk.blind);
    const t = (o.treats || []).find((q) => q.x > x + 1 && q.x < x + 12); if (t && m.ran !== t.i && rnd() < 0.5) { m.ran = t.i; m.want = rnd() < sk.treat; }
    const like = t && m.want && m.ran === t.i ? t.y : P && P.x < x + 24 ? P.y + sk.deep + m.up + LOW : 9 + m.up; let best = p.y, cost = 1e9;
    for (let h = 2.4; h <= TOP; h += 0.9) { const c = Math.abs(h - like) + Math.abs(h - p.y) * 0.15 + trouble(p, m, S, tick, h); if (c < cost) { cost = c; best = h; } } m.y = best; m.x = sk.x * 0.6 + m.way * 4.4;
  }
  out.y = m.y; out.x = m.x || 0; if (!P || !m.go || o.shut || o.sack < 1 || p.dizzy > tick) return out;
  const y = p.y - LOW, deep = y - P.y; if (deep < 0.5) return out; const from = x + TAIL, flown = (S.V * falling(deep)) / TPS;
  if (from + flown >= P.x + m.err * (0.7 + deep * 0.08) - wider(o.boost) * 0.2) { out.drop = from + flown < P.x + P.w + 1.6 + Math.abs(m.err); m.pot++; }
  return out;
}
