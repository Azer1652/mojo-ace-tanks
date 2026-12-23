// The picture of a hole: the course, the balls, and a camera behind yours.
import * as T from '../../vendor/three.min.js';
import { Scene3D, C as Col, lerp } from '../scene.js';
import { COLORS, css, makeCrown, shared } from '../models.js';
import { R, CUP, height, grad, moverAt, sailsAt, inside } from './sim.js';
import { makeFelt, makeBorder, makeFixtures, makePudding, makeMill, makeSpinner, makeTrain, makeCup, makeFlag, makeBall, makeBelt, makeShine, makeSnow, makeScenery, drift } from './models.js';

const SKY = {
  day: { sun: 0xfff1d8, sunI: 2.7, dir: [-30, 46, -18], sky: 0xdcefff, ground: 0x9fb8c8, hemi: 1.25, bg: ['#cfe8f7', '#5ba4dd'], glow: ['#ffffff', '#fff3cf', '#d8f0ff'], fog: 0xcfe6f4, snow: 0.16, felt: '#2f9d58', rim: ['#ffffff', '#df3730'] },
  dusk: { sun: 0xffc590, sunI: 2.5, dir: [34, 34, -14], sky: 0xf6c9dd, ground: 0x7f6f9a, hemi: 1.15, bg: ['#f7b9a6', '#5a4a94'], glow: ['#ffd98a', '#ff9db0', '#ffffff'], fog: 0xeab2a8, snow: 0.1, felt: '#2c9254', rim: ['#c98a4b', '#a66a34'] },
  night: { sun: 0xbfd2ff, sunI: 2.6, dir: [-26, 44, -16], sky: 0xb4c6f6, ground: 0x5a5a88, hemi: 1.5, bg: ['#3a4a86', '#121a3e'], glow: ['#ffd23f', '#ff6b6b', '#6be3a8', '#8fc7ff'], fog: 0x3c4c88, snow: 0.05, felt: '#2a8f55', rim: ['#ffffff', '#2f9a55'] },
};
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const turned = (a, b, k) => { let d = b - a; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; return a + d * k; };
const PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0];

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 30, near: 0.5, far: 260, fov: [62, 50] });
    this.kit = new Map(); this.leaders = new Set(); this.course = null; this.stage = new T.Group(); this.scene.add(this.stage, this.sun.target);
    this.heading = 0; this.turnBy = 0; this.zoom = 1; this.at = new T.Vector3(); this.eye = new T.Vector3(0, 12, -14); this.dir = 0; this.tour = 0; this.wide = 0; this.shape = 0; this.shown = CUP; this.rings = []; this.flakes = 0;
    this.buildArrow();
  }
  soil(x, z) { return this.course ? (inside(this.course.outline, x, z) ? height(this.course, x, z) : drift(this.course, x, z)) : 0; }
  buildArrow() {
    const flat = (pts) => new T.ShapeGeometry(new T.Shape(pts.map(([x, z]) => new T.Vector2(x, z)))).rotateX(Math.PI / 2), mat = (c) => new T.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, toneMapped: false });
    this.arrow = new T.Group(); this.arrow.visible = false; this.scene.add(this.arrow);
    this.arrowIn = mat(0x44dd66); const white = mat(0xffffff), box = (w) => flat([[-w, 0], [w, 0], [w, 1], [-w, 1]]), tip = (w, a, b) => flat([[-w, a], [w, a], [0, b]]);
    const add = (g, m, o) => { const e = new T.Mesh(g, m); e.renderOrder = o; e.position.y = 0.02 * o; this.arrow.add(e); return e; };
    this.shafts = [add(box(0.34), white, 6), add(box(0.22), this.arrowIn, 7)]; this.tips = [add(tip(1.02, -0.12, 1.62), white, 6), add(tip(0.78, 0.02, 1.36), this.arrowIn, 7)];
    this.trail = new T.InstancedMesh(new T.SphereGeometry(0.17, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthTest: false, toneMapped: false }), 70); this.trail.renderOrder = 8; this.trail.frustumCulled = false; this.trail.count = 0; this.scene.add(this.trail);
    this.ghostRing = new T.Mesh(new T.RingGeometry(0.3, 0.44, 24).rotateX(-Math.PI / 2), mat(0xffffff)); this.ghostRing.renderOrder = 6; this.ghostRing.visible = false; this.scene.add(this.ghostRing);
  }

  // ---------- a new hole ----------
  setHole(C, players, shared) {
    this.course = C; this.clearFloaters(); this.strip(this.stage); this.stage.clear();
    const look = SKY[C.sky] || SKY.day; this.mood(look); this.scene.fog = new T.Fog(look.fog, 48, 120); this.sunDir = new T.Vector3(...look.dir).multiplyScalar(1.3);
    const add = (o) => { if (o) this.stage.add(o); return o; };
    add(makeSnow(C, look)); add(makeFelt(C, look)); add(makeBorder(C, look)); add(makeFixtures(C)); add(makeScenery(C));
    this.belts = C.patches.filter((p) => p.k === 'push').map((p) => ({ p, m: add(makeBelt(C, p)) }));
    for (const p of C.patches) if (p.k === 'ice' || p.k === 'water') add(makeShine(C, p));
    this.puds = C.posts.filter((p) => p.look === 'pudding').map((p) => { const m = add(makePudding(p, height(C, p.x, p.z))); return { p, m, t: 9 }; });
    this.mills = C.gates.map((g) => { const m = makeMill(g, 3); add(m.root); return { g, ...m }; });
    this.moving = C.movers.map((m) => { if (m.k === 'spin') { const o = add(makeSpinner(m)); o.position.set(m.x, height(C, m.x, m.z), m.z); return { m, o }; } const { train, rails } = makeTrain(m); add(rails); add(train); return { m, o: train }; });
    const [hx, hz] = C.hole, hy = height(C, hx, hz), [gx, gz] = grad(C, hx, hz);
    this.cup = add(makeCup()); this.cup.position.set(hx, hy + 0.02, hz); this.cup.rotation.set(Math.atan(gz), 0, -Math.atan(gx)); this.shown = CUP;
    this.flag = makeFlag(); add(this.flag.root); this.flag.root.position.set(hx, hy, hz); this.flagUp = 0;
    this.setPlayers(players, shared); this.rings = [];
    this.tour = 0; this.wide = 0; this.turnBy = 0; this.zoom = 1; this.fresh = true;
  }
  strip(o) { o.traverse((m) => { if (m.geometry) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material !== shared) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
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
  /** Which way is "away from you" on the screen? */
  get yaw() { return this.heading + this.turnBy; }
  say(id, face) { const k = this.kit.get(id); if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); }
  hitAt(x, z, v, kind) {
    const y = this.soil(x, z);
    if (kind === 'bump') { const p = this.puds.find((q) => q.p.x === x && q.p.z === z); if (p) p.t = 0; this.burst(x, y + 1.4, z, 8, 3, [0xffffff, 0xfff6e6], { g: 9, size: 0.3, life: 0.6 }); } else if (v > 5) this.burst(x, y + 0.4, z, Math.min(10, v), 2.4, [0xffffff, 0xeaf4ff], { g: 9, size: 0.24, life: 0.5 });
  }
  splash(x, z) { this.burst(x, 0.2, z, 34, 6, [0xffffff, 0x9fdcff, 0x5fb8e8], { g: 16, up: 5, size: 0.42, life: 1 }); this.rings.push({ x, z, t: 0, o: this.ring() }); }
  ring() { const o = new T.Mesh(new T.RingGeometry(0.8, 1, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); this.stage.add(o); return o; }
  smoke(x, z) { this.burst(x, this.soil(x, z) + 0.5, z, 12, 2, [0xdddddd, 0xffffff], { up: 2.5, size: 0.7, life: 1, g: -1 }); }
  cheer(big) {
    const [x, z] = this.course.hole, y = this.soil(x, z);
    this.burst(x, y + 0.6, z, big ? 120 : 36, big ? 9 : 5, PARTY, { g: 9, up: big ? 9 : 5, size: big ? 0.42 : 0.34, life: big ? 2 : 1.3 });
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
    for (const { p, m } of this.belts) m.material.map.offset.y = -((this.time * p.a * 0.12) % 1);
    for (const m of this.mills) m.sails.rotation.z = (-sailsAt(m.g, tick) * Math.PI) / 180;
    for (const m of this.mills) { const o = m.glass, k = this.wide < 0.5 && this.at.z > m.g.az - 1.5 && this.camera.position.z < m.g.az && Math.abs(this.at.x) < 12 ? 0.22 : 1; o.opacity = lerp(o.opacity, k, 1 - Math.exp(-dt * 8)); const thin = o.opacity < 0.98; if (o.transparent !== thin) { o.transparent = thin; o.depthWrite = !thin; o.needsUpdate = true; } }
    for (const { m, o } of this.moving) { const a = moverAt(m, tick); if (m.k === 'spin') o.rotation.y = (-a.a * Math.PI) / 180; else { o.position.set(a.x, Math.abs(Math.sin(this.time * 9)) * 0.03, a.z); if (Math.abs(a.x) < 12 && Math.random() < dt * 9) this.puff(a.x + 3.7, 2.7, a.z, 0, 2, 0, 1.2, 0.5, 0xeeeeee, { grow: 0.8, a: 0.6 }); } }
    for (const p of this.puds) { p.t += dt; const s = p.t < 0.6 ? Math.sin(p.t * 26) * 0.3 * (1 - p.t / 0.6) : 0; p.m.scale.set(p.p.r * (1 + s), p.p.r * (1 - s), p.p.r * (1 + s)); }
    for (const p of this.course.pipes) if (Math.random() < dt * 2.5) this.puff(p.in[0], this.soil(...p.in) + 0.3, p.in[1], 0, 1.4, 0, 1.6, 0.4, 0xffffff, { grow: 0.5, a: 0.4 });
    this.rings = this.rings.filter((r) => { r.t += dt; if (r.t > 1.4) { this.stage.remove(r.o); this.strip(r.o); return false; } r.o.position.set(r.x, 0.05, r.z); r.o.scale.setScalar(0.4 + r.t * 2.2); r.o.material.opacity = 0.8 * (1 - r.t / 1.4); return true; });
    const c = this.flag.cloth.attributes.position, s = this.flag.still; for (let i = 0; i < c.count; i++) c.setZ(i, Math.sin(this.time * 5 + s[i * 3] * 3) * 0.13 * -s[i * 3]); c.needsUpdate = true;
  }
  rollBalls(dt, g) {
    let nearest = 99; const [hx, hz] = this.course.hole;
    for (const [id, k] of this.kit) {
      const b = g.balls.get(id); if (!b) { k.root.visible = false; continue; }
      const wait = !b.n && !b.roll && g.turn !== id, row = Math.floor(k.i / 5), inRow = Math.min(5, k.n - row * 5), home = wait ? [this.course.tee[0] + (k.i % 5 - (inRow - 1) / 2) * 0.94, this.course.tee[1] - 1.55 - row * 0.8] : [b.x, b.z];
      if (k.x === null) { k.x = home[0]; k.z = home[1]; }
      // Small differences and changes of place are smoothed out; a roll is shown exactly.
      const jump = Math.hypot(home[0] - k.px, home[1] - k.pz); if (k.px !== undefined && jump > (b.roll ? 1.2 : 0.02) && !b.in && !b.gone) { k.ox += k.px - home[0]; k.oz += k.pz - home[1]; } k.px = home[0]; k.pz = home[1];
      const f = Math.exp(-dt * 9); k.ox *= f; k.oz *= f; if (Math.abs(k.ox) + Math.abs(k.oz) < 0.004) k.ox = k.oz = 0;
      const x = home[0] + k.ox, z = home[1] + k.oz, dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz); k.x = x; k.z = z;
      let y = height(this.course, x, z) + R;
      for (const m of this.course.movers) { const a = moverAt(m, g.tick), ex = a.bx - a.ax, ez = a.bz - a.az, t = Math.max(0, Math.min(1, ((x - a.ax) * ex + (z - a.az) * ez) / (ex * ex + ez * ez))), q = Math.hypot(x - a.ax - ex * t, z - a.az - ez * t); if (q < m.r + 0.12) y += m.k === 'spin' ? 0.7 : 1.9; } // caught lying in the way? Then it rides on top for a moment
      k.y = b.roll ? y : lerp(k.y || y, y, 1 - Math.exp(-dt * 16));
      if (b.in) k.sunk = Math.min(1, k.sunk + dt * 3.2); else k.sunk = 0;
      k.root.position.set(x, k.y - k.sunk * k.sunk * 1.7 + this.wide * R * 1.1, z); k.root.scale.setScalar(1 + this.wide * 1.1); k.root.visible = !b.gone && k.sunk < 1 && !(b.pipe && b.roll);
      if (d > 0.0004) { k.roll.quaternion.premultiply(this.q1 = (this.q1 || new T.Quaternion()).setFromAxisAngle((this.v1 = this.v1 || new T.Vector3()).set(dz / d, 0, -dx / d), d / R)); }
      const v = dt > 0 ? Math.min(1, d / dt / 14) : 0; k.lean = lerp(k.lean || 0, v, 0.2); if (d > 0.002) k.way = Math.atan2(dx, dz);
      k.hat.position.set(-Math.sin(k.way || 0) * k.lean * 0.12, R * 0.8, -Math.cos(k.way || 0) * k.lean * 0.12); k.hat.rotation.set(-Math.cos(k.way || 0) * k.lean * 0.45, this.yaw, Math.sin(k.way || 0) * k.lean * 0.45, 'YXZ');
      if (b.roll) { nearest = Math.min(nearest, Math.hypot(hx - x, hz - z)); if (this.course.patches.length && d > 0.05 && Math.random() < 0.5) { const p = this.course.patches.find((q) => q.k === 'snow' && (q.r ? Math.hypot(q.x - x, q.z - z) < q.r : inside(q.poly, x, z))); if (p) this.puff(x, y, z, (Math.random() - 0.5) * 3, 2.4, (Math.random() - 0.5) * 3, 0.5, 0.3, 0xffffff, { g: 9 }); } }
      else if (g.turn === id) nearest = Math.min(nearest, Math.hypot(hx - x, hz - z));
    }
    // The flag makes way for a ball that comes near.
    this.flagUp = lerp(this.flagUp, nearest < 2.6 ? 1 : 0, 1 - Math.exp(-dt * 7)); this.flag.root.position.y = height(this.course, hx, hz) + this.flagUp * 2.6;
    this.shown = lerp(this.shown, g.cup || CUP, 1 - Math.exp(-dt * 5)); this.cup.scale.setScalar(this.shown / CUP);
  }
  aimAt(g) {
    const b = g.turn && g.balls.get(g.turn), a = g.aim; this.arrow.visible = !!(a && b);
    this.ghostRing.visible = !!(b && !b.roll && !b.done && !a && !g.whole && g.turn && this.tour >= 1);
    if (this.ghostRing.visible) { this.ghostRing.position.set(b.x, height(this.course, b.x, b.z) + 0.05, b.z); this.ghostRing.scale.setScalar(1.7 + Math.sin(this.time * 4) * 0.25); this.ghostRing.material.opacity = 0.75; }
    const n = a && g.trail ? Math.min(70, g.trail.length) : 0; this.trail.count = n;
    for (let k = 0; k < n; k++) { const [x, z] = g.trail[k], s = k === n - 1 ? 2 : 1; this.trail.setMatrixAt(k, (this.m1 = this.m1 || new T.Matrix4()).makeScale(s, s, s).setPosition(x, height(this.course, x, z) + 0.3, z)); }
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
    if (b) { const y = height(C, b.x, b.z), k = b.roll ? 1 - Math.exp(-dt * 7) : 1 - Math.exp(-dt * 6); if (this.fresh) this.at.set(b.x, y, b.z); else if (!b.in && !b.pipe) this.at.lerp(this.v2 = (this.v2 || V()).set(b.x, y, b.z), k); this.shape = lerp(this.shape, b.roll ? 1 : 0, 1 - Math.exp(-dt * 2)); }
    this.dir = this.fresh ? this.yaw : turned(this.dir, this.yaw, 1 - Math.exp(-dt * (g.aim ? 12 : 4.5)));
    const back = (up ? 10.5 : 9.5) * this.zoom * (1 + this.shape * 0.12), high = (up ? 8.6 : 6) * this.zoom * (1 + this.shape * 0.2), front = up ? 5.6 : 6.6, s = Math.sin(this.dir), c = Math.cos(this.dir);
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
