// The picture of thin ice: three layers of tiles over dark water, gingerbread people who run for it, and a camera that finds them.
import * as T from '../../vendor/three.min.js';
import { Scene3D, lerp } from '../scene.js';
import { SKY, skyDome } from '../sky.js';
import { COLORS, css, makeCrown, shared } from '../models.js';
import { clock, spy, makeSnow, makeScenery, makeBlobs, drift } from '../golf/models.js';
import { pond, makeLayer, makeShore, makeWater, makeCookie, makeGift, makeRing, pose } from './models.js';
import { lake, under, WHOLE, TPS, DROP } from './sim.js';

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), back = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2), turn = (a, b, f) => a + (((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) * f;
const PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0], ICE = [0xffffff, 0xd6efff, 0xa9dcff, 0x7fc4f7];
const FLY = 36, SLOTS = 14; // how long a snowball is on its way, in ticks; places to float around the lake

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 14, near: 0.5, far: 260, fov: [58, 44] });
    this.stage = new T.Group(); this.scene.add(this.stage, this.sun.target); this.leaders = new Set(); this.men = []; this.layers = []; this.gifts = new Map(); this.rings = []; this.fell = []; this.flakes = 0; this.near = 0; this.eye = new T.Vector3(0, 20, -20); this.to = new T.Vector3(); this.mid = new T.Vector3(); this.m4 = new T.Matrix4(); this.q4 = new T.Quaternion(); this.e4 = new T.Euler(); this.s4 = new T.Vector3(); this.b = new T.Vector3();
    this.blobs = makeBlobs(24); this.scene.add(this.blobs); const ball = new T.SphereGeometry(0.2, 12, 9), white = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fa8c0, emissiveIntensity: 0.3 }); this.snow = Array.from({ length: 8 }, () => { const m = new T.Mesh(ball, white); m.visible = false; m.castShadow = true; this.scene.add(m); return m; }); this.ray = new T.Raycaster();
  }

  // ---------- a new round ----------
  backdrop(t) { skyDome(this, t); }
  soil(x, z) { return this.C && Math.hypot(x - this.L.cx, z - this.L.cz) > this.C.R + 1 ? drift(this.C, x, z) : -0.04; }
  strip(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material !== shared && !m.material.userData.keep) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
  setLake(M, mine) {
    this.made = null; this.clearFloaters(); this.strip(this.stage); this.stage.clear(); const L = (this.L = lake(M.lake, M.on.length)), C = (this.C = pond(L, M.id + M.r)), look = SKY[C.sky]; this.mood(look); this.sunDir = new T.Vector3(...look.dir).multiplyScalar(0.9);
    const around = makeScenery(C, look); this.water = makeWater(C, L, look); this.stage.add(around, makeSnow(C, look, around.userData.lamps), makeShore(C, L, look), this.water.o); spy.value.set(0, 0, 0, 0); this.wetAt = 0;
    // Which tile is which in the picture.
    this.layers = Array.from({ length: L.n }, (_, f) => ({ f, list: L.tiles.map((t, i) => i).filter((i) => L.tiles[i].f === f), see: 1 })); this.slot = []; for (const l of this.layers) { l.list.forEach((i, k) => { this.slot[i] = k; }); l.o = makeLayer(l.f, l.list.length, look); this.stage.add(l.o); }
    this.was = L.tiles.map(() => WHOLE); this.since = L.tiles.map(() => 0); this.state = L.tiles.map(() => 0); this.grow = new Map(); this.hit = new Map(); this.rise = 0; // state: 0 whole, 1 cracking, 2 falling, 3 gone
    for (const g of this.gifts.values()) { this.scene.remove(g.root); this.strip(g.root); } this.gifts.clear(); for (const r of this.rings) { this.scene.remove(r.o); this.strip(r.o); } this.rings = []; for (const m of this.snow) m.visible = false;
    this.setPeople(M, mine); this.fresh = true; this.near = 0; this.tiles({ tick: -1e6, gone: this.was }, 0); this.made = M.n;
  }
  setPeople(M, mine) {
    for (const k of this.men) if (k) { this.scene.remove(k.root, k.ring0); this.strip(k.root); this.strip(k.ring0); k.tag.remove(); } this.men = [];
    this.men = M.players.map((p, i) => {
      if (!M.on.includes(i)) return null; const ink = COLORS[p.color % 8].hex, k = makeCookie(ink, p.hat % 8), t = document.createElement('div'), b = document.createElement('b'), em = document.createElement('em'), own = mine.includes(i); t.className = 'tag ic-tag' + (own ? ' own' : ''); t.style.setProperty('--c', css(ink)); b.textContent = p.name; t.append(b, em); this.tagBox.append(t);
      if (this.leaders.has(p.id)) { const c = makeCrown(); c.scale.setScalar(0.36); c.position.y = 1.62 - 0.94 + 0.45; k.head.add(c); } const solo = own && mine.length === 1; k.ring0 = makeRing(0.4, own ? 0.56 : 0.5, solo ? 0xffffff : ink, own ? 0.95 : 0.6); this.scene.add(k.root, k.ring0);
      return Object.assign(k, { tag: t, em, i, own, h: 0, step: i, joy: 0, swim: 0, t0: i * 1.7, look: 0 });
    });
  }

  // ---------- things Play asks for ----------
  say(i, face) { const k = this.men[i]; if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); }
  hop(i) { const k = this.men[i]; if (k) this.burst(k.root.position.x, k.root.position.y + 0.08, k.root.position.z, 7, 1.5, ICE, { g: 5, size: 0.13, life: 0.4 }); }
  land(x, y, z, hard) { this.burst(x, y + 0.1, z, hard ? 26 : 7, hard ? 3.4 : 1.6, ICE, { g: 8, up: hard ? 1.4 : 0.5, size: hard ? 0.24 : 0.14, life: hard ? 0.7 : 0.4 }); if (hard) { this.ring(x, y + 0.04, z, 0xffffff, 3.4); this.shake = Math.max(this.shake, 0.35); } }
  splash(i, own) { const k = this.men[i]; if (!k) return; const { x, z } = k.root.position; this.wet(x, z); for (const [n, v, up] of [[38, 2.4, 6.5], [30, 4.2, 3]]) this.burst(x, 0.1, z, n, v, [0xffffff, 0xd8f0ff, 0x9fd4f5], { g: 12, up, size: 0.34, life: 1.1 }); if (own) this.shake = Math.max(this.shake, 0.5); k.swim = 0.001; k.from = null; }
  wet(x, z) { if (this.water) this.water.spots[this.wetAt++ % 8].set(x, z, 0); }
  ring(x, y, z, ink, v, t = 0) { const o = makeRing(0.84, 1, ink, 0.85); this.scene.add(o); this.rings.push({ o, x, y, z, v, t }); }
  got(kind, x, y, z) { const c = { cocoa: [0xff9a55, 0xffd9b0], feather: [0xfff3c0, 0xffffff], frost: [0x8fe9ff, 0xffffff] }[kind]; this.burst(x, y + 0.6, z, 30, 3, c, { up: 1.5, size: 0.26, life: 0.9, glow: true }); this.ring(x, y + 0.05, z, c[0], kind === 'frost' ? 7 : 3); }
  gone1(x, y, z) { this.burst(x, y + 0.3, z, 12, 1.4, ICE, { g: 2, size: 0.2, life: 0.6 }); }
  cheer(i) { const k = this.men[i]; if (!k) return; k.joy = 3; const p = k.root.position; this.burst(p.x, p.y + 1, p.z, 80, 6, PARTY, { g: 9, up: 6, size: 0.28, life: 1.6 }); }
  party() { for (let k = 0; k < 8; k++) setTimeout(() => { if (!this.C) return; const a = k * 2.4, x = this.L.cx + Math.sin(a) * 6, z = this.L.cz + Math.cos(a) * 6, y = this.L.high(0) + 3 + (k % 3); this.fireball(x, y, z, 1.1, PARTY[k % 6]); this.burst(x, y, z, 44, 7, [PARTY[k % 6], 0xffffff], { g: 5, size: 0.36, life: 1.3, glow: true }); }, 100 + k * 240); }
  /** The tile under a point of the screen, on the highest layer that still has one there. */
  pick(px, py) {
    const L = this.L; if (!L) return -1; this.ray.setFromCamera({ x: (px / this.w) * 2 - 1, y: 1 - (py / this.h) * 2 }, this.camera); const { origin: o, direction: d } = this.ray.ray; if (d.y > -0.01) return -1;
    for (let f = 0; f < L.n; f++) { if (this.layers[f].see < 0.3) continue; const t = (L.high(f) - o.y) / d.y, i = under(L, f, o.x + d.x * t, o.z + d.z * t); if (i >= 0 && this.state[i] < 2) return i; } return -1;
  }

  // ---------- every frame ----------
  /** g: { S, tick, gone, men, watch, gifts, balls, lead, crowd } men: who is where, as Play has worked it out. */
  frame(dt, g) {
    this.time += dt; if (!this.made || !g.S || this.made !== g.S.n) { if (this.C && this.dome) this.dome.position.copy(this.camera.position); return this.draw(); }
    clock.value = this.time % 600; this.water.t.value = this.time % 3600; for (const s of this.water.spots) s.z += dt; this.shade = 0; this.tiles(g, dt); this.crowd(dt, g); this.things(dt, g); this.look(dt, g); this.dome.position.copy(this.camera.position); this.blobs.count = this.shade; this.blobs.instanceMatrix.needsUpdate = true;
    this.rings = this.rings.filter((r) => { r.t += dt; if (r.t > 0.7) { this.scene.remove(r.o); this.strip(r.o); return false; } if (r.t < 0) return true; r.o.visible = true; r.o.position.set(r.x, r.y, r.z); r.o.scale.setScalar(0.4 + r.t * r.v); r.o.material.opacity = 0.85 * (1 - r.t / 0.7); return true; });
    this.snowfall(dt); this.stepParticles(dt); this.draw(); this.labels(g); this.placeFloaters(dt); this.adapt(dt);
  }
  blob(x, y, z, w) { if (this.shade < 24) this.blobs.setMatrixAt(this.shade++, this.m4.compose(this.b.set(x, y, z), this.q4.identity(), this.s4.set(w, 1, w))); }
  lay(i, y = 0, rx = 0, rz = 0, s = 1) { const t = this.L.tiles[i]; this.layers[t.f].o.setMatrixAt(this.slot[i], this.m4.compose(this.b.set(t.x, this.L.high(t.f) + y, t.z), this.q4.setFromEuler(this.e4.set(rx, ((i * 5) % 6) * (Math.PI / 3), rz)), this.s4.set(s, s, s))); this.layers[t.f].dirty = true; }
  crack(i, v) { const t = this.L.tiles[i], a = this.layers[t.f].o.geometry.attributes.crack; a.array[this.slot[i]] = v; this.layers[t.f].inked = true; }
  /** How far a tile is out of place while the lake puts itself together. */
  lift(i) { if (this.rise >= 1.7) return 0; const t = this.L.tiles[i], d = Math.hypot(t.x - this.L.cx, t.z - this.L.cz) / this.L.reach; return -(1 - back(Math.min(1, (this.rise - d * 0.7 - t.f * 0.08) / 0.75))) * 5; }
  /** Whole, cracking, falling or gone. Only what changes is moved. */
  tiles(g, dt) {
    const L = this.L, n = L.tiles.length, building = this.rise < 1.7; if (building) { this.rise += dt; for (let i = 0; i < n; i++) this.lay(i, this.lift(i)); }
    for (let i = 0; i < n; i++) {
      const at = g.gone[i]; if (at !== this.was[i]) { const old = this.was[i]; this.was[i] = at; if (at === WHOLE) { if (this.state[i] > 1) this.grow.set(i, 0); else this.lay(i); this.state[i] = 0; this.crack(i, 0); continue; } if (old === WHOLE) { this.state[i] = g.tick > at + 60 ? 3 : 1; this.since[i] = Math.min(g.tick, at - 6); const h = this.hit.get(i); if (h) { this.since[i] = h; this.hit.delete(i); } if (this.state[i] === 3) { this.lay(i, 0, 0, 0, 0); continue; } } }
      if (!this.state[i] || this.state[i] === 3) continue; const t = L.tiles[i], seed = (i * 0.618) % 1;
      if (this.state[i] === 1) {
        if (g.tick >= at) { this.state[i] = 2; if (g.fell) g.fell.push(i); this.crack(i, 1); this.burst(t.x, L.high(t.f) - 0.1, t.z, this.layers[t.f].see > 0.5 ? 9 : 3, 1.5, ICE, { g: 9, size: 0.17, life: 0.6 }); }
        else if (g.tick >= this.since[i]) { const k = (g.tick - this.since[i]) / Math.max(1, at - this.since[i]), j = k > 0.5 ? (k - 0.5) * 0.09 : 0; this.crack(i, 0.2 + 0.8 * k); this.lay(i, -0.05 * Math.min(1, k * 4) - k * 0.05 + Math.sin(this.time * 61 + i) * j * 0.4, Math.sin(this.time * 47 + i * 3) * j, Math.cos(this.time * 53 + i * 5) * j); }
      } else {
        const s = (g.tick - at) / TPS, y = -7.5 * s * s, floor = t.f < L.n - 1 ? -DROP + 0.35 : -L.high(t.f); this.lay(i, y, (seed - 0.5) * s * 3.2, (((i * 0.37) % 1) - 0.5) * s * 3.2, 1 - Math.min(0.35, s * 0.5));
        if (y < floor || s > 1.2) { this.state[i] = 3; this.lay(i, 0, 0, 0, 0); const h = L.high(t.f) + floor; if (t.f === L.n - 1) { this.wet(t.x, t.z); this.burst(t.x, 0.1, t.z, 10, 1.6, [0xffffff, 0xbfe6ff], { g: 10, up: 3, size: 0.24, life: 0.7 }); } else if (under(L, t.f + 1, t.x, t.z) >= 0) this.burst(t.x, h, t.z, 9, 2.2, ICE, { g: 9, up: 1, size: 0.18, life: 0.5 }); }
      }
    }
    for (const [i, k] of this.grow) { const q = Math.min(1, k + dt * 2.6); this.lay(i, 0, 0, 0, Math.max(0.01, back(q))); if (q >= 1) this.grow.delete(i); else this.grow.set(i, q); if (!k) { const t = L.tiles[i]; this.burst(t.x, L.high(t.f) + 0.1, t.z, 4, 1, [0xbff3ff, 0xffffff], { up: 1, size: 0.18, life: 0.7, glow: true }); } }
    for (const l of this.layers) { if (l.dirty) { l.o.instanceMatrix.needsUpdate = true; l.dirty = false; } if (l.inked) { l.o.geometry.attributes.crack.needsUpdate = true; l.inked = false; } }
  }
  /** Everybody: running, hopping, falling, or floating in a rubber ring. */
  crowd(dt, g) {
    const L = this.L; for (const k of this.men) {
      if (!k) continue; const m = g.men[k.i]; if (!m) { k.root.visible = k.ring0.visible = false; continue; } k.root.visible = true; k.joy = Math.max(0, k.joy - dt); const t = this.time + k.t0;
      if (m.wet) {
        if (!k.from) { const a = Math.atan2(m.x - L.cx, m.z - L.cz), taken = this.men.filter((q) => q && q !== k && q.berth !== undefined).map((q) => q.berth); let best = 0, d = 99; for (let s = 0; s < SLOTS; s++) { if (taken.includes(s)) continue; const e = Math.abs(turn(0, (s / SLOTS) * 2 * Math.PI - a, 1)); if (e < d) { d = e; best = s; } } k.berth = best; k.from = [m.x, m.z]; k.swim = g.tick - m.wet > 4 * TPS ? 9 : 0.001; }
        k.swim += dt; const a = (k.berth / SLOTS) * 2 * Math.PI, r = L.reach + 1.9, q = ease((k.swim - 0.9) / 3.4), x = lerp(k.from[0], L.cx + Math.sin(a) * r, q), z = lerp(k.from[1], L.cz + Math.cos(a) * r, q), dive = k.swim < 0.9 ? -1.3 * Math.sin(Math.min(1, k.swim / 0.9) * Math.PI) : 0; if (q > 0 && q < 1 && Math.random() < dt * 5) this.wet(x, z);
        const face = q > 0 && q < 0.96 ? Math.atan2(L.cx + Math.sin(a) * r - k.from[0], L.cz + Math.cos(a) * r - k.from[1]) : a + Math.PI; k.h = turn(k.h, face, 1 - Math.exp(-dt * 4)); k.root.position.set(x, 0.06 + dive + Math.sin(t * 1.9) * 0.06, z); k.root.rotation.y = k.h + Math.PI; pose(k, { swim: 1, t, joy: Math.min(1, k.joy), look: Math.sin(t * 0.7) * 0.4 }); k.ring0.visible = false; continue;
      }
      k.berth = undefined; k.from = null; const v = Math.hypot(m.vx, m.vz), here = this.rise < 1.7 ? under(L, m.f, m.x, m.z) : -1, y = m.y + (here >= 0 ? this.lift(here) : 0); k.h = turn(k.h, m.h, this.fresh ? 1 : 1 - Math.exp(-dt * 15)); k.step += v * dt * 3.3; const air = m.on ? 0 : 1, fall = !m.on && m.vy < -3 && m.y < L.high(m.f) + 0.1 ? 1 : m.off ? 0.7 : 0;
      k.air = lerp(k.air || 0, air, 1 - Math.exp(-dt * 20)); k.fall = lerp(k.fall || 0, fall, 1 - Math.exp(-dt * 12)); const sq = (k.sq = Math.max(0, (k.sq || 0) - dt * 4)); if (m.on && k.wasUp) k.sq = 1; k.wasUp = !m.on; const hop = k.joy > 0 && m.on ? Math.abs(Math.sin(t * 9)) * 0.4 * Math.min(1, k.joy) : 0;
      k.root.position.set(m.x, y + hop - (m.off ? 0.03 * m.off : 0), m.z); k.root.rotation.y = k.h + Math.PI; const big = this.big || 1; k.root.scale.set(0.62 * big * (1 + sq * 0.16), 0.62 * big * (1 - sq * 0.22 + k.air * 0.05), 0.62 * big * (1 + sq * 0.16)); pose(k, { step: k.step * (m.off ? 3 : 1), v: Math.min(1, v / 3.6), air: k.air, fall: k.fall, joy: k.joy > 0 ? Math.min(1, k.joy) : 0, t, look: v < 0.4 ? Math.sin(t * 0.8) * 0.5 : 0 });
      // Its shade, on whatever is under it: that is how you see where a hop is going to end.
      let floor = -0.03; for (let f = m.f; f < L.n; f++) { const i = under(L, f, m.x, m.z); if (i >= 0 && g.gone[i] > g.tick && L.high(f) <= m.y + 0.1) { floor = L.high(f); break; } } const up = Math.max(0, m.y - floor), w = Math.max(0.35, 1 - up * 0.12) * big; this.blob(m.x, floor + 0.025, m.z, 0.9 * w); k.ring0.visible = this.rise >= 1.2; k.ring0.position.set(m.x, floor + 0.035, m.z); k.ring0.scale.setScalar(w * (m.light ? 1.25 + Math.sin(t * 12) * 0.1 : 1));
      if (m.fast && m.on && v > 1 && Math.random() < dt * 30) this.puff(m.x, y + 0.15, m.z, 0, 0.6, 0, 0.5, 0.2, 0xffa050, { glow: true, a: 0.7 }); if (m.light && Math.random() < dt * 22) this.puff(m.x + (Math.random() - 0.5) * 0.6, y + 0.2 + Math.random() * 0.7, m.z + (Math.random() - 0.5) * 0.6, 0, 0.7, 0, 0.7, 0.16, 0xfff0a8, { glow: true }); if (m.on && v > 2.5 && Math.random() < dt * 9) this.puff(m.x, y + 0.06, m.z, -m.vx * 0.2, 0.5, -m.vz * 0.2, 0.35, 0.12, 0xffffff, { g: 2, a: 0.7 });
    }
  }
  /** What lies on the ice, and the snowballs in the air. */
  things(dt, g) {
    const L = this.L, seen = new Set(); for (const q of g.gifts) { seen.add(q.id); let o = this.gifts.get(q.id); if (!o) { o = { ...makeGift(q.kind), t: 0 }; this.scene.add(o.root); this.gifts.set(q.id, o); } o.t += dt; const t = L.tiles[q.tile], late = q.till - g.tick < 2 * TPS && Math.sin(this.time * 16) < 0; o.root.position.set(t.x, L.high(t.f), t.z); o.root.scale.setScalar(back(o.t * 2.4) * (this.big || 1)); o.m.rotation.set(q.kind === 'cocoa' ? 0 : 0.15, this.time * 1.8, 0); o.m.position.y = (q.kind === 'frost' ? 0.72 : 0.22) + Math.sin(this.time * 3) * 0.08; o.m.visible = !late; o.glow.scale.setScalar(1 + Math.sin(this.time * 5) * 0.09); o.root.visible = this.layers[t.f].see > 0.3; }
    for (const [id, o] of this.gifts) if (!seen.has(id)) { this.scene.remove(o.root); this.strip(o.root); this.gifts.delete(id); }
    this.snow.forEach((m, n) => { const q = g.balls[n]; m.visible = false; if (!q) return; const k = this.men[q.i], t = L.tiles[q.tile], u = (g.tick - q.at) / FLY; if (!k || u < 0 || u > 1) return; const a = k.root.position, y1 = L.high(t.f); m.visible = true; m.position.set(lerp(a.x, t.x, u), lerp(a.y + 0.8, y1, u) + Math.sin(u * Math.PI) * 3.2 + (y1 - a.y) * Math.sin(u * Math.PI) * 0.35, lerp(a.z, t.z, u)); if (Math.random() < dt * 40) this.puff(m.position.x, m.position.y, m.position.z, 0, 0, 0, 0.4, 0.14, 0xffffff, { g: 2 }); });
  }
  thrown(i, tile, at) { this.hit.set(tile, at + FLY); const k = this.men[i]; if (k) k.joy = Math.max(k.joy, 0.5); }
  splat(tile) { const t = this.L.tiles[tile], y = this.L.high(t.f); this.burst(t.x, y + 0.1, t.z, 26, 3, [0xffffff, 0xeaf6ff], { g: 9, up: 1.6, size: 0.24, life: 0.7 }); this.ring(t.x, y + 0.05, t.z, 0xffffff, 2.4); }

  // ---------- the camera ----------
  /** One person here: over their shoulder, and always from the same side, so that up on the screen stays up on the ice. Otherwise: the whole lake. */
  look(dt, g) {
    const L = this.L, up = this.w < this.h, me = g.watch >= 0 ? g.men[g.watch] : null, on = g.men.filter((m, i) => m && !m.wet && this.men[i]), V = (x, y, z) => new T.Vector3(x, y, z), rate = (v) => (this.fresh ? 1 : 1 - Math.exp(-dt * v));
    // Layers that are in the way turn to glass.
    const deep = on.length ? Math.max(...on.map((m) => m.f)) : -1, high = on.length ? Math.min(...on.map((m) => m.f)) : 0; for (const l of this.layers) { const busy = on.some((m) => m.f === l.f), to = me ? (L.high(l.f) > me.y + 0.75 ? (me.wet ? 0.35 : 0.07) : 1) : l.f < deep ? (busy ? 0.7 : 0.08) : 1; /* whoever is wet throws at this ice */ l.see = lerp(l.see, to, rate(7)); const m = l.o.material; m.opacity = l.see; m.depthWrite = l.see > 0.9; l.o.castShadow = l.see > 0.6 && l.f < L.n - 1; l.o.visible = l.see > 0.02; }
    // Over somebody's shoulder.
    const goal = me ? ease(g.lead) : 0; this.near = this.fresh ? goal : g.lead < 1 ? goal : lerp(this.near, goal, rate(3)); const o = ease(this.near);
    // From above: as close as it can be with everybody in the picture.
    const tan = Math.tan((this.camera.fov * Math.PI) / 360), el = up ? 1.16 : 1.0, wide = tan * this.camera.aspect, room = g.crowd ? 4.2 : 3.6, all = g.lead < 1 || !on.length || !this.men.some(Boolean); let x0 = L.cx - L.reach, x1 = L.cx + L.reach, z0 = L.cz - L.reach * 0.92, z1 = L.cz + L.reach * 0.92;
    if (!all) { x0 = Math.max(x0, Math.min(...on.map((m) => m.x)) - room); x1 = Math.min(x1, Math.max(...on.map((m) => m.x)) + room); z0 = Math.max(z0, Math.min(...on.map((m) => m.z)) - room); z1 = Math.min(z1, Math.max(...on.map((m) => m.z)) + room); }
    const top = on.length ? L.high(high) : L.high(0), far = Math.max((x1 - x0) / 2 / wide, ((z1 - z0) / 2) * (Math.sin(el) + Math.cos(el) * tan) / tan / (g.crowd ? 0.94 : 0.8), 9), f = rate(all ? 4 : 1.3); this.far = lerp(this.far || far, far, f); this.mid.lerp(V((x0 + x1) / 2, top, (z0 + z1) / 2), f); this.big = lerp(this.big || 1, 1 + (1 - o) * Math.max(0, Math.min(0.55, (this.far - 16) * 0.035)), rate(5));
    const eye = V(this.mid.x, this.mid.y + Math.sin(el) * this.far, this.mid.z - Math.cos(el) * this.far), to = this.mid.clone();
    if (me) { if (!this.at || this.fresh) this.at = V(me.x, me.y, me.z); const a = this.at; a.x = lerp(a.x, me.x + me.vx * 0.22, rate(6)); a.z = lerp(a.z, me.z + me.vz * 0.22, rate(6)); const y = me.wet ? 0 : me.on ? me.y : Math.min(a.y, me.y); a.y = lerp(a.y, y, rate(me.on ? 5 : 8)); const h = up ? 10.6 : 7.4, b = up ? 6.6 : 7; eye.lerp(V(lerp(a.x, L.cx, 0.06), a.y + h, a.z - b), o); to.lerp(V(lerp(a.x, L.cx, 0.04), a.y, a.z + (up ? 0.9 : 1.6)), o); } else this.at = null;
    if (this.fresh) { this.eye.copy(eye); this.to.copy(to); } else { const q = me && o > 0.99 ? 1 : rate(9); this.eye.lerp(eye, q); this.to.lerp(to, q); }
    this.shake = Math.max(0, this.shake - dt * 1.6); const j = this.shake * this.shake; this.camera.position.set(this.eye.x + (Math.random() - 0.5) * j, this.eye.y + (Math.random() - 0.5) * j, this.eye.z); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.to);
    const reach = Math.round(lerp(L.reach + 1.5, 11, o)), sc = this.sun.shadow.camera; if (sc.right !== reach) { Object.assign(sc, { left: -reach, right: reach, top: reach, bottom: -reach }); sc.updateProjectionMatrix(); } const tx = Math.round(lerp(L.cx, this.to.x, o) * 2) / 2, tz = Math.round(lerp(L.cz, this.to.z, o) * 2) / 2; this.sun.target.position.set(tx, 3, tz); this.sun.position.copy(this.sunDir).add(this.sun.target.position); this.fresh = false;
  }
  snowfall(dt) { this.flakes += dt * 11; const p = this.camera.position; while (this.flakes > 1) { this.flakes--; const a = Math.random() * 6.3, r = 4 + Math.random() * 16; this.puff(p.x + Math.cos(a) * r, p.y - 1 + Math.random() * 5, p.z + 5 + Math.sin(a) * r, 0.4, -1.9, 0.2, 6, 0.1 + Math.random() * 0.08, 0xffffff, { drag: 0, a: 0.75 }); } }
  labels(g) { for (const k of this.men) { if (!k) continue; if (this.hideTags || !k.root.visible) { k.tag.style.display = 'none'; continue; } k.tag.classList.toggle('self', !!(k.own && !g.crowd && this.near > 0.6)); const p = k.root.position; this.place(k.tag, p.x, p.y + 1.35 * (this.big || 1) + 0.15, p.z); } }
}
