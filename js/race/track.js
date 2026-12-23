// The race tracks, and the geometry of driving on one. No DOM, no three.js.
//
// A track is a closed line through the points below, with a road of a certain
// width around it. Everything on it is described by two numbers: s, how far along
// the line, and d, how far to the right of it. Heading 0 looks towards -z and
// turns clockwise, as in the rest of the project, but in radians.
//
// To add a track, put it in TRACKS and run npm test: it checks that the road
// never comes too close to itself and that the elves can drive it.

/** at: [x, z, height]. pads: [part of the lap 0..1, d]: turbo strips. ice: [from, to] in parts of the lap. gifts: where the rows of boxes are in the kart race. */
export const TRACKS = {
  ring: {
    name: 'Gingerbread Ring', look: 'dusk', wide: 6.6,
    at: [[-92, 34, 0], [-96, -14, 1], [-70, -52, 3], [-24, -58, 5], [2, -28, 4], [34, -20, 3], [60, -50, 4], [98, -44, 3], [108, 0, 1], [82, 38, 0], [36, 44, 0], [-8, 66, 1], [-56, 68, 0]],
    pads: [[0.3, -1.5], [0.63, 2], [0.9, 0]], ice: [], gifts: [0.12, 0.45, 0.78],
  },
  lake: {
    name: 'Frozen Lake', look: 'moon', wide: 7,
    at: [[-60, 62, 0], [-104, 40, 0], [-108, -8, 1], [-76, -34, 2], [-40, -16, 1], [-8, -40, 0], [-20, -84, 1], [26, -104, 2], [70, -80, 1], [66, -38, 0], [98, -6, 0], [92, 42, 1], [46, 58, 1], [8, 36, 0]],
    pads: [[0.2, 0], [0.52, 1.5], [0.82, -1.5]], ice: [[0.36, 0.5], [0.7, 0.84]], gifts: [0.1, 0.33, 0.62, 0.9],
  },
  pass: {
    name: 'Reindeer Pass', look: 'dawn', wide: 6.2,
    at: [[-30, 74, 0], [-84, 74, 1], [-112, 40, 4], [-92, 6, 8], [-52, 14, 11], [-24, -8, 13], [-50, -40, 15], [-94, -50, 14], [-96, -92, 11], [-46, -102, 8], [8, -88, 6], [30, -48, 7], [66, -64, 9], [104, -40, 7], [96, 4, 4], [56, 16, 3], [66, 54, 1], [28, 76, 0]],
    pads: [[0.06, 0], [0.55, 0], [0.86, 1.5]], ice: [[0.44, 0.5]], gifts: [0.16, 0.36, 0.62, 0.92],
  },
  market: {
    name: 'Night Market', look: 'night', wide: 8,
    at: [[-20, 82, 0], [-78, 78, 0], [-106, 44, 0], [-84, 8, 1], [-36, 12, 3], [-10, -14, 4], [-36, -46, 3], [-88, -42, 1], [-112, -76, 0], [-78, -112, 0], [-16, -108, 1], [40, -96, 2], [72, -58, 4], [44, -24, 5], [52, 12, 4], [96, 26, 2], [92, 70, 0], [44, 86, 0]],
    pads: [[0.03, -2.5], [0.03, 2.5], [0.29, 0], [0.56, 2], [0.8, -2]], ice: [[0.4, 0.46]], gifts: [0.12, 0.34, 0.52, 0.72, 0.93],
  },
};
export const STEP = 2; // metres between two samples of the line, roughly
export const VERGE = 4.5; // deep snow beside the road, then the snow wall
export const WALL = 1; // how far a car's middle stays from the wall

const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
const made = {};
/** The track as samples at equal distances: { n, len, step, x, z, y, h (heading), k (curve, right is positive), wide, pads, ice }. */
export function getTrack(key) {
  if (made[key]) return made[key];
  const T = TRACKS[key] || TRACKS.ring, P = T.at, fine = [];
  P.forEach((_, i) => { const q = [0, 1, 2, 3].map((o) => P[(i + o + P.length - 1) % P.length]); for (let k = 0; k < 60; k++) fine.push([0, 1, 2].map((c) => spline(q[0][c], q[1][c], q[2][c], q[3][c], k / 60))); });
  const far = [0]; for (let i = 0; i < fine.length; i++) { const a = fine[i], b = fine[(i + 1) % fine.length]; far.push(far[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const len = far[fine.length], n = Math.round(len / STEP), step = len / n, t = { key, name: T.name, look: T.look, wide: T.wide, len, n, step, x: [], z: [], y: [], h: [], k: [] };
  for (let i = 0, j = 0; i < n; i++) {
    while (far[j + 1] < i * step) j++;
    const u = (i * step - far[j]) / (far[j + 1] - far[j]), a = fine[j], b = fine[(j + 1) % fine.length];
    t.x.push(a[0] + (b[0] - a[0]) * u); t.z.push(a[1] + (b[1] - a[1]) * u); t.y.push(a[2] + (b[2] - a[2]) * u);
  }
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; t.h.push(Math.atan2(t.x[b] - t.x[a], -(t.z[b] - t.z[a]))); }
  const raw = t.h.map((_, i) => wrap(t.h[(i + 1) % n] - t.h[(i + n - 1) % n]) / (2 * step));
  t.k = raw.map((_, i) => { let s = 0; for (let o = -3; o <= 3; o++) s += raw[(i + o + n) % n]; return s / 7; });
  t.pads = T.pads.map(([at, d]) => ({ s: at * len, d }));
  t.gifts = T.gifts.flatMap((at, row) => [-0.72, -0.24, 0.24, 0.72].map((u) => ({ row, s: at * len, d: u * (T.wide - 1) })));
  t.ice = T.ice.map(([a, b]) => [a * len, b * len]);
  return (made[key] = t);
}

export const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** A distance along the lap, from 0 up to the length. */
export const lapped = (t, s) => ((s % t.len) + t.len) % t.len;

/** Where (x, z) is on the track: { i, s, d, h, y, k }. `near` is the sample it was at a moment ago;
    looking only around it keeps a car on its own piece of road where two run side by side. */
export function locate(t, x, z, near) {
  const all = near === undefined, from = all ? 0 : near - 9, to = all ? t.n - 1 : near + 9; let best = 1e9, i = 0;
  for (let q = from; q <= to; q++) { const j = (q + t.n) % t.n, a = x - t.x[j], b = z - t.z[j], e = a * a + b * b; if (e < best) { best = e; i = j; } }
  const h = t.h[i], a = x - t.x[i], b = z - t.z[i], along = a * Math.sin(h) - b * Math.cos(h), j = (i + (along < 0 ? t.n - 1 : 1)) % t.n, u = Math.min(1, Math.abs(along) / t.step);
  const hh = h + wrap(t.h[j] - h) * u, mx = t.x[i] + (t.x[j] - t.x[i]) * u, mz = t.z[i] + (t.z[j] - t.z[i]) * u;
  return { i, s: lapped(t, i * t.step + along), d: (x - mx) * Math.cos(hh) + (z - mz) * Math.sin(hh), h: hh, y: t.y[i] + (t.y[j] - t.y[i]) * u, k: t.k[i] };
}
/** The other way round: { x, z, y, h } of the spot d to the right of the line at s. */
export function spot(t, s, d = 0) {
  const q = lapped(t, s) / t.step, i = Math.floor(q) % t.n, j = (i + 1) % t.n, u = q - Math.floor(q), h = t.h[i] + wrap(t.h[j] - t.h[i]) * u;
  return { x: t.x[i] + (t.x[j] - t.x[i]) * u + Math.cos(h) * d, z: t.z[i] + (t.z[j] - t.z[i]) * u + Math.sin(h) * d, y: t.y[i] + (t.y[j] - t.y[i]) * u, h };
}
export const onIce = (t, s) => t.ice.some(([a, b]) => s > a && s < b);
