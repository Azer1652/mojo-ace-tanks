// The picture of the gift tower: a camera that rises with it, balloons that come and go, a snowman who gets more and more worried, and an avalanche
// that clears everything away. What really happens is worked out in sim.js; this only shows it, and makes it feel like something.
import * as T from '../../vendor/three.min.js';
import { Scene3D, lerp } from '../scene.js';
import { SKY, skyDome } from '../sky.js';
import { COLORS, css, makeCrown, shared } from '../models.js';
import { KINDS, GROUND, TRAY, craneAt, chance, topOf } from './sim.js';
import { Shelf, makeWaiter, makeFan, makeBalloon, makeCloud, makeWave, makeStar, makeFlag, makeMeasure, makeVillage, makeClouds, makeFlakes, makeBlobs, makeDots } from './models.js';

const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (t) => t * t * (3 - 2 * t), near = (rate, dt) => 1 - Math.exp(-rate * dt);
const ROPE = 1.35; // from the bow of the present to the basket
const RIM = 4.1; // where the measure stands, to the left

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 15, near: 1, far: 320, fov: [32, 27] });
    Object.assign(this, { id: null, leaders: new Set(), people: new Map(), look: null, yaw: 0, turned: 0, focus: 1.5, far: 1, wob: 0, squash: new Map(), press: new Map(), shine: new Map(), loose: [], swept: 0, puffs: [], marks: [], bob: 0, cheering: 0, scare: 0, star: null, records: [] });
    this.stage = new T.Group(); this.shelf = new Shelf(); this.waiter = makeWaiter(); this.measure = makeMeasure(); this.measure.position.set(-RIM - 0.2, 0, -1.3); this.wave = makeWave(); this.star = makeStar(); this.star.visible = false; this.blobs = makeBlobs(40); this.dots = makeDots(); this.flakes = makeFlakes();
    this.scene.add(this.stage, this.shelf.root, this.waiter.root, this.waiter.tilt, this.measure, this.wave.root, this.star, this.blobs, this.dots, this.flakes, this.sun.target); this.m = new T.Matrix4();
    for (let k = 0; k <= 8; k++) { const e = document.createElement('div'); e.className = 'st-mark'; e.textContent = k ? `${k * 5} m` : ''; this.tagBox.append(e); this.marks.push(e); }
  }
  backdrop(t) { skyDome(this, t, 60, 190); this.dome.scale.set(1, 0.5, 1); } // seen from far away through a long lens: the mountains should not grow into the sky
  soil() { return GROUND; }

  /** A new match, or somebody more in this one. */
  setMatch(M) {
    if (this.id !== M.id) {
      this.id = M.id; this.unseen = true; const look = SKY[['dusk', 'night', 'day'][Math.abs(M.id) % 3]]; if (this.look !== look) { this.look = look; this.mood({ ...look, sunI: look.sunI * 1.05 }); this.sun.position.set(look.dir[0] > 0 ? 17 : -17, 34, 26); this.strip(this.stage); this.stage.clear(); this.stage.add(makeVillage(look, 11)); this.clouds = makeClouds(look.cloud); this.stage.add(this.clouds); }
      for (const p of this.people.values()) { this.strip(p.root); this.scene.remove(p.root); p.tag.remove(); } this.people.clear(); this.fresh(); this.focus = 7; this.far = 1.25; this.turned = 0;
      for (const r of this.records) if (r) { this.scene.remove(r.o); this.strip(r.o); } this.records = [];
    }
    M.players.forEach((p, i) => {
      if (this.people.has(i)) return; const root = new T.Group(), fan = makeFan(p), ship = makeBalloon(p), cloud = makeCloud(p), tag = document.createElement('div'), name = document.createElement('b'), em = document.createElement('em'); root.add(fan.root, ship.root, cloud); cloud.visible = ship.root.visible = false; this.scene.add(root);
      if (this.leaders.has(p.id)) for (const [o, y, s] of [[fan.root, 2.65, 0.42], [ship.kid, 2.25, 0.42]]) { const c = makeCrown(); c.scale.setScalar(s); c.position.y = y; o.add(c); }
      tag.className = 'tag st-tag'; tag.style.setProperty('--c', css(COLORS[p.color % 8].hex)); name.textContent = p.name; tag.append(name, em); this.tagBox.append(tag);
      const side = i % 2 ? 1 : -1, row = i >> 1; this.people.set(i, { id: p.id, i, root, fan, ship, cloud, tag, em, name, x: side * (2.75 + row * 0.95 + (side < 0 ? 0.35 : 0)), z: 0.5 - row * 1.25, hop: 0, vy: 0, y: 0, here: 0, gone: 1, side, hx: 0, hy: 0, hv: 0, cx: 0, cy: 0, blow: 0, seen: 0 });
    });
  }
  /** A tower of so many presents that stands already: all but the top one have something on them. */
  stand(n) { this.loose = []; this.press.clear(); for (let i = 0; i < n - 1; i++) this.press.set(i, 1); }
  praise(L, e, text) { const [x, y] = this.out(L, e.x, e.y); this.float(x, y + e.b.K.h + 0.9, 0.5, text, 'st-perfect'); }
  /** Forgets what was still moving: a new match, or this phone was away. */
  fresh() { this.loose = []; this.swept = 0; this.squash.clear(); this.press.clear(); this.shine.clear(); this.star.visible = false; this.wave.root.visible = false; this.cheering = this.scare = 0; this.clearFloaters(); for (const p of this.people.values()) { p.here = 0; p.gone = 1; p.blow = 0; } }
  strip(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.kept) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.material && m.material !== shared) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
  /** Flags on the measure: how high this match has come, and the best ever on this device. flags: [[height, colour]] */
  setRecords(flags) {
    flags.forEach(([high, color], k) => { let r = this.records[k]; if (!high) return; if (!r || r.color !== color) { if (r) { this.scene.remove(r.o); this.strip(r.o); } r = this.records[k] = { o: makeFlag(color), color, y: r ? r.y : high, to: high }; r.o.position.set(-RIM - 0.02, r.y, -1.3); r.o.scale.setScalar(k ? 0.62 : 0.8); this.scene.add(r.o); } r.to = high; });
  }
  say(id, face) { for (const p of this.people.values()) if (p.id === id) { p.em.textContent = face; p.em.classList.remove('on'); void p.em.offsetWidth; p.em.classList.add('on'); p.hop = 1; } }

  // ---------- what happens ----------
  /** The world as it is drawn: the tray is at 0, and leans. */
  out(L, x, y, a = 1) { const th = -lerp(L.pth, L.th, a), c = Math.cos(th), s = Math.sin(th); return [x * c + y * s, -x * s + y * c]; }
  landed(L, e, mine) {
    const i = L.bodies.indexOf(e.b), hard = Math.min(1.3, e.v / 9); this.squash.set(i, { t: 0, a: hard }); for (let k = 1; k < 5 && i - k >= 0; k++) this.squash.set(i - k, { t: -0.025 * k, a: hard * 0.42 * (1 - k * 0.18) });
    const [x, y] = this.out(L, e.x, e.y), w = e.b.K.w / 2; for (let k = 0; k < 16; k++) { const s = k % 2 ? 1 : -1; this.puff(x + s * w * (0.7 + Math.random() * 0.3), y + 0.06, 0.3 + Math.random() * 0.8, s * (1 + Math.random() * 2.6), 0.4 + Math.random(), 0.6 + Math.random(), 0.45 + Math.random() * 0.3, 0.16 + Math.random() * 0.2, 0xffffff, { grow: 0.5, drag: 3, a: 0.8 }); }
    this.shake = Math.min(0.5, this.shake + hard * 0.12); this.bob = hard;
    if (e.perfect) { this.shine.set(i, 1); for (let k = 1; k < 4 && i - k >= 0; k++) this.shine.set(i - k, 0.5 - k * 0.12); const top = y + e.b.K.h; this.burst(x, top, 0.8, 26, 6, [0xffe27a, 0xffffff, 0xffc02e], { glow: true, life: 0.8, size: 0.34, g: 6, up: 2 }); this.burst(x, y, 1, 14, 5, [0xffd23f, 0xfff4c0], { glow: true, life: 0.5, size: 0.2 }); if (mine) this.shake = Math.max(this.shake, 0.18); }
  }
  thud(e) { const z = this.depth(e.b, 1); this.burst(e.x, GROUND + 0.15, z, Math.round(5 + e.v * 0.8), 1.6 + e.v * 0.2, [0xffffff, 0xeaf2ff], { life: 0.6, size: 0.34, g: 9, up: 1.5, drag: 1.6 }); this.shake = Math.min(0.7, this.shake + e.v * 0.012); }
  /** Boxes that fall do not all fall in one line. */
  depth(b, k) { const i = b.n || 0; return (chance(77, i) - 0.3) * 3.4 * k; }
  gust(L, dir, i) { const p = this.people.get(i); if (p) { p.blow = 1; p.dir = dir; } const top = L.top || 2; for (let k = 0; k < 26; k++) this.puff(-dir * (4 + Math.random() * 1.5), top * Math.random() + Math.random() * 3 - 0.5, 0.8 + Math.random() * 1.4, dir * (9 + Math.random() * 7), (Math.random() - 0.5) * 1.2, 0, 0.55 + Math.random() * 0.4, 0.25 + Math.random() * 0.3, 0xffffff, { drag: 0.7, a: 0.6, grow: 0.5 }); }
  /** A cloud takes a deep breath: the wind is on its way. */
  inhale(i, dir) { const p = this.people.get(i); if (p) { p.blow = -1; p.dir = dir; p.blowAt = 0; } }
  cheer(big) { this.cheering = big ? 2.6 : 1.1; if (!big) return; for (let k = 0; k < 90; k++) this.puff((Math.random() - 0.5) * 7, this.focus + 5 + Math.random() * 3, 1 + Math.random() * 3, (Math.random() - 0.5) * 5, Math.random() * 3, Math.random() * 2, 2.2 + Math.random(), 0.16 + Math.random() * 0.16, COLORS[k % 8].hex, { g: 4.6, drag: 1.4 }); }
  gasp() { this.scare = 1.6; }

  // ---------- every picture ----------
  /** g: { L, a, M, tick, late: [x, y] (a small correction), guide (show where it lands), after: null or { fell | full, t }, whole, still } */
  frame(dt, g) {
    this.time += dt; const { L } = g; if (!L || !g.M || this.id !== g.M.id) { this.camera.position.set(0, 4, 30); return this.draw(); }
    const top = this.presents(dt, g); this.bearer(dt, g, top); this.crowd(dt, g, top); this.watch(dt, g, top);
    for (const r of this.records) if (r) { r.y = lerp(r.y, r.to, near(6, dt)); r.o.position.y = r.y; r.o.rotation.z = Math.sin(this.time * 3 + r.to) * 0.05; }
    if (this.clouds) this.clouds.userData.drift(this.time); this.flakes.material.uniforms.t.value = this.time;
    if (this.unseen) { this.unseen = false; this.r.compile(this.scene, this.camera); } // also what cannot be seen yet: the avalanche should not begin with a hiccup
    this.stepParticles(dt); if (this.dome) { const c = this.camera.position; this.dome.position.set(c.x, c.y - Math.max(0, c.y - 5) * 1.3, c.z); } this.draw(); this.labels(g); this.placeFloaters(dt); this.adapt(dt);
  }
  presents(dt, g) {
    const { L, a, M } = g, th = lerp(L.pth, L.th, a), C = Math.cos(th), S = Math.sin(th), sh = this.shelf, color = (who) => (M.players[who] || M.players[0]).color, list = L.bodies; let high = 0, blobs = 0;
    const blob = (x, y, z, w, d, tilt = 0) => { if (blobs < 40) { this.m.makeRotationZ(tilt); this.m.scale(new T.Vector3(w, 1, d)); this.m.setPosition(x, y, z); this.blobs.setMatrixAt(blobs++, this.m); } };
    sh.begin(); this.tilting = th; if (!g.after) this.loose = [];
    for (const [i, q] of this.squash) { q.t += dt; if (q.t > 0.9) this.squash.delete(i); } for (const [i, v] of this.shine) { const n = v - dt * 1.5; if (n <= 0) this.shine.delete(i); else this.shine.set(i, n); }
    const loose = g.after && g.after.t > 0; if (loose && !this.loose.length) this.scatter(g, th);
    if (loose) high = this.tumble(dt, g, blob);
    else for (let i = 0; i < list.length; i++) {
      const b = list[i]; b.n = i; let x = lerp(b.px, b.x, a), y = lerp(b.py, b.y, a), c = lerp(b.pc, b.c, a), s = lerp(b.ps, b.s, a), z = 0, yaw = (chance(5, i) - 0.5) * 0.07, roll = 0, press = 0;
      if (b.off) { const t = Math.min(1, (L.tick - b.off) / 50), e = t * (2 - t); z = this.depth(b, e); yaw += (chance(6, i) - 0.5) * 2.2 * e; roll = 0; blob(x, GROUND + 0.04, z, b.K.w * clamp(1.6 - (y - GROUND) * 0.12, 0, 1.3), 1.7 * clamp(1.6 - (y - GROUND) * 0.12, 0, 1.3)); }
      else {
        for (let j = 0; j < list.length; j++) { const o = list[j]; if (j !== i && !o.off && o.y > b.y && Math.abs(o.x - b.x) < (o.K.w + b.K.w) * 0.4 && o.y - b.y < o.K.low + b.K.h - b.K.low + 0.2) { press = 1; break; } }
        high = Math.max(high, y + b.K.h - b.K.low); const X = x * C - y * S, Y = x * S + y * C, k = c * C - s * S; s = s * C + c * S; c = k; x = X; y = Y;
      }
      const was = this.press.get(i) || 0, now = lerp(was, press, near(press ? 30 : 9, dt)); this.press.set(i, now); if (b === L.newest) { x += g.late[0]; y += g.late[1]; }
      const q = this.squash.get(i), e = q && q.t > 0 ? q.a * Math.exp(-7 * q.t) * Math.cos(q.t * 24) : 0;
      sh.put({ k: b.k, color: color(b.who), x, y, z, turn: Math.atan2(s, c), yaw, roll, high: 1 - 0.2 * e, wide: 1 + 0.12 * e, press: now, shine: this.shine.get(i) || 0 });
    }
    // The one that hangs or falls.
    const q = L.q, t = g.tick, K = KINDS[q.kind], at = craneAt(q, t), arrive = this.arriving(q, t); this.hang = null;
    let room = 9; const over = (x) => { let y = 0; room = Math.max(0.3, TRAY - Math.abs(x)); for (const b of list) if (!b.off) { const X = b.x * C - b.y * S, Y = b.x * S + b.y * C + b.K.h - b.K.low, r = b.K.w / 2 - Math.abs(X - x); if (r > -0.02 && Y > y) { y = Y; room = Math.max(0.15, r); } } if (Math.abs(x) < TRAY + 0.1 || y) return y; room = 9; return GROUND; }; // how high it is there, and how much room there is for a shadow
    if (L.phase === 'idle') {
      const v = (craneAt(q, t + 1) - craneAt(q, t - 1)) * 0.5, x = at + arrive.x, y = q.y + arrive.y, turn = -v * 0.9; this.hang = { x, y, turn }; sh.put({ k: q.kind, color: color(q.who), x, y, z: 0, turn, yaw: 0, press: 0 }); this.hung = turn; const under = over(x); blob(x, under + 0.03, 0, Math.min(K.w * 0.9, room * 2.2), 1.2, th);
      if (g.guide && !arrive.busy) { const b = list.reduce((m, o) => (!m || o.y > m.y ? o : m), null), mid = b ? b.x * C - b.y * S : 0, good = Math.abs(x - mid) < q.near; sh.shade(q.kind, x, under, good); this.dotted(x, y - K.low, under, good); } else { sh.shade(-1); this.dots.count = 0; }
    } else { sh.shade(-1); this.dots.count = 0; }
    const d = L.drop; if (d) { this.hung = lerp(this.hung || 0, 0, near(20, dt)); const x = lerp(d.px, d.x, a) + g.late[0], y = lerp(d.py, d.y, a) + g.late[1], f = clamp(-d.vy / 14, 0, 1); sh.put({ k: d.k, color: color(d.who), x, y, z: 0, turn: this.hung, high: 1 + 0.09 * f, wide: 1 - 0.05 * f, press: 0 }); const under = over(x); blob(x, under + 0.03, 0, Math.min(K.w * 0.9, room * 2.2), 1.2, th); }
    sh.end(); for (const p of this.people.values()) if (p.fan.root.visible) blob(p.x, GROUND + 0.04, p.z, 1.3, 1.1); blob(0, GROUND + 0.05, 0.1, 4.6, 3.6);
    this.blobs.count = blobs; this.blobs.instanceMatrix.needsUpdate = true; this.high = high; return high;
  }
  dotted(x, from, to, good) { const n = Math.min(26, Math.floor((from - to) / 0.42)); for (let k = 0; k < n; k++) { const s = 1; this.dots.setMatrixAt(k, this.m.makeScale(s, s, s).setPosition(x, from - 0.25 - k * 0.42 - ((this.time * 1.4) % 0.42), 0.15)); } this.dots.count = Math.max(0, n); this.dots.instanceMatrix.needsUpdate = true; this.dots.material.color.set(good ? 0x4dff88 : 0xffffff); }
  /** The balloon flies in before a turn begins. */
  arriving(q, t) { const k = clamp((q.from + 4 - t) / 40, 0, 1); return { x: q.side * ease(k) * 9, y: ease(k) * 3, busy: k > 0 }; }

  /** The tower is over. Those that are still standing slide off the tray, and then the avalanche takes everything; or, when it is finished, it flies off to the children. */
  scatter(g, th) {
    const { L, a, M } = g, C = Math.cos(th), S = Math.sin(th); this.loose = L.bodies.map((b, i) => {
      const x = lerp(b.px, b.x, a), y = lerp(b.py, b.y, a), turn = Math.atan2(b.s, b.c); b.n = i; if (b.off) return { k: b.k, color: M.players[b.who].color, x, y, z: this.depth(b, 1), turn, yaw: (chance(6, i) - 0.5) * 2.2 + (chance(5, i) - 0.5) * 0.07, down: true, vx: 0, vy: 0, w: 0, wait: 0, K: b.K };
      return { k: b.k, color: M.players[b.who].color, x: x * C - y * S, y: x * S + y * C, z: 0, turn: turn + th, yaw: 0, down: false, vx: 0, vy: 0, w: 0, wait: 0, K: b.K, press: this.press.get(i) || 0, i };
    }); const up = this.loose.filter((b) => !b.down).sort((p, q) => q.y - p.y); up.forEach((b, k) => { b.wait = (g.after.full ? 0.75 : 0.22) + k * (g.after.full ? 0.075 : 0.035); }); this.tip = L.th > 0 ? 1 : L.th < 0 ? -1 : 1; this.swept = 0;
  }
  tumble(dt, g, blob) {
    const t = g.after.t, full = g.after.full; let high = 0; const front = full ? -99 : -13 + (t - 0.75) * 17;
    for (const b of this.loose) {
      if (b.gone) continue;
      if (!b.down) {
        if (t < b.wait) { if (!full) { const a = this.leaning - this.tilting; if (!b.at) b.at = [b.x, b.y, b.turn]; const c = Math.cos(a), s = Math.sin(a); b.x = b.at[0] * c - b.at[1] * s; b.y = b.at[0] * s + b.at[1] * c; b.turn = b.at[2] + a; } high = Math.max(high, b.y); }
        else if (full) { b.vy += 30 * dt; b.y += b.vy * dt; b.x += Math.sin(t * 9 + b.i) * dt * 0.8; b.turn += dt * 1.5 * (b.i % 2 ? 1 : -1); if (Math.random() < dt * 40) this.puff(b.x + (Math.random() - 0.5) * b.K.w, b.y - 0.6, 0.6, 0, -2, 0.5, 0.7, 0.26, 0xffe27a, { glow: true }); if (b.y > this.focus + 16) b.gone = true; }
        else {
          if (!b.vx) { b.vx = -this.tip * (2.5 + chance(8, b.i) * 3.5); b.vy = 2.5; b.vz = (chance(9, b.i) - 0.3) * 3; b.w = -this.tip * (chance(10, b.i) - 0.1) * -5; }
          b.vy -= 26 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.turn += b.w * dt; high = Math.max(high, b.y);
          if (b.y < GROUND + b.K.low) { b.y = GROUND + b.K.low; if (b.vy < -3) { this.burst(b.x, GROUND + 0.1, b.z, 7, 3, [0xffffff], { life: 0.5, size: 0.3, g: 8, up: 1 }); this.onThud && this.onThud(-b.vy); } if (b.swept) b.vy = 3 + Math.random() * 4; /* the avalanche takes it along */ else { b.vy *= -0.25; b.vx *= 0.6; b.vz *= 0.6; b.w *= 0.5; } }
        }
      }
      if (!full && front > b.x + 0.5) { if (!b.swept) { b.swept = true; b.down = false; b.wait = 0; b.vx = 15 + Math.random() * 4; b.vy = 4 + Math.random() * 6; b.vz = (Math.random() - 0.5) * 5; b.w = -4 - Math.random() * 6; } if (b.x > 17) b.gone = true; }
      this.shelf.put({ k: b.k, color: b.color, x: b.x, y: b.y, z: b.z, turn: b.turn, yaw: b.yaw, press: b.press || 0, shine: full ? clamp((t - b.wait + 0.5) * 1.5, 0, 0.7) : 0 }); if (!full && b.y < GROUND + 6) blob(b.x, GROUND + 0.04, b.z, b.K.w * 1.2, 1.7);
    }
    // The avalanche rolls through from the left, with a penguin on it who has the time of its life.
    const w = this.wave, on = !full && t > 0.55 && front < 24; w.root.visible = on; if (on) {
      const x = front, wob = Math.sin(this.time * 17) * 0.09; w.root.position.set(x, GROUND - 0.25 + wob, 0); w.root.scale.set(1, 1 + Math.sin(this.time * 11) * 0.05, 1); w.penguin.position.set(-0.2, 3.62 + Math.sin(this.time * 9) * 0.12, 1.1); w.penguin.rotation.set(0, 0.95, Math.sin(this.time * 7) * 0.16); this.shake = Math.max(this.shake, 0.3 * clamp(1 - Math.abs(x) / 14, 0, 1));
      for (let k = 0; k < 3; k++) this.puff(x + 2 + Math.random() * 1.5, GROUND + Math.random() * 2.4, (Math.random() - 0.4) * 5, 8 + Math.random() * 6, 2 + Math.random() * 4, (Math.random() - 0.3) * 3, 0.5 + Math.random() * 0.4, 0.4 + Math.random() * 0.5, 0xffffff, { g: 9, drag: 0.8 });
      this.puff(x - 3 - Math.random() * 2, GROUND + 0.4, Math.random() * 3 - 1, 3, 1.5, 0, 0.9, 1.1, 0xf4f8ff, { grow: 1.4, a: 0.6, drag: 1 });
    }
    this.swept = !full ? clamp((front + 1) / 2, 0, 1) * clamp((9 - front) / 5, 0, 1) : 0; // how deep the waiter is in the snow
    this.star.visible = full; if (full) { const L = g.L, f = clamp(t / 0.5, 0, 1), y = t < 0.72 ? topOf(L) + (1 - f * f) * 7 : topOf(L) + (t - 0.72) * (t - 0.72) * 14, [x] = this.out(L, L.newest ? L.newest.x : 0, topOf(L)); this.star.position.set(x, y, 0.1); this.star.rotation.y = t < 0.5 ? 0 : Math.sin((t - 0.5) * 6) * 0.5; this.star.scale.setScalar(1.25 + (f === 1 ? Math.exp(-(t - 0.5) * 6) * 0.3 : 0)); high = Math.max(high, topOf(L) + 1.4); }
    return high;
  }

  /** The snowman under the tray. */
  bearer(dt, g, top) {
    const w = this.waiter, { L } = g, busy = g.after && g.after.t > 0, fell = busy && g.after.fell, t = busy ? g.after.t : 0; let th = this.tilting;
    if (fell) th += this.tip * ease(clamp(t / 0.35, 0, 1)) * (1 - ease(clamp((t - 1.7) / 0.6, 0, 1))) * 0.75; // enough is enough: off with it
    if (busy && t > 1.7 && !g.after.full) th = lerp(th, 0, ease(clamp((t - 1.7) / 0.6, 0, 1))); this.leaning = th; w.tilt.rotation.z = th; w.tilt.position.y = -0.12 * this.bob; this.bob *= Math.exp(-9 * dt);
    const danger = L.fell ? 9 : Math.abs(th) * 5.5 + Math.abs(L.om) * 1.4 + Math.min(0.25, L.top * 0.012), mood = danger > 1 ? 2 : danger > 0.5 ? 1 : 0; w.since += dt; if (mood > w.mood || (mood < w.mood && w.since > 0.9)) { w.mood = mood; w.since = 0; w.faces.forEach((f, k) => { f.visible = k === mood; }); }
    const jit = w.mood === 2 ? Math.sin(this.time * 47) * 0.02 : 0, deep = this.swept || 0; w.root.position.set(jit, GROUND - deep * 1.6, 0); w.tilt.position.y -= deep * 1.6; w.body.rotation.z = -th * 0.45; w.body.scale.set(0.88 * (1 + 0.02 * this.bob), 0.88 * (1 - 0.05 * this.bob + 0.012 * Math.sin(this.time * 2.2)), 0.88);
    w.head.position.set(-Math.sin(-th * 0.45) * 2.9 * 0.35 + jit, 2.88 - 0.12 * this.bob, 0); w.head.rotation.set(-0.1 - 0.04 * w.mood, Math.sin(this.time * (w.mood ? 5 : 0.7)) * (w.mood ? 0.1 : 0.22), th * 0.6);
    const hc = Math.cos(th), hs = Math.sin(th); for (const { arm, s } of w.arms) { const hx = s * 2.08 * hc + 0.3 * hs, hy = s * 2.08 * hs - 0.3 * hc - GROUND, dx = hx - arm.position.x, dy = hy - arm.position.y, dz = 0.7, len = Math.sqrt(dx * dx + dy * dy + dz * dz); arm.scale.set(1.35, len, 1.35); arm.rotation.set(0, 0, 0); arm.quaternion.setFromUnitVectors(this.up || (this.up = new T.Vector3(0, 1, 0)), (this.to || (this.to = new T.Vector3())).set(dx / len, dy / len, dz / len)); }
    if (w.mood && Math.random() < dt * (w.mood === 2 ? 9 : 3)) this.puff(0.5 * (Math.random() < 0.5 ? -1 : 1), GROUND + 3.2, 0.5, (Math.random() - 0.5) * 3, 2, 1, 0.7, 0.13, 0x8fd4ff, { g: 9 });
  }
  /** The players: in a balloon, in the snow, or up in the clouds. */
  crowd(dt, g, top) {
    const { L, M } = g, q = L.q, t = g.tick, wide = this.wide || 4.7, busy = g.after && g.after.t > 0; this.cheering = Math.max(0, this.cheering - dt); this.scare = Math.max(0, this.scare - dt); let up = 0; const lift = [0, 0];
    for (const p of this.people.values()) {
      const who = M.players[p.i]; if (!who) continue; const flies = q.who === p.i && !who.out && !(busy && g.after.t > 0.2), S = p.ship; if (flies) { p.here = 1; p.gone = 0; } else p.gone += dt;
      const show = flies || !!(p.here && p.gone < 1.6); S.root.visible = show; if (!show) p.here = 0; p.cloud.visible = !!who.out; p.fan.root.visible = !show && !who.out;
      if (show) {
        const K = KINDS[q.kind], arrive = this.arriving(q, t); let bx, by; if (flies) { bx = craneAt(q, t) * 0.42 + arrive.x * 1.05; by = q.y + K.h - K.low + ROPE + arrive.y + Math.sin(this.time * 1.7) * 0.08; p.bx = bx; p.by = by; p.vx = 0; p.vy = 0; } else { p.vx += -p.side * 9 * dt; p.vy += 11 * dt; p.bx += p.vx * dt; p.by += p.vy * dt; bx = p.bx; by = p.by; }
        const held = flies && this.hang; if (!held && p.held) { p.hv = 9; p.up = 1; } p.held = !!held; p.up = (p.up || 0) * Math.exp(-3 * dt); by += p.up * 0.35 * Math.sin(Math.min(1, 1 - p.up) * 6); S.root.position.set(bx, by, 0); const lean = clamp(-(bx - (p.ox ?? bx)) / Math.max(dt, 0.001) * 0.02, -0.16, 0.16); p.ox = bx; p.lean = lerp(p.lean || 0, lean, near(5, dt)); S.sway.rotation.z = -p.lean;
        let hx, hy; if (held) { const h = this.hang, tip = K.h - K.low + 0.16; hx = h.x - Math.sin(h.turn) * tip - bx; hy = h.y + Math.cos(h.turn) * tip - by; p.hx = hx; p.hy = hy; } else { p.hv += (-(p.hy + 0.75) * 90 - p.hv * 7) * dt; p.hy += p.hv * dt; p.hx = lerp(p.hx, Math.sin(this.time * 6) * 0.06, near(4, dt)); hx = p.hx; hy = p.hy; }
        const from = -0.2, len = Math.max(0.05, Math.hypot(hx, hy + 0.5 - from)); S.line.position.set(0, from, 0); S.line.scale.set(1, len, 1); S.line.rotation.z = Math.atan2(hx, -(hy + 0.5 - from)); S.hook.position.set(hx, hy, 0);
        const hop = this.scare > 0 ? 0 : this.cheering ? Math.abs(Math.sin(this.time * 11)) * 0.14 : 0; S.kid.position.y = 0.12 + hop + (held ? 0 : p.up * 0.1); S.kid.rotation.y = clamp((held ? this.hang.x : 0) * 0.05, -0.3, 0.3); S.kid.rotation.x = 0.12; if (p.up > 0.5 && Math.random() < dt * 40) this.puff(bx, by + 2.3, 0, 0, 5, 0, 0.3, 0.5, 0xffa040, { glow: true });
      }
      if (p.fan.root.visible) { // hopping for joy, or hands up in horror
        const wild = this.cheering > 0 || this.scare > 0; p.fan.calm.visible = !wild; p.fan.wild.visible = wild; if (p.y <= 0 && (this.cheering > 0 || p.hop) && Math.random() < dt * 9) { p.vj = 4 + Math.random() * 1.5; p.hop = 0; } p.vj = (p.vj || 0) - 18 * dt; p.y = Math.max(0, p.y + p.vj * dt); if (!p.y) p.vj = 0;
        const duck = this.swept * 2.4, back = busy && g.after.fell ? ease(clamp((g.after.t - 0.1) / 0.5, 0, 1)) * (1 - ease(clamp((g.after.t - 2.2) / 0.6, 0, 1))) : 0; p.fan.root.position.set(p.x + p.side * back * 1.4, GROUND + p.y - duck, p.z - back * 5); p.fan.root.rotation.set(0, -p.side * 0.32 + Math.sin(this.time * 0.8 + p.i) * 0.1, this.scare > 0 ? Math.sin(this.time * 24 + p.i) * 0.06 : 0);
      }
      if (who.out) {
        const s = up % 2 ? 1 : -1, k = lift[up++ % 2]++, tired = who.puffed === M.tower && !p.blow, x = s * (wide - 1.15) + (p.blow ? -s * 0.7 : 0), y = this.focus + this.tall * 0.01 - k * 1.8 + Math.sin(this.time * 1.1 + p.i * 2) * 0.16; if (!p.seen) { p.cx = s * (wide + 3); p.cy = y; p.seen = 1; } p.cx = lerp(p.cx, x, near(2.6, dt)); p.cy = lerp(p.cy, y, near(4, dt));
        let size = 0.62 * (tired ? 0.82 : 1); if (p.blow < 0) { p.blowAt += dt; size *= 1 + 0.42 * ease(clamp(p.blowAt / 0.55, 0, 1)); if (p.blowAt > 1.2) p.blow = 0; } else if (p.blow > 0) { size *= 1 + 0.42 * p.blow; p.blow = Math.max(0, p.blow - dt * 1.6); if (Math.random() < dt * 60) this.puff(p.cx - s * 0.8, p.cy - 0.1, -1, -s * (9 + Math.random() * 6), (Math.random() - 0.5) * 2.6, 0.6 + Math.random(), 0.45, 0.25 + Math.random() * 0.35, 0xffffff, { a: 0.6, grow: 0.8 }); }
        p.cloud.position.set(p.cx, p.cy, -1.6); p.cloud.scale.setScalar(size); p.cloud.rotation.set(0, -s * 0.75, Math.sin(this.time * 0.9 + p.i) * 0.05);
      } else p.seen = 0;
    }
  }
  watch(dt, g, top) {
    const { L } = g, asp = this.camera.aspect, tan = Math.tan((this.camera.fov * PI) / 360), busy = g.after && g.after.t > 0, fell = L.fell > 0, need = asp < 0.62 ? 9.3 : 9.8, tall = Math.max(need / asp, g.whole ? Math.max(14, top + 9) : asp > 1 ? 14.4 : 13.2);
    const goal = g.whole ? (GROUND + top + 6) / 2 : fell ? Math.max(0.4, (busy ? 0 : L.top * 0.45)) : top + (asp > 1 ? 1.4 : asp < 0.62 ? 1.55 : 1.75), zoom = fell ? (busy ? 1.12 : 1.04) : 1 + Math.min(20, top) * 0.006;
    this.focus = g.still ? goal : lerp(this.focus, goal, near(fell ? 2.2 : this.time < 0 ? 1 : 1.9, dt)); this.far = g.still ? zoom : lerp(this.far, zoom, near(1.8, dt)); const d = (tall * this.far) / (2 * tan); this.tall = tall * this.far; this.wide = Math.min(7.6, this.tall * asp * 0.5);
    this.shake = Math.max(0, this.shake - this.shake * 5 * dt - 0.02 * dt); const s = this.shake * 0.35, yaw = this.turned + 0.13 + Math.sin(this.time * 0.23) * 0.035, pitch = 0.1 + Math.sin(this.time * 0.31) * 0.008, y = Math.max(this.focus, GROUND + this.tall * 0.36);
    this.camera.position.set(Math.sin(yaw) * Math.cos(pitch) * d + (Math.random() - 0.5) * s, y + Math.sin(pitch) * d + (Math.random() - 0.5) * s, Math.cos(yaw) * Math.cos(pitch) * d); this.camera.lookAt((Math.random() - 0.5) * s * 0.5, y, 0); this.camera.rotateZ(this.tilting * -0.12);
    this.sun.target.position.set(0, y - 1, 0); const dir = this.look.dir; this.sun.position.set(dir[0] > 0 ? 17 : -17, y + 34, 26);
  }
  labels(g) {
    const { M, L } = g, S = 5; this.marks.forEach((e, k) => { const y = k * S; if (!k || y > this.focus + 12 || y < this.focus - 12) e.style.display = 'none'; else { const at = this.place(e, -RIM + 0.35, y, -1.3), [from, to] = this.shy || [0, 0]; if (at > from - 14 && at < to + 14) e.style.display = 'none'; } }); // not behind the sign that says how high it is
    for (const p of this.people.values()) { const who = M.players[p.i]; if (!who) { p.tag.style.display = 'none'; continue; } const at = who.out ? p.cloud.position : p.ship.root.visible ? p.ship.root.position : p.fan.root.position, y = who.out ? at.y + 0.95 : p.ship.root.visible ? at.y + 2.05 : at.y + 2.75; this.place(p.tag, at.x, y, at.z); p.name.hidden = !who.out && !p.ship.root.visible; } // those in the snow wear their own colour, and more names would only be in the way
  }
}
