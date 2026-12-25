// The ice with its rings, the stones, and the penguins with their brooms. What stands around the ice is that of the golf course.
import * as T from '../../vendor/three.min.js';
import { bake, shared, hatOn } from '../models.js';
import { toy } from '../toys.js';
import '../toys/curl.js';
import { dice } from '../sky.js';
import { R, HALF, RINGS, HOG, HACK, END } from './sim.js';

export const NEAR = HACK - 5.6, SIDE = HALF + 0.3; // where the ice begins, and how wide it is up to the border
const H = Math.PI / 2;
/** The shape of a golf hole, so that the snow, the border and all that stands around it can be made in the same way. */
export function rink(id) {
  const n = [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7), outline = [[-SIDE, NEAR], [SIDE, NEAR], [SIDE, END], [-SIDE, END]], segs = outline.map(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % 4]; return { ax, az, bx, bz }; });
  return { id: 'curl' + (n % 5), name: ['Frosty Pond', 'North Pole Curling Club', 'Icicle Hall', 'Penguin Lake', 'Tinsel Rink'][n % 5], sign: 'Curling', sky: ['day', 'dusk', 'night'][n % 3], outline, segs, box: { x0: -SIDE, x1: SIDE, z0: NEAR, z1: END }, tee: [0, HACK - 1], hole: [0, 0], movers: [], patches: [], gates: [], posts: [], blocks: [], pits: [], steps: [], ramps: [], mounds: [], pipes: [], loops: [], soft: false, edgy: false, flat: true };
}
const canvas = (w, h, draw) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')); const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

/** A stretch of ice, from z0 to z1, with whatever is painted in it. The paint lies under a thin layer of frozen water. */
function sheet(z0, z1, px, paint, look) {
  const l = z1 - z0, W = Math.round(SIDE * 2 * px), D = Math.round(l * px), at = (x, z) => [W / 2 - x * px, (z1 - z) * px]; // away from the thrower is up, and high x is left
  const map = canvas(W, D, (g) => {
    const [a, b] = look.stars ? ['#b3c8f0', '#9db6e8'] : look.sunI > 2.85 ? ['#b4d2ea', '#a2c6e4'] : ['#d2e3f4', '#c2d8ee'], rnd = dice(Math.round(l * 7)); g.fillStyle = a; g.fillRect(0, 0, W, D);
    for (let k = 0; k < 46; k++) { const x = rnd() * W, y = rnd() * D, r = (0.6 + rnd() * 2) * px, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rnd() < 0.5 ? b : '#f4fbff'); q.addColorStop(1, 'rgba(230,243,252,0)'); g.globalAlpha = 0.35; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); } g.globalAlpha = 1;
    paint(g, at, px, rnd);
    // Pebbles: drops of water that froze on top, and the scratches of a hundred stones.
    for (let k = 0; k < l * 260; k++) { g.fillStyle = rnd() < 0.6 ? 'rgba(255,255,255,.38)' : 'rgba(70,110,160,.11)'; const r = 0.6 + rnd() * 1.4; g.fillRect(rnd() * W, rnd() * D, r, r); }
    for (let k = 0; k < l * 5; k++) { const x = rnd() * W, y = rnd() * D, d = (1 + rnd() * 4) * px, s = (rnd() - 0.5) * 0.12 * d; g.strokeStyle = `rgba(255,255,255,${(0.1 + rnd() * 0.22).toFixed(2)})`; g.lineWidth = 0.6 + rnd() * 1.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + s, y + d / 2, x + s * 3, y + d); g.stroke(); }
    // Frost where the ice meets the border.
    for (const x of [0, W]) { const q = g.createLinearGradient(x, 0, x ? W - 0.75 * px : 0.75 * px, 0); q.addColorStop(0, 'rgba(250,253,255,.95)'); q.addColorStop(0.45, 'rgba(250,253,255,.5)'); q.addColorStop(1, 'rgba(250,253,255,0)'); g.fillStyle = q; g.fillRect(x ? W - 0.75 * px : 0, 0, 0.75 * px, D); }
  });
  const m = new T.Mesh(new T.PlaneGeometry(SIDE * 2, l).rotateX(-H).rotateY(Math.PI), new T.MeshStandardMaterial({ map, roughness: look.sunI > 2.85 ? 0.8 : 0.42, metalness: 0, envMapIntensity: look.sunI > 2.85 ? 0.25 : 0.6 })); m.position.z = (z0 + z1) / 2; m.receiveShadow = true; return m;
}
const stripe = (g, at, px, z, w, ink) => { const [, y] = at(0, z); g.fillStyle = ink; g.fillRect(0, y - (w * px) / 2, SIDE * 2 * px, w * px); };
const middle = (g, at, px, z0, z1) => { const [x, y1] = at(0, z1), [, y0] = at(0, z0); g.fillStyle = 'rgba(38,66,110,.6)'; g.fillRect(x - 0.03 * px, y1, 0.06 * px, y0 - y1); };
/** A six-armed snowflake, frozen deep in the ice. */
function flake(g, x, y, r, ink) { g.strokeStyle = ink; g.lineWidth = r * 0.07; g.lineCap = 'round'; for (let k = 0; k < 6; k++) { g.save(); g.translate(x, y); g.rotate((k * Math.PI) / 3); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -r); for (const [a, l] of [[0.42, 0.3], [0.66, 0.24], [0.86, 0.13]]) for (const s of [-1, 1]) { g.moveTo(0, -r * a); g.lineTo(s * r * l * 0.8, -r * (a + l * 0.55)); } g.stroke(); g.restore(); } }
export function makeIce(C, look) {
  const o = new T.Group(), CUT = HOG - 1.4, RED = '#d42f2c', GREEN = '#20935a';
  o.add(sheet(CUT, END, 92, (g, at, px) => {
    const [x, y] = at(0, 0), disc = (r, ink) => { g.fillStyle = ink; g.beginPath(); g.arc(x, y, r * px, 0, 7); g.fill(); }; for (const [r, ink] of [[RINGS[3], GREEN], [RINGS[2], '#fbfdff'], [RINGS[1], RED], [RINGS[0], '#fbfdff']]) { disc(r + 0.025, 'rgba(20,40,70,.35)'); disc(r, ink); }
    // Twelve little stars in the green, and one in the middle.
    const star = (cx, cy, r, ink) => { g.fillStyle = ink; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, q = k % 2 ? r * 0.42 : r; g.lineTo(cx + Math.sin(a) * q, cy - Math.cos(a) * q); } g.closePath(); g.fill(); }; for (let k = 0; k < 12; k++) { const a = ((k + 0.5) * Math.PI) / 6, r = ((RINGS[3] + RINGS[2]) / 2) * px; star(x + Math.sin(a) * r, y - Math.cos(a) * r, 0.17 * px, 'rgba(255,255,255,.85)'); } star(x, y, 0.42 * px, '#f2b632');
    middle(g, at, px, CUT, END); stripe(g, at, px, 0, 0.05, 'rgba(38,66,110,.55)'); stripe(g, at, px, RINGS[3], 0.05, 'rgba(38,66,110,.55)'); stripe(g, at, px, HOG, 0.34, RED);
  }, look));
  o.add(sheet(NEAR, CUT, 46, (g, at, px) => {
    for (const [z, r] of [[-15, 1.5], [-21.5, 1.1]]) { const [x, y] = at(0, z); flake(g, x - 2.6 * px, y, r * px, 'rgba(90,150,205,.34)'); flake(g, x + 2.7 * px, y + 1.5 * px, r * 0.7 * px, 'rgba(90,150,205,.28)'); }
    middle(g, at, px, HACK - 1.6, CUT); stripe(g, at, px, HACK + 0.62, 0.06, 'rgba(38,66,110,.4)');
  }, look));
  // The hack: what you push yourself off from.
  const hack = new T.Mesh(bake([0.32, -0.32].map((x) => [new T.BoxGeometry(0.34, 0.12, 0.42), 0x2b3444, [x, 0.05, HACK - 1.75]])), shared); hack.receiveShadow = true; o.add(hack); return o;
}

// ---------- stones ----------
const TALL = 0.27; let granite = null, bodies = null;
/** Granite: grey with dark and light grains, polished. */
function rock() {
  if (granite) return granite; const map = canvas(256, 128, (g) => { const rnd = dice(4); g.fillStyle = '#8d93a0'; g.fillRect(0, 0, 256, 128); for (let k = 0; k < 5200; k++) { g.fillStyle = ['rgba(38,42,56,.7)', 'rgba(232,236,244,.65)', 'rgba(110,118,138,.8)', 'rgba(170,140,140,.5)'][(rnd() * 4) | 0]; const s = 0.6 + rnd() * 2.2; g.fillRect(rnd() * 256, rnd() * 128, s, s * (0.6 + rnd() * 0.8)); } }); map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(3, 1);
  granite = new T.MeshStandardMaterial({ map, roughness: 0.22, metalness: 0.05 }); granite.userData.keep = true; return granite;
}
function round() { if (bodies) return bodies; const p = [[0.34, 0.005], [0.62, 0.02], [0.86, 0.11], [0.975, 0.24], [1, 0.33], [1, 0.42], [0.965, 0.52], [0.85, 0.62], [0.72, 0.655], [0, 0.655]].map(([x, y]) => new T.Vector2(x * R, (y / 0.655) * TALL)); bodies = new T.LatheGeometry(p, 36); bodies.userData.keep = true; return bodies; }
/** A stone. mark: the sign of the team, 0 a star and 1 a fir tree, or -1 for none. */
export function makeStone(ink, mark) {
  const root = new T.Group(), body = new T.Mesh(round(), rock()), top = new T.Mesh(toy('stone-top', ink), shared); top.scale.setScalar(R); top.position.y = TALL - 0.004; body.castShadow = top.castShadow = body.receiveShadow = top.receiveShadow = true; root.add(body, top);
  if (mark >= 0) for (const s of [1, -1]) { const m = new T.Mesh(toy('mark-' + mark), shared); m.scale.setScalar(R * 1.75); m.position.set(s * R * 0.37, TALL + R * 0.1, 0); m.rotation.y = s > 0 ? -H : H; root.add(m); }
  return root;
}

// ---------- penguins ----------
/** A penguin who can stand, slide on its belly and sweep. It looks to -z, as all toys do. ink: its scarf and broom. hat: -1 for none. */
export function makePenguin(ink, hat = -1) {
  const root = new T.Group(), tilt = new T.Group(), head = new T.Group(), part = (name, to, paint) => { const m = new T.Mesh(toy(name, paint), shared); m.castShadow = true; to.add(m); return m; };
  root.add(tilt); part('peng-body', tilt, ink); part('peng-head', head); head.position.y = 1.22; tilt.add(head); if (hat >= 0) { const h = new T.Mesh(bake(hatOn(hat, 0, 0, 0)), shared); h.scale.setScalar(0.47); h.position.y = 0.6; h.castShadow = true; head.add(h); }
  const wings = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(s * 0.46, 1.02, 0); const m = part('peng-wing', g); if (s < 0) { m.scale.x = -1; } tilt.add(g); return g; }), broom = new T.Group(), b = part('broom', broom, ink); b.position.y = 0; broom.visible = false; root.add(broom);
  root.scale.setScalar(0.74); return { root, tilt, head, wings, broom };
}
/** How it holds itself. belly: 0 upright, 1 flat on the ice. up: wings in the air. sweep: 0 to 1, and t: the time. reach: 1 holds the broom far out. */
export function pose(k, { belly = 0, up = 0, sweep = 0, t = 0, look = 0, bob = 0, reach = 0 }) {
  k.tilt.rotation.set(-belly * 1.36 - sweep * 0.24, 0, Math.sin(t * 9) * 0.07 * bob); k.tilt.position.set(0, belly * 0.42, belly * 0.55); k.head.rotation.set(belly * 1.24 + sweep * 0.1, look, 0);
  const rub = Math.sin(t * 34) * sweep; for (const [i, w] of k.wings.entries()) { const s = i ? 1 : -1; w.rotation.set(-belly * 2.5 - sweep * 1.15 - up * 0.3, 0, s * (0.28 + up * (1.9 + Math.sin(t * 16 + i) * 0.35)) * (1 - belly) - s * sweep * 0.5); }
  k.broom.visible = sweep > 0.02; if (k.broom.visible) { k.broom.position.set(rub * 0.14, 1.06 - reach * 0.2, -0.5 - reach * 0.2); k.broom.rotation.set(0.52 + reach * 0.24, 0, rub * 0.22, 'YXZ'); }
}
/** Soft rings that lie on the ice. */
export const makeRing = (r0, r1, color, opacity = 0.9) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 48).rotateX(-H), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })); m.renderOrder = 3; m.visible = false; m.position.y = 0.02; return m; };
