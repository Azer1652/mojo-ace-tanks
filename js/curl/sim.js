// How a stone slides. No DOM, no three.js, no wall clock.
//
// A throw is worked out from where the stones lay, how this one was let go, and when it was swept.
// As in the tank game, only exactly specified maths is used (+ - * / and Math.sqrt / abs / floor),
// so every device sees the same stones end up in the same places.

export const TPS = 60; // ticks per second
const DT = 1 / TPS;
export const R = 0.45; // a stone
export const HALF = 4.4; // from the middle of the sheet to the snow beside it
export const RINGS = [0.7, 1.5, 2.6, 3.7]; // the button in the middle, and the edges of the three rings around it. The middle is at (0, 0).
export const HOUSE = 3.7, BACK = 3.7, END = 6.4; // the back line just touches the rings; behind it is some ice, and then snow
export const HOG = -9.5; // a stone has to get past this line, or it is taken away
export const HACK = -28; // where a stone is let go; it slides towards higher z
export const GLIDE = 66; // ticks: whoever throws slides along with the stone for a moment. Only then can anybody sweep.

const HOLD = 1; // how fast a stone slows down
const SWEPT = 0.2, STRAIGHT = 0.55; // the hardest sweeping takes away this share of that, and of the curl
const CURL = 0.088; // how much a turning stone bends off, most of all when it has nearly stopped
const HIT = 0.93; // how lively stones bounce off each other
export const SLOW = 5.8, FAST = 9.6; // the softest and the hardest throw
export const speedOf = (pull) => SLOW + (FAST - SLOW) * pull;
export const pullOf = (v) => (v - SLOW) / (FAST - SLOW);
/** The speed that brings a stone about this far on ice that nobody sweeps. */
export const speedFor = (far) => Math.sqrt(2 * HOLD * Math.max(0, far));
export const TEE = speedFor(-HACK);

/** Somebody with a boost: a stone meant for the rings finds the middle more easily. aim: where a stone of this speed would have to be sent, see ideal(). */
export function helped(vx, vz, w, boost) {
  const v = Math.sqrt(vx * vx + vz * vz); if (!boost || v > 8.5) return [vx, vz];
  const k = 0.55 * (boost / 100), u = v + (TEE - v) * k, [ax, az] = ideal(w), x = (vx / v) * (1 - k) + ax * k, z = (vz / v) * (1 - k) + az * k, l = Math.sqrt(x * x + z * z); return [(x / l) * u, (z / l) * u];
}
const best = {};
/** Which way to send a slow stone that turns like this, so that it stops in the middle. */
function ideal(w) {
  if (!best[w]) { const L = launch([], { id: '', t: 0, vx: 0, vz: TEE, w, tick: 0 }); while (!L.over) step(L, 0); const s = L.stones[0], x = -s.x, z = s.z - HACK, l = Math.sqrt(x * x + z * z); best[w] = [x / l, z / l]; }
  return best[w];
}

/** A throw on its way. stones: what lies there, { n, id, t, x, z } (which stone of this end, whose, and which team). T: { n, id, t, vx, vz, w, tick }; w: which way it turns: 1 is towards higher x, -1 the other way, and 0 goes straight on. */
export function launch(stones, T) {
  return { stones: [...stones.map((s) => ({ n: s.n, id: s.id, t: s.t, x: s.x, z: s.z, vx: 0, vz: 0, w: 0, out: 0, go: false })), { n: T.n, id: T.id, t: T.t, x: 0, z: HACK, vx: T.vx, vz: T.vz, w: T.w, out: 0, go: true }], cur: stones.length, tick: T.tick, k: 0, touched: false, over: false };
}
/** How hard it is swept at this tick, 0 to 3. sweeps: [[from this tick, how hard], ...] in order. */
export function levelAt(sweeps, tick) { let lv = 0; for (let i = 0; i < sweeps.length; i++) { if (sweeps[i][0] > tick) break; lv = sweeps[i][1]; } return lv; }

/** One tick. lv: how hard the stone that was thrown is swept. ev: what there was to hear and see. */
export function step(L, lv, ev) {
  const S = L.stones, n = S.length; L.tick++; L.k++; let busy = false;
  for (let i = 0; i < n; i++) {
    const s = S[i]; if (!s.go) continue; const v = Math.sqrt(s.vx * s.vx + s.vz * s.vz), k = i === L.cur && !s.out && L.k > GLIDE ? lv / 3 : 0, slow = HOLD * (1 - SWEPT * k) * (s.out ? 4 : 1) * DT;
    if (v <= slow) { s.vx = s.vz = 0; s.go = false; continue; }
    const a = ((CURL * s.w * (1 - STRAIGHT * k)) / (v + 0.75)) * 1.6 * DT, dx = s.vx / v, dz = s.vz / v, l = (v - slow) / Math.sqrt(1 + a * a); // it bends to the side it turns to
    s.vx = (dx + dz * a) * l; s.vz = (dz - dx * a) * l; s.x += s.vx * DT; s.z += s.vz * DT;
    if (s.out) { if (Math.abs(s.x) > HALF + 0.35 || s.z > END + 0.35) { s.vx = s.vz = 0; s.go = false; } } else busy = true; // into the snow
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const a = S[i], b = S[j]; if ((!a.go && !b.go) || a.out || b.out) continue;
    const dx = b.x - a.x, dz = b.z - a.z, d2 = dx * dx + dz * dz; if (d2 >= 4 * R * R || d2 === 0) continue;
    const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, v = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz, lap = (2 * R - d) / 2;
    a.x -= nx * lap; a.z -= nz * lap; b.x += nx * lap; b.z += nz * lap; if (v <= 0) continue;
    const p = (v * (1 + HIT)) / 2; a.vx -= p * nx; a.vz -= p * nz; b.vx += p * nx; b.vz += p * nz; a.go = b.go = busy = true;
    const w = (a.w + b.w) * 0.4; a.w = w; b.w = w; if (i === L.cur || j === L.cur) L.touched = true;
    if (ev) ev.push({ e: 'hit', v, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, a: i, b: j });
  }
  for (let i = 0; i < n; i++) { const s = S[i]; if (!s.out && s.go && (Math.abs(s.x) + R > HALF || s.z - R > BACK)) { s.out = 1; if (ev) ev.push({ e: 'out', x: s.x, z: s.z, i }); } }
  if (busy) return;
  const c = S[L.cur]; if (!c.out && !L.touched && c.z - R < HOG) { c.out = 2; if (ev) ev.push({ e: 'short', x: c.x, z: c.z, i: L.cur }); }
  L.over = true;
}
/** To the very end. sweeps as above, or a number: this hard all the way. Gives how it lies then. */
export function finish(L, sweeps = 0, ev) { const list = typeof sweeps === 'number' ? null : sweeps; for (let k = 0; !L.over && k < 4000; k++) step(L, list ? levelAt(list, L.tick) : sweeps, ev); return L; }
/** The way a stone takes over empty ice, up to the front of the rings: [[x, z], ...]. A soft one is drawn as if it got that far: this says where to, the bar says how hard. */
export function way(vx, vz, w) {
  const f = Math.max(1, TEE / Math.sqrt(vx * vx + vz * vz)), L = launch([], { n: 0, id: '', t: 0, vx: vx * f, vz: vz * f, w, tick: 0 }), pts = [[0, HACK]];
  while (!L.over) { step(L, 0); const s = L.stones[0]; if (s.out || s.z > -HOUSE) break; if (L.k % 14 === 0) pts.push([s.x, s.z]); } return pts;
}
/** The stones that count, once everything lies still. */
export const resting = (L) => L.stones.filter((s) => !s.out).map(({ n, id, t, x, z }) => ({ n, id, t, x, z }));
export const copy = (L) => ({ ...L, stones: L.stones.map((s) => ({ ...s })) });
export const distance = (s) => Math.sqrt(s.x * s.x + s.z * s.z);
