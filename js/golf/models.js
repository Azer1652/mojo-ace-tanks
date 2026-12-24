// Everything there is to see on a hole: felt, borders, snow, and the toys on it.
// The toys come from art/golf.py and art/common.py. Those that do not move are baked together, so a hole takes only a few draws.
import * as T from '../../vendor/three.min.js';
import { COLORS, bake, shared, toyMaterial, hatOn } from '../models.js';
import { toy } from '../toys.js';
import '../toys/golf.js';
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

// ---------- felt, ice and water ----------
let wool = null;
/** Fine fibres, tiled over the felt. */
const fibres = () => wool || (wool = texture(256, 256, (g) => {
  const rnd = dice(5); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
  for (let k = 0; k < 5200; k++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.3, l = 3 + rnd() * 9, v = rnd() < 0.5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${0.07 + rnd() * 0.17})`; g.lineWidth = 0.7 + rnd() * 0.9; for (const [i, j] of [[0, 0], [256, 0], [0, 256], [-256, 0], [0, -256]]) { g.beginPath(); g.moveTo(x + i, y + j); g.quadraticCurveTo(x + i + Math.cos(a) * l * 0.5 + rnd() * 3, y + j + Math.sin(a) * l * 0.5, x + i + Math.cos(a) * l, y + j + Math.sin(a) * l); g.stroke(); } }
}, { repeat: true }));
/** Woollen cloth: fibres close by, and a soft bright nap where you look along it. Only what is green on the map is wool. */
function cloth(o) {
  const m = new T.MeshLambertMaterial(o);
  m.onBeforeCompile = (s) => {
    s.uniforms.wool = { value: fibres() };
    s.vertexShader = 'varying vec2 vFloor;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor=position.xz;');
    s.fragmentShader = 'varying vec2 vFloor;uniform sampler2D wool;\n' + s.fragmentShader
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat isWool=smoothstep(.01,.09,diffuseColor.g-max(diffuseColor.r,diffuseColor.b));float nap=texture2D(wool,vFloor*.62).r-.5+(texture2D(wool,vFloor.yx*.17).r-.5)*.7;diffuseColor.rgb*=1.+nap*mix(.22,1.15,isWool);')
      .replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*isWool*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.)*.5;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'cloth'; return m;
}
/** A soft-edged heap of blobs along a line: how snow lies on a carpet. */
const fluffy = (g, poly, s, rnd, X, Z, ink, size) => poly.forEach(([x, z], i) => { const [bx, bz] = poly[(i + 1) % poly.length], n = Math.ceil(Math.hypot(bx - x, bz - z) / 0.22); for (let k = 0; k < n; k++) { const t = (k + rnd()) / n, r = (0.3 + rnd() * 0.7) * size * s, px = X(x + (bx - x) * t + (rnd() - 0.5) * 0.16), pz = Z(z + (bz - z) * t + (rnd() - 0.5) * 0.16), gr = g.createRadialGradient(px, pz, 0, px, pz, r); gr.addColorStop(0, ink + '1)'); gr.addColorStop(0.55, ink + '.75)'); gr.addColorStop(1, ink + '0)'); g.fillStyle = gr; g.fillRect(px - r, pz - r, 2 * r, 2 * r); } });

/** The felt, with everything painted on it. */
export function makeFelt(C, look) {
  const { x0, x1, z0, z1 } = C.box, s = Math.min(44, 1900 / Math.max(x1 - x0, z1 - z0)), w = Math.ceil((x1 - x0) * s), h = Math.ceil((z1 - z0) * s), X = (x) => (x - x0) * s, Z = (z) => (z - z0) * s, rnd = dice(C.id.length * 77 + w);
  const map = texture(w, h, (g) => {
    g.fillStyle = look.felt; g.fillRect(0, 0, w, h);
    // Mown up and down, in soft bands.
    for (let z = Math.floor(z0 / 4) * 4; z < z1; z += 4) { const gr = g.createLinearGradient(0, Z(z), 0, Z(z + 4)); for (const [at, v] of [[0, 0], [0.06, 1], [0.44, 1], [0.56, -1], [0.94, -1], [1, 0]]) gr.addColorStop(at, v > 0 ? 'rgba(190,255,150,.15)' : v < 0 ? 'rgba(0,50,40,.16)' : 'rgba(90,150,95,0)'); g.fillStyle = gr; g.fillRect(0, Z(z), w, 4 * s); }
    // Worn and fresh spots, large and faint.
    for (let k = 0; k < (w * h) / 26000; k++) { const x = rnd() * w, y = rnd() * h, r = (1 + rnd() * 2.6) * s, gr = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < 0.5 ? '255,255,200' : '0,40,30'; gr.addColorStop(0, `rgba(${c},.07)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    // Slopes are darker on the way down, with arrows that point there.
    if (C.slope) {
      for (let y = 0; y < h; y += 6) { const gz = grad(C, 0, z0 + y / s)[1]; if (Math.abs(gz) > 0.01) { g.fillStyle = gz > 0 ? `rgba(225,255,170,${Math.min(0.2, gz * 0.4)})` : `rgba(0,45,50,${Math.min(0.26, -gz * 0.7)})`; g.fillRect(0, y, w, 6); } }
      for (let z = z0 + 1; z < z1 - 1; z += 1.8) { const gz = grad(C, 0, z)[1]; if (Math.abs(gz) < 0.06) continue; g.lineCap = g.lineJoin = 'round'; for (let x = -3; x <= 3; x += 3) { const d = gz > 0 ? -0.36 : 0.36; for (const [lw, c, o] of [[0.3, '0,40,30', 0.35], [0.2, '240,255,225', 1]]) { g.strokeStyle = `rgba(${c},${Math.min(0.5, Math.abs(gz) * 0.95) * o})`; g.lineWidth = lw * s; g.beginPath(); g.moveTo(X(x - 0.55), Z(z - d)); g.lineTo(X(x), Z(z + d)); g.lineTo(X(x + 0.55), Z(z - d)); g.stroke(); } } }
    }
    // A finer cut around the hole.
    { const [x, z] = C.hole, r = 2.5 * s, gr = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r); gr.addColorStop(0, 'rgba(215,255,170,.2)'); gr.addColorStop(0.9, 'rgba(215,255,170,.13)'); gr.addColorStop(1, 'rgba(215,255,170,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(x), Z(z), r, 0, 7); g.fill(); }
    for (const p of C.patches) {
      const poly = covered(C, p); g.save(); trace(g, poly, X, Z);
      if (p.k === 'snow') {
        g.restore(); g.save(); fluffy(g, poly, s, rnd, X, Z, 'rgba(0,45,40,', 0.62); fluffy(g, poly, s, rnd, X, Z, 'rgba(233,242,255,', 0.42); trace(g, poly, X, Z); g.fillStyle = '#eef5ff'; g.fill(); g.clip();
        for (let k = 0; k < 420; k++) { const x = rnd() * w, y = rnd() * h, r = (0.25 + rnd() * 0.8) * s, gr = g.createRadialGradient(x, y - r * 0.3, 0, x, y, r), c = rnd() < 0.55 ? '150,180,225' : '255,255,255'; gr.addColorStop(0, `rgba(${c},.34)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
      } else if (p.k === 'ice') {
        const cx = p.r ? X(p.x) : X((poly[0][0] + poly[Math.floor(poly.length / 2)][0]) / 2), cz = p.r ? Z(p.z) : Z((poly[0][1] + poly[Math.floor(poly.length / 2)][1]) / 2), gr = g.createRadialGradient(cx, cz, 0, cx, cz, 9 * s); (look.ice || ['#2f86b8', '#4fa3cd', '#79bfdd']).forEach((c, k) => gr.addColorStop([0, 0.7, 1][k], c)); g.fillStyle = gr; g.fill(); g.clip();
        for (let k = 0; k < 90; k++) { const x = rnd() * w, y = rnd() * h, r = (0.5 + rnd() * 1.6) * s, q = g.createRadialGradient(x, y, 0, x, y, r), c = rnd() < 0.5 ? '12,80,130' : '190,232,248'; q.addColorStop(0, `rgba(${c},.26)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } // clear and cloudy spots
        g.lineCap = 'round'; const crack = (x, y, a, l, lw) => { let [px, py] = [x, y]; for (let k = 0; k < 5; k++) { a += (rnd() - 0.5) * 0.9; const qx = px + Math.cos(a) * l * s, qy = py + Math.sin(a) * l * s; for (const [d, c, f] of [[0.05, '30,100,150', 0.35], [0, '255,255,255', 0.8]]) { g.strokeStyle = `rgba(${c},${f * Math.min(1, lw * 14)})`; g.lineWidth = lw * s; g.beginPath(); g.moveTo(px + d * s, py + d * s); g.lineTo(qx + d * s, qy + d * s); g.stroke(); } if (lw > 0.03 && rnd() < 0.7) crack(qx, qy, a + (rnd() < 0.5 ? 0.9 : -0.9), l * 0.6, lw * 0.55); px = qx; py = qy; lw *= 0.8; } };
        const lo = poly.reduce((a, [x, z]) => [Math.min(a[0], X(x)), Math.min(a[1], Z(z)), Math.max(a[2], X(x)), Math.max(a[3], Z(z))], [1e9, 1e9, -1e9, -1e9]), area = ((lo[2] - lo[0]) * (lo[3] - lo[1])) / s / s; for (let k = 0; k < area / 9; k++) crack(lo[0] + rnd() * (lo[2] - lo[0]), lo[1] + rnd() * (lo[3] - lo[1]), rnd() * 6.3, 0.8, 0.055);
        g.restore(); g.save(); fluffy(g, poly, s, rnd, X, Z, 'rgba(240,249,255,', 0.3); // frost along the edge
      } else if (p.k === 'water') {
        const ring = Array.from({ length: 40 }, (_, k) => [p.x + Math.cos((k * Math.PI) / 20) * (p.r + 0.16), p.z + Math.sin((k * Math.PI) / 20) * (p.r + 0.16)]); fluffy(g, ring, s, rnd, X, Z, 'rgba(236,246,255,', 0.62);
        const gr = g.createRadialGradient(X(p.x), Z(p.z), 0, X(p.x), Z(p.z), p.r * s); for (const [at, c] of [[0, '#04203f'], [0.62, '#0a3f6e'], [0.86, '#1b6f9f'], [0.95, '#49a9c9'], [1, '#0d3a5c']]) gr.addColorStop(at, c); g.fillStyle = gr; g.beginPath(); g.arc(X(p.x), Z(p.z), p.r * s, 0, 7); g.fill();
      } else { g.fillStyle = '#23232c'; g.fill(); }
      g.restore();
    }
    // Shade along the borders and around the posts, as if light struggles to get into the corners.
    g.lineJoin = 'round'; for (const poly of [C.outline, ...C.blocks.map((b) => b.poly)]) { trace(g, poly, X, Z); for (let k = 0; k < 30; k++) { g.lineWidth = (3 - k * 0.095) * s; g.strokeStyle = `rgba(0,28,30,${0.009 + k * 0.0008})`; g.stroke(); } }
    for (const p of [...C.posts, ...C.pipes.map((q) => ({ x: q.in[0], z: q.in[1], r: q.r + 0.4 }))]) { const r = (p.r + 0.75) * s, gr = g.createRadialGradient(X(p.x), Z(p.z), p.r * s * 0.6, X(p.x), Z(p.z), r); gr.addColorStop(0, 'rgba(0,20,25,.5)'); gr.addColorStop(1, 'rgba(0,20,25,0)'); g.fillStyle = gr; g.beginPath(); g.arc(X(p.x), Z(p.z), r, 0, 7); g.fill(); }
  }, { flat: true });
  const m = new T.Mesh(sheet(C, C.outline, 0, (x, z) => [X(x) / w, Z(z) / h]), cloth({ map })); m.receiveShadow = true;
  return m;
}
/** The knitted mat you start from. */
export function makeMat(C) {
  const map = texture(384, 256, (g) => {
    const rnd = dice(3), W = 384, L = 256; g.fillStyle = '#b3202a'; g.fillRect(0, 0, W, L);
    const px = 8, dot = (x, y, c) => { g.fillStyle = c; g.fillRect(x * px, y * px, px, px); }; // drawn in stitches of 8
    for (let x = 0; x < 48; x++) for (let y = 0; y < 32; y++) { const e = Math.min(x, y, 47 - x, 31 - y); if (e === 0 || e === 3) dot(x, y, '#f4ead8'); else if ((e === 1 || e === 2) && (x + y) % 4 < 2) dot(x, y, '#1f7a48'); }
    for (const cx of [11, 24, 36]) for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const a = Math.abs(i), b = Math.abs(j); if ((a === b && a < 6) || (!a && b < 7) || (!b && a < 7) || (a + b === 5 && a !== 0 && b !== 0 && Math.abs(a - b) === 3) || (a + b === 1)) dot(cx + i, 16 + j, '#f4ead8'); }
    for (let x = 0; x < 48; x++) for (let y = 0; y < 32; y++) { g.strokeStyle = 'rgba(40,0,10,.28)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x * px, y * px + 1); g.lineTo(x * px + px / 2, y * px + px - 1); g.lineTo(x * px + px, y * px + 1); g.stroke(); g.fillStyle = `rgba(${rnd() < 0.5 ? '255,255,255' : '0,0,0'},.05)`; g.fillRect(x * px, y * px, px, px); }
  }, { flat: true });
  const [x, z] = C.tee, W = 1.35, L = 0.9, pos = [], uv = [], idx = []; // it lies on the slope, like the felt
  for (let j = 0; j <= 2; j++) for (let i = 0; i <= 2; i++) { const a = x + (i - 1) * W, b = z + (j - 1) * L; pos.push(a, height(C, a, b) + 0.025, b); uv.push(i / 2, j / 2); } for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = j * 3 + i; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ map, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.receiveShadow = true; return m;
}
/** The time, for everything that ripples. */
export const clock = { value: 0 };
/** What ice and water reflect; water also ripples and catches the light. It only adds light, so what is under it stays as painted. */
export function makeShine(C, p) {
  const wet = p.k === 'water', m = new T.MeshStandardMaterial({ color: wet ? 0x8094a0 : 0x5c6870, metalness: 1, roughness: wet ? 0.12 : 0.2, transparent: true, blending: T.AdditiveBlending, depthWrite: false });
  m.onBeforeCompile = (s) => {
    s.uniforms.now = clock; s.vertexShader = 'varying vec2 vFloor;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFloor=position.xz;');
    s.fragmentShader = 'varying vec2 vFloor;uniform float now;\nvec2 swell(vec2 p,vec2 d,float f,float v,float a){return d*cos(dot(p,d)*f+now*v)*a;}\n' + s.fragmentShader
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 sw=' + (wet ? 'swell(vFloor,vec2(.8,.6),2.3,1.5,.1)+swell(vFloor,vec2(-.5,.87),3.7,2.1,.085)+swell(vFloor,vec2(.2,-.98),6.1,2.9,.06)+swell(vFloor,vec2(-.94,-.34),9.7,3.7,.04)' : 'swell(vFloor,vec2(.8,.6),1.1,0.,.022)+swell(vFloor,vec2(-.4,.9),2.3,0.,.016)') + ';normal=normalize(normal+(viewMatrix*vec4(sw.x,0.,sw.y,0.)).xyz);')
      .replace('#include <opaque_fragment>', (wet ? 'vec2 c1=vFloor*1.7+sw*5.;float net=abs(sin(c1.x+now*.6)+sin(c1.y*1.3-now*.5)+sin((c1.x+c1.y)*.8+now*.7));outgoingLight+=vec3(.16,.42,.5)*pow(max(0.,1.-net),4.)*.7;' : '') + '\n#include <opaque_fragment>')
      .replace('#include <colorspace_fragment>', '#include <colorspace_fragment>\ngl_FragColor.rgb*=gl_FragColor.rgb*' + (wet ? '.8' : '.62') + ';'); // only what is bright shows
  };
  m.customProgramCacheKey = () => 'shine' + wet; const o = new T.Mesh(sheet(C, covered(C, p), 0.02), m); o.renderOrder = 1; return o;
}

// ---------- borders ----------
// [out from the wall, up]. The first part is where balls bounce: straight up, exactly on the wall.
const PROFILE = [[0, -0.7], [0, 0.4], [0.03, 0.54], [0.11, 0.68], [0.23, 0.77], [0.36, 0.8], [0.49, 0.77], [0.61, 0.68], [0.69, 0.54], [RIM, 0.4], [RIM, -1.6]];
const LONG = PROFILE.map((p, i) => PROFILE.slice(1, i + 1).reduce((a, q, j) => a + Math.hypot(q[0] - PROFILE[j][0], q[1] - PROFILE[j][1]), 0));
/** Which way is out, at every corner of a closed line: [x, z, outX, outZ, how sharp]. */
function corners(poly) {
  let area = 0; poly.forEach(([x, z], i) => { const [bx, bz] = poly[(i + 1) % poly.length]; area += x * bz - bx * z; }); const turn = Math.sign(area);
  const nrm = (q, r) => { const x = r[0] - q[0], z = r[1] - q[1], l = Math.hypot(x, z); return [(z / l) * turn, (-x / l) * turn]; };
  return { turn, list: poly.map((p, i) => { const b = poly[(i + 1) % poly.length], m = nrm(poly[(i + poly.length - 1) % poly.length], p), n = nrm(p, b), k = 1 + m[0] * n[0] + m[1] * n[1]; return { p, b, n, o: [(m[0] + n[0]) / k, (m[1] + n[1]) / k], sharp: 2 - k }; }) };
}
/** Sweeps the border's profile along the outline. */
function sweep(C) {
  const { turn, list } = corners(C.outline), pos = [], uv = [], idx = [], line = [];
  for (const { p, b, n, o } of list) {
    line.push({ p, o });
    if (C.slope) { const L = Math.hypot(b[0] - p[0], b[1] - p[1]), c = Math.floor(L / 0.8); for (let j = 1; j < c; j++) line.push({ p: [p[0] + ((b[0] - p[0]) * j) / c, p[1] + ((b[1] - p[1]) * j) / c], o: n }); }
  }
  line.push(line[0]); let u = 0;
  const N = PROFILE.length, ring = (q) => { for (let j = 0; j < N; j++) { const [o, y] = PROFILE[j], x = q.p[0] + q.o[0] * o, z = q.p[1] + q.o[1] * o; pos.push(x, height(C, q.p[0], q.p[1]) + y, z); uv.push(u / 2.4, LONG[j] / 2.4); } };
  for (let i = 0; i < line.length - 1; i++) { // corners get points of their own on both sides, so that they stay sharp
    const at = pos.length / 3; ring(line[i]); u += Math.hypot(line[i + 1].p[0] - line[i].p[0], line[i + 1].p[1] - line[i].p[1]); ring(line[i + 1]);
    for (let j = 0; j < N - 1; j++) { const a = at + j, b = at + j + 1, c = at + N + j, d = at + N + j + 1; if (turn > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Candy: broad slanted stripes with a thin one between them. */
const candy = ([a, b]) => texture(256, 256, (g) => {
  g.fillStyle = a; g.fillRect(0, 0, 256, 256); const slant = (from, wide, ink) => { g.fillStyle = ink; for (const o of [-256, 0, 256]) { g.beginPath(); g.moveTo(from + o, 0); g.lineTo(from + wide + o, 0); g.lineTo(from + wide + o + 256, 256); g.lineTo(from + o + 256, 256); g.fill(); } };
  for (const o of [0, 128]) { slant(o, 58, b); slant(o + 86, 9, b); slant(o - 5, 5, 'rgba(0,0,0,.09)'); slant(o + 58, 5, 'rgba(0,0,0,.09)'); }
}, { repeat: true });
/** Timber: beams with a grain, and a nail at either end. */
const timber = ([a, b]) => texture(512, 256, (g) => {
  const rnd = dice(21); g.fillStyle = a; g.fillRect(0, 0, 512, 256);
  for (let k = 0; k < 90; k++) { const y = rnd() * 256, amp = 2 + rnd() * 5; g.strokeStyle = rnd() < 0.7 ? b : '#e2ab6c'; g.globalAlpha = 0.12 + rnd() * 0.32; g.lineWidth = 0.8 + rnd() * 2.6; g.beginPath(); for (let x = 0; x <= 512; x += 32) g[x ? 'lineTo' : 'moveTo'](x, y + Math.sin((x / 512) * 6.283 * (1 + (k % 2)) + k) * amp); g.stroke(); }
  g.globalAlpha = 1; for (const x of [0, 512]) { const gr = g.createLinearGradient(x - 16, 0, x + 16, 0); gr.addColorStop(0, 'rgba(50,22,5,0)'); gr.addColorStop(0.42, 'rgba(50,22,5,.45)'); gr.addColorStop(0.5, 'rgba(30,12,2,.95)'); gr.addColorStop(0.58, 'rgba(255,220,170,.3)'); gr.addColorStop(1, 'rgba(255,220,170,0)'); g.fillStyle = gr; g.fillRect(x - 16, 0, 32, 256); }
  for (const x of [34, 478]) for (let y = 21; y < 256; y += 42.7) { g.fillStyle = 'rgba(40,18,4,.6)'; g.beginPath(); g.arc(x, y + 1.5, 6, 0, 7); g.fill(); g.fillStyle = '#d8b27a'; g.beginPath(); g.arc(x, y, 4.4, 0, 7); g.fill(); }
}, { repeat: true });
export function makeBorder(C, look) {
  const wood = look.edge === 'timber', map = (wood ? timber : candy)(look.rim), g = sweep(C); if (wood) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 0.75, u.getY(i)); }
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: wood ? 0.62 : 0.2, side: T.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- never in the way ----------
/** The ball that the camera follows, and whether it does (w). */
export const spy = { value: new T.Vector4() };
/** Whatever stands between you and your ball, or right in front of the camera, dissolves. */
function dissolving(m) {
  const first = m.onBeforeCompile, key = m.customProgramCacheKey(); m.userData.keep = true;
  m.onBeforeCompile = (s, r) => {
    first.call(m, s, r); s.uniforms.spy = spy;
    s.vertexShader = 'varying vec3 vSeen;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 seen=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nseen=instanceMatrix*seen;\n#endif\nvSeen=(modelMatrix*seen).xyz;');
    s.fragmentShader = 'varying vec3 vSeen;uniform vec4 spy;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      vec3 toIt=vSeen-cameraPosition,toBall=spy.xyz-cameraPosition;float dIt=length(toIt),dBall=length(toBall),gone=max(1.-smoothstep(3.5,6.,dIt),smoothstep(.988,.996,dot(toIt,toBall)/(dIt*dBall))*(1.-smoothstep(.8,.94,dIt/dBall))*.92)*spy.w;
      if(gone>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))+.001)discard;`);
  };
  m.customProgramCacheKey = () => key + 'seen'; return m;
}
const stuff = dissolving(toyMaterial());

// ---------- what is on the course ----------
const RED = 0xd42b2b, BLUE = 0x2f6fd0, GREEN = 0x2f9a55, PLUM = 0x8a4fd0;
const kits = new Map(), KITS = {
  lamp: () => [['lamp'], ['lantern', null, [0, 3.26, 0]]],
  elf: () => [['elf'], ['hat-elf', null, [0, 1.93, 0.02], [-0.06, 0, 0.06], 0.74]],
  penguin: () => [['penguin'], ['hat-bobble', null, [0, 1.62, 0.02], [-0.08, 0, 0.1], 0.64]],
  frosty: () => [['snowman-post'], ['hat-snowman', null, [0, 2.92, 0], [0, 0, -0.08], 0.62]],
  sled: () => [['sled'], ['parcel', GREEN, [-0.08, 0.5, 0.5], [0, 0.2, 0], 0.82], ['parcel', PLUM, [0.12, 0.5, -0.38], [0, -0.3, 0], 0.62], ['parcel', RED, [-0.05, 1.15, 0.5], [0, 0.6, 0], 0.46]],
  bench: () => [['bench'], ['parcel', BLUE, [0.72, 0.66, -0.05], [0, 0.4, 0], 0.42]],
  gifts: () => [['parcel', RED, [0, 0, 0], [0, 0.3, 0], [1.15, 1.25, 1.15]], ['parcel', GREEN, [1.05, 0, 0.35], [0, -0.4, 0], 0.85], ['parcel', PLUM, [0.35, 0, -0.95], [0, 0.9, 0], 0.7]],
  gate: () => [['mill'], ['foot', null, [3, 0, 0]], ['foot', null, [-3, 0, 3], [0, Math.PI, 0]], ...[-1, 1].flatMap((s) => [['lantern', null, [s * 2.55, 1.7, 0.36], [0, 0, 0], 0.72], ['parcel', s > 0 ? RED : BLUE, [s * 3.6, 1.84, 0.95], [0, s * 0.5, 0], 0.8]])],
  train: () => {
    const W = (x, y, s, c) => [-1, 1].map((q) => ['wheel', c, [x, y, q * 0.72], [0, 0, x], s]);
    return [['engine'], ...[2.0, 2.78, 3.56].flatMap((x) => W(x, 0.4, 1, RED)), ['wagon', BLUE, [-0.42, 0, 0]], ['wagon', RED, [-3.12, 0, 0]], ...[-1.08, 0.24].flatMap((x) => W(x, 0.35, 0.87, RED)), ...[-3.78, -2.46].flatMap((x) => W(x, 0.35, 0.87, BLUE)),
      ['parcel', RED, [-1.0, 0.72, 0.08], [0, 0.2, 0], 0.76], ['parcel', GREEN, [-0.24, 0.72, -0.1], [0, -0.3, 0], [0.66, 0.95, 0.66]], ['parcel', PLUM, [0.36, 0.72, 0.14], [0, 0.5, 0], 0.55], ['xmas-far', null, [-3.12, 0.78, 0], [0, 0, 0], 0.37]];
  },
};
/** A toy by name, or a few that belong together, as one shape. They are kept, for the next hole. */
function kit(name, paint = null) { const k = name + paint; if (!kits.has(k)) kits.set(k, KITS[name] ? bake(KITS[name]().map((p) => [p[0], p[1] === undefined ? null : p[1], ...p.slice(2)])) : toy(name, paint === null ? undefined : paint)); return kits.get(k); }
const solid = (g, m = stuff) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };

/** Everything that never moves: blocks, posts, chimneys, and the posts and snow on the borders. */
export function makeFixtures(C, look) {
  const parts = [], rnd = dice(C.id.length * 131 + C.outline.length), { list } = corners(C.outline), paint = [RED, BLUE, PLUM];
  C.blocks.forEach(({ look, poly: [[x0, z0], , [x1, z1]] }, k) => { if (look === 'gift') parts.push([kit('gift', paint[k % 3]), null, [(x0 + x1) / 2, 0, (z0 + z1) / 2], [0, 0, 0], [(x1 - x0) / 7.1, 1, (z1 - z0) / 2.6]]); });
  for (const p of C.posts) { const y = height(C, p.x, p.z); if (p.look === 'cane') parts.push([kit('cane-post'), null, [p.x, y, p.z], [0, 0, 0], p.r / 0.35]); else if (p.look === 'snowman') parts.push([kit('frosty'), null, [p.x, y, p.z], [0, 0, 0], p.r]); }
  for (const p of C.pipes) parts.push([kit('pit'), null, [p.in[0], 0, p.in[1]], [0, 0.3, 0], p.r / 0.95], [kit('arch'), null, [p.out[0], 0, p.out[1]], [0, Math.atan2(...p.dir), 0]]);
  for (const p of C.patches) if (p.k === 'push') { const poly = covered(C, p), [dx, dz] = p.dir, along = poly.map(([x, z]) => x * dx + z * dz), side = poly.map(([x, z]) => x * dz - z * dx), mid = (Math.min(...side) + Math.max(...side)) / 2, wide = Math.max(...side) - Math.min(...side); for (const a of [Math.min(...along), Math.max(...along)]) parts.push([new T.CylinderGeometry(0.16, 0.16, wide, 10), 0xc9ced8, [dx * a + dz * mid, -0.09, dz * a - dx * mid], [H, 0, Math.atan2(-dz, dx)]]); } // rollers of the belt
  for (const { p, b, n, o, sharp } of list) {
    if (sharp > 0.08) parts.push([kit('corner', look.post), null, [p[0] + o[0] * 0.4, height(C, ...p), p[1] + o[1] * 0.4]]);
    const L = Math.hypot(b[0] - p[0], b[1] - p[1]); for (let t = 0.9 + rnd() * 3; t < L - 1; t += 1.6 + rnd() * 4.4) { const x = p[0] + ((b[0] - p[0]) * t) / L, z = p[1] + ((b[1] - p[1]) * t) / L, [gx, gz] = grad(C, x, z), up = Math.atan((gx * (b[0] - p[0]) + gz * (b[1] - p[1])) / L); parts.push([kit('lump'), null, [x + n[0] * 0.37, height(C, x, z) + 0.74, z + n[1] * 0.37], new T.Euler(0, Math.atan2(-(b[1] - p[1]), b[0] - p[0]), up, 'YZX'), [0.45 + rnd() * 0.75, 0.45 + rnd() * 0.25, 0.8]]); }
  }
  return solid(bake(parts.map((p) => (p[3] && p[3].isEuler ? [p[0], p[1], p[2], new T.Euler().setFromRotationMatrix(new T.Matrix4().makeRotationFromEuler(p[3])).toArray().slice(0, 3), p[4]] : p))));
}
/** A Christmas pudding that knocks balls away. */
export function makePudding(p, y) { const m = solid(toy('pudding')); m.position.set(p.x, y, p.z); m.scale.setScalar(p.r); return m; }
/** The windmill over a gate: a tower to roll under, and its sails. */
export function makeMill(g, depth) {
  const root = new T.Group(), glass = toyMaterial(), tower = solid(kit('gate').clone(), glass), sails = solid(toy('sails'), glass); // its own material: it turns to glass when a ball is behind it
  tower.scale.set((g.bx - g.ax) / 3, 1, depth / 3); sails.position.set(0, 4.05, -0.35);
  root.add(tower, sails); root.position.set((g.ax + g.bx) / 2, 0, g.az); return { root, sails, glass };
}
/** A bar of candy turning on a post. */
export function makeSpinner(m) {
  const n = Math.max(1, Math.round(m.len / 1.9)), k = m.len / n, w = m.r / 0.35, bar = kit('bar'), knob = kit('knob'); // n lengths of candy, with a golden knob at either end
  return solid(bake([['hub'], ...Array.from({ length: n }, (_, i) => [bar, null, [0, 0, (2 * i + 1 - n) * k], [0, 0, 0], [w, 1, k / 1.9]]), [knob, null, [0, 0, m.len], [0, 0, 0], w], [knob, null, [0, 0, -m.len], [0, Math.PI, 0], w]].map((q) => [q[0], null, ...q.slice(2)])));
}
/** The toy train, along x, and its rails, from one tunnel to the other. */
export function makeTrain(C, m) {
  const a = C.box.x0 - 4, b = C.box.x1 + 4, n = Math.ceil((b - a) / 0.9), rail = solid(bake(Array.from({ length: n }, (_, k) => [kit('sleeper'), null, [a + (k + 0.5) * 0.9, 0, m.az]]))); rail.castShadow = false;
  return { train: solid(kit('train').clone()), rails: rail };
}

/** A round hole you can look into, one wide: a cup, or a chimney. */
function makeHole(look, { deep = 1.5, wall = 0xf2f4fa, brick = 0 } = {}) {
  const m = new T.Mesh(new T.CircleGeometry(1, 36).rotateX(-H), new T.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { sun: { value: new T.Vector2(look.dir[0], look.dir[2]).normalize() }, deep: { value: deep }, wall: { value: new T.Color(wall) }, brick: { value: brick }, lit: { value: look.cup || 0.8 } },
    vertexShader: 'varying vec3 vAt,vEye;void main(){vAt=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // Follows the line of sight down until it meets the wall or the floor.
    fragmentShader: `varying vec3 vAt,vEye;uniform vec2 sun;uniform float deep,brick,lit;uniform vec3 wall;
      void main(){vec3 d=normalize(vAt-vEye);vec2 p=vAt.xz;float a=dot(d.xz,d.xz),b=dot(p,d.xz),t=(-b+sqrt(max(0.,b*b-a*(dot(p,p)-1.))))/max(a,1e-5);vec3 q=vAt+d*t;float down=-q.y/deep;vec3 c;
        if(down>1.){q=vAt+d*(deep/-d.y);c=wall*.07*(1.2-length(q.xz));}
        else{float side=dot(-normalize(q.xz),sun),sunny=smoothstep(.1,.9,side)*(1.-smoothstep(.12,.42,down));c=wall*(mix(.62,.05,sqrt(down))+sunny*.75);
          if(brick>0.){vec2 w=vec2(atan(q.z,q.x)*2.55,down*deep*3.2);w.x+=floor(w.y)*.5;vec2 f=abs(fract(w)-.5);c*=max(f.x*.75,f.y)>.41?.45:.85+.3*fract(sin(dot(floor(w),vec2(12.9,78.2)))*437.5);}}
        gl_FragColor=vec4(c*lit,1.-smoothstep(.985,1.,length(p)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); m.renderOrder = 1; return m;
}
export const makePit = (p, look) => { const m = makeHole(look, { deep: 2.2, wall: 0x8a3524, brick: 1 }); m.scale.setScalar(p.r); m.position.set(p.in[0], 0.02, p.in[1]); return m; };
/** The hole itself, with its metal rim. Scale it for bigger ones. */
export function makeCup(look) { const o = new T.Group(), hole = makeHole(look), rim = new T.Mesh(toy('rim'), shared); hole.scale.setScalar(CUP); rim.scale.setScalar(CUP); rim.receiveShadow = true; o.add(hole, rim); return o; }
/** Shows from far away where the hole is: a shaft of light, and a ring on the felt. */
export function makeBeacon(look) {
  const mat = (map) => new T.MeshBasicMaterial({ map, color: look.beam || 0xfff0b8, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false });
  const beam = new T.Mesh(new T.CylinderGeometry(1.5, 0.62, 7, 24, 1, true).translate(0, 3.5, 0), mat(texture(4, 64, (g) => { const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#000'); gr.addColorStop(1, '#5a5a5a'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64); })));
  const ring = new T.Mesh(new T.PlaneGeometry(2, 2).rotateX(-H), mat(texture(128, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 63); for (const [at, c] of [[0, '#000'], [0.62, '#1c1c1c'], [0.84, '#b0b0b0'], [0.9, '#d8d8d8'], [1, '#000']]) gr.addColorStop(at, c); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); })));
  beam.renderOrder = ring.renderOrder = 3; const root = new T.Group(); root.add(beam, ring); return { root, beam, ring };
}
export function makeFlag() {
  const root = new T.Group(), pole = solid(toy('pole')), cloth = new T.PlaneGeometry(1.95, 1.2, 12, 4).translate(-1.02, 4.46, 0), P = cloth.attributes.position;
  for (let i = 0; i < P.count; i++) { const out = Math.max(0, (-P.getX(i) - 1.3) / 0.7), mid = 1 - Math.abs(P.getY(i) - 4.46) / 0.6; P.setX(i, P.getX(i) + out * mid * 0.42); } // a swallow's tail
  const flag = new T.Mesh(cloth, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.75, map: texture(256, 160, (g) => {
    g.fillStyle = '#cf2028'; g.fillRect(0, 0, 256, 160); g.strokeStyle = '#ffd76a'; g.lineWidth = 9; g.beginPath(); g.moveTo(256, 9); g.lineTo(4, 9); g.lineTo(60, 80); g.lineTo(4, 151); g.lineTo(256, 151); g.stroke();
    g.translate(150, 80); g.strokeStyle = '#fff'; g.lineCap = 'round'; for (let k = 0; k < 6; k++) { g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -50); g.stroke(); g.lineWidth = 6; for (const [y, l] of [[-24, 13], [-37, 11]]) { g.beginPath(); g.moveTo(-l, y - l * 0.8); g.lineTo(0, y); g.lineTo(l, y - l * 0.8); g.stroke(); } g.rotate(Math.PI / 3); }
  }) })); flag.castShadow = true; root.add(pole, flag); return { root, cloth, still: P.array.slice() };
}
/** Makes the flag wave. */
export function wave({ cloth, still }, t) {
  const P = cloth.attributes.position, N = cloth.attributes.normal;
  for (let i = 0; i < P.count; i++) { const x = -still[i * 3], y = still[i * 3 + 1], a = t * 5.5 - x * 3.4 + y * 0.8, amp = 0.17 * x; P.setZ(i, Math.sin(a) * amp + Math.sin(a * 1.9 + 1) * amp * 0.25); P.setY(i, y - 0.05 * x * x + Math.sin(a - 0.6) * 0.03 * x); const s = Math.cos(a) * amp * 3.4, l = Math.hypot(s, 1); N.setXYZ(i, -s / l, 0, 1 / l); }
  P.needsUpdate = N.needsUpdate = true;
}
/** A ball in someone's colour. It rolls, while the hat stays on top. */
export function makeBall(p) {
  const root = new T.Group(), roll = new T.Mesh(toy('ball', COLORS[p.color % 8].hex), shared), hat = new T.Mesh(bake(hatOn(p.hat, 0, 0, 0)), shared);
  roll.rotation.set(0.55, 0, 0.4); roll.scale.setScalar(R); hat.scale.setScalar(R * 0.98); roll.castShadow = hat.castShadow = roll.receiveShadow = true; root.add(roll, hat); return { root, roll, hat };
}
/** Soft shade right under balls, so that they stand on the felt also where the sun does not reach. */
export function makeBlobs(n) {
  const map = texture(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,12,14,.8)'); gr.addColorStop(0.35, 'rgba(0,12,14,.5)'); gr.addColorStop(1, 'rgba(0,12,14,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); });
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-H), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); m.frustumCulled = false; m.renderOrder = 2; m.count = 0; return m;
}
/** A conveyor belt: ribbed rubber with arrows that keep moving. */
export function makeBelt(C, p) {
  const map = texture(128, 256, (g) => {
    g.fillStyle = '#2c2c36'; g.fillRect(0, 0, 128, 256); for (let y = 0; y < 256; y += 16) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, y, 128, 4); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(0, y + 4, 128, 3); }
    g.lineCap = g.lineJoin = 'round'; for (const y of [0, 128, 256]) for (const [lw, c] of [[27, 'rgba(0,0,0,.45)'], [20, '#f5b52a'], [7, '#ffe08a']]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(30, y + 24); g.lineTo(64, y - 18); g.lineTo(98, y + 24); g.stroke(); }
  }, { repeat: true });
  const [dx, dz] = p.dir, m = new T.Mesh(sheet(C, covered(C, p), 0.03, (x, z) => [(x * dz - z * dx) / 1.75, (x * dx + z * dz) / 3.5]), new T.MeshStandardMaterial({ map, roughness: 0.55 })); m.receiveShadow = true; return m;
}

// ---------- around it ----------
const away = (C, x, z) => { let d = 1e9; for (const s of C.segs) { const dx = s.bx - s.ax, dz = s.bz - s.az, t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / (dx * dx + dz * dz))), e = Math.hypot(x - s.ax - dx * t, z - s.az - dz * t); if (e < d) d = e; } return inside(C.outline, x, z) ? -d : d; };
const swell = (x, z) => Math.sin(x * 0.21 + 1.3) * Math.cos(z * 0.17) + 0.5 * Math.sin(x * 0.47 + z * 0.39), smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const line = (C) => C.movers.find((m) => m.k === 'shuttle');
/** Height of the snow around the course: flat beside it, then dunes, and hills far away. */
export function drift(C, x, z, d = away(C, x, z)) {
  const base = height(C, x, z); if (d < 0.3) return base - 0.55;
  const t = line(C), calm = t && Math.abs(z - t.az) < 3.4 ? 0 : 1; // no snow on the line
  return base + (d < 1.2 ? 0.12 : 0.12 + smooth((d - 1.2) / 9) * (0.9 + swell(x, z) * 1.1)) * calm - (1 - calm) * 0.02 + smooth((d - 14) / 62) * (7.5 + swell(x * 0.32 + 9, z * 0.32) * 4.5);
}
/** Lines of a grid: close together from a to b, further and further apart beyond. */
const lines = (a, b, step, reach) => { const n = Math.ceil((b - a) / step), out = Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n); for (let s = step, d = 0; d < reach;) { s *= 1.24; d += s; out.push(b + d); out.unshift(a - d); } return out; };
export function makeSnow(C, look, lamps = []) {
  const { x0, x1, z0, z1 } = C.box, X = lines(x0 - 9, x1 + 9, 1.25, 105), Z = lines(z0 - 9, z1 + 9, 1.25, 105), pos = [], col = [], idx = [], tint = new T.Color(), warm = new T.Color(...(look.pool || [1, 1, 1]));
  for (const z of Z) for (const x of X) {
    const d = away(C, x, z); pos.push(x, drift(C, x, z, d), z); let k = 0; for (const [a, b] of lamps) k = Math.max(k, 1 - Math.hypot(x - a, z - b) / 5.5);
    tint.setRGB(1, 1, 1).lerp(warm, smooth(k)).multiplyScalar(1 - 0.22 * Math.max(0, 1 - Math.abs(d) / 2.2)); col.push(tint.r, tint.g, tint.b); // light under the lamps, shade beside the border
  }
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < X.length - 1; i++) { const a = j * X.length + i, b = a + X.length; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new T.Mesh(g, snowy({ color: look.white || 0xf4f9ff, emissive: 0xdfeaff, emissiveIntensity: look.snow }, 7)); o.receiveShadow = true; return o;
}
const BULBS = [0xff4b45, 0xffc93d, 0x4fe08a, 0x55b4ff, 0xff7ac0];
/** The board with the name of the hole. */
function makeBoard(C) {
  const map = texture(512, 256, (g) => {
    g.fillStyle = '#7a4524'; g.fillRect(0, 0, 512, 256); const rnd = dice(8); for (let k = 0; k < 60; k++) { g.strokeStyle = rnd() < 0.6 ? 'rgba(50,20,5,.25)' : 'rgba(230,170,110,.16)'; g.lineWidth = 1 + rnd() * 2; const y = rnd() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + rnd() * 14 - 7, 340, y + rnd() * 14 - 7, 512, y); g.stroke(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const say = (t, y, size, c, wide) => { do g.font = `900 ${size}px system-ui, sans-serif`; while (g.measureText(t).width > wide && (size -= 3) > 20); g.fillStyle = 'rgba(30,10,0,.75)'; g.fillText(t, 258, y + 5); g.fillStyle = c; g.fillText(t, 256, y); };
    say(C.name, 84, 66, '#fff6e4', 470); say(`Par ${C.par}`, 186, 78, '#ffd25a', 400); g.strokeStyle = 'rgba(255,240,215,.55)'; g.lineWidth = 4; for (const x of [70, 370]) { g.beginPath(); g.moveTo(x, 186); g.lineTo(x + 72, 186); g.stroke(); }
  });
  const m = dissolving(new T.MeshStandardMaterial({ map, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 })); m.userData.keep = false; return new T.Mesh(new T.PlaneGeometry(2.56, 1.28).rotateY(Math.PI), m);
}
/** Trees, houses, lamps and all who came to watch. Low things stand near the border, tall ones where they are never between you and your ball. */
export function makeScenery(C, look) {
  const rnd = dice(C.id.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7)), { x0, x1, z0, z1 } = C.box, used = [], bulk = [], glow = [], root = new T.Group(), train = line(C), mid = [(x0 + x1) / 2, (z0 + z1) / 2];
  const ground = (x, z) => drift(C, x, z), track = (z, r) => train && Math.abs(z - train.az) < 3.6 + r, free = (x, z, r) => !track(z, r) && !used.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r), towards = (x, z, a, b) => Math.atan2(x - a, z - b);
  const put = (name, x, z, s, turn, r, paint = null, lift = -0.06) => { bulk.push([kit(name, paint), null, [x, ground(x, z) + lift, z], [0, turn, 0], s]); used.push([x, z, r]); };
  // Places beside the border, all the way around.
  const rim = (off, step) => corners(C.outline).list.flatMap(({ p, b, n }) => { const L = Math.hypot(b[0] - p[0], b[1] - p[1]), k = Math.max(1, Math.round(L / step)); return Array.from({ length: k }, (_, i) => { const t = (i + 0.5) / k; return [p[0] + (b[0] - p[0]) * t + n[0] * off, p[1] + (b[1] - p[1]) * t + n[1] * off]; }); }).filter(([x, z]) => away(C, x, z) > off - 0.3);
  /** The free place beside the border that is closest to a and b. */
  const spot = (a, b, off, r, ok = () => true) => rim(off, 0.8).filter(([x, z]) => free(x, z, r) && ok(x, z)).sort((p, q) => Math.hypot(p[0] - a, p[1] - b) - Math.hypot(q[0] - a, q[1] - b))[0];
  if (train) for (const s of [-1, 1]) { const x = s > 0 ? x1 + 2.6 : x0 - 2.6; bulk.push([kit('tunnel'), null, [x, 0, train.az], [0, s > 0 ? 0 : Math.PI, 0]]); for (const k of [-1, 1]) { bulk.push([kit('lantern'), null, [x - s * 0.42, 1.48, train.az + k * 1.98], [0, 0, 0], 0.68]); glow.push([x - s * 0.42, 1.85, train.az + k * 1.98, 1.7, 0xffc46a]); } used.push([x + s * 6, train.az, 7]); }
  const [tx, tz] = C.tee, [hx, hz] = C.hole; let board = null;
  // The board, an elf at the tee, a penguin at the hole, a bench halfway, and a sled that has just come in.
  { const p = spot(tx - 7, tz + 10, 2.5, 1.6, (x, z) => z > tz + 6); if (p) { board = p; const turn = towards(p[0], p[1], tx, tz - 6); put('board', p[0], p[1], 1, turn, 3); const o = makeBoard(C); o.position.set(p[0] - Math.sin(turn) * 0.1, ground(...p) + 1.66, p[1] - Math.cos(turn) * 0.1); o.rotation.y = turn; root.add(o); } }
  { const p = spot(tx + 6, tz + 6, 1.9, 0.8, (x, z) => z > tz + 3); if (p) put('elf', p[0], p[1], 0.8, towards(p[0], p[1], tx, tz + 1), 2.2); }
  { const p = spot(hx + 3, hz + 3, 1.8, 0.8); if (p) { put('penguin', p[0], p[1], 0.85, towards(p[0], p[1], hx, hz), 0.8); const q = spot(...p, 1.9, 0.6); if (q) put('penguin', q[0], q[1], 0.55, towards(q[0], q[1], hx, hz), 0.6); } }
  { const p = spot(x1 + 2, mid[1] + 3, 2.5, 1.2); if (p) put('bench', p[0], p[1], 1, towards(p[0], p[1], ...mid), 1.5); }
  { const p = spot(x0 - 2, mid[1] + 2, 3, 1.3); if (p) put('sled', p[0], p[1], 1, towards(p[0], p[1], hx, hz) + 0.8, 1.5); }
  // Lamps with strings of lights from one to the next.
  const lamps = []; for (const [x, z] of rim(1.65, 7.5)) if (z > tz + 1.5 && free(x, z, 0.5) && !(board && z < board[1] + 1 && (x > tx) === (board[0] > tx)) && !lamps.some(([a, b]) => Math.hypot(a - x, b - z) < 5.2)) lamps.push([x, z]); for (const [x, z] of lamps) { put('lamp', x, z, 1, rnd() * 0.6 + towards(x, z, ...mid), 0.6, null, 0); glow.push([x, ground(x, z) + 3.75, z, 3.6, 0xffb95a]); }
  const wire = [], bulb = BULBS.map((c) => toy('bulb', 0xffffff, { bulbr: c }));
  lamps.forEach(([x, z], i) => {
    const [a, b] = lamps[(i + 1) % lamps.length], L = Math.hypot(a - x, b - z), y0 = ground(x, z) + 3.15, y1 = ground(a, b) + 3.15; if (lamps.length < 2 || L > 12.5 || L < 3 || (train && (z < train.az) !== (b < train.az))) return;
    if ([0.25, 0.5, 0.75].some((t) => away(C, x + (a - x) * t, z + (b - z) * t) < 0.8)) return;
    const n = Math.round(L / 0.95), at = (t) => [x + (a - x) * t, y0 + (y1 - y0) * t - Math.sin(Math.PI * t) * L * 0.09, z + (b - z) * t];
    for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 1) / n), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); wire.push([p, q, l]); if (k) { bulk.push([bulb[(k + i) % 5], null, [p[0], p[1] - 0.04, p[2]], [0, k, 0], 0.9]); glow.push([p[0], p[1] - 0.2, p[2], 0.75, BULBS[(k + i) % 5]]); } }
  });
  if (wire.length) { const rod = new T.CylinderGeometry(0.022, 0.022, 1, 3, 1, true), e = new T.Euler(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); for (const [p, r, l] of wire) { e.setFromQuaternion(q.setFromUnitVectors(up, new T.Vector3((r[0] - p[0]) / l, (r[1] - p[1]) / l, (r[2] - p[2]) / l))); bulk.push([rod, 0x1d3a2a, [(p[0] + r[0]) / 2, (p[1] + r[1]) / 2, (p[2] + r[2]) / 2], [e.x, e.y, e.z], [1, l, 1]]); } }
  // Toys and stretches of fence near the border.
  for (const [x, z] of rim(2.7, 3.1)) {
    if (z < tz + 1 || !free(x, z, 1) || rnd() < 0.3) continue; const r = rnd(), turn = towards(x, z, ...mid);
    if (r < 0.3) put('gifts', x, z, 0.8 + rnd() * 0.3, rnd() * 6.3, 1.1); else if (r < 0.52) { put('fence', x, z, 1, turn, 1.4, null, 0); } else if (r < 0.68) put('cane', x, z, 0.6 + rnd() * 0.25, rnd() * 6.3, 0.8); else if (r < 0.84) put('lolly', x, z, 0.65 + rnd() * 0.2, turn, 0.8); else put('frosty', x, z, 0.55 + rnd() * 0.15, turn, 1);
  }
  // Houses with their lights on, and trees: small ones first, tall ones further away.
  const trees = [], want = { house: 4, xmas: 4, tree: 27 };
  for (let k = 0; k < 1400 && (want.house || want.xmas || want.tree); k++) {
    const x = x0 - 19 + rnd() * (x1 - x0 + 38), z = z0 - 5 + rnd() * (z1 - z0 + 27), d = away(C, x, z), kind = want.house ? 'house' : want.xmas ? 'xmas' : 'tree'; if (d < 4.6 || d > 19 || (z < 3 && Math.abs(x - tx) < 11)) continue;
    if (kind === 'house') { if (d < 8.5 || d > 15 || (want.house > 1 && z < mid[1] - 4) || !free(x, z, 4.4)) continue; const s = 1.15 + rnd() * 0.35, turn = towards(x, z, ...mid) + rnd() * 0.5 - 0.25; put('house-far', x, z, s, turn, 3.4, null, -0.2); glow.push([x - Math.sin(turn) * 1.7 * s, ground(x, z) + 1.3 * s, z - Math.cos(turn) * 1.7 * s, 4.6, 0xffa94e]); want.house--; }
    else if (kind === 'xmas') { if (d < 7 || d > 13 || !free(x, z, 3.4)) continue; const s = 0.95 + rnd() * 0.45; put('xmas-far', x, z, s, rnd() * 6.3, 2.2, null, -0.1); glow.push([x, ground(x, z) + 5.4 * s, z, 2.4, 0xffd86a]); want.xmas--; if (rnd() < 0.7) { const a = x + 1.9, b = z - 1.6; bulk.push([kit('gifts'), null, [a, ground(a, b) - 0.05, b], [0, rnd() * 6, 0], 0.9]); used.push([a, b, 1]); } }
    else { const s = d < 7.5 ? 0.45 + rnd() * 0.25 : 0.85 + rnd() * 0.6; if (!free(x, z, 1.5 * s)) continue; trees.push([x, ground(x, z) - 0.1, z, s, rnd() * 6.3]); used.push([x, z, 1.3 * s]); want.tree--; }
  }
  // Woods on the hills.
  const woods = []; for (let k = 0; k < 900 && woods.length < 130; k++) { const x = mid[0] + (rnd() - 0.5) * 190, z = mid[1] + (rnd() - 0.5) * 190, d = away(C, x, z); if (d < 19 || d > 80 || swell(x * 0.6 + 4, z * 0.6) < -0.15 || (z < z0 - 6 && Math.abs(x - mid[0]) < 24)) continue; woods.push([x, ground(x, z) - 0.2, z, 1 + rnd() * 1.3, rnd() * 6.3]); }
  const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), many = (name, list, shade) => { if (!list.length) return; const o = new T.InstancedMesh(toy(name), stuff, list.length); list.forEach(([x, y, z, s, turn], i) => o.setMatrixAt(i, m.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, turn), new T.Vector3(s, s, s)))); o.castShadow = o.receiveShadow = shade; root.add(o); };
  many('tree', trees, true); many('pine', woods, false); root.add(solid(bake(bulk))); if (look.halo) root.add(makeHalos(glow, look.halo)); root.userData.lamps = lamps; return root;
}
/** A soft light around every lamp. */
function makeHalos(list, strong) {
  const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('size', new T.Float32BufferAttribute(list.map((p) => p[3]), 1)); g.setAttribute('ink', new T.Float32BufferAttribute(list.flatMap((p) => c.set(p[4]).toArray()), 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { strong: { value: strong }, tall: { value: 900 } },
    vertexShader: 'attribute float size;attribute vec3 ink;varying vec3 vInk;uniform float tall;void main(){vInk=ink;vec4 m=modelViewMatrix*vec4(position,1.);m.xyz*=1.-.5/max(1.,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=min(256.,tall*projectionMatrix[1][1]*.5*size/max(1.,-m.z));}',
    fragmentShader: 'varying vec3 vInk;uniform float strong;void main(){float d=length(gl_PointCoord-.5)*2.,a=max(0.,1.-d);gl_FragColor=vec4(vInk*a*a*strong,1.);}' }));
  o.onBeforeRender = (r) => { o.material.uniforms.tall.value = r.domElement.height; }; o.renderOrder = 3; return o;
}
