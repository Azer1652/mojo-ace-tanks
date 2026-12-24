// One player in the workshop: walking, aiming and shooting. A player's own phone does this for them,
// so that everything happens at once however slow the line is; the host does it for the elves.
import { ARMS, ICE, ORDER } from './arms.js';
import { walk, ray, sees, cellAt, CELL } from './world.js';

export const RUN = 5.4, WIDE = 0.34, EYE = 1.3, FULL = 100;
const BELT = 1.7, SLIDE = 1.5; // metres a second; how quickly your feet do what you want on ice (on the floor: 14)

export const newHero = (x, y, a = -Math.PI / 2) => ({ x, y, z: 0, vz: 0, a, hp: FULL, wool: 0, arm: 'snow', have: { snow: true }, ice: 0, canes: 0, puds: 0, volts: 0, bigs: 0, wait: 0, down: false, vx: 0, vy: 0 });

/** ahead, side: -1 to 1, as the thumb says. Turning is simply changing h.a. */
export function stepHero(L, h, ahead, side, dt, open) {
  const l = Math.max(1, Math.hypot(ahead, side)), c = Math.cos(h.a), s = Math.sin(h.a), wx = ((c * ahead - s * side) / l) * RUN, wy = ((s * ahead + c * side) / l) * RUN, i = cellAt(L, h.x, h.y), k = 1 - Math.exp(-(L.slick[i] ? SLIDE : 14) * dt);
  h.vx += (wx - h.vx) * k; h.vy += (wy - h.vy) * k; const b = L.belt[i], on = b && h.z < 0.05;
  const was = [h.x, h.y], bump = walk(L, h, (h.vx + (on ? b[0] * BELT : 0)) * dt, (h.vy + (on ? b[1] * BELT : 0)) * dt, dt, WIDE, open);
  if (bump && dt > 0) { h.vx = (h.x - was[0]) / dt - (on ? b[0] * BELT : 0); h.vy = (h.y - was[1]) / dt - (on ? b[1] * BELT : 0); }
  h.wait = Math.max(0, h.wait - dt * 1000);
}

export const turn = (a) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };
/** Which toy is in the crosshair, or nearly. Up and down goes by itself; help: also a good deal to the sides. → { foe, a, p, d } or null */
export function target(L, h, foes, open, help) {
  let best = null, score = 1e9; const z = h.z + EYE;
  for (const f of foes) {
    if (f.hp <= 0 || f.act === 'gone') continue; const dx = f.x - h.x, dy = f.y - h.y, d = Math.hypot(dx, dy); if (d > 45 || d < 0.01) continue;
    const off = Math.abs(turn(Math.atan2(dy, dx) - h.a)), wide = Math.atan2(f.r, d) + (help ? 0.16 : 0.035); if (off > wide) continue;
    const s = off * (help ? 12 : 25) + d * 0.1; if (s >= score) continue; const mid = f.z + f.h * 0.6, dz = mid - z, l = Math.hypot(d, dz);
    let clear = !ray(L, h.x, h.y, z, dx / l, dy / l, dz / l, l - f.r, open).hit; if (!clear) { const top = f.z + f.h * 0.93 - z, m = Math.hypot(d, top); clear = !ray(L, h.x, h.y, z, dx / m, dy / m, top / m, m - f.r, open).hit; if (!clear) continue; score = s; best = { foe: f, a: Math.atan2(dy, dx), p: Math.atan2(top, d), d }; continue; } // only a hat shows above the crates
    score = s; best = { foe: f, a: Math.atan2(dy, dx), p: Math.atan2(dz, d), d };
  }
  return best;
}
/** Where a straight shot ends. → { d, foe, i, side, hit } */
export function shoot(L, h, foes, open, a, p, far) {
  const c = Math.cos(p), dx = Math.cos(a) * c, dy = Math.sin(a) * c, dz = Math.sin(p), z = h.z + EYE, w = ray(L, h.x, h.y, z, dx, dy, dz, far, open); let foe = null, d = w.d;
  for (const f of foes) { if (f.hp <= 0 || f.act === 'gone') continue; const t = strikes(h.x, h.y, z, dx, dy, dz, f, d); if (t >= 0) { d = t; foe = f; } }
  return { ...w, d, foe, dx, dy, dz };
}
/** How far along a line it touches a toy, or -1. */
export function strikes(x, y, z, dx, dy, dz, f, far) {
  const ex = f.x - x, ey = f.y - y, flat = dx * dx + dy * dy; if (flat < 1e-6) return -1; const m = (ex * dx + ey * dy) / flat, off = (ex - dx * m) ** 2 + (ey - dy * m) ** 2; if (off > f.r * f.r) return -1;
  const t = Math.max(0, m - Math.sqrt((f.r * f.r - off) / flat)); if (m < 0 || t > far) return -1; const zz = z + dz * t; return zz > f.z - 0.1 && zz < f.z + f.h ? t : -1;
}
/** Can h shoot now? */
export const loaded = (h, arm = h.arm) => h.have[arm] && (!ARMS[arm].uses || h[ARMS[arm].uses] > 0);
/** The next weapon that has something in it. */
export function other(h, step = 1) { let i = ORDER.indexOf(h.arm); for (let k = 0; k < ORDER.length; k++) { i = (i + step + ORDER.length) % ORDER.length; if (loaded(h, ORDER[i])) return ORDER[i]; } return 'snow'; }
/** Pulls the trigger. → null, or { arm, rays: [where each bit goes], hits: Map(toy → hurt), a, p } */
export function fire(L, h, foes, open, { help = false, boost = 0, dice = Math.random } = {}) {
  if (h.wait > 0 || h.down) return null; if (!loaded(h)) h.arm = other(h); const W = ARMS[h.arm], iced = h.arm === 'snow' && h.ice > 0; h.wait = iced ? ICE.wait : W.wait; if (iced) h.ice--; if (W.uses) h[W.uses]--;
  const t = target(L, h, foes, open, help), a = t ? t.a : h.a, p = t ? t.p : 0, hits = new Map(), rays = [], more = 1 + boost / 100;
  if (W.speed) return { arm: h.arm, rays, hits, a, p: p + 0.02, more };
  for (let k = 0; k < W.n; k++) { const r = W.spread * Math.sqrt(dice()), q = dice() * Math.PI * 2, s = shoot(L, h, foes, open, a + Math.cos(q) * r, p + Math.sin(q) * r * 0.6, W.far); rays.push(s); if (s.foe) hits.set(s.foe, (hits.get(s.foe) || 0) + (iced ? ICE.hurt : W.hurt) * more); }
  if (W.jump) leap(L, W, foes, open, rays, hits, more);
  return { arm: h.arm, iced, rays, hits, a, p, more };
}
/** Fairy lights leap on from the toy they hit to the next one near by. */
function leap(L, W, foes, open, rays, hits, more) {
  let at = rays[0].foe, n = W.hurt * more; for (let k = 0; at && k < W.jump[0]; k++) {
    const from = { x: at.x, y: at.y, z: at.z + at.h * 0.6 }; let to = null, best = W.jump[1]; for (const f of foes) { if (f.hp <= 0 || f.act === 'gone' || f.act === 'sleep' || hits.has(f)) continue; const d = Math.hypot(f.x - at.x, f.y - at.y) - f.r; if (d < best && sees(L, from, { x: f.x, y: f.y, z: f.z + f.h * 0.6 }, open)) { best = d; to = f; } }
    if (!to) return; n *= W.jump[2]; hits.set(to, n); rays.push({ foe: to, from, to: { x: to.x, y: to.y, z: to.z + to.h * 0.6 } }); at = to;
  }
}
/** Something hit you. A woolly jumper takes half of it. → what got through */
export function hurt(h, n) { const soft = Math.min(h.wool, Math.round(n * 0.5)); h.wool -= soft; n = Math.round(n - soft); h.hp = Math.max(0, h.hp - n); return n; }
export { CELL };
