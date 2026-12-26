// The picture of Bauble Bombers: a board seen from above, little people that waddle, baubles that swell and burst, and everything that flies about when they do.
import * as T from '../../vendor/three.min.js';
import { Scene3D, lerp } from '../scene.js';
import { skyDome } from '../sky.js';
import { COLORS, css, shared } from '../models.js';
import { makeBlobs } from '../golf/models.js';
import { makeHalos } from '../sled/models.js';
import { toy } from '../toys.js';
import { THEMES, layout, facing, makeFloor, makeBelts, makeBlocks, makeAround, many, makeSpots, makeFire, makeRing, makeMan, settleMan, pose } from './models.js';
import { GIFTS, KINDS, BOX, WALL, ITEM, FIRE, BITE, FLY, HOP, WARN, TPS, BELT, DX, DZ, falling } from './sim.js';

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), back = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2), clamp = (v, a, b) => (v < a ? a : v > b ? b : v), turn = (a, b, f) => a + (((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) * f;
const PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0], WHITE = [0xffffff, 0xe6f6ff, 0xc9eaff], GOLD = [0xfff2a0, 0xffd23f, 0xffffff], SOOT = [0x4a4658, 0x6a6478, 0x8c869a], PAPER = [[0xdd2a2c, 0xffbe3d], [0x2b9d57, 0xffffff], [0x3a78d8, 0xffd23f]];
const MAN = 1.2, OUTS = 1.15 * TPS, GIANT = 1.24; // so long somebody who was hit stays where it happened; how big the biggest bauble is
/** How big a bauble is: the further it reaches, the bigger. */
export const girth = (reach, kind) => (kind === KINDS.GIANT ? GIANT : kind === KINDS.SMALL ? 0.46 : 0.56 + reach * 0.045);

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 9, near: 1, far: 160, fov: [32, 32] }); this.sun.shadow.normalBias = 0.05; this.sunDir = new T.Vector3(0, 1, 0); this.stage = new T.Group(); this.scene.add(this.stage, this.sun.target); this.leaders = new Set(); this.men = []; this.rings = []; this.icons = null;
    this.a = new T.Vector3(); this.b = new T.Vector3(); this.m4 = new T.Matrix4(); this.q4 = new T.Quaternion(); this.s4 = new T.Vector3(); this.e4 = new T.Euler(); this.ink = new T.Color(); this.ray = new T.Raycaster(); this.quarter = false; this.eye = null; this.fall = 0;
    this.blobs = makeBlobs(64); this.spots = makeSpots(220); this.fire = makeFire(420); this.marks = Array.from({ length: 4 }, () => makeRing(0.36, 0.47, 0xffffff, 0.9)); this.scene.add(this.blobs, this.spots, this.fire, ...this.marks);
    this.gifts = [0, 1, 2].map((k) => many('bb-gift' + k, 90)); this.snow = many('bb-snow', 143); this.glass = many('bb-bauble', 48, true); this.big = many('bb-giant', 16, true); this.caps = many('bb-cap', 64); this.bands = many('bb-band', 48); this.goods = GIFTS.map((k) => many('bi-' + k, 40)); for (const m of [...this.goods, this.caps, this.bands]) m.castShadow = m.receiveShadow = false; /* they have a round shadow of their own */ this.scene.add(...this.gifts, this.snow, this.glass, this.big, this.caps, this.bands, ...this.goods);
  }

  // ---------- a new round ----------
  backdrop(t) { if (this.inside) { if (this.dome) this.dome.visible = false; this.scene.fog = null; super.backdrop(t); } else { if (this.dome) this.dome.visible = true; skyDome(this, t, 34, 120); } }
  soil() { return 0.02; }
  strip(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.customDepthMaterial) m.customDepthMaterial.dispose(); if (m.material && m.material !== shared && !m.material.userData.keep) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
  /** On a screen that is wider than it is high the long side of the board lies down. */
  face(L) { const q = this.w > this.h; if (L && this.G && L === this.L && q !== this.quarter) { this.quarter = q; this.build(); } this.quarter = q; this.fresh = true; }
  build() {
    this.strip(this.stage); this.stage.clear(); const L = this.L, look = this.theme, G = (this.G = layout(L, this.quarter)), lamps = []; this.floor = makeFloor(G, look, L.seed); this.belts = makeBelts(G); this.stage.add(this.floor, makeBlocks(G, look), makeAround(G, look, this.near, lamps)); if (this.belts) this.stage.add(this.belts); this.halo = null; if (look.look.halo || look.inside) { this.halo = makeHalos(lamps, look.inside ? 0.3 : look.look.halo); this.stage.add(this.halo); } this.pipes = []; for (let c = 0; c < L.N; c++) if (L.pipe[c] >= 0) this.pipes.push(G.put(c % L.W, Math.floor(c / L.W)));
  }
  setTop(M, mine, L) {
    this.made = null; this.clearFloaters(); this.L = L; this.theme = THEMES[L.key]; this.inside = !!this.theme.inside; this.near = (M.id % 97) + 1; this.mood(this.theme.look); this.sunDir.set(...this.theme.look.dir).multiplyScalar(0.8); this.quarter = this.w > this.h; this.build(); if (!this.icons) this.icons = this.shoot();
    for (const r of this.rings) { this.scene.remove(r.o); this.strip(r.o); } this.rings = []; this.born = new Float32Array(L.N).fill(-9); this.landed = new Float32Array(L.N).fill(-9); this.when = falling(L); this.setMen(M, mine); this.fresh = true; this.rise = 0; this.eye = null; this.shake = 0; this.made = M.n;
  }
  setMen(M, mine) {
    for (const k of this.men) if (k) { this.scene.remove(k.root, k.skin); this.strip(k.skin); k.tag.remove(); }
    this.men = M.players.map((p, i) => {
      if (!M.on.includes(i)) return null; const ink = COLORS[p.color % 8].hex, k = makeMan(ink, p.hat % 8, this.leaders.has(p.id), M.on.length < 5), t = document.createElement('div'), b = document.createElement('b'), em = document.createElement('em'), own = mine.includes(i); t.className = 'tag sl-tag bb-tag' + (own ? ' own' : ''); t.style.setProperty('--c', css(ink)); b.textContent = p.name; t.append(b, em); this.tagBox.append(t);
      this.scene.add(k.root, k.skin); return Object.assign(k, { tag: t, em, i, own, ink, yaw: null, sq: 0, sv: 0, spin: 0, joy: 0, step: 0, v: 0, seat: -1, sat: 0, t0: i * 1.7, x: null, z: 0, talk: 0 });
    });
  }
  /** Small pictures of everything you can find, for the row that shows what you have: made of the toys themselves. */
  shoot() {
    const n = 96, out = {}; try {
      const r = this.r, to = new T.WebGLRenderTarget(n, n, { samples: 4 }), s = new T.Scene(), cam = new T.PerspectiveCamera(26, 1, 0.1, 20), key = new T.DirectionalLight(0xffffff, 3), px = new Uint8Array(n * n * 4), c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), shot = g.createImageData(n, n); to.texture.colorSpace = T.SRGBColorSpace; key.position.set(-2, 4, -3); s.environment = this.scene.environment; s.environmentIntensity = 0.9; s.add(key, new T.HemisphereLight(0xffffff, 0x9088a0, 1.6)); cam.position.set(0, 0.75, -1.75); cam.lookAt(0, 0.01, 0); const was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
      for (const k of GIFTS) { const m = new T.Mesh(toy('bi-' + k), shared); m.rotation.y = 0.35; s.add(m); r.setRenderTarget(to); r.setClearColor(0, 0); r.clear(); r.render(s, cam); r.readRenderTargetPixels(to, 0, 0, n, n, px); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = ((n - 1 - y) * n + x) * 4, b = (y * n + x) * 4, al = px[a + 3]; for (let j = 0; j < 3; j++) { const v = al ? Math.min(1, px[a + j] / al) : 0; shot.data[b + j] = (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255; } shot.data[b + 3] = al; } g.putImageData(shot, 0, 0); out[k] = c.toDataURL(); s.remove(m); m.geometry.dispose(); }
      r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; to.dispose();
    } catch (e) { console.warn('no icons', e.message); } return out;
  }

  // ---------- things Play asks for ----------
  /** The middle of a square, in the world. */
  spot(c) { return this.G.put(c % this.L.W, Math.floor(c / this.L.W)); }
  say(i, face) { const k = this.men[i]; if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); k.joy = Math.max(k.joy, 0.6); k.talk = 2.5; }
  plus(i, text, big) { const k = this.men[i]; if (!k) return; const p = k.root.position; this.float(p.x, p.y + 1.4, p.z, text, big ? 'sl-big' : ''); }
  /** A few words above a square: one at a time, and all of it on the screen. */
  word(c, text, cls = '') { for (const f of this.floaters) if (f.el.classList.contains('bb-word')) f.t = 9; const [x, z] = this.spot(c), v = this.a.set(x, 1.2, z).project(this.camera).x, half = 125 / (this.w / 2), at = clamp(v, half - 1, 1 - half), far = this.a.set(x, 1.2, z).applyMatrix4(this.camera.matrixWorldInverse).z; this.float(x + (at - v) * far * Math.tan((this.camera.fov * Math.PI) / 360) * this.camera.aspect, 1.2, z, text, 'bb-word ' + cls); }
  nope(i) { const k = this.men[i]; if (k) k.sv += 2.2; }
  lay(i, c, kind) { const k = this.men[i], [x, z] = this.spot(c); if (k) k.sv -= 6; this.burst(x, 0.1, z, 7, 1.4, WHITE, { g: 5, size: 0.1, life: 0.3 }); if (kind) { this.ring(x, 0.05, z, 0xff4a3a, 4); this.shake = Math.max(this.shake, 0.25); } }
  boom(c, reach, kind, by, mine) {
    const [x, z] = this.spot(c), ink = this.men[by] ? this.men[by].ink : 0xff8a30, n = kind === KINDS.GIANT ? 44 : 12 + reach * 3, r = kind === KINDS.GIANT ? 2.3 : 0.75 + reach * 0.06; this.fireball(x, 0.45, z, r, 0xffa030, 0.34); this.ring(x, 0.06, z, 0xfff0b0, kind === KINDS.GIANT ? 11 : 4 + reach * 0.9); this.burst(x, 0.5, z, n, 3 + reach * 0.35, [ink, ink, 0xffffff], { g: 11, up: 2.4, size: 0.16, life: 0.8 }); this.burst(x, 0.5, z, n, 3.4 + reach * 0.4, GOLD, { g: 5, up: 1.4, size: 0.13, life: 0.7, glow: true });
    this.shake = Math.min(1.25, Math.max(this.shake, (kind === KINDS.GIANT ? 1.1 : 0.3 + reach * 0.05) * (mine ? 1 : 0.7))); for (const k of this.men) if (k && k.x !== null) { const d = Math.hypot(k.root.position.x - x, k.root.position.z - z); if (d < 3.5) k.sv += (3.5 - d) * 2.4; }
  }
  box(c) { const [x, z] = this.spot(c); this.burst(x, 0.4, z, 13, 3, PAPER[this.kind(c)], { g: 7, up: 2.6, size: 0.17, life: 0.9 }); }
  show(c) { this.born[c] = this.time; const [x, z] = this.spot(c); this.burst(x, 0.35, z, 9, 1.6, GOLD, { g: 1, up: 0.8, size: 0.11, life: 0.6, glow: true }); }
  burn(c) { const [x, z] = this.spot(c); this.burst(x, 0.4, z, 9, 1.6, SOOT, { g: -1, up: 0.7, size: 0.2, life: 0.7 }); }
  got(i, c, bad) { const [x, z] = this.spot(c), k = this.men[i]; this.burst(x, 0.5, z, 18, 2.4, bad ? [0x7ac74f, 0x4d8f2f, 0xc6f08a] : GOLD, { g: 2, up: 1.4, size: 0.15, life: 0.7, glow: !bad }); this.ring(x, 0.06, z, bad ? 0x9be06a : 0xffe27a, 3.2); if (k) { k.sv += 6; k.joy = Math.max(k.joy, bad ? 0 : 0.5); } }
  save(i, mine) { const k = this.men[i]; if (!k) return; const p = k.root.position; this.burst(p.x, 0.5, p.z, 34, 3.2, [0x3a69cf, 0xffffff, 0x6f9bf0], { g: 5, up: 2, size: 0.16, life: 1 }); this.ring(p.x, 0.3, p.z, 0x8fc4ff, 5); if (mine) this.shake = Math.max(this.shake, 0.5); }
  out(i, mine) { const k = this.men[i]; if (!k) return; const p = k.root.position; k.sv = 9; this.burst(p.x, 0.6, p.z, 26, 2.4, SOOT, { g: -0.6, up: 1, size: 0.34, life: 0.9 }); this.burst(p.x, 0.8, p.z, 12, 3, GOLD, { g: 4, up: 1.5, size: 0.14, life: 0.7, glow: true }); if (mine) this.shake = Math.max(this.shake, 0.9); }
  kick(i, c) { const [x, z] = this.spot(c), k = this.men[i]; if (k) k.sv += 5; this.burst(x, 0.2, z, 12, 2.4, WHITE, { g: 6, up: 1, size: 0.13, life: 0.4 }); }
  puffAt(c, n = 12) { const [x, z] = this.spot(c); this.burst(x, 0.3, z, n, 1.7, WHITE, { g: 3, up: 1.2, size: 0.22, life: 0.6 }); }
  land(c) { this.landed[c] = this.time; const [x, z] = this.spot(c); this.burst(x, 0.15, z, 16, 2.7, WHITE, { g: 7, up: 1.2, size: 0.22, life: 0.6 }); this.shake = Math.max(this.shake, 0.3); }
  mark(x, z) { const [a, b] = this.G.put(x, z); this.ring(a, 0.08, b, 0xffe27a, 2.4); }
  ring(x, y, z, ink, v, t = 0) { const o = makeRing(0.84, 1, ink, 0.85); this.scene.add(o); this.rings.push({ o, x, y, z, v, t }); }
  cheer(i) { const k = this.men[i]; if (!k) return; k.joy = 5; const p = k.root.position; this.burst(p.x, p.y + 1, p.z, 90, 5, PARTY, { g: 8, up: 5, size: 0.2, life: 1.7 }); }
  party() { for (let k = 0; k < 8; k++) setTimeout(() => { if (!this.made) return; const a = k * 2.4, x = Math.sin(a) * 4, z = Math.cos(a) * 4, y = 2 + (k % 3); this.fireball(x, y, z, 0.9, PARTY[k % 6]); this.burst(x, y, z, 40, 5, [PARTY[k % 6], 0xffffff], { g: 5, size: 0.24, life: 1.3, glow: true }); }, 100 + k * 240); }
  /** The place on the board under a point of the screen, in squares; null when it is beside it. */
  pick(px, py) { if (!this.G) return null; this.ray.setFromCamera({ x: (px / this.w) * 2 - 1, y: 1 - (py / this.h) * 2 }, this.camera); const { origin: o, direction: d } = this.ray.ray; if (d.y > -0.01) return null; const t = (0.2 - o.y) / d.y, [x, z] = this.G.back(o.x + d.x * t, o.z + d.z * t); return x < -0.8 || z < -0.8 || x > this.L.W - 0.2 || z > this.L.H - 0.2 ? null : { x: clamp(Math.round(x), 0, this.L.W - 1), z: clamp(Math.round(z), 0, this.L.H - 1) }; }
  /** Where whoever is out sits: on the edge behind the board. */
  perch(k, to = this.b) { const n = this.men.filter(Boolean).length, gap = Math.min(1.15, (this.G.U - 1) / Math.max(1, n - 1)), u = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * gap; return to.set(-u, 0.36, this.G.V / 2 + 0.26); }
  /** Which of the three kinds of present lies on a square. */
  kind(c) { const m = Math.min(c, this.L.N - 1 - c); return (m * 7 + (m >> 2) + this.L.seed) % 3; }

  // ---------- every frame ----------
  /** g: { S, L, st, tick, time, men, bombs, balls, lead, watch, crowd, pads, low, closed }: what there is and where, as Play has worked it out. */
  frame(dt, g) {
    this.time += dt; if (!this.made || !g.S || this.made !== g.S.n) { if (this.dome) this.dome.position.copy(this.camera.position); return this.draw(); }
    this.rise += dt; this.n = 0; this.m = 0; this.cool = g.closed ? Math.max(0, g.time - g.st.t) : 0; /* once the round is over nothing burns for ever */ this.things(dt, g); this.baubles(dt, g); this.flames(g); this.people(dt, g); this.look(dt, g); if (this.dome) this.dome.position.copy(this.camera.position); if (this.belts) this.belts.run(Math.max(0, g.tick) * BELT);
    this.blobs.count = this.n; this.blobs.instanceMatrix.needsUpdate = true; this.spots.count = this.m; this.spots.instanceMatrix.needsUpdate = this.spots.instanceColor.needsUpdate = true; this.spots.material.uniforms.t.value = this.time; this.spots.visible = this.m > 0;
    this.rings = this.rings.filter((r) => { r.t += dt; if (r.t > 0.5) { this.scene.remove(r.o); this.strip(r.o); return false; } r.o.visible = true; r.o.position.set(r.x, r.y, r.z); r.o.scale.setScalar(0.3 + r.t * r.v); r.o.material.opacity = 0.85 * (1 - r.t / 0.5); return true; });
    this.weather(dt); this.stepParticles(dt); this.draw(); this.labels(g, dt); this.placeFloaters(dt); this.adapt(dt);
  }
  put(m, k, x, y, z, s, a = 0, sy = s, b = 0) { this.m4.compose(this.a.set(x, y, z), this.q4.setFromEuler(this.e4.set(b, a, 0)), this.s4.set(s, sy, s)); m.setMatrixAt(k, this.m4); }
  blob(x, z, w, y = 0.02) { if (this.n < 64) this.put(this.blobs, this.n++, x, y, z, w, 0, 1); }
  light(x, z, w, r, gr, b) { if (this.m < 220) { this.put(this.spots, this.m, x, 0.035, z, w, 0, 1); this.spots.setColorAt(this.m++, this.ink.setRGB(r, gr, b)); } }
  /** Presents, what was in them, blocks of snow that come down. */
  things(dt, g) {
    const L = this.L, S = g.st, G = this.G, t = this.time, n = [0, 0, 0], q = GIFTS.map(() => 0); let snow = 0;
    for (let c = 0; c < L.N; c++) {
      const v = S.c[c]; if (g.hot[c] > 0.05 && v !== BOX && !S.f[c]) { const [x, z] = this.spot(c); this.light(x, z, 1, 0, g.hot[c], 0); } const due = this.when[c] - g.tick, coming = v !== WALL && due > 0 && due < WARN; if (!v && !coming) continue; const [x, z] = this.spot(c);
      if (coming) { const u = 1 - due / WARN; this.light(x, z, 0.96, 0.1 + u * 0.9, 0, 0); if (due < 26 && snow < 143) { const k = due / 26; this.put(this.snow, snow++, x, k * k * 9, z, 0.98, 0, 1.06); } }
      if (v === BOX) { const k = this.kind(c), u = (this.rise - 0.25 - Math.hypot(x, z) * 0.07) / 0.45, f = S.f[c] - this.cool; if (u <= 0 || n[k] >= 90 || (S.f[c] && f <= 0)) continue; let s = back(u), y = (1 - ease(u)) * 1.6, w = 1; if (S.f[c]) { const h = f / FIRE; s = h > 0.62 ? 1 + (1 - h) * 0.55 : (h / 0.62) ** 0.7 * 1.2; w = 0.72 + 0.4 * h; y = 0.05; } this.put(this.gifts[k], n[k]++, x, y, z, s, 0, s * w); }
      else if (v === WALL) { const a = t - this.landed[c], s = a < 0.35 ? 1 - Math.sin((a / 0.35) * Math.PI) * 0.22 : 1; if (snow < 143) this.put(this.snow, snow++, x, 0, z, 0.98 + (1 - s) * 0.3, 0, s); }
      else if (v >= ITEM) { const k = v - ITEM, bad = GIFTS[k] === 'sprouts', a = t - this.born[c], s = back(a / 0.4), y = 0.42 + Math.sin(t * 3.2 + c) * 0.05 + Math.max(0, Math.sin(Math.min(1, a / 0.5) * Math.PI)) * 0.5; if (q[k] < 40) this.put(this.goods[k], q[k]++, x, y, z, 1.12 * s, Math.sin(t * 1.7 + c * 1.3) * 0.42, 1.12 * s, 0.62); if (bad) this.light(x, z, 0.9 * s, 0.72, 0.42, 0.98); else this.light(x, z, 0.9 * s, 1, 0.84, 0.3); this.blob(x, z, 0.7 * s, 0.045); }
    }
    n.forEach((v, k) => this.full(this.gifts[k], v)); this.full(this.snow, snow); q.forEach((v, k) => this.full(this.goods[k], v)); void G;
    // A bauble that somebody who is out has thrown.
    this.air = []; for (const b of g.balls) { const u = (g.tick - b.at) / FLY; if (u < 0 || u >= 1) continue; const [x, z] = this.spot(b.c), k = this.men[b.i], p = this.perch(k && k.seat >= 0 ? k.seat : 0); this.light(x, z, 0.96, 0.2 + u * 0.8, 0, 0); this.air.push({ x: lerp(p.x, x, u), y: lerp(1, 0.1, u) + Math.sin(u * Math.PI) * 2.6, z: lerp(p.z, z, u), by: b.i, spin: u * 9 }); }
  }
  full(m, n, dye) { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; if (dye) m.instanceColor.needsUpdate = true; } }
  baubles(dt, g) {
    let a = 0, b = 0, c = 0, d = 0; const t = this.time, one = (x, y, z, s, sy, by, kind, star, hot, yaw, tip) => { const ink = this.ink.set(this.men[by] ? this.men[by].ink : 0xffffff); if (hot) ink.lerp(new T.Color(1, 0.93, 0.75), hot); const m = kind === KINDS.GIANT ? this.big : this.glass, k = kind === KINDS.GIANT ? b++ : a++; if (k >= (m === this.big ? 16 : 48) || c >= 64) return; this.put(m, k, x, y, z, s, yaw, sy, tip); m.setColorAt(k, ink); this.put(this.caps, c++, x, y, z, s, yaw, sy, tip); if (star && d < 48) this.put(this.bands, d++, x, y, z, s, yaw + t * 0.8, sy, 0); };
    for (const q of g.bombs) {
      if (this.cool > q.fuse) continue;
      const [x, z] = this.G.put(q.x, q.z), s0 = girth(q.reach, q.kind), left = Math.max(0, q.fuse - this.cool) / TPS, born = back(0.45 + q.age / 13), beat = 5 + 9 * Math.max(0, 1 - left / 1.6), w = Math.sin(t * beat * 1.6) * (0.05 + 0.05 * Math.max(0, 1 - left)), swell = left < 0.22 ? 1 + (0.22 - left) * 1.5 : 1, hot = left < 0.75 ? (0.5 + 0.5 * Math.sin(t * 34)) * (0.35 + 0.4 * (1 - left / 0.75)) : 0; q.turn = (q.roll === 1 ? q.x * 5 + q.z * 5 : 0);
      const yaw = q.roll === 1 ? facing(...this.G.way(DX[q.dir], DZ[q.dir])) : 0.5 + (q.by || 0); one(x, 0.02, z, s0 * born * swell * (1 + w * 0.6), s0 * born * swell * (1 - w), q.by, q.kind, q.star, hot, yaw, 0); this.blob(x, z, s0 * 1.35, 0.03); const tip = s0 * 1.25; if (Math.random() < dt * 46) { const c1 = Math.cos(yaw), s1 = Math.sin(yaw), u = 0.3 * s0; this.puff(x + u * c1, tip, z - u * s1, (Math.random() - 0.5) * 1.3, 0.9 + Math.random(), (Math.random() - 0.5) * 1.3, 0.22, 0.13, [0xfff2a0, 0xffb030, 0xffffff][Math.floor(Math.random() * 3)], { glow: true, g: 3 }); }
    }
    for (const q of this.air) { one(q.x, q.y, q.z, 0.44, 0.44, q.by, KINDS.SMALL, 0, 0, q.spin, q.spin * 0.7); this.blob(q.x, q.z, 0.5); }
    this.full(this.glass, Math.min(a, 48), true); this.full(this.big, Math.min(b, 16), true); this.full(this.caps, c); this.full(this.bands, d);
  }
  /** Fire on every square that burns, joined up with the squares next to it. When it only smokes it no longer hurts. */
  flames(g) {
    const L = this.L, S = g.st, m = this.fire; let n = 0; const lump = (x, y, z, r, h, seed, smoke) => { if (n >= 420) return; this.put(m, n, x, y, z, r, 0, r * 1.15); m.setColorAt(n++, this.ink.setRGB(h, seed, smoke)); };
    for (let c = 0; c < L.N; c++) {
      const f = S.f[c] - this.cool; if (!S.f[c] || f <= 0) continue; const [x, z] = this.spot(c), u = (FIRE - f) / 60, h = f / FIRE, grow = Math.min(1, 0.45 + u * 9), s = grow * (h > 0.4 ? 1 : (h / 0.4) ** 0.6), smoke = f <= BITE + 2 ? 1 : f < BITE + 8 ? (BITE + 8 - f) / 6 : 0, seed = (c * 0.137) % 1, col = c % L.W, box = S.c[c] === BOX, y = 0.3 + (1 - h) * 0.25; if (box) { lump(x, 0.62 + (1 - h) * 0.3, z, 0.3 * s, h, seed, smoke); continue; }
      lump(x, y, z, 0.43 * s, h, seed, smoke); lump(x + 0.1 * Math.sin(c), y + 0.34 * s, z + 0.1 * Math.cos(c), 0.25 * s, h * 0.9, (seed + 0.4) % 1, smoke); for (const [e, ok] of [[c + 1, col < L.W - 1], [c + L.W, c + L.W < L.N]]) if (ok && S.f[e] && !(S.c[e] === BOX)) { const [x2, z2] = this.spot(e); lump((x + x2) / 2, y * 0.95, (z + z2) / 2, 0.36 * s, Math.min(h, (S.f[e] - this.cool) / FIRE), (seed + 0.7) % 1, smoke); }
    }
    this.full(m, n, true); m.material.uniforms.t.value = this.time;
  }
  people(dt, g) {
    const t0 = this.time; let mark = 0; for (const r of this.marks) r.visible = false; const lead = this.rise;
    for (const k of this.men) {
      if (!k) continue; const m = g.men[k.i]; if (!m) { k.root.visible = false; settleMan(k); continue; } k.root.visible = true; const t = t0 + k.t0, soft = (r) => (this.fresh ? 1 : 1 - Math.exp(-dt * r)); k.joy = Math.max(0, k.joy - dt); k.talk = Math.max(0, k.talk - dt); k.sv += (-k.sq * 300 - k.sv * 16) * Math.min(0.03, dt); k.sq = clamp(k.sq + k.sv * dt, -0.4, 0.4);
      const age = m.fell ? (g.time - m.fell) / TPS : -1, [x, z] = this.G.put(m.x, m.z);
      if (m.fell && (age > OUTS / TPS || (this.fresh && age > 0.2))) { this.sit(k, m, dt, t, g); continue; }
      if (k.seat >= 0) { k.seat = -1; k.soot = false; k.x = null; }
      if (k.x === null || this.fresh) { k.x = x; k.z = z; } const px = (x - k.x) / Math.max(0.004, dt), pz = (z - k.z) / Math.max(0.004, dt), far = Math.hypot(px, pz); k.x = x; k.z = z; const go = m.dir && !m.fell ? 1 : 0, [fx, fz] = this.G.way(DX[m.d], DZ[m.d]), want = facing(fx, fz); if (k.yaw === null || this.fresh) k.yaw = want; k.yaw = turn(k.yaw, want, soft(24)); k.v = lerp(k.v, far > 0.3 && far < 20 && go ? 1 : 0, soft(18)); k.step += Math.min(far, 9) * dt * 5.4;
      let y = 0, s = 1, spin = 0; if (lead < 1.5) { const u = clamp((lead - 0.75 - k.i * 0.07) / 0.45, 0, 1); y = (1 - ease(u)) * 7; if (u >= 1 && !k.down) { k.down = true; k.sv -= 7; this.burst(x, 0.1, z, 10, 1.8, WHITE, { g: 5, size: 0.14, life: 0.4 }); } if (u <= 0) k.root.visible = false; } else k.down = true;
      if (m.hop) { const u = m.hop / HOP; y = u > 0.5 ? 0.28 - (1 - u) * 2 * 1.4 : 0.28 - u * 2 * 1.4; s = 1; }
      if (m.fell) { if (!k.soot) { k.soot = true; k.spin = 0; } const a = Math.min(1, age / 0.62); y = Math.sin(a * Math.PI) * 1.1; spin = a * Math.PI * 4; const e = clamp((age - (OUTS / TPS - 0.12)) / 0.12, 0, 1); s = 1 - e; if (Math.random() < dt * 14) this.puff(x, 1.1, z, 0, 0.7, 0, 0.7, 0.24, SOOT[Math.floor(Math.random() * 3)], { a: 0.7 }); } else k.soot = false;
      const hop = k.joy > 0 && !m.fell && g.closed ? Math.abs(Math.sin(t * 8)) * 0.3 : 0, wob = Math.abs(Math.sin(k.step)) * 0.05 * k.v; k.root.position.set(x, y + hop + wob, z); k.root.rotation.set(0, k.yaw + spin, 0); k.root.scale.setScalar(Math.max(0.001, s) * MAN); const q = k.sq; k.rock.scale.set(1 - q * 0.45, 1 + q * 0.8, 1 - q * 0.45); k.rock.rotation.set(k.v * -0.1, 0, Math.sin(k.step) * 0.09 * k.v);
      const scared = m.scare && !m.fell ? 1 : 0; k.fear = lerp(k.fear || 0, scared || (m.fell && age < 0.6) ? 1 : 0, soft(14)); pose(k, { step: k.step, v: k.v, joy: k.joy > 0 ? 1 : 0, fear: k.fear, t, look: Math.sin(t * 0.9) * 0.3 * (1 - k.v), nod: 0.3 + (1 - k.v) * 0.12 }); if (m.inv && !m.fell && Math.sin(t0 * 26) < -0.2) k.root.visible = false; settleMan(k);
      if (k.root.visible && y < 3 && !m.hop) this.blob(x, z, 0.92 * (1 - Math.min(0.6, y * 0.2)) * s, 0.04); if (m.jam && Math.random() < dt * 16) this.puff(x, 0.5, z, (Math.random() - 0.5) * 0.8, 0.8, (Math.random() - 0.5) * 0.8, 0.9, 0.3, 0x9be06a, { a: 0.6 }); if (k.v > 0.5 && this.L.key !== 'works' && Math.random() < dt * 9) this.puff(x, 0.05, z, (Math.random() - 0.5) * 0.7, 0.5, (Math.random() - 0.5) * 0.7, 0.35, 0.1, 0xffffff, { g: 3, a: 0.8 });
      if (k.own && !g.closed && !m.fell && lead > 1.2 && mark < 4) { const r = this.marks[mark++]; r.visible = true; r.position.set(x, 0.055, z); r.scale.setScalar(1.05 + Math.sin(t0 * 5) * 0.05); r.material.color.set(this.ink.set(k.ink).lerp(new T.Color(1, 1, 1), 0.55)); }
    }
  }
  /** Out: on the edge of the board, legs dangling, black around the ears for a while. */
  sit(k, m, dt, t, g) {
    if (k.seat < 0) { const taken = this.men.filter((q) => q && q !== k).map((q) => q.seat); let s = 0; while (taken.includes(s)) s++; k.seat = s; k.sat = this.fresh ? 9 : 0; const p = this.perch(s); if (!this.fresh) this.burst(p.x, p.y + 0.4, p.z, 12, 1.6, WHITE, { size: 0.24, life: 0.5, g: 1 }); } k.sat += dt; k.soot = g.time - m.fell < 7 * TPS; const p = this.perch(k.seat, this.b), q = back(Math.min(1, k.sat * 2.4)); k.root.position.set(p.x, p.y - 0.18 + (k.joy > 0 ? Math.abs(Math.sin(t * 7)) * 0.12 : 0), p.z); k.root.rotation.set(0, Math.sin(t * 0.5) * 0.1, 0); k.root.scale.setScalar(Math.max(0.001, q) * MAN); k.rock.scale.setScalar(1); k.rock.rotation.set(0, 0, Math.sin(t * 1.3) * 0.04); pose(k, { sit: 1, joy: k.joy > 0 ? 1 : 0, t, look: Math.sin(t * 0.7) * 0.5, nod: 0.25 }); settleMan(k);
  }

  // ---------- the camera ----------
  /** From how far away, and how far up or down, the whole board is just in the picture. top, low: how many pixels are taken by other things. */
  fit(top, low, el) {
    const { U, V } = this.G, tan = Math.tan((this.camera.fov * Math.PI) / 360), asp = this.camera.aspect, T1 = 1 - (2 * top) / this.h, B1 = 1 - (2 * low) / this.h, se = Math.sin(el), ce = Math.cos(el), up = (far, dz, y) => (y * ce + dz * se) / ((far + dz * ce - y * se) * tan), zt = V / 2 + 0.55, zb = -V / 2 - 0.5; let a = 6, b = 90, at = 0; const good = (far) => { let p = -V, q = V; for (let k = 0; k < 24; k++) { const m = (p + q) / 2; if (T1 - up(far, zt - m, 0.95) > up(far, zb - m, 0) + B1) q = m; else p = m; } at = (p + q) / 2; return up(far, zt - at, 0.95) <= T1 && (U / 2 + 0.42) / ((far + (zb - at) * ce) * tan * asp) <= 1; }; for (let k = 0; k < 26; k++) { const m = (a + b) / 2; if (good(m)) b = m; else a = m; } good(b); return { far: b, z: at };
  }
  look(dt, g) {
    const tall = this.w < this.h, key = `${this.w},${this.h},${g.pads},${g.crowd},${g.over},${g.under},${g.low},${this.G.U},${this.G.V},${this.made}`, el = tall ? 1.1 : 1.0; if (key !== this.fitted) { this.fitted = key; this.aim = g.pads > 1 && tall ? this.fit(g.under || g.over + 26, 112, el) : tall ? this.fit(Math.max(g.over + 26, this.h * 0.15), g.crowd ? 60 : g.low || Math.max(128, this.h * 0.2), el) : this.fit(this.h > 480 ? Math.max(84, g.over + 24) : Math.max(50, g.over + 3), this.h > 480 ? 22 : 8, el); this.fresh = true; }
    const o = ease(g.lead), low = 1 - o, e1 = lerp(0.42, el, o), far = this.aim.far * (1 + low * 0.25), sway = low * 0.6 + Math.sin(this.time * 0.3) * 0.006, z = this.aim.z * o; this.shake = Math.max(0, this.shake - dt * 2.2); const j = this.shake * this.shake * 0.22, w = this.time * 47; this.camera.position.set(Math.sin(sway) * Math.cos(e1) * far + Math.sin(w) * j, Math.sin(e1) * far + Math.sin(w * 1.3 + 1) * j, z - Math.cos(sway) * Math.cos(e1) * far); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.a.set(Math.sin(w * 1.1 + 2) * j, 0, z + Math.sin(w * 0.9) * j));
    const reach = Math.ceil(Math.max(this.G.U, this.G.V) / 2 + 2.5), sc = this.sun.shadow.camera; if (sc.right !== reach) { Object.assign(sc, { left: -reach, right: reach, top: reach, bottom: -reach }); sc.updateProjectionMatrix(); } this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.sunDir); if (this.halo) this.halo.material.uniforms.tall.value = this.h * this.ratio; this.fresh = false;
  }
  weather(dt) { for (const [x, z] of this.pipes) if (Math.random() < dt * 5) this.puff(x + (Math.random() - 0.5) * 0.3, 0.25, z + (Math.random() - 0.5) * 0.3, 0.1, 0.7, 0, 1.2, 0.16, 0xffffff, { a: 0.35, grow: 0.25 }); if (this.inside) return; this.fall += dt * 10; while (this.fall > 1) { this.fall--; this.puff((Math.random() - 0.5) * (this.G.U + 5), 5 + Math.random() * 3, (Math.random() - 0.5) * (this.G.V + 6), 0.25, -1.5, 0.1, 5, 0.06 + Math.random() * 0.05, 0xffffff, { drag: 0, a: 0.75 }); } }
  /** Names hang over people until the round has got going: after that you know them by their colour, and nothing hides the board. */
  labels(g, dt) { const show = !g.st || g.tick < 2.2 * TPS || g.closed; for (const k of this.men) { if (!k) continue; void dt; const m = g.men[k.i]; if (this.hideTags || !k.root.visible || this.rise < 1.2 || (!show && k.talk <= 0) || (g.closed && m && m.fell)) { k.tag.style.display = 'none'; continue; } k.tag.classList.toggle('mute', !show); const p = k.root.position; this.place(k.tag, p.x, p.y + 1.45, p.z); } }
}
