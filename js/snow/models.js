// Everything that can be seen in the snowball fight: those who throw, their walls, the balls, and the square around it. Built from the toys in js/toys/snow.js.
import * as T from '../../vendor/three.min.js';
import { bake, shared, hatOn, COLORS } from '../models.js';
import { toy, thrifty } from '../toys.js';
import { snowy } from '../scene.js';
import { dice } from '../sky.js';
import '../toys/snow.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);
export const TEAM = [0xe0342f, 0x2a9d57]; // Santas and Elves
export const hexOf = (p) => COLORS[p.color % 8].hex;
export const solid = (g, cast = true) => { const m = new T.Mesh(g, shared); m.castShadow = cast; m.receiveShadow = true; return m; };

// ---------- many of the same ----------
const M = new T.Matrix4(), P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), E = new T.Euler(), INK = new T.Color();
/** Draws any number of the same thing at once. In every picture: begin(), put() for each, end(). */
export class Many {
  constructor(g, n, { cast = true, get = true, inks = false, mat = shared, order = 0 } = {}) { const o = (this.o = new T.InstancedMesh(g, mat, n)); this.n = n; o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.castShadow = cast; o.receiveShadow = get; o.frustumCulled = false; o.count = 0; o.visible = false; o.renderOrder = order; if (inks) { o.setColorAt(0, INK.set(0xffffff)); o.instanceColor.setUsage(T.DynamicDrawUsage); } }
  begin() { this.o.count = 0; return this; }
  put(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, ink = -1) { const i = this.o.count; if (i >= this.n) return -1; this.o.count++; this.o.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), S.set(sx, sy, sz))); if (this.o.instanceColor) this.o.setColorAt(i, INK.set(ink < 0 ? 0xffffff : ink)); return i; }
  end() { const o = this.o; o.visible = o.count > 0; if (o.count) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; } }
}

// ---------- those who throw ----------
const HIP = 0.42, JOINTS = [[0, HIP, 0], [0, 0.66, 0], [-0.235, 0.545, 0], [0.235, 0.545, 0], [-0.125, HIP, 0], [0.125, HIP, 0], [-0.05, 0.63, 0.17]], PARENT = [-1, 0, 0, 0, -1, -1, 0], [TORSO, HEAD, ARML, ARMR, LEGL, LEGR, TAIL] = [0, 1, 2, 3, 4, 5, 6];
/** One shape out of parts that each hang from a bone of their own. */
export function jointed(parts, joints = JOINTS, parent = PARENT) {
  const place = (b) => { const o = [0, 0, 0]; for (; b >= 0; b = parent[b]) for (let i = 0; i < 3; i++) o[i] += joints[b][i]; return o; };
  const all = parts.map(bake), n = all.reduce((k, g) => k + g.attributes.position.count, 0), out = new T.BufferGeometry(), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), surf = new Uint8Array(n * 4), bone = new Uint8Array(n * 4), much = new Uint8Array(n * 4), idx = []; let at = 0;
  all.forEach((g, b) => { const c = g.attributes.position.count; g.translate(...place(b)); pos.set(g.attributes.position.array, at * 3); nor.set(g.attributes.normal.array, at * 3); col.set(g.attributes.color.array, at * 3); surf.set(g.attributes.surf.array, at * 4); for (let i = 0; i < c; i++) { bone[(at + i) * 4] = b; much[(at + i) * 4] = 255; } const I = g.index.array, end = g.drawRange.count === Infinity ? I.length : g.drawRange.count; for (let i = 0; i < end; i++) idx.push(at + I[i]); at += c; g.dispose(); });
  out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3)); out.setAttribute('surf', new T.BufferAttribute(surf, 4, true)); out.setAttribute('skinIndex', new T.BufferAttribute(bone, 4)); out.setAttribute('skinWeight', new T.BufferAttribute(much, 4, true)); out.setIndex(idx); return out;
}
const HAT = { 3: 0.9 };
/** Somebody in a warm coat. p: the player; t: which team, or null; coat: another colour than that of the team. All of it is one shape with bones. */
export class Fighter {
  constructor(p, t, coat = 0) {
    const own = hexOf(p), cloth = coat || (t === null ? own : TEAM[t]), elf = t === 1, neck = t === null ? 0xfff3df : own, hat = hatOn(p.hat, 0, 0, 0)[0][0], size = 0.6 * (HAT[p.hat % 8] || 1), arm = [['sn-arm', cloth], ['sn-mitt', neck]];
    const parts = [[[elf ? 'sn-tunic' : 'sn-coat', cloth], ['sn-scarf', neck, [0, 0.64, 0]]], [['sn-head'], ['sn-grin'], [hat, null, [0, 0.39, 0.015], [0.04, 0, 0], size], ...(t === 0 ? [['sn-beard']] : elf ? [['sn-ears']] : [])], arm.map(([n, c]) => [n, c, [0, 0, 0], [0, 0, 0], [-1, 1, 1]]), arm, [['sn-leg']], [['sn-leg']], [['sn-tail', neck]]];
    const g = jointed(parts.map((l, k) => (k === ARML ? arm.map(([n, c]) => [toy(n, c).clone().rotateY(PI), c]) : l))), bones = JOINTS.map((j) => { const b = new T.Bone(); b.position.set(...j); return b; }); PARENT.forEach((q, k) => { if (q >= 0) bones[q].add(bones[k]); });
    this.root = new T.Group(); this.mesh = new T.SkinnedMesh(g, shared); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; for (const k of [TORSO, LEGL, LEGR]) this.mesh.add(bones[k]); this.mesh.updateMatrixWorld(true); this.mesh.bind(new T.Skeleton(bones)); this.b = bones; this.root.add(this.mesh);
    // A snowman with the same hat and scarf, for when they are hit. Its eyes look around.
    this.snow = solid(bake([['sn-mound'], ['sn-scarf', neck, [0, 0.72, 0], [0, 0, 0], [1.45, 1.1, 1.45]], [hat, null, [0.02, 1.2, 0.03], [0, 0, -0.14], size * 1.1]])); this.eyes = new T.Mesh(toy('sn-pupils'), shared); this.snow.add(this.eyes); this.snow.visible = false; this.root.add(this.snow);
    this.yaw = 0; this.crouch = 1; this.wag = 0; this.hand = new T.Vector3(); this.off = Math.random() * 9; this.lean = 0; this.grow = 0; this.squash = 0;
  }
  /** s: { up 0..1, wind (seconds since they came up), thrown (seconds since the throw, or -1), pack 0..1, run (-1, 0, 1), stride, yaw, pitch, cheer 0..1, sad, both (a big thing in both hands), dash 0..1 (runs straight ahead), t, dt } */
  pose(s) {
    const b = this.b, t = s.t + this.off, up = s.up, low = 1 - up, breathe = Math.sin(t * 2.6), fast = Math.min(1, s.dt * 18), hop = s.cheer ? Math.abs(Math.sin(t * 6.5)) * 0.32 * s.cheer : 0, running = Math.max(Math.abs(s.run), s.dash || 0), step = Math.sin(s.stride * 13) * running;
    this.squash += (0 - this.squash) * Math.min(1, s.dt * 9); this.mesh.scale.set(1 - this.squash * 0.4, 1 + this.squash, 1 - this.squash * 0.4);
    let wind = up * clamp(s.wind / 0.16, 0, 1), swing = s.thrown >= 0 ? clamp(s.thrown / 0.085, 0, 1) : 0, twist = wind * 0.55 * (1 - swing) - swing * 0.6; if (s.both) twist *= 0.2;
    const hip = mix(0.24, HIP + 0.05, up) + hop + breathe * 0.006 * (1 + low) + Math.abs(step) * 0.05; b[TORSO].position.y = hip; b[TORSO].rotation.set(mix(-0.42, 0.13 * wind * (1 - swing) - 0.34 * swing, up) - running * 0.2, -twist, -s.run * 0.22 + (this.lean += (s.tilt || 0 - this.lean) * fast) * 0, 'YXZ');
    b[HEAD].rotation.set(low * 0.36 + (s.pitch || 0) * 0.35 * up + (s.sad || 0) * -0.5, twist * 0.75 + Math.sin(t * 0.9) * 0.16 * low, Math.sin(t * 1.3) * 0.04, 'YXZ'); const legs = low * 1.15; b[LEGL].position.y = b[LEGR].position.y = hip - 0.0; b[LEGL].rotation.x = legs + step * 0.9 - hop * 0.5; b[LEGR].rotation.x = legs - step * 0.9 + up * 0.25 * wind; b[LEGL].position.z = low * 0.1; b[LEGR].position.z = low * 0.1 + 0.05 * up;
    // The right arm goes back behind the ear, and forward with the throw. The left one points where it goes.
    const back = mix(0.5, 3.75 + s.pack * 0.12, wind), fore = mix(back, 0.75, swing); if (s.both) { const a = mix(0.9, 2.95 - swing * 1.9, wind); b[ARMR].rotation.set(a, 0, -0.2, 'YXZ'); b[ARML].rotation.set(a, 0, 0.2, 'YXZ'); } else { b[ARMR].rotation.set(mix(low * 1.0 + 0.1, fore, up) - step * 0.9, 0, 0.18 + 0.12 * wind, 'YXZ'); b[ARML].rotation.set(mix(low * 1.0 + 0.1, 1.55 * wind * (1 - swing * 1.3), up) + step * 0.9, 0, -0.2 - 0.1 * wind, 'YXZ'); }
    if (s.cheer) { const c = s.cheer, w = Math.sin(t * 13) * 0.3; b[ARMR].rotation.set(mix(b[ARMR].rotation.x, 2.9, c), 0, mix(0.2, 0.35 + w, c)); b[ARML].rotation.set(mix(b[ARML].rotation.x, 2.9, c), 0, mix(-0.2, -0.35 + w, c)); }
    this.wag += (s.run * 1.1 + twist * 0.7 - this.wag) * fast * 0.6; b[TAIL].rotation.set(0.85 + low * 0.35 - running * 0.8 - hop * 2 + Math.sin(t * 7) * 0.09 * (0.4 + running), -this.wag + Math.sin(t * 2.1) * 0.12, 0, 'YXZ'); this.mesh.rotation.y = s.yaw;
  }
  /** Where the ball in their hand is, in the world. */
  grip(out = this.hand, both = false) { this.root.updateWorldMatrix(true, true); if (!both) return out.set(0.0, -0.56, -0.03).applyMatrix4(this.b[ARMR].matrixWorld); out.set(0, -0.6, 0).applyMatrix4(this.b[ARMR].matrixWorld); return out.add(P.set(0, -0.6, 0).applyMatrix4(this.b[ARML].matrixWorld)).multiplyScalar(0.5); }
  /** Under the snow, or out of it. g: how much of the snowman is there. */
  bury(g, t, hot) { const on = g > 0.02; this.snow.visible = on; this.mesh.visible = !on || g < 0.35; if (!on) return; const k = this.off + t, shiver = hot * Math.sin(t * 50) * 0.05; this.snow.scale.set(mix(1.25, 1, g), Math.max(0.05, g + Math.sin(k * 3) * 0.012), mix(1.25, 1, g)); this.snow.rotation.set(0, this.mesh.rotation.y * 0.5 + shiver * 1.6, shiver); const look = Math.sin(k * 1.7) > 0 ? 1 : -1; this.eyes.position.set(look * 0.022, Math.sin(k * 0.9) * 0.015, 0); this.eyes.scale.y = 1; this.eyes.visible = (k * 0.6) % 1 > 0.07; }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); this.snow.geometry.dispose(); this.root.removeFromParent(); }
}

// ---------- everybody's own corner ----------
/** What belongs to all walls and never moves: the heaps at their ends, the flags, the shovels. One shape. */
export function makeCorners(forts, players, sides, HALF) {
  const parts = [], put = (o, n, c, u, y, d, turn = 0, s = 1) => parts.push([n, c, [o.x + o.c * u - o.s * d, y, o.z - o.s * u - o.c * d], [0, o.a + turn, 0], s]);
  forts.forEach((o, i) => {
    const p = players[i], t = sides ? p.t : -1; for (const s of [-1, 1]) { put(o, 'sn-heap', null, s * (HALF + 0.34), -0.04, 0.86, s * 1.3 + i, [0.78, 1.95, 0.66]); put(o, 'sn-heap', null, s * (HALF + 0.55), -0.04, 0.35, s + i, [0.62, 1.2, 0.62]); }
    put(o, 'sn-heap', null, 0, -0.05, 0.98, i, [2.1, 0.32, 0.5]); const f = -1; put(o, 'sn-banner', sides ? TEAM[t] : hexOf(p), f * (HALF + 0.36), 0.35, 0.86, PI); if (sides) put(o, t ? 'sn-elf' : 'sn-santa', null, f * (HALF + 0.36), 0.35, 0.86, PI); else parts.push(['sn-ball', null, [o.x + o.c * f * (HALF + 0.74) - o.s * 0.86, 1.96, o.z - o.s * f * (HALF + 0.74) - o.c * 0.86], [0, o.a, 0], [0.13, 0.13, 0.05]]);
    put(o, 'sn-shovel', null, HALF + 0.72, 0.16, -0.4, 0.4, 0.95);
  });
  return solid(bake(parts));
}
export const kit = { brick: () => new Many(toy('sn-brick'), 240), cap: () => new Many(toy('sn-cap'), 80, { cast: false }), crumb: () => new Many(toy('sn-crumb'), 160, { inks: false }), ball: () => new Many(toy('sn-ball'), 72, { inks: true }), ice: () => new Many(toy('sn-ice'), 12), giant: () => new Many(toy('sn-giant'), 12), blower: () => new Many(toy('sn-blower'), 8), splat: () => new Many(toy('sn-splat'), 90, { cast: false, inks: true }), fir: () => new Many(toy('sn-fir'), 10), load: () => new Many(toy('sn-load'), 10), stash: () => new Many(toy('sn-stash'), 10, { cast: false }) };

// ---------- the sleigh ----------
export function makeSleigh() { const root = new T.Group(), body = solid(bake([['sn-sleigh'], ['sn-deer', null, [-0.36, -0.1, -2.75]], ['sn-deer', null, [0.36, -0.1, -2.75]]])), gift = solid(toy('sn-gift', 0xe0342f)), rope = solid(new T.CylinderGeometry(0.02, 0.02, 0.62, 5).translate(0, -0.31, 0)); rope.material = new T.MeshLambertMaterial({ color: 0xffe2a0 }); body.position.y = 1.15; gift.position.y = -0.0; rope.position.y = 1.0; const hang = new T.Group(); hang.add(rope, gift); rope.position.y = 0.95; root.add(body, hang); root.visible = false; return { root, body, hang, gift }; }

// ---------- the square ----------
export const FAR = 15.5; // from here on there are houses
/** How high the snow lies: flat where we play, then drifts, then hills. */
export const high = (x, z) => { const d = Math.hypot(x, z), k = ease(clamp((d - 11.5) / 16, 0, 1)); return Math.max(0, d - 11.5) * 0.045 * (1 + 0.6 * Math.sin(x * 0.31 + z * 0.17) + 0.5 * Math.sin(x * 0.13 - z * 0.41)) * k + Math.max(0, d - 34) * 0.1; };
/** The village. Everything in it that never moves is one shape. */
export function makeVillage(look, seed, forts) {
  const rnd = dice(seed), root = new T.Group(), parts = [], glow = [], pool = [], turn = PI - 0.36, put = (n, x, z, s = 1, yaw = 0, paint = null, lift = -0.05) => parts.push([n, paint, [x, high(x, z) + lift, z], [0, yaw, 0], s]), face = (x, z) => Math.atan2(x, z); // looks at the middle
  const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  // A ring of houses with one church; between them the big tree, the stall and the fountain.
  const n = 13; for (let k = 0; k < n; k++) {
    const a = turn + (k / n) * 2 * PI + (rnd() - 0.5) * 0.1, r = FAR + 2.4 + rnd() * 2.2, [x, z] = at(a, r);
    if (k === 0) { const [cx, cz] = at(a, r + 5.5); put('sn-church', cx, cz, 1.15, face(cx, cz)); glow.push([...lift3(at(a, r + 2.1), 7), 7, '#ffb45a']); pool.push([...at(a, r + 1), 5]); continue; }
    const s = 1.02 + rnd() * 0.32, yaw = face(x, z) + (rnd() - 0.5) * 0.3; put('house', x, z, s, yaw); const [gx, gz] = [x - Math.sin(yaw) * 2.7 * s, z - Math.cos(yaw) * 2.7 * s]; glow.push([gx, high(x, z) + 1.6 * s, gz, 5, '#ffae52']); pool.push([gx, gz, 4]);
  }
  function lift3([x, z], y) { return [x, high(x, z) + y, z]; }
  // Straight ahead of the Santas (at PI) and of the Elves (at 0) there is something to see; where the whole square is looked at from (0.2 to 2) nothing is tall.
  const spots = [[PI + 0.42, 13.6, 'xmas', 1.25], [-0.46, 13.6, 'xmas', 1.05], [0.4, 13.1, 'sn-stall', 1], [-PI / 2 + 0.22, 12.7, 'sn-fountain', 0.95], [-PI / 2 - 0.5, 13, 'snowman', 0.85], [PI - 0.42, 12.6, 'sn-bench', 1], [-0.95, 12.5, 'sn-bench', 1]]; const taken = [];
  for (const [b, r, name, s] of spots) { const [x, z] = at(b, r); put(name, x, z, s, face(x, z)); taken.push([x, z, name === 'xmas' ? 2.6 : 1.9]); if (name === 'xmas') { glow.push([x, 6.6, z, 9, '#ffd27a']); pool.push([x, z, 6]); for (const [q, w, nn, p] of [[0.12, -1.6, 'present', 0xe0342f], [-0.14, -1.4, 'present2', 0x3f9ff0], [0.02, -2.0, 'present3', 0xf5b52a]]) { const [px, pz] = at(b + q, r + w); put(nn, px, pz, 0.7, rnd() * 6, p); } } if (name === 'sn-stall') { glow.push([x, 2.1, z, 5, '#ffc46a']); pool.push([x, z, 4.4]); } }
  const lamps = []; for (let k = 0; k < 8; k++) { const [x, z] = at(0.2 + (k / 8) * 2 * PI, 11.7); if (taken.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)) continue; put('sn-lamp', x, z, 1, face(x, z)); lamps.push([x, z]); glow.push([x, high(x, z) + 3.28, z, 3.6, '#ffd98a']); pool.push([x, z, 4.6]); }
  for (const [n, b, r, s] of [['cane', PI + 0.12, 12.8, 0.62], ['lolly', PI - 0.14, 12.9, 0.6], ['cane', 0.02, 12.8, 0.62], ['lolly', -0.2, 12.7, 0.62], ['cane', -PI / 2 + 0.62, 12.9, 0.62], ['lolly', -PI / 2 - 0.15, 13, 0.6]]) { const [x, z] = at(b, r); put(n, x, z, s, face(x, z)); }
  // Woods behind it all.
  const woods = []; for (let k = 0; k < 90; k++) { const a = rnd() * 6.283, r = 24 + rnd() * 26, [x, z] = at(a, r); woods.push([x, high(x, z) - 0.15, z, rnd() * 6, 0.9 + rnd() * 0.8]); } for (let k = 0; k < 13; k++) { const [x, z] = at(turn + ((k + 0.5) / n) * 2 * PI, FAR + 1.2 + rnd() * 1.8); put('tree', x, z, 0.62 + rnd() * 0.35, rnd() * 6); }
  const trees = new Many(toy('tree~'), woods.length, { cast: false }); trees.begin(); for (const [x, y, z, r, s] of woods) trees.put(x, y, z, 0, r, 0, s); trees.end(); root.add(trees.o);
  root.add(footprints(rnd)); const village = thrifty(solid(bake(parts))); root.add(village, makeGround(look, pool, forts)); if (look.halo) root.add(halos(glow, look.halo)); root.userData.stands = Array.from({ length: 16 }, (_, k) => { const [x, z] = at(0.4 + (k / 16) * 2 * PI + (rnd() - 0.5) * 0.12, 11.1 + rnd() * 0.9); return { x, z, y: high(x, z) - 0.02, a: face(x, z), hop: rnd() * 9, s: 0.8 + rnd() * 0.3 }; }).filter((q) => !taken.some(([a, b, r]) => Math.hypot(a - q.x, b - q.z) < r) && !lamps.some(([a, b]) => Math.hypot(a - q.x, b - q.z) < 0.7)); return root;
}
/** Somebody has been here before: rows of footprints across the square. */
function footprints(rnd) {
  const list = []; for (let k = 0; k < 13; k++) { let x = (rnd() - 0.5) * 17, z = (rnd() - 0.5) * 17, a = rnd() * 6.283; for (let j = 0; j < 15; j++) { const s = j % 2 ? 1 : -1; if (Math.hypot(x, z) < 11.2) list.push([x + Math.cos(a) * 0.13 * s, z - Math.sin(a) * 0.13 * s, a]); a += (rnd() - 0.5) * 0.35; x -= Math.sin(a) * 0.52; z -= Math.cos(a) * 0.52; } }
  const m = makeBlobs(list.length); m.begin(); for (const [x, z, a] of list) m.put(x, 0.012, z, 0, a, 0, 0.2, 1, 0.36); m.end(); m.o.renderOrder = 1; return m.o;
}
/** The snow, trodden where people run, warm around the lamps. */
function makeGround(look, pool, forts) {
  const N = 96, R = 78, pos = [], col = [], idx = [], c = new T.Color(), warm = new T.Color(...(look.pool || [1.05, 1.03, 1])), ring = (j) => (j / N < 0.62 ? (j / N / 0.62) * 17 : 17 + ((j / N - 0.62) / 0.38) ** 1.7 * (R - 17)), W = 112;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= W; i++) {
    const r = ring(j), a = (i / W) * 2 * PI, x = Math.sin(a) * r, z = Math.cos(a) * r; let y = high(x, z), k = 0, dim = 0; for (const [px, pz, w] of pool) k = Math.max(k, 1 - Math.hypot(x - px, z - pz) / w); for (const o of forts) { const dx = x - o.x, dz = z - o.z, u = o.c * dx - o.s * dz, d = -o.s * dx - o.c * dz, q = Math.max(Math.abs(u) / 2.6, Math.abs(d) / 1.7); dim = Math.max(dim, clamp(1.5 - q, 0, 1)); }
    y -= dim * 0.05 * (1 + Math.sin(x * 9) * Math.sin(z * 8)); c.setRGB(1, 1, 1).lerp(warm, ease(clamp(k, 0, 1))).multiplyScalar((1 - 0.13 * dim) * (0.95 + 0.05 * Math.sin(x * 0.9 + 1.3 * Math.sin(z * 0.5)) * Math.sin(z * 0.8 + 1.1 * Math.sin(x * 0.6)))); c.b = Math.min(1.1, c.b * 1.02); pos.push(x, y, z); col.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < W; i++) { const a = j * (W + 1) + i, b = a + W + 1; if (j) idx.push(a, b, a + 1); idx.push(a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); const o = new T.Mesh(g, snowy({ color: look.white || 0xf4f9ff, emissive: 0xdfeaff, emissiveIntensity: look.snow }, 6)); o.receiveShadow = true; return o;
}
export const makeCrowd = () => [0x3f9ff0, 0xe0342f].map((c) => new Many(toy('sn-penguin', c), 10, { cast: false }));
/** A soft light around every lamp. */
export function halos(list, strong) {
  const g = new T.BufferGeometry(), c = new T.Color(); g.setAttribute('position', new T.Float32BufferAttribute(list.flatMap((p) => p.slice(0, 3)), 3)); g.setAttribute('size', new T.Float32BufferAttribute(list.map((p) => p[3]), 1)); g.setAttribute('ink', new T.Float32BufferAttribute(list.flatMap((p) => c.set(p[4]).toArray()), 3));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { strong: { value: strong }, tall: { value: 900 } },
    vertexShader: 'attribute float size;attribute vec3 ink;varying vec3 vInk;uniform float tall;void main(){vInk=ink;vec4 m=modelViewMatrix*vec4(position,1.);m.xyz*=1.-1.2/max(1.,-m.z);gl_Position=projectionMatrix*m;gl_PointSize=min(256.,tall*abs(projectionMatrix[1][1])*.5*size/max(1.,-m.z));}',
    fragmentShader: 'varying vec3 vInk;uniform float strong;void main(){float d=length(gl_PointCoord-.5)*2.,a=max(0.,1.-d);gl_FragColor=vec4(vInk*a*a*strong,1.);}' })); o.renderOrder = 3; o.userData.tall = o.material.uniforms.tall; o.name = 'halo'; return o;
}
/** Snow that falls around the camera, for ever. */
export function makeFlakes() {
  const n = 320, rnd = dice(3), g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: n * 3 }, rnd), 3)); g.setAttribute('size', new T.Float32BufferAttribute(Array.from({ length: n }, () => 0.035 + rnd() * 0.06), 1));
  const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, eye: { value: new T.Vector3() }, tall: { value: 900 } },
    vertexShader: 'attribute float size;uniform float t,tall;uniform vec3 eye;void main(){vec3 box=vec3(22.,12.,22.),v=vec3(.5+.6*sin(t*.4+position.z*20.),-.9-position.x*.7,.3*sin(t*.3+position.x*30.));vec3 p=mod(position*box+v*vec3(1.,t,1.)-eye,box)-box*.5+eye;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(14.,tall*abs(projectionMatrix[1][1])*.5*size/max(1.,-m.z));}',
    fragmentShader: 'void main(){float a=smoothstep(.5,.15,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,1.,1.,a*.75);}' })); o.frustumCulled = false; o.renderOrder = 4; return o;
}

// ---------- signs ----------
const WIDTH = 512, LINE = 64;
/** Names over heads. All of them are on one sheet; they always face whoever looks, also in the half of the screen that is upside down. */
export function makeNames(n) {
  const c = document.createElement('canvas'); c.width = WIDTH; c.height = LINE * n; const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const g = new T.InstancedBufferGeometry(), at = new Float32Array(n * 4), of = new Float32Array(n * 2); g.setAttribute('position', new T.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('spot', new T.InstancedBufferAttribute(at, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('line', new T.InstancedBufferAttribute(of, 2).setUsage(T.DynamicDrawUsage)); g.instanceCount = 0;
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { map: { value: map }, n: { value: n }, big: { value: 1 } },
    vertexShader: 'attribute vec4 spot;attribute vec2 line;uniform float n,big;varying vec2 vU;varying float vA;void main(){vec4 m=modelViewMatrix*vec4(spot.xyz,1.);float s=big*max(.34,-m.z*.034);m.xy+=vec2(position.x*8.,position.y)*s;vU=vec2(position.x+.5,1.-(line.x+1.-position.y)/n);vA=spot.w;gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform sampler2D map;varying vec2 vU;varying float vA;void main(){vec4 c=texture2D(map,vU);if(c.a<.02)discard;gl_FragColor=linearToOutputTexel(vec4(c.rgb,c.a*vA));}' })); o.frustumCulled = false; o.renderOrder = 6; let key = '';
  return { o, at, of,
    /** list: [{ name, ink }] */
    write(list) { const k = JSON.stringify(list); if (k === key) return; key = k; const q = c.getContext('2d'); q.clearRect(0, 0, c.width, c.height); q.textAlign = 'center'; q.textBaseline = 'middle'; list.forEach((p, i) => { let s = 38; do q.font = `${s}px Lilita, system-ui, sans-serif`; while (q.measureText(p.name).width > WIDTH - 70 && --s > 18); const w = q.measureText(p.name).width + 34, y = LINE * i + 32; q.fillStyle = '#' + new T.Color(p.ink).multiplyScalar(0.75).getHexString(); q.beginPath(); q.roundRect((WIDTH - w) / 2, y - 25, w, 50, 25); q.fill(); q.lineWidth = 4; q.strokeStyle = 'rgba(255,255,255,.9)'; q.stroke(); q.fillStyle = '#fff'; q.fillText(p.name, WIDTH / 2, y + 2); }); map.needsUpdate = true; },
    put(i, line, x, y, z, a) { at.set([x, y, z, a], i * 4); of[i * 2] = line; }, end(k) { g.instanceCount = k; o.visible = k > 0; g.attributes.spot.needsUpdate = g.attributes.line.needsUpdate = true; } };
}
/** Dots along the way a ball will go, and the ring where it comes down. One set for each who aims here. */
export function makeAim() {
  const root = new T.Group(), dots = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthTest: false, toneMapped: false }), 44), rim = new T.InstancedMesh(dots.geometry, new T.MeshBasicMaterial({ color: 0x5a1030, transparent: true, opacity: 0.55, depthTest: false }), 44), c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.lineWidth = 17; g.strokeStyle = 'rgba(80,10,40,.55)'; g.beginPath(); g.arc(64, 64, 47, 0, 7); g.stroke(); g.lineWidth = 9; g.strokeStyle = '#fff'; g.beginPath(); g.arc(64, 64, 47, 0, 7); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.arc(64, 64, 9, 0, 7); g.fill();
  const ring = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); dots.frustumCulled = rim.frustumCulled = false; rim.renderOrder = 6; dots.renderOrder = 7; ring.renderOrder = 8; root.add(rim, dots, ring); root.visible = false;
  return { root, dots, rim, ring, dot(i, x, y, z, s) { if (i >= 44) return; M.makeScale(s, s, s).setPosition(x, y, z); dots.setMatrixAt(i, M); M.makeScale(s * 1.5, s * 1.5, s * 1.5).setPosition(x, y, z); rim.setMatrixAt(i, M); }, end(n) { dots.count = rim.count = Math.min(44, n); dots.instanceMatrix.needsUpdate = rim.instanceMatrix.needsUpdate = true; } };
}
/** Soft round shadows. */
export function makeBlobs(n) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(30,30,80,.42)'); gr.addColorStop(0.4, 'rgba(30,30,80,.26)'); gr.addColorStop(1, 'rgba(30,30,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  return new Many(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), n, { cast: false, get: false, order: 2, mat: new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) });
}
