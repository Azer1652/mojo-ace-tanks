// Low-poly toy models, and the shapes to make more, built from primitives and baked into single
// vertex-coloured meshes so a phone only has a few things to draw.
import * as T from '../vendor/three.min.js';

export const COLORS = [
  { name: 'Holly red', hex: 0xe0342f }, { name: 'Spruce', hex: 0x2fa35a }, { name: 'Gold', hex: 0xf5b52a }, { name: 'Ice blue', hex: 0x3f9ff0 },
  { name: 'Sugarplum', hex: 0x9a5be0 }, { name: 'Clementine', hex: 0xff7d2b }, { name: 'Peppermint', hex: 0x35cfc0 }, { name: 'Bubblegum', hex: 0xff74b1 },
];
export const HATS = ['Santa', 'Reindeer', 'Star', 'Snowman', 'Crown', 'Pudding', 'Elf', 'Bobble'];
export const css = (hex) => '#' + hex.toString(16).padStart(6, '0');

const V = (x, y, z) => new T.Vector3(x, y, z);
/** part: [geometry, colour, position, rotation?, scale?] */
export function bake(parts) {
  const pos = [], nor = [], col = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), nm = new T.Matrix3(), v = V();
  for (const [geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    m.compose(V(...p), q.setFromEuler(e.set(...r)), V(...(Array.isArray(s) ? s : [s, s, s])));
    nm.getNormalMatrix(m); c.set(color);
    const P = g.attributes.position, Nn = g.attributes.normal;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(Nn, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b);
    }
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  return out;
}
export const box = (x, y, z) => new T.BoxGeometry(x, y, z);
export const cyl = (a, b, h, n = 12) => new T.CylinderGeometry(a, b, h, n);
export const cone = (r, h, n = 10) => new T.ConeGeometry(r, h, n);
export const ball = (r, w = 12, h = 9) => new T.SphereGeometry(r, w, h);
export const dome = (r, n = 14) => new T.SphereGeometry(r, n, 7, 0, Math.PI * 2, 0, Math.PI / 2);
export const tor = (r, t, n = 18) => new T.TorusGeometry(r, t, 7, n);
const H = Math.PI / 2;

export const toyMaterial = () => new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
export const shared = toyMaterial();

const hatParts = [
  () => [[tor(0.62, 0.17), 0xffffff, [0, 0.05, 0], [H, 0, 0]], [cone(0.6, 1.1), 0xd8232a, [0, 0.55, 0]], [cone(0.26, 0.55), 0xd8232a, [0.28, 1.02, 0], [0, 0, -1.9]], [ball(0.2), 0xffffff, [0.55, 0.88, 0]]],
  () => [[ball(0.24), 0xff2222, [0, -0.25, -0.98]], ...[-1, 1].flatMap((s) => [
    [cyl(0.07, 0.1, 0.95, 6), 0x8a5a34, [s * 0.45, 0.4, 0], [0, 0, -s * 0.5]], [cyl(0.06, 0.07, 0.5, 6), 0x8a5a34, [s * 0.78, 0.62, 0], [0, 0, -s * 1.3]], [cyl(0.05, 0.07, 0.45, 6), 0x8a5a34, [s * 0.6, 0.95, 0], [0, 0, s * 0.35]]])],
  () => [[cyl(0.05, 0.05, 0.5, 6), 0xc98a1b, [0, 0.2, 0]], ...[0, 1, 2, 3, 4].map((k) => [cone(0.2, 0.62, 4), 0xffd23f, [Math.sin(k * 1.2566) * 0.36, 0.95 + Math.cos(k * 1.2566) * 0.36, 0], [0, 0, -k * 1.2566]]), [ball(0.3), 0xffd23f, [0, 0.95, 0], [0, 0, 0], [1, 1, 0.6]]],
  () => [[ball(0.52), 0xffffff, [0, 0.4, 0]], [cone(0.1, 0.5, 6), 0xff8a1f, [0, 0.42, -0.66], [-H, 0, 0]], [ball(0.07), 0x1c1c24, [-0.18, 0.56, -0.45]], [ball(0.07), 0x1c1c24, [0.18, 0.56, -0.45]], [cyl(0.5, 0.5, 0.07), 0x23232e, [0, 0.82, 0]], [cyl(0.33, 0.33, 0.45), 0x23232e, [0, 1.07, 0]], [cyl(0.34, 0.34, 0.12), 0xd8232a, [0, 0.93, 0]]],
  () => [[cyl(0.62, 0.55, 0.4, 14), 0xffc42e, [0, 0.2, 0]], ...[0, 1, 2, 3, 4, 5].flatMap((k) => [[cone(0.17, 0.42, 5), 0xffc42e, [Math.sin(k * 1.047) * 0.52, 0.58, Math.cos(k * 1.047) * 0.52]], [ball(0.09, 6, 5), k % 2 ? 0xe0342f : 0x35cfc0, [Math.sin(k * 1.047) * 0.62, 0.2, Math.cos(k * 1.047) * 0.62]]])],
  () => [[ball(0.66), 0x5a3018, [0, 0.35, 0]], [dome(0.7), 0xfff6e6, [0, 0.45, 0]], [ball(0.13), 0xd8232a, [0, 1.2, 0]], [cone(0.13, 0.4, 5), 0x2fa35a, [0.2, 1.14, 0], [0, 0, -1.3]], [cone(0.13, 0.4, 5), 0x2fa35a, [-0.2, 1.14, 0], [0, 0, 1.3]]],
  () => [[tor(0.6, 0.12), 0xffd23f, [0, 0.05, 0], [H, 0, 0]], [cone(0.6, 1.4), 0x2fa35a, [0, 0.7, 0], [0.12, 0, 0.1]], [ball(0.14), 0xffd23f, [-0.14, 1.42, 0.08]], [cone(0.18, 0.62, 5), 0xf4c7a1, [0.98, -0.15, 0], [0, 0, -1.3]], [cone(0.18, 0.62, 5), 0xf4c7a1, [-0.98, -0.15, 0], [0, 0, 1.3]]],
  () => [[tor(0.62, 0.16), 0xffffff, [0, 0.03, 0], [H, 0, 0]], [dome(0.64), 0x3f6fd8, [0, 0.05, 0]], [tor(0.52, 0.09), 0xffffff, [0, 0.36, 0], [H, 0, 0]], [ball(0.26), 0xffffff, [0, 0.82, 0]]],
];

/** The parts of hat number `hat`, moved to sit at (x, y, z). */
export const hatOn = (hat, x, y, z) => hatParts[hat % hatParts.length]().map(([g, c, p = [0, 0, 0], r, s]) => [g, c, [p[0] + x, p[1] + y, p[2] + z], r, s]);

export function makeTank(color, hat) {
  const c = COLORS[color % COLORS.length].hex, dark = new T.Color(c).multiplyScalar(0.55), light = new T.Color(c).lerp(new T.Color(0xffffff), 0.25);
  const hullParts = [
    [box(1.9, 0.55, 2.6), c, [0, 0.72, 0]], [box(1.6, 0.35, 1.0), light, [0, 0.98, 0.65]], [box(1.7, 0.42, 0.7), c, [0, 0.82, -1.35], [-0.5, 0, 0]],
    [box(0.5, 0.35, 0.16), 0xd8a23a, [0, 0.8, 1.38]], [ball(0.13, 8, 6), 0xfff2b0, [-0.55, 0.98, -1.55]], [ball(0.13, 8, 6), 0xfff2b0, [0.55, 0.98, -1.55]],
  ];
  for (const s of [-1, 1]) {
    hullParts.push([box(0.55, 0.5, 2.5), 0x2b2a35, [s * 1.05, 0.42, 0]]);
    for (const e of [-1, 1]) hullParts.push([cyl(0.37, 0.37, 0.55, 12), 0x2b2a35, [s * 1.05, 0.42, e * 1.2], [0, 0, H]]);
    for (const e of [-1, 0, 1]) hullParts.push([cyl(0.24, 0.24, 0.6, 10), 0xd8a23a, [s * 1.07, 0.4, e * 0.95], [0, 0, H]]);
    hullParts.push([box(0.62, 0.1, 2.9), dark, [s * 1.05, 0.82, 0]]);
  }
  const turretParts = [[cyl(0.95, 1.02, 0.3, 16), dark, [0, 0.12, 0]], [dome(0.92, 16), c, [0, 0.25, 0], [0, 0, 0], [1, 0.95, 1]], [ball(0.17, 8, 6), 0xffffff, [-0.33, 0.62, -0.7]], [ball(0.17, 8, 6), 0xffffff, [0.33, 0.62, -0.7]], [ball(0.09, 6, 5), 0x1c1c24, [-0.33, 0.64, -0.84]], [ball(0.09, 6, 5), 0x1c1c24, [0.33, 0.64, -0.84]]];
  turretParts.push(...hatOn(hat, 0, 1.12, 0.05));
  // Candy-cane barrel, pointing down -z.
  const barrelParts = [];
  for (let k = 0; k < 7; k++) barrelParts.push([cyl(0.2, 0.2, 0.27, 10), k % 2 ? 0xffffff : 0xe0342f, [0, 0, -0.75 - k * 0.26], [H, 0, 0]]);
  barrelParts.push([cyl(0.28, 0.28, 0.26, 12), 0xd8a23a, [0, 0, -2.5], [H, 0, 0]]);

  const root = new T.Group(), hull = new T.Mesh(bake(hullParts), shared), turret = new T.Mesh(bake(turretParts), shared), barrel = new T.Mesh(bake(barrelParts), shared);
  turret.position.y = 1.05; barrel.position.y = 0.42;
  turret.add(barrel); root.add(hull, turret);
  for (const m of [hull, turret, barrel]) m.castShadow = true;
  hull.receiveShadow = true;
  return { root, hull, turret, barrel };
}

export const props = {
  tree: () => bake([[cyl(0.28, 0.36, 1, 7), 0x6b4226, [0, 0.4, 0]], [cone(1.6, 2, 8), 0x1f6b47, [0, 1.7, 0]], [cone(1.0, 0.9, 8), 0xf2f8ff, [0, 2.32, 0]], [cone(1.25, 1.8, 8), 0x257a51, [0, 2.8, 0]], [cone(0.78, 0.85, 8), 0xf2f8ff, [0, 3.33, 0]], [cone(0.85, 1.5, 8), 0x2d8c5e, [0, 3.85, 0]], [cone(0.55, 0.95, 8), 0xffffff, [0, 4.18, 0]]]),
  xmas: () => bake([[cyl(0.3, 0.4, 1, 7), 0x6b4226, [0, 0.4, 0]], [cone(1.8, 2.2, 9), 0x1b7a45, [0, 1.8, 0]], [cone(1.4, 2, 9), 0x219252, [0, 3, 0]], [cone(0.95, 1.7, 9), 0x2aa862, [0, 4.2, 0]], [ball(0.32), 0xffd23f, [0, 5.2, 0]],
    ...Array.from({ length: 16 }, (_, k) => { const y = 1.2 + k * 0.23, r = 1.62 - k * 0.075; return [ball(0.17, 7, 5), [0xe0342f, 0xffd23f, 0x3f9ff0, 0xffffff][k % 4], [Math.sin(k * 2.1) * r, y, Math.cos(k * 2.1) * r]]; })]),
  house: () => bake([[box(3, 2, 2.6), 0xb5713a, [0, 1, 0]], [box(2.4, 0.3, 3.3), 0xfdfbf6, [-0.95, 2.45, 0], [0, 0, 0.72]], [box(2.4, 0.3, 3.3), 0xfdfbf6, [0.95, 2.45, 0], [0, 0, -0.72]], [box(2.1, 1.9, 2.5), 0xb5713a, [0, 1.95, 0], [0, 0, Math.PI / 4], [0.98, 0.98, 1]], [box(0.55, 1.2, 0.55), 0xd8232a, [0.8, 3.1, 0.5]], [box(0.7, 0.2, 0.7), 0xffffff, [0.8, 3.75, 0.5]],
    [box(0.7, 1.2, 0.1), 0xd8232a, [0, 0.6, -1.32]], [box(0.6, 0.6, 0.1), 0xffe07a, [-0.95, 1.1, -1.32]], [box(0.6, 0.6, 0.1), 0xffe07a, [0.95, 1.1, -1.32]], [box(0.1, 0.6, 0.6), 0xffe07a, [1.52, 1.1, 0]], [box(0.1, 0.6, 0.6), 0xffe07a, [-1.52, 1.1, 0]], [box(0.6, 0.6, 0.1), 0xffe07a, [0, 1.1, 1.32]],
    ...[-1.4, -0.7, 0, 0.7, 1.4].map((x, k) => [ball(0.13, 6, 5), [0xe0342f, 0x2fa35a, 0xffd23f][k % 3], [x, 1.85 + (1.4 - Math.abs(x)) * 0.86, -1.68]])]),
  snowman: () => bake([[ball(0.95), 0xffffff, [0, 0.75, 0]], [ball(0.68), 0xffffff, [0, 1.95, 0]], [ball(0.46), 0xffffff, [0, 2.8, 0]], [cone(0.11, 0.55, 6), 0xff8a1f, [0, 2.82, -0.65], [-H, 0, 0]], [ball(0.07), 0x1c1c24, [-0.17, 2.98, -0.4]], [ball(0.07), 0x1c1c24, [0.17, 2.98, -0.4]], [tor(0.45, 0.13), 0xe0342f, [0, 2.45, 0], [H, 0, 0]], [cyl(0.05, 0.05, 1.3, 5), 0x6b4226, [1, 2.2, 0], [0, 0, -1]], [cyl(0.05, 0.05, 1.3, 5), 0x6b4226, [-1, 2.2, 0], [0, 0, 1]], [cyl(0.5, 0.5, 0.08), 0x23232e, [0, 3.15, 0]], [cyl(0.34, 0.34, 0.5), 0x23232e, [0, 3.4, 0]]]),
  cane: () => bake([...Array.from({ length: 9 }, (_, k) => [cyl(0.2, 0.2, 0.46, 9), k % 2 ? 0xffffff : 0xe0342f, [0, 0.2 + k * 0.44, 0]]), ...Array.from({ length: 6 }, (_, k) => { const a = (k * Math.PI) / 5.5; return [ball(0.23, 9, 7), k % 2 ? 0xe0342f : 0xffffff, [0.65 - Math.cos(a) * 0.65, 4.05 + Math.sin(a) * 0.65, 0]]; })]),
};
const spook = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, transparent: true, opacity: 0.8, emissive: 0x4a6a9a, emissiveIntensity: 0.55 });
/** A sheet ghost in the player's colour and hat, facing -z. */
export function makeGhost(color, hat) {
  const c = new T.Color(COLORS[color % COLORS.length].hex).lerp(new T.Color(0xffffff), 0.6);
  const parts = [[dome(1, 16), c, [0, 1.1, 0]], [cyl(1, 1.18, 1.3, 16), c, [0, 0.45, 0]], [ball(0.17, 8, 6), 0x1c1c24, [-0.33, 1.3, -0.88], [0, 0, 0], [1, 1.5, 0.6]], [ball(0.17, 8, 6), 0x1c1c24, [0.33, 1.3, -0.88], [0, 0, 0], [1, 1.5, 0.6]], [ball(0.19, 8, 6), 0x1c1c24, [0, 0.82, -1.03], [0, 0, 0], [1, 1.25, 0.5]],
    [ball(0.3, 8, 6), c, [-1.12, 0.75, -0.35]], [ball(0.3, 8, 6), c, [1.12, 0.75, -0.35]]];
  for (let k = 0; k < 7; k++) parts.push([cone(0.42, 0.7, 7), c, [Math.sin(k * 0.898) * 0.86, -0.42, Math.cos(k * 0.898) * 0.86], [Math.PI, 0, 0]]);
  parts.push(...hatOn(hat, 0, 2, 0));
  return new T.Mesh(bake(parts), spook);
}

/** Shots with a model of their own. All face +z, the way they travel. */
export const shotModels = {
  reindeer: () => bake([[box(0.8, 0.8, 1.7), 0x9a6236, [0, 0.25, 0]], [box(0.45, 0.8, 0.45), 0x9a6236, [0, 0.8, 0.8], [0.4, 0, 0]], [box(0.5, 0.5, 0.85), 0xb0774a, [0, 1.25, 1.1]], [ball(0.22, 8, 6), 0xff2222, [0, 1.25, 1.6]], [ball(0.2, 6, 5), 0xffffff, [0, 0.5, -0.95]],
    ...[-1, 1].flatMap((s) => [[box(0.22, 0.95, 0.22), 0x6d4323, [s * 0.28, -0.5, 0.65], [-0.5, 0, 0]], [box(0.22, 0.95, 0.22), 0x6d4323, [s * 0.28, -0.5, -0.65], [0.5, 0, 0]], [cyl(0.05, 0.08, 0.95, 5), 0xe5c79a, [s * 0.4, 1.85, 0.85], [0, 0, -s * 0.5]], [cyl(0.04, 0.06, 0.5, 5), 0xe5c79a, [s * 0.72, 2.05, 0.85], [0, 0, -s * 1.3]]])]),
  train: () => bake([[box(1.1, 0.5, 2.4), 0x23232e, [0, -0.35, 0]], [cyl(0.55, 0.55, 1.5, 12), 0xd63a34, [0, 0.35, 0.4], [H, 0, 0]], [box(1.2, 1.4, 0.9), 0x2fa35a, [0, 0.6, -0.75]], [box(1.4, 0.18, 1.1), 0xffd23f, [0, 1.38, -0.75]], [cyl(0.28, 0.16, 0.65, 8), 0x23232e, [0, 1.1, 0.8]],
    ...[-1, 1].flatMap((s) => [-0.75, 0, 0.75].map((z) => [cyl(0.36, 0.36, 0.2, 10), 0xffd23f, [s * 0.62, -0.5, z], [0, 0, H]]))]),
  cake: () => bake([[cyl(1, 1.08, 1, 18), 0x7a3b1c, [0, 0, 0]], [cyl(1.04, 1.04, 0.28, 18), 0xfff6e6, [0, 0.55, 0]], ...[0, 1, 2, 3, 4, 5].map((k) => [ball(0.15, 7, 5), k % 2 ? 0xd8232a : 0x2fa35a, [Math.sin(k * 1.047) * 0.7, 0.75, Math.cos(k * 1.047) * 0.7]]), ...[0, 1, 2, 3, 4, 5, 6].map((k) => [ball(0.1, 6, 5), k % 2 ? 0xffb347 : 0xd8232a, [Math.sin(k * 0.9) * 1.04, -0.2 + (k % 3) * 0.15, Math.cos(k * 0.9) * 1.04]]), [cyl(0.07, 0.07, 0.6, 6), 0xffffff, [0, 0.95, 0]], [ball(0.13, 6, 6), 0xffb347, [0, 1.3, 0]]]),
  geese: () => bake([[ball(0.75), 0xffffff, [0, 0, 0], [0, 0, 0], [0.8, 0.75, 1.2]], [cyl(0.15, 0.2, 0.9, 7), 0xffffff, [0, 0.45, 0.95], [0.6, 0, 0]], [ball(0.27, 8, 6), 0xffffff, [0, 0.85, 1.2]], [cone(0.13, 0.4, 6), 0xff8a1f, [0, 0.82, 1.55], [H, 0, 0]], [box(2.6, 0.1, 0.7), 0xf0f0f6, [0, 0.2, -0.05]]]),
};
shotModels.doves = shotModels.geese;

const gold = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.35, emissive: 0x7a4e00, emissiveIntensity: 0.7 });
/** Floats above whoever leads the Family Cup. */
export function makeCrown() {
  const parts = [[cyl(0.95, 0.82, 0.5, 18), 0xffc42e, [0, 0.25, 0]], [tor(0.84, 0.1), 0xffe27a, [0, 0.03, 0], [H, 0, 0]]];
  for (let k = 0; k < 6; k++) { const s = Math.sin(k * 1.047), c = Math.cos(k * 1.047); parts.push([cone(0.27, 0.75, 5), 0xffc42e, [s * 0.8, 0.8, c * 0.8]], [ball(0.13, 7, 5), 0xffffff, [s * 0.8, 1.2, c * 0.8]], [ball(0.12, 7, 5), k % 2 ? 0xe0342f : 0x2f8ff0, [s * 0.93, 0.27, c * 0.93]]); }
  return new T.Mesh(bake(parts), gold);
}
/** A material with something drawn on it, lit well enough to read by moonlight. */
export function sign(w, h, draw) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.45 }); // readable by moonlight
}
/** steps: [{ x, h, rank }]. Faces +z, with a banner between two candy canes behind it. */
export function makePodium(steps, w, year) {
  const g = new T.Group(), tint = { 1: 0xf2b233, 2: 0xc9d3e0, 3: 0xc97b45 }, parts = [];
  for (const { x, h, rank } of steps) {
    parts.push([box(w - 0.15, h, 6), 0xd8322b, [x, h / 2, 0]], [box(w + 0.1, 0.45, 6.3), tint[rank] || tint[3], [x, h - 0.2, 0]]);
    const n = new T.Mesh(new T.PlaneGeometry(2.6, Math.min(2.6, h - 0.55)), sign(128, Math.round(128 * Math.min(1, (h - 0.55) / 2.6)), (c) => { c.fillStyle = '#d8322b'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#fff4e0'; c.font = '112px Lilita, sans-serif'; c.fillText(rank, 64, c.canvas.height / 2 + 6); }));
    n.position.set(x, (h - 0.45) / 2, 3.02); g.add(n);
  }
  for (const s of [-1, 1]) for (let k = 0; k < 11; k++) parts.push([cyl(0.42, 0.42, 1.55, 10), k % 2 ? 0xffffff : 0xd8322b, [s * 11.6, k * 1.55 + 0.6, -5]]);
  const m = new T.Mesh(bake(parts), shared); m.castShadow = m.receiveShadow = true; g.add(m);
  const b = new T.Mesh(new T.PlaneGeometry(23, 4), sign(1024, 178, (c) => { c.fillStyle = '#1f8a56'; c.fillRect(0, 0, 1024, 178); c.strokeStyle = '#f2b233'; c.lineWidth = 12; c.strokeRect(10, 10, 1004, 158); c.fillStyle = '#fff4e0'; c.font = '116px Lilita, sans-serif'; c.fillText(`FAMILY CUP ${year}`, 512, 96); }));
  b.position.set(0, 15.2, -4.8); g.add(b);
  return g;
}

let gift = null; // every box is the same shape
export function makeCrate() {
  const g = gift = gift || bake([[box(1.8, 1.5, 1.8), 0xe0342f, [0, 0.75, 0]], [box(1.95, 0.4, 1.95), 0xc42a26, [0, 1.55, 0]], [box(0.36, 1.98, 2), 0xffd23f, [0, 0.8, 0]], [box(2, 1.98, 0.36), 0xffd23f, [0, 0.8, 0]], [tor(0.34, 0.11, 12), 0xffd23f, [0.3, 2, 0], [0, 0, 0]], [tor(0.34, 0.11, 12), 0xffd23f, [-0.3, 2, 0], [0, 0, 0]]]);
  const m = new T.Mesh(g, shared);
  m.castShadow = true;
  return m;
}
export function makeStand() {
  const pts = [[0, -14], [47, -14], [48.5, -13], [48.5, -10.5], [46, -9.5], [46.5, -4], [49.5, -2], [52, -1.4], [52, 0.2], [50.4, 0.4]].map(([x, y]) => new T.Vector2(x, y));
  const wood = new T.Mesh(new T.LatheGeometry(pts, 72), new T.MeshStandardMaterial({ color: 0x5d2f1a, roughness: 0.35, metalness: 0.1 }));
  const brass = new T.MeshStandardMaterial({ color: 0xe3a93c, roughness: 0.25, metalness: 0.55, emissive: 0x4a2c05 });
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
  const group = new T.Group();
  group.add(wood, r1, r2, ...plate);
  return group;
}
