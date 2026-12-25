// The mountain tops of sled bumping, in pieces that can shake and fall, the sea of clouds below them, the peaks around, and the bears on their sleds.
// The toys come from art/sled.py; what is different for every round is made here.
import * as T from '../../vendor/three.min.js';
import { COLORS, bake, shared, toyMaterial, hatOn } from '../models.js';
import { toy } from '../toys.js';
import '../toys/golf.js';
import '../toys/sled.js';
import { dice, haze } from '../sky.js';
import { snowy } from '../scene.js';
import { BALL, WARN } from './sim.js';

const H = Math.PI / 2, TAU = Math.PI * 2, smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
export const BERTHS = 7, WIRE = 4.7, CAR = 1.3; // cable cars; how high their wire hangs; how big they are
/** How high the top is at a place, when nothing tips over. It is a little round, so that you see it is a mountain. */
export function high(L, x, z) {
  if (L.crest) { const d = Math.hypot(x, z) - L.crest; return -L.hump * d * d; }
  if (L.mids.length > 1) { const d = Math.min((x - L.mids[0][0]) ** 2, (x - L.mids[1][0]) ** 2) + z * z; return -Math.min(0.42, L.hump * d); }
  return -L.hump * (x * x + z * z);
}

// ---------- what the tops look like ----------
/** What is painted on a top: (g, one metre in pixels, L, dice, look). The middle of the canvas is the middle of the mountain. */
const blot = (g, x, y, r, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, c + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
/** Old tracks of runners. */
function scratches(g, m, R, rnd, n, c = '#ffffff', a = 0.5) { g.lineCap = 'round'; g.strokeStyle = c; for (let k = 0; k < n; k++) { let x = (rnd() - 0.5) * 2 * R * m, y = (rnd() - 0.5) * 2 * R * m, h = rnd() * 6.3; const bend = (rnd() - 0.5) * 0.09, l = 14 + rnd() * 30, twin = rnd() < 0.6; g.globalAlpha = a * (0.3 + rnd() * 0.7); g.lineWidth = m * 0.035; const pts = []; for (let j = 0; j < l; j++) { pts.push([x, y, h]); x += Math.cos(h) * m * 0.16; y += Math.sin(h) * m * 0.16; h += bend; } for (const o of twin ? [-0.36, 0.36] : [0]) { g.beginPath(); pts.forEach(([a1, b1, h1], j) => g[j ? 'lineTo' : 'moveTo'](a1 - Math.sin(h1) * o * m, b1 + Math.cos(h1) * o * m)); g.stroke(); } } g.globalAlpha = 1; }
function flake(g, r, c, a, w) { g.strokeStyle = c; g.globalAlpha = a; g.lineCap = 'round'; g.lineWidth = w; for (let k = 0; k < 6; k++) { g.save(); g.rotate((k * Math.PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, r); for (const [d, l] of [[0.35, 0.2], [0.56, 0.26], [0.78, 0.18]]) for (const s of [-1, 1]) { g.moveTo(0, r * d); g.lineTo(s * r * l * 0.87, r * (d + l * 0.5)); } g.stroke(); g.restore(); } g.globalAlpha = 1; }
function frozen(g, m, L, rnd, look) {
  const R = L.R; g.fillStyle = '#5cbcf2'; g.fillRect(-R * m - 60, -R * m - 60, 2 * R * m + 120, 2 * R * m + 120); for (let k = 0; k < 90; k++) blot(g, (rnd() - 0.5) * 2 * R * m, (rnd() - 0.5) * 2 * R * m, (0.6 + rnd() * 1.8) * m, ['#9be0ff', '#2f97e0', '#c4f0ff'][k % 3], 0.38);
  // Cracks deep in the ice.
  g.strokeStyle = '#e9fbff'; for (let k = 0; k < 26; k++) { let x = (rnd() - 0.5) * 2 * R * m, y = (rnd() - 0.5) * 2 * R * m, h = rnd() * 6.3; g.globalAlpha = 0.25 + rnd() * 0.4; g.lineWidth = m * (0.02 + rnd() * 0.04); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 9; j++) { h += (rnd() - 0.5) * 1.1; x += Math.cos(h) * m * 0.42; y += Math.sin(h) * m * 0.42; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; scratches(g, m, R, rnd, 34); void look;
}
/** Snow that the wind left, most of it along the edge. */
function powder(g, m, L, rnd, n = 110) { for (let k = 0; k < n; k++) { const [cx] = L.mids[k % L.mids.length], a = rnd() * 6.3, r = (L.mids.length > 1 ? L.R + L.mids[0][0] : L.R) * (0.93 + rnd() * 0.12); blot(g, (cx + Math.sin(a) * r) * m, Math.cos(a) * r * m, (0.35 + rnd() * 0.75) * m, '#ffffff', 0.75); } for (let k = 0; k < n / 5; k++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * L.R; blot(g, Math.sin(a) * r * m, Math.cos(a) * r * m, (0.4 + rnd() * 0.9) * m, '#ffffff', 0.5); } }
const PAINT = {
  dome(g, m, L, rnd) { frozen(g, m, L, rnd); flake(g, L.R * 0.6 * m, '#ffffff', 0.5, m * 0.16); powder(g, m, L, rnd); },
  snowmen(g, m, L, rnd) { frozen(g, m, L, rnd); for (const r of [0.34, 0.62, 0.88]) { g.globalAlpha = 0.45; g.strokeStyle = r === 0.62 ? '#ff7d7d' : '#ffffff'; g.lineWidth = m * 0.16; g.setLineDash([m * 0.7, m * 0.5]); g.beginPath(); g.arc(0, 0, L.R * r * m, 0, 7); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; for (const q of L.men) blot(g, q.x * m, q.z * m, 1.4 * m, '#ffffff', 0.9); powder(g, m, L, rnd); },
  twins(g, m, L, rnd) {
    frozen(g, m, L, rnd); for (const [x] of L.mids) { g.save(); g.translate(x * m, 0); flake(g, L.R * 0.24 * m, '#ffffff', 0.55, m * 0.13); g.restore(); } powder(g, m, L, rnd);
    const x1 = Math.max(...L.pieces.filter((p) => p.flat).map((p) => p.x1)); for (let x = -x1; x < x1 - 0.05; x += 0.42) { g.fillStyle = ['#a9743f', '#9a6534', '#b8834c', '#8f5c2e'][Math.floor(rnd() * 4)]; g.fillRect(x * m, -1.6 * m, 0.4 * m, 3.2 * m); g.fillStyle = 'rgba(60,30,10,.35)'; g.fillRect(x * m + 0.37 * m, -1.6 * m, 0.05 * m, 3.2 * m); for (const s of [-1.25, 1.25]) { g.fillStyle = 'rgba(40,20,10,.6)'; g.beginPath(); g.arc((x + 0.2) * m, s * m, 0.045 * m, 0, 7); g.fill(); } } for (let k = 0; k < 16; k++) blot(g, (rnd() - 0.5) * 2 * x1 * m, (rnd() < 0.5 ? -1 : 1) * (1.1 + rnd() * 0.5) * m, (0.25 + rnd() * 0.4) * m, '#ffffff', 0.8);
  },
  /** Pink icing with sprinkles. */
  ring(g, m, L, rnd) {
    const wavy = (r, a, n) => { g.beginPath(); for (let k = 0; k <= 120; k++) { const t = (k / 120) * TAU, d = r + a * Math.sin(t * n) + a * 0.5 * Math.sin(t * (n * 2 - 3) + 1); g[k ? 'lineTo' : 'moveTo'](Math.sin(t) * d * m, Math.cos(t) * d * m); } g.closePath(); };
    g.fillStyle = '#d99a56'; g.fillRect(-L.R * m - 60, -L.R * m - 60, 2 * L.R * m + 120, 2 * L.R * m + 120); for (let k = 0; k < 60; k++) blot(g, (rnd() - 0.5) * 2 * L.R * m, (rnd() - 0.5) * 2 * L.R * m, m, '#eab878', 0.5); g.fillStyle = 'rgba(120,60,20,.4)'; wavy(L.R - 0.5, 0.13, 17); g.fill(); g.fillStyle = '#ff7fbc'; wavy(L.R - 0.62, 0.13, 17); g.fill();
    for (let k = 0; k < 70; k++) blot(g, (rnd() - 0.5) * 2 * L.R * m, (rnd() - 0.5) * 1.9 * L.R * m, (0.5 + rnd()) * m, k % 2 ? '#ffa9d4' : '#ff62ab', 0.3); g.globalAlpha = 0.5; g.strokeStyle = '#ffe3f1'; g.lineWidth = m * 0.22; g.lineCap = 'round'; for (let k = 0; k < 9; k++) { const a = k * 0.7 + rnd() * 0.3; g.beginPath(); g.arc(0, 0, (L.crest + (k % 3 - 1) * 1.1) * m, a, a + 0.32); g.stroke(); } g.globalAlpha = 1;
    for (let k = 0; k < 260; k++) { const a = rnd() * 6.3, r = L.hole + 0.45 + rnd() * (L.R - L.hole - 1.3), h = rnd() * 3.2, x = Math.sin(a) * r * m, y = Math.cos(a) * r * m, l = 0.13 * m; g.lineCap = 'round'; g.lineWidth = 0.13 * m; for (const [o, c] of [[0.03 * m, 'rgba(120,20,70,.35)'], [0, ['#ffffff', '#ffd93d', '#56d6a4', '#4aa8ff', '#e8433f', '#8a4a2a'][k % 6]]]) { g.strokeStyle = c; g.beginPath(); g.moveTo(x - Math.cos(h) * l + o, y - Math.sin(h) * l + o); g.lineTo(x + Math.cos(h) * l + o, y + Math.sin(h) * l + o); g.stroke(); } }
    wavy(L.hole + 0.32, 0.08, 9); g.fillStyle = '#d99a56'; g.fill(); scratches(g, m, L.R, rnd, 18, '#ffffff', 0.35);
  },
  /** A plate from the good cupboard: white, with blue. */
  tilt(g, m, L, rnd) {
    const R = L.R; g.fillStyle = '#eef6ff'; g.fillRect(-R * m - 60, -R * m - 60, 2 * R * m + 120, 2 * R * m + 120); const blue = '#2f62c4'; g.strokeStyle = blue; for (const [r, w] of [[0.965, 0.16], [0.915, 0.045], [0.7, 0.07], [0.67, 0.03]]) { g.lineWidth = w * m; g.beginPath(); g.arc(0, 0, R * r * m, 0, 7); g.stroke(); }
    for (let k = 0; k < 16; k++) { g.save(); g.rotate((k / 16) * TAU); g.translate(0, R * 0.81 * m); const s = m * (R / 8); g.fillStyle = blue; if (k % 2) for (const [y, w] of [[-0.62, 0.3], [-0.3, 0.44], [0.05, 0.58]]) { g.beginPath(); g.moveTo(0, y * s - 0.32 * s); g.lineTo(w * s, y * s + 0.2 * s); g.lineTo(-w * s, y * s + 0.2 * s); g.fill(); } else { flake(g, 0.55 * s, blue, 0.9, 0.07 * s); } g.restore(); }
    // A sled ride in the middle.
    flake(g, R * 0.5 * m, blue, 0.22, 0.2 * m); g.globalAlpha = 0.9; g.fillStyle = blue; for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + 0.2; g.beginPath(); g.ellipse(Math.sin(a) * R * 0.58 * m, Math.cos(a) * R * 0.58 * m, 0.24 * m, 0.11 * m, -a + H, 0, 7); g.fill(); } g.globalAlpha = 1; for (let k = 0; k < 40; k++) blot(g, (rnd() - 0.5) * 2 * R * m, (rnd() - 0.5) * 2 * R * m, 1.4 * m, k % 2 ? '#ffffff' : '#cfe2fb', 0.35); scratches(g, m, R, rnd, 26, '#a9c6ec', 0.45);
  },
  /** Peppermint. */
  spin(g, m, L, rnd) {
    const R = L.R + 0.4, n = 14; g.fillStyle = '#fffaf6'; g.fillRect(-R * m, -R * m, 2 * R * m, 2 * R * m); for (let k = 0; k < n; k += 2) { g.fillStyle = '#f0596b'; g.beginPath(); g.moveTo(0, 0); for (let j = 0; j <= 20; j++) { const r = (j / 20) * R, a = (k / n) * TAU + (r / R) * 1.5; g.lineTo(Math.sin(a) * r * m, Math.cos(a) * r * m); } for (let j = 20; j >= 0; j--) { const r = (j / 20) * R, a = ((k + 1) / n) * TAU + (r / R) * 1.5; g.lineTo(Math.sin(a) * r * m, Math.cos(a) * r * m); } g.fill(); }
    for (let k = 0; k < 60; k++) blot(g, (rnd() - 0.5) * 2 * R * m, (rnd() - 0.5) * 2 * R * m, 1.5 * m, '#ffffff', 0.28); g.fillStyle = '#fffaf6'; g.beginPath(); g.arc(0, 0, R * 0.13 * m, 0, 7); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 0.3 * m; g.beginPath(); g.arc(0, 0, (L.R - 0.12) * m, 0, 7); g.stroke(); scratches(g, m, R, rnd, 26, '#ffffff', 0.5);
  },
};
// How thick a top is, the colours of its side from the top down, and how ragged it is below.
const SIDE = { dome: [1.0, [0xffffff, 0xbfe6fb, 0x7fa9d8, 0x5f6b9c], 0.5], ring: [1.5, [0xd99a56, 0xe2a765, 0xc07f3d, 0x9a5c28], 0.04], tilt: [0.5, [0xf4f9ff, 0xdfeafc, 0x9fbbe6, 0xc8d8f2], 0.02], twins: [1.0, [0xffffff, 0xbfe6fb, 0x7fa9d8, 0x5f6b9c], 0.45], snowmen: [1.0, [0xffffff, 0xbfe6fb, 0x7fa9d8, 0x5f6b9c], 0.5], spin: [0.8, [0xffffff, 0xf0596b, 0xffffff, 0xf0596b], 0.02] };

/** Shape of one piece: a grid over the top with a rounded edge, a wall, and a ragged bottom. */
function slab(L, p, id, out, thick, inks, rag, rnd, ext) {
  const { pos, nor, col, uv, pid, idx } = out, wood = p.flat, c = new T.Color(), nu = p.flat ? 6 : p.n === 1 ? 30 : Math.max(4, Math.ceil(((p.r1 + p.r0) / 2) * (TAU / p.n) / 0.45)), nv = p.flat ? 6 : 4, loop = p.n === 1 && !p.flat, mid = [p.x, p.z], pin = 0.05;
  const at = (u, v) => { if (p.flat) return [p.x0 + (p.x1 - p.x0) * u, p.z0 + (p.z1 - p.z0) * v]; const a = ((p.a + (p.b - p.a) * u) * Math.PI) / 180, r = p.r0 + (p.r1 - p.r0) * v; return [p.cx + Math.sin(a) * r, p.cz + Math.cos(a) * r]; };
  const put = (x, y, z, n, ink, k = 1, flat = 1) => { pos.push(x, y, z); nor.push(...n); c.set(ink); col.push(c.r * k, c.g * k, c.b * k); uv.push(x / ext + 0.5, 0.5 - z / ext); pid.push(id, flat); return pos.length / 3 - 1; }, up = (x, z) => { const e = 0.05, a = (high(L, x + e, z) - high(L, x - e, z)) / (2 * e), b = (high(L, x, z + e) - high(L, x, z - e)) / (2 * e), l = Math.hypot(a, 1, b); return [-a / l, 1 / l, -b / l]; };
  // Pulled in a little on all sides, so that you see where one piece ends and the next one begins.
  const inset = (x, z, d) => { if (loop) { const r = Math.hypot(x - p.cx, z - p.cz) || 1, k = Math.max(0, (r - d) / r); return [p.cx + (x - p.cx) * k, p.cz + (z - p.cz) * k]; } const l = Math.hypot(x - mid[0], z - mid[1]) || 1; return [x + ((mid[0] - x) / l) * d, z + ((mid[1] - z) / l) * d]; };
  const G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const edge = (!loop && (i === 0 || i === nu)) || j === nv || (j === 0 && !loop), q = at(i / nu, j / nv), [x, z] = edge ? inset(...q, pin + 0.05) : q; G.push(put(x, high(L, x, z) - (edge ? 0.012 : 0), z, up(x, z), 0xffffff)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + nu + 1; if (loop && !j) idx.push(G[a], G[b], G[b + 1]); else idx.push(G[a], G[b], G[a + 1], G[a + 1], G[b], G[b + 1]); }
  // Around it, from the outside: outer edge, one side, inner edge, other side.
  const ring = []; if (loop) for (let i = 0; i < nu; i++) ring.push(at(i / nu, 1)); else { for (let i = 0; i < nu; i++) ring.push(at(i / nu, 1)); for (let j = nv; j > 0; j--) ring.push(at(1, j / nv)); for (let i = nu; i > 0; i--) ring.push(at(i / nu, 0)); for (let j = 0; j < nv; j++) ring.push(at(0, j / nv)); }
  const n = ring.length, T1 = wood ? 0.24 : thick, rows = [[pin + 0.05, -0.012, 0], [pin + 0.005, -0.05, 0], [pin, -0.14, wood ? 0 : 0], [pin + 0.02, -0.14 - T1 * 0.3, 1], [pin + (rag > 0.1 ? 0.12 : 0.08), -T1 * 0.75, 2], [pin + (rag > 0.1 ? 0.5 : 0.3), -T1, 3]], lines = rows.map(([d, y, k], j) => ring.map(([x, z], i) => { const w = rag * (j > 3 ? 1 : j > 2 ? 0.25 : 0) * (0.5 + 0.5 * Math.sin(i * 2.1 + id) * Math.sin(i * 0.9 + id * 3)), [a, b] = inset(x, z, d + w * 0.35); return [a, high(L, x, z) + y - w * (0.6 + rnd() * 0.4), b, k]; }));
  const wall = lines.map((l, j) => l.map(([x, y, z, k], i) => { const A = l[(i + n - 1) % n], B = l[(i + 1) % n], tx = B[0] - A[0], tz = B[2] - A[2], t = Math.hypot(tx, tz) || 1, dn = j < 2 ? 0.75 - j * 0.35 : j > 3 ? -0.5 : 0, s = Math.sqrt(1 - dn * dn); return put(x, y, z, [(-tz / t) * -s, dn, (tx / t) * -s], wood ? [0x9a6534, 0x7c4d2a, 0x5a3418, 0x4a2a12][k] : inks[k], 1 - 0.1 * (rnd() - 0.5), 0); }));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n, a = wall[j][i], b = wall[j][k], e = wall[j + 1][i], f = wall[j + 1][k]; idx.push(a, e, b, b, e, f); }
  const low = put(mid[0], high(L, ...mid) - T1 - rag * 1.1, mid[1], [0, -1, 0], wood ? 0x4a2a12 : inks[3], 0.8, 0), last = wall[rows.length - 1]; for (let i = 0; i < n; i++) idx.push(last[i], low, last[(i + 1) % n]);
}
/** The pieces of the top in one mesh. Each moves by itself: move.value[i] is [up, turn around x, turn around z, how much it warns]. */
export function makeTop(L, look) {
  const rnd = dice(L.seed), [thick, inks, rag] = SIDE[L.key], ext = 2 * (L.R + 0.4), out = { pos: [], nor: [], col: [], uv: [], pid: [], idx: [] }, S = 1024, cv = document.createElement('canvas'), pin = []; L.pieces.forEach((p, i) => { const a = out.pos.length / 3; slab(L, p, i, out, thick, inks, rag, rnd, ext); for (let k = a; k < out.pos.length / 3; k++) pin.push(p.x, high(L, p.x, p.z), p.z); });
  cv.width = cv.height = S; const g = cv.getContext('2d'); g.translate(S / 2, S / 2); PAINT[L.key](g, S / ext, L, rnd, look); const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const geo = new T.BufferGeometry(), f = (n, v) => new T.Float32BufferAttribute(v, n); geo.setAttribute('position', f(3, out.pos)); geo.setAttribute('normal', f(3, out.nor)); geo.setAttribute('color', f(3, out.col)); geo.setAttribute('uv', f(2, out.uv)); geo.setAttribute('pid', f(2, out.pid)); geo.setAttribute('pin', f(3, pin)); geo.setIndex(out.idx);
  const move = { value: L.pieces.map(() => new T.Vector4()) }, flash = { value: 0 }, head = `attribute vec2 pid;attribute vec3 pin;uniform vec4 mv[${L.pieces.length}];varying vec3 vPc;\nvec3 lean(vec3 v,vec4 m){float a=sin(m.y),b=cos(m.y),c=sin(m.z),d=cos(m.z);v=vec3(v.x,v.y*b-v.z*a,v.y*a+v.z*b);return vec3(v.x*d-v.y*c,v.x*c+v.y*d,v.z);}\n`, body = '#include <begin_vertex>\nvec4 mm=mv[int(pid.x+.5)];transformed=lean(position-pin,mm)+pin+vec3(0.,mm.x,0.);vPc=vec3(mm.w,pid.y,0.);';
  const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: { ring: 0.5, spin: 0.32, tilt: 0.28 }[L.key] || 0.2, metalness: 0, envMapIntensity: L.key === 'ring' ? 0.4 : 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: look.stars > 100 ? 0.2 : 0.06 });
  m.onBeforeCompile = (s) => {
    s.uniforms.mv = move; s.uniforms.flash = flash; s.vertexShader = head + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=lean(objectNormal,mv[int(pid.x+.5)]);').replace('#include <begin_vertex>', body);
    s.fragmentShader = 'varying vec3 vPc;uniform float flash;\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 tex=texture2D(map,vMapUv);diffuseColor.rgb*=mix(vec3(1.),tex.rgb,step(.5,vPc.y));').replace('#include <color_fragment>', '#include <color_fragment>\nfloat bad=vPc.x*(.35+.65*flash);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.42,.36),bad*.75);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.85,mix(roughness,.75,smoothstep(.9,1.,min(tex.r,min(tex.g,tex.b)))),step(.5,vPc.y));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=diffuseColor.rgb;totalEmissiveRadiance+=vec3(1.,.07,.03)*bad*.38;');
  };
  m.customProgramCacheKey = () => 'top' + L.pieces.length; const o = new T.Mesh(geo, m); o.receiveShadow = o.castShadow = true; o.frustumCulled = false;
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.onBeforeCompile = (s) => { s.uniforms.mv = move; s.vertexShader = head + s.vertexShader.replace('#include <begin_vertex>', body); }; d.customProgramCacheKey = () => 'topd' + L.pieces.length; o.customDepthMaterial = d; return { o, move, flash };
}

// ---------- what it stands on ----------
/** A turned shape with bumps in it. rows: [height, radius, colour]. */
function pillar(x, z, rows, rnd, rough, n = 26) {
  const pos = [], col = [], idx = [], c = new T.Color(), seed = rnd() * 9; rows.forEach(([y, r, ink], j) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU, w = 1 + rough * (Math.sin(a * 3 + seed + j * 0.7) * 0.5 + Math.sin(a * 7 + j * 1.9 + seed) * 0.35 + (rnd() - 0.5) * 0.4), k = Array.isArray(ink) ? ink[(i + j * 2) % (n / 2) < n / 4 ? 0 : 1] : ink; pos.push(x + Math.sin(a) * r * w, y + (rnd() - 0.5) * rough * 0.8, z + Math.cos(a) * r * w); c.set(k); col.push(c.r, c.g, c.b); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + ((i + 1) % n), e = a + n, f = b + n; idx.push(a, e, b, b, e, f); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const ROCK = [0x6a68a0, 0x5a5892, 0x7a79b0, 0x4c4a82], WHITE = 0xffffff;
export function makeStem(L, look) {
  const rnd = dice(L.seed + 5), root = new T.Group(), rock = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true }), up = SIDE[L.key][0];
  const crag = (x, z, r, top) => { const rows = [[top, r]]; let y = top, w = r; while (y > -15) { y -= 0.8 + rnd() * 0.9; w = r * (0.86 + Math.pow((top - y) / 15, 1.7) * 2.6); const ledge = rnd() < 0.42; rows.push([y, w * (ledge ? 1.13 : 1), ledge ? WHITE : ROCK[Math.floor(rnd() * 4)]]); if (ledge) { y -= 0.35; rows.push([y, w * 1.16, ROCK[1]]); } } rows[0].push(ROCK[0]); return pillar(x, z, rows, rnd, 0.14); };
  const add = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = false; o.receiveShadow = true; root.add(o); return o; };
  if (L.key === 'ring') for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.5; add(crag(Math.sin(a) * L.crest, Math.cos(a) * L.crest, 1.0, -up * 0.8), rock); }
  else if (L.key === 'twins') for (const [x] of L.mids) add(crag(x, 0, 1.15, -up * 0.8), rock);
  else if (L.key === 'tilt') { add(crag(0, 0, 0.95, -1.5), rock); const o = new T.Mesh(toy('bauble', 0xe0342f), shared); o.scale.setScalar(0.62); o.position.y = -1.12; root.add(o); }
  else if (L.key === 'spin') { const rows = []; for (let y = -0.7; y > -16; y -= 0.55) rows.push([y, 1.15, [0xf0596b, 0xffffff]]); add(pillar(0, 0, rows, rnd, 0, 32), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.3 })); add(crag(0, 0, 1.3, -6.5), rock); }
  else add(crag(0, 0, L.R * 0.25, -up * 0.8), rock); void look; return root;
}

// ---------- clouds, and what sticks out of them ----------
const LANE = 48, CLOUD = -8.5; // how far down
/** A sea of clouds: a sheet with thousands of round heads, lit from the side of the sun. It turns very slowly. */
export function makeClouds(look, seed) {
  const rnd = dice(seed + 31), heads = [], cell = 7, grid = new Map(), key = (i, j) => i * 1000 + j; for (let k = 0; k < 520; k++) { const a = rnd() * TAU, d = 4 + Math.pow(rnd(), 0.62) * 86, r = (1.6 + rnd() * 2.4) * (1 + d / 46), h = { x: Math.sin(a) * d, z: Math.cos(a) * d, r, y: rnd() * 0.6 }; heads.push(h); for (let i = Math.floor((h.x - r) / cell); i <= Math.floor((h.x + r) / cell); i++) for (let j = Math.floor((h.z - r) / cell); j <= Math.floor((h.z + r) / cell); j++) { const q = key(i, j); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(h); } }
  const tall = (x, z) => { let s = 0; for (const h of grid.get(key(Math.floor(x / cell), Math.floor(z / cell))) || []) { const d = ((x - h.x) ** 2 + (z - h.z) ** 2) / (h.r * h.r); if (d < 1) { const v = Math.sqrt(1 - d) * h.r * 0.62 + h.y; s = Math.max(s, v); } } return s; };
  const na = 150, rows = []; for (let r = 0; r < 24; r += 0.62) rows.push(r); for (let r = 24, s = 0.7; r < 98; r += s, s *= 1.06) rows.push(r); rows.push(125); const pos = [], col = [], idx = [], sun = haze(look.puff[0]), dim = haze(look.puff[1]), rim = haze(look.puff[2]), c = new T.Color(), dir = new T.Vector3(look.dir[0], look.dir[1] * 0.42, look.dir[2]).normalize(), n = new T.Vector3();
  const hs = rows.map((r) => Array.from({ length: na }, (_, i) => { const a = (i / na) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r; return tall(x, z); })); rows.forEach((r, j) => { for (let i = 0; i < na; i++) { const a = (i / na) * TAU; pos.push(Math.sin(a) * r, hs[j][i] + smooth((r - 46) / 55) * 13, Math.cos(a) * r); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < na; i++) { const a = j * na + i, b = j * na + ((i + 1) % na); idx.push(a, a + na, b, b, a + na, b + na); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const N = g.attributes.normal; // the light is painted in: a cloud glows from the inside
  for (let j = 0, k = 0; j < rows.length; j++) for (let i = 0; i < na; i++, k++) { n.fromBufferAttribute(N, k); const l = n.dot(dir) * 0.5 + 0.5, h = Math.min(1, hs[j][i] / (1.6 + rows[j] * 0.03)); c.copy(dim).lerp(sun, Math.min(1, smooth(l * 1.08 - 0.06) * (0.28 + 0.72 * smooth(h)))).lerp(rim, 0.55 * smooth(l * 3 - 2) * h); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); const o = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true })); o.position.y = CLOUD; o.renderOrder = -2; return o;
}
/** Other peaks, with snow on them and here and there a house, a tree or a flag. The view looks to +z, so that is where the best ones are. */
export function makePeaks(L, look, glow) {
  const rnd = dice(L.seed + 77), root = new T.Group(), bulk = [], geos = [], base = L.R + 7; const spots = [[-0.55, base + 5, 3.2, 'house-far'], [0.42, base + 9, 3.8, 'xmas-far'], [-1.55, base + 3, 2.5, 'pine'], [1.5, base + 4, 2.7, 'house-far'], [0.02, base + 21, 6, 'xmas-far'], [-1.05, base + 15, 4.4, 'pine'], [1.05, base + 18, 5, 'pine'], [2.7, base + 9, 3.4, 'xmas-far'], [-2.6, base + 8, 3.2, 'house-far'], [-0.3, base + 38, 9, null], [0.65, base + 42, 10, null], [-0.8, base + 46, 11, null]];
  for (const [a0, d, r, on] of spots) {
    const a = a0 + (rnd() - 0.5) * 0.16, x = Math.sin(a) * d, z = Math.cos(a) * d, top = on ? -2.6 - rnd() * 2 - (d < base + 6 ? 1.2 : 0) : 3 + rnd() * 4, flat = on ? r * 0.55 : 0.05, rows = [[top, flat * 0.92, WHITE], [top - 0.14, flat, WHITE]]; let y = top - 0.3; while (y > CLOUD - 3) { const k = (top - y) / (top - CLOUD + 3), snow = rnd() < 0.5 - k * 0.35; rows.push([y, flat + (r * 1.5 - flat) * Math.pow(k, 0.8) * (snow ? 1.06 : 1), snow ? WHITE : ROCK[Math.floor(rnd() * 4)]]); y -= (0.5 + rnd() * 0.7) * (r / 3.4); } geos.push(pillar(x, z, rows, rnd, 0.16, 16)); const lid = new T.CircleGeometry(flat * 0.98, 16).rotateX(-H).translate(x, top + 0.02, z); lid.setAttribute('color', new T.Float32BufferAttribute(new Float32Array(lid.attributes.position.count * 3).fill(1), 3)); lid.deleteAttribute('uv'); geos.push(lid);
    if (!on) continue; const s = on === 'house-far' ? 0.62 : on === 'xmas-far' ? 0.55 : 0.8, turn = Math.atan2(x, z) + 0.3 * (rnd() - 0.5); bulk.push([on, null, [x, top - 0.05, z], [0, turn, 0], s * (r / 3.2)]); if (on === 'house-far') glow.push([x - Math.sin(turn) * 1.2, top + 0.8, z - Math.cos(turn) * 1.2, 3.4, 0xffa94e]); if (on === 'xmas-far') glow.push([x, top + 3 * (r / 3.2), z, 2.6, 0xffd86a]);
    for (let k = 0; k < 3; k++) { const b = rnd() * TAU, q = flat * 0.72; bulk.push(['pine', null, [x + Math.sin(b) * q, top - 0.05, z + Math.cos(b) * q], [0, b, 0], (0.24 + rnd() * 0.2) * (r / 3.2)]); }
  }
  const rock = new T.Mesh(merge(geos), new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true })); root.add(rock, new T.Mesh(bake(bulk), shared)); return root;
}
function merge(list) { const pos = [], nor = [], col = [], idx = []; for (const g of list) { const at = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.push(...g.attributes.color.array); for (const i of g.index.array) idx.push(at + i); g.dispose(); } const o = new T.BufferGeometry(); o.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); o.setAttribute('color', new T.Float32BufferAttribute(col, 3)); o.setIndex(idx); return o; }
/** A soft light around everything that shines. list: [x, y, z, size, colour]. */
export function makeHalos(list, strong) {
  const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('size', new T.Float32BufferAttribute(list.map((p) => p[3]), 1)); g.setAttribute('ink', new T.Float32BufferAttribute(list.flatMap((p) => c.set(p[4]).toArray()), 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { strong: { value: strong }, tall: { value: 900 } }, vertexShader: 'attribute float size;attribute vec3 ink;varying vec3 vInk;uniform float tall;void main(){vInk=ink;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(200.,tall*projectionMatrix[1][1]*.5*size/max(1.,-m.z));}', fragmentShader: 'varying vec3 vInk;uniform float strong;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(0.,1.-d),2.4)*strong;gl_FragColor=vec4(vInk*a,a);}' })); o.frustumCulled = false; o.renderOrder = 3; return o;
}

// ---------- along the edge ----------
/** Strings of lights and little flags on the outer pieces, which take them along when they fall. */
export function makeTrim(L, glow) {
  const bulk = [], own = [], add = (i, part) => { bulk.push(part); own.push(i); }, INK = [0xff4b45, 0xffc93d, 0x4fe08a, 0x55b4ff, 0xff7ac0]; let n = 0; L.pieces.forEach((p, i) => {
    if (p.flat) { for (const s of [-1, 1]) { const x = p.x0 < -0.7 ? p.x0 + 0.12 : p.x1 > 0.7 ? p.x1 - 0.12 : 0; if (x) add(i, ['cane-post', null, [x, high(L, x, 0) - 0.05, s * 1.62], [0, 0, 0], 0.5]); } return; } const R = L.mids.length > 1 ? L.R + L.mids[0][0] : L.R; if (p.r1 < R - 0.05) return; const mid = (p.a + p.b) / 2; for (let k = 0; k < 5; k++) { const a = ((p.a + ((k + 0.5) / 5) * (p.b - p.a)) * Math.PI) / 180, x = p.cx + Math.sin(a) * (p.r1 + 0.03), z = p.cz + Math.cos(a) * (p.r1 + 0.03), y = high(L, x, z) - 0.2 - 0.2 * Math.sin(((k + 0.5) / 5) * Math.PI); add(i, [toy('bulb', 0xffffff, { bulbr: INK[n++ % 5] }), null, [x, y, z], [0, a, 0], 1.25]); glow.push([x, y - 0.12, z, 1.1, INK[(n - 1) % 5], i]); }
    if (Math.round(p.a) % 2 === 0 || i % 2) { const a = ((p.a + 1.5) * Math.PI) / 180, x = p.cx + Math.sin(a) * (p.r1 - 0.02), z = p.cz + Math.cos(a) * (p.r1 - 0.02); void mid; add(i, [toy('flaglet', COLORS[i % 8].hex), null, [x, high(L, x, z), z], [0, a, 0], 0.78]); }
  });
  const g = bake(bulk), pid = new Float32Array(g.attributes.position.count), pin = new Float32Array(pid.length * 3); let at = 0; bulk.forEach(([what], k) => { const c = (typeof what === 'string' ? toy(what) : what).attributes.position.count, p = L.pieces[own[k]]; for (let j = 0; j < c; j++, at++) { pid[at] = own[k]; pin.set([p.x, high(L, p.x, p.z), p.z], at * 3); } }); g.setAttribute('pid', new T.BufferAttribute(pid, 1)); g.setAttribute('pin', new T.BufferAttribute(pin, 3)); return g;
}
export function trimMaterial(move, n) { const m = toyMaterial(), was = m.onBeforeCompile; m.onBeforeCompile = (s) => { was(s); s.uniforms.mv = move; s.vertexShader = `attribute float pid;attribute vec3 pin;uniform vec4 mv[${n}];\nvec3 lean(vec3 v,vec4 m){float a=sin(m.y),b=cos(m.y),c=sin(m.z),d=cos(m.z);v=vec3(v.x,v.y*b-v.z*a,v.y*a+v.z*b);return vec3(v.x*d-v.y*c,v.x*c+v.y*d,v.z);}\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 mm=mv[int(pid+.5)];transformed=lean(position-pin,mm)+pin+vec3(0.,mm.x,0.);'); }; m.customProgramCacheKey = () => 'trim' + n; return m; }

// ---------- sleds and bears ----------
// A bear on a sled is five things that move by themselves, and still only one draw: every corner knows which of the five it belongs to.
const MOVES = 'attribute float part;uniform mat4 bones[5];\n';
const boned = (m, bones, key) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { if (was) was(s); s.uniforms.bones = bones; s.vertexShader = MOVES + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=mat3(bones[int(part+.5)])*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(bones[int(part+.5)]*vec4(position,1.)).xyz;'); }; m.customProgramCacheKey = () => key; return m; };
/** root stands on the ground and points where it goes, rock leans and squashes, bear moves on its seat: these are only places. skin is what you see. Toys look to -z. */
export function makeRider(ink, hat, kind, crown) {
  const spot = (up, x = 0, y = 0, z = 0) => { const o = new T.Object3D(); o.position.set(x, y, z); if (up) up.add(o); return o; }, root = spot(null), rock = spot(root), sled = spot(rock), bear = spot(rock, 0, 0.36, 0.06), body = spot(bear), head = spot(bear, 0, 0.58, 0), arms = [-1, 1].map((s) => spot(bear, s * 0.22, 0.44, 0.02));
  const list = [['bumper', ink, 0], ['sled-' + (kind % 8), ink, 0], ['bear-body', ink, 1], ['bear-head', ink, 2], ...hatOn(hat, 0, 0, 0).map((h) => [h[0], h[1], 2, [0, 0.5, 0.02], 0.4]), ...(crown ? [['crown', null, 2, [0, 1.0, 0], 0.3]] : []), ['bear-arm', null, 3], ['bear-arm', null, 4]], geo = bake(list.map(([n, c, , p, s]) => [n, c, p || [0, 0, 0], [0, 0, 0], s || 1])), part = new Float32Array(geo.attributes.position.count); let at = 0; for (const [n, c, k] of list) { const l = toy(n, c === null ? undefined : c).attributes.position.count; part.fill(k, at, at + l); at += l; } geo.setAttribute('part', new T.BufferAttribute(part, 1));
  const bones = { value: [0, 1, 2, 3, 4].map(() => new T.Matrix4()) }, skin = new T.Mesh(geo, boned(toyMaterial(), bones, 'rider')); skin.customDepthMaterial = boned(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), bones, 'riderd'); skin.castShadow = true; skin.frustumCulled = false; lighter(skin); return { root, rock, sled, bear, body, head, arms, skin, bones: bones.value };
}
const GONE = new T.Matrix4().makeScale(0, 0, 0);
/** After everything has been put in its place. */
export function settleRider(k) { k.skin.visible = k.root.visible; if (!k.root.visible) return; k.root.updateMatrixWorld(true); [k.sled, k.body, k.head, k.arms[0], k.arms[1]].forEach((o, n) => k.bones[n].copy(o.visible ? o.matrixWorld : GONE)); }
/** Shadows are drawn with the simple version of a toy. */
const lighter = (m) => { const f = m.geometry.userData.far; if (!f) return; m.onBeforeShadow = (r, o, c, s, g) => g.setDrawRange(f[0], f[1]); m.onAfterShadow = (r, o, c, s, g) => g.setDrawRange(0, f[0]); };
/** How the bear holds itself. hold: hands on the rim (0) or up in the air (1). flap: panic. joy: cheering. */
export function pose(k, { t = 0, up = 0, flap = 0, joy = 0, look = 0, nod = 0, lx = 0, lz = 0 }) {
  k.arms.forEach((a, i) => { const s = i ? 1 : -1, wave = Math.sin(t * 27 + i) * flap * 0.55 + Math.sin(t * 12 + i * 2) * joy * 0.35; a.rotation.set(-0.95 * (1 - up) + lz * 0.3, 0, s * (0.55 + up * 1.95 + wave) + lx * 0.2); }); k.head.rotation.set(nod, look, Math.sin(t * 2.1) * 0.03 - lx * 0.12); k.bear.rotation.set(-lz * 0.16, 0, -lx * 0.2);
}
export const solid = (name, paint) => { const m = new T.Mesh(toy(name, paint), shared); m.castShadow = true; lighter(m); return m; };
/** Everything somebody may have on their sled: made when it is needed. */
export const EXTRA = { heavy: () => solid('weight'), grip: () => solid('cleats'), glove: () => { const m = solid('punch'); m.position.set(0, 0.42, -0.6); m.scale.setScalar(1.35); return m; }, chute: (ink) => { const m = solid('chute', ink); return m; } };
const CARE = { pudding: ['pudding', 0.62, 0xc98a4a], spikes: ['cleats', 0.62, 0xbfd4ff], glove: ['punch', 0.95, 0xff6a5a], gust: ['gust', 0.95, 0x9fe4ff] };
/** A present: the thing itself, turning around in a bubble of light. */
export function makeGift(kind) { const root = new T.Group(), [name, size, ink] = CARE[kind], m = solid(name), glow = new T.Mesh(new T.RingGeometry(0.66, 0.86, 32).rotateX(-H), new T.MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false })), beam = new T.Mesh(new T.CylinderGeometry(0.72, 0.8, 1.5, 24, 1, true).translate(0, 0.75, 0), beamy(ink)); m.scale.setScalar(size); glow.position.y = 0.04; glow.renderOrder = 3; beam.renderOrder = 4; root.add(m, glow, beam); return { root, m, glow, beam, kind }; }
const beamy = (ink) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { ink: { value: new T.Color(ink) } }, vertexShader: 'varying float vY;void main(){vY=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying float vY;uniform vec3 ink;void main(){gl_FragColor=vec4(ink*pow(1.-vY,1.6)*.5,1.);}' });
export const makeRing = (r0, r1, color, opacity = 0.9) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 48).rotateX(-H), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })); m.renderOrder = 3; m.visible = false; return m; };
/** Under your own sled: a ring that fills up until you can dash again, and an arrow that shows where you lean. full: 0 to 1; turn: where to. */
export function makeAim() {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { full: { value: 1 }, turn: { value: 0 }, much: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `
    varying vec2 vP;uniform float full,turn,much,t;void main(){float r=length(vP),a=atan(vP.x,vP.y),k=mod(a-turn+3.14159,6.28318)/6.28318,w=fwidth(r)*1.2;float band=smoothstep(.8-w,.8,r)*smoothstep(.95+w,.95,r);float on=full>=1.?1.:step(k,full);vec3 c=full>=1.?mix(vec3(1.,.86,.25),vec3(1.),.35+.35*sin(t*5.)):vec3(1.);float al=band*(on>.5?.95:.28);
      float s=sin(turn),co=cos(turn);vec2 q=vec2(vP.x*co-vP.y*s,vP.x*s+vP.y*co);float y=q.y-.98-much*.26,x=abs(q.x);float ar=smoothstep(0.,.03,.5-y-x*1.15)*smoothstep(0.,.03,y+x*.42-.06)*smoothstep(.02,.2,much);c=mix(c,vec3(1.),ar);al=max(al,ar*.95);if(al<.01)discard;gl_FragColor=vec4(c,al);}` });
  const o = new T.Mesh(new T.PlaneGeometry(3.6, 3.6).rotateX(-H), m); o.renderOrder = 3; o.visible = false; return o;
}
/** The way a big snowball is going to roll. Shows for a moment, before it is there. */
export function makeLane() { const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { on: { value: 0 }, t: { value: 0 }, far: { value: 10 } }, vertexShader: 'attribute float there;varying vec2 vU;varying float vOn;void main(){vU=uv;vOn=there;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;varying float vOn;uniform float on,t,far;void main(){if(vOn<.5)discard;float y=vU.y*far-t*7.,x=abs(vU.x-.5)*2.,v=fract(y*.55+x*.5);float a=smoothstep(0.,.08,v)*smoothstep(.5,.42,v)*smoothstep(1.,.86,x);gl_FragColor=vec4(1.,.3,.2,a*on*.72+on*.16*step(x,1.));}' }), geo = new T.PlaneGeometry(1, 1, 2, LANE), o = new T.Mesh(geo, m); geo.setAttribute('there', new T.BufferAttribute(new Float32Array((LANE + 1) * 3), 1)); o.frustumCulled = false; o.renderOrder = 2; o.visible = false; return o; }
/** Lays it over the top from (x, z), l metres in the direction (dx, dz). It follows the ground, and stops where there is none. */
export function layLane(o, x, z, dx, dz, l, w, level, there) { const p = o.geometry.attributes.position, a = o.geometry.attributes.there; for (let j = 0, k = 0; j <= LANE; j++) for (let i = 0; i < 3; i++, k++) { const s = ((LANE - j) / LANE) * l, u = (i - 1) * w * 0.5, X = x + dx * s + dz * u, Z = z + dz * s - dx * u; p.setXYZ(k, X, level(X, Z) + 0.06, Z); a.setX(k, there(X, Z) ? 1 : 0); } p.needsUpdate = a.needsUpdate = true; }
export const makeBall = () => { const m = solid('snowball'); m.geometry.computeBoundingSphere(); m.scale.setScalar(BALL / m.geometry.boundingSphere.radius); return m; };
/** Tracks of runners on the ice, which fade: short strokes, the oldest of them used again. */
export function makeTracks(n) { const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-H), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), n); m.frustumCulled = false; m.renderOrder = 1; m.instanceMatrix.setUsage(T.DynamicDrawUsage); const z = new T.Matrix4().makeScale(0, 0, 0); for (let k = 0; k < n; k++) m.setMatrixAt(k, z); return m; }
export { snowy, WARN };
