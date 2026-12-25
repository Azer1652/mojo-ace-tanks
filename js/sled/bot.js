// The elves on their sleds: where they want to go, whom they want to push, and when they dash. The sleepy ones potter about and look late,
// the sharp ones come from the inside, line up behind you when you are near the edge, and get out of the way of a dash.
import { TPS, DASH, DX, DZ, WARN, thumb, ground, carried, rolled } from './sim.js';

// every: ticks between two decisions; look: how far ahead they see the edge, in seconds; off: how far they steer wrong; dash: how eager; aim: how straight it has to be; near: from how close to the edge a dash is worth it; dodge: how often they get out of the way
export const SKILL = {
  easy: { every: 26, look: 0.5, off: 0.5, push: 0.62, dash: 0.1, aim: 0.8, room: 9, dodge: 0, calm: 0.45, gift: 0.3 },
  normal: { every: 13, look: 0.68, off: 0.2, push: 0.85, dash: 0.4, aim: 0.9, room: 5.2, dodge: 0.3, calm: 0.12, gift: 0.7 },
  hard: { every: 6, look: 0.8, off: 0.05, push: 1, dash: 0.85, aim: 0.955, room: 4.6, dodge: 0.85, calm: 0, gift: 0.8 },
};
export const memory = () => ({ at: 0, w: 0, foe: -1, until: 0, side: 1, idle: 0 });
/** How far it is from here to the edge, that way, at most `most`. */
export function room(L, x, z, dx, dz, t, most = 7) { for (let d = 0.4; d <= most; d += 0.4) if (!ground(L, x + dx * d, z + dz * d, t)) return d - 0.4; return most; }
const spot = {};
/** The best place to be: the middle of what is still there for a while, close to where you are. */
function home(L, p, t) {
  let bx = 0, bz = 0, best = 1e9; for (const c of L.pieces) { if (c.fall < t + 4 * TPS) continue; carried(L, c, t, spot); const d = Math.hypot(spot.x - p.x, spot.z - p.z), late = (L.last - c.fall) / L.last, v = d * 0.35 + late * 6; if (v < best) { best = v; bx = spot.x; bz = spot.z; } }
  if (best > 1e8) { let last = null; for (const c of L.pieces) if (!last || c.fall > last.fall) last = c; carried(L, last, t, spot); return [spot.x, spot.z]; } return [bx, bz];
}
/** The way there: around the hole, or over the bridge. Gives the place to steer for. */
function path(L, p, ox, oz) {
  if (L.hole) { const a = Math.atan2(p.x, p.z), b = Math.atan2(ox, oz), d = ((b - a + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; if (Math.abs(d) < 0.75) return [ox, oz]; const c = a + Math.sign(d) * 0.6; return [Math.sin(c) * L.crest, Math.cos(c) * L.crest]; }
  if (L.mids.length > 1 && (p.x < 0) !== (ox < 0)) { const g = p.x < 0 ? -1 : 1, mouth = L.mids[1][0] * 0.72; if (Math.abs(p.x) > mouth && Math.abs(p.z) > 0.7) return [g * mouth, 0]; if (Math.abs(p.x) < mouth) return [-g * mouth, 0]; } return [ox, oz];
}
/** What elf i wants at tick t: a thumb, sometimes with a dash. rnd: dice. balls: snowballs on their way. */
export function wish(L, S, i, m, sk, t, rnd, balls = []) {
  const p = S.s[i]; if (t < m.at) return m.w; m.at = t + sk.every + Math.floor(rnd() * 4); const go = (x, z, v = sk.push) => { const l = Math.hypot(x, z) || 1, a = Math.atan2(x, z) + (rnd() - 0.5) * 2 * sk.off; return (m.w = l < 0.05 ? 0 : thumb(Math.sin(a) * v, Math.cos(a) * v)); };
  const v = Math.hypot(p.vx, p.vz), nx = p.x + p.vx * sk.look, nz = p.z + p.vz * sk.look, [hx, hz] = home(L, p, t), soon = t + 100;
  // The edge first: brake, or go to where it is safe.
  if (!ground(L, nx, nz, soon) || !ground(L, p.x, p.z, soon)) { const out = room(L, p.x, p.z, p.vx / (v || 1), p.vz / (v || 1), t, 5), a = go((hx - p.x) * 0.7 - p.vx * 0.9, (hz - p.z) * 0.7 - p.vz * 0.9, 1); if (sk.dash > 0.3 && !p.cool && v > 3 && out < v * 0.5 && p.stun < 4 && rnd() < sk.dash) return (m.w = a) + DASH; return a; }
  for (const b of balls) { const u = t - b.at; if (sk.dodge < 0.1 || u < 20 || u > WARN + 240) continue; const c = rolled(b, Math.max(t, b.at + WARN), spot), dx = p.x - (c ? c.x : b.x), dz = p.z - (c ? c.z : b.z), al = dx * b.dx + dz * b.dz, si = dx * b.dz - dz * b.dx; if (al > -0.5 && al < 9 && Math.abs(si) < 1.9 && rnd() < 0.3 + sk.dodge) { const g = si < 0 ? -1 : 1, s = ground(L, p.x + b.dz * g * 1.8, p.z - b.dx * g * 1.8, soon) ? g : -g; return go(b.dz * s, -b.dx * s, 1); } }
  // Somebody is coming at us: aside.
  if (sk.dodge) for (let j = 0; j < S.s.length; j++) { const o = S.s[j]; if (!o || j === i || o.fell || !(o.wind || o.hot)) continue; const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), c = (dx * DX[o.d] + dz * DZ[o.d]) / (d || 1); if (d < 5.5 && c > 0.85 && rnd() < sk.dodge) { const g = dx * DZ[o.d] - dz * DX[o.d] < 0 ? -1 : 1, s = ground(L, p.x + DZ[o.d] * g * 2, p.z - DX[o.d] * g * 2, soon) ? g : -g; return go(DZ[o.d] * s, -DX[o.d] * s, 1); } }
  if (m.idle > t) return m.w; if (rnd() < sk.calm * 0.4) { m.idle = t + 30 + rnd() * 50; return go(hx - p.x + (rnd() - 0.5) * 5, hz - p.z + (rnd() - 0.5) * 5, sk.push * 0.6); }
  // A present that is closer to us than to anybody else.
  if (rnd() < sk.gift) for (const g of L.gifts) { if (t < g.at || t > g.till - 40 || S.got & (1 << g.id)) continue; const c = carried(L, g, t, spot), d = Math.hypot(c.x - p.x, c.z - p.z); if (d > 6 || S.s.some((o, j) => o && j !== i && !o.fell && Math.hypot(c.x - o.x, c.z - o.z) < d - 0.5)) continue; return go((c.x - p.x) * 1.4 - p.vx * 0.5, (c.z - p.z) * 1.4 - p.vz * 0.5, 1); }
  // Whom? The one who is close, and close to the edge. Not the same as last time for ever.
  let foe = -1, most = -1e9; for (let j = 0; j < S.s.length; j++) { const o = S.s[j]; if (!o || j === i || o.fell) continue; const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1, r = room(L, o.x, o.z, dx / d, dz / d, t, 8), s = -d * 0.9 - r * 0.8 + (j === m.foe && t < m.until ? 2 : 0) - (o.heavy ? 1.5 : 0) + (rnd() - 0.5) * sk.off * 6; if (s > most) { most = s; foe = j; } }
  if (foe < 0) return go(hx - p.x - p.vx * 0.6, hz - p.z - p.vz * 0.6); if (foe !== m.foe) { m.foe = foe; m.until = t + 150; m.side = rnd() < 0.5 ? -1 : 1; }
  const o = S.s[foe], ahead = 0.12 + sk.look * 0.3, ox = o.x + o.vx * ahead, oz = o.z + o.vz * ahead; let dx = ox - p.x, dz = oz - p.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; const out = room(L, ox, oz, dx, dz, t, 8), back = room(L, p.x, p.z, dx, dz, t, 9);
  // Dash: when it is straight, close enough, and there is not much ground behind them, or more behind them than we need ourselves.
  if (!p.cool && !p.stun && d < 4.6 && rnd() < sk.dash) { const f = Math.hypot(p.vx, p.vz) > 0.5 ? (p.vx * dx + p.vz * dz) / Math.hypot(p.vx, p.vz) : 1; if (f > sk.aim - 0.6 && out < sk.room && back > d + 0.6) { m.w = thumb(dx, dz); return m.w + DASH; } }
  const [wx, wz] = path(L, p, ox, oz); if (wx !== ox || wz !== oz) return go((wx - p.x) * 1.2 - p.vx * 0.25, (wz - p.z) * 1.2 - p.vz * 0.25);
  // Otherwise come round until they are between us and the edge.
  const cx = ox - hx, cz = oz - hz, c = Math.hypot(cx, cz); if (c > 1.2 && sk.dodge > 0.1) { const k = Math.min(2.2, c * 0.7), bx = ox - (cx / c) * k, bz = oz - (cz / c) * k, e = Math.hypot(bx - p.x, bz - p.z), line = (dx * cx + dz * cz) / c; if (line < 0.75 && e > 0.8) { const sx = -dz * m.side, sz = dx * m.side, near = d < 1.9 ? 0.8 : 0.15; return go((bx - p.x) / e + sx * near - p.vx * 0.08, (bz - p.z) / e + sz * near - p.vz * 0.08); } }
  return go(dx - p.vx * 0.06, dz - p.vz * 0.06);
}
