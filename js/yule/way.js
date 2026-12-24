// What is there to do next? The elves go there, and the arrow on the screen points at it.
import { shut, cellAt, RISE } from './world.js';
import { GOODS } from './arms.js';
import { KINDS } from './foes.js';
import { KEYS } from './level.js';

const NEVER = 65535;
/** The doors that would let you through: those that open by themselves, those you have the bauble for, and whatever is open already. */
export function through(L, open, keys) { const s = new Set(open); for (const d of L.doors) if (d.kind === 'door' || keys.includes(d.kind)) s.add(d.id); return s; }
/** How many squares you have to walk from here to every other square. */
export function reach(L, from, may) {
  const out = new Uint16Array(L.w * L.h).fill(NEVER); let ring = [cellAt(L, from.x, from.y)]; if (ring[0] < 0) return out; out[ring[0]] = 0;
  for (let n = 1; ring.length; n++) { const more = []; for (const i of ring) for (const j of [i - 1, i + 1, i - L.w, i + L.w]) { if (out[j] <= n || shut(L, j, may) || L.pool[j] || L.floor[j] > L.floor[i] + RISE) continue; out[j] = n; more.push(j); } ring = more; }
  return out;
}
/** h: who asks. T: { open, keys, done: [what has happened], foes, taken: Set, arms: do they want every weapon? }. → { x, y, name } or null */
export function next(L, h, { open, keys, done, foes, taken, arms }) {
  const far = reach(L, h, through(L, open, keys)), at = (t) => far[cellAt(L, t.x, t.y)], first = (l) => { let b = null, n = NEVER; for (const t of l) { const d = at(t); if (d < n) { n = d; b = t; } } return b; }, called = (t, name) => (t ? { x: t.x, y: t.y, name } : null);
  const guns = L.things.filter((t) => { const g = GOODS[t.kind]; return g && g.arm && !h.have[g.arm] && !taken.has(t.id); }), gun = arms || !Object.keys(h.have).some((k) => k !== 'snow' && h.have[k]) ? first(guns) : null; if (gun) return called(gun, GOODS[gun.kind].name);
  const boss = foes.find((f) => KINDS[f.kind].boss && f.act !== 'gone'); if (boss && at(boss) < NEVER) return called(boss, KINDS[boss.kind].name); if (!L.boss) { const x = first(L.exit); if (x) return called(x, 'The way out'); }
  const key = first(L.things.filter((t) => KEYS[t.kind] && !keys.includes(KEYS[t.kind]))); if (key) return called(key, GOODS[key.kind].name);
  const todo = [...L.needs].filter((n) => !done.includes(n)), l = L.buttons.filter((b) => todo.includes(b.on)).map((b) => ({ ...b, name: 'A button' })); for (const t of L.things) if (GOODS[t.kind] && todo.includes(t.kind)) l.push({ ...t, name: GOODS[t.kind].name }); L.step.forEach((s, i) => { if (s && todo.includes(s)) l.push({ x: ((i % L.w) + 0.5) * 2, y: (Math.floor(i / L.w) + 0.5) * 2, name: 'This way' }); }); for (const f of foes) if (f.of && f.act !== 'gone' && todo.includes(f.of + '!')) l.push({ x: f.x, y: f.y, name: 'Pop them all' }); // whatever opens a shutter
  const t = first(l); return called(t, t && t.name);
}
