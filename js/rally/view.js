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
import { TOP, ballAt, kindOf } from './sim.js';

SIGHTS.yard = [['xmas', 2.6, 6, 0.06], ['biscuit', 1, 7, 0.5], ['icecastle', 0.9, 9, 0.68], ['sleigh', 1.4, 8, 0.9]];
const FOV = 38, TILT = 0.24; // degrees; how far the camera leans over, in radians: enough to see that things stand up
const SHORT = [35, 7]; // metres that fit on the short side of the screen: standing still, and what is added at full speed
const PAPER = ['#e0342f', '#2fa35a', '#ffd23f', '#3f9ff0', '#ffffff', '#b17cff'];
const KIND = { snow: { ring: 0x5cc8ff, toy: 'sn-stash', size: 2.9 }, cocoa: { ring: 0x5cff9a, toy: 'cocoa', size: 2.4 }, candy: { ring: 0xffd23f, toy: 'lolly', size: 1.35, flat: 3.1 } };

export class View extends RaceView {
  constructor(canvas, tags) {
    super(canvas, tags); this.fov = [FOV, FOV]; this.camera.near = 8; this.camera.far = 700; this.snow.visible = false; this.wheels.visible = false; const s = this.sun.shadow.camera; s.left = s.bottom = -52; s.right = s.top = 52; s.far = 260; s.updateProjectionMatrix();
    // flat: it lies down, with what is this high up in the middle
    const lots = (name, n, flat) => { const g = flat ? toy(name).clone().translate(0, -flat, 0).rotateX(-Math.PI / 2) : toy(name), m = tinted(new T.InstancedMesh(g, many, n)); m.geometry.setAttribute('hidden', new T.InstancedBufferAttribute(new Float32Array(n), 1)); m.castShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.scene.add(m); return m; };
    this.shots = lots('snowball', 48); this.lot = Object.fromEntries(Object.entries(KIND).map(([k, o]) => [k, lots(o.toy, 24, o.flat)])); this.v2 = new T.Vector3();
    const flat = (g, color, o = {}) => { g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, ...o })); m.renderOrder = 2; m.frustumCulled = false; this.scene.add(m); return m; };
    this.ring = flat(new T.RingGeometry(2.25, 2.6, 40), 0xffffff, { opacity: 0.9 }); const tip = new T.Shape([[0, 5.1], [-0.85, 3.7], [0, 4.05], [0.85, 3.7]].map(([x, y]) => new T.Vector2(x, y))); this.tip = flat(new T.ShapeGeometry(tip), 0xffffff); this.ring.visible = this.tip.visible = false;
    this.plates = new T.InstancedMesh(new T.RingGeometry(1.25, 1.75, 28).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), 24); this.plates.frustumCulled = false; this.plates.count = 0; this.scene.add(this.plates);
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
  furnishRoad(t) { this.places = t.gifts.map((g, k) => ({ ...spot(t, g.s, g.d), kind: kindOf(k), pop: 1 })); this.places.forEach((p, k) => this.plates.setColorAt(k, C(KIND[p.kind].ring))); this.plates.count = this.places.length; if (this.plates.instanceColor) this.plates.instanceColor.needsUpdate = true; }
  treats(backs, at) {
    const n = { snow: 0, cocoa: 0, candy: 0 }; if (!this.places) return;
    this.places.forEach((p, k) => {
      p.pop = backs[k] <= at ? Math.min(1, p.pop + 0.07) : 0; const o = KIND[p.kind], s = p.pop * o.size * (1 + Math.sin(this.time * 3 + k) * 0.05), m = this.lot[p.kind], beat = 0.55 + 0.45 * p.pop;
      this.m4.compose(this.v.set(p.x, p.y + 0.12, p.z), this.q.identity(), this.v2.set(beat, 1, beat)); this.plates.setMatrixAt(k, this.m4); if (p.pop > 0.02) { this.m4.compose(this.v.set(p.x, p.y + (o.flat ? 0.9 : 0.35), p.z), this.q.setFromEuler(this.e.set(o.flat ? 0.1 : 0.3, this.time * 1.2 + k, 0)), this.v2.set(s, s, s)); m.setMatrixAt(n[p.kind]++, this.m4); }
    });
    for (const [k, m] of Object.entries(this.lot)) { m.count = n[k]; m.instanceMatrix.needsUpdate = true; } this.plates.instanceMatrix.needsUpdate = true;
  }
  taken(k) { const p = this.places && this.places[k]; if (!p || p.pop < 0.5) return; p.pop = 0; this.burst(p.x, p.y + 1, p.z, 16, 7, ['#ffffff', '#ffd23f', css(KIND[p.kind].ring)], { g: 8, size: 0.4, life: 0.6, up: 2 }); }
  /** Snowballs in the air. foes: whoever could be hit; a ball that reaches one of them is not drawn any further, whatever that phone says about it in a moment. */
  flying(list, at, foes) {
    let n = 0; for (const e of list) {
      const p = ballAt(e, at); if (!p || e.shut || n >= 48) { if (!p && !e.shut) { e.shut = true; const m = e.far; this.puffs(e.x + Math.sin(e.h) * m, e.z - Math.cos(e.h) * m); } continue; }
      if (foes.some((o) => o.i !== e.by && Math.hypot(o.x - p.x, o.z - p.z) < 1.5)) { e.shut = true; this.puffs(p.x, p.z); continue; }
      const y = 1.1 + Math.sin((p.m / 36) * Math.PI) * 0.7; this.m4.compose(this.v.set(p.x, y, p.z), this.q.setFromEuler(this.e.set(-p.m, -e.h, 0)), this.v2.set(0.62, 0.62, 0.62)); this.shots.setMatrixAt(n++, this.m4); if (Math.random() < 0.7) this.puff(p.x, y, p.z, 0, 0.4, 0, 0.22, 0.4, '#ffffff', { a: 0.7, grow: -1 });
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
