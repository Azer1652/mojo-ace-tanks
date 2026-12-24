// The toys of the tank game, and what all games share: colours, hats, scenery, and bake(),
// which melts any number of parts into one mesh so a phone only has a few things to draw.
import * as T from '../vendor/three.min.js';
import { toy, surfaced, hasToy, thrifty, simple } from './toys.js';
import './toys/common.js';
import './toys/tanks.js';
import './toys/table.js';

export const COLORS = [
  { name: 'Holly red', hex: 0xe0342f }, { name: 'Spruce', hex: 0x2fa35a }, { name: 'Gold', hex: 0xf5b52a }, { name: 'Ice blue', hex: 0x3f9ff0 },
  { name: 'Sugarplum', hex: 0x9a5be0 }, { name: 'Clementine', hex: 0xff7d2b }, { name: 'Peppermint', hex: 0x35cfc0 }, { name: 'Bubblegum', hex: 0xff74b1 },
];
export const HATS = ['Santa', 'Reindeer', 'Star', 'Snowman', 'Crown', 'Pudding', 'Elf', 'Bobble'];
export const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

const V = (x, y, z) => new T.Vector3(x, y, z), O = [0, 0, 0];
/** part: [geometry or toy, colour, position, rotation?, scale?]. A toy from art/ has colours of its own; `colour` is then its paint. */
export function bake(parts) {
  const pos = [], nor = [], col = [], surf = [], idx = [], plain = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), nm = new T.Matrix3(), v = V();
  // Step by step on purpose. The iPhone's browser (26.5) was seen to trip over `for (const [what, color, p = …] of parts)`:
  // once it had compiled this for speed, nothing could be built on that page any more.
  for (let j = 0; j < parts.length; j++) {
    const o = parts[j], what = o[0], color = o[1], p = o[2] || O, r = o[3] || O, s = o[4] === undefined ? 1 : o[4], each = typeof s === 'number', g = typeof what === 'string' ? toy(what, color === null ? undefined : color) : what, at = pos.length / 3;
    m.compose(V(p[0], p[1], p[2]), q.setFromEuler(e.set(r[0], r[1], r[2])), each ? V(s, s, s) : V(s[0], s[1], s[2]));
    nm.getNormalMatrix(m); c.set(color === null ? 0xffffff : color);
    const P = g.attributes.position, Nn = g.attributes.normal, K = g.attributes.color, S = g.attributes.surf;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      if (K) col.push(K.getX(i), K.getY(i), K.getZ(i)); else col.push(c.r, c.g, c.b);
      for (let k = 0; k < 4; k++) surf.push(S ? S.array[i * 4 + k] : 0);
    }
    const f = g.userData.far, I = g.index ? g.index.array : Uint32Array.from({ length: P.count }, (_, i) => i), end = f ? f[0] : I.length;
    for (let i = 0; i < end; i++) idx.push(at + I[i]); for (let i = f ? f[0] : 0; i < (f ? f[0] + f[1] : end); i++) plain.push(at + I[i]);
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  out.setAttribute('surf', new T.BufferAttribute(new Uint8Array(surf), 4, true));
  if (plain.length < idx.length) out.userData.far = [idx.length, plain.length];
  out.setIndex(out.userData.far ? idx.concat(plain) : idx); return simple(out, false);
}
export const box = (x, y, z) => new T.BoxGeometry(x, y, z);
export const cyl = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);
export const cone = (r, h, n = 10) => new T.ConeGeometry(r, h, n);
export const ball = (r, w = 12, h = 9) => new T.SphereGeometry(r, w, h);
export const dome = (r, n = 14) => new T.SphereGeometry(r, n, 7, 0, Math.PI * 2, 0, Math.PI / 2);
export const tor = (r, t, n = 18) => new T.TorusGeometry(r, t, 7, n);
const H = Math.PI / 2;

export const toyMaterial = () => surfaced(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }));
export const shared = toyMaterial();

/** Hat number `hat`, as a part for bake() that sits at (x, y, z). */
export const hatOn = (hat, x, y, z) => [['hat-' + HATS[hat % HATS.length].toLowerCase(), null, [x, y, z]]];

export function makeTank(color, hat) {
  const c = COLORS[color % COLORS.length].hex, root = new T.Group(), hull = new T.Mesh(toy('tank-hull', c), shared), turret = new T.Mesh(bake([['tank-turret', c], ...hatOn(hat, 0, 1.12, 0.05)]), shared), barrel = new T.Mesh(toy('tank-barrel', c), shared);
  turret.position.y = 1.05; barrel.position.y = 0.42;
  turret.add(barrel); root.add(hull, turret);
  for (const m of [hull, turret, barrel]) { m.castShadow = m.receiveShadow = true; thrifty(m, 34); }
  return { root, hull, turret, barrel };
}

export const props = Object.fromEntries(['tree', 'xmas', 'house', 'snowman', 'cane', 'present', 'present2', 'present3', 'lolly'].map((k) => [k, () => toy(k)]));
const spook = surfaced(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, opacity: 0.84, emissive: 0x4a6a9a, emissiveIntensity: 0.5 }));
/** A sheet ghost in the player's colour and hat, facing -z. */
export const makeGhost = (color, hat) => new T.Mesh(bake([['ghost', new T.Color(COLORS[color % COLORS.length].hex).lerp(new T.Color(0xffffff), 0.6)], ...hatOn(hat, 0, 2, 0)]), spook);

// Shots that share a model.
const SAME = { fruitcake: 'cake', clementines: 'clementine', hail: 'sleigh', blizzard: 'boulder' };
/** The model of a shot. Those that fly nose first point along +z. */
export const shotModel = (w) => toy(hasToy('shot-' + (SAME[w] || w)) ? 'shot-' + (SAME[w] || w) : 'shot-snowball');
export const shotModels = { reindeer: () => shotModel('reindeer') };
/** Floats above whoever leads the Family Cup. */
export const makeCrown = () => new T.Mesh(toy('crown'), shared);
/** A material with something drawn on it, lit well enough to read by moonlight. */
export function sign(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45 }); // readable by moonlight
}
/** steps: [{ x, h, rank }]. Faces +z, with a banner between two candy canes behind it. */
export function makePodium(steps, w, year) {
  const g = new T.Group(), parts = [];
  for (const { x, h, rank } of steps) {
    parts.push([`step${Math.min(3, rank)}`, null, [x, 0, 0]]);
    const size = Math.min(2.6, h - 0.9), n = new T.Mesh(new T.PlaneGeometry(size, size), sign(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#8f1420'; c.font = '112px Lilita, sans-serif'; c.fillText(rank, 67, 73); c.fillStyle = '#ffe9b8'; c.fillText(rank, 64, 69); }));
    n.material.transparent = true; n.position.set(x, (h - 0.55) / 2, 3.03); g.add(n);
  }
  for (const s of [-1, 1]) parts.push(['pole', null, [s * 11.6, 0, -5]]);
  const m = thrifty(new T.Mesh(bake(parts), shared)); m.castShadow = m.receiveShadow = true; g.add(m);
  // The banner hangs in a gentle curve between the poles.
  const cloth = new T.PlaneGeometry(22.4, 4, 24, 1), P = cloth.attributes.position; for (let k = 0; k < P.count; k++) { const u = P.getX(k) / 11.2; P.setY(k, P.getY(k) - (1 - u * u) * 0.9); P.setZ(k, Math.sin(u * 5) * 0.18); } cloth.computeVertexNormals();
  const b = new T.Mesh(cloth, sign(1024, 183, (c) => { c.fillStyle = '#b3202a'; c.fillRect(0, 0, 1024, 183); c.fillStyle = 'rgba(255,255,255,.07)'; for (let x = 0; x < 1024; x += 34) for (let y = 0; y < 200; y += 34) { c.beginPath(); c.arc(x + ((y / 34) % 2) * 17, y, 4, 0, 7); c.fill(); } c.strokeStyle = '#f2b233'; c.lineWidth = 9; c.strokeRect(11, 11, 1002, 161); c.lineWidth = 3; c.strokeRect(22, 22, 980, 139); c.fillStyle = '#6d0f18'; c.font = '112px Lilita, sans-serif'; c.fillText(`FAMILY CUP ${year}`, 516, 101); c.fillStyle = '#ffe9b8'; c.fillText(`FAMILY CUP ${year}`, 512, 96); }));
  b.material.side = T.DoubleSide; b.position.set(0, 15.2, -4.8); g.add(b);
  return g;
}

let gift = null; // every box is the same shape
export function makeCrate() { const m = thrifty(new T.Mesh(gift = gift || toy('crate'), shared), 40); m.castShadow = m.receiveShadow = true; return m; }
/** Something drawn that repeats, as a texture. */
const drawn = (w, h, draw, x = 1, y = 1) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(x, y); return t; };
const planks = (g, w, h, n, base, seed = 3) => {
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let k = 0; k < n; k++) {
    const y = (k * h) / n, d = h / n, v = 0.82 + rnd() * 0.3; g.fillStyle = `rgb(${base.map((c) => Math.round(c * v)).join()})`; g.fillRect(0, y, w, d);
    for (let q = 0; q < 26; q++) { const a = y + rnd() * d; g.strokeStyle = rnd() < 0.6 ? 'rgba(30,12,5,.16)' : 'rgba(255,205,150,.07)'; g.lineWidth = 0.6 + rnd() * 1.8; g.beginPath(); g.moveTo(0, a); g.bezierCurveTo(w * 0.3, a + rnd() * 9 - 4, w * 0.7, a + rnd() * 9 - 4, w, a); g.stroke(); }
    g.fillStyle = 'rgba(18,7,3,.75)'; g.fillRect(0, y, w, 2.5); g.fillRect(rnd() * w, y, 2.5, d); g.fillStyle = 'rgba(255,220,170,.08)'; g.fillRect(0, y + 3, w, 2);
  }
};
/** The Christmas table the globe stands on, `y` high. */
export function makeTable(y) {
  const g = new T.Group(), wood = new T.Mesh(new T.CircleGeometry(420, 40).rotateX(-H), new T.MeshLambertMaterial({ map: drawn(1024, 1024, (c) => planks(c, 1024, 1024, 8, [104, 58, 34]), 5, 5) })); wood.position.y = y;
  const knit = new T.Mesh(new T.CircleGeometry(74, 64).rotateX(-H), new T.MeshLambertMaterial({ map: drawn(1024, 1024, (c) => {
    c.fillStyle = '#a81f2a'; c.fillRect(0, 0, 1024, 1024); c.translate(512, 512); // a round knitted cloth, with a pattern along the edge
    for (const [r, w, col] of [[505, 14, '#fbf3e4'], [478, 5, '#fbf3e4'], [372, 5, '#fbf3e4']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(0, 0, r, 0, 7); c.stroke(); }
    for (let k = 0; k < 28; k++) { c.save(); c.rotate((k * Math.PI) / 14); c.translate(0, -425); c.fillStyle = c.strokeStyle = '#fbf3e4'; if (k % 2) { for (const [x, y, w, h] of [[-5, -34, 10, 14], [-15, -20, 30, 12], [-9, -8, 18, 9], [-22, 1, 44, 12], [-5, 13, 10, 18]]) c.fillRect(x, y, w, h); } else { c.lineWidth = 6; for (let a = 0; a < 6; a++) { c.save(); c.rotate((a * Math.PI) / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -30); c.moveTo(-9, -26); c.lineTo(0, -17); c.lineTo(9, -26); c.stroke(); c.restore(); } } c.restore(); }
    c.fillStyle = 'rgba(0,0,0,.09)'; for (let x = -512; x < 512; x += 6) c.fillRect(x, -512, 2, 1024); for (let v = -512; v < 512; v += 5) c.fillRect(-512, v, 1024, 1.4);
  }) })); knit.position.y = y + 0.25; g.add(wood, knit);
  const spots = [['mug', 0.62, 96, 1, 0.4], ['biscuits', 1.75, 92, 1, 0], ['ball1', 2.65, 88, 1, 1], ['ball2', 2.93, 100, 1.05, 2.4], ['twig', 2.2, 104, 1, 0.8], ['fircone', 0.12, 88, 1, 1.2], ['twig', -0.45, 98, 1.1, 2.1], ['present', -0.95, 118, 13, 0.5, 9], ['present2', -1.32, 104, 9, 1.1, 9], ['fircone', -2.0, 90, 0.9, 3], ['ball2', -2.35, 96, 0.8, 0.2], ['present3', 3.5, 128, 13, 0.9, 9], ['twig', 4.75, 132, 1.2, 1.4]], sides = Array.from({ length: 5 }, () => []), shade = [];
  for (const [k, a, r, s, turn, low = 0] of spots) { const x = Math.sin(a) * r, z = Math.cos(a) * r; sides[Math.floor(((a + 6.283) % 6.283) / 1.2567)].push([k, null, [x, y + 9 * (low ? 0 : s), z], [0, turn, 0], [s, s, s]]); shade.push([x, z, low ? s * 1.5 : 15 * s]); }
  for (const parts of sides) if (parts.length) g.add(new T.Mesh(bake(parts), shared)); // by side of the table, so that what is behind you is not drawn
  // Soft shadows under them: the lamp's own shadows only reach as far as the globe.
  const soft = drawn(64, 64, (c) => { const q = c.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(12,3,4,.75)'); q.addColorStop(0.5, 'rgba(12,3,4,.4)'); q.addColorStop(1, 'rgba(12,3,4,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); }), m4 = new T.Matrix4(), dark = new T.InstancedMesh(new T.PlaneGeometry(2, 2).rotateX(-H), new T.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false }), shade.length + 1);
  [...shade, [0, 0, 82]].forEach(([x, z, r], i) => dark.setMatrixAt(i, m4.makeScale(r, 1, r).setPosition(x, y + 0.4 + i * 0.01, z))); dark.frustumCulled = false; g.add(dark); return g;
}
export function makeStand() {
  const pts = [[0, -14], [47, -14], [48.5, -13], [48.5, -10.5], [46, -9.5], [46.5, -4], [49.5, -2], [52, -1.4], [52, 0.2], [50.4, 0.4]].map(([x, y]) => new T.Vector2(x, y));
  const wood = new T.Mesh(new T.LatheGeometry(pts, 72), new T.MeshStandardMaterial({ map: drawn(512, 512, (g) => planks(g, 512, 512, 2, [122, 62, 32], 11), 6, 1), roughness: 0.32 }));
  const brass = new T.MeshStandardMaterial({ color: 0xe3a93c, roughness: 0.22, metalness: 0.85, emissive: 0x3a2204 });
  const r1 = new T.Mesh(new T.TorusGeometry(51.4, 0.7, 8, 96), brass), r2 = new T.Mesh(new T.TorusGeometry(47.6, 0.5, 8, 96), brass);
  r1.rotation.x = r2.rotation.x = H; r1.position.y = 0; r2.position.y = -10;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = '#e0a63a'; g.beginPath(); g.roundRect(4, 4, 1016, 120, 40); g.fill();
  g.strokeStyle = '#7a4a12'; g.lineWidth = 5; g.beginPath(); g.roundRect(16, 16, 992, 96, 30); g.stroke();
  g.fillStyle = '#4c260d'; g.font = '76px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MOJO ACE TANKS', 512, 69);
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const arc = 0.86, plate = [];
  for (let k = 0; k < 4; k++) {
    const p = new T.Mesh(new T.CylinderGeometry(47.6, 47.1, 5, 24, 1, true, -arc / 2, arc), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, metalness: 0.3 }));
    p.position.y = -6.6; p.rotation.y = k * H; plate.push(p);
  }
  const group = new T.Group(), fir = new T.Mesh(toy('garland'), shared); fir.receiveShadow = true;
  group.add(wood, r1, r2, fir, ...plate);
  return group;
}
