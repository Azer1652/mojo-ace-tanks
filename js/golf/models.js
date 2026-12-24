// Everything there is to see on a hole: felt, borders, snow, and the toys on it.
// Shapes that do not move are baked together, so a hole takes only a few draws.
import * as T from '../../vendor/three.min.js';
import { COLORS, bake, box, cyl, cone, ball, dome, tor, shared, toyMaterial, hatOn, props } from '../models.js';
import { snowy } from '../scene.js';
import { R, CUP, height, grad, inside } from './sim.js';

const H = Math.PI / 2;
export const RIM = 0.72; // how wide the borders are
/** Random, but the same on every device and every time. */
export function dice(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const texture = (w, h, draw, o = {}) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (o.repeat) t.wrapS = t.wrapT = T.RepeatWrapping; if (o.flat) t.flipY = false; return t; };

// ---------- flat shapes that follow the slope ----------
/** Cuts a shape down to the part where n·p <= d. */
function cut(poly, nx, nz, d) {
  const out = [];
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length], a = p[0] * nx + p[1] * nz - d, b = q[0] * nx + q[1] * nz - d; if (a <= 0) out.push(p); if (a < 0 !== b < 0 && a !== b) { const t = a / (a - b); if (t > 0 && t < 1) out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
}
/** The part of the course covered by a patch: a circle or a convex shape. */
export function covered(C, p) {
  let poly = C.outline;
  const edge = p.r ? Array.from({ length: 40 }, (_, k) => [p.x + Math.cos((k * Math.PI) / 20) * p.r, p.z + Math.sin((k * Math.PI) / 20) * p.r]) : p.poly;
  let area = 0; edge.forEach(([x, z], i) => { const [bx, bz] = edge[(i + 1) % edge.length]; area += x * bz - bx * z; });
  edge.forEach(([x, z], i) => { const [bx, bz] = edge[(i + 1) % edge.length], s = Math.sign(area), nx = (bz - z) * s, nz = -(bx - x) * s; poly = cut(poly, nx, nz, x * nx + z * nz); });
  return poly;
}
/** A sheet over `poly`, `lift` above the felt, with x and z as texture coordinates. */
export function sheet(C, poly, lift = 0, uv = (x, z) => [x, z]) {
  const pos = [], nor = [], tex = [], { x0, x1, z0, z1 } = C.box, dz = C.slope || C.mounds.length ? 0.7 : 999, dx = C.mounds.length ? 0.7 : 999;
  for (let z = z0; z < z1; z += dz) for (let x = x0; x < x1; x += dx) {
    let q = poly; if (dz < 99) q = cut(cut(q, 0, 1, z + dz), 0, -1, -z); if (dx < 99) q = cut(cut(q, 1, 0, x + dx), -1, 0, -x);
    if (q.length < 3) continue;
    const pts = q.map((p) => new T.Vector2(p[0], p[1]));
    for (const f of T.ShapeUtils.triangulateShape(pts, [])) {
      const [a, b, c] = f.map((k) => q[k]), up = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0;
      for (const p of up ? [a, b, c] : [a, c, b]) { const [gx, gz] = grad(C, p[0], p[1]), n = Math.hypot(gx, 1, gz); pos.push(p[0], height(C, p[0], p[1]) + lift, p[1]); nor.push(-gx / n, 1 / n, -gz / n); tex.push(...uv(p[0], p[1])); }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2));
  return g;
}
const trace = (g, poly, X, Z) => { g.beginPath(); poly.forEach(([x, z], k) => g[k ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.closePath(); };

/** The felt, with everything painted on it. */
export function makeFelt(C, look) {
  const { x0, x1, z0, z1 } = C.box, s = Math.min(44, 1900 / Math.max(x1 - x0, z1 - z0)), w = Math.ceil((x1 - x0) * s), h = Math.ceil((z1 - z0) * s), X = (x) => (x - x0) * s, Z = (z) => (z - z0) * s, rnd = dice(C.id.length * 77 + w);
  const map = texture(w, h, (g) => {
    g.fillStyle = look.felt; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.055)'; for (let z = Math.floor(z0); z < z1; z += 4) g.fillRect(0, Z(z), w, 2 * s); // mown in bands
    for (let k = 0; k < (w * h) / 60; k++) { g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,30,10,.08)'; g.fillRect(rnd() * w, rnd() * h, 2, 2); }
    // Slopes show as arrows pointing down.
    if (C.slope) for (let z = z0 + 1; z < z1 - 1; z += 1.8) { const gz = grad(C, 0, z)[1]; if (Math.abs(gz) < 0.06) continue; g.strokeStyle = `rgba(255,255,255,${Math.min(0.42, Math.abs(gz) * 0.8)})`; g.lineWidth = 0.2 * s; g.lineCap = g.lineJoin = 'round'; for (let x = -3; x <= 3; x += 3) { const d = gz > 0 ? -0.4 : 0.4; g.beginPath(); g.moveTo(X(x - 0.55), Z(z - d)); g.lineTo(X(x), Z(z + d)); g.lineTo(X(x + 0.55), Z(z - d)); g.stroke(); } }
    for (const p of C.patches) {
      g.save(); trace(g, covered(C, p), X, Z);
      if (p.k === 'snow') {
        g.shadowColor = 'rgba(0,40,30,.5)'; g.shadowBlur = 0.35 * s; g.fillStyle = '#f3f8ff'; g.fill(); g.shadowBlur = 0; g.clip();
        for (let k = 0; k < 260; k++) { g.fillStyle = rnd() < 0.6 ? 'rgba(150,180,220,.25)' : 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, (0.1 + rnd() * 0.35) * s, 0, 7); g.fill(); }
      } else if (p.k === 'ice') {
        g.fillStyle = '#a5dcf5'; g.fill(); g.lineWidth = 0.24 * s; g.strokeStyle = '#f4fbff'; g.stroke(); g.clip();
        g.lineWidth = 0.07 * s; for (let k = 0; k < 90; k++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = (0.6 + rnd() * 2) * s; g.strokeStyle = `rgba(255,255,255,${0.35 + rnd() * 0.5})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
      } else if (p.k === 'water') {
        g.fillStyle = '#fbfeff'; g.beginPath(); for (let k = 0; k < 26; k++) { const a = (k * Math.PI) / 13, r = p.r + (k % 2 ? 0.55 : 0.1) + rnd() * 0.2; g[k ? 'lineTo' : 'moveTo'](X(p.x + Math.cos(a) * r), Z(p.z + Math.sin(a) * r)); } g.closePath(); g.fill();
        const gr = g.createRadialGradient(X(p.x), Z(p.z), 0, X(p.x), Z(p.z), p.r * s); gr.addColorStop(0, '#06203f'); gr.addColorStop(0.8, '#0e4a7c'); gr.addColorStop(1, '#2b86b8'); g.fillStyle = gr; g.beginPath(); g.arc(X(p.x), Z(p.z), p.r * s, 0, 7); g.fill();
      } else { g.fillStyle = '#2b2b36'; g.fill(); }
      g.restore();
    }
    for (const p of C.pipes) { const [x, z] = p.in, gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), p.r * s); gr.addColorStop(0, '#0a0508'); gr.addColorStop(1, '#2a1712'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Z(z), p.r * s, 0, 7); g.fill(); }
    // The tee.
    g.fillStyle = '#c62b2b'; g.fillRect(X(C.tee[0] - 1.1), Z(C.tee[1] - 0.75), 2.2 * s, 1.5 * s); g.strokeStyle = '#fff'; g.lineWidth = 0.12 * s; g.strokeRect(X(C.tee[0] - 0.95), Z(C.tee[1] - 0.6), 1.9 * s, 1.2 * s);
    // Shade along the borders, as if light struggles to get into the corners.
    g.lineJoin = 'round'; for (const poly of [C.outline, ...C.blocks.map((b) => b.poly)]) { trace(g, poly, X, Z); for (const [lw, a] of [[2.2, 0.07], [1.4, 0.09], [0.7, 0.12]]) { g.lineWidth = lw * s; g.strokeStyle = `rgba(0,20,25,${a})`; g.stroke(); } }
    for (const p of C.posts) { const gr = g.createRadialGradient(X(p.x), Z(p.z), p.r * s * 0.7, X(p.x), Z(p.z), (p.r + 0.6) * s); gr.addColorStop(0, 'rgba(0,20,25,.4)'); gr.addColorStop(1, 'rgba(0,20,25,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(p.x), Z(p.z), (p.r + 0.6) * s, 0, 7); g.fill(); }
  }, { flat: true });
  const m = new T.Mesh(sheet(C, C.outline, 0, (x, z) => [X(x) / w, Z(z) / h]), new T.MeshStandardMaterial({ map, roughness: 0.92 })); m.receiveShadow = true;
  return m;
}

// ---------- borders ----------
const PROFILE = [[0, -0.7], [0, 0.5], [0.1, 0.68], [0.36, 0.78], [0.62, 0.68], [RIM, 0.5], [RIM, -1.6]];
/** Sweeps the border's profile along a closed line; out = 1 for borders on the outside of it. */
function sweep(C, poly, out) {
  let area = 0; poly.forEach(([x, z], i) => { const [bx, bz] = poly[(i + 1) % poly.length]; area += x * bz - bx * z; });
  const turn = Math.sign(area) * out, pos = [], uv = [], idx = [], line = [];
  poly.forEach((p, i) => {
    const a = poly[(i + poly.length - 1) % poly.length], b = poly[(i + 1) % poly.length], nrm = (q, r) => { const x = r[0] - q[0], z = r[1] - q[1], l = Math.hypot(x, z); return [(z / l) * turn, (-x / l) * turn]; }, m = nrm(a, p), n = nrm(p, b), k = 1 + m[0] * n[0] + m[1] * n[1];
    line.push({ p, o: [(m[0] + n[0]) / k, (m[1] + n[1]) / k], corner: true });
    if (C.slope) { const L = Math.hypot(b[0] - p[0], b[1] - p[1]), c = Math.floor(L / 0.8); for (let j = 1; j < c; j++) line.push({ p: [p[0] + ((b[0] - p[0]) * j) / c, p[1] + ((b[1] - p[1]) * j) / c], o: n }); }
  });
  line.push(line[0]); let u = 0;
  const N = PROFILE.length, ring = (q) => { for (let j = 0; j < N; j++) { const [o, y] = PROFILE[j], x = q.p[0] + q.o[0] * o, z = q.p[1] + q.o[1] * o; pos.push(x, height(C, q.p[0], q.p[1]) + y, z); uv.push(u / 2.2 + j * 0.09, j / (N - 1)); } };
  for (let i = 0; i < line.length - 1; i++) { // corners get points of their own on both sides, so that they stay sharp
    const at = pos.length / 3; ring(line[i]); u += Math.hypot(line[i + 1].p[0] - line[i].p[0], line[i + 1].p[1] - line[i].p[1]); ring(line[i + 1]);
    for (let j = 0; j < N - 1; j++) { const a = at + j, b = at + j + 1, c = at + N + j, d = at + N + j + 1; if (turn > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const stripes = (a, b) => texture(64, 64, (g) => { g.fillStyle = a; g.fillRect(0, 0, 64, 64); g.fillStyle = b; g.fillRect(0, 0, 32, 64); }, { repeat: true });
export function makeBorder(C, look) {
  const m = new T.Mesh(sweep(C, C.outline, 1), new T.MeshStandardMaterial({ map: stripes(...look.rim), roughness: 0.35, side: T.DoubleSide }));
  m.castShadow = m.receiveShadow = true; return m;
}

// ---------- what is on the course ----------
const gift = (parts, [[x0, z0], , [x1, z1]], c, ribbon, h = 1.5) => {
  const x = (x0 + x1) / 2, z = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
  parts.push([box(w, h, d), c, [x, h / 2, z]], [box(w + 0.06, h + 0.06, 0.5), ribbon, [x, h / 2, z]]);
  const n = Math.max(1, Math.round(w / 3.2)); for (let k = 0; k < n; k++) { const at = x0 + (w * (k + 0.5)) / n; parts.push([box(0.5, h + 0.06, d + 0.06), ribbon, [at, h / 2, z]], [tor(0.38, 0.13, 12), ribbon, [at - 0.38, h + 0.3, z], [0, 0.5, 0.5]], [tor(0.38, 0.13, 12), ribbon, [at + 0.38, h + 0.3, z], [0, -0.5, -0.5]], [ball(0.2, 8, 6), ribbon, [at, h + 0.12, z]]); }
};
const candy = (parts, x, z, r, h, y = 0) => { for (let k = 0; k < 8; k++) parts.push([cyl(r, r, h / 8, 10), k % 2 ? 0xffffff : 0xe0342f, [x, y + (h * (k + 0.5)) / 8, z]]); parts.push([ball(r * 1.25, 10, 8), 0xffffff, [x, y + h, z]]); };
/** Blocks and posts that never move. */
export function makeFixtures(C) {
  const parts = [], paint = [[0xc9302c, 0xffd23f], [0x2f6fd0, 0xffffff], [0x8a4fd0, 0xffd23f]];
  C.blocks.forEach((b, k) => { if (b.look === 'gift') gift(parts, b.poly, ...paint[k % 3]); });
  for (const p of C.posts) {
    const y = height(C, p.x, p.z);
    if (p.look === 'cane') candy(parts, p.x, p.z, p.r, 2.6, y);
    else if (p.look === 'snowman') { const k = p.r; parts.push([ball(k * 1.04, 16, 12), 0xffffff, [p.x, y + k * 0.8, p.z]], [ball(k * 0.72, 14, 10), 0xffffff, [p.x, y + k * 2.1, p.z]], [ball(k * 0.5, 12, 9), 0xffffff, [p.x, y + k * 3, p.z]], [cone(0.12 * k, 0.6 * k, 6), 0xff8a1f, [p.x, y + k * 3, p.z - k * 0.7], [-H, 0, 0]], [ball(0.075 * k, 6, 5), 0x1c1c24, [p.x - 0.18 * k, y + k * 3.18, p.z - k * 0.43]], [ball(0.075 * k, 6, 5), 0x1c1c24, [p.x + 0.18 * k, y + k * 3.18, p.z - k * 0.43]], [tor(0.5 * k, 0.14 * k), 0xd8232a, [p.x, y + k * 2.62, p.z], [H, 0, 0]], [cyl(0.42 * k, 0.42 * k, 0.6 * k), 0x23232e, [p.x, y + k * 3.6, p.z]], [cyl(0.66 * k, 0.66 * k, 0.08 * k), 0x23232e, [p.x, y + k * 3.34, p.z]]); }
  }
  for (const p of C.pipes) { // a chimney pot you can roll into, and a brick arch to come out of
    const [x, z] = p.in, a = Math.atan2(p.dir[0], p.dir[1]), [ox, oz] = p.out, sa = Math.sin(a), ca = Math.cos(a);
    parts.push([tor(p.r + 0.12, 0.2, 22), 0xb5503a, [x, 0.02, z], [H, 0, 0]], [tor(p.r + 0.12, 0.09, 22), 0xffffff, [x, 0.2, z], [H, 0, 0]]);
    for (let k = 0; k < 9; k++) { const t = Math.PI * (k / 8), u = Math.cos(t) * 1.15, v = Math.sin(t) * 1.15; parts.push([box(0.5, 0.46, 1.5), k % 2 ? 0xb5503a : 0x9c4030, [ox + ca * u - sa * 0.9, 0.35 + v, oz - sa * u - ca * 0.9], [0, a, t]]); }
    parts.push([box(2.1, 1.35, 0.1), 0x120a0c, [ox - sa * 1.5, 0.68, oz - ca * 1.5], [0, a, 0]], [dome(1.3), 0xffffff, [ox - sa * 1.0, 1.35, oz - ca * 1.0], [0, a, 0], [1, 0.5, 0.65]]);
  }
  if (!parts.length) return null;
  const m = new T.Mesh(bake(parts), shared); m.castShadow = m.receiveShadow = true; return m;
}
/** A Christmas pudding that knocks balls away. */
export function makePudding(p, y) {
  const m = new T.Mesh(bake([[ball(1, 18, 12), 0x5a3018, [0, 0.45, 0], [0, 0, 0], [1, 0.85, 1]], [dome(1.02, 18), 0xfff6e6, [0, 0.62, 0], [0, 0, 0], [0.98, 0.74, 0.98]], ...[0, 1, 2, 3, 4, 5, 6].map((k) => [ball(0.2, 8, 6), 0xfff6e6, [Math.sin(k * 0.898) * 0.9, 0.55 - (k % 3) * 0.1, Math.cos(k * 0.898) * 0.9]]), ...[0, 1, 2, 3, 4].map((k) => [ball(0.07, 6, 5), 0x1f0f08, [Math.sin(k * 1.3) * 0.97, 0.2 + (k % 2) * 0.12, Math.cos(k * 1.3) * 0.97]]), [ball(0.17, 8, 6), 0xd8232a, [0, 1.46, 0]], [cone(0.17, 0.55, 5), 0x2fa35a, [0.3, 1.4, 0], [0, 0, -1.3]], [cone(0.17, 0.55, 5), 0x2fa35a, [-0.3, 1.4, 0], [0, 0, 1.3]]]), shared);
  m.position.set(p.x, y, p.z); m.scale.setScalar(p.r); m.castShadow = true; return m;
}
/** The windmill over a gate: a tower to roll under, and its sails. */
export function makeMill(g, depth) {
  const x = (g.ax + g.bx) / 2, w = g.bx - g.ax, side = 3, parts = [], z = depth / 2, root = new T.Group(), glass = toyMaterial(); // its own material: it turns to glass when a ball is behind it
  for (const s of [-1, 1]) parts.push([box(side, 1.7, depth), 0xb98a5c, [s * (w / 2 + side / 2), 0.85, z]], [box(side + 0.1, 0.22, depth + 0.1), 0xffffff, [s * (w / 2 + side / 2), 1.75, z]]);
  parts.push([box(w + 1.4, 1.1, depth), 0xc33a34, [0, 2.3, z]], [box(w + 1.6, 0.2, depth + 0.2), 0xffffff, [0, 2.9, z]]); // over the way through
  parts.push([cyl(1.5, 2.1, 3, 8), 0xd9483f, [0, 4.4, z]], [cyl(1.62, 1.62, 0.25, 8), 0xffffff, [0, 5.9, z]], [cone(1.9, 1.7, 8), 0xf6f9ff, [0, 6.85, z]], [ball(0.24, 8, 6), 0xffd23f, [0, 7.8, z]]);
  for (const s of [-1, 1]) parts.push([box(0.55, 0.7, 0.1), 0xffe07a, [s * 0.8, 4.6, z - 1.62], [-0.18, s * -0.4, 0]]);
  const tower = new T.Mesh(bake(parts), glass); tower.castShadow = tower.receiveShadow = true;
  const arms = [[cyl(0.34, 0.34, 0.5, 12), 0xffd23f, [0, 0, 0], [H, 0, 0]]];
  for (let k = 0; k < 4; k++) { const a = k * H, s = Math.sin(a), c = -Math.cos(a), at = (r, o) => [s * r - c * o, c * r + s * o, 0.05]; arms.push([box(0.2, 3.9, 0.14), 0x7a4a2a, at(2, 0), [0, 0, a]], [box(0.95, 2.9, 0.08), 0xffffff, at(2.4, 0.42), [0, 0, a]], [box(0.95, 0.35, 0.1), 0xe0342f, at(1.6, 0.42), [0, 0, a]], [box(0.95, 0.35, 0.1), 0xe0342f, at(2.7, 0.42), [0, 0, a]], [box(0.95, 0.35, 0.1), 0xe0342f, at(3.7, 0.42), [0, 0, a]]); }
  const sails = new T.Mesh(bake(arms), glass); sails.castShadow = true; sails.position.set(0, 4.05, -0.35);
  root.add(tower, sails); root.position.set(x, 0, g.az); return { root, sails, glass };
}
/** A bar of candy turning on a post. */
export function makeSpinner(m) {
  const parts = [], n = 9; for (let k = 0; k < n; k++) parts.push([cyl(m.r, m.r, (m.len * 2) / n, 12), k % 2 ? 0xffffff : 0xe0342f, [0, 0.42, m.len * (1 - (2 * k + 1) / n)], [H, 0, 0]]);
  for (const s of [-1, 1]) parts.push([ball(m.r, 12, 9), 0xe0342f, [0, 0.42, s * m.len]]);
  parts.push([cyl(0.5, 0.6, 0.5, 14), 0xffd23f, [0, 0.55, 0]], [ball(0.3, 10, 8), 0xe0342f, [0, 0.95, 0]]);
  const o = new T.Mesh(bake(parts), shared); o.castShadow = true; return o;
}
/** The toy train, along x, and the rails and tunnels it needs. */
export function makeTrain(m) {
  const wheels = (x, n) => [-1, 1].flatMap((s) => Array.from({ length: n }, (_, k) => [cyl(0.36, 0.36, 0.16, 12), 0xffd23f, [x + (k - (n - 1) / 2) * 0.85, 0.36, s * 0.78], [H, 0, 0]]));
  const parts = [ // engine in front, a wagon of gifts, a wagon with a tree
    [box(3.0, 0.4, 1.5), 0x23232e, [2.7, 0.55, 0]], [cyl(0.68, 0.68, 1.9, 14), 0xd63a34, [3.2, 1.25, 0], [0, 0, H]], [box(1.1, 1.8, 1.6), 0x2fa35a, [1.7, 1.55, 0]], [box(1.4, 0.18, 1.9), 0xffd23f, [1.7, 2.5, 0]], [cyl(0.34, 0.2, 0.75, 10), 0x23232e, [3.7, 2.15, 0]], [ball(0.22, 8, 6), 0xfff2b0, [4.2, 1.3, 0]], [cone(0.7, 0.7, 4), 0xffd23f, [4.5, 0.45, 0], [0, 0, -H]], ...wheels(2.7, 3),
    [box(2.3, 0.35, 1.5), 0x23232e, [-0.4, 0.55, 0]], [box(2.2, 0.8, 1.5), 0x2f6fd0, [-0.4, 1.0, 0]], [box(0.8, 0.8, 0.8), 0xffd23f, [-0.9, 1.7, 0]], [box(0.7, 0.6, 0.7), 0xe0342f, [0.1, 1.6, 0.1]], ...wheels(-0.4, 2),
    [box(2.0, 0.35, 1.5), 0x23232e, [-3.1, 0.55, 0]], [box(1.9, 0.6, 1.5), 0x8a4fd0, [-3.1, 0.95, 0]], [cone(0.8, 1.2, 8), 0x1b7a45, [-3.1, 1.75, 0]], [cone(0.6, 1, 8), 0x2aa862, [-3.1, 2.4, 0]], [ball(0.16, 6, 5), 0xffd23f, [-3.1, 3, 0]], ...wheels(-3.1, 2),
  ];
  const train = new T.Mesh(bake(parts), shared); train.castShadow = true;
  const rail = []; for (let x = m.ax - 5; x <= m.bx + 5; x += 0.9) rail.push([box(0.26, 0.06, 2), 0x7a4a2a, [x, 0.03, m.az]]);
  for (const s of [-1, 1]) rail.push([box(m.bx - m.ax + 10, 0.07, 0.12), 0xc9ced8, [(m.ax + m.bx) / 2, 0.08, m.az + s * 0.72]]);
  const rails = new T.Mesh(bake(rail), shared); rails.receiveShadow = true;
  return { train, rails };
}
/** Where the train comes from: a snowy tunnel mouth at x, facing the course. */
export const tunnel = (x, z, s) => [[cyl(2.1, 2.3, 9, 16), 0xf4f8ff, [x + s * 5, 0.5, z], [0, 0, H], [1, 1, 1]], [tor(1.75, 0.35, 20), 0xb5503a, [x + s * 0.5, 0.6, z], [0, H, 0]], [cyl(1.7, 1.7, 0.1, 18), 0x120a0c, [x + s * 0.9, 0.6, z], [0, 0, H]]];

/** The hole itself: a dark cup with a bright edge. Scale it for bigger ones. */
export function makeCup() {
  const map = texture(128, 128, (g) => { const gr = g.createRadialGradient(64, 78, 6, 64, 64, 60); gr.addColorStop(0, '#1c1512'); gr.addColorStop(0.75, '#070405'); gr.addColorStop(0.86, '#2b2320'); gr.addColorStop(0.88, '#ffffff'); gr.addColorStop(1, '#e8eef6'); g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); });
  const m = new T.Mesh(new T.CircleGeometry(CUP * 1.16, 36).rotateX(-H), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 1; return m;
}
export function makeFlag() {
  const root = new T.Group(), pole = new T.Mesh(bake([[cyl(0.07, 0.07, 5.2, 8), 0xffffff, [0, 2.6, 0]], [ball(0.17, 8, 6), 0xffd23f, [0, 5.25, 0]]]), shared), cloth = new T.PlaneGeometry(1.9, 1.15, 10, 1).translate(-0.98, 4.5, 0);
  const flag = new T.Mesh(cloth, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.7, map: texture(128, 80, (g) => { g.fillStyle = '#d8232a'; g.fillRect(0, 0, 128, 80); g.fillStyle = '#fff'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(64 + Math.sin(k * 1.257) * 17, 40 - Math.cos(k * 1.257) * 17, 11, 0, 7); g.fill(); } g.beginPath(); g.arc(64, 40, 15, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(64, 40, 7, 0, 7); g.fill(); }) }));
  pole.castShadow = true; root.add(pole, flag); return { root, cloth, still: cloth.attributes.position.array.slice() };
}
/** A ball in someone's colour. It rolls, while the hat stays on top. */
export function makeBall(p) {
  const c = COLORS[p.color % 8].hex, root = new T.Group(), dots = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((v) => [ball(0.36, 10, 7), 0xffffff, v.map((k) => k * 0.72), [0, 0, 0]]);
  const roll = new T.Mesh(bake([[ball(1, 22, 16), c], ...dots]), shared), hat = new T.Mesh(bake(hatOn(p.hat, 0, 0, 0)), shared);
  roll.scale.setScalar(R); hat.scale.setScalar(R * 0.98); roll.castShadow = hat.castShadow = true; root.add(roll, hat); return { root, roll, hat };
}
/** A conveyor belt: arrows that keep moving. */
export function makeBelt(C, p) {
  const map = texture(64, 128, (g) => { g.fillStyle = '#34343f'; g.fillRect(0, 0, 64, 128); g.strokeStyle = '#ffd23f'; g.lineWidth = 12; g.lineCap = g.lineJoin = 'round'; for (const y of [0, 64, 128]) { g.beginPath(); g.moveTo(14, y + 12); g.lineTo(32, y - 10); g.lineTo(50, y + 12); g.stroke(); } }, { repeat: true });
  const [dx, dz] = p.dir, m = new T.Mesh(sheet(C, covered(C, p), 0.03, (x, z) => [(x * dz - z * dx) / 1.75, (x * dx + z * dz) / 3.5]), new T.MeshStandardMaterial({ map, roughness: 0.8 })); m.receiveShadow = true; return m;
}
/** Thin shine over ice and water. */
export function makeShine(C, p) {
  const wet = p.k === 'water', m = new T.Mesh(sheet(C, covered(C, p), wet ? 0.02 : 0.015), new T.MeshStandardMaterial({ color: wet ? 0x2f9fe0 : 0x9fe0ff, roughness: 0.06, transparent: true, opacity: wet ? 0.3 : 0.22, depthWrite: false })); return m;
}

// ---------- around it ----------
const away = (C, x, z) => { let d = 1e9; for (const s of C.segs) { const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz))), e = Math.hypot(x - s.ax - dx * t, z - s.az - dz * t); if (e < d) d = e; } return inside(C.outline, x, z) ? -d : d; };
const wave = (x, z) => Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17) + 0.5 * Math.sin(x * 0.47 + z * 0.39);
/** Height of the snow around the course. */
export function drift(C, x, z, d = away(C, x, z)) {
  const base = height(C, x, z); if (d < 0.3) return base - 0.55;
  const k = Math.min(1, Math.max(0, (d - 1.2) / 9)), calm = C.movers.some((m) => m.k === 'shuttle' && Math.abs(z - m.az) < 3.4) ? 0 : 1; // no snow on the line
  return base + (d < 1.2 ? 0.12 : 0.12 + k * k * (3 - 2 * k) * (0.9 + wave(x, z) * 1.1)) * calm - (1 - calm) * 0.02;
}
export function makeSnow(C, look) {
  const { x0, x1, z0, z1 } = C.box, m = 46, w = x1 - x0 + 2 * m, h = z1 - z0 + 2 * m, nx = Math.round(w / 1.3), nz = Math.round(h / 1.3), g = new T.PlaneGeometry(w, h, nx, nz).rotateX(-H).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), P = g.attributes.position;
  for (let i = 0; i < P.count; i++) P.setY(i, drift(C, P.getX(i), P.getZ(i)));
  g.computeVertexNormals(); const o = new T.Mesh(g, snowy({ vertexColors: false, color: 0xf4f9ff, emissive: 0xdfeaff, emissiveIntensity: look.snow }, 7)); o.receiveShadow = true; return o;
}
/** Trees, houses and other toys around the course: never where they would block the view from the tee. */
export function makeScenery(C) {
  const rnd = dice(C.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), { x0, x1, z0, z1 } = C.box, used = [], lists = {}, bulk = [];
  const put = (kind, x, z, s, turn) => { (lists[kind] = lists[kind] || []).push([x, drift(C, x, z) - 0.15, z, s, turn]); used.push([x, z, s]); };
  const train = C.movers.find((m) => m.k === 'shuttle'); if (train) bulk.push(...tunnel(C.box.x1 + 2.6, train.az, 1), ...tunnel(C.box.x0 - 2.6, train.az, -1));
  for (let k = 0; k < 900 && used.length < 64; k++) {
    const x = x0 - 26 + rnd() * (x1 - x0 + 52), z = z0 - 14 + rnd() * (z1 - z0 + 44), d = away(C, x, z), r = rnd(), near = d < 5.5;
    if (d < 2 || (train && Math.abs(z - train.az) < 4.5) || (z < 3 && Math.abs(x - C.tee[0]) < 11)) continue;
    const kind = near ? (r < 0.35 ? 'cane' : r < 0.6 ? 'snowman' : 'gift') : r < 0.62 ? 'tree' : r < 0.78 ? 'xmas' : r < 0.9 ? 'house' : 'snowman', s = near ? 0.55 + rnd() * 0.2 : 0.95 + rnd() * 0.5;
    if (used.some(([a, b, q]) => Math.hypot(a - x, b - z) < (near ? 3.2 : 3.6) * Math.max(s, q) + 0.6)) continue;
    put(kind, x, z, s, kind === 'house' ? Math.atan2(x - (x0 + x1) / 2, z - (z0 + z1) / 2) + Math.PI : rnd() * 6.3);
  }
  const root = new T.Group(), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
  const make = { ...props, gift: () => { const c = []; gift(c, [[-1, -1], 0, [1, 1]], 0xc9302c, 0xffd23f, 1.7); return bake(c); } };
  for (const [kind, list] of Object.entries(lists)) {
    const o = new T.InstancedMesh(make[kind](), shared, list.length); list.forEach(([x, y, z, s, turn], i) => o.setMatrixAt(i, m.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new T.Vector3(s, s, s)))); o.castShadow = o.receiveShadow = true; root.add(o);
  }
  if (bulk.length) { const o = new T.Mesh(bake(bulk), shared); o.castShadow = o.receiveShadow = true; root.add(o); }
  return root;
}
