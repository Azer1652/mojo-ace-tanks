// Walking and looking through the workshop: what stops your feet, and what stops your eyes and your snowballs.
import { CELL } from './level.js';

export const RISE = 0.55; // as high as anybody steps up without thinking about it
const FALL = 14;

/** The square at a place, or -1 outside the map. */
export const cellAt = (L, x, y) => { const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); return cx < 0 || cy < 0 || cx >= L.w || cy >= L.h ? -1 : cy * L.w + cx; };
/** Is this square closed from floor to ceiling? open: the numbers of the doors that are open. */
export const shut = (L, i, open) => i < 0 || L.wall[i] > 0 || (L.door[i] >= 0 && !open.has(L.door[i]));
export const floorAt = (L, x, y) => { const i = cellAt(L, x, y); return i < 0 ? 0 : L.floor[i]; };

/** Can a round body stand here, coming from height z? */
export function fits(L, x, y, z, r, open) {
  const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), y0 = Math.floor((y - r) / CELL), y1 = Math.floor((y + r) / CELL);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    const i = cx < 0 || cy < 0 || cx >= L.w || cy >= L.h ? -1 : cy * L.w + cx; if (!shut(L, i, open) && L.floor[i] <= z + RISE) continue;
    const nx = Math.max(cx * CELL, Math.min(x, (cx + 1) * CELL)), ny = Math.max(cy * CELL, Math.min(y, (cy + 1) * CELL)); if ((nx - x) ** 2 + (ny - y) ** 2 < r * r - 1e-9) return false;
  }
  return true;
}
/** Moves a body { x, y, z, vz } by dx, dy. Along a wall it slides, and it falls off a ledge. → true if something was in the way */
export function walk(L, b, dx, dy, dt, r, open) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / (r * 0.6))); let bump = false; dx /= n; dy /= n;
  for (let k = 0; k < n; k++) {
    if (fits(L, b.x + dx, b.y + dy, b.z, r, open)) { b.x += dx; b.y += dy; continue; } bump = true;
    if (dx && fits(L, b.x + dx, b.y, b.z, r, open)) b.x += dx; else if (dy && fits(L, b.x, b.y + dy, b.z, r, open)) b.y += dy;
    else corner(L, b, dx, dy, r, open);
  }
  const f = under(L, b.x, b.y, b.z, r * 0.6); if (b.z > f + 0.01) { b.vz = (b.vz || 0) - FALL * dt; b.z = Math.max(f, b.z + b.vz * dt); } else { b.z = f; b.vz = 0; } if (b.z === f) b.vz = 0;
  if (!fits(L, b.x, b.y, b.z, r, open)) aside(L, b, r, dt, open);
  return bump;
}
/** Whoever drops off a ledge slowly lands with a shoulder in it, and from there every step is in the way. The ledge pushes them out. */
function aside(L, b, r, dt, open) {
  let px = 0, py = 0;
  for (let cy = Math.floor((b.y - r) / CELL); cy <= Math.floor((b.y + r) / CELL); cy++) for (let cx = Math.floor((b.x - r) / CELL); cx <= Math.floor((b.x + r) / CELL); cx++) {
    const i = cx < 0 || cy < 0 || cx >= L.w || cy >= L.h ? -1 : cy * L.w + cx; if (!shut(L, i, open) && L.floor[i] <= b.z + RISE) continue;
    const dx = b.x - Math.max(cx * CELL, Math.min(b.x, (cx + 1) * CELL)), dy = b.y - Math.max(cy * CELL, Math.min(b.y, (cy + 1) * CELL)), d = Math.hypot(dx, dy), deep = r - d; if (d < 1e-6 || deep <= 0) continue;
    if (Math.abs((dx / d) * deep) > Math.abs(px)) px = (dx / d) * deep; if (Math.abs((dy / d) * deep) > Math.abs(py)) py = (dy / d) * deep;
  }
  const l = Math.hypot(px, py); if (l < 1e-9) return; const k = Math.min(1 + 1e-6 / l, (4 * dt) / l); b.x += px * k; b.y += py * k;
}
/** Stuck on the point of a corner: ease round it. */
function corner(L, b, dx, dy, r, open) { const l = Math.hypot(dx, dy); if (l < 1e-6) return; for (const s of [1, -1]) { const x = b.x + (dx * 0.5 - dy * s * 0.8), y = b.y + (dy * 0.5 + dx * s * 0.8); if (fits(L, x, y, b.z, r, open)) { b.x = x; b.y = y; return; } } }
/** The highest floor under a body that it can stand on. */
function under(L, x, y, z, r) { let f = floorAt(L, x, y); if (f > z + RISE) f = 0; for (const [ox, oy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) { const q = floorAt(L, x + ox, y + oy); if (q <= z + RISE && q > f) f = q; } return f; }

/** How far you can see, or throw, from here in this direction, at most `far`. → { d, i, side }: how far, the square that stops it, and which way its wall runs (0: up and down on the map, 1: across, 2: a floor, 3: the ceiling) */
export function ray(L, x, y, z, dx, dy, dz, far, open) {
  let cx = Math.floor(x / CELL), cy = Math.floor(y / CELL), side = 0, d = 0; const sx = Math.sign(dx), sy = Math.sign(dy), ix = dx ? Math.abs(CELL / dx) : Infinity, iy = dy ? Math.abs(CELL / dy) : Infinity;
  let tx = dx ? ((dx > 0 ? (cx + 1) * CELL - x : x - cx * CELL)) / Math.abs(dx) : Infinity, ty = dy ? ((dy > 0 ? (cy + 1) * CELL - y : y - cy * CELL)) / Math.abs(dy) : Infinity;
  for (let k = 0; k < 200; k++) {
    const i = cx < 0 || cy < 0 || cx >= L.w || cy >= L.h ? -1 : cy * L.w + cx; if (shut(L, i, open) || z + dz * d < L.floor[i] - 1e-6) return { d: Math.min(d, far), i, side, hit: d <= far };
    const next = Math.min(tx, ty, far), low = L.floor[i], roof = L.parts[L.part[i]].roof || 60, zn = z + dz * next;
    if (zn < low) return { d: (low - z) / dz, i, side: 2, hit: true }; if (zn > roof) return { d: (roof - z) / dz, i, side: 3, hit: true };
    if (next >= far) return { d: far, i, side, hit: false };
    if (tx < ty) { d = tx; tx += ix; cx += sx; side = 0; } else { d = ty; ty += iy; cy += sy; side = 1; }
  }
  return { d: far, i: -1, side, hit: false };
}
/** Can you see from one point to the other? */
export function sees(L, a, b, open) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) || 1; return !ray(L, a.x, a.y, a.z, dx / l, dy / l, dz / l, l - 0.05, open).hit; }

/** How far every square is from the nearest of these places, walking, and not through boiling cocoa. 255: you cannot get there. */
export function paths(L, places, open, out = new Uint8Array(L.w * L.h)) {
  out.fill(255); let ring = []; for (const p of places) { const i = cellAt(L, p.x, p.y); if (i >= 0 && !shut(L, i, open) && out[i]) { out[i] = 0; ring.push(i); } }
  for (let n = 1; ring.length && n < 255; n++) { const more = []; for (const i of ring) for (const j of [i - 1, i + 1, i - L.w, i + L.w]) { if (out[j] <= n || j < 0 || j >= out.length || shut(L, j, open) || L.pool[j] || L.floor[i] > L.floor[j] + RISE) continue; out[j] = n; more.push(j); } ring = more; } // from j you walk to i, so i may not be too high
  return out;
}
/** The middle of the next square on the way, down the numbers of paths(). */
export function onward(L, field, b, open) {
  const i = cellAt(L, b.x, b.y); if (i < 0) return null; let best = i, low = field[i]; const free = (j) => !shut(L, j, open) && !L.pool[j] && L.floor[j] <= L.floor[i] + RISE;
  for (const j of [i - 1, i + 1, i - L.w, i + L.w]) if (free(j) && field[j] < low) { low = field[j]; best = j; }
  for (const [ox, oy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const j = i + ox + oy * L.w; if (free(j) && free(i + ox) && free(i + oy * L.w) && field[j] < low) { low = field[j]; best = j; } } // cut a corner only if there is room
  return best === i ? null : { x: ((best % L.w) + 0.5) * CELL, y: (Math.floor(best / L.w) + 0.5) * CELL, n: low };
}
export { CELL };
