// The picture of curling: the ice, the stones, the penguins who throw, sweep and cheer, and a camera that goes along with the stone.
import * as T from '../../vendor/three.min.js';
import { Scene3D, C as Col, lerp } from '../scene.js';
import { SKY, skyDome } from '../sky.js';
import { COLORS, css, makeCrown, shared } from '../models.js';
import { clock, spy, makeSnow, makeBorder, makeScenery, makeShine, makeBlobs, drift } from '../golf/models.js';
import { rink, makeIce, makeStone, makePenguin, pose, makeRing, SIDE } from './models.js';
import { R, HALF, HACK, END, BACK, GLIDE, TPS, helped, speedOf, way } from './sim.js';

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0], TEAM = [0xe23a32, 0x43c878], WHITE = [0xffffff, 0xe6f4ff];
const PATH = 44; // pieces of the line that shows the way
const BESIDE = 0.88; // whoever throws lies next to the stone: it is the stone you have to see, and to get hold of

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 14, near: 0.4, far: 260, fov: [60, 46] });
    this.kit = new Map(); this.stones = new Map(); this.leaders = new Set(); this.stage = new T.Group(); this.scene.add(this.stage, this.sun.target); this.rings = []; this.flakes = 0;
    this.tour = 1; this.near = 0; this.turnBy = 0; this.over = 0; this.eye = new T.Vector3(0, 6, HACK - 8); this.to = new T.Vector3(); this.a = new T.Vector3(); this.b = new T.Vector3(); this.m4 = new T.Matrix4(); this.q4 = new T.Quaternion(); this.s4 = new T.Vector3();
    this.blobs = makeBlobs(40); this.scene.add(this.blobs); this.buildLines();
    this.waitRing = makeRing(0.92, 1.12, 0xffffff, 0.75); this.goal = makeRing(0.8, 1, 0xffffff, 0.95); this.aimed = makeRing(0.8, 1, 0xffffff, 0.95); this.scene.add(this.waitRing, this.goal, this.aimed); this.wins = Array.from({ length: 10 }, () => { const m = makeRing(1.06, 1.34, 0xffe05a, 0.95); this.scene.add(m); return m; });
  }
  /** The line on the ice: an arrow that goes over into dots. Together they are the one way the stone is going to take. */
  buildLines() {
    const g = new T.BufferGeometry(), idx = []; for (let k = 0; k < PATH; k++) idx.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setAttribute('position', new T.BufferAttribute(new Float32Array((PATH + 1) * 6), 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('at', new T.BufferAttribute(Float32Array.from({ length: (PATH + 1) * 2 }, (_, i) => Math.floor(i / 2) / PATH), 1)); g.setIndex(idx);
    const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ink: { value: Col(0xffffff) }, t: { value: 0 }, dash: { value: 0 }, len: { value: 1 } }, vertexShader: 'attribute float at;varying float vA;void main(){vA=at;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 ink;uniform float t,dash,len;varying float vA;void main(){float d=fract(vA*len*.8-t*1.4),a=mix(1.,smoothstep(.0,.06,d)*smoothstep(.62,.56,d),dash);gl_FragColor=vec4(ink,a*.92*smoothstep(0.,.05,vA)*mix(1.,.85,vA));\n#include <colorspace_fragment>\n}' });
    const line = (order) => { const m = new T.Mesh(g.clone(), mat.clone()); m.frustumCulled = false; m.renderOrder = order; m.visible = false; this.scene.add(m); return m; }; this.arrow = line(5); this.edge = line(4); this.way = line(4); this.way.material.uniforms.dash.value = 1;
    const tip = (w, ink, o) => { const m = new T.Mesh(new T.ShapeGeometry(new T.Shape([[-w, 0], [w, 0], [0, w * 1.5]].map(([x, z]) => new T.Vector2(x, z)))).rotateX(H), new T.MeshBasicMaterial({ color: ink, side: T.DoubleSide, transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = o; m.visible = false; this.scene.add(m); return m; }; const H = Math.PI / 2; this.tip = tip(0.42, 0xffffff, 5); this.tipEdge = tip(0.58, 0xffffff, 4);
  }
  /** Which way a stone goes that is aimed like this. */
  route(yaw, pull, w, boost) { const key = [yaw, pull, w, boost].join(); if (this.routeKey !== key) { this.routeKey = key; const v = speedOf(pull); this.routed = way(...helped(Math.sin(yaw) * v, Math.cos(yaw) * v, w, boost), w); } return this.routed; }
  /** The stretch of a line between so many metres from its start, in n steps of the same length. */
  stretch(pts, from, to, n) {
    const far = [0]; for (let k = 1; k < pts.length; k++) far.push(far[k - 1] + Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1])); const end = Math.min(to, far.at(-1)); let i = 0;
    return Array.from({ length: n + 1 }, (_, k) => { const d = from + ((end - from) * k) / n; while (i < pts.length - 2 && far[i + 1] < d) i++; const t = (d - far[i]) / (far[i + 1] - far[i] || 1), [p, q] = [pts[i], pts[i + 1]]; return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; });
  }
  /** Lays a line along points [x, z]. */
  lay(m, pts, wide, y) {
    const P = m.geometry.attributes.position, n = pts.length - 1; let len = 0;
    for (let k = 0; k <= PATH; k++) { const f = (k / PATH) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, a = pts[i], b = pts[i + 1], x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; if (!k || i !== Math.floor(((k - 1) / PATH) * n)) len += l; const ox = (dz / l) * wide, oz = (-dx / l) * wide; P.setXYZ(k * 2, x - ox, y, z - oz); P.setXYZ(k * 2 + 1, x + ox, y, z + oz); }
    P.needsUpdate = true; m.material.uniforms.len.value = len; m.visible = true;
  }

  // ---------- a new end ----------
  backdrop(t) { skyDome(this, t); }
  soil(x, z) { return this.C && (Math.abs(x) > SIDE + 0.7 || z > END + 0.7) ? drift(this.C, x, z) : 0; }
  strip(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material !== shared && !m.material.userData.keep) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
  setRink(M, shared1) {
    this.set = null; this.clearFloaters(); if (this.made !== M.id) {
      this.made = null; this.strip(this.stage); this.stage.clear(); const C = (this.C = rink(M.id)), look = SKY[C.sky]; this.mood(look); this.sunDir = new T.Vector3(...look.dir).multiplyScalar(0.9); const around = makeScenery(C, look), shine = makeShine(C, { k: 'ice', poly: C.outline }); shine.position.y = 0.005; shine.material.color.multiplyScalar(look.sunI > 2.85 ? 0.35 : 0.75); // on a sunny day the rings would drown in it
      this.stage.add(around, makeSnow(C, look, around.userData.lamps), makeBorder(C, look), makeIce(C, look), shine); spy.value.set(0, 0, 0, 0); this.made = M.id;
    }
    for (const m of this.stones.values()) this.scene.remove(m.root); this.stones.clear(); this.rings.forEach((r) => { this.scene.remove(r.o); this.strip(r.o); }); this.rings = []; this.setPlayers(M, shared1); this.slider = null; this.fresh = true; this.turnBy = 0; this.set = `${M.id}:${M.e}`;
  }
  ink(M, p) { return M.sides ? TEAM[p.t] : COLORS[p.color % 8].hex; }
  setPlayers(M, one) {
    const key = JSON.stringify([M.id, M.players.map((p) => [p.id, p.t]), [...this.leaders]]); if (key === this.who1) return; this.who1 = null;
    for (const k of this.kit.values()) { this.scene.remove(k.root); this.strip(k.root); k.tag.remove(); } this.kit.clear(); if (this.sweepers) for (const k of this.sweepers) { this.scene.remove(k.root); this.strip(k.root); k.tag.remove(); }
    const tag = (name, ink) => { const t = document.createElement('div'), b = document.createElement('b'), em = document.createElement('em'); t.className = 'tag cu-tag'; t.style.setProperty('--c', css(ink)); b.textContent = name; t.append(b, em); this.tagBox.append(t); return { tag: t, name: b, em }; };
    // Everybody watches from behind the rings; the teams on either side.
    const list = M.sides ? [...M.players].sort((a, b) => a.t - b.t) : M.players; list.forEach((p, i) => { const k = makePenguin(this.ink(M, p), p.hat % 8), n = list.length, gap = Math.min(1.25, 8 / n), side = M.sides ? (p.t ? 0.5 : -0.5) : 0; if (this.leaders.has(p.id)) { const c = makeCrown(); c.scale.setScalar(0.36); c.position.y = 1.55; k.head.add(c); } this.scene.add(k.root); this.kit.set(p.id, Object.assign(k, tag(p.name, COLORS[p.color % 8].hex), { p, one, hx: -((i - (n - 1) / 2) * gap + side), hz: END + 1.15 + (i % 2) * 0.35, hop: 0, joy: 0, t0: i * 1.7, lift: i % 2 ? 0.5 : 0 })); });
    this.sweepers = [0, 1].map(() => { const k = Object.assign(makePenguin(0xffffff), tag('', 0xffffff)); k.root.visible = false; this.scene.add(k.root); return k; }); this.sweptFor = null; this.who1 = key;
  }
  /** Two who sweep, in the colours of the one who threw. */
  dressSweepers(M, p) {
    const ink = this.ink(M, p), mates = (M.sides ? M.players.filter((q) => q.t === p.t && q.id !== p.id) : []).slice(0, 2), key = ink + mates.map((q) => q.id).join(); if (this.sweptFor === key) return; this.sweptFor = key;
    this.sweepers = this.sweepers.map((old, i) => { this.scene.remove(old.root); this.strip(old.root); const k = Object.assign(makePenguin(ink, mates[i] ? mates[i].hat % 8 : -1), { tag: old.tag, name: old.name, em: old.em }); k.root.visible = false; this.scene.add(k.root); return k; });
  }

  // ---------- things Play asks for ----------
  straight() { this.turnBy = 0; }
  swing(by) { this.turnBy = Math.max(-2.6, Math.min(2.6, this.turnBy + by)); this.led = 0.25; }
  /** Where on the screen the stone is that is about to be thrown, and how big. */
  spot() {
    const v = this.a.set(0, 0.15, HACK), d = v.distanceTo(this.camera.position); v.project(this.camera); if (v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1) return null; const off = this.offY || 0;
    return { x: ((v.x + 1) / 2) * this.w, y: ((1 - v.y) / 2) * this.h - off * 0, r: ((R / d) * this.h) / 2 / Math.tan((this.camera.fov * Math.PI) / 360) };
  }
  say(id, face) { const k = this.kit.get(id); if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); }
  released(p) { this.slider = { id: p.id, z: HACK, v: null, t: 0 }; this.turnBy = 0; }
  hitAt(x, z, v) { this.burst(x, 0.2, z, Math.min(26, 6 + v * 5), Math.min(4.5, 1.2 + v * 0.8), WHITE, { g: 9, up: 1, size: 0.2, life: 0.5 }); if (v > 1.2) this.ring(x, z, 0xffffff, 1.4 + v * 0.4); if (v > 3) this.shake = Math.max(this.shake, Math.min(0.5, v * 0.07)); }
  gone(x, z) { const s = Math.abs(x) > HALF - 0.6 ? Math.sign(x) : 0; this.burst(x + s * 0.3, 0.3, z, 34, 3.4, [0xffffff, 0xe4f1ff, 0xcfe4f8], { g: 8, up: 2.6, size: 0.42, life: 0.9 }); }
  ring(x, z, ink, v, t = 0) { const o = makeRing(0.86, 1, ink, 0.8); this.scene.add(o); this.rings.push({ o, x, z, v, t }); }
  cheer(x, z) { this.burst(x, 0.5, z, 90, 7, PARTY, { g: 9, up: 7, size: 0.3, life: 1.6 }); this.burst(x, 0.3, z, 26, 2.2, [0xffe28a, 0xfff6d8], { up: 3.2, size: 0.24, life: 1.3, glow: true }); for (const t of [0, -0.2, -0.4]) this.ring(x, z, t ? 0xffffff : 0xffd76a, 3.6, t); for (const k of this.kit.values()) k.joy = 1.8; }
  nod() { for (const k of this.kit.values()) k.joy = Math.max(k.joy, 0.9); }
  party() { for (let k = 0; k < 7; k++) setTimeout(() => { if (!this.C) return; const x = Math.cos(k * 2.4) * 3.4, z = Math.sin(k * 2.4) * 3, y = 4.6 + (k % 3) * 0.8; this.fireball(x, y, z, 1, PARTY[k % 6]); this.burst(x, y, z, 44, 6.5, [PARTY[k % 6], 0xffffff], { g: 5, size: 0.32, life: 1.3, glow: true }); }, 120 + k * 260); for (const k of this.kit.values()) k.joy = 6; }

  // ---------- every frame ----------
  /** g: { S, L, part, stones, up, aim, ghost, bend, level, who, whole, counts }. bend: 1, 0 or -1 as in a throw, or null when nobody is choosing. */
  frame(dt, g) {
    this.time += dt; if (!this.C || !g.S) { if (this.C) this.dome.position.copy(this.camera.position); return this.draw(); }
    clock.value = this.time % 600; this.shade = 0; this.slide(dt, g); this.crew(dt, g); this.lines(dt, g); this.look(dt, g); this.dome.position.copy(this.camera.position); this.blobs.count = this.shade; this.blobs.instanceMatrix.needsUpdate = true;
    this.rings = this.rings.filter((r) => { r.t += dt; if (r.t > 0.9) { this.scene.remove(r.o); this.strip(r.o); return false; } if (r.t < 0) return true; r.o.visible = true; r.o.position.set(r.x, 0.03, r.z); r.o.scale.setScalar(0.4 + r.t * r.v); r.o.material.opacity = 0.8 * (1 - r.t / 0.9); return true; });
    this.snowfall(dt); this.stepParticles(dt); this.draw(); this.labels(g); this.placeFloaters(dt); this.adapt(dt);
  }
  blob(x, y, z, w) { if (this.shade < 40) this.blobs.setMatrixAt(this.shade++, this.m4.compose(this.b.set(x, y, z), this.q4.identity(), this.s4.set(w, 1, w))); }
  /** The stones: exactly where they are, except that small corrections are smoothed away. */
  slide(dt, g) {
    const seen = new Set(), t = g.part / TPS; this.run = null; const list = g.up && !g.stones.some((s) => s.n === g.S.k) ? [...g.stones, { n: g.S.k, id: g.up.id, t: g.up.t, x: 0, z: HACK, wait: true }] : g.stones;
    for (const s of list) {
      if (s.out && !s.go) continue; const p = g.S.players.find((q) => q.id === s.id); let m = this.stones.get(s.n); if (!m) { m = { root: makeStone(p ? this.ink(g.S, p) : TEAM[s.t], g.S.sides ? s.t : -1), x: s.x, z: s.z, ox: 0, oz: 0, turn: 0, born: s.wait ? 0 : 1 }; this.scene.add(m.root); this.stones.set(s.n, m); } seen.add(s.n);
      const v = Math.hypot(s.vx || 0, s.vz || 0), x = s.x + (s.go ? s.vx * t : 0), z = s.z + (s.go ? s.vz * t : 0), jump = Math.hypot(x - m.x, z - m.z); if (jump > 0.02 + v * dt * 2.4 + 0.12 && jump < 9 && !s.wait) { m.ox += m.x - x; m.oz += m.z - z; } m.x = x; m.z = z; const f = Math.exp(-dt * 7); m.ox *= f; m.oz *= f; m.born = Math.min(1, m.born + dt * 4);
      m.turn += (s.w || 0) * Math.min(1.5, 0.35 + v * 0.16) * (s.go ? 1 : 0) * dt * 1.5; const pull = s.wait && g.aim ? g.aim.pull * 0.55 : 0; m.root.position.set(x + m.ox - (pull ? Math.sin(g.aim.yaw) * pull : 0), (1 - ease(m.born)) * 0.8, z + m.oz - pull); m.root.rotation.y = m.turn; m.root.scale.setScalar(0.6 + 0.4 * ease(m.born)); m.wait = s.wait; m.v = v; this.blob(m.root.position.x, 0.012, m.root.position.z, R * 3.2);
      if (g.L && g.L.stones[g.L.cur] === s) { this.run = m; m.s = s; m.k = g.L.k; } else if (s.go && v > 1 && Math.random() < dt * 14) this.puff(m.root.position.x, 0.06, m.root.position.z, 0, 0.5, 0, 0.5, 0.16, 0xffffff, { g: 2, a: 0.6 });
    }
    for (const [n, m] of this.stones) if (!seen.has(n)) { this.scene.remove(m.root); this.stones.delete(n); }
    this.wins.forEach((w, i) => { const s = g.counts[i]; w.visible = !!s; if (s) { w.position.set(s.x, 0.025, s.z); w.scale.setScalar(R * (1.06 + Math.sin(this.time * 5) * 0.06)); } });
  }
  /** Who throws, who sweeps, and who watches. */
  crew(dt, g) {
    const M = g.S, r = this.run, throwing = this.slider && g.L ? this.slider : null; if (this.slider && !g.L) this.slider = null;
    if (throwing) { throwing.t += dt; if (r && r.k <= GLIDE) { throwing.z = r.root.position.z; throwing.x = r.root.position.x; throwing.v = r.v; } else { throwing.v = Math.max(0, (throwing.v || 0) - dt * 5.5); throwing.z += throwing.v * dt; } }
    for (const [id, k] of this.kit) {
      const up = g.up && g.up.id === id, thrower = throwing && throwing.id === id; k.joy = Math.max(0, k.joy - dt);
      if (thrower) { const late = Math.max(0, throwing.v === null ? 0 : throwing.t - GLIDE / TPS), belly = 1 - ease((late - 0.7) / 0.6); k.root.position.set((throwing.x || 0) + BESIDE, 0, throwing.z - 0.95); k.root.rotation.y = Math.PI - 0.12 * belly; pose(k, { belly, t: this.time, up: belly < 0.1 ? 0.6 : 0, bob: 0 }); k.at = 'throw'; if (throwing.v > 1 && Math.random() < dt * 24) this.puff(k.root.position.x + (Math.random() - 0.5) * 0.8, 0.08, k.root.position.z - 0.5, 0, 0.7, -0.6, 0.6, 0.2, 0xffffff, { g: 2, a: 0.7 }); }
      else if (up) { const pull = g.aim ? g.aim.pull * 0.55 : 0, yaw = g.aim ? g.aim.yaw : 0, breathe = Math.sin(this.time * 2.4) * 0.02; k.root.position.set(BESIDE - Math.sin(yaw) * pull, breathe, HACK - 0.95 - pull); k.root.rotation.y = Math.PI + yaw - 0.12; pose(k, { belly: 1, t: this.time, look: Math.sin(this.time * 0.9) * 0.1 }); k.at = 'up'; }
      else { const hop = k.joy > 0 ? Math.abs(Math.sin(this.time * 9 + k.t0)) * 0.34 * Math.min(1, k.joy * 2) : 0, y = drift(this.C, k.hx, k.hz) - 0.03, eye = r ? Math.max(-0.7, Math.min(0.7, Math.atan2(r.root.position.x - k.hx, k.hz - r.root.position.z))) : Math.sin(this.time * 0.6 + k.t0) * 0.3; k.root.position.set(k.hx, y + hop, k.hz); k.root.rotation.y = 0; pose(k, { t: this.time + k.t0, up: k.joy > 0 ? Math.min(1, k.joy * 2) : 0, look: -eye, bob: 0.4 }); k.at = 'home'; }
      this.blob(k.root.position.x, k.at === 'home' ? this.soil(k.hx, k.hz) + 0.03 : 0.014, k.root.position.z + (k.at === 'home' ? 0 : 0.3), 1.3);
    }
    // The sweepers run along on either side, and reach out in front of the stone: nobody stands between you and where it is going.
    const on = r && !r.s.out && r.k > GLIDE - 26 && r.s.z < BACK - 1 && g.L && !g.L.over; if (r && g.L) { const p = M.players.find((q) => q.id === r.s.id); if (p) this.dressSweepers(M, p); } this.brush = lerp(this.brush || 0, g.level / 3, 1 - Math.exp(-dt * 16));
    this.sweepers.forEach((k, i) => { const s = i ? 1 : -1, show = !!on; if (!show) { k.root.visible = false; k.in = 0; return; } k.in = Math.min(1, (k.in || 0) + dt * 2.2); k.root.visible = true; const e = ease(k.in), work = this.brush, x = r.root.position.x + s * (1.3 + (1 - e) * 3.6 + (1 - work) * 0.3), z = r.root.position.z + 0.2 + i * 0.12, step = Math.min(1, r.v / 3); k.root.position.set(x, Math.abs(Math.sin(this.time * 11 + i * 2)) * 0.05 * step, z); k.root.rotation.y = s * (Math.PI * 0.5 + 0.56); pose(k, { reach: 1, sweep: Math.max(0.12, Math.min(1, work * 1.6)), t: this.time * (0.35 + work * 0.75) + i, bob: step }); k.broom.visible = true; this.blob(x, 0.014, z, 1.25); if (work > 0.15) for (let n = dt * 20 * work; n > 0; n--) if (Math.random() < n) this.puff(r.root.position.x + s * (0.2 + Math.random() * 0.4), 0.05, z + 0.6, s * (1 + Math.random() * 1.6), 0.5 + Math.random() * 0.7, r.s.vz * 0.6, 0.4, 0.09 + work * 0.05, 0xffffff, { g: 5, a: 0.7 }); });
  }
  lines(dt, g) {
    const wait = g.up && !g.L && !g.whole, a = wait && g.aim; this.waitRing.visible = !!(wait && !a && g.bend !== null); if (this.waitRing.visible) { this.waitRing.position.set(0, 0.03, HACK); this.waitRing.scale.setScalar(R * (1.35 + Math.sin(this.time * 4) * 0.12)); }
    for (const m of [this.arrow, this.edge, this.way, this.tip, this.tipEdge]) m.visible = false; this.aimed.visible = false; const w = a ? a.w : wait ? g.bend : null;
    if (w !== null) {
      // The harder the pull, the longer the arrow. The dots go on from its tip as far as the rings: how far it gets there is up to you. Those who are helped see it all.
      const helpedOn = a && a.trail && a.trail.length > 2, all = helpedOn ? [[0, HACK], ...a.trail] : this.route(a ? a.yaw : 0, a ? a.pull : 0, w, g.up.boost), L = a ? 2.4 + a.pull * 7 : 0;
      if (a) {
        const pts = this.stretch(all, 0.75, L, 12), ink = Col(a.pull < 0.12 ? 0x9fb4c8 : 0x3fd36b); if (a.pull >= 0.12) ink.lerp(Col(0xffb03a), Math.max(0, Math.min(1, (a.pull - 0.5) * 5))); this.lay(this.edge, pts, 0.25, 0.035); this.edge.material.uniforms.ink.value.set(0xffffff); this.lay(this.arrow, pts, 0.16, 0.045); this.arrow.material.uniforms.ink.value.copy(ink); const [ex, ez] = pts[12], [fx, fz] = pts[11], yaw = Math.atan2(ex - fx, ez - fz); for (const [m, y, b] of [[this.tip, 0.05, 0], [this.tipEdge, 0.04, -0.1]]) { m.visible = true; m.position.set(ex + Math.sin(yaw) * b, y, ez + Math.cos(yaw) * b); m.rotation.set(0, yaw, 0); } this.tip.material.color.copy(ink);
      }
      this.lay(this.way, this.stretch(all, L + 1.1, 99, 22), helpedOn ? 0.1 : 0.07, 0.03); this.way.material.uniforms.t.value = this.time; this.way.material.uniforms.ink.value.set(0x2c5f9e);
    }
    const G = g.ghost, show = G && G.out !== 1 && (g.L || a) && !(g.L && g.L.over); this.goal.visible = !!show; if (show) { const f = g.L ? 1 - Math.exp(-dt * 12) : 1; if (!this.goalOn) this.goal.position.set(G.x, 0.03, G.z); else this.goal.position.lerp(this.b.set(G.x, 0.03, G.z), f); this.goal.scale.setScalar(R * (1.12 + Math.sin(this.time * 7) * 0.06)); this.goal.material.color.set(G.out === 2 ? 0xff5a4a : 0x14324f); } this.goalOn = !!show;
  }
  /** Behind whoever throws, along with the stone, and from above over the rings. */
  look(dt, g) {
    const up = this.w < this.h, r = this.run, pan = this.turnBy, out = r && r.s.out, z = r ? Math.min(r.root.position.z, 1) : HACK, x = r ? r.root.position.x : 0, V = (a, b, c) => new T.Vector3(a, b, c);
    const goal = g.whole ? 1 : r ? ease((z + 13.5) / 9) : 0; this.over = this.fresh ? goal : lerp(this.over, goal, 1 - Math.exp(-dt * (g.whole ? 4.5 : r ? 5 : 3.2))); if (!r && !g.whole && this.over > 0.02 && !g.up) this.over = lerp(this.over, 1, 1 - Math.exp(-dt * 6));
    // Along with the stone, from behind.
    const back = up ? 6.4 : 8.6, high = up ? 4.1 : 3.6, s = Math.sin(pan), c = Math.cos(pan), px = x * 0.55, away = r ? Math.min(1, (z - HACK) / 9) : 0; this.pz = this.pz === undefined || this.fresh ? z : r ? z : lerp(this.pz, z, 1 - Math.exp(-dt * 4)); const k = this.pz, eye = V(px - s * (back + away * 1.4), high + away * 1.3, k - c * (back + away * 1.4)), to = V(px + s * 6, 0.2, k + c * (up ? 7.5 : 5.2));
    // The rings, seen from above by somebody who stands in front of them.
    const tan = Math.tan((this.camera.fov * Math.PI) / 360), wide = (up ? 9.4 : 13.4) / (2 * tan * this.camera.aspect), tall = (up ? 9 : 12.4) / (2 * tan), far = Math.max(wide, tall), lean = up ? 1.12 : 0.98, mid = V(0, 0, up ? -0.6 : 0.2), top = V(mid.x - Math.sin(pan) * Math.cos(lean) * far, Math.sin(lean) * far, mid.z - Math.cos(pan) * Math.cos(lean) * far), o = ease(this.over); eye.lerp(top, o); to.lerp(mid, o);
    if (r && !out) { const q = r.root.position, flat = (p) => Math.hypot(p.x - eye.x, p.z - eye.z), most = Math.atan2(0.2 - eye.y, flat(q)) + Math.atan(0.58 * tan), f = flat(to); if (Math.atan2(to.y - eye.y, f) > most) to.y = eye.y + Math.tan(most) * f; } // the stone stays clear of the bar at the bottom
    if (this.tour < 1) { this.tour = Math.min(1, this.tour + dt / 2.7); const t = ease((this.tour - 0.3) / 0.7); eye.lerpVectors(top, eye, t); eye.y += Math.sin(t * Math.PI) * 1.5; to.lerpVectors(mid, to, t); this.near = 1 - t; } else this.near = o;
    const f = this.fresh || r || this.led > 0 || this.tour < 1 ? 1 : 1 - Math.exp(-dt * 9); this.led = Math.max(0, (this.led || 0) - dt); if (this.fresh || (r && this.eye.distanceTo(eye) < 0.6)) { this.eye.copy(eye); this.to.copy(to); } else { const q = r ? 1 - Math.exp(-dt * 10) : f; this.eye.lerp(eye, q); this.to.lerp(to, q); }
    this.shake = Math.max(0, this.shake - dt * 1.6); const j = this.shake * this.shake; this.camera.position.set(this.eye.x + (Math.random() - 0.5) * j, this.eye.y + (Math.random() - 0.5) * j, this.eye.z); const floor = drift(this.C, this.eye.x, this.eye.z) + 1; if (this.camera.position.y < floor) this.camera.position.y = floor; this.camera.lookAt(this.to);
    this.camera.setViewOffset(this.w, this.h, 0, Math.round((up ? -this.h * 0.03 : -this.h * 0.05) * o), this.w, this.h);
    const cz = lerp(k + 5, 0, o), reach = Math.round(12 + o * 3), sc = this.sun.shadow.camera; if (sc.right !== reach) { Object.assign(sc, { left: -reach, right: reach, top: reach, bottom: -reach }); sc.updateProjectionMatrix(); } const tz = Math.round(cz * 2) / 2; this.sun.target.position.set(0, 0, tz); this.sun.position.copy(this.sunDir).add(this.sun.target.position); this.fresh = false; if (out) this.turnBy *= 0.98;
  }
  snowfall(dt) { this.flakes += dt * 13; const p = this.camera.position; while (this.flakes > 1) { this.flakes--; const a = Math.random() * 6.3, r = 4 + Math.random() * 18; this.puff(p.x + Math.cos(a) * r, p.y + 2 + Math.random() * 5, p.z + Math.sin(a) * r, 0.4, -1.9, 0.2, 5, 0.1 + Math.random() * 0.08, 0xffffff, { drag: 0, a: 0.8 }); } }
  labels(g) {
    for (const [id, k] of this.kit) { const lying = k.at !== 'home'; if (this.hideTags || (!lying && this.near < 0.7)) { k.tag.style.display = 'none'; continue; } // from far away the names would only cover each other
      k.tag.classList.toggle('self', !!(lying && g.up && g.up.id === id && g.bend !== null && !k.one)); this.place(k.tag, k.root.position.x, k.root.position.y + (lying ? 1.35 : 1.95 + k.lift), k.root.position.z); }
    this.sweepers.forEach((k, i) => { const id = g.who[i], q = id && g.S.players.find((p) => p.id === id); if (!q || this.hideTags || !k.root.visible) { k.tag.style.display = 'none'; return; } if (k.name.textContent !== q.name) { k.name.textContent = q.name; k.tag.style.setProperty('--c', css(COLORS[q.color % 8].hex)); } this.place(k.tag, k.root.position.x, 1.9, k.root.position.z); });
  }
}

