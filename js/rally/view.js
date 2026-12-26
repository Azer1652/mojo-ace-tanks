// The picture of Sleigh Rally: the landscape of the race, seen from above. Up is always
// the same way, so that what you point at is where you go.
import * as T from '../../vendor/three.min.js';
import { C, lerp } from '../scene.js';
import { View as RaceView } from '../race/view.js';
import { COLORS, bake, shared, css } from '../models.js';
import { many, tinted, SIGHTS, clock, cheering } from '../race/models.js';
import { spot, VERGE } from '../race/track.js';
import { toy } from '../toys.js';
import '../toys/ice.js';
import '../toys/snow.js';
import '../toys/bomb.js';
import { TOP, TREATS, ballAt, canesOf, kindOf } from './sim.js';

SIGHTS.yard = [['xmas', 2.6, 6, 0.06], ['biscuit', 1, 7, 0.5], ['icecastle', 0.9, 9, 0.68], ['sleigh', 1.4, 8, 0.9]];
const FOV = 38, TILT = 0.24; // degrees; how far the camera leans over, in radians: enough to see that things stand up
const SHORT = [35, 7]; // metres that fit on the short side of the screen: standing still, and what is added at full speed
const PAPER = ['#e0342f', '#2fa35a', '#ffd23f', '#3f9ff0', '#ffffff', '#b17cff'];
const RING = { snow: 0x5cc8ff, heal: 0xff6a7c, boost: 0xffb23f }, DISC = { snow: '#2a6fb4', heal: '#c9302b', boost: '#e8742a' }; // as on the buttons
Object.assign(SIGHTS, { harbour: [['icecastle', 1.1, 10, 0.12], ['xmas', 3, 7, 0.4], ['icecastle', 0.8, 9, 0.62], ['sleigh', 1.3, 8, 0.86]], street: [['sleigh', 1.4, 8, 0.16], ['biscuit', 1, 7, 0.42], ['xmas', 3.4, 8, 0.6], ['biscuit', 0.8, 6, 0.8]], ridge: [['xmas', 3.4, 8, 0.1], ['sleigh', 1.4, 8, 0.33], ['biscuit', 1, 7, 0.5], ['xmas', 2.8, 7, 0.84]] });
/** What can lie on the road looks like the button it is good for: the same picture on the same colour. */
function badge(kind) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'), R = 128; cv.width = cv.height = 2 * R; const disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(R, R, r, 0, 7); g.fill(); }; disc(R - 1, '#ffffff'); disc(R - 15, DISC[kind]); g.font = '138px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(TREATS[kind].icon, R, R + 8);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}

export class View extends RaceView {
  constructor(canvas, tags) {
    super(canvas, tags); this.fov = [FOV, FOV]; this.camera.near = 8; this.camera.far = 700; this.snow.visible = false; this.wheels.visible = false; const s = this.sun.shadow.camera; s.left = s.bottom = -52; s.right = s.top = 52; s.far = 260; s.updateProjectionMatrix();
    // flat: it lies down, with what is this high up in the middle
    const lots = (name, n, flat) => { const g = flat ? toy(name).clone().translate(0, -flat, 0).rotateX(-Math.PI / 2) : toy(name), m = tinted(new T.InstancedMesh(g, many, n)); m.geometry.setAttribute('hidden', new T.InstancedBufferAttribute(new Float32Array(n), 1)); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.scene.add(m); return m; };
this.shots = lots('snowball', 48); this.canes = lots('cane', 96, 1.35); this.bombs = lots('bb-bauble', 40); this.caps = lots('bb-cap', 40); this.canes.castShadow = false; /* they lie on the road */
    this.lot = Object.fromEntries(Object.keys(TREATS).map((k) => { const m = new T.InstancedMesh(new T.CircleGeometry(1.75, 36).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ map: badge(k), transparent: true, alphaTest: 0.5, fog: false }), 24); m.frustumCulled = false; m.castShadow = true; m.count = 0; this.scene.add(m); return [k, m]; })); this.v2 = new T.Vector3();
    const flat = (g, color, o = {}) => { g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o })); m.renderOrder = 2; m.frustumCulled = false; this.scene.add(m); return m; };
    this.ring = flat(new T.RingGeometry(2.25, 2.6, 40), 0xffffff, { opacity: 0.9 }); const tip = new T.Shape([[0, 5.1], [-0.85, 3.7], [0, 4.05], [0.85, 3.7]].map(([x, y]) => new T.Vector2(x, y))); this.tip = flat(new T.ShapeGeometry(tip), 0xffffff); this.ring.visible = this.tip.visible = false;
    this.plates = new T.InstancedMesh(new T.RingGeometry(1.25, 1.75, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 64); this.plates.frustumCulled = false; this.plates.count = 0; this.scene.add(this.plates); this.lying = 0; this.fresh1 = new Map();
    this.eye = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }, position: { x: 0, z: 0 }, fov: 100, aspect: 1.4 }; this.lead = { x: 0, z: 0 }; this.size = 0; this.want = null;
  }
  /** Particles are made for a camera close by, with a wide view. */
  dot() { return super.dot() * 2.05; }
  /** No sky, no horizon: nobody will ever see them. */
  backdrop(look) { if (this.scene.background && this.scene.background.dispose) this.scene.background.dispose(); this.scene.background = C(look.shade); this.scene.fog = new T.Fog(look.low, 420, 1100); }
  skyline() { return null; }
  landscape(key) { super.landscape(key); const t = this.track; for (const k of this.woods.kinds.values()) { k.nigh = 1e9; k.reach = 170; } const x = [Math.min(...t.x), Math.max(...t.x)], z = [Math.min(...t.z), Math.max(...t.z)], e = 2 * (t.wide + VERGE + 4); this.all = { x: (x[0] + x[1]) / 2, z: (z[0] + z[1]) / 2, w: x[1] - x[0] + e, h: z[1] - z[0] + e }; }
  away() { return 10; }
  build(S) {
    super.build(S); this.colors = S.players.map((p) => p.color % COLORS.length); const curl = (x) => new T.TubeGeometry(new T.CatmullRomCurve3([[x, 0.16, 2.1], [x, 0.12, 0], [x, 0.14, -1.6], [x, 0.42, -2.35], [x, 0.95, -2.5], [x, 1.15, -2.15]].map((p) => new T.Vector3(...p))), 22, 0.15, 6), bar = (z) => new T.BoxGeometry(2.5, 0.16, 0.2).translate(0, 0.42, z);
    this.runners = this.runners || bake([[curl(-1.2), 0xffc62e], [curl(1.2), 0xffc62e], [bar(1.1), 0xc98a12], [bar(-1.1), 0xc98a12]]);
    this.cars.forEach((k) => { const m = new T.Mesh(this.runners, shared); m.castShadow = true; k.body.add(m); k.body.position.y = 0.05; k.bar = document.createElement('i'); k.fill = document.createElement('s'); k.bar.append(k.fill); k.tag.append(k.bar); k.tag.classList.add('ra-tag'); Object.assign(k, { hp: 1, out: false, safe: false, vx: 0, vz: 0, kick: 0 }); });
    this.ring.visible = this.tip.visible = false; this.size = 0; this.lead.x = this.lead.z = 0;
  }
  leave() { super.leave(); this.ring.visible = this.tip.visible = false; }

  // ---------- on the road ----------
  furnishRoad(t) {
    this.places = t.gifts.map((g, k) => ({ ...spot(t, g.s, g.d), kind: kindOf(k), pop: 1 })); this.rows = canesOf(t).map((q) => ({ ...spot(t, q.s, q.d), pop: 1 })); this.places.forEach((p, k) => this.plates.setColorAt(k, C(RING[p.kind]))); this.fresh1.clear(); this.lying = 0; this.plates.count = this.places.length; if (this.plates.instanceColor) this.plates.instanceColor.needsUpdate = true;
  }
  treats(backs, at) {
    const n = { snow: 0, heal: 0, boost: 0 }; if (!this.places) return;
    this.places.forEach((p, k) => {
      p.pop = backs[k] <= at ? Math.min(1, p.pop + 0.07) : 0; const s = p.pop * (1 + Math.sin(this.time * 3 + k) * 0.05), beat = 0.55 + 0.45 * p.pop;
      this.m4.compose(this.v.set(p.x, p.y + 0.12, p.z), this.q.identity(), this.v2.set(beat, 1, beat)); this.plates.setMatrixAt(k, this.m4); if (p.pop > 0.02) { this.m4.compose(this.v.set(p.x, p.y + 0.9 + Math.sin(this.time * 2.2 + k) * 0.12, p.z), this.q.setFromEuler(this.e.set(TILT, 0, 0)), this.v2.set(s, s, s)); this.lot[p.kind].setMatrixAt(n[p.kind]++, this.m4); }
    });
    for (const [k, m] of Object.entries(this.lot)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; } this.plates.instanceMatrix.needsUpdate = true;
  }
  taken(k) { const p = this.places && this.places[k]; if (!p || p.pop < 0.5) return; p.pop = 0; this.burst(p.x, p.y + 1, p.z, 16, 7, ['#ffffff', '#ffd23f', css(RING[p.kind])], { g: 8, size: 0.4, life: 0.6, up: 2 }); }
  /** Candy canes: those that always lie there, and the spilt ones, which twinkle before they go. */
  sweets(t, backs, spilt, at) {
    let n = 0; if (!this.rows) return; const lay = (x, y, z, turn, s) => { if (n >= 96) return; this.m4.compose(this.v.set(x, y + 0.35, z), this.q.setFromEuler(this.e.set(0, turn, 0)), this.v2.set(s, s, s)); this.canes.setMatrixAt(n++, this.m4); };
    this.rows.forEach((p, k) => { p.pop = backs[k] <= at ? Math.min(1, p.pop + 0.08) : 0; if (p.pop > 0.02) lay(p.x, p.y, p.z, 0.35 + Math.sin(this.time * 2.4 + k * 0.7) * 0.3, 0.86 * p.pop); });
    for (const e of spilt) { const f = this.fresh1.get(e.id), old = f ? this.time - f.t : 9, u = Math.min(1, old / 0.5), left = e.till - at; if (left < 3000 && Math.floor(this.time * 8) % 2) continue; const x = f ? lerp(f.x, e.x, u) : e.x, z = f ? lerp(f.z, e.z, u) : e.z; lay(x, Math.sin(u * Math.PI) * 2.6, z, e.id + (1 - u) * 9 + Math.sin(this.time * 2.4 + e.id) * 0.3, 0.95); }
    this.canes.count = n; this.canes.instanceMatrix.needsUpdate = true;
  }
  /** A few words that go along with sleigh i: what is said on the road is far behind you before you have read it. */
  tell(i, text) { const k = this.cars[i]; if (!k) return; if (k.words) k.words.remove(); const e = (k.words = document.createElement('q')); e.className = 'ra-got'; e.textContent = text; k.tag.append(e); setTimeout(() => e.remove(), 1600); }
  sweet(x, z) { this.burst(x, 1, z, 7, 5, ['#ff5a5a', '#ffffff', '#ffd23f'], { g: 9, size: 0.3, life: 0.45, up: 3 }); }
  /** Canes fly out of a wreck. */
  scatter(l) { if (!l.length) return; const x = l.reduce((a, e) => a + e.x, 0) / l.length, z = l.reduce((a, e) => a + e.z, 0) / l.length; for (const e of l) this.fresh1.set(e.id, { x, z, t: this.time }); if (this.fresh1.size > 80) for (const [k, f] of this.fresh1) if (this.time - f.t > 2) this.fresh1.delete(k); }
  /** Baubles on the road. Round yours is a white ring, for they do nothing to you; round those of others a red one that throbs. */
  mines(l, me) {
    const base = this.places ? this.places.length : 0; let n = 0; for (const e of l) {
      if (n >= 40) break; const s = 1.25 + 0.22 * ((e.big || 1) - 1), own = e.by === me, beat = own ? 0.62 : 0.82 + Math.sin(this.time * 9 + n) * 0.1, w = this.cars[e.by]; this.m4.compose(this.v.set(e.x, 0.1, e.z), this.q.identity(), this.v2.set(s, s, s)); this.bombs.setMatrixAt(n, this.m4); this.caps.setMatrixAt(n, this.m4); this.bombs.setColorAt(n, C(w ? COLORS[this.colors[e.by]].hex : 0xe0342f));
      if (base + n < 64) { this.m4.compose(this.v.set(e.x, 0.14, e.z), this.q.identity(), this.v2.set(beat, 1, beat)); this.plates.setMatrixAt(base + n, this.m4); this.plates.setColorAt(base + n, C(own ? 0xffffff : 0xff2a2a)); } n++;
    }
    if (n || this.lying) { this.bombs.instanceColor.needsUpdate = this.plates.instanceMatrix.needsUpdate = true; if (this.plates.instanceColor) this.plates.instanceColor.needsUpdate = true; } this.lying = this.bombs.count = this.caps.count = n; this.bombs.instanceMatrix.needsUpdate = this.caps.instanceMatrix.needsUpdate = true; this.plates.count = Math.min(64, base + n);
  }
  bang(x, z) { this.fireball(x, 1, z, 3, '#ff9a2e', 0.35); this.burst(x, 1, z, 26, 11, ['#ffd23f', '#ff5a3a', '#ffffff', '#dfe9ff'], { g: 9, size: 0.45, life: 0.8, up: 4, glow: true }); this.burst(x, 0.6, z, 18, 7, ['#ffffff', '#dfe9ff'], { g: 7, size: 0.8, life: 0.7, up: 3 }); }
  /** What somebody took from the workshop can be seen on their sleigh. */
  equip(i, kit) {
    const k = this.cars[i]; if (!k) return; if (k.extra) { k.body.remove(k.extra); k.extra.geometry.dispose(); k.extra = null; } const l = [], at = (g, c, ...p) => l.push([g.translate(...p), c]), box = (...a) => new T.BoxGeometry(...a), tube = (r, h, r2 = r) => new T.CylinderGeometry(r2, r, h, 10), ball = (r) => new T.SphereGeometry(r, 10, 8), GOLD = 0xffc62e, IRON = 0x9fb0c8, DARK = 0x5a6478;
    const { engine: e, runners: r, armour: a, gun: g, tank: t, drop: d } = kit; for (let n = 0; n < (e || 0); n++) for (const s of [-1, 1]) { at(tube(0.17, 1.1, 0.22).rotateX(Math.PI / 2 - 0.5), GOLD, s * (0.45 + n * 0.42), 1.15, 2.15); } // pipes
    if (r) for (const s of [-1, 1]) at(box(0.2 + 0.1 * r, 0.1, 4), 0x7fdcff, s * (1.35 + 0.05 * r), 0.1, 0); // wider and blue, like ice
    if (a) { at(box(2.5, 0.3 + 0.12 * a, 0.3 + 0.1 * a), IRON, 0, 0.7, -2.45); for (const s of [-1, 1]) { at(box(0.22, 0.4 + 0.12 * a, 1.4 + 0.5 * a), IRON, s * 1.35, 0.75, 0); if (a > 1) at(tube(0.24, 0.6, 0).rotateX(-Math.PI / 2), DARK, s * 0.8, 0.7, -2.85); } if (a > 2) at(tube(0.28, 0.7, 0).rotateX(-Math.PI / 2), DARK, 0, 0.7, -2.9); }
    if (g) for (let n = 0; n < 1 + g; n++) at(ball(0.36 + 0.06 * g), 0xffffff, (n - g / 2) * 0.62, 1.42 + (n % 2) * 0.16, 1.62); if (t) for (const s of [-1, 1]) { const w = 0.2 + 0.06 * t, h = 1.1 + 0.25 * t; at(tube(w, h).rotateX(-Math.PI / 2), 0xe0342f, s * 1.45, 1.15, 0.7); at(tube(w * 1.05, 0.45, 0).rotateX(-Math.PI / 2), 0xffffff, s * 1.45, 1.15, 0.7 - h / 2 - 0.2); at(tube(w * 0.8, 0.2, w).rotateX(-Math.PI / 2), DARK, s * 1.45, 1.15, 0.75 + h / 2); }
    if (d) for (let n = 0; n < 1 + d; n++) at(ball(0.34), [0x2fa35a, 0xe0342f, 0xffd23f, 0xb17cff][n], (n - d / 2) * 0.72, 0.62, 2.55); if (!l.length) return; k.extra = new T.Mesh(bake(l), shared); k.extra.castShadow = true; k.body.add(k.extra);
  }
  /** Snowballs in the air. foes: whoever could be hit; a ball that reaches one of them is not drawn any further, whatever that phone says about it in a moment. */
  flying(list, at, foes) {
    let n = 0; for (const e of list) {
      const p = ballAt(e, at); if (!p || e.shut || n >= 48) { if (!p && !e.shut) { e.shut = true; const m = e.far; this.puffs(e.x + Math.sin(e.h) * m, e.z - Math.cos(e.h) * m); } continue; }
      if (foes.some((o) => o.i !== e.by && Math.hypot(o.x - p.x, o.z - p.z) < 1.5)) { e.shut = true; this.puffs(p.x, p.z); continue; }
      const y = 1.1 + Math.sin((p.m / 36) * Math.PI) * 0.7; this.m4.compose(this.v.set(p.x, y, p.z), this.q.setFromEuler(this.e.set(-p.m, -e.h, 0)), this.v2.setScalar(0.62 * (1 + 0.35 * (e.big || 0)))); this.shots.setMatrixAt(n++, this.m4); if (Math.random() < 0.7) this.puff(p.x, y, p.z, 0, 0.4, 0, 0.22, 0.4, '#ffffff', { a: 0.7, grow: -1 });
    }
    this.shots.count = n; this.shots.instanceMatrix.needsUpdate = true;
  }
  puffs(x, z) { this.burst(x, 1, z, 9, 5, ['#ffffff', '#dfe9ff'], { g: 9, size: 0.45, life: 0.45, up: 2 }); }
  splat(i) { const k = this.cars[i]; if (!k || k.out) return; this.burst(k.x, 1.4, k.z, 18, 8, ['#ffffff', '#dfe9ff'], { g: 10, size: 0.6, life: 0.7, up: 3 }); k.bounce += 2.4; k.sting = 1; }
  recoil(i) { const k = this.cars[i]; if (k) k.bounce += 0.7; }
  clash(a, b, hard) { const p = this.cars[a], q = this.cars[b]; if (p && q) this.burst((p.x + q.x) / 2, 1.1, (p.z + q.z) / 2, Math.min(24, 6 + hard * 1.3), 7, ['#ffe08a', '#ffffff', '#ff9a2e'], { g: 9, size: 0.34, life: 0.45, up: 2, glow: true }); this.shake = Math.min(0.6, this.shake + 0.1 + hard * 0.02); }
  /** Bursts into wrapping paper. Nobody gets hurt. */
  wreck(i) { const k = this.cars[i]; if (!k) return; k.out = true; const own = css(COLORS[this.colors[i]].hex); this.fireball(k.x, 1.2, k.z, 3.4, '#ff9a2e', 0.4); this.burst(k.x, 1.4, k.z, 46, 13, [...PAPER, own, own], { g: 7, size: 0.75, life: 1.6, up: 6 }); this.burst(k.x, 1.4, k.z, 26, 8, ['#ffffff', '#dfe9ff'], { g: 6, size: 0.9, life: 0.9, up: 3 }); this.float(k.x, 4, k.z, '💥'); }
  /** Where my thumb points: an angle, or null. */
  point(me, aim) { const k = this.cars[me]; this.ring.visible = !!k && k.on && !k.out; this.tip.visible = this.ring.visible && aim !== null; if (!this.ring.visible) return; this.ring.position.set(k.x, (k.floor || 0) + 0.16, k.z); this.tip.position.copy(this.ring.position); if (aim !== null) this.tip.rotation.y = -aim; }

  // ---------- the camera ----------
  update(dt, me, how = 'chase', part = 1) {
    if (this.fresh) { this.fresh = false; this.r.compile(this.scene, this.camera); }
    this.time += dt; const k = this.cars[me], all = this.all, aspect = this.w / this.h, tall = aspect < 1, soft = (r) => (this.size ? Math.min(1, dt * r) : 1); let x = all.x, z = all.z, size = Math.max(all.w / Math.max(1, aspect), all.h * Math.min(1, aspect));
    if (how === 'side') { // on the television: everybody who is still racing, as close as they can all be seen
      const l = this.cars.filter((q) => q.on && !q.home), at = (l.length ? l : this.cars.filter((q) => q.on)); if (at.length) { const X = at.map((q) => q.x), Z = at.map((q) => q.z), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), d = Math.max(...Z); x = (a + b) / 2; z = (c + d) / 2; size = Math.min(size, Math.max(46, (b - a + 30) / Math.max(1, aspect), (d - c + 30) * Math.min(1, aspect))); }
      this.lead.x = this.lead.z = 0; const s = soft(1.6); this.cx = lerp(this.cx ?? x, x, s); this.cz = lerp(this.cz ?? z, z, s); this.size = lerp(this.size || size, size, s);
    } else if (k) {
      const v = k.out ? 0 : Math.hypot(k.vx, k.vz), go = how === 'win' ? 0 : 1, s = soft(2.3), e = how === 'grid' ? 1 - (1 - part) ** 3 : 1, near = SHORT[0] + SHORT[1] * Math.min(1.3, v / TOP);
      this.lead.x = lerp(this.lead.x, (k.out ? 0 : k.vx) * (tall ? 0.42 : 0.75) * go, s); this.lead.z = lerp(this.lead.z, (k.out ? 0 : k.vz) * (tall ? 0.8 : 0.36) * go, s); this.size = lerp(this.size || size, how === 'grid' ? size * (1 - e) + near * e : near, how === 'grid' ? 1 : soft(2));
      // Thumbs cover the bottom of an upright phone, so the sleigh stays a little higher than the middle.
      this.cx = lerp(all.x, k.x, e) + this.lead.x; this.cz = lerp(all.z, k.z + (tall ? (near / aspect) * 0.07 : 0), e) + this.lead.z; if (this.was !== me) this.was = me;
    } else { this.cx = x; this.cz = z; this.size = size; }
    if (this.camera.fov !== FOV) { this.camera.fov = FOV; this.camera.updateProjectionMatrix(); }
    this.shake = Math.max(0, this.shake - dt * 1.6); const j = this.shake * 1.1, r = () => (Math.random() - 0.5) * j, high = this.size / 2 / Math.tan((FOV * Math.PI) / 360) / Math.min(1, aspect), X = this.cx + r(), Z = this.cz + r();
    this.camera.position.set(X, high * Math.cos(TILT), Z + high * Math.sin(TILT)); this.camera.lookAt(X, 0, Z);
    this.sun.target.position.set(this.cx, 0, this.cz); this.sun.position.set(...this.look.dir).multiplyScalar(2).add(this.sun.target.position);
    this.gust = Math.max(0, this.gust - dt * 0.35); cheering.value = Math.max(this.gust, 0.25); clock.value = this.time; this.skids.flush();
    const half = (this.size / Math.min(1, aspect)) * 0.5; this.eye.position.x = this.cx; this.eye.position.z = this.cz + half + 16; this.eye.fov = 110; this.eye.aspect = Math.max(1, aspect); this.woods.look(this.eye);
    this.furnish(me, how); if (this.pad) this.pad.tex.offset.y = (-this.time * 1.6) % 1;
    this.stepParticles(dt); this.placeFloaters(dt); this.draw(); this.adapt(dt);
  }
  furnish(me) {
    let n = 0; const hide = this.keys.geometry.attributes.hidden; this.cars.forEach((k, i) => {
      const on = k.on && !k.out; k.root.visible = on; if (on) {
        k.sting = Math.max(0, (k.sting || 0) - 0.05); k.body.material.sway.fade.value = k.safe ? (Math.sin(this.time * 22) > 0 ? 0.4 : 0.95) : k.home ? 0.5 : 1; k.root.matrixWorld.compose(k.root.position, k.root.quaternion, this.one);
        this.e.set(0, 0, k.turn); this.m4.compose(this.v.set(0, 0.95, 1.35), this.q.setFromEuler(this.e), this.one).premultiply(k.root.matrixWorld); hide.array[n] = 0; this.keys.setMatrixAt(n++, this.m4);
        if (k.hp < 0.4 && Math.random() < 0.55 - k.hp) this.puff(k.x, 1.6, k.z, k.vx * 0.3, 2.5, k.vz * 0.3, 0.8, 0.6, k.hp < 0.2 ? '#4a4048' : '#8a8088', { grow: 1.4, a: 0.6 });
      }
      const show = on && !this.hideTags; k.tag.classList.toggle('self', false); k.tag.classList.toggle('own', i === me); if (show) this.place(k.tag, k.x, 1, k.z - 3.7); else k.tag.style.display = 'none';
      const w = Math.round(Math.max(0, k.hp) * 100); if (w !== k.wide) { k.wide = w; k.fill.style.width = w + '%'; k.fill.classList.toggle('low', w < 40); }
    });
    this.keys.count = n; hide.needsUpdate = this.keys.instanceMatrix.needsUpdate = true;
  }
}
