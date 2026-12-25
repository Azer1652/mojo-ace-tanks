// Everything that can be seen around the gift tower: the shelf that draws all presents, the snowman who holds the tray, the balloons, the clouds,
// the village and the avalanche. Toys look to -z; here they are turned round, so that x runs to the right on the screen and the camera stands at +z.
import * as T from '../../vendor/three.min.js';
import { bake, shared, toyMaterial, hatOn, COLORS } from '../models.js';
import { toy } from '../toys.js';
import { snowy } from '../scene.js';
import { dice } from '../sky.js';
import { KINDS, GROUND, TRAY } from './sim.js';
import '../toys/stack.js';

const turned = new Map(), PI = Math.PI;
/** A toy that looks at us. Made once, then used by everybody. */
export const mine = (name) => { if (!turned.has(name)) turned.set(name, toy(name).rotateY(PI)); return turned.get(name); };
export const hexOf = (color) => COLORS[color % 8].hex;
/** Several toys in one, looking at us. */
const all = (parts) => bake(parts).rotateY(PI);
const solid = (g, cast = true) => { const m = new T.Mesh(g, shared); m.castShadow = cast; m.receiveShadow = true; return m; };

// ---------- the presents ----------
/** The material of the presents: each has its own paint on its paper, a bow that is pressed flat when something stands on it, and it can light up. */
const wrapping = () => {
  const m = toyMaterial(), first = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    first(s, r); s.vertexShader = 'attribute vec2 mark;attribute vec3 dye;attribute vec2 state;varying float vShine;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y-=mark.y*state.x;').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb*=mix(vec3(1.),dye,mark.x);vShine=state.y;');
    s.fragmentShader = 'varying float vShine;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=(diffuseColor.rgb+.35)*vShine;');
  };
  m.customProgramCacheKey = () => 'present'; return m;
};
/** The shape of a present, with for every corner how much paint is on it and how far it sticks out on top. */
function paper(k) {
  const name = 'st-' + KINDS[k].name, g = toy(name, 0xffffff).rotateY(PI), dark = toy(name, 0x000000).attributes.color, c = g.attributes.color, p = g.attributes.position, mark = new Float32Array(p.count * 2), h = KINDS[k].h + 0.03;
  for (let i = 0; i < p.count; i++) { const a = c.getX(i) + c.getY(i) + c.getZ(i), b = dark.getX(i) + dark.getY(i) + dark.getZ(i); mark[i * 2] = a > 0.001 && b < a * 0.98 ? 1 - (b / a) * 0.55 : 0; mark[i * 2 + 1] = Math.max(0, p.getY(i) - h) * 0.94; }
  g.setAttribute('mark', new T.BufferAttribute(mark, 2)); g.translate(0, -KINDS[k].low, 0); return g; // from here on its middle is where the sums think it is
}
const MOST = 40, inks = COLORS.map((c) => new T.Color(c.hex));
/** Draws all presents, one kind at a time. */
export class Shelf {
  constructor() { this.root = new T.Group(); this.mat = wrapping(); this.kinds = KINDS.map(() => null); this.m = new T.Matrix4(); this.p = new T.Vector3(); this.q = new T.Quaternion(); this.s = new T.Vector3(); this.e = new T.Euler(0, 0, 0, 'YZX'); this.ghost = null; }
  kind(k) {
    if (this.kinds[k]) return this.kinds[k]; const g = paper(k), n = MOST, o = new T.InstancedMesh(g, this.mat, n), dyn = (size) => new T.InstancedBufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage);
    g.setAttribute('dye', dyn(3)); g.setAttribute('state', dyn(2)); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; this.root.add(o); return (this.kinds[k] = o);
  }
  begin() { for (const o of this.kinds) if (o) o.count = 0; }
  /** b: { k, color, x, y, z, turn (radians, in the picture), yaw, roll, wide, high, press, shine } */
  put(b) {
    const o = this.kind(b.k), i = o.count; if (i >= MOST) return; o.count++; const K = KINDS[b.k], high = b.high || 1, wide = b.wide || 1;
    this.q.setFromEuler(this.e.set(b.roll || 0, b.yaw || 0, b.turn || 0)); const low = K.low * (1 - high); // squashed towards its bottom
    this.p.set(b.x + Math.sin(b.turn || 0) * low, b.y - Math.cos(b.turn || 0) * low, b.z || 0); o.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.set(wide, high, wide)));
    const c = inks[b.color % 8], g = o.geometry; g.attributes.dye.setXYZ(i, c.r, c.g, c.b); g.attributes.state.setXY(i, b.press || 0, b.shine || 0);
  }
  end() { for (const o of this.kinds) { if (!o) continue; o.visible = o.count > 0; if (!o.count) continue; o.instanceMatrix.needsUpdate = o.geometry.attributes.dye.needsUpdate = o.geometry.attributes.state.needsUpdate = true; } }
  /** Where it would land: for those who like some help. */
  shade(k, x, y, good) {
    if (!this.ghost) { this.ghost = new T.Mesh(this.kind(0).geometry, new T.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false })); this.ghost.renderOrder = 3; this.root.add(this.ghost); }
    this.ghost.visible = k >= 0; if (k < 0) return; this.ghost.geometry = this.kind(k).geometry; this.ghost.position.set(x, y + KINDS[k].low, 0.02); this.ghost.material.color.set(good ? 0x35f07c : 0xffd23f);
  }
}

// ---------- the waiter ----------
const FACES = ['st-calm', 'st-worry', 'st-panic'];
export function makeWaiter() {
  const root = new T.Group(), body = solid(mine('st-man')), head = new T.Group(), faces = FACES.map((n) => solid(mine(n), false)), arms = [], tray = solid(mine('st-tray')), tilt = new T.Group();
  body.scale.setScalar(0.88); root.position.y = GROUND; root.add(body); head.position.y = 2.9; head.add(solid(mine('st-head')), ...faces); root.add(head); tilt.add(tray); faces.forEach((f, k) => { f.visible = !k; });
  for (const s of [-1, 1]) { const arm = solid(mine('st-arm')), hand = solid(mine('st-glove'), false); hand.position.set(s * 2.12, -0.24, 0.95); hand.rotation.z = -s * 0.25; tilt.add(hand); arm.position.set(s * 0.62, 2.1, 0.25); root.add(arm); arms.push({ arm, hand, s }); }
  return { root, body, head, faces, arms, tilt, tray, mood: 0, since: 0 };
}

// ---------- those who play ----------
const arms = (up) => [[-1], [1]].map(([s]) => ['st-kidarm', null, [s * 0.36, 0.72, -0.04], up ? [0.2, 0, s * 2.5] : [0.5, 0, s * 0.35]]);
const kidOn = (y, color, hat, up) => [['st-kid', hexOf(color), [0, y, 0]], ...arms(up).map(([n, , p, r]) => [n, hexOf(color), [p[0], p[1] + y, p[2]], r]), [hatOn(hat, 0, 0, 0)[0][0], null, [0, y + 1.5, 0.02], [0, 0, 0], 0.82]];
/** Somebody who stands in the snow and watches. */
export function makeFan(p) { const calm = solid(all([['st-legs', hexOf(p.color)], ...kidOn(0.42, p.color, p.hat, false)])), wild = solid(all([['st-legs', hexOf(p.color)], ...kidOn(0.42, p.color, p.hat, true)])), root = new T.Group(); wild.visible = false; root.add(calm, wild); return { root, calm, wild }; }
const rope = new T.CylinderGeometry(0.028, 0.028, 1, 5).translate(0, -0.5, 0), twine = new T.MeshLambertMaterial({ color: 0xf3e4c4 });
/** The balloon in which a player brings a present. The floor of its basket is at 0. */
export function makeBalloon(p) {
  const root = new T.Group(), sway = new T.Group(), bag = solid(all([['st-balloon', hexOf(p.color), [0, 2.42, 0]], ['st-basket', hexOf(p.color)]]), false), kid = solid(all(kidOn(0, p.color, p.hat, false)), false), line = new T.Mesh(rope, twine), hook = solid(mine('st-hook'), false);
  kid.position.y = 0.12; sway.add(bag, kid); root.add(sway, line, hook); return { root, sway, bag, kid, line, hook };
}
/** Whoever is out floats along as a cloud. */
export const makeCloud = (p) => solid(all([['st-cloud', hexOf(p.color)], [hatOn(p.hat, 0, 0, 0)[0][0], null, [0.06, 0.82, 0], [0, 0, -0.08], 0.85]]), false);
export const makeWave = () => { const root = new T.Group(); for (let k = 0; k < 3; k++) { const m = solid(mine('st-wave'), false); m.rotation.y = PI; m.scale.setScalar(1.35 + 0.12 * (k % 2)); m.position.set(-k * 0.5, 0, 1.9 - k * 2.3); root.add(m); } const p = solid(mine('st-penguin')); root.add(p); root.visible = false; return { root, penguin: p }; };
export const makeStar = () => solid(mine('st-star'));
export const makeFlag = (color) => solid(all([['st-flag', hexOf(color)]]).rotateY(PI), false);

// ---------- around it ----------
/** Candy canes on top of each other, as a measure. Marks at every whole number, 0 is the tray. */
export function makeMeasure() {
  const n = 9, o = new T.InstancedMesh(mine('st-stick').clone().rotateY(PI), shared, n), m = new T.Matrix4(); for (let k = 0; k < n; k++) o.setMatrixAt(k, m.makeTranslation(0, -5 + k * 5, 0)); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true;
  const top = solid(mine('st-crook').clone().rotateY(PI), false); top.position.y = -5 + n * 5; const root = new T.Group(); root.add(o, top); return root;
}
/** The village square. Everything in it that never moves is one shape. */
export function makeVillage(look, seed) {
  const rnd = dice(seed), root = new T.Group(), G = GROUND, parts = [], glow = [];
  // The snow: flat where we play, with drifts further away.
  const high = (x, z) => { const d = Math.hypot(x, z * 1.2); return Math.max(0, d - 9) * 0.05 * (1 + Math.sin(x * 0.31 + z * 0.17) + 0.6 * Math.sin(x * 0.13 - z * 0.41)); }, g = new T.PlaneGeometry(150, 130, 60, 52).rotateX(-PI / 2).translate(0, 0, -32), P = g.attributes.position, col = new Float32Array(P.count * 3), c = new T.Color();
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), y = high(x, z); P.setY(i, y); c.set(0xf4f8ff).multiplyScalar(0.9 + 0.1 * Math.min(1, y / 2)); col.set([c.r, c.g, c.b], i * 3); } g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
  const snow = new T.Mesh(g, snowy({}, 7, 1)); snow.position.y = G; snow.receiveShadow = true; root.add(snow);
  const put = (name, x, z, size = 1, yaw = 0, paint = null) => parts.push([name, paint, [x, G + high(x, z) - 0.05, z], [0, PI + yaw, 0], size]);
  // Houses in a half circle, the big tree, lamps and woods behind them.
  const row = [[-15.5, -9, 0.85, 1.05], [-10.5, -15, 0.45, 1.15], [-3.6, -19.5, 0.12, 1.2], [4.4, -20, -0.1, 1.1], [11.5, -15.5, -0.5, 1.2], [16.5, -8.5, -0.9, 1]];
  row.forEach(([x, z, yaw, s], k) => { put(k % 2 ? 'house' : 'house~', x, z, s, yaw); glow.push([x + Math.sin(yaw) * 2.6 * s, G + 1.7, z + Math.cos(yaw) * 2.6 * s, 5, '#ffb45a']); });
  put('xmas', -6.9, -8.5, 1.35, 0.4); glow.push([-6.9, G + 5, -7.4, 8, '#ffd27a']); put('snowman~', 8.7, -7.2, 0.85, -0.4); put('lolly', 11.2, -4.6, 0.8, -0.3); put('cane', -10.4, -4.8, 0.7, 0.4); put('present', -5.0, -5.9, 0.8, 0.5); put('present2', -8.7, -5.6, 0.75, -0.3); put('present3', -6.4, -5.1, 0.7, 0.2);
  for (const [x, z] of [[-4.6, -3.8], [6.3, -5.2], [-12.4, -8.2], [13, -9.4], [0.6, -13]]) { put('st-lamp', x, z, 1); glow.push([x, G + high(x, z) + 3.5, z + 0.3, 3.4, '#ffd98a']); }
  for (let k = 0; k < 46; k++) { const a = PI * (1.04 + 0.92 * rnd()), d = 23 + rnd() * 20, x = Math.cos(a) * d * 1.25, z = Math.sin(a) * d * 0.9 - 2; put('tree~', x, z, 0.95 + rnd() * 0.75, rnd() * 6); }
  for (const [x, z, s] of [[-18, -3, 1.1], [18.5, -2.5, 1], [-20.5, -7, 1.3], [21, -9, 1.35], [9.5, -11, 0.8]]) put('tree', x, z, s, x);
  const village = solid(bake(parts)); village.castShadow = false; root.add(village); if (look.halo) root.add(halos(glow, look.halo)); return root;
}
/** A soft light around every lamp. */
function halos(list, strong) {
  const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('size', new T.Float32BufferAttribute(list.map((p) => p[3]), 1)); g.setAttribute('ink', new T.Float32BufferAttribute(list.flatMap((p) => c.set(p[4]).toArray()), 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { strong: { value: strong }, tall: { value: 900 } },
    vertexShader: 'attribute float size;attribute vec3 ink;varying vec3 vInk;uniform float tall;void main(){vInk=ink;vec4 m=modelViewMatrix*vec4(position,1.);m.xyz*=1.-1.2/max(1.,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=min(256.,tall*projectionMatrix[1][1]*.5*size/max(1.,-m.z));}',
    fragmentShader: 'varying vec3 vInk;uniform float strong;void main(){float d=length(gl_PointCoord-.5)*2.,a=max(0.,1.-d);gl_FragColor=vec4(vInk*a*a*strong,1.);}' }));
  o.onBeforeRender = (r) => { o.material.uniforms.tall.value = r.domElement.height; }; o.renderOrder = 3; return o;
}
/** Clouds, the higher the more: up there the tower should feel high. Each drifts at its own pace. */
export function makeClouds(tint) {
  const n = 16, c = new T.Color(tint).lerp(new T.Color(0xffffff), 0.35), m = new T.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, transparent: true, opacity: 0.93 }), o = new T.InstancedMesh(mine('st-puff'), m, n), rnd = dice(5), list = Array.from({ length: n }, (_, k) => ({ x: (rnd() - 0.5) * 44, y: 5 + k * 1.75 + rnd() * 2, z: -9 - rnd() * 14, s: 0.7 + rnd() * 0.9, v: 0.12 + rnd() * 0.25 }));
  o.frustumCulled = false; const M = new T.Matrix4(); o.userData.drift = (t) => { list.forEach((c, k) => { const x = ((((c.x + c.v * t + 24) % 48) + 48) % 48) - 24; M.makeScale(c.s, c.s, c.s).setPosition(x, c.y, c.z); o.setMatrixAt(k, M); }); o.instanceMatrix.needsUpdate = true; }; return o;
}
/** Snow that falls around the camera, for ever. */
export function makeFlakes() {
  const n = 240, rnd = dice(3), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, rnd), 3)); g.setAttribute('size', new T.Float32BufferAttribute(Array.from({ length: n }, () => 0.06 + rnd() * 0.1), 1));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new T.Vector3() }, tall: { value: 900 }, wind: { value: 0 } },
    vertexShader: 'attribute float size;uniform float t,tall,wind;uniform vec3 eye;void main(){vec3 box=vec3(30.,26.,22.),v=vec3(wind+.5*sin(t*.4+position.z*20.),-1.1-position.x*.9,.0);vec3 p=mod(position*box+v*vec3(1.,t,1.)-eye,box)-box*.5+eye;p.z-=6.;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(24.,tall*projectionMatrix[1][1]*.5*size/max(1.,-m.z));}',
    fragmentShader: 'void main(){float a=smoothstep(.5,.15,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,1.,1.,a*.8);}' }));
  o.frustumCulled = false; o.renderOrder = 4; o.onBeforeRender = (r, s, c) => { const u = o.material.uniforms; u.tall.value = r.domElement.height; u.eye.value.copy(c.position); }; return o;
}
/** Soft round shadows. */
export function makeBlobs(n) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(14,6,30,.75)'); gr.addColorStop(0.4, 'rgba(14,6,30,.45)'); gr.addColorStop(1, 'rgba(14,6,30,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), n); m.frustumCulled = false; m.renderOrder = 2; m.count = 0; return m;
}
/** A dotted line, straight down. */
export function makeDots(n = 26) { const m = new T.InstancedMesh(new T.SphereGeometry(0.1, 8, 6), new T.MeshBasicMaterial({ transparent: true, opacity: 0.85 }), n); m.frustumCulled = false; m.count = 0; m.renderOrder = 3; return m; }
export { TRAY };
