// The picture of the kart race: the race, plus gift boxes, everything that rolls,
// runs or lies on the road, and what surprises look like on a car.
import * as T from '../../vendor/three.min.js';
import { View as RaceView } from '../race/view.js';
import { shared } from '../models.js';
import { many, tinted } from '../race/models.js';
import { toy } from '../toys.js';
import { BITS } from '../race/car.js';
import { spot } from '../race/track.js';

const RAINBOW = ['#ff5148', '#ffb03a', '#ffe14a', '#4ade80', '#4aa8ff', '#b17cff'];
const LIFT = { snowball: 1.05, reindeer: -0.05, pudding: 0.02 };
/** The glass bauble around a car: clear in the middle, bright at its rim, with colours running over it like on a soap bubble. */
const bauble = (clock) => new T.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { clock }, vertexShader: 'varying vec3 vN,vE,vP;void main(){vec4 m=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-m.xyz);vP=position;gl_Position=projectionMatrix*m;}',
  fragmentShader: 'varying vec3 vN,vE,vP;uniform float clock;void main(){float rim=pow(1.-abs(dot(normalize(vN),normalize(vE))),2.4);vec3 c=mix(vec3(.45,.85,1.),.55+.45*cos(6.28*(vec3(0.,.33,.67)+rim*1.4+vP.y*.16+clock*.25)),.45);float gleam=smoothstep(.955,.985,dot(normalize(vN),normalize(vec3(-.45,.62,.64))))+.6*smoothstep(.985,.993,dot(normalize(vN),normalize(vec3(.5,-.35,.79))));float a=clamp(.07+rim*.85+gleam*.85,0.,.95);gl_FragColor=vec4(mix(c,vec3(1.),gleam),a);}',
});

export class View extends RaceView {
  constructor(canvas, tags) {
    super(canvas, tags); this.solid = true; this.lot = new Map(); this.geo = {};
    const lots = (name, shadow) => { const m = tinted(new T.InstancedMesh(toy(name), many, 32)); m.geometry.setAttribute('hidden', new T.InstancedBufferAttribute(new Float32Array(32), 1).setUsage(T.DynamicDrawUsage)); m.castShadow = shadow; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.scene.add(m); return m; }; this.gifts = lots('gift', true); this.marks = lots('ask', false);
    const g = new T.BufferGeometry(); this.halos = new T.BufferAttribute(new Float32Array(32 * 3), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('position', this.halos); this.halo = new T.Points(g, new T.PointsMaterial({ map: this.glow, color: 0xffd98a, size: 7, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false })); this.halo.frustumCulled = false; this.scene.add(this.halo);
    this.tick = { value: 0 }; this.glass = bauble(this.tick); this.round = new T.SphereGeometry(2.35, 28, 18); this.cap = toy('baublecap');
  }
  build(S) { super.build(S); for (const k of this.cars) { k.glass = new T.Mesh(this.round, this.glass); k.glass.position.y = 1.35; k.glass.renderOrder = 3; k.glass.visible = false; k.root.add(k.glass); k.glass.add(new T.Mesh(this.cap, shared)); } this.sweep(); }
  leave() { super.leave(); this.fog(false); }
  furnishRoad(t) { this.sweep(); this.places = t.gifts.map((g) => ({ ...spot(t, g.s, g.d), pop: 1 })); this.gifts.count = this.marks.count = this.places.length; this.halo.geometry.setDrawRange(0, this.places.length); }
  sweep() { for (const m of this.lot.values()) this.scene.remove(m); this.lot.clear(); }
  /** backs: the clock at which each box is there again. */
  boxes(backs, at) {
    this.places.forEach((p, k) => {
      const there = backs[k] <= at, cp = this.camera.position, by = Math.max(0, Math.min(1, (8.5 - Math.hypot(p.x - cp.x, p.z - cp.z)) / 4.5)); for (const m of [this.gifts, this.marks]) m.geometry.attributes.hidden.setX(k, by); // those we drove past would fill the screen
      p.pop = there ? Math.min(1, p.pop + 0.06) : 0; const s = Math.max(0.001, p.pop), y = p.y + 1.55 + Math.sin(this.time * 2.4 + k) * 0.16;
      this.m4.compose(this.v.set(p.x, y, p.z), this.q.setFromEuler(this.e.set(0.12, this.time * 1.3 + k, 0)), this.v2.set(s, s, s)); this.gifts.setMatrixAt(k, this.m4);
      const big = s * (1.25 + Math.sin(this.time * 4 + k) * 0.08); this.m4.compose(this.v.set(p.x, y + 2.1, p.z), this.q.setFromEuler(this.e.set(0, -p.h + Math.PI + Math.sin(this.time * 1.7 + k) * 0.7, 0)), this.v2.set(big, big, big)); this.marks.setMatrixAt(k, this.m4); this.halos.setXYZ(k, p.x, there && !by ? y + 0.3 : -999, p.z);
    });
    this.gifts.instanceMatrix.needsUpdate = this.marks.instanceMatrix.needsUpdate = this.halos.needsUpdate = this.gifts.geometry.attributes.hidden.needsUpdate = this.marks.geometry.attributes.hidden.needsUpdate = true; this.tick.value = this.time;
  }
  get v2() { return this.vv || (this.vv = new T.Vector3()); }
  open(k) { const p = this.places && this.places[k]; if (!p || p.pop < 0.5) return; p.pop = 0; this.burst(p.x, p.y + 1.6, p.z, 26, 8, ['#3f9ff0', '#ffd23f', '#ffffff', '#e0342f'], { g: 9, size: 0.45, life: 0.8, up: 2 }); this.burst(p.x, p.y + 1.6, p.z, 12, 5, ['#fff3c0', '#ffd23f'], { g: 1, size: 0.3, life: 0.6, glow: true }); }
  /** list: [{ id, kind, x, y, z, h }]. Whatever is no longer in it disappears. */
  things(list, dt) {
    const seen = new Set();
    for (const e of list) {
      seen.add(e.id); let m = this.lot.get(e.id); if (!m) { const shape = (name) => this.geo[name] || (this.geo[name] = toy(name)); m = new T.Mesh(shape(e.kind === 'reindeer' ? 'deer0' : e.kind), shared); m.castShadow = true; if (e.kind === 'reindeer') m.poses = [shape('deer0'), shape('deer1')]; m.turn = 0; m.from = this.time; this.lot.set(e.id, m); this.scene.add(m); }
      m.turn += dt; const beat = m.turn * 9, age = this.time - m.from, pop = Math.min(1, 0.3 + age * 5), wob = e.kind === 'pudding' ? Math.sin(age * 13) * Math.max(0, 0.34 - age * 0.22) + Math.sin(this.time * 3) * 0.02 : 0; if (m.poses) m.geometry = m.poses[Math.floor(beat / Math.PI) % 2]; m.scale.set(pop * (1 + wob * 0.5), pop * (1 - wob), pop * (1 + wob * 0.5));
      const hop = e.kind === 'reindeer' ? Math.abs(Math.sin(beat)) * 0.55 : e.kind === 'pudding' ? Math.max(0, 0.5 - (this.time - m.from)) * 2 : 0; m.position.set(e.x, e.y + LIFT[e.kind] + hop, e.z);
      this.e.set(e.kind === 'snowball' ? -m.turn * 17 : e.kind === 'reindeer' ? Math.cos(beat) * 0.12 * (Math.floor(beat / Math.PI) % 2 ? -1 : 1) : 0, -e.h, 0); m.quaternion.setFromEuler(this.e);
      const r = () => Math.random() - 0.5; if (e.kind === 'snowball') for (let n = 0; n < 2; n++) this.puff(e.x + r(), e.y + 0.3, e.z + r(), r() * 4, 1.5 + Math.random() * 2, r() * 4, 0.45, 0.3 + Math.random() * 0.45, Math.random() < 0.4 ? '#dbe6fb' : '#ffffff', { g: 7, a: 0.8, grow: 0.5 });
      if (e.kind === 'reindeer') { this.puff(e.x + Math.sin(e.h) * 1.7, e.y + 2.1 + hop, e.z - Math.cos(e.h) * 1.7, 0, 0.2, 0, 0.5, 0.42, '#ff3b30', { glow: true }); if (hop < 0.14) for (let n = 0; n < 2; n++) this.puff(e.x + r(), e.y + 0.2, e.z + r(), r() * 3, 1.5 + Math.random() * 2, r() * 3, 0.4, 0.4, '#ffffff', { g: 6, a: 0.7 }); }
    }
    for (const [id, m] of this.lot) if (!seen.has(id)) { this.scene.remove(m); this.lot.delete(id); }
  }
  trail(k) {
    super.trail(k); if (!k.glass) return; k.glass.visible = !!(k.bits & BITS.shield); const star = k.bits & BITS.star, paint = k.body.material.sway;
    paint.star.value = Math.max(0, Math.min(1, paint.star.value + (star ? 0.12 : -0.12))); paint.hue.value = this.time * 0.8; if (k.glass.visible) { const s = Math.min(1, k.glass.scale.x + 0.1), w = Math.sin(this.time * 6) * 0.012; k.glass.scale.set(s + w, s - w, s + w); } else k.glass.scale.setScalar(0.3);
    if (star) { // the colours of the rainbow run through the car, and it leaves stars behind
      const r = () => Math.random() - 0.5;
      for (let n = 0; n < 2; n++) this.puff(k.x + r() * 2.6, k.y + 0.3 + Math.random() * 2.4, k.z + r() * 2.6, 0, 1.2, 0, 0.55, 0.16 + Math.random() * 0.26, RAINBOW[(Math.random() * 6) | 0], { glow: true, g: 1 });
      const spin = this.time * 4; for (let n = 0; n < 3; n++) this.puff(k.x + Math.sin(spin + n * 2.094) * 1.9, k.y + 1.4 + Math.sin(this.time * 3 + n) * 0.5, k.z + Math.cos(spin + n * 2.094) * 1.9, 0, 0, 0, 0.16, 0.5, '#fff3c0', { glow: true, grow: -2 });
    }
    if (k.bits & BITS.storm) for (let n = 0; n < 2; n++) { const a = this.time * 7 + n * 3.1 + Math.random(), o = 1.4 + Math.random() * 1.6; this.puff(k.x + Math.sin(a) * o, k.y + 0.6 + Math.random() * 3, k.z + Math.cos(a) * o, Math.cos(a) * 6, -0.6, -Math.sin(a) * 6, 0.4, 0.16 + Math.random() * 0.4, '#ffffff', { a: 0.85 }); }
  }
  /** What hit car i. */
  splat(i, kind, saved) {
    const k = this.cars[i], cs = saved ? ['#9fe4ff', '#ffffff', '#5cc8ff'] : kind === 'pudding' ? ['#5a3018', '#7a4424', '#fff6e6', '#fff6e6'] : kind === 'reindeer' ? ['#9a6236', '#ff5148', '#ffd23f'] : ['#ffffff', '#dfe9ff']; this.burst(k.x, k.y + 1.3, k.z, 26, 9, cs, { g: 11, size: 0.7, life: 1, up: 4 }); this.burst(k.x, k.y + 1.3, k.z, 26, 13, cs, { g: 14, size: 0.28, life: 0.9, up: 5 }); k.bounce += saved ? 1 : 3.2;
  }
  clash(a, b) { const p = this.cars[a], q = this.cars[b]; if (p && q) this.burst((p.x + q.x) / 2, p.y + 0.9, (p.z + q.z) / 2, 12, 6, ['#ffe08a', '#ffffff'], { g: 9, size: 0.28, life: 0.5, up: 2, glow: true }); this.shake = Math.min(0.4, this.shake + 0.18); }
  /** A blizzard around my own car. */
  fog(on) { const f = this.scene.fog; if (!f) return; if (on) { f.near = 6; f.far = 62; f.color.set('#e9f0ff'); } else { f.near = 55; f.far = 235; f.color.set(this.look.low); } }
}
