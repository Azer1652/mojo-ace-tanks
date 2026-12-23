// The toy cars and what stands along the road.
import * as T from '../../vendor/three.min.js';
import { bake, box, cyl, cone, ball, dome, tor, hatOn, toyMaterial, sign, props, COLORS } from '../models.js';

const H = Math.PI / 2;
/** A wind-up car in the player's colour, with a gingerbread driver wearing their hat. Faces -z.
    Its paint is its own, so that a car in the way can turn see-through. */
export function makeCar(color, hat) {
  const c = COLORS[color % COLORS.length].hex, dark = new T.Color(c).multiplyScalar(0.6), light = new T.Color(c).lerp(new T.Color(0xffffff), 0.35), dough = 0xc98a52;
  const parts = [
    [box(1.5, 0.46, 2.5), c, [0, 0.66, 0.1]], [cyl(0.5, 0.5, 1.5, 14), c, [0, 0.62, -1.15], [0, 0, H], [0.9, 1, 1.25]], [box(1.1, 0.12, 1.1), light, [0, 1.06, -1.05], [0.16, 0, 0]],
    [box(1.4, 0.75, 0.25), dark, [0, 1.12, 0.95], [-0.16, 0, 0]], [box(1.7, 0.1, 0.5), light, [0, 1.62, 1.42]], [box(0.12, 0.6, 0.2), dark, [-0.6, 1.32, 1.4]], [box(0.12, 0.6, 0.2), dark, [0.6, 1.32, 1.4]],
    [ball(0.19, 9, 7), 0xfff2b0, [-0.48, 0.86, -1.66]], [ball(0.19, 9, 7), 0xfff2b0, [0.48, 0.86, -1.66]], [cyl(0.13, 0.17, 0.5, 8), 0xd8a23a, [-0.42, 0.55, 1.5], [H, 0, 0]], [cyl(0.13, 0.17, 0.5, 8), 0xd8a23a, [0.42, 0.55, 1.5], [H, 0, 0]],
    // The driver.
    [ball(0.5, 12, 9), dough, [0, 1.15, 0.35], [0, 0, 0], [1, 1.05, 0.8]], [ball(0.6, 14, 10), dough, [0, 1.98, 0.25], [0, 0, 0], [1.05, 0.95, 0.9]], [ball(0.075, 6, 5), 0x1c1c24, [-0.21, 2.06, -0.27]], [ball(0.075, 6, 5), 0x1c1c24, [0.21, 2.06, -0.27]], [ball(0.09, 6, 5), 0xe0342f, [0, 1.9, -0.32]],
    [ball(0.09, 6, 5), 0xffffff, [0, 1.4, -0.08]], [ball(0.17, 7, 5), dough, [-0.45, 1.28, -0.22]], [ball(0.17, 7, 5), dough, [0.45, 1.28, -0.22]], [tor(0.34, 0.06, 14), 0x2b2a35, [0, 1.24, -0.38], [-0.9, 0, 0]],
    ...hatOn(hat, 0, 2.45, 0.25),
  ];
  for (const s of [-1, 1]) { parts.push([box(0.5, 0.12, 1.0), dark, [s * 0.98, 0.98, -1.05]], [box(0.55, 0.12, 1.1), dark, [s * 1.0, 1.04, 1.0]], [cyl(0.11, 0.11, 0.8, 8), s > 0 ? 0xffffff : 0xe0342f, [s * 0.4, 0.42, -1.82], [0, 0, H]]); }
  const m = new T.Mesh(bake(parts), toyMaterial()); m.castShadow = true;
  const root = new T.Group(); root.add(m); return { root, body: m };
}
/** A liquorice tyre with a peppermint in it, so that you see it turn. */
export const wheel = () => bake([[cyl(0.44, 0.44, 0.36, 14), 0x2b2a35, [0, 0, 0], [0, 0, H]], ...[0, 1, 2, 3, 4, 5].map((k) => [new T.CylinderGeometry(0.3, 0.3, 0.42, 3, 1, false, k * 1.0472, 1.0472), k % 2 ? 0xffffff : 0xe0342f, [0, 0, 0], [0, 0, H]])]);
export const windup = () => bake([[cyl(0.07, 0.07, 0.6, 6), 0xffc42e, [0, 0, 0.1], [H, 0, 0]], [tor(0.26, 0.08, 12), 0xffc42e, [-0.28, 0, 0.45]], [tor(0.26, 0.08, 12), 0xffc42e, [0.28, 0, 0.45]]]);

/** What grows beside the road: [model, how often, smallest and largest size, room it needs]. */
export const SCENERY = {
  tree: [props.tree, 60, 0.9, 1.8, 2.2], xmas: [props.xmas, 9, 1.1, 1.7, 3], house: [props.house, 12, 1.4, 2.1, 5], snowman: [props.snowman, 10, 0.8, 1.2, 2], cane: [props.cane, 12, 0.9, 1.5, 1.5],
  gift: [() => bake([[box(1.6, 1.3, 1.6), 0xe0342f, [0, 0.65, 0]], [box(1.7, 1.34, 0.34), 0xffd23f, [0, 0.66, 0]], [box(0.34, 1.34, 1.7), 0xffd23f, [0, 0.66, 0]], [tor(0.3, 0.1, 10), 0xffd23f, [-0.28, 1.5, 0], [0, 0.5, 0.5]], [tor(0.3, 0.1, 10), 0xffd23f, [0.28, 1.5, 0], [0, -0.5, -0.5]]]), 10, 0.8, 1.7, 2],
  lolly: [() => bake([[cyl(0.1, 0.1, 2.6, 6), 0xffffff, [0, 1.3, 0]], [cyl(0.95, 0.95, 0.3, 20), 0xff74b1, [0, 3.2, 0], [H, 0, 0]], [cyl(0.68, 0.68, 0.34, 18), 0xffffff, [0, 3.2, 0], [H, 0, 0]], [cyl(0.4, 0.4, 0.38, 16), 0xff74b1, [0, 3.2, 0], [H, 0, 0]]]), 8, 1, 1.6, 1.6],
};
/** The arch over the start line, `w` wide. */
export function makeGate(w) {
  const g = new T.Group(), parts = [];
  for (const s of [-1, 1]) { for (let k = 0; k < 16; k++) parts.push([cyl(0.42, 0.42, 0.52, 12), k % 2 ? 0xffffff : 0xe0342f, [s * w, k * 0.5, 0]]); parts.push([ball(0.75, 12, 9), 0xffd23f, [s * w, 8.4, 0]], [dome(1.5, 14), 0xfdfbf6, [s * w, -0.4, 0]]); }
  const posts = new T.Mesh(bake(parts), toyMaterial()); posts.castShadow = true; g.add(posts);
  const m = sign(1024, 128, (c) => {
    c.fillStyle = '#fdf6e6'; c.fillRect(0, 0, 1024, 128); c.fillStyle = '#23232e';
    for (let x = 0; x < 32; x++) for (let y = 0; y < 4; y++) if ((x + y) % 2 && (x < 9 || x > 22)) c.fillRect(x * 32, y * 32, 32, 32);
    c.fillStyle = '#c9302b'; c.font = '104px Lilita, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('MOJO RACE', 512, 70);
  });
  m.side = T.DoubleSide;
  for (const z of [-0.12, 0.12]) { const b = new T.Mesh(new T.PlaneGeometry(w * 2, w / 4), m); b.position.set(0, 6.6, z); if (z < 0) b.rotation.y = Math.PI; g.add(b); }
  return g;
}
/** A board with an arrow, for the outside of a bend. dir: 1 points right. */
export function arrow(dir) {
  const m = sign(256, 128, (c) => { c.fillStyle = '#c9302b'; c.fillRect(0, 0, 256, 128); c.strokeStyle = '#fff'; c.lineWidth = 24; c.lineJoin = 'round'; for (const x of [50, 118, 186]) { c.beginPath(); c.moveTo(x - 14 * dir, 24); c.lineTo(x + 24 * dir, 64); c.lineTo(x - 14 * dir, 104); c.stroke(); } });
  m.side = T.DoubleSide; const g = new T.PlaneGeometry(2.8, 1.4); g.translate(0, 1.7, 0); return [g, m];
}
/** The strip that throws you forward. */
export function makePad() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = 'rgba(255, 120, 30, .9)'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff6b0'; g.lineWidth = 20; g.lineJoin = 'round'; for (const y of [-64, 0, 64, 128]) { g.beginPath(); g.moveTo(14, y + 52); g.lineTo(64, y + 14); g.lineTo(114, y + 52); g.stroke(); }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, 1.5);
  const p = new T.PlaneGeometry(4.6, 4.8); p.rotateX(-H); return { geo: p, mat: new T.MeshBasicMaterial({ map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tex };
}
