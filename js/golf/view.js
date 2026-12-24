// The picture of a hole: the course, the balls, and a camera behind yours.
import * as T from '../../vendor/three.min.js';
import { Scene3D, C as Col, lerp } from '../scene.js';
import { COLORS, css, makeCrown, shared } from '../models.js';
import { R, CUP, height, grad, moverAt, sailsAt, inside, pitAt } from './sim.js';
import { dice, clock, spy, makeFelt, makeMat, makeBorder, makeFixtures, makePudding, makeRavine, makeRamp, makeBauble, makeSnowball, makeMill, makeSpinner, makeTrain, makeCup, makePit, makeBeacon, makeFlag, wave, makeBall, makeBlobs, makeBelt, makeShine, makeSnow, makeScenery, drift } from './models.js';

// top, mid, low: the sky from high up to the horizon. peak: sunny and shady side of the mountains. rim, post: the borders and the posts at their corners. pool, halo: light around the lamps.
const SKY = {
  day: { sun: 0xfff1d8, sunI: 2.9, dir: [-30, 46, -18], sky: 0xdcefff, ground: 0x9fb8c8, hemi: 1.25, glow: ['#ffffff', '#fff3cf', '#d8f0ff'], top: '#2f7fd2', mid: '#7fc0ee', low: '#cbd9e6', peak: ['#f4faff', '#9dbfdf'], wood: '#7ba3b8', cloud: '#ffffff', snow: 0.16, felt: '#2fa257', rim: ['#fffaf2', '#dd2f2d'], post: 0xdd2f2d, beam: 0xfff3c4 },
  dusk: { sun: 0xffbe85, sunI: 2.8, dir: [34, 34, -14], sky: 0xf6c9dd, ground: 0x7f6f9a, hemi: 1.15, glow: ['#ffd98a', '#ff9db0', '#ffffff'], top: '#443a86', mid: '#c9769f', low: '#f7c4a0', peak: ['#f3b9a8', '#8a68a0'], wood: '#a4709a', cloud: '#ffc9b0', stars: 60, snow: 0.1, felt: '#2f9c56', rim: ['#c68648', '#8f5526'], edge: 'timber', post: 0x2f9a55, halo: 0.45, pool: [1.25, 1.02, 0.72], white: 0xfff4f2, beam: 0xffdf9a },
  night: { sun: 0xb4caff, sunI: 1.9, dir: [-26, 44, -16], sky: 0xa9bdf4, ground: 0x4c4c7c, hemi: 1.3, glow: ['#ffd23f', '#ff6b6b', '#6be3a8', '#8fc7ff'], top: '#0a1033', mid: '#22316f', low: '#5468ad', peak: ['#a9bdee', '#46589c'], wood: '#33447f', cloud: '#7488cc', stars: 420, moon: true, snow: 0.02, white: 0xd3defa, ice: ['#6aa2bf', '#8abcd2', '#b8dbe6'], felt: '#2c9c5a', rim: ['#fffaf2', '#23904c'], post: 0xdd2f2d, halo: 0.6, pool: [1.75, 1.2, 0.62], cup: 0.6, beam: 0xffe08a },
};
/** The colour that comes out as `hex` after the film look of the renderer: so that fog and sky meet without a seam. */
function haze(hex) {
  const M = (...n) => new T.Matrix3().set(...n), c = Col(hex), v = new T.Vector3(c.r, c.g, c.b).applyMatrix3(M(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert());
  const un = (y) => { const k = Math.min(0.9, Math.max(0, y)), a = 1 - 0.983729 * k, b = 0.0245786 - 0.432951 * k; return (-b + Math.sqrt(b * b + 4 * a * (0.000090537 + 0.238081 * k))) / (2 * a); };
  v.set(un(v.x), un(v.y), un(v.z)).applyMatrix3(M(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert()).multiplyScalar(0.6 / 1.12); const grey = (v.x + v.y + v.z) / 3; return new T.Color(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z)).lerp(new T.Color(grey, grey, grey), 0.25); // a little paler, or hills halfway turn out too bright
}
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const turned = (a, b, k) => { let d = b - a; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return a + d * k; };
const PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0];

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 30, near: 0.5, far: 260, fov: [62, 50] });
    this.kit = new Map(); this.leaders = new Set(); this.course = null; this.stage = new T.Group(); this.scene.add(this.stage, this.sun.target);
    this.heading = 0; this.turnBy = 0; this.zoom = 1; this.at = new T.Vector3(); this.eye = new T.Vector3(0, 12, -14); this.dir = 0; this.tour = 0; this.wide = 0; this.shape = 0; this.shown = CUP; this.rings = []; this.flakes = 0;
    this.buildArrow(); this.blobs = makeBlobs(12); this.scene.add(this.blobs);
  }
  soil(x, z) { return this.course ? (inside(this.course.outline, x, z) ? height(this.course, x, z) : drift(this.course, x, z)) : 0; }
  buildArrow() {
    const flat = (pts) => new T.ShapeGeometry(new T.Shape(pts.map(([x, z]) => new T.Vector2(x, z)))).rotateX(Math.PI / 2), mat = (c) => new T.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    this.arrow = new T.Group(); this.arrow.visible = false; this.scene.add(this.arrow);
    this.arrowIn = mat(0x44dd66); const white = mat(0xffffff), box = (w) => flat([[-w, 0], [w, 0], [w, 1], [-w, 1]]), tip = (w, a, b) => flat([[-w, a], [w, a], [0, b]]);
    const add = (g, m, o) => { const e = new T.Mesh(g, m); e.renderOrder = o; e.position.y = 0.02 * o; this.arrow.add(e); return e; };
    this.shafts = [add(box(0.34), white, 6), add(box(0.22), this.arrowIn, 7)]; this.tips = [add(tip(1.02, -0.12, 1.62), white, 6), add(tip(0.78, 0.02, 1.36), this.arrowIn, 7)];
    this.trail = new T.InstancedMesh(new T.SphereGeometry(0.17, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }), 70); this.trail.renderOrder = 8; this.trail.frustumCulled = false; this.trail.count = 0; this.scene.add(this.trail);
    this.ghostRing = new T.Mesh(new T.RingGeometry(0.33, 0.44, 32).rotateX(-Math.PI / 2), mat(0xffffff)); this.ghostRing.material.depthTest = true; this.ghostRing.renderOrder = 6; this.ghostRing.visible = false; this.scene.add(this.ghostRing);
  }

  // ---------- a new hole ----------
  /** The sky, painted on the inside of a dome that comes along with the camera: from straight up to a little below the horizon. */
  backdrop(t) {
    const W = 2048, L = 768, deg = L / 100, H0 = 90 * deg, c = document.createElement('canvas'), rnd = dice(77); c.width = W; c.height = L; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, H0);
    for (const [at, col] of [[0, t.top], [0.45, t.top], [0.78, t.mid], [0.97, t.low], [1, t.low]]) gr.addColorStop(at, col); g.fillStyle = gr; g.fillRect(0, 0, W, L);
    const around = (x, f) => { for (const o of [-W, 0, W]) { g.save(); g.translate(x + o, 0); f(); g.restore(); } }, spot = (x, y, r, col, a, flat = 1) => around(x, () => { g.translate(0, y); g.scale(1, flat); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); });
    for (let k = 0; k < (t.stars || 0); k++) { const y = Math.pow(rnd(), 0.7) * 560, r = 0.7 + rnd() * rnd() * 2.4; g.globalAlpha = (0.35 + rnd() * 0.65) * (1 - y / 620); g.fillStyle = rnd() < 0.8 ? '#ffffff' : '#ffe2b0'; g.beginPath(); g.arc(rnd() * W, y, r, 0, 7); g.fill(); }
    if (t.moon) { const x = 640, y = 420; spot(x, y, 190, '#b8c8ff', 0.5); g.globalAlpha = 1; around(x, () => { g.fillStyle = '#fff8e2'; g.beginPath(); g.arc(0, y, 32, 0, 7); g.fill(); g.fillStyle = 'rgba(196,186,160,.4)'; for (const [a, b, q] of [[-9, -8, 8], [10, 6, 6], [-3, 13, 5], [13, -12, 4]]) { g.beginPath(); g.arc(a, y + b, q, 0, 7); g.fill(); } }); for (let k = 0; k < 90; k++) { const x = 1000 + k * 9, y = 400 + Math.sin(k * 0.09) * 46 + Math.sin(k * 0.23) * 14; g.globalAlpha = 0.1 * Math.sin((k / 90) * Math.PI) * (0.6 + 0.4 * Math.sin(k * 0.7)); const q = g.createLinearGradient(0, y - 130, 0, y); q.addColorStop(0, '#5fffc800'); q.addColorStop(0.7, '#5fffc8'); q.addColorStop(1, '#5fffc800'); g.fillStyle = q; g.fillRect(x, y - 130, 26, 130); } }
    else spot(t.edge ? 512 : 1320, t.edge ? 640 : 470, t.edge ? 460 : 300, t.edge ? '#ffe9b8' : '#fffbe8', 0.75); // glow of the sun
    for (let k = 0; k < 15; k++) { const x = (k / 15) * W + rnd() * 90, y = 400 + rnd() * 170, w = 60 + rnd() * 110; for (let j = 0; j < 9; j++) spot(x + (rnd() - 0.5) * w * 2, y + (rnd() - 0.5) * 14 - Math.abs(4 - j) * -2, w * (0.35 + rnd() * 0.4), t.cloud, t.moon ? 0.12 : 0.3, 0.42); }
    // Two ranges of mountains with snow on them, the far one lost in the haze, and woods at their feet.
    const mix = (a, b, k) => '#' + Col(a).lerp(Col(b), k).getHexString();
    for (const [n, high, dim, base] of [[17, 104, 0.62, H0 + 6], [23, 66, 0.3, H0 + 10]]) for (let k = 0; k < n; k++) {
      const x = ((k + rnd() * 0.7) / n) * W, h = high * (0.55 + rnd() * 0.6), w = h * (1.25 + rnd() * 0.7), sun = mix(t.peak[0], t.low, dim), shade = mix(t.peak[1], t.low, dim), zig = Array.from({ length: 5 }, () => rnd() - 0.5), rock = Array.from({ length: 4 }, () => rnd());
      around(x, () => { g.globalAlpha = 1; g.fillStyle = shade; g.beginPath(); g.moveTo(-w, base); g.lineTo(-w * 0.52, base - h * 0.42); g.lineTo(-w * 0.4, base - h * 0.5); g.lineTo(0, base - h); g.lineTo(w * 0.34, base - h * 0.6); g.lineTo(w * 0.5, base - h * 0.52); g.lineTo(w, base); g.fill();
        g.fillStyle = sun; g.beginPath(); g.moveTo(0, base - h); zig.forEach((q, j) => g.lineTo(w * (0.05 + q * 0.26) + w * 0.03 * j, base - h * (0.82 - j * 0.2))); g.lineTo(-w, base); g.lineTo(-w * 0.52, base - h * 0.42); g.lineTo(-w * 0.4, base - h * 0.5); g.fill();
        g.fillStyle = shade; g.globalAlpha = 0.55; rock.forEach((q, j) => { const a = -w * (0.12 + 0.17 * j), b = base - h * (0.72 - 0.16 * j - q * 0.08); g.beginPath(); g.moveTo(a, b); g.lineTo(a - w * 0.05, b + h * 0.2); g.lineTo(a + w * 0.045, b + h * 0.13); g.fill(); }); });
    }
    g.globalAlpha = 1; for (const [a, high, step] of [[0.62, 17, 13], [0.42, 12, 9]]) { g.fillStyle = mix(t.wood, t.low, a); for (let x = 0; x < W; x += step * (0.6 + rnd() * 0.8)) { const h = high * (0.6 + rnd() * 0.8) * (0.8 + 0.35 * Math.sin(x * 0.0123)); around(x, () => { g.beginPath(); g.moveTo(-h * 0.36, H0 + 6); g.lineTo(0, H0 + 1 - h); g.lineTo(h * 0.36, H0 + 6); g.fill(); }); } }
    const fade = g.createLinearGradient(0, H0 - 34, 0, H0 + 12); fade.addColorStop(0, t.low + '00'); fade.addColorStop(1, t.low); g.fillStyle = fade; g.fillRect(0, H0 - 34, W, L);
    const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.wrapS = T.RepeatWrapping; map.generateMipmaps = false; map.minFilter = T.LinearFilter;
    if (!this.dome) { this.dome = new T.Mesh(new T.SphereGeometry(200, 48, 20, 0, Math.PI * 2, 0, (100 / 180) * Math.PI), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false, depthWrite: false, depthTest: false })); this.dome.renderOrder = -9; this.dome.frustumCulled = false; this.scene.add(this.dome); }
    if (this.dome.material.map) this.dome.material.map.dispose(); this.dome.material.map = map; this.dome.material.needsUpdate = true; this.scene.background = Col(t.low); this.scene.fog = new T.Fog(haze(t.low), 42, 165);
  }
  setHole(C, players, shared) {
    this.course = C; this.whole = false; this.clearFloaters(); this.strip(this.stage); this.stage.clear();
    const look = SKY[C.sky] || SKY.day; if (this.sky !== look) { this.mood(look); this.sky = look; } this.sunDir = new T.Vector3(...look.dir).multiplyScalar(1.3);
    const add = (o) => { if (o) this.stage.add(o); return o; };
    const around = add(makeScenery(C, look)); add(makeSnow(C, look, around.userData.lamps)); add(makeFelt(C, look)); add(makeMat(C)); add(makeBorder(C, look)); add(makeFixtures(C, look)); for (const p of C.pipes) add(makePit(C, p, look)); for (const p of C.pits) add(makeRavine(C, p)); for (const r of C.ramps) add(makeRamp(C, r));
    this.belts = C.patches.filter((p) => p.k === 'push').map((p) => ({ p, m: add(makeBelt(C, p)) }));
    for (const p of C.patches) if (p.k === 'ice' || p.k === 'water') add(makeShine(C, p));
    this.puds = C.posts.filter((p) => p.look === 'pudding').map((p) => { const m = add(makePudding(p, height(C, p.x, p.z))); return { p, m, t: 9 }; });
    this.mills = C.gates.map((g) => { const m = makeMill(g, 3); add(m.root); return { g, ...m }; });
    this.moving = C.movers.map((m) => { if (m.k === 'spin') { const o = add(makeSpinner(m)); o.position.set(m.x, height(C, m.x, m.z), m.z); return { m, o }; } if (m.k === 'swing') { const o = makeBauble(PARTY[[1, 5, 4][C.movers.indexOf(m) % 3]]); add(o.root); return { m, o: o.root, ...o }; } if (m.look === 'snowball') { const o = add(makeSnowball()); return { m, o, x: null }; } const { train, rails } = makeTrain(C, m); add(rails); add(train); return { m, o: train }; });
    const [hx, hz] = C.hole, hy = height(C, hx, hz), [gx, gz] = grad(C, hx, hz);
    this.cup = add(makeCup(look)); this.cup.position.set(hx, hy + 0.02, hz); this.cup.rotation.set(-Math.atan(gz), 0, Math.atan(gx)); this.shown = CUP;
    this.beacon = makeBeacon(look); add(this.beacon.root); this.beacon.root.position.set(hx, hy + 0.06, hz); this.beacon.on = 0;
    this.flag = makeFlag(); add(this.flag.root); this.flag.root.position.set(hx, hy, hz); this.flagUp = 0;
    this.setPlayers(players, shared); this.rings = [];
    this.tour = 0; this.wide = 0; this.turnBy = 0; this.zoom = 1; this.fresh = this.whole = true;
  }
  strip(o) { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material !== shared && !m.material.userData.keep) this.retire(m.material); }); }
  /** Throws a material away, unless it is the last one with its shader: the next hole wants that again, and compiling it anew would freeze the picture for a moment. */
  retire(m) {
    const seen = this.r.properties.get(m), last = seen.currentProgram && seen.currentProgram.usedTimes === 1, map = m.map;
    if (map) { map.dispose(); if (last) { m.map = null; for (const u of Object.values(seen.uniforms || {})) if (u && u.value === map) u.value = null; } }
    if (!last) m.dispose();
  }
  setPlayers(players, shared) {
    for (const k of this.kit.values()) { this.scene.remove(k.root); this.strip(k.root); k.tag.remove(); }
    this.kit.clear();
    players.forEach((p, i) => {
      const k = makeBall(p), tag = document.createElement('div'), name = document.createElement('b'), em = document.createElement('em'); tag.className = 'tag gf-tag'; tag.style.setProperty('--c', css(COLORS[p.color % 8].hex)); name.textContent = p.name; tag.append(name, em); this.tagBox.append(tag);
      if (this.leaders.has(p.id)) { const c = makeCrown(); c.scale.setScalar(0.3); c.position.y = 1.25; k.root.add(c); }
      this.scene.add(k.root); this.kit.set(p.id, Object.assign(k, { tag, em, i, n: players.length, own: !shared, ox: 0, oz: 0, x: null, z: null, sunk: 0, y: 0 }));
    });
  }

  // ---------- things Play asks for ----------
  /** Look this way, from behind the ball. */
  face(yaw) { this.heading = yaw; this.turnBy = 0; }
  /** A finger turns the view: it follows at once. */
  swing(by) { this.turnBy += by; this.led = 0.25; }
  /** Where on the screen a ball at this place is, and how big: { x, y, r }. Nothing if it cannot be seen. */
  spot(x, z) {
    const y = height(this.course, x, z) + R, v = (this.v3 || (this.v3 = new T.Vector3())).set(x, y, z), d = v.distanceTo(this.camera.position); v.project(this.camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null;
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h, r: ((R / d) * this.h) / 2 / Math.tan((this.camera.fov * Math.PI) / 360) };
  }
  /** Which way is "away from you" on the screen? */
  get yaw() { return this.heading + this.turnBy; }
  say(id, face) { const k = this.kit.get(id); if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); }
  hitAt(x, z, v, kind) {
    const y = this.soil(x, z); let near = null, best = 9; // the ball that did it gets a little squeeze and a hop
    for (const k of this.kit.values()) if (k.x !== null) { const d = Math.hypot(k.x - x, k.z - z); if (d < best && k.root.visible) { best = d; near = k; } }
    if (near && best < 3) { const f = kind === 'bump' ? 1 : Math.min(1, (v - 2.5) / 9); if (f > 0) { near.hit = 0; near.hard = f; } }
    if (kind === 'bump') { const p = this.puds.find((q) => q.p.x === x && q.p.z === z); if (p) p.t = 0; this.burst(x, y + 1.4, z, 16, 3.4, [0xffffff, 0xfff6e6, 0x5a3018], { g: 9, up: 1.5, size: 0.26, life: 0.7 }); } else if (v > 5) this.burst(x, y + 0.4, z, Math.min(10, v), 2.4, [0xffffff, 0xeaf4ff], { g: 9, size: 0.24, life: 0.5 });
  }
  /** A ball that comes down after a flight. */
  thump(x, z, v) { const y = this.soil(x, z); this.burst(x, y + 0.15, z, Math.min(14, 3 + v * 1.4), Math.min(4, 1 + v * 0.35), [0xffffff, 0xd9f5dc], { g: 9, up: 1, size: 0.22, life: 0.45 }); if (v > 3.5) this.rings.push({ x, z, y, t: 0.05, v: 1.6, o: this.ring() }); }
  /** A ball that is gone for good. */
  abyss(x, z) { const y = this.soil(x, z); this.burst(x, y - 1.2, z, 22, 2.2, [0xffffff, 0xcfe6ff, 0x9cc4ee], { g: 2, up: 5, size: 0.5, life: 0.9 }); }
  splash(x, z) { this.burst(x, 0.2, z, 40, 5, [0xffffff, 0x9fdcff, 0x5fb8e8], { g: 16, up: 6, size: 0.34, life: 1 }); this.burst(x, 0.3, z, 12, 1.4, [0xffffff, 0xd8f2ff], { g: 15, up: 9, size: 0.5, life: 1.1 }); for (const t of [0, -0.22, -0.44]) this.rings.push({ x, z, t, o: this.ring() }); }
  ring(color = 0xffffff) { const o = new T.Mesh(new T.RingGeometry(0.84, 1, 40).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); o.visible = false; o.renderOrder = 3; this.stage.add(o); return o; }
  smoke(x, z) { this.burst(x, this.soil(x, z) + 0.5, z, 12, 2, [0xdddddd, 0xffffff], { up: 2.5, size: 0.7, life: 1, g: -1 }); }
  cheer(big) {
    const [x, z] = this.course.hole, y = this.soil(x, z);
    this.burst(x, y + 0.6, z, big ? 120 : 44, big ? 9 : 5, PARTY, { g: 9, up: big ? 9 : 6, size: big ? 0.36 : 0.28, life: big ? 2 : 1.4 });
    this.burst(x, y + 0.3, z, big ? 40 : 18, 2.2, [0xffe28a, 0xfff6d8], { up: 3.4, size: 0.26, life: 1.5, glow: true }); this.jolt = 1; // stars from the cup, and the flag jumps for joy
    for (const t of big ? [0, -0.18, -0.36] : [0, -0.2]) this.rings.push({ x, z, y, t, v: big ? 4.4 : 2.8, o: this.ring(t ? 0xffffff : 0xffd76a) });
    if (big) for (let k = 0; k < 5; k++) setTimeout(() => { if (!this.course) return; const a = k * 2.4, fx = x + Math.cos(a) * 5, fz = z + Math.sin(a) * 4, fy = y + 7 + (k % 3) * 1.5; this.fireball(fx, fy, fz, 1.6, PARTY[k]); this.burst(fx, fy, fz, 46, 8, [PARTY[k], 0xffffff], { g: 5, size: 0.4, life: 1.3, glow: true }); }, 250 + k * 330);
  }

  // ---------- every frame ----------
  /** g: { balls, tick, turn, aim, trail, whole, tour, dim } */
  frame(dt, g) {
    this.time += dt; if (!this.course) return this.draw();
    this.toys(dt, g.tick); this.rollBalls(dt, g); this.aimAt(g); this.look(dt, g);
    this.snowfall(dt); this.stepParticles(dt); this.draw(); this.labels(g); this.placeFloaters(dt); this.adapt(dt);
  }
  toys(dt, tick) {
    clock.value = this.time % 600; this.dome.position.copy(this.camera.position);
    for (const { p, m } of this.belts) m.material.map.offset.y = -((this.time * p.a * 0.12) % 1);
    for (const m of this.mills) m.sails.rotation.z = (-sailsAt(m.g, tick) * Math.PI) / 180;
    for (const m of this.mills) { const o = m.glass, k = this.wide < 0.5 && this.at.z > m.g.az - 1.5 && this.camera.position.z < m.g.az && Math.abs(this.at.x) < 12 ? 0.22 : 1; o.opacity = lerp(o.opacity, k, 1 - Math.exp(-dt * 8)); const thin = o.opacity < 0.98; if (o.transparent !== thin) { o.transparent = thin; o.depthWrite = !thin; o.needsUpdate = true; } }
    for (const q of this.moving) {
      const { m, o } = q, a = moverAt(m, tick); if (m.k === 'spin') o.rotation.y = (-a.a * Math.PI) / 180;
      else if (m.k === 'swing') { const y = height(this.course, m.x, m.z) + 1.24 + 0.014 * (a.x - m.x) * (a.x - m.x), top = height(this.course, m.x, m.z) + 6.95, dx = m.x - a.x, dy = top - y, lean = Math.atan2(-dx, dy); q.ball.position.set(a.x, y, m.z); q.ball.rotation.set(0, Math.sin(this.time * 0.4 + m.z) * 0.6, lean, 'ZYX'); q.rope.position.set(a.x + Math.sin(-lean) * 1.6, y + Math.cos(lean) * 1.6, m.z); q.rope.rotation.z = lean; q.rope.scale.y = Math.max(0.1, Math.hypot(dx, dy) - 1.6); }
      else if (m.look === 'snowball') { const d = q.x === null ? 0 : a.x - q.x; q.x = a.x; o.position.set(a.x, height(this.course, a.x, a.z) + 1.28, a.z); o.quaternion.premultiply((this.q1 || (this.q1 = new T.Quaternion())).setFromAxisAngle((this.v1 || (this.v1 = new T.Vector3())).set(0, 0, -Math.sign(d) || 1), Math.abs(d) / 1.28)); if (Math.abs(d) > 0.01 && Math.random() < dt * 22) this.puff(a.x - Math.sign(d) * 0.9, o.position.y - 1.1, a.z + (Math.random() - 0.5) * 1.6, -Math.sign(d) * 1.5, 2, (Math.random() - 0.5) * 2, 0.6, 0.28, 0xffffff, { g: 8 }); }
      else { o.position.set(a.x, Math.abs(Math.sin(this.time * 9)) * 0.03, a.z); if (Math.abs(a.x) < 12 && Math.random() < dt * 9) this.puff(a.x + 3.7, 2.7, a.z, 0, 2, 0, 1.2, 0.5, 0xeeeeee, { grow: 0.8, a: 0.6 }); }
    }
    this.weather(dt);
    for (const p of this.puds) { p.t += dt; const s = p.t < 0.6 ? Math.sin(p.t * 26) * 0.3 * (1 - p.t / 0.6) : 0; p.m.scale.set(p.p.r * (1 + s), p.p.r * (1 - s), p.p.r * (1 + s)); }
    for (const p of this.course.pipes) if (Math.random() < dt * 2.5) this.puff(p.in[0], this.soil(...p.in) + 0.3, p.in[1], 0, 1.4, 0, 1.6, 0.4, 0xffffff, { grow: 0.5, a: 0.4 });
    this.rings = this.rings.filter((r) => { r.t += dt; if (r.t > 1.4) { this.stage.remove(r.o); this.strip(r.o); return false; } if (r.t < 0) return true; r.o.visible = true; r.o.position.set(r.x, (r.y || 0) + 0.06, r.z); r.o.scale.setScalar(0.4 + r.t * (r.v || 2.2)); r.o.material.opacity = 0.8 * (1 - r.t / 1.4); return true; });
    wave(this.flag, this.time);
    // From far away a shaft of light shows where the hole is.
    const h = this.beacon, d = Math.hypot(this.camera.position.x - h.root.position.x, this.camera.position.z - h.root.position.z), far = this.wide > 0.5 ? 0.8 : ease((d - 15) / 9); h.on = lerp(h.on, far, 1 - Math.exp(-dt * 4)); h.root.visible = h.on > 0.02;
    if (h.root.visible) { const t = (this.time * 0.55) % 1; h.beam.material.opacity = h.on * (0.75 + 0.25 * Math.sin(this.time * 2)) * (1 - this.wide * 0.7); h.ring.scale.setScalar(CUP * (1.2 + t * 2.1)); h.ring.material.opacity = h.on * (1 - t) * Math.min(1, t * 6); if (Math.random() < dt * 5 * h.on) this.puff(h.root.position.x + (Math.random() - 0.5) * 1.6, h.root.position.y + 0.4, h.root.position.z + (Math.random() - 0.5) * 1.6, 0, 1.3, 0, 1.6, 0.16, 0xffe9a0, { glow: true, drag: 0 }); }
  }
  /** The north wind, and the smoke of a volcano. */
  weather(dt) {
    const C = this.course; for (const p of C.patches) if (p.k === 'wind') for (let n = dt * 46; n > 0; n--) if (Math.random() < n) { const zs = p.poly.map((q) => q[1]), z = Math.min(...zs) + Math.random() * (Math.max(...zs) - Math.min(...zs)), [dx, dz] = p.dir, x = (dx > 0 ? C.box.x0 - 1 : C.box.x1 + 1) + dx * Math.random() * 5; this.puff(x, height(C, 0, z) + 0.4 + Math.random() * 1.8, z, dx * (9 + Math.random() * 5), -0.2, dz * 9 + (Math.random() - 0.5), 0.95, 0.1 + Math.random() * 0.2, 0xffffff, { drag: 0.4, a: 0.75 }); }
    if (C.lava && Math.random() < dt * 7) { const [x, z, r] = C.lava, y = height(C, x + r * 0.5, z); this.puff(x + (Math.random() - 0.5) * r, y + 0.2, z + (Math.random() - 0.5) * r, 0.3, 1.8, 0, 2.6, 0.55, 0xd8d0dc, { grow: 0.9, a: 0.35 }); if (Math.random() < 0.4) this.puff(x + (Math.random() - 0.5) * r, y + 0.1, z + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 2, 4.5, (Math.random() - 0.5) * 2, 1, 0.13, 0xff9a3a, { g: 7, glow: true }); }
  }
  rollBalls(dt, g) {
    let nearest = 99, shade = 0; const [hx, hz] = this.course.hole;
    for (const [id, k] of this.kit) {
      const b = g.balls.get(id); if (!b) { k.root.visible = false; continue; }
      const wait = !b.n && !b.roll && g.turn !== id, row = Math.floor(k.i / 5), inRow = Math.min(5, k.n - row * 5), home = wait ? [this.course.tee[0] + (k.i % 5 - (inRow - 1) / 2) * 0.94, this.course.tee[1] - 1.55 - row * 0.8] : [b.x, b.z];
      if (k.x === null) { k.x = home[0]; k.z = home[1]; }
      // Small differences and changes of place are smoothed out; a roll is shown exactly.
      const jump = Math.hypot(home[0] - k.px, home[1] - k.pz); if (k.px !== undefined && jump > (b.roll ? 1.2 : 0.02) && !b.in && !b.gone) { k.ox += k.px - home[0]; k.oz += k.pz - home[1]; } k.px = home[0]; k.pz = home[1];
      const f = Math.exp(-dt * 9); k.ox *= f; k.oz *= f; if (Math.abs(k.ox) + Math.abs(k.oz) < 0.004) k.ox = k.oz = 0;
      const x = home[0] + k.ox, z = home[1] + k.oz, dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz); k.x = x; k.z = z;
      const felt = height(this.course, x, z), up = b.roll && (b.air || b.loop), turn = b.roll && b.loop ? (b.loop.a * Math.PI) / 180 : 0; let y = (up ? b.y : felt) + R * (turn ? Math.cos(turn) : 1);
      for (const m of this.course.movers) { const a = moverAt(m, g.tick), ex = a.bx - a.ax, ez = a.bz - a.az, t = Math.max(0, Math.min(1, ((x - a.ax) * ex + (z - a.az) * ez) / (ex * ex + ez * ez))), q = Math.hypot(x - a.ax - ex * t, z - a.az - ez * t); if (!up && q < m.r + 0.12) y += m.k === 'spin' ? 0.7 : m.k === 'swing' ? 2.3 : 1.9; } // caught lying in the way? Then it rides on top for a moment
      k.y = b.roll ? y : lerp(k.y || y, y, 1 - Math.exp(-dt * 16));
      if (b.in) k.sunk = Math.min(1, k.sunk + dt * 3.2); else k.sunk = 0;
      if (k.hit !== undefined) { k.hit += dt; if (k.hit > 0.6) k.hit = undefined; }
      const t = k.hit, long = 0.16 + 0.16 * (k.hard || 0), hop = t === undefined ? 0 : Math.max(0, 1.1 * k.hard * (t / long) * (1 - t / long)), sq = t === undefined ? 0 : 0.3 * k.hard * Math.cos(t * 24) * Math.exp(-t * 7), big = 1 + this.wide * 1.1;
      k.root.position.set(x, k.y - k.sunk * k.sunk * 1.7 + this.wide * R * 1.1 + hop - sq * R * 0.6, z - (turn ? Math.sin(turn) * R : 0)); k.fly = Math.max(0, y - felt - R); k.root.scale.set(big * (1 + sq * 0.5), big * (1 - sq), big * (1 + sq * 0.5)); k.root.visible = !b.gone && k.sunk < 1 && !(b.pipe && b.roll);
      if (k.root.visible && !k.sunk && shade < 12) { const over = pitAt(this.course, x, z), w = over || turn ? 0.001 : (R * big * (3.1 + hop * 3)) / (1 + k.fly * 0.35), [gx, gz] = grad(this.course, x, z); this.blobs.setMatrixAt(shade++, (this.m2 = this.m2 || new T.Matrix4()).compose((this.v3 = this.v3 || new T.Vector3()).set(x, felt + 0.03, z), (this.q2 = this.q2 || new T.Quaternion()).setFromEuler((this.e2 = this.e2 || new T.Euler()).set(-Math.atan(gz), 0, Math.atan(gx))), (this.v4 = this.v4 || new T.Vector3()).set(w, 1, w))); }
      if (d > 0.0004) { k.roll.quaternion.premultiply(this.q1 = (this.q1 || new T.Quaternion()).setFromAxisAngle((this.v1 = this.v1 || new T.Vector3()).set(dz / d, 0, -dx / d), d / R)); }
      const v = dt > 0 ? Math.min(1, d / dt / 14) : 0; k.lean = lerp(k.lean || 0, v, 0.2); if (d > 0.002) k.way = Math.atan2(dx, dz);
      k.hat.position.set(-Math.sin(k.way || 0) * k.lean * 0.12, R * 0.8, -Math.cos(k.way || 0) * k.lean * 0.12); k.hat.rotation.set(-Math.cos(k.way || 0) * k.lean * 0.45, this.yaw, Math.sin(k.way || 0) * k.lean * 0.45, 'YXZ');
      if (b.roll) { nearest = Math.min(nearest, Math.hypot(hx - x, hz - z)); if (!up && this.course.patches.length && d > 0.03 && Math.random() < 0.7) { const p = this.course.patches.filter((q) => (q.r ? Math.hypot(q.x - x, q.z - z) < q.r : inside(q.poly, x, z))).pop(), wild = () => (Math.random() - 0.5) * 3; if (p && p.k === 'snow') { this.puff(x, y - 0.2, z, wild(), 2.6, wild(), 0.55, 0.3, 0xffffff, { g: 9 }); this.puff(x, y - 0.2, z, wild(), 1.4, wild(), 0.8, 0.2, 0xdfeaff, { g: 6 }); } else if (p && p.k === 'ice') this.puff(x, y - 0.25, z, wild() * 0.5, 0.9, wild() * 0.5, 0.5, 0.14, 0xe8faff, { g: 3, glow: true }); } }
      else if (g.turn === id) nearest = Math.min(nearest, Math.hypot(hx - x, hz - z));
    }
    this.blobs.count = shade; this.blobs.instanceMatrix.needsUpdate = true; this.jolt = Math.max(0, (this.jolt || 0) - dt * 0.9);
    // The flag makes way for a ball that comes near.
    this.flagUp = lerp(this.flagUp, nearest < 2.6 ? 1 : 0, 1 - Math.exp(-dt * 7)); this.flag.root.position.y = height(this.course, hx, hz) + this.flagUp * 2.6 + Math.abs(Math.sin(this.time * 11)) * this.jolt * 0.7; this.flag.root.rotation.z = Math.sin(this.time * 9) * this.jolt * 0.12;
    this.shown = lerp(this.shown, g.cup || CUP, 1 - Math.exp(-dt * 5)); this.cup.scale.setScalar(this.shown / CUP);
  }
  aimAt(g) {
    const b = g.turn && g.balls.get(g.turn), a = g.aim; this.arrow.visible = !!(a && b);
    this.ghostRing.visible = !!(b && !b.roll && !b.done && !a && !g.whole && g.turn && this.tour >= 1);
    if (this.ghostRing.visible) { const [gx, gz] = grad(this.course, b.x, b.z); this.ghostRing.position.set(b.x, height(this.course, b.x, b.z) + 0.06, b.z); this.ghostRing.rotation.set(-Math.atan(gz), 0, Math.atan(gx)); this.ghostRing.scale.setScalar(1.7 + Math.sin(this.time * 4) * 0.25); this.ghostRing.material.opacity = 0.75; }
    const n = a && g.trail ? Math.min(70, g.trail.length) : 0; this.trail.count = n;
    for (let k = 0; k < n; k++) { const [x, z, y] = g.trail[k], s = k === n - 1 ? 2 : 1; this.trail.setMatrixAt(k, (this.m1 = this.m1 || new T.Matrix4()).makeScale(s, s, s).setPosition(x, (y === undefined ? height(this.course, x, z) : y) + 0.3, z)); }
    if (n) this.trail.instanceMatrix.needsUpdate = true; // the last, bigger dot is where the ball stops
    if (!this.arrow.visible) return;
    const L = 1.6 + a.pull * (n ? 3 : 6.5), y0 = height(this.course, b.x, b.z), tx = b.x + Math.sin(a.yaw) * (L + 1), tz = b.z + Math.cos(a.yaw) * (L + 1), y1 = inside(this.course.outline, tx, tz) ? height(this.course, tx, tz) : y0;
    this.arrow.position.set(b.x, y0 + 0.12, b.z); this.arrow.rotation.set(-Math.atan2(y1 - y0, L + 1), a.yaw, 0, 'YXZ');
    for (const s of this.shafts) { s.scale.z = L - 0.95; s.position.z = 0.95; } for (const t of this.tips) t.position.z = L - 0.05;
    this.arrowIn.color.set(a.pull < 0.5 ? 0x3fd36b : 0xffd23f).lerp(Col(a.pull < 0.5 ? 0xffd23f : 0xf0352b), a.pull < 0.5 ? a.pull * 2 : (a.pull - 0.5) * 2);
  }
  /** Where the camera is: behind the ball, over the whole hole, or on tour from the flag to the tee. */
  look(dt, g) {
    const C = this.course, up = this.w < this.h, b = g.balls.get(g.turn) || g.balls.get(g.watch), p = C.box, tan = Math.tan((this.camera.fov * Math.PI) / 360), V = (x, y, z) => new T.Vector3(x, y, z);
    this.wide = lerp(this.wide, g.whole || !b ? 1 : 0, 1 - Math.exp(-dt * 5)); if (this.wide < 0.002) this.wide = 0; if (this.wide > 0.998) this.wide = 1;
    // Behind the ball.
    if (b) { const y = height(C, b.x, b.z) + (b.roll && b.air ? Math.max(-0.6, Math.min(2, (b.y - height(C, b.x, b.z)) * 0.6)) : 0), k = b.roll ? 1 - Math.exp(-dt * 7) : 1 - Math.exp(-dt * 6); if (this.fresh) this.at.set(b.x, y, b.z); else if (!b.in && !b.pipe) this.at.lerp(this.v2 = (this.v2 || V()).set(b.x, y, b.z), k); this.shape = lerp(this.shape, b.roll ? 1 : 0, 1 - Math.exp(-dt * 2)); }
    spy.value.set(this.at.x, this.at.y + R, this.at.z, b ? 1 - this.wide : 0);
    this.dir = this.fresh ? this.yaw : turned(this.dir, this.yaw, 1 - Math.exp(-dt * (this.led > 0 ? 30 : g.aim ? 12 : 4.5))); this.led = Math.max(0, (this.led || 0) - dt);
    const back = (up ? 10.5 : 9.5) * this.zoom * (1 + this.shape * 0.12), high = (up ? 8.6 : 6) * this.zoom * (1 + this.shape * 0.2), front = up ? 5.6 : 4.8, s = Math.sin(this.dir), c = Math.cos(this.dir);
    const eye = V(this.at.x - s * back, this.at.y + high, this.at.z - c * back), to = V(this.at.x + s * front, this.at.y, this.at.z + c * front);
    // The whole hole: long ways up on an upright screen, sideways on a wide one.
    const w = p.x1 - p.x0 + 3, l = p.z1 - p.z0 + 3, across = !up && l > w * 1.05, a = across ? 1.12 : 1.02, sx = across ? l : w, sz = across ? w : l, asp = this.camera.aspect, need = Math.max(sx / (2 * tan * asp), (sz * Math.sin(a)) / (2 * tan) + (sz * Math.cos(a)) / 2) * (up ? 1.2 : 1.24), mid = V((p.x0 + p.x1) / 2, height(C, 0, (p.z0 + p.z1) / 2) * 0.5, (p.z0 + p.z1) / 2);
    const far = across ? V(mid.x + Math.cos(a) * need, mid.y + Math.sin(a) * need, mid.z) : V(mid.x, mid.y + Math.sin(a) * need, mid.z - Math.cos(a) * need);
    if (this.wide) { eye.lerp(far, this.wide); to.lerp(mid, this.wide); }
    // The tour: a look at the flag first.
    if (g.tour && this.tour < 1) {
      this.tour = Math.min(1, this.tour + dt / 3.4); const t = ease((this.tour - 0.24) / 0.76), [hx, hz] = C.hole, hy = height(C, hx, hz), from = V(hx + (up ? 5 : 8), hy + 6.5, hz - 9), arc = Math.sin(t * Math.PI) * 5;
      eye.lerpVectors(from, eye, t).setY(eye.y + arc); to.lerpVectors(V(hx, hy + 1.2, hz), to, t);
    } else this.tour = 1;
    // Never below the snow.
    const floor = drift(C, eye.x, eye.z) + 2.2; if (eye.y < floor) eye.y = floor;
    this.camera.position.copy(eye); if (this.wide > 0.001 && across) this.camera.up.set(-Math.sin(0) * this.wide, 1, 0); this.camera.lookAt(to); this.camera.up.set(0, 1, 0);
    // Keep clear of the bars at the top and the bottom of the screen.
    this.camera.setViewOffset(this.w, this.h, 0, Math.round((up ? -this.h * 0.02 : -this.h * 0.05) * this.wide), this.w, this.h);
    const tx = Math.round(to.x), tz = Math.round(to.z), wideReach = 30 + this.wide * 12, sc = this.sun.shadow.camera; if (Math.abs(sc.right - wideReach) > 3) { Object.assign(sc, { left: -wideReach, right: wideReach, top: wideReach, bottom: -wideReach }); sc.updateProjectionMatrix(); }
    this.sun.target.position.set(tx, 0, tz); this.sun.position.copy(this.sunDir).add(this.sun.target.position); this.fresh = false;
  }
  snowfall(dt) {
    this.flakes += dt * 16; const p = this.camera.position;
    while (this.flakes > 1) { this.flakes--; const a = Math.random() * 6.3, r = 5 + Math.random() * 22; this.puff(p.x + Math.cos(a) * r, p.y + 3 + Math.random() * 6, p.z + Math.sin(a) * r, 0.5, -2.4, 0.3, 5, 0.13 + Math.random() * 0.1, 0xffffff, { drag: 0, a: 0.8 }); }
  }
  labels(g) {
    for (const [id, k] of this.kit) {
      const b = g.balls.get(id), hide = this.hideTags || !k.root.visible;
      if (hide) { if (b && b.done && k.em.classList.contains('on')) { this.place(k.tag, ...this.over(...this.course.hole)); k.tag.classList.add('self'); } else k.tag.style.display = 'none'; continue; }
      k.tag.classList.toggle('self', g.turn === id && (k.own || !g.whole)); this.place(k.tag, k.x, k.root.position.y + 1.15 + this.wide * 0.9, k.z);
    }
  }
  over(x, z) { return [x, height(this.course, x, z) + 1.6, z]; }
}
