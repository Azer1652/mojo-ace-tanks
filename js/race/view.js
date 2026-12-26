// The picture of the race: a snowy landscape with a road through it, the cars,
// and a camera that chases yours.
import * as T from '../../vendor/three.min.js';
import { Scene3D, C, lerp, snowy } from '../scene.js';
import { COLORS, css, shared, bake } from '../models.js';
import { toy } from '../toys.js';
import { getTrack, spot, wrap, onIce, crossing, VERGE } from './track.js';
import { BITS } from './car.js';
import { makeCar, many, tinted, wheel, windup, makeGate, arrow, makePad, makeRamps, twofold, roadTexture, iceTexture, glowSprite, makeHorizon, Skids, Woods, SCENERY, SIGHTS, TILE, cheering, clock } from './models.js';

const LOOKS = {
  night: { road_: 'cobble', aurora: ['#5cffb0', '#7a6bff'], sun: 0xffd9a8, sunI: 2.4, dir: [36, 40, 20], sky: 0xc9b8ff, ground: 0x8a5a5a, hemi: 1.8, top: '#0c0820', mid: '#2b1a4e', low: '#84507c', hill: '#4a2f63', stars: 200, snow: 0xf4ebff, shade: 0xcbb9e8, road: 0x8f5558, dash: 0xffe9b0, lamp: [0xffd23f, 0xff5a4a, 0x5cff9a, 0x5cc8ff] },
  dusk: { road_: 'ginger', disc: ['#fff0c8', 26, 238], sun: 0xffc48a, sunI: 2.7, dir: [-40, 34, -26], sky: 0xffd9e8, ground: 0x8a6a8a, hemi: 1.75, top: '#1b1240', mid: '#6b3a78', low: '#e58a72', hill: '#8d5275', stars: 90, snow: 0xfff3f2, shade: 0xe6cfe6, road: 0xb06f3c, dash: 0xfff6e6, lamp: [0xffc24a, 0xff6b4a, 0xffe08a] },
  moon: { road_: 'ice', aurora: ['#5cffc8', '#5c9bff'], sun: 0xbfd2ff, sunI: 2.5, dir: [34, 46, -30], sky: 0xb9ccff, ground: 0x59649a, hemi: 1.75, top: '#060a22', mid: '#152a5c', low: '#4a72b4', hill: '#2c4b86', stars: 240, snow: 0xe9f0ff, shade: 0xb6c8ef, road: 0x6f82b4, dash: 0xffffff, lamp: [0x7fe0ff, 0xb59aff, 0xffd98a] },
  dawn: { road_: 'stone', disc: ['#fffbe8', 20, 226], clouds: 1, sun: 0xfff0d0, sunI: 3, dir: [30, 44, 34], sky: 0xdff0ff, ground: 0x9aa3b8, hemi: 1.7, top: '#3f78c4', mid: '#8fbfe6', low: '#ffdcb8', hill: '#b7b4cf', stars: 0, snow: 0xffffff, shade: 0xd3e2f4, road: 0x9a93b6, dash: 0xffffff, lamp: [0xe0342f, 0x2fa35a, 0xffd23f] },
  noon: { road_: 'piste', disc: ['#ffffff', 22, 330], clouds: 1, sun: 0xfff6e0, sunI: 3.1, dir: [-34, 50, 30], sky: 0xcfe6ff, ground: 0x93a9cc, hemi: 1.6, top: '#1557b8', mid: '#4d9ae6', low: '#cfe8fb', hill: '#8ea9d0', stars: 0, snow: 0xffffff, shade: 0xc3d9f4, road: 0x86a6dc, dash: 0xe0342f, lamp: [0xe0342f, 0xffd23f, 0x2f7fe0] },
};
const FLAKES = 420, BOX = 46;

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 42, near: 0.4, far: 420, fov: [76, 58] });
    this.cars = []; this.hideTags = false; this.cam = { h: 0, x: 0, y: 6, z: 0, fov: 0, side: 0 };
    this.world = new T.Group(); this.scene.add(this.world, this.sun.target);
    this.wheels = tinted(new T.InstancedMesh(wheel(), many, 32)); this.keys = tinted(new T.InstancedMesh(windup(), many, 8));
    for (const m of [this.wheels, this.keys]) { m.geometry.setAttribute('hidden', new T.InstancedBufferAttribute(new Float32Array(m.count), 1).setUsage(T.DynamicDrawUsage)); m.frustumCulled = false; m.castShadow = m === this.wheels; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.scene.add(m); } twofold(this.wheels, toy('tyre-far').index.count);
    const g = new T.BufferGeometry(); this.flakes = new Float32Array(FLAKES * 3); for (let k = 0; k < this.flakes.length; k++) this.flakes[k] = Math.random() * BOX;
    g.setAttribute('position', new T.BufferAttribute(this.flakes, 3).setUsage(T.DynamicDrawUsage));
    this.snow = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 0.3, map: (this.glow = glowSprite()), transparent: true, opacity: 0.95, depthWrite: false })); this.snow.frustumCulled = false; this.scene.add(this.snow);
    this.m4 = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(0, 0, 0, 'YXZ'); this.v = new T.Vector3(); this.one = new T.Vector3(1, 1, 1);
    this.skids = new Skids(); this.scene.add(this.skids.mesh); this.ink = C(0x140a18); this.dent = C(0x7f92c4); this.gust = 0;
  }
  leave() { super.leave(); this.clearFloaters(); this.whoosh(false); }
  /** Lines of wind along the edges of the screen, while a boost lasts. */
  whoosh(on) { if (on !== this.windy) { this.windy = on; document.body.classList.toggle('whoosh', on); } }

  // ---------- the world ----------
  /** S: { track, players }. */
  build(S) {
    if (this.built !== S.track) { this.built = null; this.landscape(S.track); this.built = S.track; this.fresh = true; }
    for (const k of this.cars) { this.scene.remove(k.root); k.body.geometry.dispose(); k.body.material.dispose(); k.tag.remove(); }
    this.clearFloaters(); this.parts = []; this.skids.clear(); cheering.value = 0; this.cars = [];
    this.cars = S.players.map((p) => {
      const k = makeCar(p.color, p.hat); this.scene.add(k.root);
      k.tag = document.createElement('div'); k.tag.className = 'tag'; k.tag.style.setProperty('--c', css(COLORS[p.color % 8].hex)); k.say = document.createElement('em'); const b = document.createElement('b'); b.textContent = p.name; if (this.leaders && this.leaders.has(p.id)) k.tag.classList.add('king'); k.tag.append(k.say, b); this.tagBox.append(k.tag);
      return Object.assign(k, { on: false, x: 0, y: 0, z: 0, h: 0, roll: 0, lean: 0, spun: 0, turn: 0, v: 0, bits: 0, steer: 0, fade: 1, squash: 0, bounce: 0, prints: null });
    });
    this.snap = true;
  }
  backdrop(t) {
    if (!t.top) return super.backdrop(t);
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 1024);
    gr.addColorStop(0, t.top); gr.addColorStop(0.3, t.mid); gr.addColorStop(0.49, t.low); gr.addColorStop(1, t.low); g.fillStyle = gr; g.fillRect(0, 0, 2048, 1024);
    const around = (x, r, draw) => { for (const o of [-2048, 0, 2048]) if (x + o > -r && x + o < 2048 + r) draw(x + o); };
    for (let k = 0; k < t.stars * 2; k++) { const y = Math.random() ** 1.3 * 430; g.globalAlpha = (0.25 + Math.random() * 0.75) * Math.min(1, (470 - y) / 160); g.fillStyle = Math.random() < 0.2 ? '#ffe9c0' : '#fff'; const r = 0.6 + Math.random() ** 4 * 2; g.beginPath(); g.arc(Math.random() * 2048, y, r, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'lighter';
    if (t.aurora) for (let band = 0; band < 3; band++) for (let x = 0; x < 2048; x += 5) { const w = (x / 2048) * 6.2832, y = 250 + band * 46 + Math.sin(w * 2 + band) * 46 + Math.sin(w * 5 + band * 2) * 17, h = 120 + Math.sin(w * 3 + band * 1.7) * 60, a = Math.max(0, 0.19 * (0.5 + 0.5 * Math.sin(w * 2 + band * 2.1)) * (0.75 + 0.25 * Math.sin(x * 0.9))), q = g.createLinearGradient(0, y - h, 0, y + 14); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.75, t.aurora[(band + 1) % 2] + '66'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = Math.min(1, a * 3); g.fillStyle = q; g.fillRect(x, y - h, 5, h + 14); }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; const sx = ((Math.atan2(t.dir[2], t.dir[0]) / 6.2832 + 0.5) % 1) * 2048;
    if (t.disc) { const [col, r, rise] = t.disc; around(sx, 500, (x) => { const q = g.createRadialGradient(x, 512 - rise * 0.42, r, x, 512 - rise * 0.42, 460); q.addColorStop(0, col + 'cc'); q.addColorStop(0.2, col + '55'); q.addColorStop(1, col + '00'); g.fillStyle = q; g.fillRect(x - 500, 0, 1000, 560); g.fillStyle = col; g.beginPath(); g.arc(x, 512 - rise * 0.42, r, 0, 7); g.fill(); }); }
    else { const x = 1400, y = 236, r = 30; const q = g.createRadialGradient(x, y, r, x, y, 210); q.addColorStop(0, 'rgba(255,246,220,.5)'); q.addColorStop(1, 'rgba(255,246,220,0)'); g.fillStyle = q; g.fillRect(x - 210, y - 210, 420, 420); g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(200,180,170,.35)'; for (const [a, b, e] of [[-9, -7, 7], [8, 4, 9], [-5, 12, 5], [12, -13, 4]]) { g.beginPath(); g.arc(x + a, y + b, e, 0, 7); g.fill(); } }
    for (let k = 0; k < (t.clouds ? 26 : 12); k++) { const x = Math.random() * 2048, y = 300 + Math.random() * 130, w = 60 + Math.random() * 130; for (let n = 0; n < 7; n++) { const ox = (n - 3) * w * 0.26, r = (w * (0.34 - Math.abs(n - 3) * 0.07)) * (0.8 + Math.random() * 0.5); around(x + ox, r, (X) => { const q = g.createRadialGradient(X, y, 0, X, y, r); q.addColorStop(0, t.clouds ? 'rgba(255,255,255,.34)' : t.low + '40'); q.addColorStop(1, t.clouds ? 'rgba(255,255,255,0)' : t.low + '00'); g.save(); g.translate(0, y); g.scale(1, 0.42); g.translate(0, -y); g.fillStyle = q; g.fillRect(X - r, y - r, r * 2, r * 2); g.restore(); }); } }
    g.fillStyle = t.low; g.fillRect(0, 512, 2048, 512);
    const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.mapping = T.EquirectangularReflectionMapping;
    if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose();
    this.scene.background = tex; this.scene.fog = new T.Fog(t.low, 55, 235);
  }
  landscape(key) {
    const t = (this.track = getTrack(key)), look = (this.look = LOOKS[t.look]); this.mood(look);
    this.world.traverse((o) => { if (o.geometry && o !== this.world) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material && o.material !== shared && o.material !== many) { if (o.material.map && o.material.map !== this.glow) o.material.map.dispose(); o.material.dispose(); } }); this.world.clear(); this.spin = this.lift = null;
    let seed = key.length * 977 + 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    this.road(t, look, rnd); this.hills(t, look, rnd); this.dress(t, look, rnd); this.horizon = this.skyline(look); if (this.horizon) this.world.add(this.horizon);
    this.walkers = t.movers.map((m) => { const deer = m.kind === 'deer', o = new T.Mesh(toy(deer ? 'deer0' : m.kind), shared); if (deer) o.poses = [toy('deer0'), toy('deer1')]; o.scale.setScalar(deer ? 1.15 : 1.7); o.castShadow = true; o.hit = -9; this.world.add(o); return o; }); this.walk(0, 0);
    const gate = makeGate(t.wide + 2.4), p = spot(t, 0); gate.position.set(p.x, p.y, p.z); gate.rotation.y = -p.h; this.world.add(gate);
  }
  skyline(look) { return makeHorizon(look); }
  /** Height of the land beside the road. */
  land(x, z) {
    const t = this.track, edge = t.wide + VERGE; let near = 1e9; for (let i = 0; i < t.n; i += 2) { const a = x - t.x[i], b = z - t.z[i], d = a * a + b * b; if (d < near) near = d; }
    near = Math.sqrt(near); let sum = 0, all = 0; for (let i = 0; i < t.n; i += 2) { const d = Math.hypot(x - t.x[i], z - t.z[i]) - near; if (d < 60) { const w = Math.exp(-d / 5); sum += t.y[i] * w; all += w; } }
    const out = Math.max(0, near - edge - 3), roll = Math.sin(x * 0.045) * Math.cos(z * 0.052) * 4 + Math.sin(x * 0.11 + z * 0.07) * 1.4;
    const high = t.hilly ? Math.min(1, sum / all / 40) : 0; // around a summit the land falls away
    return { y: sum / all - (near < edge + 2.5 ? 1.2 : 0) + Math.min(1, out / 26) * (roll + 2.5) + Math.max(0, out - 40) * 0.3 * (1 - high) - Math.max(0, out - 6) * 0.42 * high, near };
  }
  soil(x, z) { return this.track ? this.near(x, z) : -1e9; }
  /** Height of the road close to the camera's car: enough for sparks and snow that fall back. */
  near() { return this.floor || 0; }

  road(t, look) {
    const W = t.wide, E = W + VERGE, at = (i, d, y) => { const j = i % t.n, h = t.h[j]; return [t.x[j] + Math.cos(h) * d, t.y[j] + y, t.z[j] + Math.sin(h) * d]; };
    /** A ribbon along the road. line: [d, height, ...whatever `dye` wants to know]. */
    const ribbon = (line, dye, o = {}) => {
      const pos = [], col = [], uv = [], ix = [], n = t.n, m = line.length, from = o.from || 0, to = o.to === undefined ? n : o.to;
      for (let i = from; i <= to; i++) line.forEach((q, k) => { const lump = o.lump ? o.lump(i % n, q[0]) : 0; pos.push(...at(i, q[0], q[1] + lump)); col.push(...dye(i, q, k)); uv.push(q[0] / (2 * W) + 0.5, (i * t.step) / (o.tile || TILE)); });
      for (let i = 0; i < to - from; i++) for (let k = 0; k + 1 < m; k++) { const a = i * m + k; ix.push(a, a + 1, a + m, a + 1, a + m + 1, a + m); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, col.length / (pos.length / 3))); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      if (from === 0 && to === n) { const N = g.attributes.normal; for (let k = 0; k < m; k++) { const a = k, b = n * m + k, v = [N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)], l = Math.hypot(...v); for (const q of [a, b]) N.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); } } // no seam where the lap closes
      return g;
    };
    const add = (g, m) => { const o = new T.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; this.world.add(o); return o; }, c = C(0), white = C(0xffffff);
    // The road, a little darker towards the kerbs.
    add(ribbon([-W, -W * 0.8, -W * 0.4, 0, W * 0.4, W * 0.8, W].map((d) => [d, 0.05]), (i, [d]) => { const k = 1 - 0.2 * (Math.abs(d) / W) ** 4; return [k, k, k]; }), snowy({ map: roadTexture(look.road_, look.road, W, look.dash) }, 5, 0.5));
    // Deep snow, and the wall behind it with its soft, wind-blown top.
    const wall = [[-0.1, 0.02, 0], [0.5, 0.13, 0], [1.6, 0.17, 0], [2.9, 0.15, 0], [3.9, 0.2, 0.1], [4.3, 0.36, 0.8], [4.5, 0.8, 1.15], [4.75, 1.28, 0.95], [5.15, 1.58, 0.15], [5.8, 1.66, 0], [6.7, 1.42, 0], [7.8, 0.72, 0.15], [9.4, -0.6, 0.3], [11.5, -2.8, 0.4]];
    const wave = (i, a) => { const u = (i / t.n) * 6.2832; return Math.sin(u * 23 + a) * 0.5 + Math.sin(u * 47 + a * 2) * 0.3 + Math.sin(u * 91 + a * 3) * 0.2; }, snow = C(look.snow), shade = C(look.shade);
    for (const s of [-1, 1]) {
      const line = wall.map(([d, y, k]) => [s * (W + d), y, k]); if (s < 0) line.reverse();
      add(ribbon(line, (i, [, , k]) => { c.copy(snow).lerp(shade, 0.12 + k * 0.75 + wave(i, k * 9 + s) * 0.05); return [c.r, c.g, c.b]; }, { lump: (i, d) => { const o = Math.abs(d) - W; return o < 0.3 ? 0 : o < 3.6 ? wave(i, d) * 0.05 : wave(i, s * 3 + o * 0.12) * (o > 5 ? 0.24 : 0.12); } }), (this.drifts = this.drifts && s > 0 ? this.drifts : snowy({}, 9)));
    }
    // Candy kerbs, and the start line.
    const pos = [], nor = [], col = [], surf = [], ix = [], put = (P, N, c, rough) => { pos.push(...P); nor.push(...N); col.push(c.r, c.g, c.b); surf.push(Math.round(rough * 255), 0, 0, 0); return pos.length / 3 - 1; };
    const bump = [[-0.74, 0.03, -0.8, 0.6], [-0.64, 0.115, -0.5, 0.87], [-0.36, 0.15, 0, 1], [-0.08, 0.12, 0.5, 0.87], [0.04, 0.02, 0.8, 0.6]], red = C(0xd8242a), milk = C(0xfff8f2);
    for (const s of [-1, 1]) for (let i = 0; i < t.n; i++) {
      const color = (i >> 1) % 2 ? milk : red, rows = [i, i + 1].map((q) => bump.map(([o, y, nx, ny], k) => { const h = t.h[q % t.n], end = (q === i ? i % 2 === 0 : i % 2 === 1) && k > 0 && k < 4 ? 0.035 : 0; return put(at(q, s * (W + o), y - end), [Math.cos(h) * nx * s, ny, Math.sin(h) * nx * s], color, 0.24); }));
      for (let k = 0; k < 4; k++) { const [a, b, d, e] = [rows[0][k], rows[0][k + 1], rows[1][k], rows[1][k + 1]]; if (s > 0) ix.push(a, b, d, b, e, d); else ix.push(a, d, b, b, d, e); }
    }
    for (let a = 0; a < 14; a++) for (let b = 0; b < 3; b++) { const w = W - 0.76, u = (q, k) => { const p = spot(t, q, -w + (k * w) / 7); return put([p.x, p.y + 0.075, p.z], [0, 1, 0], (a + b) % 2 ? this.tar || (this.tar = C(0x23232e)) : white, 0.35); }, q = b * 0.85, v = [u(q, a), u(q, a + 1), u(q + 0.85, a), u(q + 0.85, a + 1)]; ix.push(v[0], v[1], v[2], v[1], v[3], v[2]); }
    // A zebra crossing where somebody crosses.
    for (const m of t.movers) for (let a = -W + 1.4; a < W - 1.6; a += 1.7) { const u = (s, d) => { const p = spot(t, m.s + s, d); return put([p.x, p.y + 0.09, p.z], [0, 1, 0], milk, 0.4); }, v = [u(-1.7, a), u(-1.7, a + 0.9), u(1.7, a), u(1.7, a + 0.9)]; ix.push(v[0], v[1], v[2], v[1], v[3], v[2]); }
    const kg = new T.BufferGeometry(); for (const [k, v, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3]]) kg.setAttribute(k, new T.Float32BufferAttribute(v, n)); kg.setAttribute('surf', new T.BufferAttribute(new Uint8Array(surf), 4, true)); kg.setIndex(ix);
    // Ice on top of it, thinning out at its ends.
    if (t.ice.length) {
      const map = iceTexture(), mat = new T.MeshStandardMaterial({ map, vertexColors: true, transparent: true, roughness: 0.1, metalness: 0.15, envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false });
      add(join(t.ice.map(([a, b]) => { const from = Math.floor(a / t.step) - 1, to = Math.ceil(b / t.step) + 1; return ribbon([-W + 0.7, -W * 0.72, -W * 0.3, W * 0.3, W * 0.72, W - 0.7].map((d) => [d, 0.062]), (i, [d]) => [1, 1, 1, Math.min(1, Math.min(i - from, to - i) / 2.5) * (Math.abs(d) > W * 0.8 ? 0.55 : 0.94)], { from, to, tile: 13 }); })), mat).renderOrder = -2;
    }
    if (t.ramps.length) { const o = new T.Mesh(...makeRamps(t.ramps.map((r) => ({ w: r.w, long: r.long, rise: (u) => r.high * u ** 1.6, at: (s, d, up) => { const p = spot(t, r.s - r.long + s, r.d + d); return [p.x, p.y + up, p.z]; } })))); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.world.add(o); }
    // Turbo strips: moving arrows between two rails. Always drawn after the ice, so that no graphics chip gets to decide which of the two is on top.
    this.pad = makePad(); const rails = [], mats = []; for (const q of t.pads) { const p = spot(t, q.s, q.d), up = Math.atan((spot(t, q.s + 2).y - spot(t, q.s - 2).y) / 4), m = new T.Matrix4().compose(new T.Vector3(p.x, p.y + 0.1, p.z), new T.Quaternion().setFromEuler(new T.Euler(up, -p.h, 0, 'YXZ')), new T.Vector3(1, 1, 1)); mats.push(this.pad.geo.clone().applyMatrix4(m)); rails.push(toy('strip').clone().translate(0, -0.03, 0).applyMatrix4(m)); // a copy: toys share their corners
     }
    if (mats.length) add(join(mats), this.pad.mat).renderOrder = -1; add(bake([[kg, null], ...rails.map((g) => [g, null])]), shared);
  }
  hills(t, look, rnd) {
    const x0 = Math.min(...t.x) - 110, x1 = Math.max(...t.x) + 110, z0 = Math.min(...t.z) - 110, z1 = Math.max(...t.z) + 110, cell = 5, nx = Math.ceil((x1 - x0) / cell), nz = Math.ceil((z1 - z0) / cell);
    const g = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const P = g.attributes.position, col = new Float32Array(P.count * 3), c = C(0); for (let k = 0; k < P.count; k++) { const l = this.land(P.getX(k), P.getZ(k)); P.setY(k, l.y); c.set(look.snow).lerp(C(look.shade), 0.25 + rnd() * 0.3 + Math.max(0, Math.sin(P.getX(k) * 0.045)) * 0.2); col.set([c.r, c.g, c.b], k * 3); }
    const at = (i, j) => P.getY(Math.max(0, Math.min(nz, j)) * (nx + 1) + Math.max(0, Math.min(nx, i))); this.ground = (x, z) => { const u = ((x - x0) / (x1 - x0)) * nx, v = ((z - z0) / (z1 - z0)) * nz, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; // as it is drawn
    g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new T.Mesh(g, this.drifts); m.receiveShadow = true; this.world.add(m);
  }
  dress(t, look, rnd) {
    const edge = t.wide + VERGE, taken = [], woods = (this.woods = new Woods()), free = (x, z, r) => !taken.some((o) => Math.hypot(o[0] - x, o[1] - z) < r + o[2]), towards = (x, z, a, b) => Math.atan2(-(a - x), -(b - z)), crowd = new Set(['fan', 'penguin', 'elf']);
    // First what a track is known by: straight ahead of you, on the outside of a bend.
    for (const [name, size, room, part] of SIGHTS[t.key] || []) {
      let best = null; for (let q = 0; q < t.n; q += 2) { const i = (Math.floor(part * t.n) + q) % t.n, k = t.k[i]; if (q > t.n * 0.3 && best) break; for (const s of Math.abs(k) > 0.012 ? [-Math.sign(k), Math.sign(k)] : [1, -1]) { const d = s * (edge + room + 2.5), x = t.x[i] + Math.cos(t.h[i]) * d, z = t.z[i] + Math.sin(t.h[i]) * d, l = this.land(x, z); if (l.near < edge + room || !free(x, z, room)) continue; const worth = (Math.abs(k) > 0.02 && s === -Math.sign(k) ? 1 : 0) - q / t.n; if (!best || worth > best.worth) best = { worth, x, z, i }; } }
      if (!best) continue; const { x, z, i } = best, back = (i + t.n - 14) % t.n, turn = towards(x, z, t.x[back], t.z[back]); taken.push([x, z, room]);
      if (name === 'xmas') { woods.add('xmas', x, this.ground(x, z) - 0.4, z, turn, size); continue; }
      const m = new T.Mesh(toy(name, 0xffffff, name === 'icecastle' ? { ice: 0x7fc4ee } : null), shared); m.position.set(x, this.ground(x, z) - 0.1, z); m.rotation.y = turn; m.scale.setScalar(size); m.castShadow = m.receiveShadow = true; this.world.add(m);
      if (name === 'ferris') { const w = new T.Mesh(toy('bigwheel'), shared), cabins = new T.InstancedMesh(toy('gondola'), many, 8); w.position.y = cabins.position.y = 9; m.add(w, cabins); cabins.frustumCulled = false; for (let k = 0; k < 8; k++) cabins.setColorAt(k, C(COLORS[k].hex)); this.spin = { w, cabins }; }
    }
    if (t.key === 'peak') this.skilift(t, taken, woods);
    // People to cheer you on, beside the start and here and there along the way; and market stalls.
    const fans = ['fan', 'elf', 'penguin'], person = (x, y, z, turn) => woods.add(fans[Math.floor(rnd() * 3)], x, y, z, turn + (rnd() - 0.5) * 0.5, 0.85 + rnd() * 0.35), beside = (s, d) => { const p = spot(t, s, d); return { ...p, l: this.land(p.x, p.z) }; };
    for (const [s, side] of [[-13, -1], [-13, 1], [6, 1], [t.len * 0.5, 1], [t.len * 0.5, -1]]) {
      const p = beside(s, side * (edge + 4.6)); if (p.l.near < edge + 4 || !free(p.x, p.z, 5)) continue; const y = p.y + 0.75, turn = towards(p.x, p.z, ...(({ x, z }) => [x, z])(spot(t, s, 0))), cos = Math.cos(turn), sin = Math.sin(turn); taken.push([p.x, p.z, 5]); woods.add('stand', p.x, y, p.z, turn, 1);
      for (let row = 0; row < 3; row++) for (let k = 0; k < 5; k++) { const u = -3.4 + k * 1.7 + (rnd() - 0.5) * 0.7, v = -1 + row * 1.1; if (rnd() < 0.12) continue; person(p.x + u * cos + v * sin, y + 0.55 + row * 0.6, p.z - u * sin + v * cos, turn); }
    }
    const shops = t.key === 'market' ? 16 : 5; for (let k = 0, n = 0; k < 400 && n < shops; k++) { const s = t.key === 'market' ? rnd() * t.len : 14 + rnd() * 90 - 60, side = rnd() < 0.5 ? 1 : -1, p = beside(s, side * (edge + 3.6 + rnd() * 1.5)); if (p.l.near < edge + 3 || !free(p.x, p.z, 2.8)) continue; const q = spot(t, s, 0); taken.push([p.x, p.z, 2.8]); woods.add('stall' + (n++ % 3), p.x, Math.max(p.l.y, p.y + 0.35), p.z, towards(p.x, p.z, q.x, q.z), 1.05); for (let e = 0; e < 2; e++) { const f = beside(s + (e ? 3.4 : -3.4), side * (edge + 1.6)); person(f.x, f.y + 1.42, f.z, towards(f.x, f.z, q.x, q.z)); } }
    for (let k = 0; k < 60 && woods.kinds.has('fan') && woods.kinds.get('fan').at.length < 40; k++) { const s = rnd() * t.len, side = rnd() < 0.5 ? 1 : -1, q = spot(t, s, 0); for (let e = 0; e < 3; e++) { const f = spot(t, s + e * 1.5, side * (edge + 1.3 + rnd() * 0.7)); if (free(f.x, f.z, 1.2)) person(f.x, f.y + 1.45, f.z, towards(f.x, f.z, q.x, q.z)); } }
    for (const [name, often, lo, hi, room] of Object.values(SCENERY)) for (let k = 0, n = 0; k < often * 8 && n < often * (t.len / 600); k++) {
      const i = Math.floor(rnd() * t.n), s = lo + rnd() * (hi - lo), d = (rnd() < 0.5 ? -1 : 1) * (edge + 3 + room * s + rnd() * rnd() * 55), x = t.x[i] + Math.cos(t.h[i]) * d, z = t.z[i] + Math.sin(t.h[i]) * d, l = this.land(x, z);
      if (l.near < edge + 2.4 + room * s || !free(x, z, room * s)) continue;
      taken.push([x, z, room * s]); n++; woods.add(name, x, this.ground(x, z) - 0.12 * s, z, towards(x, z, t.x[i], t.z[i]) + (rnd() - 0.5) * 0.8, s); // everything looks towards the road
    }
    // Lanterns on the snow wall, each with a glow around it, and arrows on the outside of the bends.
    const glows = [], tint = [], signs = { 1: [], [-1]: [] };
    for (let i = 3, k = 0; i < t.n; i += 7, k++) for (const s of [-1, 1]) { const p = spot(t, i * t.step, s * (edge + 1.0)), c = C(look.lamp[k % look.lamp.length]); woods.add('lantern', p.x, p.y + 1.45, p.z, 0, 1, c); glows.push(p.x, p.y + 2.95, p.z); tint.push(c.r, c.g, c.b); }
    for (let i = 0, last = -9; i < t.n; i++) if (Math.abs(t.k[i]) > 1 / 32 && i - last > 5) { const s = Math.sign(t.k[i]), p = spot(t, i * t.step, -s * (edge + 1.5)); signs[s].push([p.x, p.y + 1.15, p.z, -p.h - s * 0.5, 1.15]); woods.add('board', p.x, p.y + 1.15, p.z, Math.PI - p.h - s * 0.5, 1.15); last = i; }
    const gg = new T.BufferGeometry(); gg.setAttribute('position', new T.Float32BufferAttribute(glows, 3)); gg.setAttribute('color', new T.Float32BufferAttribute(tint, 3)); this.world.add(new T.Points(gg, new T.PointsMaterial({ map: this.glow, size: look.stars ? 4.2 : 2.6, vertexColors: true, transparent: true, opacity: look.stars ? 0.7 : 0.4, blending: T.AdditiveBlending, depthWrite: false, fog: false })));
    for (const s of [1, -1]) if (signs[s].length) { const [g, mat] = arrow(s); this.world.add(new T.Mesh(join(signs[s].map(([x, y, z, r, e]) => g.clone().scale(e, e, e).rotateY(r).translate(x, y, z))), mat)); }
    woods.finish(crowd); this.world.add(woods.group);
  }

  /** Cabins on a cable, from the valley to the top. */
  skilift(t, taken, woods) {
    const [ax, az, bx, bz] = [44, 84, 6, -84], n = 5, tops = [], parts = [], turn = Math.atan2(-(bx - ax), -(bz - az)), len = Math.hypot(bx - ax, bz - az);
    for (let k = 0; k < n; k++) { const x = ax + ((bx - ax) * k) / (n - 1), z = az + ((bz - az) * k) / (n - 1), y = this.ground(x, z), high = 11; tops.push([x, y + high, z]); taken.push([x, z, 5]); parts.push([new T.CylinderGeometry(0.28, 0.5, high + 1, 10), 0xd8242a, [x, y + high / 2 - 0.5, z]], [new T.BoxGeometry(5.4, 0.4, 0.5), 0xfff4e2, [x, y + high, z], [0, turn, 0]], [new T.CylinderGeometry(0.6, 0.6, 0.35, 12), 0xffc62e, [x, y + high + 0.4, z]]); }
    for (const [x, , z] of [tops[0], tops[n - 1]]) woods.add('house', x + 4.5 * Math.cos(turn), this.ground(x, z) - 0.2, z - 4.5 * Math.sin(turn), turn, 1.7);
    const side = [Math.cos(turn) * 2.4, -Math.sin(turn) * 2.4]; for (let k = 0; k + 1 < n; k++) for (const s of [-1, 1]) { const [a, b] = [tops[k], tops[k + 1]], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); parts.push([new T.BoxGeometry(0.1, 0.1, l), 0x3a3550, [(a[0] + b[0]) / 2 + side[0] * s, (a[1] + b[1]) / 2 + 0.25, (a[2] + b[2]) / 2 + side[1] * s], [Math.asin(d[1] / l), turn, 0]]); }
    const m = new T.Mesh(bake(parts), shared); m.castShadow = true; this.world.add(m); const cabins = new T.InstancedMesh(toy('gondola'), many, 14); cabins.frustumCulled = false; for (let k = 0; k < 14; k++) cabins.setColorAt(k, C(COLORS[k % 8].hex)); this.world.add(cabins); this.lift = { cabins, tops, side, turn, len };
  }
  ride() {
    const { cabins, tops, side, turn, len } = this.lift, n = tops.length - 1; for (let k = 0; k < 14; k++) { const w = (k / 14 + (this.time * 3.2) / (2 * len)) % 1, up = w < 0.5, u = (up ? w * 2 : 2 - w * 2) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, a = tops[i], b = tops[i + 1], s = up ? 1 : -1; this.m4.compose(this.v.set(a[0] + (b[0] - a[0]) * f + side[0] * s, a[1] + (b[1] - a[1]) * f + 0.2, a[2] + (b[2] - a[2]) * f + side[1] * s), this.q.setFromEuler(this.e.set(0, turn, Math.sin(this.time * 1.3 + k) * 0.05)), this.one); cabins.setMatrixAt(k, this.m4); } cabins.instanceMatrix.needsUpdate = true;
  }
  /** Whoever crosses the road. at: the race clock in ms. */
  walk(at) {
    const t = this.track; if (!t || !this.walkers) return; t.movers.forEach((m, k) => {
      const o = this.walkers[k], d = crossing(m, at), on = crossing(m, at + 60) - d, p = spot(t, m.s, d), beat = at / (m.kind === 'deer' ? 105 : 120), hurt = this.time - o.hit, up = hurt < 1.1 ? Math.sin((hurt / 1.1) * Math.PI) * 3.4 : 0; // thrown into the air, and none the worse for it
      if (o.poses) o.geometry = o.poses[Math.floor(beat / Math.PI) & 1]; o.position.set(p.x, p.y + 0.08 + up + Math.abs(Math.sin(beat)) * (o.poses ? 0.4 : 0.22), p.z); this.e.set(0, -p.h - (on < 0 ? -1 : 1) * Math.PI / 2 + (up ? hurt * 17 : 0), o.poses ? 0 : Math.sin(beat) * 0.16); o.quaternion.setFromEuler(this.e);
    });
  }
  bonked(k) { const o = this.walkers[k]; if (!o) return; o.hit = this.time; this.burst(o.position.x, o.position.y + 1.4, o.position.z, 18, 7, ['#ffffff', '#ffd23f', '#dfe9ff'], { g: 10, size: 0.4, life: 0.9, up: 3 }); }
  /** Car i comes down after a jump: a ring of snow. hard: m/s. */
  touchdown(i, hard, mine) {
    const k = this.cars[i]; if (!k || !k.on) return; const n = Math.min(26, 8 + hard * 1.6), v = Math.min(9, 3 + hard * 0.5); k.bounce += Math.min(4.6, hard * 0.36); if (mine) this.shake = Math.min(0.45, this.shake + hard * 0.026);
    for (let q = 0; q < n; q++) { const a = Math.random() * 6.283, u = v * (0.6 + Math.random() * 0.6), f = k.v * 0.45; this.puff(k.x + Math.cos(a) * 1.2, (k.floor ?? k.y) + 0.3, k.z + Math.sin(a) * 1.2, Math.cos(a) * u + Math.sin(k.h) * f, 1.2 + Math.random() * 3, Math.sin(a) * u - Math.cos(k.h) * f, 0.35 + Math.random() * 0.45, 0.45 + Math.random() * 0.5, Math.random() < 0.4 ? '#dbe6fb' : '#ffffff', { g: 7, grow: 1.1, a: 0.8 }); }
  }

  // ---------- the cars ----------
  /** Where car i is now. c: { x, y, z, h, v, steer, slew, bits } or null when it is not on the road. On tracks with jumps also { air, floor: the height of the road below it, tilt: how steep that is }. */
  put(i, c, dt) {
    const k = this.cars[i]; k.on = !!c; k.root.visible = k.on; if (!c) return;
    const smooth = Math.min(1, dt * 8), was = k.bits, push = dt > 0 ? Math.max(-1, Math.min(1, (c.v - k.v) / dt / 30)) : 0, go = Math.min(1, Math.max(0, c.v) / 20); k.x = c.x; k.y = c.y; k.z = c.z; k.h = c.h; k.v = c.v; k.bits = c.bits; k.air = !!c.air; k.floor = c.floor; k.tilt = lerp(k.tilt || 0, c.tilt || 0, Math.min(1, dt * 4));
    k.steer = lerp(k.steer, c.steer, smooth); k.lean = lerp(k.lean, c.steer * go * 0.13, smooth); k.pitch = lerp(k.pitch || 0, c.up || 0, smooth); k.roll += (c.v / 0.44) * dt; k.turn += dt * (3 + c.v * 0.5); k.spun = c.bits & BITS.spin ? k.spun + dt * 11 : wrap(k.spun) * Math.max(0, 1 - dt * 6);
    // Springy: flattened by a bump, stretched by a boost.
    if (c.bits & ~was & BITS.turbo) k.bounce -= 1.9; if (c.bits & ~was & BITS.spin) k.bounce += 2.4;
    for (let t = Math.min(dt, 0.1); t > 0; t -= 0.012) { const e = Math.min(t, 0.012); k.bounce += (-k.squash * 260 - k.bounce * 13) * e; k.squash += k.bounce * e; } const q = Math.max(-0.22, Math.min(0.3, k.squash)); k.body.scale.set(1 + q * 0.45, 1 - q, 1 + q * (q < 0 ? -0.9 : 0.4));
    const hop = k.air ? 0 : c.bits & BITS.off ? Math.abs(Math.sin(this.time * 22 + i)) * 0.09 * Math.min(1, c.v / 8) : Math.sin(this.time * 30 + i) * 0.012;
    k.root.position.set(k.x, k.y + 0.05 + hop, k.z); this.e.set(k.pitch + (c.bits & BITS.turbo ? 0.06 : 0), -k.h - k.spun, k.lean); k.root.quaternion.setFromEuler(this.e);
    // The driver hangs into the bend, is pushed back into the seat or forward to the wheel, and their scarf flaps.
    const w = k.body.material.sway; w.lean.value = lerp(w.lean.value, c.steer * go * 0.2 + (c.bits & BITS.spin ? Math.sin(this.time * 17) * 0.16 : 0), smooth); w.nod.value = lerp(w.nod.value, push * 0.16 + (c.bits & BITS.turbo ? 0.1 : 0), smooth * 0.7); w.wag.value += dt * (3 + Math.max(0, c.v) * 0.8);
    this.trail(k);
  }
  /** How far car k is from the camera. */
  away(k) { return Math.hypot(k.x - this.camera.position.x, k.z - this.camera.position.z); }
  /** Sparks, flames, flying snow and tyre marks behind a car. */
  trail(k) {
    const off = k.bits & BITS.off, far = this.away(k); if (!k.on || far > 70 || (k.air && !(k.bits & BITS.turbo))) { k.prints = null; return; }
    const fx = Math.sin(k.h), fz = -Math.cos(k.h), r = () => Math.random() - 0.5, back = (s, o) => [k.x - fx * 1.5 - fz * s * o, k.y + 0.25, k.z - fz * 1.5 + fx * s * o];
    // Wheels write on the road when they slide, and always in deep snow.
    if (k.v > 3 && !k.air && (off || k.bits & (BITS.sparks | BITS.gold | BITS.brake | BITS.spin | BITS.turbo))) {
      const now = [-1, 1].map((s) => [k.x - fx - fz * s * 0.98, k.y + (off ? 0.21 : 0.08), k.z - fz + fx * s * 0.98]), p = k.prints, gone = p ? Math.hypot(now[0][0] - p[0][0], now[0][2] - p[0][2]) : 9;
      if (gone > 4) k.prints = now; else if (gone > 0.55) { now.forEach((q, e) => this.skids.add(...p[e], ...q, off ? 0.2 : 0.15, off ? this.dent : this.ink, off ? 0.55 : k.bits & BITS.turbo ? 0.2 : 0.42)); k.prints = now; }
    } else k.prints = null;
    if (far < 6) return; // so close that they would fill the screen
    if (k.bits & BITS.turbo) for (const s of [-1, 1]) { const [x, y, z] = back(s, 0.72), u = k.v * 0.55; for (const [life, size, col] of [[0.16, 0.7, '#ff5a1e'], [0.11, 0.48, '#ffc24a'], [0.07, 0.3, '#fff6d0']]) this.puff(x + r() * 0.1, y + 0.2, z + r() * 0.1, fx * u - fx * 7 + r() * 1.5, r() * 1.2, fz * u - fz * 7 + r() * 1.5, life + Math.random() * 0.08, size, col, { glow: true, grow: -2.2 }); }
    if (k.bits & (BITS.sparks | BITS.gold)) { const gold = k.bits & BITS.gold; for (const s of [-1, 1]) { const [x, y, z] = back(s, 0.98); this.puff(x, y, z, 0, 0.3, 0, 0.07, gold ? 1.15 : 0.9, gold ? '#ff9a2e' : '#2f8cff', { glow: true, a: 0.7 }); for (let n = 0; n < 2; n++) this.puff(x, y, z, fx * k.v * 0.3 + r() * 6, 2 + Math.random() * 4, fz * k.v * 0.3 + r() * 6, 0.22 + Math.random() * 0.2, 0.12 + Math.random() * 0.16, Math.random() < 0.3 ? '#ffffff' : gold ? '#ffd23f' : '#5cc8ff', { glow: true, g: 15 }); } }
    if (k.air) return; if (k.v > 5) {
      const n = off ? 2 : Math.abs(k.steer) > 0.6 || k.bits & BITS.brake ? (Math.random() < 0.6 ? 1 : 0) : Math.random() < 0.16 ? 1 : 0;
      for (let q = 0; q < n; q++) { const s = Math.random() < 0.5 ? -1 : 1, [x, y, z] = back(s, 0.98); this.puff(x, y - 0.1, z, fx * k.v * 0.4 + r() * 3 - fz * s * 1.5, 1 + Math.random() * (off ? 4 : 1.2), fz * k.v * 0.4 + r() * 3 + fx * s * 1.5, 0.22 + Math.random() * 0.24, (off ? 0.3 : 0.22) + Math.random() * 0.26, Math.random() < 0.4 ? '#dbe6fb' : '#ffffff', { g: 7, grow: 0.9, a: off ? 0.75 : 0.5 }); }
    } else if (Math.random() < 0.06) { const [x, y, z] = back(Math.random() < 0.5 ? -1 : 1, 0.72); this.puff(x, y + 0.2, z, -fx + r() * 0.4, 0.9, -fz + r() * 0.4, 0.8, 0.22, '#cfd6e6', { grow: 0.9, a: 0.4 }); } // the exhausts smoke while it waits
  }
  say(i, text) { const k = this.cars[i]; if (!k) return; k.say.textContent = text; k.say.classList.remove('on'); void k.say.offsetWidth; k.say.classList.add('on'); }
  /** Something worth a cheer at car i. */
  cheer(i) { const k = this.cars[i], far = k ? 10 + Math.max(0, k.v) * 1.3 : 0; if (k && k.on) for (let n = 0; n < 4; n++) this.burst(k.x + Math.sin(k.h) * far - Math.cos(k.h) * (n - 1.5) * 6, k.y + 6, k.z - Math.cos(k.h) * far - Math.sin(k.h) * (n - 1.5) * 6, 34, 11, ['#ffd23f', '#e0342f', '#2fa35a', '#3f9ff0', '#ffffff'], { g: 7, life: 1.5, size: 0.34, up: 5 }); this.gust = 1; }
  thud(i) { const k = this.cars[i]; if (k && k.on) { this.burst(k.x, k.y + 0.6, k.z, 16, 6, ['#ffffff', '#dfe9ff'], { g: 9, size: 0.6, up: 2 }); this.shake = Math.min(0.5, this.shake + 0.3); k.bounce += 2.6; } }

  // ---------- the camera ----------
  /** me: the car to follow, or -1. how: 'chase', 'side' (from along the road), 'grid' (0..1 through the opening shot), 'win' (circling). */
  update(dt, me, how = 'chase', part = 1) {
    if (this.fresh) { this.fresh = false; this.r.compile(this.scene, this.camera); } // all shaders at once, so that phones can prepare them side by side, and nothing stutters when it first shows up halfway
    this.time += dt; const k = this.cars[me], cam = this.cam, tall = this.w < this.h;
    if (k) {
      const fast = Math.min(1.35, Math.max(0, k.v) / 27), turbo = k.bits & BITS.turbo ? 1 : 0; this.floor = k.floor ?? k.y;
      if (this.snap) { cam.h = k.h; this.snap = false; cam.post = null; }
      cam.h += wrap(k.h - cam.h) * Math.min(1, dt * 5.5); cam.fov = lerp(cam.fov, turbo * 9 + fast * 3, Math.min(1, dt * 5)); cam.y = this.was === me ? lerp(cam.y, k.y, Math.min(1, dt * 7)) : k.y; this.was = me;
      let x, y, z, lx, ly, lz; const away = tall ? 11 : 9.6, high = tall ? 6.2 : 4.7, fx = Math.sin(cam.h), fz = -Math.cos(cam.h);
      const lean = k.tilt || 0; // on a slope the camera leans along with it, to see where the road goes
      const chase = () => [k.x - fx * away, cam.y + high - lean * away * 0.5, k.z - fz * away, k.x + fx * (tall ? 8 : 9), cam.y + (tall ? 0.4 : 1.2) + lean * 5, k.z + fz * (tall ? 8 : 9)];
      if (how === 'side') {
        const t = this.track, me = cam.post === null || cam.post === undefined ? 1e9 : wrapLap(t, k.s - cam.post);
        if (me > 26 || me < -70) { cam.post = (k.s + 42) % t.len; cam.side = -(cam.side || 1); }
        const p = spot(t, cam.post, cam.side * (t.wide + 2.5)); [x, y, z, lx, ly, lz] = [p.x, p.y + 4.2, p.z, k.x, k.y + 1, k.z]; cam.fov = -14 + Math.min(26, 500 / Math.max(12, Math.hypot(p.x - k.x, p.z - k.z)));
      } else if (how === 'win') { const a = this.time * 0.45; [x, y, z, lx, ly, lz] = [k.x + Math.sin(a) * 9, k.y + 4.2, k.z + Math.cos(a) * 9, k.x, k.y + 1.2, k.z]; } else {
        [x, y, z, lx, ly, lz] = chase();
        if (how === 'grid' && part < 1) { const e = 1 - (1 - part) ** 3, a = cam.h + Math.PI * (1 - e) * 0.94, r = away + 9 * (1 - e); x = k.x - Math.sin(a) * r; z = k.z + Math.cos(a) * r; y += 3 * Math.sin(e * Math.PI); lx = lerp(k.x, lx, e); lz = lerp(k.z, lz, e); }
      }
      this.shake = Math.max(0, this.shake - dt * 1.4); const j = this.shake * 0.5;
      this.camera.position.set(x + (Math.random() - 0.5) * j, y + (Math.random() - 0.5) * j, z + (Math.random() - 0.5) * j); this.camera.lookAt(lx, ly, lz); this.camera.rotateZ(how === 'chase' ? -k.lean * 0.22 : 0);
      const fov = this.fov[tall ? 0 : 1] + cam.fov; if (Math.abs(fov - this.camera.fov) > 0.05) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      this.sun.target.position.set(k.x + fx * 14, k.y, k.z + fz * 14); this.sun.position.set(...this.look.dir).multiplyScalar(1.4).add(this.sun.target.position);
    }
    this.gust = Math.max(0, this.gust - dt * 0.35); cheering.value = Math.max(this.gust, k && k.s !== undefined && this.track ? 0.25 : 0); clock.value = this.time; this.whoosh(!!k && how === 'chase' && !!(k.bits & BITS.turbo)); this.skids.flush();
    if (this.horizon) { const c = this.camera.position; this.horizon.position.set(c.x, c.y * 0.9 - 2, c.z); this.camera.updateMatrixWorld(); this.woods.look(this.camera); }
    if (this.lift) this.ride(); if (this.spin) { const a = this.time * 0.22; this.spin.w.rotation.z = a; for (let n = 0; n < 8; n++) this.spin.cabins.setMatrixAt(n, this.m4.makeTranslation(7.4 * Math.sin((n * Math.PI) / 4 - a), 7.4 * Math.cos((n * Math.PI) / 4 - a), 0)); this.spin.cabins.instanceMatrix.needsUpdate = true; }
    this.furnish(me, how); this.flurry(dt); if (this.pad) this.pad.tex.offset.y = -this.time * 1.6 % 1;
    this.stepParticles(dt); this.placeFloaters(dt); this.draw(); this.adapt(dt);
  }
  /** Wheels, keys and names, and cars turning see-through when they are in the way. */
  furnish(me, how) {
    let n = 0, w = 0; const own = this.cars[me], cp = this.camera.position, wf = this.wheels.geometry.attributes.hidden, kf = this.keys.geometry.attributes.hidden;
    this.cars.forEach((k, i) => {
      if (k.on) {
        const inWay = i === me || (how !== 'chase' && how !== 'grid') || !own ? 1 : Math.min(how === 'grid' || (this.solid && !(k.bits & BITS.done)) ? 1 : Math.hypot(k.x - own.x, k.z - own.z) / 4.4, (Math.hypot(k.x - cp.x, k.z - cp.z) - 2) / 8); k.fade = inWay < 1 ? Math.max(0.16, inWay * inWay) : 1; k.body.material.sway.fade.value = k.fade;
        k.root.matrixWorld.compose(k.root.position, k.root.quaternion, this.one);
        for (const [sx, sz] of [[-1, -1.05], [1, -1.05], [-1, 1], [1, 1]]) { this.e.set(-k.roll, sz < 0 ? -k.steer * 0.42 : 0, 0); this.m4.compose(this.v.set(sx * 0.98, 0.42, sz), this.q.setFromEuler(this.e), this.one).premultiply(k.root.matrixWorld); wf.array[w] = 1 - k.fade; this.wheels.setMatrixAt(w++, this.m4); }
        this.e.set(0, 0, k.turn); this.m4.compose(this.v.set(0, 0.95, 1.35), this.q.setFromEuler(this.e), this.one).premultiply(k.root.matrixWorld); kf.array[n] = 1 - k.fade; this.keys.setMatrixAt(n++, this.m4);
      }
      const far = Math.hypot(k.x - cp.x, k.z - cp.z), show = k.on && !this.hideTags && far < 85; k.tag.classList.toggle('self', i === me && how === 'chase'); if (show) this.place(k.tag, k.x, k.y + 4, k.z); else k.tag.style.display = 'none';
    });
    this.wheels.count = w; this.keys.count = n; wf.needsUpdate = kf.needsUpdate = this.wheels.instanceMatrix.needsUpdate = this.keys.instanceMatrix.needsUpdate = true;
  }
  flurry(dt) {
    const p = this.flakes, c = this.camera.position, o = [c.x - BOX / 2, c.y - BOX / 3, c.z - BOX / 2]; for (let k = 0; k < p.length; k += 3) {
      p[k] += Math.sin(this.time + k) * dt; p[k + 1] -= (2.2 + (k % 7) * 0.2) * dt; p[k + 2] += Math.cos(this.time * 0.7 + k) * dt;
      for (let a = 0; a < 3; a++) { const r = p[k + a] - o[a]; p[k + a] = o[a] + ((r % BOX) + BOX) % BOX; }
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
  }
}
/** Several shapes of the same make as one, so that they are drawn in one go. */
function join(list) {
  const g = new T.BufferGeometry(); let at = 0; const ix = []; for (const q of list) { for (const i of q.index.array) ix.push(at + i); at += q.attributes.position.count; }
  for (const k of Object.keys(list[0].attributes)) { const n = list[0].attributes[k].itemSize, all = []; for (const q of list) all.push(...q.attributes[k].array); g.setAttribute(k, new T.Float32BufferAttribute(all, n)); } g.setIndex(ix); return g;
}
const wrapLap = (t, d) => d - Math.round(d / t.len) * t.len;
