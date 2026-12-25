// The picture of "Storm the fort": the castle of ice, the wall that crumbles, the elves on it, and the giant snowman. It hangs on the view of the snowball fight (view.js),
// which draws our own people, their walls and everything that flies. The middle of the fort stays at (0, 0), as in the rules (fort.js). When everybody runs on to the
// next stage, the whole castle slides past underneath: `shift` says how far.
import * as T from '../../vendor/three.min.js';
import { bake, shared } from '../models.js';
import { toy, simple, thrifty } from '../toys.js';
import { snowy } from '../scene.js';
import { SKY, dice } from '../sky.js';
import '../toys/fort.js';
import { TPS, UP, THROW, HALF, placeOf, out } from './sim.js';
import { RING, COLUMNS, WALLS, POST, STAND, GIANT, DOWN, FLY, WAVE, angleOf, wallFor, foeUp, bows, sways, isOpen, inhales, headAt, noseAt } from './fort.js';
import { RUN, BACK } from './siege.js';
import { Many, Fighter, jointed, solid, halos, makeBlobs, hexOf } from './models.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
export const STRIDE = 18; // from the middle of one stage to the middle of the next
const WHITE = [0xffffff, 0xf2f8ff, 0xdfeaf8], ICY = [0xffffff, 0xcfe4f8, 0xb9e6fb], STAR = [0xffd23f, 0xfff0b0, 0xff9d3c], GIFT = [0xe0342f, 0x3f9ff0, 0xf5b52a, 0x2a9d57, 0x8d54d6, 0xff77b0], GANG = [0x7a4fd0, 0x5b46b8, 0x9a56cf];
const V = new T.Vector3(), P = {}, N = {};

// ---------- the giant ----------
const BONES = [[0, 0, 0], [0, GIANT.head, 0], [1.5, 3.95, 0], [0, -1.5, 0], [-1.5, 3.95, 0], [0, -1.5, 0], [0, 0, -1.28], [0.47, 0.68, -1.2], [-0.47, 0.68, -1.2], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 3.62, 0], [-0.5, 0.0, -1.42]], KIN = [-1, 0, 0, 2, 0, 4, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1];
const [BODY, HEAD, ARMR, FORER, ARML, FOREL, NOSE, BROWR, BROWL, FROWN, SMILE, OHH, WOOZY, PUPILS, LIDS, SPIRALS, SCARF, TEAR] = BONES.keys();
/** So many people here: whoever is out of sight need not be drawn. Somebody made of joints cannot tell how big they are, so we say it: a ball of three metres, arms and jumps and all. */
const cull = (m) => { if (m.frustumCulled) return; m.boundingSphere = new T.Sphere(new T.Vector3(0, 0.8, 0), 3); m.frustumCulled = true; };
class Giant {
  constructor() {
    const g = jointed([[['gi-body']], [['gi-head']], [['gi-arm']], [['gi-fore', 0xd3262b]], [['gi-arm', null, [0, 0, 0], [0, PI, 0]]], [['gi-fore', 0x2b9d57, [0, 0, 0], [0, 0, 0], [-1, 1, 1]]], [['gi-nose']], [['gi-brow']], [['gi-brow', null, [0, 0, 0], [0, 0, 0], [-1, 1, 1]]], [['gi-frown']], [['gi-smile']], [['gi-ohh']], [['gi-woozy']], [['gi-pupils']], [['gi-lids']], [['gi-spirals']], [['gi-scarf']], [['gi-tear']]], BONES, KIN);
    this.root = new T.Group(); this.mesh = new T.SkinnedMesh(g, shared); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; const b = (this.b = BONES.map((j) => { const q = new T.Bone(); q.position.set(...j); return q; })); KIN.forEach((q, k) => { if (q >= 0) b[q].add(b[k]); }); this.mesh.add(b[0]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(b)); this.root.add(this.mesh);
    Object.assign(this, { yaw: 0, squash: 0, wide: 0, jolt: 0, arms: [0, 0, 0, 0], blink: 2, look: 0, mood: 0, face: '', hold: 0 }); for (const k of [SMILE, OHH, WOOZY, SPIRALS, SCARF, TEAR]) b[k].scale.setScalar(0.001);
  }
  /** Which mouth, and which eyes. */
  mimic(face) { if (face === this.face) return; this.face = face; const b = this.b, on = (k, y) => b[k].scale.setScalar(y ? 1 : 0.001); on(FROWN, face === 'cross'); on(SMILE, face === 'glad'); on(OHH, face === 'ohh'); on(WOOZY, face === 'dizzy'); on(SPIRALS, face === 'dizzy'); on(PUPILS, face !== 'dizzy'); on(LIDS, face === 'cross'); }
  /** s: { t, dt, k, g (his plan), stage, rage, end ('', 'won', 'lost'), since (seconds), back } */
  pose(s) {
    const b = this.b, { g, k, t } = s, fast = (r) => 1 - Math.exp(-s.dt * r), busy = !!g.kind, warm = busy ? clamp((k - g.k) / g.warn, 0, 1) : 0, open = isOpen(g, k), bow = bows(g, k), sway = sways(g, k); let yaw = (s.eye || 0) + Math.sin(t * 0.31) * 0.2 + Math.sin(t * 0.83) * 0.08, /* he keeps an eye on you */ lift = 0, squash = Math.sin(t * 1.7) * 0.012, wide = 0, face = 'cross', ax = 0.1 + Math.sin(t * 1.7) * 0.04, az = 0.5, fx = 0.35, tilt = 0, frown = 0, lean = 0, shake = s.rage ? 0.012 : 0;
    if (busy && k < g.till + 10) yaw = Math.atan2(g.s, g.c); if (s.stage > 0 && s.back > 0) { yaw = 0; face = 'glad'; lift = Math.abs(Math.sin(t * 9)) * 0.22; ax = 0.35; az = 2.05 + Math.sin(t * 12) * 0.25; fx = 0.3; tilt = -0.15; }
    if (busy && !open && k < g.from) {
      frown = 0.12;
      if (g.kind === 'boulder') { const dig = ease(clamp(warm / 0.3, 0, 1)), up = ease(clamp((warm - 0.3) / 0.35, 0, 1)), go = clamp((k - g.k - g.warn) / 9, 0, 1); ax = mix(mix(0.1, 0.95, dig), 2.95, up) - go * 1.7; az = mix(mix(0.5, 0.12, dig), 0.3, up); fx = mix(mix(0.35, 0.3, dig), 0.32, up); squash += -0.1 * dig * (1 - up) + 0.04 * up - go * 0.06 * (1 - clamp((k - g.k - g.warn - 9) / 20, 0, 1)); lean = 0.22 * dig * (1 - up) - 0.07 * up + go * 0.2; tilt = up * -0.22 * (1 - go); shake = up * (1 - go) * 0.03; face = up > 0.2 && go < 0.5 ? 'ohh' : 'cross'; }
      else if (g.kind === 'stomp') { const jump = 34, T0 = g.k + g.warn - jump, low = ease(clamp((k - g.k) / Math.max(8, g.warn - jump - 4), 0, 1)), a = clamp((k - T0) / jump, 0, 1), land = k - g.k - g.warn; lift = a > 0 && a < 1 ? 4 * a * (1 - a) * 2.5 : 0; squash += a > 0 && a < 1 ? 0.12 : land >= 0 ? -0.3 * Math.exp(-land / 9) * Math.cos(land * 0.35) : -0.24 * low; ax = a > 0 && a < 1 ? 2.7 : land >= 0 ? mix(2.7, 0.3, clamp(land / 12, 0, 1)) : -0.7 * low; az = a > 0 ? 0.75 : 0.5; fx = 0.3; shake = a > 0 ? 0 : low * 0.025; frown = 0.2; face = a > 0 && a < 1 ? 'ohh' : 'cross'; }
      else if (g.kind === 'breath') { const inn = g.choke ? 0 : ease(clamp((k - g.k - 14) / (g.warn - 14), 0, 1)), blow = !g.choke && k >= g.k + g.warn ? clamp((k - g.k - g.warn) / 8, 0, 1) * clamp((g.from - k) / 12, 0, 1) : 0, wind = 1 - clamp((k - g.k - g.warn) / 26, 0, 1); wide = inn * 0.24 * wind; tilt = -0.3 * inn * wind + 0.18 * blow; lean = -0.07 * inn * wind + 0.12 * blow; ax = -0.55 * inn * wind + 0.2; az = 0.6 + inn * 0.35; shake = inn * wind * 0.02 + blow * 0.02; face = 'ohh'; b[OHH].userData = { big: 0.8 + inn * 0.75 * wind - blow * 0.15 }; }
    }
    if (bow > 0.02 || open) { face = 'dizzy'; ax = 0.25 + Math.sin(t * 2.2) * 0.12; az = 0.32 + Math.sin(t * 1.9) * 0.1; fx = 0.15 + Math.sin(t * 2.5 + 1) * 0.2; lean = 0.1 * bow; frown = -0.3; squash += -0.05 * bow; }
    if (s.end === 'won') { const m = clamp(s.since / 1.4, 0, 1); yaw = 0; lift = 0; squash = -0.1 * ease(m) + Math.sin(t * 2) * 0.01 + (s.since > 4 ? Math.abs(Math.sin(t * 6)) * 0.05 : 0); face = s.since > 3.4 ? 'glad' : 'dizzy'; if (s.since < 0.4) face = 'ohh'; else if (s.since < 3.4) face = 'sad'; frown = -0.42; ax = s.since > 4 ? 0.35 : 0.5; az = s.since > 4 ? 2.15 + Math.sin(t * 7) * 0.25 : 0.3; fx = s.since > 4 ? 0.3 : 1.1; tilt = s.since < 3.4 ? 0.28 : -0.05; }
    if (s.end === 'lost') { yaw = Math.sin(t * 2) * 0.25; face = 'glad'; lift = Math.abs(Math.sin(t * 5)) * 0.35; ax = 0.35; az = 2.1 + Math.sin(t * 10) * 0.3; fx = 0.3; frown = -0.1; }
    let d = yaw - this.yaw; d -= Math.round(d / (2 * PI)) * 2 * PI; this.yaw += d * fast(open ? 20 : 5); this.squash += (squash - this.squash) * fast(18); this.wide += (wide - this.wide) * fast(10); this.jolt = Math.max(0, this.jolt - s.dt * 4); const q = this.squash - this.jolt * 0.07, j = Math.sin(t * 61) * (shake + this.jolt * 0.02);
    this.root.position.set(j, Math.max(0, lift), Math.sin(t * 47) * shake); this.root.rotation.y = this.yaw + PI; b[BODY].scale.set(1 - q * 0.45 + this.wide, 1 + q, 1 - q * 0.45 + this.wide); b[BODY].rotation.set(-lean, 0, Math.sin(t * 0.85) * 0.012 - sway * 0.05, 'YXZ');
    const hs = 1 / b[BODY].scale.x; b[HEAD].position.set(-sway * 0.6, GIANT.head - bow * 0.85, -bow * 1.25); b[HEAD].scale.set(hs, 1 / b[BODY].scale.y, hs); b[HEAD].rotation.set(-tilt + lean - bow * 0.12, busy ? 0 : Math.sin(t * 0.55) * 0.22, sway * 0.16 + Math.sin(t * 1.1) * 0.02, 'YXZ');
    const A = this.arms; [ax, az, fx, frown].forEach((v, n) => { A[n] += (v - A[n]) * fast(n === 0 && busy ? 16 : 9); }); b[ARMR].rotation.set(A[0], 0, A[1], 'ZXY'); b[ARML].rotation.set(A[0] + Math.sin(t * 1.3) * 0.03, 0, -A[1], 'ZXY'); b[FORER].rotation.set(A[2], 0, -A[1] * 0.35); b[FOREL].rotation.set(A[2], 0, A[1] * 0.35);
    b[BROWR].rotation.set(0, -0.32, 0.3 + A[3]); b[BROWL].rotation.set(0, 0.32, -0.3 - A[3]); b[BROWR].position.y = b[BROWL].position.y = 0.66 - A[3] * 0.25; if (face === 'sad') { this.mimic('sad'); b[FROWN].scale.setScalar(1); } else this.mimic(face); if (this.face === 'ohh') b[OHH].scale.setScalar((b[OHH].userData.big || 0.75) * 1);
    const gl = inhales(g, k) || open ? 1 + Math.sin(t * 11) * 0.09 + 0.12 : 1; b[NOSE].scale.setScalar(gl); this.blink -= s.dt; if (this.blink < 0) this.blink = 2 + Math.random() * 3; const shut = this.blink < 0.12; if (this.face !== 'dizzy') { b[PUPILS].scale.set(1, shut ? 0.1 : 1, 1); b[PUPILS].position.set(Math.sin(t * 0.7) * 0.05, busy ? -0.03 : Math.sin(t * 0.9) * 0.03, 0); }
    b[SPIRALS].rotation.z = 0; const sc = s.end === 'won' ? ease(clamp((s.since - 3.2) / 0.5, 0, 1)) : 0; b[SCARF].scale.set(sc + 0.001, sc + 0.001, sc + 0.001); const te = s.end === 'won' && s.since > 1.2 && s.since < 3.6 ? ((s.since - 1.2) % 1.2) / 1.2 : -1; b[TEAR].scale.setScalar(te >= 0 ? Math.min(1, te * 4) * 1.4 : 0.001); b[TEAR].position.set(-0.5, 0 - Math.max(0, te) * 0.95, -1.42 + Math.max(0, te) * 0.1);
  }
  /** Where the big snowball is that he holds up, in the world. */
  hands(v) { this.root.updateWorldMatrix(true, true); v.set(0, -1.6, 0).applyMatrix4(this.b[FORER].matrixWorld); return v.add(N.v || (N.v = new T.Vector3())).sub(N.v).add((N.w || (N.w = new T.Vector3())).set(0, -1.6, 0).applyMatrix4(this.b[FOREL].matrixWorld)).multiplyScalar(0.5); }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); this.root.removeFromParent(); }
}

// ---------- the castle ----------
/** How high the snow lies: flat where people run, hills beyond. */
const high = (x, z) => { const a = Math.max(0, Math.abs(x) - 16.5), b = Math.max(0, z - 21), c = Math.max(0, -46 - z), d = Math.hypot(a, b, c), k = ease(clamp(d / 12, 0, 1)); return k * (d * 0.13 + 0.7 * Math.sin(x * 0.23 + z * 0.11) + 0.5 * Math.sin(z * 0.31)) + Math.max(0, d - 26) * 0.12; };
const WAYS = [{ x: 5.4, z: -0.7 }, { x: 5.4, z: -STRIDE - 0.7 }]; // the towers at both sides of a gap in the wall
function ground(look, pools) {
  const xs = [], zs = [], pos = [], col = [], idx = [], c = new T.Color(), warm = new T.Color(...(look.pool || [1, 1, 1])); for (let i = 0; i <= 62; i++) { const u = (i / 62) * 2 - 1; xs.push(Math.sign(u) * (Math.abs(u) < 0.7 ? Math.abs(u) / 0.7 * 17 : 17 + ((Math.abs(u) - 0.7) / 0.3) ** 1.6 * 62)); } for (let j = 0; j <= 100; j++) { const v = j / 100; zs.push(v < 0.14 ? 80 - (v / 0.14) ** 0.7 * 58 : v < 0.86 ? 22 - ((v - 0.14) / 0.72) * 70 : -48 - ((v - 0.86) / 0.14) ** 1.5 * 60); }
  for (const z of zs) for (const x of xs) {
    let lit = 0; for (const [a, b, w] of pools) lit = Math.max(lit, 1 - Math.hypot(x - a, z - b) / w); const way = clamp(1 - Math.abs(x + Math.sin(z * 0.3) * 0.5) / 3.4, 0, 1) * (z < 17 && z > -38 ? 1 : 0); let y = high(x, z); y += (Math.sin(x * 1.3 + z * 0.4) * Math.sin(z * 1.1)) * 0.025 - way * 0.02;
    c.setRGB(1, 1, 1).lerp(warm, ease(clamp(lit, 0, 1))).multiplyScalar(0.95 + 0.05 * Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.5)) - way * 0.08); pos.push(x, y, z); col.push(c.r, c.g, Math.min(1.1, c.b * 1.02));
  }
  const W = xs.length; for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // The grain of the snow comes along when the castle slides past.
  const m = snowy({ color: look.white || 0xf4f9ff, emissive: 0xdfeaff, emissiveIntensity: look.snow }, 6), was = m.onBeforeCompile, slid = { value: 0 }; m.onBeforeCompile = (s) => { was(s); s.uniforms.slid = slid; s.fragmentShader = 'uniform float slid;\n' + s.fragmentShader.replaceAll('vWorld.xz', '(vWorld.xz-vec2(0.,slid))').replaceAll('vWorld.zx', '(vWorld.zx-vec2(slid,0.))'); }; m.customProgramCacheKey = () => 'snow that slides'; const o = new T.Mesh(g, m); o.receiveShadow = true; o.userData.slid = slid; return o;
}
/** Everything that stands still, in four pieces: the first wall, the courtyard with the second wall, the end, and the heap of presents there. What we have run through sinks into the snow, or it would be in front of everybody's eyes.
    Around each of the three middles nothing tall may stand where people are, or where somebody looks from: that is up to 17 metres away, in front of the fort. */
function scenery(look, seed) {
  const rnd = dice(seed), root = new T.Group(), pieces = [[], [], [], []]; const glow = [], gates = [[], []], pools = [], put = (n, x, z, s = 1, yaw = 0, paint = null, y = null) => pieces[n === 'ft-hoard' ? 3 : z > -3 ? 0 : z > -22 ? 1 : 2].push([n, paint, [x, (y === null ? high(x, z) - 0.05 : y), z], [0, yaw, 0], s]), lamp = (x, z, a) => { put('sn-lamp', x, z, 1, a); glow.push([x, 3.28, z, 3.6, '#ffd98a']); pools.push([x, z, 4.8]); };
  WAYS.forEach(({ x, z }, w) => { for (const s of [-1, 1]) { put('ft-tower', s * x, z, 1, s * -0.35); put('ft-flag', s * x, z, 1, s > 0 ? 0.2 : PI - 0.2, null, 9.0); gates[w].push([s * x - s * 0.4, 3.4, z + 1.9, 3.4, '#ffb45a']); pools.push([s * x * 0.9, z + 3.4, 3.6]); for (let k = 0; k < 3; k++) put('ft-rampart', s * (x + 3.2 + k * 4), z + k * 0.25, 1, PI + s * k * -0.06); put('ft-tower', s * 18.6, z + 1, 0.92, 0); } });
  // The first courtyard, with houses the giant's elves live in, and the last one, with everything he took.
  for (const [x, z, s, a] of [[-18.8, -7, 1.1, -PI / 2], [19, -8, 1.15, PI / 2], [-19.4, -25, 1.15, -PI / 2 - 0.1], [19.4, -26, 1.1, PI / 2 + 0.1], [-19.2, -34, 1.05, -PI / 2 - 0.3], [19.2, -34.5, 1.1, PI / 2 + 0.3]]) { put(z < -22 ? 'house~' : 'house', x, z, s, a + PI); const w = x > 0 ? -1 : 1; glow.push([x + w * 2.8, 1.7, z, 4.6, '#ffae52']); pools.push([x + w * 3, z, 4]); }
  put('ft-keep', 0, -50, 1, PI); for (const [x, y] of [[-3.2, 2.9], [3.2, 2.9], [-1.7, 4.2], [1.7, 4.2], [0, 8.2], [-5.4, 6.2], [5.4, 6.2]]) glow.push([x, y, -49.6, 3.6, '#ffb45a']); pools.push([0, -45, 9]);
  put('ft-hoard', 0, -41.4, 1.12, PI); put('ft-hoard', -7.8, -43.6, 0.72, 1); put('ft-hoard', 7.8, -43.4, 0.75, 2.4); glow.push([0, 3.4, -40, 9, '#ffcf6a']);
  for (const [x, z, s] of [[-9.6, -37.6, 1.1], [9.8, -38, 1], [-17.8, 3.4, 1.15], [18, 3, 1.2], [-9.4, -19.9, 0.8], [9.6, -20.2, 0.85]]) { put('xmas', x, z, s, rnd() * 6); glow.push([x, 5.4 * s, z, 4.6, '#d9a85a']); pools.push([x, z, 3.4]); }
  for (const s of [-1, 1]) { lamp(s * 17.4, -14.5, 0); lamp(s * 7.4, -36.6, 0); lamp(s * 14.6, 11, 0); for (const [n, x, z] of [['cane', 7.6, 1.2], ['lolly', 9.9, 1.4], ['cane', 7.6, -16.6], ['lolly', 9.9, -16.4], ['sn-stall', 13.4, -20.6], ['snowman', 13, -37.2], ['ft-sack', 5.3, -20.4], ['ft-sack', 5.6, -39.4]]) put(n, s * x, z, { cane: 0.62, lolly: 0.62, snowman: 0.95 }[n] || 1, { 'sn-stall': PI - s * 0.5 }[n] ?? PI + s * 0.2); }
  const woods = []; for (let k = 0; k < 92; k++) { const s = rnd() < 0.5 ? -1 : 1, x = s * (21 + rnd() ** 1.4 * 34), z = 30 - rnd() * 100; woods.push([x, z]); } for (let k = 0; k < 18; k++) woods.push([(rnd() - 0.5) * 90, -58 - rnd() * 16]); const trees = new Many(toy('tree~'), woods.length, { cast: false }); trees.begin(); for (const [x, z] of woods) trees.put(x, high(x, z) - 0.2, z, 0, rnd() * 6, 0, 0.9 + rnd() * 0.9); trees.end(); root.add(trees.o);
  const g = ground(look, pools), parts = pieces.map((l) => { const m = thrifty(solid(bake(l))); m.onBeforeRender = (r, s, c, g) => simple(g, m.userData.plain); root.add(m); return m; }); root.add(g); if (look.halo) { const h = halos(glow, look.halo); root.add(h); gates.forEach((l, w) => { const q = halos(l, look.halo); q.name = ''; q.material.uniforms.tall = h.material.uniforms.tall; parts[w].add(q); }); } // the lights of a wall go down with it
  // Footprints: his boots have been here, and lots of small ones.
  const prints = makeBlobs(260); prints.begin(); for (let k = 0; k < 11; k++) for (const s of [-1, 1]) prints.put(s * 1.1 + Math.sin(k * 1.7) * 0.5, 0.012, 9 - k * 4.6 - (s > 0 ? 2.2 : 0), 0, 0, 0, 1.5, 1, 2.3); for (let k = 0; k < 16; k++) { let x = (rnd() - 0.5) * 22, z = 14 - rnd() * 52, a = rnd() * 6.283; for (let j = 0; j < 14; j++) { const s = j % 2 ? 1 : -1; if (Math.abs(x) < 15) prints.put(x + Math.cos(a) * 0.13 * s, 0.012, z - Math.sin(a) * 0.13 * s, 0, a, 0, 0.2, 1, 0.36); a += (rnd() - 0.5) * 0.35; x -= Math.sin(a) * 0.52; z -= Math.cos(a) * 0.52; } } prints.end(); prints.o.renderOrder = 1; root.add(prints.o);
  return { root, parts, slid: g.userData.slid, halo: root.getObjectByName('halo') };
}
/** The sun is on its way: a glow over the hills, that grows as the night goes by. */
function dawn() { const o = new T.Mesh(new T.CylinderGeometry(150, 150, 95, 40, 1, true, PI * 0.55, PI * 0.9), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, fog: false, uniforms: { much: { value: 0 } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 vU;uniform float much;void main(){float e=smoothstep(0.,.3,vU.x)*smoothstep(1.,.7,vU.x),y=max(0.,1.-vU.y);vec3 c=mix(vec3(.85,.28,.42),vec3(1.,.62,.28),y*y);gl_FragColor=vec4(c*pow(y,1.8)*e*much,1.);}' })); o.position.y = 30; o.renderOrder = -5; o.frustumCulled = false; return o; }
/** A sign on the snow: here comes something down. */
function marks(n) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 11; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill(); g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { g.save(); g.translate(64, 64); g.rotate((k * PI) / 2); g.beginPath(); g.moveTo(0, -14); g.lineTo(12, -36); g.lineTo(-12, -36); g.fill(); g.restore(); } return new Many(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), n, { cast: false, get: false, inks: true, order: 3, mat: new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false }) }); }
/** Posts and heaps of snow between our own walls. */
export function makePosts(forts, players) {
  const parts = [], put = (o, n, c, u, y, d, turn = 0, s = 1) => parts.push([n, c, [o.x + o.c * u - o.s * d, y, o.z - o.s * u - o.c * d], [0, o.a + turn, 0], s]);
  forts.forEach((o, i) => { for (const s of [-1, 1]) put(o, 'sn-heap', null, s * (HALF + 0.2), -0.04, 0.8, s * 1.3 + i, [0.46, 1.9, 0.62]); put(o, 'sn-heap', null, 0, -0.05, 0.98, i, [2.0, 0.32, 0.5]); put(o, 'sn-banner', hexOf(players[i]), -(HALF + 0.14), 0.3, 0.84, PI, 0.92); parts.push(['sn-ball', null, [o.x - o.c * (HALF + 0.49) - o.s * 0.84, 1.78, o.z + o.s * (HALF + 0.49) - o.c * 0.84], [0, o.a, 0], [0.12, 0.12, 0.05]]); });
  return solid(bake(parts));
}

export class Castle {
  /** v: the view this belongs to. */
  constructor(v) {
    this.v = v; this.root = new T.Group(); this.giant = new Giant(); this.root.add(this.giant.root); this.foes = []; this.key = ''; this.glow = 0; this.shivers = new Float32Array(COLUMNS); this.falls = []; this.old = null; this.gifts = []; this.end = ''; this.since = 0; this.turn = 0; this.near = 0;
    this.kit = { block: new Many(toy('ft-block'), 60), cap: new Many(toy('ft-cap'), 16, { cast: false }), star: new Many(toy('ft-star'), 12, { cast: false }), parcel: new Many(toy('ft-parcel'), 60, { inks: true }), heap: new Many(toy('sn-heap'), 48, { cast: false }), mark: marks(10), big: new Many(toy('sn-giant'), 10) };
    this.dawn = dawn(); this.shine = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: 0xffb347, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, toneMapped: false })); this.shine.renderOrder = 5; this.shine.visible = false; this.root.add(...Object.values(this.kit).map((m) => m.o), this.dawn, this.shine);
  }
  /** Another match, or another leg of this one. */
  setUp(S, look, seed) {
    const id = S.id + look; if (this.key !== id) { this.key = id; if (this.place) this.v.strip(this.place.root); this.place = scenery(SKY[look], seed); this.v.scene.add(this.place.root); this.old = null; this.leg = -1; this.seenEnd = 0; this.night = [this.v.sun.color.clone(), this.v.hemi.color.clone(), this.v.sun.intensity, this.v.hemi.intensity]; }
    if (this.leg !== S.r) { this.why = this.leg < 0 ? 'start' : S.fort.why; this.leg = S.r; this.stage = S.fort.stage; this.falls = []; this.crashed = false; this.puffed = false; this.poofs = 0; }
  }
  fresh() { this.gifts = []; this.end = ''; this.since = 0; }
  hide(on) { this.root.visible = on; if (this.place) this.place.root.visible = on; }
  dispose() { this.root.removeFromParent(); if (this.place) this.v.strip(this.place.root); for (const f of this.foes) f.f.dispose(); this.giant.dispose(); }

  // ---------- what the game tells ----------
  hit(c, k) { if (c >= 0) this.shivers[c] = 1; void k; }
  /** n blocks fall from piece c, which has `left` blocks now. */
  crumble(c, left, n) { const v = this.v, q = POST[c], W = WALLS[this.stage]; this.shivers[c] = 1; for (let r = 0; r < n; r++) { const x = q.s * (RING + 0.1), y = (left + r + 0.5) * W.high, z = q.c * (RING + 0.1); v.burst(x, y, z, 14, 3, ICY, { size: 0.55, life: 0.9, g: 7, up: 1, drag: 1.2 }); v.crumbs(x, y, z, 8, 3.4, q.s * 1.6, q.c * 1.6, 0.24); } }
  /** An elf falls over. */
  tumble(j, own) { const f = this.foes[j]; if (!f) return; f.fall = 0.001; f.turn = Math.random() < 0.5 ? -1 : 1; const p = f.f.root.position; this.v.burst(p.x, p.y + 1.3, p.z, 16, 4, WHITE, { size: 0.35, life: 0.7, g: 8, up: 1.5 }); this.v.burst(p.x, p.y + 1.6, p.z, 9, 3.4, STAR, { size: 0.24, life: 0.8, glow: true, up: 1 }); if (own) this.v.float(p.x, p.y + 2.6, p.z, '+1', 'sn-plus'); }
  /** A ball on the giant. good: it hurt. */
  bonk(h, good, nose) { const v = this.v; if (good) { this.giant.jolt = 1; v.burst(h.x, h.y, h.z, nose ? 22 : 12, 5, STAR, { size: 0.32, life: 0.8, glow: true, up: 1.5, g: 3 }); v.burst(h.x, h.y, h.z, 14, 4, WHITE, { size: 0.5, life: 0.7, g: 6 }); } else { v.burst(h.x, h.y, h.z, 6, 1.6, [0xc6d8ee, 0xe6f0fb], { size: 0.26, life: 0.4, g: 9 }); } }
  gulp() { headAt(this.g || { s: 0, c: 1 }, 0, P); this.v.burst(P.x, P.y - 0.4, P.z + 1.6, 12, 3, WHITE, { size: 0.4, life: 0.6 }); this.giant.jolt = 1; }
  /** The moments of an attack. */
  mark(what, g) {
    const v = this.v; this.g = g; if (what === 'go' && g.kind === 'stomp') { v.shake = Math.max(v.shake, 1); for (const i of v.mine) v.jolt(i, 0.75); for (let k = 0; k < 40; k++) { const a = (k / 40) * 6.283; v.puff(Math.sin(a) * 2.2, 0.2, Math.cos(a) * 2.2, Math.sin(a) * 7, 1.4 + Math.random() * 2, Math.cos(a) * 7, 0.8, 1.1, 0xf4f8ff, { grow: 1.2, drag: 1.4, a: 0.8, g: 3 }); } }
    if (what === 'hit' && g.kind === 'boulder') for (const [i, p] of g.to) { const o = v.forts[i]; if (!o) continue; const s = out(o, placeOf(p), 0.1); v.burst(s.x, 0.7, s.z, 34, 7, WHITE, { size: 0.7, life: 1, g: 9, up: 2.5, drag: 1 }); if (!v.mine.includes(i)) v.burst(s.x, 0.5, s.z, 9, 3, WHITE, { size: 1.7, life: 1, grow: 1.6, a: 0.6, drag: 2 }); v.crumbs(s.x, 0.9, s.z, 18, 5, 0, 0, 0.26); v.jolt(i, 0.8); }
    if (what === 'choke') { headAt(g, 0, P); for (let k = 0; k < 26; k++) v.puff(P.x + g.s * 1.4, P.y - 0.5, P.z + g.c * 1.4, g.s * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4, Math.random() * 4, g.c * (2 + Math.random() * 6) + (Math.random() - 0.5) * 4, 0.9, 0.5, 0xffffff, { g: 6 }); this.giant.jolt = 1; }
  }
  /** It is over. */
  finish(won) { this.end = won ? 'won' : 'lost'; this.since = 0; if (won) for (let k = 0; k < 44; k++) this.gifts.push({ t: -0.5 - Math.random() * 3.2, x: (Math.random() - 0.5) * 5, y: 2.2 + Math.random(), z: -5 + Math.random() * 1.4, tx: (Math.random() - 0.5) * 17, tz: 2.6 + Math.random() * 5.8, up: 5 + Math.random() * 3.5, s: 0.75 + Math.random() * 0.6, ink: GIFT[k % 6], a: Math.random() * 6 }); }

  // ---------- on the way to the next stage ----------
  /** How far they have run: 0..1. Behind the counting down there is a leg that has not begun yet. */
  way(k) { if (this.why !== 'on' || k >= 0) return 1; const all = (RUN / 1000) * TPS, t = 1 + k / all; return ease(clamp((t - 0.24) / 0.68, 0, 1)); }
  running(k) { if (this.why !== 'on' || k >= 0) return 0; const w = this.way(k); return w > 0.001 && w < 0.985 ? 1 : 0; }
  blown(k) { if (this.why !== 'back' || k >= 0) return 0; return clamp(-k / ((BACK / 1000) * TPS), 0, 1); }
  /** Our walls come up out of the snow when everybody is there. */
  rise(k) { if (this.end === 'won') return 1 - ease(clamp((this.since - 0.7) / 0.7, 0, 1)); return this.why === 'on' ? ease(clamp((this.way(k) - 0.78) / 0.2, 0, 1)) : this.why === 'back' ? ease(clamp((0.75 - this.blown(k)) / 0.35, 0, 1)) : 1; }
  /** What somebody of ours does who is not just behind their wall: runs on, flies through the air, or thanks the giant. Null: nothing of the kind. */
  going(i, k, v) {
    void v; const g = this.how || (this.how = { up: 0, y: 0, x: 0, a: null, dash: 0 }); Object.assign(g, { up: 1, y: 0, x: 0, a: null, dash: 0 }); if (this.end === 'won') { const q = clamp((this.since - 0.9) / 1.7, 0, 1), a = this.seat(i); if (q > 0) g.a = this.since > 3.9 ? a + PI * ease(clamp((this.since - 3.9) / 0.5, 0, 1)) : a; g.dash = q > 0 && q < 1 ? 1 : 0; return g; }
    if (this.why === 'on' && k < 0) { g.dash = this.running(k); return g; } const b = this.blown(k); if (b > 0) { const t = clamp((1 - b - 0.06 - hash(i + 3) * 0.08) / 0.4, 0, 1); g.y = 4 * t * (1 - t) * (2 + hash(i) * 0.9); g.x = -t * 2 * PI; g.up = t < 1 ? 1 : 0; return g; } return null;
  }
  /** Around the giant, when it is all over: who stands where. */
  seat(i) { const on = this.v.forts.map((o, j) => (o ? j : -1)).filter((j) => j >= 0), n = on.length, at = on.indexOf(i); return n < 2 ? 0.55 : ((at - (n - 1) / 2) / Math.max(1, (n - 1) / 2)) * Math.min(1.25, 0.3 + n * 0.17); }
  /** Everybody goes through the gap in the middle, and to the giant in the end. */
  step(s, k, i) {
    if (this.end === 'won') { const q = ease(clamp((this.since - 0.9) / 1.7, 0, 1)), a = this.seat(i); s.x = mix(s.x, Math.sin(a) * 4.5, q); s.z = mix(s.z, Math.cos(a) * 4.5, q); return s; }
    const w = this.way(k); if (w < 1) { const q = Math.sin(w * PI); s.x *= 1 - q * 0.62; s.z += Math.abs(s.x) * 0.12 * q; } return s;
  }
  /** For whoever only watches: all of it, from behind those who storm. In the end everybody looks at the giant. */
  wide(dt, c) {
    const v = this.v, tall = v.w < v.h, n = v.forts.filter(Boolean).length; this.turn += dt; this.near += ((this.end ? 1 : 0) - this.near) * (1 - Math.exp(-dt * 1.6)); const q = this.near, won = this.end === 'won', a = Math.sin(this.turn * 0.13) * 0.24, r = mix(tall ? 24 + n * 0.8 : 19.5 + n * 0.45, won ? (tall ? 14.5 : 11.2) : tall ? 22 : 19.5, q), y = mix(tall ? 10 : 6.6 + n * 0.25, won ? 3.4 : 6, q); c.aspect = v.w / v.h; c.fov = tall ? 62 : 47; v.shake = Math.max(0, v.shake - dt * 2.5);
    c.position.set(Math.sin(a) * r + Math.sin(v.time * 61) * v.shake * 0.12, y + Math.sin(v.time * 47) * v.shake * 0.12, Math.cos(a) * r); c.lookAt(0, mix(tall ? 1.6 : 2.3, won ? 2.9 : 3, q), mix(3.4, 0, q)); v.beside(c, tall);
  }
  /** Over the shoulder: the giant has to fit in, hat and all. */
  eye(C, c, asp) { const tall = asp < 0.75, flat = clamp((asp - 1.2) / 0.5, 0, 1); /* half a phone is nearly square, and the top of it is for the signs */ C.fov = (tall ? 60 : mix(mix(59, 55, c.up), 42, flat)) - c.pack * 4; C.rotation.x = mix(tall ? -0.05 : mix(0.035, -0.025, flat), (tall ? -0.045 : mix(-0.005, -0.015, flat)) + c.pitch * 0.2, c.up) - c.snow * 0.06; }

  // ---------- every picture ----------
  frame(dt, k, S, F, hud) {
    const v = this.v, Z = F.z, t = v.time, g = Z.g; if (!this.place) return; const way = this.way(k), stage = Z.stage, shift = (stage - 2 + way) * STRIDE; this.g = g; this.stage = stage;
    this.place.root.position.z = this.why === 'on' ? shift : (stage - 1) * STRIDE; this.place.slid.value = this.place.root.position.z; this.place.root.updateMatrixWorld(); { const past = (w) => { const at = this.why === 'on' ? stage - 2 : stage - 1, t = w < at ? 1 : w === at && this.why === 'on' ? clamp((way - 0.66) / 0.24, 0, 1) : 0, m = this.place.parts[w]; m.visible = t < 1; m.position.y = -10 * ease(t); }; past(0); past(1); /* only what is near needs a shadow and every detail, the heap of presents lies on snow of its own, and nobody can see it from outside */ this.place.parts.forEach((m, w) => { m.castShadow = w === stage - 1 || (this.why === 'on' && way < 1 && w === stage - 2); m.userData.plain = Math.min(w, 2) > stage - 1; }); this.place.parts[3].visible = stage > 1; } if (this.end) this.since += dt;
    const late = clamp(1 - hud.left, 0, 1), red = Math.max(ease(clamp((late - 0.55) / 0.45, 0, 1)), this.end === 'lost' ? 1 : 0); this.dawn.material.uniforms.much.value = red * 0.95 + (this.end === 'lost' ? Math.min(0.5, this.since * 0.2) : 0); this.dawn.position.set(v.camera.position.x, 30, v.camera.position.z); if (this.night) { v.sun.color.copy(this.night[0]).lerp(MORNING, red * 0.75); v.hemi.color.copy(this.night[1]).lerp(ROSY, red * 0.6); v.sun.intensity = this.night[2] * (1 + red * 0.5); }
    for (const m of v.men) if (m) cull(m.f.mesh); for (const m of Object.values(this.kit)) m.begin(); this.wall(dt, k, Z, way); this.elves(dt, k, Z, F, way); this.boss(dt, k, Z, F, stage, S); this.flood(dt, k, g); this.treasure(dt, k); for (const m of Object.values(this.kit)) m.end();
  }
  /** The ring of ice blocks. The one we have just broken comes down with a crash. */
  wall(dt, k, Z, way) {
    const { block, cap } = this.kit, W = WALLS[Z.stage], v = this.v; for (let c = 0; c < COLUMNS; c++) this.shivers[c] = Math.max(0, this.shivers[c] - dt * 4);
    const back = this.blown(k), up = this.why === 'back' ? 1 - ease(clamp((back - 0.35) / 0.4, 0, 1)) * 0.6 : 1; if (this.why !== 'on' || way > 0.02) for (let c = 0; c < COLUMNS; c++) { const n = Z.wall[c]; if (!n) continue; const q = POST[c], a = angleOf(c), w = this.shivers[c], gap = this.why === 'on' ? (1 - way) * -STRIDE : 0; for (let r = 0; r < n; r++) { const h = hash(c * 13 + r * 5 + Z.stage), j = Math.sin(w * 22 + r) * w * 0.05 * (r + 1); block.put(q.s * (RING + j), r * W.high * up, q.c * (RING + j) + gap, 0, a + PI + (h - 0.5) * 0.03, 0, 1, (W.high / 0.6) * up, 1); } cap.put(q.s * RING, n * W.high * up - 0.02, q.c * RING + gap, 0, a + PI, 0, 1, 1, 1); }
    // Down it goes: each block its own way, and then the snow takes them.
    if (this.why === 'on' && way < 0.7) { const all = (RUN / 1000) * TPS, s = (all + k) / TPS, old = Z.stage - 1, O = WALLS[old], w = this.last || wallFor(old), z0 = way * STRIDE; if (!this.crashed && s < 1.5) { this.crashed = true; v.shake = 1; for (const i of v.mine) v.jolt(i, 0.7); for (let c = 0; c < COLUMNS; c++) if (O.on[c]) { v.burst(POST[c].s * RING, 1, POST[c].c * RING, 16, 5, ICY, { size: 0.9, life: 1.1, g: 6, up: 1.5, drag: 1.2 }); v.puff(POST[c].s * RING, 0.6, POST[c].c * RING, POST[c].s * 2, 0.6, POST[c].c * 2, 1.4, 1.8, 0xf4f8ff, { grow: 2, a: 0.7, drag: 1.4 }); v.crumbs(POST[c].s * RING, 1, POST[c].c * RING, 6, 5, POST[c].s * 2, POST[c].c * 2, 0.26); } }
      for (let c = 0; c < COLUMNS; c++) for (let r = 0; r < Math.max(0, w[c]); r++) { const q = POST[c], h = hash(c * 3.1 + r * 7.7), e = hash(c * 5.3 + r * 2.1), T0 = Math.max(0, s - (O.rows - r) * 0.05 - h * 0.12), y0 = r * O.high, y = Math.max(0.02 - Math.max(0, T0 - 1.1) * 0.5, y0 + (1.2 + h * 2) * T0 - 7 * T0 * T0), far = Math.min(T0, 0.75) * (1.6 + e * 3.2), a = angleOf(c); block.put(q.s * (RING + far) + (e - 0.5) * far, y, q.c * (RING + far) + z0, Math.min(T0, 0.8) * (1 + h * 5), a + PI + T0 * (e - 0.5) * 3 * (T0 < 0.8 ? 1 : 0.8 / T0), Math.min(T0, 0.8) * (h - 0.5) * 5, 1, O.high / 0.6, 1); } } else if (this.why !== 'on' || way >= 0.7) this.last = Z.wall.slice();
  }
  /** His elves: in purple, and up to no good. */
  elves(dt, k, Z, F, way) {
    const v = this.v, K = v.kit, gap = this.why === 'on' ? (1 - way) * -STRIDE : 0, back = this.blown(k), lost = this.end; while (this.foes.length < Z.foes.length) { const j = this.foes.length, f = new Fighter({ color: [5, 3, 6, 2][j % 4], hat: 6 }, 1, GANG[j % 3]); cull(f.mesh); f.mesh.castShadow = false; /* the round spot under him will do */ f.root.rotation.order = 'YXZ'; this.root.add(f.root); this.foes.push({ f, up: 0, fall: 0, turn: 1, yaw: 0, x: null }); }
    this.foes.forEach((o, j) => {
      const f = Z.foes[j], on = !!f && !(this.why === 'on' && way < 0.03); o.f.root.visible = on; if (!on) return; const q = POST[f.c], W = WALLS[Z.stage], goal = foeUp(f, k); o.up += clamp(goal - o.up, -dt * 9, dt * 11); const down = f.act === DOWN; if (down && !o.fall) { o.fall = 0.001; o.turn = j % 2 ? 1 : -1; } if (down) o.fall += dt; else { if (o.fall) { o.fall = 0; o.x = null; } }
      const x = q.s * STAND, z = q.c * STAND; if (o.x === null || Math.abs(o.x - x) + Math.abs(o.z - z) > 2.5) { o.x = x; o.z = z; } else { o.x += (x - o.x) * Math.min(1, dt * 7); o.z += (z - o.z) * Math.min(1, dt * 7); } const a = angleOf(f.c), ft = o.fall, spin = clamp(ft / 0.55, 0, 1), sink = clamp((ft - 0.5) / 0.5, 0, 1), R = o.f.root, run = Math.hypot(o.x - x, o.z - z) > 0.15 ? 1 : 0; let y = W.floor; if (ft) y += 4 * spin * (1 - spin) * 1.5 - (Z.stage === 1 ? sink * 1.6 : 0);
      R.position.set(o.x - q.s * spin * 0.7 * (ft ? 1 : 0), y, o.z - q.c * spin * 0.7 * (ft ? 1 : 0) + gap); R.rotation.set(ft ? -spin * 1.5 : 0, a + PI, ft ? Math.sin(spin * PI) * o.turn * 0.9 : 0); const party = (lost === 'lost' || back > 0) && !down ? 1 : 0, sad = lost === 'won' ? 1 : 0, up = Math.max(o.up, party, sad), since = (k - f.k) / TPS, gold = f.gift && f.act !== DOWN; if (!W.floor || ft) v.blobs.put(R.position.x, 0.03, R.position.z, 0, 0, 0, 1.15, 1, 1.15);
      o.f.pose({ t: v.time, dt, up: ft ? 1 : up, wind: f.act === UP ? since : f.act === THROW ? 1 : 0, thrown: f.act === THROW && !gold ? since : -1, pack: 0.5, run: run && !ft ? 1 : 0, stride: v.time * 0.6, yaw: Math.sin(v.time * 0.8 + j * 2) * 0.2, pitch: ft ? 0 : 0.1, cheer: ft ? (ft < 0.9 ? 1 : 0.35) : party, sad, both: gold && !ft });
      if (lost || back > 0 || ft) return; if (f.act === UP) { if (gold) { const h = o.f.grip(V, true); this.kit.parcel.put(h.x, h.y + 0.32, h.z, 0, a + v.time, 0, 1.15, 1.15, 1.15, GIFT[(f.gift * 2) % 6]); if (Math.random() < dt * 16) v.puff(h.x + (Math.random() - 0.5), h.y + 0.4 + (Math.random() - 0.5) * 0.8, h.z + (Math.random() - 0.5), 0, 0.3, 0, 0.6, 0.2, 0xffe08a, { glow: true }); } else { const h = o.f.grip(V), r = 0.13 * clamp((k - f.k) / 6, 0.3, 1) * 1.35; K.ball.put(h.x, h.y + r * 0.5, h.z, 0, a, 0, r, r, r, 0xffffff); } }
    });
  }
  boss(dt, k, Z, F, stage, S) {
    const v = this.v, g = Z.g, G = this.giant, T0 = v.time, rage = stage === 3 && S.fort.left < 0.35 && !this.end, home = this.why === 'on' ? (1 - this.way(k)) : 0; G.pose({ t: T0, dt, k, g: this.end ? IDLE : g, stage, rage, end: this.end, since: this.since, back: this.blown(k), eye: v.mine.length === 1 && v.forts[v.mine[0]] ? v.forts[v.mine[0]].a * 0.9 : 0 }); G.root.position.z += this.why === 'on' ? (home > 0 ? -home * STRIDE * 0.0 : 0) : 0; if (home > 0.0) G.root.position.y += Math.abs(Math.sin(T0 * 7)) * 0.4 * Math.sin(home * PI);
    v.blobs.put(G.root.position.x, 0.03, G.root.position.z, 0, 0, 0, 6.6, 1, 6.2); const open = !this.end && isOpen(g, k), sip = !this.end && inhales(g, k); this.shine.visible = open || sip; if (open || sip) { noseAt(g, k, N); const s = (sip ? 2.4 : 2.9) * (1 + Math.sin(T0 * 11) * 0.13); this.shine.position.set(N.x, N.y - (sip ? 0.4 : 0), N.z); this.shine.scale.set(s, s, 1); this.shine.material.color.set(sip ? 0x7fd0ff : 0xffb347); }
    if (open) { headAt(g, k, P); for (let j = 0; j < 5; j++) { const a = T0 * 3.4 + (j / 5) * 2 * PI; this.kit.star.put(P.x + Math.sin(a) * 1.75, P.y + 1.75 + Math.sin(a * 2 + T0) * 0.16, P.z + Math.cos(a) * 1.75, 0, a + T0 * 2, 0, 0.3); } }
    if (rage && Math.random() < dt * 22) { headAt(g, k, P); const s = Math.random() < 0.5 ? -1 : 1; v.puff(P.x + s * 1.3 * g.c, P.y + 0.3 + G.root.position.y, P.z - s * 1.3 * g.s, s * 1.8 * g.c, 1.4, -s * 1.8 * g.s, 0.7, 0.35, 0xf4f8ff, { grow: 0.9, a: 0.65 }); }
    if (this.end) return;
    // What he is throwing: one that grows over his head, and then one for everybody it is meant for.
    if (g.kind === 'boulder' && k < g.hit && k > g.k + g.warn * 0.12) {
      const go = g.k + g.warn, grow = ease(clamp((k - g.k - g.warn * 0.12) / (g.warn * 0.5), 0, 1)); G.hands(V); const hx = V.x, hy = V.y + 1.0 * grow, hz = V.z; if (k < go) { this.kit.big.put(hx, hy, hz, T0 * 0.6, T0 * 0.3, 0, 1.45 * grow); if (Math.random() < dt * 30) v.puff(hx + (Math.random() - 0.5) * 2, hy - 0.6, hz + (Math.random() - 0.5) * 2, 0, -1, 0, 0.7, 0.2, 0xffffff, { g: 5 }); }
      for (const [i, p] of g.to) { const o = v.forts[i]; if (!o) continue; const s = out(o, placeOf(p), 0), own = v.mine.includes(i), near = clamp((k - g.k) / (g.hit - g.k), 0, 1), r = 1.5 + Math.sin(T0 * 13) * 0.12; this.kit.mark.put(s.x, 0.06, s.z, 0, o.a + T0 * 1.2, 0, r * 1.5, 1, r * 1.5, own ? 0xff3b30 : 0xffa53a); v.blobs.put(s.x, 0.05, s.z, 0, 0, 0, 1 + near * 2.2, 1, 1 + near * 2.2); if (k >= go) { const t = (k - go) / FLY, x = mix(this.fx ?? hx, s.x, t), z = mix(this.fz ?? hz, s.z, t), y = mix(this.fy ?? hy, 0.9, t) + 4 * t * (1 - t) * 2.6; this.kit.big.put(x, y, z, t * 9, o.a, 0, 1.15); if (Math.random() < dt * 70) v.puff(x + (Math.random() - 0.5), y + (Math.random() - 0.5), z + (Math.random() - 0.5), 0, 0.4, 0, 0.7, 0.55, 0xeaf2fc, { a: 0.6, grow: 0.5 }); } } if (k < go) { this.fx = hx; this.fy = hy; this.fz = hz; }
    }
    if (sip) { noseAt(g, k, N); for (let j = 0; j < 2; j++) if (Math.random() < dt * 60) { const a = Math.random() * 6.283, r = 3 + Math.random() * 4, x = N.x + Math.cos(a) * r * 0.8 + g.s * 3, y = N.y - 0.4 + Math.sin(a) * r * 0.6, z = N.z + g.c * (2 + Math.random() * 4); v.puff(x, y, z, (N.x - x) * 1.7, (N.y - 0.4 - y) * 1.7, (N.z - z) * 1.7, 0.6, 0.22, 0xdff0ff, { drag: 0, a: 0.9 }); } }
    if (g.kind === 'breath' && !g.choke && k >= g.k + g.warn && k < g.hit + 42) { noseAt(g, k, N); this.poofs += dt * 190; while (this.poofs > 1) { this.poofs--; const a = (Math.random() - 0.5) * 2.7, w = 13 + Math.random() * 8, big = Math.random(); v.puff(N.x, N.y - 0.5 + (Math.random() - 0.5) * 0.5, N.z, Math.sin(a) * w, -3.6 + (Math.random() - 0.5) * 2.4, Math.cos(a) * w, 0.95, 0.35 + big * 0.5, big > 0.6 ? 0xffffff : 0xcfe6ff, { grow: 1.5, drag: 0.35, a: 0.55 }); } if (k > g.hit) for (const i of v.mine) v.jolt(i, 0.3); }
  }
  /** The wave of snow that runs from his boots over all the walls. */
  flood(dt, k, g) {
    const go = g.k + g.warn, t = (k - go) / WAVE; if (g.kind !== 'stomp' || t < 0 || t > 1.75) return; const r = 2.4 + (12 - 2.4) * t, fade = clamp(1.75 - t, 0, 0.6) / 0.6, n = 44, tall = 1.1 + 1.9 * Math.exp(-((r - 11) ** 2) / 5), v = this.v;
    for (let j = 0; j < n; j++) { const a = -1.85 + (j / (n - 1)) * 3.7, h = hash(j * 3.3), x = Math.sin(a) * (r + h * 0.5), z = Math.cos(a) * (r + h * 0.5); this.kit.heap.put(x, (tall > 2 ? 0.9 : 0) * fade - 0.1, z, 0, a, 0, (0.55 + r * 0.045) * fade, tall * (0.8 + h * 0.5) * fade, 0.6 * fade); if (Math.random() < dt * 9) v.puff(x, tall * 0.5, z, Math.sin(a) * 5, 2 + Math.random() * 2, Math.cos(a) * 5, 0.55, 0.5, 0xffffff, { g: 7, grow: 0.4 }); }
  }
  /** Presents for everybody, when we have won. */
  treasure(dt, k) { void k; for (const q of this.gifts) { q.t += dt; if (q.t < 0) continue; const t = Math.min(1, q.t / 1.15), x = mix(q.x, q.tx, t), z = mix(q.z, q.tz, t), hop = q.t > 1.15 ? Math.abs(Math.sin((q.t - 1.15) * 7)) * 0.5 * Math.exp(-(q.t - 1.15) * 3) : 0, y = mix(q.y, 0.27 * q.s, t) + 4 * t * (1 - t) * q.up * 0.55 + hop; this.kit.parcel.put(x, y, z, t < 1 ? q.t * 5 : 0, q.a + (t < 1 ? q.t * 4 : 4.6), 0, q.s * 1.2, q.s * 1.2, q.s * 1.2, q.ink); if (t < 1 && Math.random() < dt * 14) this.v.puff(x, y, z, 0, 0.2, 0, 0.6, 0.18, 0xffe08a, { glow: true }); } }
}
const MORNING = new T.Color(0xffc49a), ROSY = new T.Color(0xf7c6d8), IDLE = { kind: '', k: 0, s: 0, c: 1, from: 0, till: 0, to: [], hit: 0, warn: 1, choke: 0 };
let soft = null;
function halo() { if (soft) return soft; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.35, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return (soft = new T.CanvasTexture(c)); }
