// The picture of the snowball fight. You look over the shoulder of your own person: from low behind the wall when they duck, over it as soon as they come up.
// Two people on one phone get half of the screen each. Whoever only watches sees the whole square from above.
import * as T from '../../vendor/three.min.js';
import { Scene3D } from '../scene.js';
import { SKY, skyDome } from '../sky.js';
import { TPS, UP, THROW, SNOW, COLS, WIDE, HIGH, HALF, WALL, KINDS, TREE, out, at, upAt, whereAt, running, placeOf, sizeAt, sleighAt } from './sim.js';
import { Fighter, kit, makeCorners, makeVillage, makeSleigh, makeCrowd, makeFlakes, makeNames, makeAim, makeBlobs, hexOf } from './models.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t), WHITE = [0xffffff, 0xf2f8ff, 0xdfeaf8], GLEE = [0xffd23f, 0xff6b6b, 0x6be3a8, 0x8fc7ff, 0xffffff];
const p = {}, q = {}, V = new T.Vector3(), LOOKS = ['dusk', 'night', 'day'], hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 15, near: 0.12, far: 260, fov: [70, 50] }); this.camera.rotation.order = 'YXZ'; this.men = []; this.cams = new Map(); this.chunks = []; this.marks = []; this.trail = 0; this.glee = 0; this.shut = 0; this.dirty = true; this.S = null; this.key = ''; this.spin = 0; this.crowded = 0; this.aside = 0;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.03; this.sun.shadow.camera.far = 110; this.sun.shadow.radius = 2.4;
  }
  /** Only built when this game is really played: it takes a moment. */
  build() {
    if (this.kit) return; this.kit = Object.fromEntries(Object.entries(kit).map(([k, f]) => [k, f()])); this.blobs = makeBlobs(80); this.crowd = makeCrowd(); this.sleigh = makeSleigh(); this.flakes = makeFlakes(); this.names = makeNames(8); this.aims = [makeAim(), makeAim()];
    this.scene.add(...Object.values(this.kit).map((m) => m.o), this.blobs.o, ...this.crowd.map((m) => m.o), this.sleigh.root, this.flakes, this.names.o, ...this.aims.map((a) => a.root));
  }
  backdrop(t) { skyDome(this, t, 30, 120); }
  resize() { super.resize(); this.turned = false; }
  /** What "Storm the fort" looks like is only fetched when somebody plays that: it is a lot. Gives true as soon as it is here. */
  fort() { if (!this.Castle && !this.coming) { const n = (this.tries = (this.tries || 0) + 1); this.coming = true; import('./castle.js' + (n > 1 ? '?' + n : '')).then((m) => { this.Castle = m.Castle; this.posts = m.makePosts; this.coming = false; }, () => { setTimeout(() => { this.coming = false; }, 1500); }); } return !!this.Castle; }
  leave() { super.leave(); this.r.setScissorTest(false); this.r.setViewport(0, 0, this.w, this.h); this.clearFloaters(); for (const m of this.men) if (m && m.em) m.em.remove(); }
  enter() { super.enter(); this.build(); this.dirty = true; }

  /** Is there still something on its way that we cannot do without? */
  get waits() { return !!this.later; }
  /** Something for the castle to show, if there is one: see castle.js. */
  castled(what, ...a) { if (this.castle) this.castle[what](...a); }

  // ---------- what the game tells ----------
  /** Another round: nothing is left of the last one. on: the same people run on to the next stage of the fort, so they stay where they are. */
  fresh(on = false) { if (this.castle && !on) this.castle.fresh(); if (on) { this.marks = []; this.dirty = true; return; } this.star = -1; this.chunks = []; this.marks = []; this.parts = []; this.cams.clear(); this.clearFloaters(); this.glee = 0; for (const m of this.men) if (m) Object.assign(m, { snow: 0, cheer: 0, sad: 0, loose: null, up: 0, party: 0 }); }
  /** Who stands where. */
  square(S, forts, tree, men, me) {
    if (S.fort && !this.fort()) { this.later = [S, forts, tree, men, me]; this.mine = me; this.empty(); return; } this.later = null; this.build(); const seed = String(S.id).split('').reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) >>> 0, look = S.fort ? LOOKS[seed % 2] : LOOKS[seed % 3], who = JSON.stringify([S.id, S.sides, forts, S.players.map((p, i) => [p.id, p.name, p.color, p.hat, p.t, men[i].out])]); this.S = S; this.forts = forts; this.tree = tree; this.mine = me; this.now = men; this.dirty = true; const spots = S.id + (S.fort ? 'fort' : JSON.stringify(forts)), moved = this.spots !== spots; if (moved) { this.spots = spots; if (this.village) this.strip(this.village); this.village = null; this.mood(SKY[look]); this.look = look; if (!S.fort && this.castle) { this.castle.dispose(); this.castle = null; } }
    if (S.fort) { if (!this.castle) { this.castle = new this.Castle(this); this.scene.add(this.castle.root); } this.castle.setUp(S, look, seed); this.halo = this.castle.place.halo; } if (who === this.key) return; this.key = who;
    if (moved && !S.fort) { this.village = makeVillage(SKY[look], seed, forts.filter(Boolean)); this.halo = this.village.getObjectByName('halo'); this.scene.add(this.village); }
    if (this.corners) this.strip(this.corners); this.corners = (S.fort ? this.posts : makeCorners)(forts.filter((o, i) => !men[i].out), S.players.filter((p, i) => !men[i].out), S.sides, HALF); this.scene.add(this.corners);
    for (const m of this.men) if (m) { m.f.dispose(); m.em.remove(); } this.men = S.players.map((p, i) => { if (men[i].out) return null; const f = new Fighter(p, S.sides ? p.t : null), em = document.createElement('div'); em.className = 'sn-em'; this.tagBox.append(em); this.scene.add(f.root); return { f, em, id: p.id, u: whereAt(men[i], 0), up: 0, snow: men[i].act === SNOW ? 1 : 0, cheer: 0, sad: 0, party: 0, hot: 0, yaw: men[i].yaw, pop: new Float32Array(COLS), shiver: 0, loose: null, tree: 0, nudge: 0, breath: Math.random() * 3, stride: 0 }; });
    this.names.write(S.players.map((p) => ({ name: p.name, ink: hexOf(p) })));
  }
  /** Nobody is here, until there is something to stand on. */
  empty() { for (const m of this.men) if (m) { m.f.dispose(); m.em.remove(); } this.men = []; this.key = ''; this.forts = null; }
  strip(o) { o.removeFromParent(); o.traverse((m) => { if (m.geometry && !m.isInstancedMesh) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); }); }
  spot(i, u, d) { return out(this.forts[i], u, d); }
  buried(i, by) { const m = this.men[i]; if (!m) return; const s = this.spot(i, m.u, 0), own = this.mine.includes(i); m.snow = Math.max(m.snow, 0.25); m.thump = 1; this.burst(s.x, 1.25, s.z, own ? 16 : 34, 4.2, WHITE, { size: 0.42, life: 0.8, g: 9, up: 1.5, drag: 1.2 }); if (!own) this.burst(s.x, 0.9, s.z, 12, 1.6, WHITE, { size: 1.1, life: 0.9, grow: 1.2, a: 0.7, drag: 2 }); this.crumbs(s.x, 1.3, s.z, 7, 3.2); if (by >= 0) this.glee = 1; }
  freed(i) { const m = this.men[i]; if (!m) return; const s = this.spot(i, m.u, 0); this.burst(s.x, 0.8, s.z, 26, 4.5, WHITE, { size: 0.36, life: 0.7, g: 10, up: 2 }); this.crumbs(s.x, 0.7, s.z, 10, 4); m.snow = Math.min(m.snow, 0.3); m.f.squash = 0.35; }
  shaken(i) { const m = this.men[i]; if (!m) return; const s = this.spot(i, m.u, 0); m.hot = 1; this.burst(s.x, 1.0, s.z, 7, 3, WHITE, { size: 0.24, life: 0.55, g: 10, up: 1.4 }); this.crumbs(s.x, 1.0, s.z, 2, 3); }
  /** n blocks of column c of wall i are gone. */
  fall(i, c, n, b) {
    const m = this.men[i]; if (!m || !this.forts[i]) return; this.dirty = true; m.shiver = 1; const h = this.now[i].wall[c], u = (c + 0.5) * WIDE - HALF; for (let r = 0; r < n; r++) { const s = this.spot(i, u, WALL), y = (h + r + 0.5) * HIGH; this.crumbs(s.x, y, s.z, 6, 2.2, b ? (b.vx / 1000) * 0.16 : 0, b ? (b.vz / 1000) * 0.16 : 0, 0.16); this.burst(s.x, y, s.z, 9, 2.2, WHITE, { size: 0.34, life: 0.7, g: 6, up: 0.6, drag: 1.4 }); }
    this.marks = this.marks.filter((k) => k.i !== i || k.c !== c || k.y < h * HIGH - 0.05);
  }
  mend(i, c) { const m = this.men[i]; if (!m) return; this.dirty = true; m.pop[c] = 1; const s = this.spot(i, (c + 0.5) * WIDE - HALF, WALL); this.burst(s.x, this.now[i].wall[c] * HIGH, s.z, 7, 1.4, WHITE, { size: 0.22, life: 0.5, g: 5 }); }
  crumbs(x, y, z, n, v, px = 0, pz = 0, size = 0.1) { for (let k = 0; k < n; k++) { if (this.chunks.length > 150) this.chunks.shift(); const a = Math.random() * 6.283; this.chunks.push({ x: x + (Math.random() - 0.5) * 0.3, y: y + (Math.random() - 0.5) * 0.2, z: z + (Math.random() - 0.5) * 0.3, vx: Math.cos(a) * v * Math.random() * 0.7 + px, vy: Math.random() * v * 0.9, vz: Math.sin(a) * v * Math.random() * 0.7 + pz, r: Math.random() * 6, w: (Math.random() - 0.5) * 14, s: size * (0.45 + Math.random() * 0.75), t: 1.6 + Math.random() * 1.4 }); } }
  /** A ball bursts on something. what: 'wall', 'man', 'heap', 'tree', 'ground'. */
  splat(h, b, what) {
    const r = b.r / 1000, gold = this.golden ? 0xffd23f : 0xffffff, y = Math.max(0.05, h.y), ice = b.kind === 'ice', colors = ice ? [0xb9e6fb, 0xffffff, 0x8fd4ff] : [...WHITE, gold]; this.burst(h.x, y, h.z, Math.round(9 + r * 60), 2.2 + r * 5, colors, { size: 0.17 + r * 0.7, life: 0.55, g: 7, up: 0.7, drag: 1.3 }); this.burst(h.x, y, h.z, 3, 0.7, colors, { size: 0.35 + r * 1.6, life: 0.5, grow: 1.3, a: 0.55 }); if (ice) this.burst(h.x, y, h.z, 12, 4, [0x9fe0ff], { size: 0.16, life: 0.6, glow: true, g: 5 });
    if (this.marks.length > 80) this.marks.shift(); const s = (0.65 + r * 3.4) * (0.85 + Math.random() * 0.3);
    if (what === 'wall' && !ice && b.kind !== 'giant') { const f = this.spot(h.i, h.u, WALL + 0.265), o = this.forts[h.i]; if (h.y < this.now[h.i].wall[h.c] * HIGH) this.marks.push({ i: h.i, c: h.c, x: f.x, y: h.y, z: f.z, rx: 0, ry: o.a, rz: Math.random() * 6, s, t: 14, ink: gold }); } else if (what === 'ground') this.marks.push({ i: -1, x: h.x, y: 0.02, z: h.z, rx: -PI / 2, ry: 0, rz: Math.random() * 6, s: s * 1.1, t: 7, ink: gold });
    if (what === 'tree') { this.burst(h.x, y, h.z, 8, 2.4, [0x1d7347, 0x2a8f58], { size: 0.13, life: 0.8, g: 6 }); const m = this.men[h.i]; if (m) m.rustle = 1; }
  }
  loosen(i, k) { const m = this.men[i]; if (m) { m.loose = { from: k - TREE.fall, to: k }; m.rustle = 1; } }
  dropped(i) { const m = this.men[i]; if (!m) return; m.loose = null; const s = this.spot(i, placeOf(this.tree[i]), 0); this.burst(s.x, 0.7, s.z, 40, 4.5, WHITE, { size: 0.42, life: 0.9, g: 7, up: 1.2, drag: 1.6 }); if (!this.mine.includes(i)) this.burst(s.x, 0.4, s.z, 14, 2.6, WHITE, { size: 1.3, life: 1, grow: 1.6, a: 0.6, drag: 2.2 }); this.crumbs(s.x, 1, s.z, 14, 3.6, 0, 0, 0.17); }
  popped(h) { this.burst(h.x, h.y, h.z, 46, 5.5, GLEE, { size: 0.26, life: 1.3, g: 5, up: 1.5 }); this.burst(h.x, h.y, h.z, 18, 4, [0xffe08a], { size: 0.3, life: 0.7, glow: true }); this.glee = 1; }
  thrown(i, kind) { const m = this.men[i]; if (!m) return; m.f.squash = kind === 'snow' ? 0.1 : 0.25; if (kind === 'fan' || kind === 'ice') { const g = m.f.grip(); this.burst(g.x, g.y, g.z, 14, 3, kind === 'ice' ? [0x9fe0ff, 0xffffff] : WHITE, { size: 0.3, life: 0.5, a: 0.8 }); } }
  jolt(i, v) { const c = this.cams.get(i); if (c) c.shake = Math.max(c.shake, v); else this.shake = Math.max(this.shake, v * 0.4); }
  bump(i, dir) { const m = this.men[i]; if (m) m.nudge = dir; }
  plus(i) { const m = this.men[i]; if (!m || this.split) return; const s = this.spot(i, m.u, 0); this.float(s.x, 2.6, s.z, '+1', 'sn-plus'); }
  cheer(teams, w) { const won = this.S.players.map((p, i) => i).filter((i) => this.men[i] && (w === 'draw' || (teams ? teams.includes(this.S.players[i].t) : this.S.players[i].id === w))), pts = (i) => (this.now && this.now[i] && this.now[i].now) || 0; this.star = won.length ? won.reduce((a, b) => (pts(b) > pts(a) ? b : a)) : -1; // whom the camera goes to
    this.men.forEach((m, i) => { if (!m) return; const p = this.S.players[i], won = teams ? teams.includes(p.t) : w === 'draw' || p.id === w; m.party = won ? 1 : -1; }); this.glee = 3; }
  say(id, face) { const m = this.men.find((m) => m && m.id === id); if (!m) return; m.em.textContent = face; m.em.classList.remove('on'); void m.em.offsetWidth; m.em.classList.add('on'); m.said = 2.4; }

  // ---------- every picture ----------
  frame(dt, f) {
    this.build(); this.time += dt; dt = Math.min(dt, 0.1); if (this.later && this.fort()) this.square(...this.later); const K = this.kit; this.stepParticles(dt); if (!f || !this.forts) { this.split = false; this.look3(dt, null); this.shoot([{ x: 0, y: 0, w: this.w, h: this.h }], [], null); this.adapt(dt); return; }
    const { k, S, F, eyes } = f; this.golden = f.gold; this.now = F.men; for (const n of ['ball', 'ice', 'giant', 'blower', 'crumb', 'splat']) K[n].begin(); this.blobs.begin(); if (this.castle) this.castle.frame(dt, k, S, F, f); this.people(dt, k, S, F, f.rest); this.flying(dt, k, F); this.walls(dt, F, k); this.rubble(dt); this.beasts(dt, k, F); for (const n of ['ball', 'ice', 'giant', 'blower', 'crumb', 'splat']) K[n].end(); this.blobs.end();
    this.flakes.material.uniforms.t.value = this.time; this.split = eyes.length > 1; const watch = !eyes.length || f.rest; if (watch) { this.look3(dt, S, f.card); this.shoot([{ x: 0, y: 0, w: this.w, h: this.h }], [], k); } else this.shoot(eyes.map((e) => e.rect), eyes, k, dt, F); this.adapt(dt);
  }
  /** Everybody, and what they have in their hands. */
  people(dt, k, S, F, rest) {
    const K = this.kit, C = this.castle; F.men.forEach((m, i) => {
      const v = this.men[i], o = this.forts[i]; if (!v || m.out) return; const f = v.f, own = this.mine.includes(i), u = whereAt(m, k), was = v.u; v.u = own ? u : mix(v.u, u, Math.min(1, dt * 22)); const goal = upAt(m, k); v.up = own ? goal : v.up + clamp(goal - v.up, -dt * 10, dt * 13); v.yaw = own ? m.yaw : mix(v.yaw, m.yaw, Math.min(1, dt * 14));
      const run = running(m, k) ? Math.sign(m.p - m.from) : 0; v.stride += Math.abs(v.u - was) * 1.1; v.party = v.party || 0; const party = rest ? v.party : (v.party = 0); v.cheer = mix(v.cheer, party > 0 ? 1 : 0, Math.min(1, dt * 6)); v.sad = mix(v.sad, party < 0 ? 1 : 0, Math.min(1, dt * 4)); const go = C ? C.going(i, k, v) : null, up = Math.max(v.up, v.cheer, v.sad, go ? go.up : 0); v.nudge *= Math.max(0, 1 - dt * 9);
      const s = out(o, v.u + v.nudge * 0.16, 0); if (go) C.step(s, k, i, v); f.root.position.set(s.x, go ? go.y : 0, s.z); if (go) { f.root.rotation.set(go.x, go.a === null ? o.a : go.a, 0, 'YXZ'); v.stride += dt * go.dash * 1.15; } else f.root.rotation.set(0, o.a, 0); const snowed = m.act === SNOW, load = snowed ? null : m.load, throwing = m.act === THROW, since = (k - m.k) / TPS;
      f.pose({ t: this.time, dt, up, wind: m.act === UP ? since : throwing ? 1 : 0, thrown: throwing ? since : -1, pack: m.act === UP ? clamp(since, 0, 1) : 0, run, stride: v.stride, yaw: up > 0.3 && !rest ? v.yaw : v.yaw * 0.4 + run * -0.9, pitch: m.pitch, cheer: v.cheer, sad: v.sad, both: load === 'giant', dash: go ? go.dash : 0 });
      v.snow = clamp(v.snow + (snowed ? dt * 7 : -dt * 5), 0, 1); v.hot = Math.max(0, v.hot - dt * 5); v.thump = Math.max(0, (v.thump || 0) - dt * 4); f.bury(ease(v.snow) * (1 + Math.sin(v.thump * PI) * 0.16), this.time, v.hot);
      if (!snowed && !rest) { // the ball in their hand
        if (load === 'giant') { if (up > 0.4 || throwing) { if (!throwing) { const h = f.grip(V, true); K.giant.put(h.x, h.y + 0.34, h.z, this.time, o.a, 0, 0.46); } } else { const g = out(o, v.u + (v.u > 0.5 ? -0.95 : 0.95), -0.45); K.giant.put(g.x, 0.44, g.z, 0.4, o.a + 1, 0, 0.46); } }
        else if (load) { const g = f.grip(V); if (load === 'ice') { if (!throwing) K.ice.put(g.x, g.y + 0.06, g.z, this.time * 1.4, this.time, 0, 0.17); if (Math.random() < dt * 9) this.puff(g.x, g.y, g.z, (Math.random() - 0.5) * 0.5, 0.3, (Math.random() - 0.5) * 0.5, 0.5, 0.14, 0x9fe0ff, { glow: true }); } else K.blower.put(g.x, g.y, g.z, up > 0.4 ? 0.1 : -0.7, o.a + v.yaw, 0, 1.05); }
        else if (m.act === UP) { const g = f.grip(V), r = sizeAt(k - m.k) * clamp((k - m.k) / 6, 0.3, 1); K.ball.put(g.x, g.y + r * 0.5, g.z, 0, o.a, 0, r, r, r, this.golden ? 0xffd23f : 0xffffff); }
      }
      if (!snowed && (v.breath -= dt) < 0) { v.breath = 2.2 + Math.random() * 1.8; const w = o.a + f.mesh.rotation.y, y = up > 0.5 ? 1.42 : 1.0; for (let j = 0; j < 4; j++) this.puff(s.x - Math.sin(w) * 0.34, y, s.z - Math.cos(w) * 0.34, -Math.sin(w) * (0.35 + j * 0.12), 0.12 + j * 0.03, -Math.cos(w) * (0.35 + j * 0.12), 0.8 + j * 0.12, 0.09, 0xf4f8ff, { grow: 0.28, a: 0.24, drag: 1.6 }); }
      if (run && Math.random() < dt * 40) this.puff(s.x, 0.08, s.z, (Math.random() - 0.5) * 1.2, 0.9 + Math.random(), (Math.random() - 0.5) * 1.2, 0.5, 0.17, 0xf4f8ff, { g: 5 });
      this.blobs.put(s.x, 0.03, s.z, 0, 0, 0, 1.15, 1, 1.15); if (v.said) { v.said = Math.max(0, v.said - dt); }
    });
  }
  /** Balls on their way: exactly where the sums say they are at this moment, in between two ticks as well. */
  flying(dt, k, F) {
    const K = this.kit; this.trail += dt; const puffs = this.trail > 0.022; if (puffs) this.trail = 0;
    for (const b of F.balls) {
      if (b.done || k < b.k) continue; const s = at(b, k, p), r = b.r / 1000, spin = (k - b.k) * 0.13 + b.id; if (b.kind === 'giant') { const w = Math.atan2(-b.vx, -b.vz); K.giant.put(s.x, r, s.z, 0, w, 0, r); K.giant.o.count--; this.roll(K.giant, s.x, r * 0.97, s.z, w, ((k - b.k) / TPS) * (KINDS.giant.v / r), r); if (puffs) for (let j = 0; j < 3; j++) this.puff(s.x + (Math.random() - 0.5) * r * 2, 0.1, s.z + (Math.random() - 0.5) * r, (Math.random() - 0.5) * 2, 1.4 * Math.random() + 0.5, (Math.random() - 0.5) * 2, 0.7, 0.34, 0xf4f8ff, { g: 4, a: 0.8 }); }
      else if (b.kind === 'ice') { K.ice.put(s.x, s.y, s.z, spin, spin * 0.7, 0, r); if (puffs) { this.puff(s.x, s.y, s.z, 0, 0, 0, 0.5, r * 2.6, 0x8fd8ff, { glow: true, grow: -0.3 }); this.puff(s.x, s.y, s.z, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, 0.6, 0.1, 0xffffff, { glow: true }); } }
      else { K.ball.put(s.x, s.y, s.z, spin, spin * 0.6, 0, r, r, r, this.golden ? 0xffd23f : 0xffffff); if (puffs) this.puff(s.x + (Math.random() - 0.5) * r, s.y + (Math.random() - 0.5) * r, s.z + (Math.random() - 0.5) * r, -b.vx * 0.00005, 0.1, -b.vz * 0.00005, 0.42, r * 1.5, this.golden ? 0xffd96a : 0xe6f0ff, { a: 0.5, grow: -0.2, glow: !!this.golden }); }
      const d = r * clamp(3.4 - s.y * 0.35, 1.6, 3.4); this.blobs.put(s.x, 0.035, s.z, 0, 0, 0, d, 1, d);
    }
  }
  /** The giant one really rolls: round the axis across the way it goes. */
  roll(many, x, y, z, yaw, turn, r) { const e = this.er || (this.er = new T.Euler(0, 0, 0, 'YXZ')), Q = this.qr || (this.qr = new T.Quaternion()), M = this.mr || (this.mr = new T.Matrix4()); Q.setFromEuler(e.set(-turn, yaw, 0)); const i = many.o.count++; many.o.setMatrixAt(i, M.compose(V.set(x, y, z), Q, this.sr ? this.sr.setScalar(r) : (this.sr = new T.Vector3(r, r, r)))); }
  walls(dt, F, k = 0) {
    const rise = this.castle ? this.castle.rise(k) : 1, sunk = (1 - rise) * -1.9; if (rise !== this.risen) { this.risen = rise; this.dirty = true; if (this.corners) this.corners.position.y = sunk * 1.3; } let busy = this.dirty; for (const v of this.men) if (v) { if (v.shiver > 0) { v.shiver = Math.max(0, v.shiver - dt * 4); busy = true; } for (let c = 0; c < COLS; c++) if (v.pop[c] > 0) { v.pop[c] = Math.max(0, v.pop[c] - dt * 4.5); busy = true; } } if (!busy) return; this.dirty = false; const { brick, cap, stash } = this.kit; brick.begin(); cap.begin(); stash.begin();
    F.men.forEach((m, i) => {
      const v = this.men[i], o = this.forts[i]; if (!v || m.out) return; for (let c = 0; c < COLS; c++) {
        const n = m.wall[c], u = (c + 0.5) * WIDE - HALF; for (let r = 0; r < n; r++) { const a = hash(i * 71 + c * 13 + r * 5), b = hash(i * 31 + c * 7 + r * 17), fresh = r === n - 1 ? v.pop[c] : 0, w = Math.sin(v.shiver * 20 + c) * v.shiver * 0.02 * (r + 1), s = out(o, u + (a - 0.5) * 0.03 + w, WALL + (b - 0.5) * 0.05), g = 1 - fresh * fresh * 0.8; brick.put(s.x, r * HIGH * 0.985 + fresh * 0.25 + sunk, s.z, (b - 0.5) * 0.05, o.a + (a > 0.5 ? PI : 0) + (b - 0.5) * 0.09, (a - 0.5) * 0.05, 0.985 * g + 0.02, 1.0 * g, 1 * g); }
        if (n) { const s = out(o, u, WALL), a = hash(i * 9 + c); cap.put(s.x, n * HIGH * 0.985 - 0.02 + v.pop[c] * 0.2 + sunk, s.z, 0, o.a + a * 6, 0, 0.9 + a * 0.12, 0.8 + a * 0.5); }
      }
      if (m.pile > 0) { const s = out(o, HALF + 0.66, -0.42), g = 0.55 + 0.45 * (m.pile / 9); stash.put(s.x, 0, s.z, 0, o.a, 0, g); }
    }); for (const n of [brick, cap, stash]) n.end();
  }
  rubble(dt) {
    const K = this.kit; for (const c of this.chunks) { c.t -= dt; c.vy -= 12 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r += c.w * dt; if (c.y < c.s * 0.4) { c.y = c.s * 0.4; if (c.vy < -1) { c.vy *= -0.28; c.w *= 0.5; } else { c.vy = 0; c.w = 0; } c.vx *= Math.max(0, 1 - dt * 9); c.vz *= Math.max(0, 1 - dt * 9); } if (c.t > 0) { const s = c.s * Math.min(1, c.t * 2.5); K.crumb.put(c.x, c.y, c.z, c.r, c.r * 0.7, 0, s); } } if (this.chunks.length && this.chunks[0].t <= 0) this.chunks = this.chunks.filter((c) => c.t > 0);
    for (const m of this.marks) { m.t -= dt; if (m.t > 0) { const s = m.s * Math.min(1, m.t * 1.5); K.splat.put(m.x, m.y, m.z, m.rx, m.ry, m.rz, s, s, s, m.ink); } } if (this.marks.length && this.marks[0].t <= 0) this.marks = this.marks.filter((m) => m.t > 0);
  }
  /** The sleigh, and all who came to watch. */
  beasts(dt, k, F) {
    const s = F.sleigh, L = this.sleigh; L.root.visible = !!s && k >= s.k; if (L.root.visible) { const a = sleighAt(s, k, p), t = this.time; L.root.position.set(a.x, a.y, a.z); L.root.rotation.y = -s.dir * PI / 2; L.body.position.y = 1.2 + Math.sin(t * 5) * 0.06; L.body.rotation.x = Math.sin(t * 5 + 0.6) * 0.035; L.hang.rotation.set(Math.sin(t * 3.1) * 0.12, 0, Math.sin(t * 2.3) * 0.08); L.hang.visible = !s.got; if (Math.random() < dt * 26) this.puff(a.x - s.dir * 1.4, a.y + 1.1 + (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.8, -s.dir * 0.8, -0.2, 0, 1.1, 0.13 + Math.random() * 0.1, 0xffe08a, { glow: true, g: 0.5 }); if (!s.got && Math.random() < dt * 7) this.puff(a.x + (Math.random() - 0.5) * 1.2, a.y + (Math.random() - 0.5) * 1.0, (Math.random() - 0.5) * 1.1, 0, 0.1, 0, 0.6, 0.2, 0xfff3c0, { glow: true }); this.blobs.put(a.x, 0.035, 0, 0, 0, 0, 2.2, 1, 1.4); }
    this.glee = Math.max(0, this.glee - dt * 0.8); const g = Math.min(1, this.glee); this.crowd.forEach((m) => m.begin()); (this.village ? this.village.userData.stands : []).forEach((c, j) => { const t = this.time * (g > 0.1 ? 8 : 1.6) + c.hop, h = g > 0.1 ? Math.abs(Math.sin(t)) * 0.3 * g : Math.max(0, Math.sin(t) - 0.93) * 1.5; this.crowd[j % 2].put(c.x, c.y + h, c.z, 0, c.a + Math.sin(this.time * 0.7 + c.hop) * 0.25, Math.sin(this.time * 2.2 + c.hop) * 0.05, c.s); this.blobs.put(c.x, c.y + 0.05, c.z, 0, 0, 0, 0.9, 1, 0.9); }); this.crowd.forEach((m) => m.end());
  }
  /** The trees behind the walls. The one behind yourself you do not see: it would be in front of your eyes. */
  trees(k, hide) {
    const { fir, load } = this.kit; fir.begin(); load.begin(); if (!this.castle) this.men.forEach((v, i) => {
      if (!v) return; const o = this.forts[i], m = this.now[i], w = (v.rustle || 0) * Math.sin(this.time * 38) * 0.07, s = out(o, placeOf(this.tree[i]), TREE.d - 0.25), own = i === hide; if (!own) fir.put(s.x, -0.05, s.z, w * 0.5, o.a, w, 1.02);
      if (v.loose && k !== null) { const t = clamp((k - v.loose.from) / (v.loose.to - v.loose.from), 0, 1), a = ease(clamp(t / 0.5, 0, 1)), b = clamp((t - 0.4) / 0.6, 0, 1), g = out(o, placeOf(this.tree[i]), mix(TREE.d - 0.25 + a * 0.35, 0, b)); load.put(g.x, 2.62 - b * b * 2.1, g.z, -a * 0.25 - b * 0.7, o.a, w * 2 * (1 - b), 1 + b * 0.12); } else if (!own) { const t = k === null ? 1 : clamp((k - (m.tree || 0)) / 90, 0, 1); if (t > 0) load.put(s.x, 2.62, s.z, w * 0.5, o.a, w, 1.02 * ease(t)); }
    }); fir.end(); load.end();
  }

  // ---------- who looks from where ----------
  /** From above, for whoever only watches, and between two rounds. */
  /** The whole square. With a card on the screen, everybody moves aside for it. */
  look3(dt, S, card = false) {
    this.aside += ((card ? 1 : 0) - this.aside) * (1 - Math.exp(-dt * 6)); if (this.castle && S) return this.castle.wide(dt, this.camera); if (S && this.star >= 0 && this.men[this.star] && this.forts[this.star]) return this.winner(dt);
    this.spin += dt; const c = this.camera, tall = this.w < this.h, sides = S && S.sides, wide = this.forts ? Math.max(...this.forts.filter(Boolean).map((o) => Math.hypot(o.x, o.z))) : 6, more = Math.max(0, wide - 6.2), a = (tall ? 0.45 : sides ? PI / 2 : 1.1) + Math.sin(this.spin * 0.09) * 0.32, r = tall ? 15.5 + more * 0.6 : 11.6 + more * 1.1, y = tall ? 12.5 + more : 5.6 + more * 0.9 + Math.sin(this.spin * 0.13) * 0.4; c.aspect = this.w / this.h; c.fov = tall ? 62 : 47; c.position.set(Math.sin(a) * r, y, Math.cos(a) * r); this.shake = Math.max(0, this.shake - dt * 2.5); if (this.shake) { c.position.x += Math.sin(this.time * 61) * this.shake * 0.1; c.position.y += Math.sin(this.time * 47) * this.shake * 0.1; } c.lookAt(0, tall ? 0.2 : 0.75, 0); this.beside(c, tall);
  }
  /** Makes room for the card: at the top of a phone that stands up, on the left of anything that is wide. */
  beside(c, tall) { c.setViewOffset(this.w, this.h, tall ? 0 : -this.w * 0.17 * this.aside, tall ? -this.h * 0.2 * this.aside : 0, this.w, this.h); }
  /** Whoever won the round, from the front, jumping for joy. */
  winner(dt) {
    this.spin += dt; const i = this.star, m = this.men[i], c = this.camera, tall = this.w < this.h, u = Math.sin(this.spin * 0.45), eye = this.spot(i, m.u + u * 1.5, tall ? 6.4 : 6), at = this.spot(i, m.u, 0); this.shake = 0; c.aspect = this.w / this.h; c.fov = tall ? 58 : 44; c.position.set(eye.x, 2.1 + 0.15 * Math.sin(this.spin * 0.7), eye.z); c.lookAt(at.x, 1.35, at.z); this.beside(c, tall);
  }
  /** Over the shoulder of player e.i. */
  behind(e, dt, k, F) {
    const m = F.men[e.i], v = this.men[e.i], o = this.forts[e.i], C = this.camera, J = this.castle; if (C.view) C.clearViewOffset(); const asp = e.rect.w / e.rect.h; let c = this.cams.get(e.i); const follow = J ? (e.pal ? 0.45 : 0.72) : this.S.sides ? 0.62 : 0.78, snowed = m.act === SNOW ? 1 : 0; if (!c) this.cams.set(e.i, (c = { u: v.u, up: 0, yaw: m.yaw * follow, pitch: 0, shake: 0, snow: 0, pack: 0 }));
    const s = (r) => 1 - Math.exp(-dt * r); c.u += (v.u - c.u) * s(13); c.up += ((J ? Math.max(v.up, J.running(k)) : v.up) - c.up) * s(24); c.yaw += (e.yaw * follow - c.yaw) * s(15); c.pitch += (e.pitch - c.pitch) * s(12); c.snow += (snowed - c.snow) * s(7); c.pack += (e.pack - c.pack) * s(8); c.shake = Math.max(0, c.shake - dt * 2.6); const t = this.time, narrow = asp < 0.8 ? 1 : 0;
    const a = o.a + c.yaw, at0 = J ? J.step(out(o, c.u, 0), k, e.i, null) : out(o, c.u, 0), S1 = Math.sin(a), C1 = Math.cos(a), du = mix(0.0, mix(0.66, 0.78, narrow), c.up) - c.snow * 0.5, d = -(mix(3.15, 2.75, c.up) + narrow * mix(0.35, 0.75, c.up)) + c.pack * 0.22, y = mix(1.98, 2.36, c.up) + Math.sin(t * 1.3) * 0.012 + c.snow * 0.25, j = c.shake * c.shake * 0.12;
    C.position.set(at0.x + C1 * du - S1 * d + Math.sin(t * 71) * j, y + Math.sin(t * 57) * j, at0.z - S1 * du - C1 * d + Math.sin(t * 63) * j); C.rotation.set(mix(-0.2, -0.13 + c.pitch * 0.3, c.up) - c.snow * 0.1 - narrow * 0.05, a, Math.sin(t * 49) * j * 0.3 + Math.sin(t * 0.7) * 0.003); C.fov = clamp((2 * Math.atan(Math.tan(0.4) / asp) * 180) / PI, 50, 71) - c.pack * 4; if (J) J.eye(C, c, asp, k); C.aspect = asp; C.updateProjectionMatrix();
    if (e.rect.turn) { C.projectionMatrix.elements[0] *= -1; C.projectionMatrix.elements[5] *= -1; C.projectionMatrixInverse.copy(C.projectionMatrix).invert(); }
  }
  /** One picture, with a part for everybody who looks. It is made in draw(), as in every other game. */
  shoot(rects, eyes, k, dt = 0, F = null) { this.due = Math.min(0.1, (this.due || 0) + dt); this.shot = [rects, eyes, k, F]; this.draw(); if (rects.length > 1) this.clearFloaters(); else this.placeFloaters(dt || 0.016); }
  draw() {
    if (!this.shot) return super.draw(); const [rects, eyes, k, F] = this.shot, dt = this.due, r = this.r, two = rects.length > 1, H = this.h, auto = r.shadowMap.autoUpdate; r.setScissorTest(two); this.turned = two;
    rects.forEach((q, n) => {
      const e = eyes[n], y = H - q.y - q.h; if (e) this.behind(e, dt, k, F); this.camera.updateMatrixWorld(); r.setViewport(q.x, y, q.w, q.h); if (two) r.setScissor(q.x, y, q.w, q.h); if (this.dome) this.dome.position.copy(this.camera.position); this.flakes.material.uniforms.eye.value.copy(this.camera.position); const tall = q.h * r.getPixelRatio(); this.flakes.material.uniforms.tall.value = tall; if (this.halo) this.halo.userData.tall.value = tall;
      if (this.forts) { this.trees(k, e ? e.i : -1); this.signs(e, k); } this.aims.forEach((a, j) => { a.root.visible = !!e && j === n && !!e.arc; }); if (e && e.arc) this.arc(this.aims[n], e, k); this.partMat.uniforms.px.value = r.getPixelRatio() * (q.h / 900 + 0.25) * (e ? 1 : 0.9); if (n) r.shadowMap.autoUpdate = false; r.render(this.scene, this.camera); this.bubbles(q, e, n === 0);
    }); r.shadowMap.autoUpdate = auto; if (two) { r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); } this.shot = null; this.due = 0;
  }
  /** Names over the heads. Over your own there is none. */
  signs(e, k) { let n = 0; if (k !== null) this.men.forEach((v, i) => { if (!v || (e && e.i === i)) return; const s = this.castle ? this.castle.step(out(this.forts[i], v.u, 0), k, i, null) : out(this.forts[i], v.u, 0), pal = e && (this.castle || (this.S.sides && this.S.players[i].t === this.S.players[e.i].t)); this.names.put(n++, i, s.x, 1.98 + v.up * 0.32 + v.cheer * 0.3, s.z, pal ? 0.7 : 1); }); this.names.o.material.uniforms.big.value = e ? (this.split ? 1.25 : 1) : 1.05; this.names.end(n); }
  /** What somebody has to say, over their head. */
  bubbles(q, e, first) { for (const [i, v] of this.men.entries()) { if (!v) continue; if (!v.said) { if (v.em.style.display !== 'none') v.em.style.display = 'none'; continue; } if (!first) continue; const s = out(this.forts[i], v.u, 0); V.set(s.x, 2.5, s.z).project(this.camera); const on = V.z < 1 && Math.abs(V.x) < 0.95 && Math.abs(V.y) < 0.95; v.em.style.display = on ? '' : 'none'; if (on) v.em.style.transform = `translate(${(q.x + ((V.x + 1) / 2) * q.w).toFixed(1)}px,${(q.y + ((1 - V.y) / 2) * q.h).toFixed(1)}px)`; } }
  /** The way the ball will go: dots that run along it, and a ring where it comes down. */
  arc(A, e, k) {
    let n = 0; const E = this.camera.position, tall = Math.min(1.25, 520 / e.rect.h + 0.35), size = 0.0064 * tall; for (const [j, { b, end }] of e.arc.entries()) { const last = end.k, rolls = KINDS[b.kind].rolls, gap = Math.max(11, Math.min(e.rect.w, e.rect.h) * 0.038) * (e.arc.length > 1 ? 1.7 : 1); let left = gap * ((this.time * 2.2) % 1), px = null, py = 0; // evenly spread over the screen, however far away they are
      for (let t = b.k + (rolls ? 6 : 2); t < last && n < 44; t += 0.5) { const s = at(b, t, p), y = rolls ? 0.12 : s.y; V.set(s.x, y, s.z); const d = V.distanceTo(E); V.project(this.camera); const x = V.x * e.rect.w * 0.5, v = V.y * e.rect.h * 0.5; if (px !== null) { left -= Math.hypot(x - px, v - py); if (left <= 0) { left = gap; A.dot(n++, s.x, y, s.z, size * d); } } px = x; py = v; } if (j === (e.arc.length - 1) / 2) { const d = Math.hypot(end.x - E.x, end.y - E.y, end.z - E.z), hot = end.hot || end.what === 'man' || end.what === 'gift' || end.what === 'tree', s = d * 0.075 * tall * (hot ? 1.25 + Math.sin(this.time * 14) * 0.12 : 1); A.ring.position.set(end.x, Math.max(0.15, end.y), end.z); A.ring.scale.set(s, s, 1); A.ring.material.color.set(hot ? 0xffd23f : 0xffffff); } } A.end(n);
    const golden = e.pack > 0.98; A.dots.material.color.set(golden ? 0xffe27a : 0xffffff);
  }
}
