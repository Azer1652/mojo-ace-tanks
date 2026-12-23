// The picture of the race: a snowy landscape with a road through it, the cars,
// and a camera that chases yours.
import * as T from '../../vendor/three.min.js';
import { Scene3D, C, lerp } from '../scene.js';
import { COLORS, css, shared } from '../models.js';
import { getTrack, spot, wrap, onIce, VERGE } from './track.js';
import { BITS } from './car.js';
import { makeCar, wheel, windup, makeGate, arrow, makePad, SCENERY } from './models.js';

const LOOKS = {
  night: { sun: 0xffd9a8, sunI: 2.4, dir: [36, 40, 20], sky: 0xc9b8ff, ground: 0x8a5a5a, hemi: 1.8, top: '#0c0820', mid: '#2b1a4e', low: '#84507c', hill: '#4a2f63', stars: 200, snow: 0xf4ebff, shade: 0xcbb9e8, road: 0x8a4a4f, road2: 0x7e4349, dash: 0xffe9b0, lamp: [0xffd23f, 0xff5a4a, 0x5cff9a, 0x5cc8ff] },
  dusk: { sun: 0xffc48a, sunI: 2.7, dir: [-40, 34, -26], sky: 0xffd9e8, ground: 0x8a6a8a, hemi: 1.75, top: '#1b1240', mid: '#6b3a78', low: '#e58a72', hill: '#8d5275', stars: 90, snow: 0xfff3f2, shade: 0xe6cfe6, road: 0xa9693a, road2: 0x9d6034, dash: 0xfff6e6, lamp: [0xffc24a, 0xff6b4a, 0xffe08a] },
  moon: { sun: 0xbfd2ff, sunI: 2.5, dir: [34, 46, -30], sky: 0xb9ccff, ground: 0x59649a, hemi: 1.75, top: '#060a22', mid: '#152a5c', low: '#4a72b4', hill: '#2c4b86', stars: 240, snow: 0xe9f0ff, shade: 0xb6c8ef, road: 0x5f6f9e, road2: 0x586795, dash: 0xffffff, lamp: [0x7fe0ff, 0xb59aff, 0xffd98a] },
  dawn: { sun: 0xfff0d0, sunI: 3, dir: [30, 44, 34], sky: 0xdff0ff, ground: 0x9aa3b8, hemi: 1.7, top: '#3f78c4', mid: '#8fbfe6', low: '#ffdcb8', hill: '#b7b4cf', stars: 0, snow: 0xffffff, shade: 0xd3e2f4, road: 0x8d86a8, road2: 0x857e9f, dash: 0xffffff, lamp: [0xe0342f, 0x2fa35a, 0xffd23f] },
};
const FLAKES = 420, BOX = 46;

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 42, near: 0.4, far: 420, fov: [76, 58] });
    this.cars = []; this.hideTags = false; this.cam = { h: 0, x: 0, y: 6, z: 0, fov: 0, side: 0 };
    this.world = new T.Group(); this.scene.add(this.world, this.sun.target);
    this.wheels = new T.InstancedMesh(wheel(), shared, 64); this.keys = new T.InstancedMesh(windup(), shared, 16);
    for (const m of [this.wheels, this.keys]) { m.frustumCulled = false; m.castShadow = m === this.wheels; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.scene.add(m); }
    const g = new T.BufferGeometry(); this.flakes = new Float32Array(FLAKES * 3); for (let k = 0; k < this.flakes.length; k++) this.flakes[k] = Math.random() * BOX;
    g.setAttribute('position', new T.BufferAttribute(this.flakes, 3).setUsage(T.DynamicDrawUsage));
    this.snow = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false })); this.snow.frustumCulled = false; this.scene.add(this.snow);
    this.m4 = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(0, 0, 0, 'YXZ'); this.v = new T.Vector3(); this.one = new T.Vector3(1, 1, 1);
  }
  leave() { super.leave(); this.clearFloaters(); }

  // ---------- the world ----------
  /** S: { track, players }. */
  build(S) {
    if (this.built !== S.track) this.landscape(S.track);
    for (const k of this.cars) { this.scene.remove(k.root); k.body.geometry.dispose(); k.body.material.dispose(); k.tag.remove(); }
    this.clearFloaters(); this.parts = [];
    this.cars = S.players.map((p) => {
      const k = makeCar(p.color, p.hat); this.scene.add(k.root);
      k.tag = document.createElement('div'); k.tag.className = 'tag'; k.tag.style.setProperty('--c', css(COLORS[p.color % 8].hex)); k.say = document.createElement('em'); const b = document.createElement('b'); b.textContent = p.name; if (this.leaders && this.leaders.has(p.id)) k.tag.classList.add('king'); k.tag.append(k.say, b); this.tagBox.append(k.tag);
      return Object.assign(k, { on: false, x: 0, y: 0, z: 0, h: 0, roll: 0, lean: 0, spun: 0, turn: 0, v: 0, bits: 0, steer: 0, fade: 1 });
    });
    this.snap = true;
  }
  backdrop(t) {
    if (!t.top) return super.backdrop(t);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
    gr.addColorStop(0, t.top); gr.addColorStop(0.3, t.mid); gr.addColorStop(0.49, t.low); gr.addColorStop(1, t.low); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    for (let k = 0; k < t.stars; k++) { g.globalAlpha = 0.3 + Math.random() * 0.7; g.fillStyle = '#fff'; const r = 0.5 + Math.random(); g.fillRect(Math.random() * 1024, Math.random() * 190, r, r); }
    g.globalAlpha = 1; if (t.stars) { g.fillStyle = '#fff6dc'; g.shadowColor = '#fff6dc'; g.shadowBlur = 26; g.beginPath(); g.arc(700, 120, 15, 0, 7); g.fill(); g.shadowBlur = 0; }
    // Two rows of mountains, far away.
    for (const [a, base, high] of [[0.55, 256, 46], [1, 262, 28]]) { g.globalAlpha = a; g.fillStyle = t.hill; g.beginPath(); g.moveTo(0, 300); for (let x = 0; x <= 1024; x += 8) { const w = (x / 1024) * 2 * Math.PI, tooth = (f, o) => Math.abs((((w * f) / Math.PI + o) % 2) - 1); g.lineTo(x, base - high * (0.1 + 0.5 * tooth(9, high) + 0.25 * tooth(22, 0.3) + 0.12 * tooth(47, 0.7))); } g.lineTo(1024, 300); g.fill(); }
    const fade = g.createLinearGradient(0, 236, 0, 268); fade.addColorStop(0, t.low + '00'); fade.addColorStop(1, t.low); g.globalAlpha = 1; g.fillStyle = fade; g.fillRect(0, 236, 1024, 276);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.mapping = T.EquirectangularReflectionMapping;
    if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
    this.scene.background = tex; this.scene.fog = new T.Fog(t.low, 55, 235);
  }
  landscape(key) {
    const t = (this.track = getTrack(key)), look = (this.look = LOOKS[t.look]); this.built = key; this.mood(look);
    this.world.traverse((o) => { if (o.geometry && o !== this.world) o.geometry.dispose(); if (o.material && o.material !== shared) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); this.world.clear();
    let seed = key.length * 977 + 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.road(t, look, rnd); this.hills(t, look, rnd); this.dress(t, look, rnd);
    const gate = makeGate(t.wide + 1.6), p = spot(t, 0); gate.position.set(p.x, p.y, p.z); gate.rotation.y = -p.h; this.world.add(gate);
  }
  /** Height of the land beside the road. */
  land(x, z) {
    const t = this.track, edge = t.wide + VERGE; let near = 1e9; for (let i = 0; i < t.n; i += 2) { const a = x - t.x[i], b = z - t.z[i], d = a * a + b * b; if (d < near) near = d; }
    near = Math.sqrt(near); let sum = 0, all = 0; for (let i = 0; i < t.n; i += 2) { const d = Math.hypot(x - t.x[i], z - t.z[i]) - near; if (d < 60) { const w = Math.exp(-d / 5); sum += t.y[i] * w; all += w; } }
    const out = Math.max(0, near - edge - 3), roll = Math.sin(x * 0.045) * Math.cos(z * 0.052) * 4 + Math.sin(x * 0.11 + z * 0.07) * 1.4;
    return { y: sum / all - (near < edge + 2.5 ? 1.2 : 0) + Math.min(1, out / 26) * (roll + 2.5) + Math.max(0, out - 40) * 0.3, near };
  }
  soil(x, z) { return this.track ? this.near(x, z) : -1e9; }
  /** Height of the road close to the camera's car: enough for sparks and snow that fall back. */
  near() { return this.floor || 0; }

  road(t, look, rnd) {
    const W = t.wide, E = W + VERGE, pos = [], col = [], c = C(0);
    const D = [-E - 6, -E - 2.2, -E - 0.4, -E + 0.1, -W - 0.8, -W - 0.1, -W + 0.6, -W * 0.45, 0, W * 0.45, W - 0.6, W + 0.1, W + 0.8, E - 0.1, E + 0.4, E + 2.2, E + 6], Y = [-2.6, 1.0, 1.3, 0.16, 0.1, 0.03, 0.05, 0.05, 0.05, 0.05, 0.05, 0.03, 0.1, 0.16, 1.3, 1.0, -2.6];
    const at = (i, k) => { const h = t.h[i % t.n]; return [t.x[i % t.n] + Math.cos(h) * D[k], t.y[i % t.n] + Y[k], t.z[i % t.n] + Math.sin(h) * D[k]]; };
    const quad = (a, b, d, e, color) => { pos.push(...a, ...b, ...d, ...b, ...e, ...d); for (let k = 0; k < 6; k++) col.push(color.r, color.g, color.b); };
    for (let i = 0; i < t.n; i++) {
      const ice = onIce(t, (i + 0.5) * t.step), start = i === 0;
      for (let k = 0; k + 1 < D.length; k++) {
        const mid = (D[k] + D[k + 1]) / 2, side = Math.abs(mid);
        if (side > E - 0.6 && side < E + 0.4) c.set(look.shade).multiplyScalar(0.93); else if (side > W + 0.4) c.set(look.snow).lerp(C(look.shade), rnd() * 0.45); else if (side > W - 0.7) c.set((i >> 1) % 2 ? 0xffffff : 0xdd2f2a);
        else if (ice) c.set(0x9fe0f5).lerp(C(0xffffff), rnd() * 0.35); else c.set((i >> 2) % 2 ? look.road : look.road2).multiplyScalar(0.97 + rnd() * 0.06);
        if (start && side < W - 0.6) continue;
        quad(at(i, k), at(i, k + 1), at(i + 1, k), at(i + 1, k + 1), c);
      }
      // Icing down the middle.
      if (!ice && !start && i % 4 < 2) { const h = t.h[i], g = t.h[(i + 1) % t.n], j = (i + 1) % t.n, e = 0.2, u = (q, a, d) => [t.x[q] + Math.cos(a) * d, t.y[q] + 0.085, t.z[q] + Math.sin(a) * d]; quad(u(i, h, -e), u(i, h, e), u(j, g, -e), u(j, g, e), c.set(look.dash)); }
    }
    // The start line, in squares.
    for (let a = 0; a < 12; a++) for (let b = 0; b < 2; b++) { const w = W - 0.6, u = (s, k) => { const p = spot(t, s, -w + (k * w) / 6); return [p.x, p.y + 0.06, p.z]; }, s = (b * t.step) / 2; quad(u(s, a), u(s, a + 1), u(s + t.step / 2, a), u(s + t.step / 2, a + 1), c.set((a + b) % 2 ? 0x23232e : 0xffffff)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: T.DoubleSide })); m.receiveShadow = true; m.frustumCulled = false; this.world.add(m);
    this.pad = makePad(); for (const q of t.pads) { const p = spot(t, q.s, q.d), n = new T.Mesh(this.pad.geo, this.pad.mat); n.position.set(p.x, p.y + 0.1, p.z); n.rotation.y = -p.h; this.world.add(n); }
  }
  hills(t, look, rnd) {
    const x0 = Math.min(...t.x) - 110, x1 = Math.max(...t.x) + 110, z0 = Math.min(...t.z) - 110, z1 = Math.max(...t.z) + 110, cell = 5, nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
    const g = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const P = g.attributes.position, col = new Float32Array(P.count * 3), c = C(0); for (let k = 0; k < P.count; k++) { const l = this.land(P.getX(k), P.getZ(k)); P.setY(k, l.y); c.set(look.snow).lerp(C(look.shade), 0.25 + rnd() * 0.3 + Math.max(0, Math.sin(P.getX(k) * 0.045)) * 0.2); col.set([c.r, c.g, c.b], k * 3); }
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.receiveShadow = true; this.world.add(m);
  }
  dress(t, look, rnd) {
    const edge = t.wide + VERGE, taken = [], M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0);
    const many = (geo, mat, list, shadow) => { if (!list.length) return null; const m = new T.InstancedMesh(geo, mat, list.length); list.forEach(([x, y, z, r, s], k) => m.setMatrixAt(k, M.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, r), new T.Vector3(s, s, s)))); m.castShadow = !!shadow; m.computeBoundingSphere(); this.world.add(m); return m; };
    for (const [make, often, lo, hi, room] of Object.values(SCENERY)) {
      const list = []; for (let k = 0; k < often * 8 && list.length < often * (t.len / 600); k++) {
        const i = Math.floor(rnd() * t.n), s = lo + rnd() * (hi - lo), d = (rnd() < 0.5 ? -1 : 1) * (edge + 3 + room * s + rnd() * rnd() * 55), x = t.x[i] + Math.cos(t.h[i]) * d, z = t.z[i] + Math.sin(t.h[i]) * d, l = this.land(x, z);
        if (l.near < edge + 2.4 + room * s || taken.some((o) => Math.hypot(o[0] - x, o[1] - z) < room * s + o[2])) continue;
        taken.push([x, z, room * s]); list.push([x, l.y - 0.15, z, Math.atan2(-(t.x[i] - x), -(t.z[i] - z)) + (rnd() - 0.5) * 0.8, s]); // everything looks towards the road
      }
      many(make(), shared, list, true);
    }
    // Lamps on the snow wall, and arrows on the outside of the bends.
    const lamps = [], signs = { 1: [], [-1]: [] };
    for (let i = 3; i < t.n; i += 7) for (const s of [-1, 1]) { const p = spot(t, i * t.step, s * (edge + 1.1)); lamps.push([p.x, p.y + 1.55, p.z, 0, 1]); }
    for (let i = 0, last = -9; i < t.n; i++) if (Math.abs(t.k[i]) > 1 / 32 && i - last > 5) { const s = Math.sign(t.k[i]), p = spot(t, i * t.step, -s * (edge + 1.4)); signs[s].push([p.x, p.y + 0.6, p.z, -p.h - s * 0.5, 1.15]); last = i; }
    const l = many(new T.SphereGeometry(0.27, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff, fog: false, toneMapped: false }), lamps); lamps.forEach((_, k) => l.setColorAt(k, C(look.lamp[(k >> 1) % look.lamp.length])));
    for (const s of [1, -1]) { const [g, m] = arrow(s); many(g, m, signs[s]); }
  }

  // ---------- the cars ----------
  /** Where car i is now. c: { x, y, z, h, v, steer, slew, bits } or null when it is not on the road. */
  put(i, c, dt) {
    const k = this.cars[i]; k.on = !!c; k.root.visible = k.on; if (!c) return;
    const smooth = Math.min(1, dt * 8); k.x = c.x; k.y = c.y; k.z = c.z; k.h = c.h; k.v = c.v; k.bits = c.bits;
    k.steer = lerp(k.steer, c.steer, smooth); k.lean = lerp(k.lean, c.steer * Math.min(1, c.v / 20) * 0.13, smooth); k.pitch = lerp(k.pitch || 0, c.up || 0, smooth); k.roll += (c.v / 0.44) * dt; k.turn += dt * (3 + c.v * 0.5); k.spun = c.bits & BITS.spin ? k.spun + dt * 11 : wrap(k.spun) * Math.max(0, 1 - dt * 6);
    const hop = c.bits & BITS.off ? Math.abs(Math.sin(this.time * 22 + i)) * 0.09 * Math.min(1, c.v / 8) : Math.sin(this.time * 30 + i) * 0.012;
    k.root.position.set(k.x, k.y + 0.05 + hop, k.z); this.e.set(k.pitch + (c.bits & BITS.turbo ? 0.06 : 0), -k.h - k.spun, k.lean); k.root.quaternion.setFromEuler(this.e);
    this.trail(k);
  }
  /** Sparks, flames and flying snow behind a car. */
  trail(k) {
    if (!k.on || Math.abs(Math.hypot(k.x - this.camera.position.x, k.z - this.camera.position.z) - 38) > 32) return; // too far to see, or so close that they would fill the screen
    const fx = Math.sin(k.h), fz = -Math.cos(k.h), back = (s, o) => [k.x - fx * 1.5 - fz * s * o, k.y + 0.25, k.z - fz * 1.5 + fx * s * o], r = () => Math.random() - 0.5;
    if (k.bits & BITS.turbo) for (const s of [-1, 1]) { const [x, y, z] = back(s, 0.42); this.puff(x, y + 0.3, z, -fx * 6 + r() * 2, r(), -fz * 6 + r() * 2, 0.22, 0.75, Math.random() < 0.5 ? '#ffb03a' : '#ff6a2a', { glow: true, grow: -1.5 }); }
    if (k.bits & (BITS.sparks | BITS.gold)) for (const s of [-1, 1]) { const [x, y, z] = back(s, 0.95); this.puff(x, y, z, -fx * 5 + r() * 5, 2 + Math.random() * 3, -fz * 5 + r() * 5, 0.35, 0.3, k.bits & BITS.gold ? '#ffd23f' : '#5cc8ff', { glow: true, g: 12 }); }
    if (k.v > 5 && Math.random() < (k.bits & BITS.off ? 0.9 : Math.abs(k.steer) > 0.6 ? 0.5 : 0.12)) { const [x, y, z] = back(Math.random() < 0.5 ? -1 : 1, 0.95), o = k.bits & BITS.off; this.puff(x, y, z, -fx * 3 + r() * 3, 1 + Math.random() * (o ? 3.5 : 1), -fz * 3 + r() * 3, 0.38, o ? 0.6 : 0.36, '#ffffff', { g: 5.5, grow: 0.7, a: 0.7 }); }
  }
  say(i, text) { const k = this.cars[i]; if (!k) return; k.say.textContent = text; k.say.classList.remove('on'); void k.say.offsetWidth; k.say.classList.add('on'); }
  /** Something worth a cheer at car i. */
  cheer(i) { const k = this.cars[i]; if (k && k.on) for (let n = 0; n < 3; n++) this.burst(k.x + Math.sin(k.h) * 9 - Math.cos(k.h) * (n - 1) * 5, k.y + 5, k.z - Math.cos(k.h) * 9 - Math.sin(k.h) * (n - 1) * 5, 34, 11, ['#ffd23f', '#e0342f', '#2fa35a', '#3f9ff0', '#ffffff'], { g: 7, life: 1.7, size: 0.42, up: 5 }); }
  thud(i) { const k = this.cars[i]; if (k && k.on) { this.burst(k.x, k.y + 0.6, k.z, 16, 6, ['#ffffff', '#dfe9ff'], { g: 9, size: 0.6, up: 2 }); this.shake = Math.min(0.5, this.shake + 0.3); } }

  // ---------- the camera ----------
  /** me: the car to follow, or -1. how: 'chase', 'side' (from along the road), 'grid' (0..1 through the opening shot), 'win' (circling). */
  update(dt, me, how = 'chase', part = 1) {
    this.time += dt; const k = this.cars[me], cam = this.cam, tall = this.w < this.h;
    if (k) {
      const fast = Math.min(1.35, Math.max(0, k.v) / 27), turbo = k.bits & BITS.turbo ? 1 : 0; this.floor = k.y;
      if (this.snap) { cam.h = k.h; this.snap = false; cam.post = null; }
      cam.h += wrap(k.h - cam.h) * Math.min(1, dt * 5.5); cam.fov = lerp(cam.fov, turbo * 9 + fast * 3, Math.min(1, dt * 5)); cam.y = this.was === me ? lerp(cam.y, k.y, Math.min(1, dt * 7)) : k.y; this.was = me;
      let x, y, z, lx, ly, lz; const away = tall ? 11 : 9.6, high = tall ? 6.2 : 4.7, fx = Math.sin(cam.h), fz = -Math.cos(cam.h);
      const chase = () => [k.x - fx * away, cam.y + high, k.z - fz * away, k.x + fx * (tall ? 8 : 9), cam.y + (tall ? 0.4 : 1.2), k.z + fz * (tall ? 8 : 9)];
      if (how === 'side') {
        const t = this.track, me = cam.post === null || cam.post === undefined ? 1e9 : wrapLap(t, k.s - cam.post);
        if (me > 26 || me < -70) { cam.post = (k.s + 42) % t.len; cam.side = -(cam.side || 1); }
        const p = spot(t, cam.post, cam.side * (t.wide + 2.5)); [x, y, z, lx, ly, lz] = [p.x, p.y + 4.2, p.z, k.x, k.y + 1, k.z]; cam.fov = -14 + Math.min(26, 500 / Math.max(12, Math.hypot(p.x - k.x, p.z - k.z)));
      } else if (how === 'win') { const a = this.time * 0.45; [x, y, z, lx, ly, lz] = [k.x + Math.sin(a) * 9, k.y + 4.2, k.z + Math.cos(a) * 9, k.x, k.y + 1.2, k.z]; } else {
        [x, y, z, lx, ly, lz] = chase();
        if (how === 'grid' && part < 1) { const e = 1 - (1 - part) ** 3, a = cam.h + Math.PI * (1 - e) * 0.94, r = away + 9 * (1 - e); x = k.x - Math.sin(a) * r; z = k.z + Math.cos(a) * r; y += 3 * Math.sin(e * Math.PI); lx = lerp(k.x, lx, e); lz = lerp(k.z, lz, e); }
      }
      this.shake = Math.max(0, this.shake - dt * 1.4); const j = this.shake * 0.5;
      this.camera.position.set(x + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, z + (Math.random() - 0.5) * j); this.camera.lookAt(lx, ly, lz);
      const fov = this.fov[tall ? 0 : 1] + cam.fov; if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      this.sun.target.position.set(k.x + fx * 14, k.y, k.z + fz * 14); this.sun.position.set(...this.look.dir).multiplyScalar(1.4).add(this.sun.target.position);
    }
    this.furnish(me, how); this.flurry(dt); if (this.pad) this.pad.tex.offset.y = -this.time * 1.6 % 1;
    this.stepParticles(dt); this.placeFloaters(dt); this.draw(); this.adapt(dt);
  }
  /** Wheels, keys and names, and cars turning see-through when they are in the way. */
  furnish(me, how) {
    let n = 0, w = 0; const own = this.cars[me], cp = this.camera.position, hide = this.m4.makeScale(0, 0, 0).clone();
    this.cars.forEach((k, i) => {
      if (k.on) {
        for (const [sx, sz] of [[-1, -1.05], [1, -1.05], [-1, 1], [1, 1]]) { this.e.set(-k.roll, sz < 0 ? -k.steer * 0.42 : 0, 0); this.m4.compose(this.v.set(sx * 0.98, 0.42, sz), this.q.setFromEuler(this.e), this.one).premultiply(k.root.matrixWorld.compose(k.root.position, k.root.quaternion, this.one)); this.wheels.setMatrixAt(w++, this.m4); }
        this.e.set(0, 0, k.turn); this.m4.compose(this.v.set(0, 0.95, 1.35), this.q.setFromEuler(this.e), this.one).premultiply(k.root.matrixWorld); this.keys.setMatrixAt(n++, this.m4);
        const inWay = i === me || how !== 'chase' || !own ? 1 : Math.min(this.solid && !(k.bits & BITS.done) ? 1 : Math.hypot(k.x - own.x, k.z - own.z) / 4.4, (Math.hypot(k.x - cp.x, k.z - cp.z) - 2) / 8); k.fade = inWay < 1 ? Math.max(0.16, inWay * inWay) : 1;
        const m = k.body.material; if (m.transparent !== k.fade < 1) { m.transparent = k.fade < 1; m.needsUpdate = true; } m.opacity = k.fade;
      }
      const far = Math.hypot(k.x - cp.x, k.z - cp.z), show = k.on && !this.hideTags && far < 85; k.tag.classList.toggle('self', i === me && how === 'chase'); if (show) this.place(k.tag, k.x, k.y + 4, k.z); else k.tag.style.display = 'none';
    });
    for (; w < 64; w++) this.wheels.setMatrixAt(w, hide); for (; n < 16; n++) this.keys.setMatrixAt(n, hide);
    this.wheels.instanceMatrix.needsUpdate = this.keys.instanceMatrix.needsUpdate = true;
  }
  flurry(dt) {
    const p = this.flakes, c = this.camera.position, o = [c.x - BOX / 2, c.y - BOX / 3, c.z - BOX / 2]; for (let k = 0; k < p.length; k += 3) {
      p[k] += Math.sin(this.time + k) * dt; p[k + 1] -= (2.2 + (k % 7) * 0.2) * dt; p[k + 2] += Math.cos(this.time * 0.7 + k) * dt;
      for (let a = 0; a < 3; a++) { const r = p[k + a] - o[a]; p[k + a] = o[a] + ((r % BOX) + BOX) % BOX; }
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }
}
const wrapLap = (t, d) => d - Math.round(d / t.len) * t.len;
