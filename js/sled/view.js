// The picture of sled bumping: a mountain top above a sea of clouds, bears on sleds that lean, squash and fly off, and a camera that breathes along.
import * as T from '../../vendor/three.min.js';
import { Scene3D, lerp } from '../scene.js';
import { SKY, skyDome } from '../sky.js';
import { COLORS, css, shared } from '../models.js';
import { makeBlobs } from '../golf/models.js';
import { toy } from '../toys.js';
import { high, makeTop, makeStem, makeClouds, makePeaks, makeHalos, makeTrim, trimMaterial, makeRider, settleRider, pose, EXTRA, makeGift, makeRing, makeAim, makeLane, layLane, makeBall, makeTracks, solid, BERTHS, WIRE, CAR } from './models.js';
import { SHAKE, WARN, ROLL, BALL, TPS, SIZE, turned, ground } from './sim.js';

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)), back = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2), turn = (a, b, f) => a + (((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) * f, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const PARTY = [0xffd23f, 0xe0342f, 0x35cfc0, 0xffffff, 0xff74b1, 0x3f9ff0], WHITE = [0xffffff, 0xe6f6ff, 0xc9eaff], STARS = [0xfff2a0, 0xffd23f, 0xffffff], FIRE = [0xffd060, 0xff8a30, 0xff5a20];
const UP = new T.Vector3(0, 1, 0), OPEN = 52, HUNG = 168, TRACKS = 260; // ticks after falling: the parachute opens; it is gone, and there is a cable car
const POW = ['Bonk!', 'Pow!', 'Boing!', 'Oof!', 'Wham!', 'Bam!'];
/** Evening first, then day and night. puff: the clouds, in the light and in the shade. */
const LOOKS = [{ ...SKY.dusk, puff: [0xffc9b2, 0x9a7cc4, 0xfff0cf], halo: 0.5 }, { ...SKY.day, puff: [0xdcebfb, 0x6d9fdc, 0xffffff], sunI: 2.7 }, { ...SKY.night, puff: [0x7f97e0, 0x28346f, 0xc4d4ff], halo: 0.62 }];

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { reach: 14, near: 0.5, far: 320, fov: [54, 42] }); this.sunDir = new T.Vector3(0, 1, 0);
    this.stage = new T.Group(); this.deck = new T.Group(); this.scene.add(this.stage, this.deck, this.sun.target); this.leaders = new Set(); this.men = []; this.gifts = new Map(); this.rings = []; this.eye = new T.Vector3(0, 20, -20); this.to = new T.Vector3(); this.a = new T.Vector3(); this.b = new T.Vector3(); this.up = new T.Vector3(); this.m4 = new T.Matrix4(); this.q4 = new T.Quaternion(); this.s4 = new T.Vector3(); this.e4 = new T.Euler(); this.n4 = new T.Vector3(); this.flakes = 0; this.far = 24; this.zoom = 0; this.close = 0; this.kick = new T.Vector3();
    this.blobs = makeBlobs(14); this.tracks = makeTracks(TRACKS); this.strokes = Array.from({ length: TRACKS }, () => ({ t: 9 })); this.stroke = 0; this.aim = makeAim(); this.rollers = [0, 1, 2].map(() => ({ o: makeBall(), lane: makeLane(), at: -1 })); this.scene.add(this.blobs, this.aim); this.deck.add(this.tracks); for (const b of this.rollers) { b.o.visible = false; this.scene.add(b.o, b.lane); } this.ray = new T.Raycaster(); this.quarter = false;
    this.spotRing = makeRing(0.7, 0.95, 0xff5a3a, 0.9); this.scene.add(this.spotRing); this.spotAt = 9;
  }

  // ---------- a new round ----------
  backdrop(t) { skyDome(this, t, 46, 190); }
  soil() { return -1e9; }
  strip(o) { o.traverse((m) => { if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); if (m.customDepthMaterial) m.customDepthMaterial.dispose(); if (m.material && m.material !== shared && !m.material.userData.keep) { if (m.material.map) m.material.map.dispose(); m.material.dispose(); } }); }
  /** A top that is long stands upright on an upright phone. */
  face(L) { this.quarter = !!L && L.mids.length > 1 && this.w < this.h; this.fresh = true; }
  setTop(M, mine, L) {
    this.made = null; this.clearFloaters(); this.strip(this.stage); this.stage.clear(); for (const o of [this.top, this.trim, this.springs]) if (o) { this.deck.remove(o); this.strip(o); } this.L = L; const look = (this.see = LOOKS[M.r % 3 ? 1 + ((M.r + (M.id % 2)) % 2) : 0]); this.mood(look); this.sunDir.set(...look.dir).multiplyScalar(0.8); this.face(L);
    const glow = [], lit = [], { o, move, flash } = makeTop(L, look); this.top = o; this.move = move; this.blink = flash; this.deck.add(o); const trim = makeTrim(L, lit); this.trim = new T.Mesh(trim, trimMaterial(move, L.pieces.length)); this.trim.frustumCulled = false; this.deck.add(this.trim); this.lit = lit; this.down = L.pieces.map(() => 0);
    this.springs = null; if (L.men.length) { const s = (this.springs = new T.InstancedMesh(toy('springman'), shared, L.men.length)); s.castShadow = true; s.frustumCulled = false; this.deck.add(s); this.jolt = L.men.map(() => 9); }
    this.clouds = makeClouds(look, L.seed % 5); this.stage.add(makeStem(L, look), this.clouds, makePeaks(L, look, glow));
    // The cable car, behind the mountain as you look at it.
    const wire = new T.MeshBasicMaterial({ color: 0x3a3550 }), line = new T.Mesh(new T.CylinderGeometry(0.035, 0.035, 120, 5).rotateZ(Math.PI / 2), wire); this.lift = new T.Group(); this.cars = new T.InstancedMesh(toy('cablecar'), shared, BERTHS + 2); this.cars.frustumCulled = false; this.cars.castShadow = false; line.position.set(0, WIRE, 0.12); this.lift.add(line, this.cars); this.stage.add(this.lift); this.place1();
    this.balloon = solid('bauble-balloon'); this.balloon.castShadow = false; this.stage.add(this.balloon); if (look.halo) { this.halo = makeHalos(glow, look.halo); this.stage.add(this.halo); this.bulbs = makeHalos(lit, look.halo * 0.8); this.bulbs.userData.y = lit.map((q) => q[1]); this.stage.add(this.bulbs); } else this.halo = this.bulbs = null;
    for (const g of this.gifts.values()) { this.scene.remove(g.root); this.strip(g.root); } this.gifts.clear(); for (const r of this.rings) { this.scene.remove(r.o); this.strip(r.o); } this.rings = []; for (const b of this.rollers) { b.o.visible = b.lane.visible = false; b.at = -1; } this.spotAt = 9; for (const s of this.strokes) s.t = 9; this.setRiders(M, mine); this.fresh = true; this.rise = 0; this.zoom = this.close = 0; this.box = null; this.made = M.n;
  }
  /** The line of cars hangs along the upper side of the screen. */
  place1() { const L = this.L, d = (this.quarter ? L.R : L.mids.length > 1 ? L.R + L.mids[0][0] : L.R) + 4.6; this.lift.rotation.y = this.quarter ? Math.PI / 2 : 0; this.lift.position.set(this.quarter ? d : 0, 0, this.quarter ? 0 : d); this.gap = Math.min(2.7, ((this.quarter ? L.R + L.mids[0][0] : L.R) * 2.1) / BERTHS); }
  berth(k, to = this.b) { const s = k % 2 ? 1 : -1, u = Math.ceil(k / 2) * s * this.gap, y = WIRE - 2.52 * CAR + Math.sin(this.time * 1.3 + k * 1.7) * 0.05; if (this.quarter) return to.set(this.lift.position.x, y, -u); return to.set(u, y, this.lift.position.z); }
  setRiders(M, mine) {
    for (const k of this.men) if (k) { this.scene.remove(k.root, k.skin); this.strip(k.root); this.strip(k.skin); if (k.chute) { this.scene.remove(k.chute); this.strip(k.chute); } k.tag.remove(); }
    this.men = M.players.map((p, i) => {
      if (!M.on.includes(i)) return null; const ink = COLORS[p.color % 8].hex, k = makeRider(ink, p.hat % 8, (M.id + i) % 8, this.leaders.has(p.id)), t = document.createElement('div'), b = document.createElement('b'), em = document.createElement('em'), own = mine.includes(i); t.className = 'tag sl-tag' + (own ? ' own' : ''); t.style.setProperty('--c', css(ink)); b.textContent = p.name; t.append(b, em); this.tagBox.append(t);
      this.scene.add(k.root, k.skin); return Object.assign(k, { tag: t, em, i, own, ink, yaw: null, sq: 0, sv: 0, roll: 0, pitch: 0, spin: 0, joy: 0, scare: 0, seat: -1, t0: i * 1.7, heavy1: 0, px: 0, pz: 0, lx: 0, lz: 0, puffed: false, landed: 0, vx: 0, vz: 0, dist: 0 });
    });
  }

  // ---------- things Play asks for ----------
  say(i, face) { const k = this.men[i]; if (!k) return; k.em.textContent = face; k.em.classList.remove('on'); void k.em.offsetWidth; k.em.classList.add('on'); k.joy = Math.max(k.joy, 0.6); }
  plus(i, text, big) { const k = this.men[i]; if (!k) return; const p = k.root.position; this.float(p.x, p.y + 1.9, p.z, text, big ? 'sl-big' : ''); }
  nope(i) { const k = this.men[i]; if (k) k.sv += 1.2; }
  duck(i) { const k = this.men[i]; if (!k) return; k.sv -= 7; k.wind = 1; const p = k.root.position; this.burst(p.x, p.y + 0.15, p.z, 8, 1.4, WHITE, { g: 5, size: 0.16, life: 0.35 }); }
  launch(i) { const k = this.men[i]; if (!k) return; k.sv += 9; k.wind = 0; k.fire = 0.42; const p = k.root.position; this.burst(p.x, p.y + 0.35, p.z, 16, 3.4, FIRE, { size: 0.32, life: 0.35, glow: true }); this.burst(p.x, p.y + 0.1, p.z, 22, 3, WHITE, { g: 8, up: 1.6, size: 0.26, life: 0.6 }); this.ring(p.x, p.y + 0.06, p.z, 0xffffff, 4); if (k.own) this.shake = Math.max(this.shake, 0.32); }
  bump(a, b, hard, x, z, mine) {
    const y = this.level(x, z) + 0.42; for (const [i, j] of [[a, b], [b, a]]) { const k = this.men[i], o = this.men[j]; if (!k || !o) continue; k.sv -= 3 + hard * 9; k.spin += (i % 2 ? 1 : -1) * hard * 9 * (0.6 + Math.random() * 0.6); k.scare = Math.max(k.scare, 0.25 + hard); }
    if (hard < 0.06) return; this.burst(x, y, z, Math.round(5 + hard * 26), 2 + hard * 5, STARS, { g: 4, size: 0.2 + hard * 0.16, life: 0.55, glow: true }); this.burst(x, y - 0.2, z, Math.round(6 + hard * 18), 2 + hard * 3, WHITE, { g: 9, up: 1.8, size: 0.24, life: 0.6 }); if (hard > 0.2) this.ring(x, y, z, 0xfff0a0, 2.5 + hard * 5); if (hard > 0.5) { this.fireball(x, y + 0.2, z, 0.5 + hard * 0.5, 0xffd23f, 0.28); if (this.time - (this.powed || 0) > 0.5) { this.powed = this.time; this.float(x, y + 1.3, z, POW[Math.floor(Math.random() * POW.length)], 'sl-pow'); } }
    if (mine) { this.shake = Math.max(this.shake, hard * 0.95); const k = this.men[a], o = this.men[b]; if (k && o) this.kick.set(o.root.position.x - k.root.position.x, 0, o.root.position.z - k.root.position.z).multiplyScalar(hard * (k.own ? -0.3 : 0.3)); }
  }
  boing(k, i, mine) { if (!this.jolt) return; this.jolt[k] = 0; const m = this.men[i], p = m.root.position; m.sv -= 7; m.spin += 5; this.burst(p.x, p.y + 0.5, p.z, 18, 3, WHITE, { g: 8, up: 2, size: 0.26, life: 0.6 }); if (mine) this.shake = Math.max(this.shake, 0.4); }
  hit(i, mine) { const k = this.men[i], p = k.root.position; k.sv -= 9; k.spin += 12; k.scare = 1; this.burst(p.x, p.y + 0.5, p.z, 40, 4.5, WHITE, { g: 8, up: 2, size: 0.34, life: 0.8 }); if (mine) this.shake = Math.max(this.shake, 0.8); }
  gift(kind, i, x, z, mine) { const y = this.level(x, z), c = { pudding: [0xc98a4a, 0xfff3dc], spikes: [0xd6e4ff, 0x9fb8e8], glove: [0xff6a5a, 0xffffff], gust: [0xbfefff, 0xffffff] }[kind]; this.burst(x, y + 0.6, z, 34, 3.4, c, { up: 1.6, size: 0.28, life: 0.9, glow: true }); this.ring(x, y + 0.06, z, c[0], kind === 'gust' ? 16 : 3.4); const k = this.men[i]; if (k) { k.sv += 4; k.joy = Math.max(k.joy, 0.8); } if (kind === 'gust') { this.ring(x, y + 0.5, z, 0xffffff, 12, -0.1); for (let n = 0; n < 60; n++) { const a = Math.random() * 6.3, v = 7 + Math.random() * 6; this.puff(x + Math.sin(a), y + 0.2 + Math.random() * 0.9, z + Math.cos(a), Math.sin(a) * v, 0.6, Math.cos(a) * v, 0.6, 0.3, 0xffffff, { drag: 1.6, a: 0.8 }); } this.shake = Math.max(this.shake, mine ? 0.4 : 0.6); } }
  over(i, mine) { const k = this.men[i]; if (!k) return; k.scare = 2; if (mine) this.shake = Math.max(this.shake, 0.45); }
  mark(x, z) { this.spotRing.position.set(x, this.level(x, z) + 0.07, z); this.lie(this.spotRing, x, z); this.spotAt = 0; }
  ring(x, y, z, ink, v, t = 0) { const o = makeRing(0.84, 1, ink, 0.85); this.scene.add(o); this.rings.push({ o, x, y, z, v, t }); }
  cheer(i) { const k = this.men[i]; if (!k) return; k.joy = 4; const p = k.root.position; this.burst(p.x, p.y + 1, p.z, 90, 6, PARTY, { g: 9, up: 6, size: 0.28, life: 1.7 }); }
  party() { for (let k = 0; k < 8; k++) setTimeout(() => { if (!this.made) return; const a = k * 2.4, x = Math.sin(a) * 6, z = Math.cos(a) * 6, y = 4 + (k % 3); this.fireball(x, y, z, 1.1, PARTY[k % 6]); this.burst(x, y, z, 44, 7, [PARTY[k % 6], 0xffffff], { g: 5, size: 0.36, life: 1.3, glow: true }); }, 100 + k * 240); }
  /** The place on the top under a point of the screen. */
  pick(px, py) { if (!this.L) return null; this.ray.setFromCamera({ x: (px / this.w) * 2 - 1, y: 1 - (py / this.h) * 2 }, this.camera); const { origin: o, direction: d } = this.ray.ray; if (d.y > -0.01) return null; const t = -o.y / d.y; return { x: o.x + d.x * t, z: o.z + d.z * t }; }
  /** Where somebody who is out sits now, or would sit. */
  seat(i) { const k = this.men[i], p = this.berth(k && k.seat >= 0 ? k.seat : 0); return { x: p.x, z: p.z }; }

  // ---------- every frame ----------
  /** How high the ground is at a place at this moment, with the plate tipped over as it is. */
  level(x, z) { return this.L ? high(this.L, x, z) - (x * (this.tx || 0) + z * (this.tz || 0)) * 0.045 : 0; }
  /** g: { S, L, tick, time, men, got, balls, tx, tz, lead, watch, crowd, slow, closed }: who is where, as Play has worked it out. */
  frame(dt, g) {
    this.time += dt; if (!this.made || !g.S || this.made !== g.S.n) { if (this.dome) this.dome.position.copy(this.camera.position); return this.draw(); }
    this.tx = g.tx; this.tz = g.tz; const slow = g.slow ? 0.35 : 1, d = dt * slow; this.rise += dt; this.pieces(g, dt); this.riders(d, g, dt); this.things(d, g); this.look(dt, g); this.dome.position.copy(this.camera.position); this.clouds.rotation.y = this.time * 0.004; { const a = this.time * 0.05; this.balloon.position.set(Math.sin(a) * (this.L.R + 13), 1 + Math.sin(this.time * 0.4), 10 + Math.cos(a) * 9); this.balloon.rotation.y = this.time * 0.2; }
    this.rings = this.rings.filter((r) => { r.t += d; if (r.t > 0.7) { this.scene.remove(r.o); this.strip(r.o); return false; } if (r.t < 0) return true; r.o.visible = true; r.o.position.set(r.x, r.y, r.z); r.o.scale.setScalar(0.4 + r.t * r.v); r.o.material.opacity = 0.85 * (1 - r.t / 0.7); return true; });
    this.snowfall(dt); this.stepParticles(d); this.draw(); this.labels(g); this.placeFloaters(dt); this.adapt(dt);
  }
  /** The pieces: they come together at the start, shake when their time comes, and fall into the clouds. */
  pieces(g, dt) {
    const L = this.L, mv = this.move.value, t = this.time; this.deck.rotation.set(0, 0, 0); this.blink.value = 0.5 + 0.5 * Math.sin(t * 11); if (L.spin) this.deck.rotation.y = (turned(L, g.tick) * Math.PI) / 180; else if (L.wobble) this.deck.rotation.set(Math.atan(this.tz * 0.045), 0, -Math.atan(this.tx * 0.045));
    L.pieces.forEach((p, i) => {
      const v = mv[i], late = g.tick - p.fall; v.set(0, 0, 0, 0); if (this.rise < 1.9) { const d = Math.hypot(p.x, p.z) / L.R, u = back(Math.min(1, (this.rise - d * 0.75) / 0.8)); v.x = -(1 - u) * 9; v.y = (1 - u) * ((i % 3) - 1) * 0.7; v.z = (1 - u) * ((i % 5) - 2) * 0.3; }
      if (late >= 0) { const s = late / TPS; v.x = -6.5 * s * s - 0.4 * s; v.y = ((i % 3) - 1) * s * 0.5 + 0.12 * s; v.z = ((i % 5) - 2) * s * 0.24; if (v.x < -30) v.x = -30; if (!this.down[i]) { this.down[i] = 1; if (s < 0.5) { const [x, z] = this.turned(p.x, p.z); this.burst(x, this.level(x, z), z, 16, 2.4, WHITE, { g: 7, up: 1, size: 0.34, life: 0.9 }); this.shake = Math.max(this.shake, 0.22); } } }
      else { this.down[i] = 0; if (late > -SHAKE) { const k = (late + SHAKE) / SHAKE, j = 0.014 + k * 0.026; v.x -= k * 0.08 - Math.sin(t * 53 + i) * j * 0.9; v.y += Math.sin(t * 47 + i * 3) * j * 0.7; v.z += Math.cos(t * 59 + i * 5) * j * 0.7; v.w = 0.35 + 0.65 * k; if (Math.random() < dt * 7) { const [x, z] = this.turned(p.x + (Math.random() - 0.5) * 2, p.z + (Math.random() - 0.5) * 2); this.puff(x, this.level(x, z) - 0.6, z, 0, -1, 0, 0.8, 0.22, 0xffffff, { g: 6 }); } } }
    });
    // The lights along the edge go down with their pieces.
    if (this.bulbs) { this.bulbs.rotation.copy(this.deck.rotation); const y = this.bulbs.userData.y, a = this.bulbs.geometry.attributes.position; for (let k = 0; k < y.length; k++) a.array[k * 3 + 1] = y[k] + mv[this.lit[k][5]].x; a.needsUpdate = true; }
    if (this.springs) { L.men.forEach((m, k) => { const p = L.pieces[m.piece], v = mv[m.piece]; this.jolt[k] += dt; const j = this.jolt[k], s = Math.exp(-j * 3.4) * Math.sin(j * 21 + 1.4) * 0.34, up = high(L, m.x, m.z) + v.x; void p; this.springs.setMatrixAt(k, this.m4.compose(this.b.set(m.x, up, m.z), this.q4.setFromEuler(this.e4.set(s * 0.9 + Math.sin(t * 1.4 + k) * 0.03, Math.atan2(-m.x, -m.z) + Math.PI + Math.sin(t * 0.7 + k) * 0.25, s * 0.7)), this.s4.set(0.86 * (1 - s * 0.35), 0.86 * (1 + s * 0.7), 0.86 * (1 - s * 0.35)))); }); this.springs.instanceMatrix.needsUpdate = true; }
  }
  turned(x, z) { const a = this.deck.rotation.y, s = Math.sin(a), c = Math.cos(a); return this.L.spin ? [x * c + z * s, z * c - x * s] : [x, z]; }
  /** Everybody: sliding, ducking down, bumped, falling, under a parachute, in the cable car. */
  riders(dt, g, real) {
    const L = this.L; let n = 0; this.spare = g; const blob = (x, y, z, w) => { if (n < 14) this.blobs.setMatrixAt(n++, this.m4.compose(this.b.set(x, y, z), this.q4.identity(), this.s4.set(w, 1, w))); }; let aim = null;
    for (const k of this.men) {
      if (!k) continue; const m = g.men[k.i]; if (!m) { k.root.visible = false; continue; } k.root.visible = true; k.joy = Math.max(0, k.joy - real); k.scare = Math.max(0, k.scare - dt * 1.1); const t = this.time + k.t0, v = Math.hypot(m.vx, m.vz), soft = (r) => (this.fresh ? 1 : 1 - Math.exp(-real * r));
      // A spring in everything: squash and stretch.
      k.sv += (-k.sq * 260 - k.sv * 15) * Math.min(0.03, dt); k.sq = clamp(k.sq + k.sv * dt, -0.42, 0.42); k.spin *= Math.exp(-dt * 3.2); if (Math.abs(k.spin) < 0.05) k.spin = 0;
      const age = m.fell ? g.time - m.fell : -1; if (m.fell && age > HUNG && !(age < HUNG + 90 && !k.puffed && k.seat < 0 && age < OPEN)) { this.aboard(k, m, g, real, t); continue; } if (!m.fell && k.seat >= 0) this.leaveCar(k); k.chuteOff = false;
      // Which way it points: where the thumb wants to go, and round and round after a bump.
      const want = m.lx || m.lz ? Math.atan2(m.lx, m.lz) : (m.d * 2 * Math.PI) / 64; if (k.yaw === null || this.fresh) k.yaw = want; k.yaw = turn(k.yaw, want, soft(m.wind || m.hot ? 26 : 9)); k.turn = (k.turn || 0) + k.spin * dt; if (!k.spin) k.turn = turn(k.turn, 0, soft(5));
      let y = this.level(m.x, m.z), tip = 0; if (this.rise < 1.9) { const d = Math.hypot(m.x, m.z) / L.R; y -= (1 - back(Math.min(1, (this.rise - d * 0.75) / 0.8))) * 9; }
      if (!m.fell) {
        // It lies flat on the slope, and leans: at once with your thumb, and a little with every push.
        const e = 0.3, sx = (this.level(m.x + e, m.z) - this.level(m.x - e, m.z)) / (2 * e), sz = (this.level(m.x, m.z + e) - this.level(m.x, m.z - e)) / (2 * e); k.lx = lerp(k.lx, m.lx, soft(22)); k.lz = lerp(k.lz, m.lz, soft(22)); const px = (m.vx - k.vx) / Math.max(0.004, dt), pz = (m.vz - k.vz) / Math.max(0.004, dt); k.px = lerp(k.px, clamp(px * 0.02, -0.5, 0.5), soft(9)); k.pz = lerp(k.pz, clamp(pz * 0.02, -0.5, 0.5), soft(9)); k.vx = m.vx; k.vz = m.vz;
        const big = m.heavy ? 1.14 : 1; k.big = lerp(k.big || 1, big, soft(8)); const hop = k.joy > 0 && g.closed ? Math.abs(Math.sin(t * 8)) * 0.34 : 0; k.root.position.set(m.x, y + hop, m.z); k.root.rotation.set(0, 0, 0); k.up1 = k.up1 || new T.Vector3(0, 1, 0); this.up.set(-sx, 1, -sz).normalize(); k.root.quaternion.setFromUnitVectors(k.up1, this.up).multiply(this.q4.setFromAxisAngle(k.up1, k.yaw + k.turn + Math.PI));
        // The same lean, seen from the sled. Toys look to -z.
        const c = Math.cos(k.yaw + k.turn + Math.PI), s = Math.sin(k.yaw + k.turn + Math.PI), fx = k.lx * 0.7 - k.px, fz = k.lz * 0.7 - k.pz, a = fx * c - fz * s, b = fx * s + fz * c, duck = m.wind ? 0.3 : 0; k.rock.rotation.set(b * 0.2 + duck - (m.hot ? 0.16 : 0), 0, -a * 0.2); k.rock.position.set(0, duck * 0.1 + Math.abs(b) * 0.05, duck * 0.4); const sq = k.sq; k.rock.scale.set(k.big * (1 - sq * 0.42), k.big * (1 + sq * 0.85), k.big * (1 - sq * 0.42 + (m.hot ? 0.12 : 0)));
        const edge = this.brink(m.x, m.z, g.tick), scare = Math.max(k.scare, edge * Math.min(1, v / 3)); k.nod = lerp(k.nod || 0, m.wind ? 0.35 : -clamp(b * 0.3, -0.3, 0.3), soft(12)); pose(k, { t, up: k.joy > 0 ? 1 : clamp(scare, 0, 1), flap: clamp(scare, 0, 1.2), joy: k.joy > 0 ? 1 : 0, look: Math.sin(t * 0.8) * 0.35 * (v < 1 ? 1 : 0.2) + clamp(k.spin * 0.05, -0.6, 0.6), nod: k.nod, lx: -a, lz: -b }); if (k.chute) k.chute.visible = false; k.sled.visible = true;
        this.spray(k, m, v, dt, y); if (this.rise > 1.5) blob(m.x, y + 0.035, m.z, 2.05 * k.big); if (k.own && !g.crowd && !g.closed && this.rise > 1.6) aim = [k, m, y];
      } else {
        // Over the edge: it tips, tumbles, and then a parachute with a red nose.
        const s = age / TPS, o = OPEN / TPS, drop = (u) => 0.9 * u + 7 * u * u; let x, z; const slide = Math.min(s, o), k1 = (1 - Math.exp(-slide * 1.5)) / 1.5; x = m.x + k.vx * k1; z = m.z + k.vz * k1; if (s < 0.25) { k.vx = lerp(k.vx, m.vx, 0.5); k.vz = lerp(k.vz, m.vz, 0.5); }
        if (!k.gone) { k.gone = true; k.puffed = false; k.fx = k.vx / (Math.hypot(k.vx, k.vz) || 1); k.fz = k.vz / (Math.hypot(k.vx, k.vz) || 1); } y = this.level(m.x, m.z) - 0.05 - drop(slide); tip = Math.min(slide * 5, 6.3); k.root.position.set(x, y, z);
        if (s < o) { k.root.quaternion.setFromAxisAngle(this.n4.set(k.fz, 0, -k.fx), tip).multiply(this.q4.setFromAxisAngle(this.up.set(0, 1, 0), k.yaw + k.turn + Math.PI)); k.rock.rotation.set(0, 0, 0); k.rock.position.set(0, 0, 0); k.rock.scale.setScalar(1); pose(k, { t, up: 1, flap: 1.3, nod: -0.3 }); if (k.chute) k.chute.visible = false; k.bear.position.y = 0.36; }
        else {
          if (!k.chute) { k.chute = EXTRA.chute(k.ink); this.scene.add(k.chute); } if (!k.puffed) { k.puffed = true; this.burst(x, y + 1.6, z, 26, 3, WHITE, { size: 0.4, life: 0.6, g: 1 }); } const u = s - o, open = back(Math.min(1, u * 3.2)), end = (HUNG - OPEN) / TPS, yy = y - 0.75 * u + Math.max(0, 0.5 - u) * 0.3, out = 1.1 * u, gone = clamp((u - end + 0.45) / 0.45, 0, 1); x += k.fx * out; z += k.fz * out; const sway = Math.sin(t * 2.3) * 0.22; k.root.position.set(x, yy, z); k.root.quaternion.setFromEuler(this.e4.set(Math.sin(t * 1.7) * 0.1, this.quarter ? Math.PI / 2 : 0, sway)); k.rock.scale.setScalar(1); k.sled.visible = u < 0.9; k.sled.position.set(0, -4.5 * u * u, 0); k.sled.rotation.set(u * 3, 0, u * 2); pose(k, { t, up: 1, flap: 0.12, joy: 0.3 }); k.chute.visible = true; k.chute.position.set(x, yy + 1.0, z); k.chute.quaternion.setFromEuler(this.e4.set(0, this.quarter ? Math.PI / 2 : 0, sway * 0.8)); k.chute.scale.set(open * 0.92 * (1 - gone), open * 0.92 * (1 - gone), open * 0.92 * (1 - gone)); k.root.scale.setScalar(1 - gone); if (gone > 0.05 && Math.random() < real * 40) this.puff(x, yy + 0.8, z, 0, 0.4, 0, 0.6, 0.7, 0xffffff, { a: 0.7 });
        }
        continue;
      }
      if (k.gone) { k.gone = false; k.root.scale.setScalar(1); k.sled.position.set(0, 0, 0); k.sled.rotation.set(0, 0, 0); } this.extras(k, m, real);
      if (k.fire > 0 || m.hot) { k.fire = Math.max(0, (k.fire || 0) - dt); const f = k.yaw + Math.PI, bx = Math.sin(f), bz = Math.cos(f); for (const s of [-1, 1]) this.puff(m.x + bx * 0.9 + bz * 0.34 * s, y + 0.5, m.z + bz * 0.9 - bx * 0.34 * s, bx * 3 + (Math.random() - 0.5), 0.5, bz * 3 + (Math.random() - 0.5), 0.3, 0.42, FIRE[Math.floor(Math.random() * 3)], { glow: true, grow: -0.6 }); }
    }
    for (const k of this.men) if (k) settleRider(k);
    this.blobs.count = n; this.blobs.instanceMatrix.needsUpdate = true; this.aim.visible = !!aim; if (aim) { const [k, m, y] = aim, u = this.aim.material.uniforms; this.aim.position.set(m.x, y + 0.05, m.z); this.lie(this.aim, m.x, m.z); u.full.value = m.cool <= 0 ? 1 : 1 - m.cool / 132; u.turn.value = Math.atan2(m.lx, m.lz); u.much.value = Math.hypot(m.lx, m.lz); u.t.value = this.time; }
  }
  /** Lays something flat on the slope at a place. */
  lie(o, x, z, e = 0.3) { this.up.set(-(this.level(x + e, z) - this.level(x - e, z)) / (2 * e), 1, -(this.level(x, z + e) - this.level(x, z - e)) / (2 * e)).normalize(); o.quaternion.setFromUnitVectors(UP, this.up); }
  /** How close to the edge somebody is, 0 to 1. */
  brink(x, z, t) { const L = this.L; let best = 9; const a = -this.deck.rotation.y, s = Math.sin(a), c = Math.cos(a), u = L.spin ? x * c + z * s : x, w = L.spin ? z * c - x * s : z; for (const [cx] of L.mids) { let r = 0; for (const p of L.pieces) if (!p.flat && p.cx === cx && p.fall > t && p.r1 > r) r = p.r1; best = Math.min(best, Math.hypot(u - cx, w) - r); } return clamp(1 + best / 1.1, 0, 1); }
  /** Snow from under the runners, and the tracks they leave. */
  spray(k, m, v, dt, y) {
    if (v < 0.8 || this.rise < 1.6) return; const nx = m.vx / v, nz = m.vz / v, side = Math.abs(Math.sin(k.yaw + k.turn) * nz - Math.cos(k.yaw + k.turn) * nx), much = clamp((v - 1.5) / 6, 0, 1) * (0.25 + side * 1.5) + (m.stun ? 0.5 : 0); if (Math.random() < dt * 70 * much) this.puff(m.x - nx * 0.5 + (Math.random() - 0.5) * 0.7, y + 0.08, m.z - nz * 0.5 + (Math.random() - 0.5) * 0.7, nx * v * 0.35 + (Math.random() - 0.5) * 1.6, 1.2 + Math.random() * 1.4 * much, nz * v * 0.35 + (Math.random() - 0.5) * 1.6, 0.5, 0.22 + much * 0.12, 0xffffff, { g: 7, a: 0.85 });
    k.dist += v * dt; if (k.dist < 0.3) return; const l = Math.min(1.2, k.dist + 0.06); k.dist = 0; const a = -this.deck.rotation.y, s = Math.sin(a), c = Math.cos(a), h = Math.atan2(m.vx, m.vz) + (this.L.spin ? a : 0); for (const o of [-0.36, 0.36]) { const x0 = m.x + nz * o - nx * l * 0.5, z0 = m.z - nx * o - nz * l * 0.5, x = this.L.spin ? x0 * c + z0 * s : x0, z = this.L.spin ? z0 * c - x0 * s : z0, q = this.strokes[this.stroke]; Object.assign(q, { t: 0, x, z, h, l }); this.stroke = (this.stroke + 1) % TRACKS; }
  }
  extras(k, m, real) {
    for (const [what, on] of [['heavy', m.heavy], ['grip', m.grip], ['glove', m.glove]]) { let o = k[what]; if (!on) { if (o) o.visible = false; continue; } if (!o) { o = k[what] = EXTRA[what](); o.userData.t = 0; o.userData.s = o.scale.x; k.rock.add(o); } if (!o.visible) o.userData.t = 0; o.visible = !(on > 1 && on < 90 && Math.sin(this.time * 22) < 0); o.userData.t += real; o.scale.setScalar(o.userData.s * back(o.userData.t * 3) * (what === 'glove' ? 1 + Math.sin(this.time * 9) * 0.05 : 1)); }
  }
  /** Out: in a cable car, with a good view. */
  aboard(k, m, g, real, t) {
    if (k.seat < 0) { const taken = this.men.filter((q) => q && q !== k).map((q) => q.seat); let s = 0; while (taken.includes(s)) s++; k.seat = s; k.landed = g.time - m.fell > HUNG + 60 ? 9 : 0; if (k.chute) k.chute.visible = false; k.sled.visible = false; for (const w of ['heavy', 'grip', 'glove']) if (k[w]) k[w].visible = false; k.rock.rotation.set(0, 0, 0); k.rock.position.set(0, 0, 0); } k.landed += real; const p = this.berth(k.seat, this.a), q = back(Math.min(1, k.landed * 1.8)); k.root.position.set(p.x, p.y + 0.5 + Math.abs(Math.sin(t * 7)) * (k.joy > 0 ? 0.16 : 0), p.z); k.root.quaternion.setFromEuler(this.e4.set(0, this.quarter ? Math.PI / 2 : 0, 0)); k.root.scale.setScalar(1.15 * Math.max(0.01, q)); k.rock.scale.setScalar(1); pose(k, { t, up: k.joy > 0 ? 1 : 0.1, joy: k.joy > 0 ? 1 : 0, look: Math.sin(t * 0.6) * 0.5, nod: 0.2 }); k.gone = true;
  }
  leaveCar(k) { k.seat = -1; k.root.scale.setScalar(1); k.sled.visible = true; k.gone = false; k.sled.position.set(0, 0, 0); k.sled.rotation.set(0, 0, 0); }
  /** Presents, snowballs, cable cars and tracks. */
  things(dt, g) {
    const L = this.L, seen = new Set(); if (g.tick >= 0) for (const q of L.gifts) { if (g.tick < q.at || g.tick > q.till || g.got & (1 << q.id)) continue; seen.add(q.id); let o = this.gifts.get(q.id); if (!o) { o = { ...makeGift(q.kind), t: 0 }; this.scene.add(o.root); this.gifts.set(q.id, o); } o.t += dt; const [x, z] = this.turned(q.x, q.z), late = q.till - g.tick < 2 * TPS && Math.sin(this.time * 16) < 0, in1 = Math.min(1, o.t * 1.6); o.root.position.set(x, this.level(x, z), z); o.m.position.y = (q.kind === 'pudding' ? 0.25 : q.kind === 'gust' ? 0.35 : 0.75) + Math.sin(this.time * 3) * 0.1 + (1 - ease(in1)) * 6; o.m.rotation.set(q.kind === 'spikes' ? -0.6 : q.kind === 'glove' ? 0.4 : 0, this.time * 1.6, 0); o.m.visible = !late; o.glow.scale.setScalar(1 + Math.sin(this.time * 5) * 0.08); this.lie(o.glow, x, z); }
    for (const [id, o] of this.gifts) if (!seen.has(id)) { this.scene.remove(o.root); this.strip(o.root); this.gifts.delete(id); }
    // Big snowballs: first the lane they will take, then the ball itself, which jumps from the cable car.
    this.rollers.forEach((o, n) => { const b = g.balls[g.balls.length - 1 - n]; o.o.visible = o.lane.visible = false; if (!b) return; const u = (g.tick - b.at) / TPS, w = WARN / TPS, k = u - w; if (u < 0 || k > b.far / ROLL + 1.6) return; const s = k * ROLL, enter = this.onto(b), leave = b.far - enter, x = b.x + b.dx * s, z = b.z + b.dz * s; let y; if (s < enter) { const q = clamp((u + 0.0) / (w + enter / ROLL), 0, 1), from = this.berth(this.men[b.i] && this.men[b.i].seat >= 0 ? this.men[b.i].seat : 0), ex = b.x + b.dx * enter, ez = b.z + b.dz * enter; o.o.position.set(lerp(from.x, ex, q), lerp(from.y + 0.8, this.level(ex, ez) + BALL * 0.9, q) + Math.sin(q * Math.PI) * 2.2, lerp(from.z, ez, q)); o.o.scale.setScalar(o.size = (o.size0 = o.size0 || o.o.scale.x) * (0.35 + 0.65 * ease(q * 1.3))); } else { y = this.level(x, z) + BALL * 0.92; if (s > leave) { const f = (s - leave) / ROLL; y -= 7 * f * f; } o.o.position.set(x, y, z); o.o.scale.setScalar(o.size0 || o.o.scale.x); if (Math.random() < dt * 40 && s < leave) this.puff(x, y - 0.7, z, (Math.random() - 0.5) * 2, 1.4, (Math.random() - 0.5) * 2, 0.6, 0.35, 0xffffff, { g: 6 }); } o.o.visible = true; o.o.quaternion.setFromAxisAngle(this.n4.set(b.dz, 0, -b.dx), s / BALL);
      const on = clamp(u * 5, 0, 1) * clamp((leave - s) / 3, 0, 1); if (on > 0.01) { const l = leave - enter; o.lane.visible = true; layLane(o.lane, b.x + b.dx * enter, b.z + b.dz * enter, b.dx, b.dz, l, BALL * 2.1, (x, z) => this.level(x, z), (x, z) => ground(L, x, z, g.tick)); const q = o.lane.material.uniforms; q.on.value = on; q.t.value = this.time; q.far.value = l; } });
    this.spotAt += dt; this.spotRing.visible = this.spotAt < 1.2; if (this.spotRing.visible) { this.spotRing.scale.setScalar(1 + Math.sin(this.spotAt * 14) * 0.12); this.spotRing.material.opacity = 1.2 - this.spotAt; }
    // The cars, with whoever is out in them; two empty ones go by behind them.
    const mat = this.m4, one = this.s4; for (let k = 0; k < BERTHS + 2; k++) { if (k < BERTHS) { this.berth(k, this.b); const u = Math.ceil(k / 2) * (k % 2 ? 1 : -1) * this.gap; this.b.set(u, this.b.y, 0); one.setScalar(CAR * Math.min(1, this.gap / 2)); } else { const u = ((this.time * 1.1 + (k - BERTHS) * 38) % 76) - 38; this.b.set(u, WIRE + 1.4 - 2.52, 3.4); one.setScalar(0.9); } mat.compose(this.b, this.q4.identity(), one); this.cars.setMatrixAt(k, mat); } this.cars.instanceMatrix.needsUpdate = true;
    this.strokes.forEach((q, k) => { if (q.t > 5) return; q.t += dt; const w = q.t > 4.9 ? 0 : 0.085 * (1 - q.t / 5); mat.compose(this.b.set(q.x, high(L, q.x, q.z) + 0.022, q.z), this.q4.setFromAxisAngle(this.n4.set(0, 1, 0), q.h), one.set(w, 1, w ? q.l : 0)); this.tracks.setMatrixAt(k, mat); }); this.tracks.instanceMatrix.needsUpdate = true;
  }
  /** How far along its way a snowball gets onto the top. */
  onto(b) { const R = this.L.R, m = b.x * b.dx + b.z * b.dz, c = b.x * b.x + b.z * b.z - R * R, q = m * m - c; return q > 0 ? Math.max(0, -m - Math.sqrt(q)) : Math.max(0, -m - 1); }

  // ---------- the camera ----------
  /** Always from the same side, so that up on the screen stays up on the mountain. As close as it can be, with you, who is near, and the edge in the picture. */
  look(dt, g) {
    const L = this.L, up = this.w < this.h, rate = (v) => (this.fresh ? 1 : 1 - Math.exp(-dt * v)), Q = this.quarter, ax = (p) => (Q ? p.z : -p.x), az = (p) => (Q ? p.x : p.z); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const take = (x, z, r) => { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); z0 = Math.min(z0, z - r); z1 = Math.max(z1, z + r); };
    for (const p of L.pieces) if (p.fall > g.tick - 20) { if (p.flat) take(ax(p), az(p), 1.2); else { const r = p.r1; for (const a of [p.a, (p.a + p.b) / 2, p.b]) { const q = (a * Math.PI) / 180, o = L.spin ? { x: Math.sin(q) * r, z: Math.cos(q) * r } : { x: p.cx + Math.sin(q) * r, z: p.cz + Math.cos(q) * r }; take(ax(o), az(o), 0.1); } } } if (L.spin) { const r = Math.max(x1, -x0, z1, -z0); take(0, 0, r); } for (const m of g.men) if (m && !m.fell) take(ax(m), az(m), 1.1); if (x0 > x1) take(0, 0, 3);
    // How much of the picture there is: at the top hang the names, at the bottom is the text. T, B: how far up and down from the middle that is, in halves of the screen.
    const me = g.watch >= 0 ? g.men[g.watch] : null, out = !me && !g.crowd && !g.closed, tan = Math.tan((this.camera.fov * Math.PI) / 360), wide = tan * this.camera.aspect, el = up ? 1.02 : 0.88, se = Math.sin(el), ce = Math.cos(el), T1 = 1 - (up ? (g.pads ? Math.min(256, this.h * 0.37) : 210) : this.h > 480 ? 170 : 100) / this.h, B1 = 1 - (up ? (g.pads ? Math.min(150, this.h * 0.2) : 60) : 36) / this.h; if (out || (g.crowd && g.men.some((m) => m && m.fell))) { z1 = Math.max(z1, (Q ? this.lift.position.x : this.lift.position.z) + 1.6); x0 = Math.min(x0, -3.4 * this.gap); x1 = Math.max(x1, 3.4 * this.gap); } // the cable cars as well
    const low1 = (B1 * tan) / (se + B1 * tan * ce), high1 = (T1 * tan) / (se - T1 * tan * ce), tall = z1 - z0 + 0.6, broad = x1 - x0 + (up ? 0.5 : 1.4), whole = Math.max(tall / (low1 + high1), broad / 2 / wide), far0 = me ? Math.min(whole, up ? 22 : 18) : whole; let far = Math.max(far0, 11); // the camera is this far away; from there you see from cz - far * low1 to cz + far * high1
    const mid = ((high1 - low1) / 2) * far, half = ((high1 + low1) / 2) * far, fit = (p, a, b, h) => (!me || b - a <= 2 * h ? (a + b) / 2 : clamp(p, a + h, b - h)); let cx = fit(me ? ax(me) + (Q ? me.vz : -me.vx) * 0.2 : 0, x0 - 0.4, x1 + 0.4, far * wide * 0.96), cz = fit(me ? az(me) + (Q ? me.vx : me.vz) * 0.2 : 0, z0 - 0.4, z1 + 0.4, half) - mid;
    this.zoom = Math.max(0, this.zoom - dt * 0.9); this.close = lerp(this.close, g.slow ? 1 : 0, rate(5)); if (this.close > 0.02) { const l = g.men.filter((m) => m && (!m.fell || g.tick - m.fell < 60)); if (l.length) { const mx = l.reduce((a, m) => a + ax(m), 0) / l.length, mz = l.reduce((a, m) => a + az(m), 0) / l.length; cx = lerp(cx, mx, this.close * 0.6); cz = lerp(cz, mz, this.close * 0.6); far = lerp(far, Math.min(far, 13), this.close * 0.7); } }
    // It starts low, over the clouds, and comes up to where you can see everything.
    const o = ease(g.lead), low = 1 - o; this.far = lerp(this.far, far, rate(this.box ? 2.4 : 60)); if (!this.box) this.box = { x: cx, z: cz }; this.box.x = lerp(this.box.x, cx, rate(5)); this.box.z = lerp(this.box.z, cz, rate(5)); const e1 = lerp(0.2, el, o), f1 = this.far * (1 + low * 0.55), sway = low * 0.7 + Math.sin(this.time * 0.35) * 0.012, wx = this.box.x, wz = this.box.z, ex = wx + Math.sin(sway) * Math.cos(e1) * f1, ez = wz - Math.cos(sway) * Math.cos(e1) * f1, ey = Math.sin(e1) * f1 + low * 1.5, put = (v, a, y, b) => (Q ? v.set(b, y, a) : v.set(-a, y, b)), base = -0.3; put(this.eye, ex, ey + base, ez); put(this.to, wx, base + low * 1.5, wz);
    this.kick.multiplyScalar(Math.exp(-dt * 7)); this.shake = Math.max(0, this.shake - dt * 1.7); const j = this.shake * this.shake * 0.8; this.camera.position.set(this.eye.x + (Math.random() - 0.5) * j + this.kick.x, this.eye.y + (Math.random() - 0.5) * j, this.eye.z + (Math.random() - 0.5) * j + this.kick.z); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.a.copy(this.to).addScaledVector(this.kick, 0.8));
    const reach = Math.ceil(Math.min(L.R + 1.5, 13)), sc = this.sun.shadow.camera; if (sc.right !== reach) { Object.assign(sc, { left: -reach, right: reach, top: reach, bottom: -reach }); sc.updateProjectionMatrix(); } this.sun.target.position.set(0, 0, 0); this.sun.position.copy(this.sunDir); if (this.halo) this.halo.material.uniforms.tall.value = this.h * this.ratio; if (this.bulbs) this.bulbs.material.uniforms.tall.value = this.h * this.ratio; this.fresh = false;
  }
  snowfall(dt) { this.flakes += dt * 9; const p = this.camera.position; while (this.flakes > 1) { this.flakes--; const a = Math.random() * 6.3, r = 3 + Math.random() * 14; this.puff(p.x * 0.5 + Math.cos(a) * r, p.y - 2 + Math.random() * 4, p.z * 0.5 + Math.sin(a) * r, 0.5, -1.7, 0.2, 7, 0.09 + Math.random() * 0.07, 0xffffff, { drag: 0, a: 0.7 }); } }
  labels(g) { for (const k of this.men) { if (!k) continue; const m = g.men[k.i], gone = m && m.fell && (g.watch >= 0 || g.closed || g.time - m.fell < HUNG); // while you ride yourself, the names in the cable cars would only hang under the scores
      if (this.hideTags || !k.root.visible || gone) { k.tag.style.display = 'none'; continue; } k.tag.classList.toggle('self', !!(k.own && !g.crowd && !m.fell)); const p = k.root.position; this.place(k.tag, p.x, p.y + (m.fell ? -1.25 : 1.75 * (k.big || 1)), p.z); } }
}
void SIZE; void BERTHS;
