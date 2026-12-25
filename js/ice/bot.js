// The elves of thin ice: where to run next, how long to stay on a tile, and when to hop.
import { SIDES, under } from './sim.js';

/** stay: how much of the time that a tile holds they dare to use. slip: how often they just run somewhere. see: how many tiles ahead they look. grab: how much they mind that others get somewhere first. neat: how much they like to clear the ice from the edge inwards. hop: how often they think of hopping over a hole. late: how many ticks they may need to react. */
export const SKILL = {
  easy: { stay: 0, slip: 0.34, see: 4, neat: 0, grab: 0, hop: 0.4, late: 12 },
  normal: { stay: 0.45, slip: 0.1, see: 16, neat: 0.4, grab: 0, hop: 0.75, late: 4 },
  hard: { stay: 0.92, slip: 0, see: 130, neat: 0, grab: 0.8, hop: 1, late: 0 },
};
/** How much ice can be reached from here, looking at no more than `most` tiles. Tiles that somebody else reaches sooner count for less, the more so for sharp elves. */
function room(L, gone, from, tick, most, taken, rest, grab) {
  const deep = new Map([[from, 1]]), list = [from]; let sum = 0;
  for (let k = 0; k < list.length; k++) { const i = list[k], d = deep.get(i), t = L.tiles[i]; sum += grab && rest.some((o) => Math.hypot(o.x - t.x, o.z - t.z) < d * 1.6) ? 1 - grab : 1; if (list.length < most) for (const j of L.near[i]) if (!deep.has(j) && gone[j] > tick + 30 && !taken.has(j)) { deep.set(j, d + 1); list.push(j); } }
  return sum;
}
/** What this elf wants now: { x, z, hop }. m is its memory, others: the rest, sk one of SKILL. */
export function wish(p, m, L, gone, tick, others, sk, gifts, rnd = Math.random) {
  if (p.wet) return { x: 0, z: 0, hop: false };
  if (!p.on) { // in the air: on towards where it hopped, or away from where nothing is
    if (m.to >= 0 && gone[m.to] > tick + 10 && L.tiles[m.to].f === p.f) return push(p, L.tiles[m.to], 1);
    let best = -1, d = 1e9; for (let f = p.f + (p.vy < -5 || p.y < L.high(p.f) - 0.3 ? 1 : 0); f < L.n && best < 0; f++) for (let i = 0; i < L.tiles.length; i++) { const t = L.tiles[i]; if (t.f !== f || gone[i] < tick + 45) continue; const e = Math.hypot(t.x - p.x, t.z - p.z) - (gone[i] > tick + 1e6 ? 0.6 : 0); if (e < d) { d = e; best = i; } }
    return best < 0 ? { x: 0, z: 0, hop: false } : push(p, L.tiles[best], 1);
  }
  const here = p.tile >= 0 ? p.tile : under(L, p.f, p.x, p.z), left = here >= 0 ? gone[here] - tick : 0;
  // A tile is chosen, and it is not there yet.
  if (m.to >= 0 && m.to !== here && gone[m.to] > tick + 6 && L.tiles[m.to].f === p.f && tick < m.till) { const t = L.tiles[m.to], d = Math.hypot(t.x - p.x, t.z - p.z); if (m.jump && !p.rest) { const v = Math.hypot(p.vx, p.vz), dx = (t.x - p.x) / d, dz = (t.z - p.z) / d; if (left < 12 || p.off || (p.vx * dx + p.vz * dz > 3 && d < 3.1) || (d < 2.4 && v < 1)) { m.jump = false; return { ...push(p, t, 1), hop: true }; } } return push(p, t, 1); }
  // Stay as long as it dares.
  if (here >= 0 && left > 17 + 24 * (1 - m.dare) && left < 1e6 && !m.gift) return push(p, L.tiles[here], 0.6);
  if (m.nap > 0) { m.nap--; return { x: 0, z: 0, hop: false }; }
  const rest = others.filter((o) => o !== p && !o.wet && o.f === p.f), taken = new Set(rest.map((o) => under(L, o.f, o.x, o.z))), near = here >= 0 ? L.near[here] : [], free = near.filter((i) => gone[i] > tick + 24), wild = rnd() < sk.slip; let to = -1, top = -1e9, jump = false;
  const want = gifts && gifts.filter((g) => L.tiles[g.tile].f === p.f).sort((a, b) => dist(L, a.tile, p) - dist(L, b.tile, p))[0], goal = want && dist(L, want.tile, p) < 6 && rnd() < 0.8 ? L.tiles[want.tile] : null;
  const score = (i) => { if (wild) return rnd(); const t = L.tiles[i], fresh = gone[i] > tick + 1e6, n = L.near[i].filter((j) => gone[j] > tick + 40).length, away = Math.min(3, ...rest.map((o) => Math.hypot(o.x - t.x, o.z - t.z))); return room(L, gone, i, tick, sk.see, taken, rest, sk.grab) * 2 + (fresh ? 3 : 0) - n * sk.neat + away * 0.8 - (taken.has(i) ? 6 : 0) - (goal ? Math.hypot(goal.x - t.x, goal.z - t.z) * 2.2 : 0) + rnd() * 1.5; };
  for (const i of free) { const s = score(i); if (s > top) { top = s; to = i; } }
  if ((to < 0 || (!wild && top < 9)) && here >= 0 && rnd() < sk.hop) { // a hop over a hole
    const h = L.tiles[here]; for (const [a, b] of SIDES) for (const [c, d] of SIDES) { const i = L.find(h.f, h.q + a + c, h.r + b + d); if (i < 0 || i === here || near.includes(i) || gone[i] < tick + 60) continue; const s = score(i) - 3; if (s > top + (to < 0 ? 0 : 4)) { top = s; to = i; jump = true; } }
  }
  m.to = to; m.jump = jump; m.till = tick + 70; m.gift = !!goal; m.dare = sk.stay * (0.8 + rnd() * 0.26); m.nap = Math.floor(rnd() * sk.late);
  if (to < 0) return { x: (rnd() - 0.5) * 0.5, z: (rnd() - 0.5) * 0.5, hop: rnd() < sk.hop && left < 6 && !p.rest };
  return push(p, L.tiles[to], 1);
}
const dist = (L, i, p) => Math.hypot(L.tiles[i].x - p.x, L.tiles[i].z - p.z);
/** Towards a tile, slowing down in time: ice is slippery. */
function push(p, t, most) { const dx = t.x - p.x - p.vx * 0.09, dz = t.z - p.z - p.vz * 0.09, d = Math.hypot(dx, dz); if (d < 0.08) return { x: 0, z: 0, hop: false }; const v = Math.min(most, d * 1.6); return { x: (dx / d) * v, z: (dz / d) * v, hop: false }; }
export const memory = () => ({ to: -1, jump: false, till: 0, gift: false, dare: 0.3, nap: 0 });
