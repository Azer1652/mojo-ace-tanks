// The picture of the kart race: the race, plus gift boxes, everything that rolls,
// runs or lies on the road, and what surprises look like on a car.
import * as T from '../../vendor/three.min.js';
import { View as RaceView } from '../race/view.js';
import { C } from '../scene.js';
import { bake, box, ball, tor, dome, cone, shared, shotModels, sign } from '../models.js';
import { BITS } from '../race/car.js';
import { spot } from '../race/track.js';

const RAINBOW = ['#ff5148', '#ffb03a', '#ffe14a', '#4ade80', '#4aa8ff', '#b17cff'];
const gift = () => bake([[box(1.7, 1.5, 1.7), 0x3f9ff0, [0, 0, 0]], [box(1.76, 1.54, 0.4), 0xffd23f, [0, 0, 0]], [box(0.4, 1.54, 1.76), 0xffd23f, [0, 0, 0]], [tor(0.34, 0.12, 10), 0xffd23f, [-0.32, 0.98, 0], [0, 0.4, 0.5]], [tor(0.34, 0.12, 10), 0xffd23f, [0.32, 0.98, 0], [0, -0.4, -0.5]]]);
const MODELS = {
  snowball: () => bake([[ball(1.05, 14, 10), 0xffffff, [0, 0, 0]], [ball(0.25, 7, 5), 0xd5e4fb, [0.75, 0.5, 0.35]], [ball(0.3, 7, 5), 0xd5e4fb, [-0.6, -0.4, 0.6]], [ball(0.28, 7, 5), 0xd5e4fb, [0.1, 0.8, -0.6]]]),
  reindeer: () => { const g = shotModels.reindeer(); g.rotateY(Math.PI); return g; },
  pudding: () => bake([[ball(1, 14, 10), 0x5a3018, [0, 0.45, 0], [0, 0, 0], [1.15, 0.75, 1.15]], [dome(1.06, 14), 0xfff6e6, [0, 0.62, 0], [0, 0, 0], [1.05, 0.65, 1.05]], [ball(0.2), 0xe0342f, [0, 1.38, 0]], [cone(0.2, 0.55, 5), 0x2fa35a, [0.3, 1.32, 0], [0, 0, -1.3]], [cone(0.2, 0.55, 5), 0x2fa35a, [-0.3, 1.32, 0], [0, 0, 1.3]]]),
};
const LIFT = { snowball: 1.05, reindeer: 1.1, pudding: 0 };

export class View extends RaceView {
  constructor(canvas, tags) {
    super(canvas, tags); this.solid = true; this.lot = new Map(); this.geo = {};
    this.gifts = new T.InstancedMesh(gift(), shared, 32); this.gifts.castShadow = true; this.gifts.frustumCulled = false; this.gifts.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.marks = new T.InstancedMesh(new T.PlaneGeometry(1.1, 1.1), sign(128, 128, (c) => { c.fillStyle = '#c9302b'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.fillStyle = '#fff'; c.font = '104px Lilita, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 64, 70); }), 32); this.marks.material.transparent = true; this.marks.material.alphaTest = 0.3; this.marks.material.side = T.DoubleSide; this.marks.frustumCulled = false;
    this.scene.add(this.gifts, this.marks); this.glass = new T.MeshStandardMaterial({ color: 0x9fe4ff, transparent: true, opacity: 0.34, roughness: 0.08, metalness: 0.1, emissive: 0x2a6a9a, emissiveIntensity: 0.6, depthWrite: false }); this.round = new T.SphereGeometry(2.35, 20, 14);
  }
  build(S) { super.build(S); for (const k of this.cars) { k.glass = new T.Mesh(this.round, this.glass); k.glass.position.y = 1.35; k.glass.visible = false; k.root.add(k.glass); k.shine = 0; } this.sweep(); }
  leave() { super.leave(); this.fog(false); }
  furnishRoad(t) { this.sweep(); this.places = t.gifts.map((g) => ({ ...spot(t, g.s, g.d), pop: 1 })); this.gifts.count = this.marks.count = this.places.length; }
  sweep() { for (const m of this.lot.values()) this.scene.remove(m); this.lot.clear(); }
  /** backs: the clock at which each box is there again. */
  boxes(backs, at) {
    this.places.forEach((p, k) => {
      const there = backs[k] <= at; p.pop = there ? Math.min(1, p.pop + 0.06) : 0; const s = Math.max(0.001, p.pop), y = p.y + 1.55 + Math.sin(this.time * 2.4 + k) * 0.16;
      this.m4.compose(this.v.set(p.x, y, p.z), this.q.setFromEuler(this.e.set(0.12, this.time * 1.3 + k, 0)), this.v2.set(s, s, s)); this.gifts.setMatrixAt(k, this.m4);
      this.m4.compose(this.v.set(p.x, y + 1.75, p.z), this.q.setFromEuler(this.e.set(0, -p.h, 0)), this.v2.set(s, s, s)); this.marks.setMatrixAt(k, this.m4);
    });
    this.gifts.instanceMatrix.needsUpdate = this.marks.instanceMatrix.needsUpdate = true;
  }
  get v2() { return this.vv || (this.vv = new T.Vector3()); }
  open(k) { const p = this.places && this.places[k]; if (!p || p.pop < 0.5) return; p.pop = 0; this.burst(p.x, p.y + 1.6, p.z, 22, 7, ['#3f9ff0', '#ffd23f', '#ffffff', '#e0342f'], { g: 9, size: 0.5, life: 0.8, up: 2 }); }
  /** list: [{ id, kind, x, y, z, h }]. Whatever is no longer in it disappears. */
  things(list, dt) {
    const seen = new Set();
    for (const e of list) {
      seen.add(e.id); let m = this.lot.get(e.id); if (!m) { m = new T.Mesh(this.geo[e.kind] || (this.geo[e.kind] = MODELS[e.kind]()), shared); m.castShadow = true; m.turn = 0; m.from = this.time; this.lot.set(e.id, m); this.scene.add(m); }
      m.turn += dt; const hop = e.kind === 'reindeer' ? Math.abs(Math.sin(m.turn * 11)) * 0.7 : e.kind === 'pudding' ? Math.max(0, 0.5 - (this.time - m.from)) * 2 : 0; m.position.set(e.x, e.y + LIFT[e.kind] + hop, e.z);
      this.e.set(e.kind === 'snowball' ? -m.turn * 17 : e.kind === 'reindeer' ? Math.sin(m.turn * 11) * 0.18 : 0, -e.h, 0); m.quaternion.setFromEuler(this.e);
      if (e.kind === 'snowball' && Math.random() < 0.8) this.puff(e.x, e.y + 0.3, e.z, (Math.random() - 0.5) * 3, 1.5, (Math.random() - 0.5) * 3, 0.5, 0.7, '#ffffff', { g: 5, a: 0.8 }); if (e.kind === 'reindeer' && Math.random() < 0.6) this.puff(e.x, e.y + 1.4, e.z, 0, 0.6, 0, 0.6, 0.4, '#ff5148', { glow: true });
    }
    for (const [id, m] of this.lot) if (!seen.has(id)) { this.scene.remove(m); this.lot.delete(id); }
  }
  trail(k) {
    super.trail(k); if (!k.glass) return; k.glass.visible = !!(k.bits & BITS.shield); const star = k.bits & BITS.star, mat = k.body.material;
    if (star) { mat.emissive.copy(C(RAINBOW[Math.floor(this.time * 9) % 6])); mat.emissiveIntensity = 0.55; for (let n = 0; n < 2; n++) this.puff(k.x + (Math.random() - 0.5) * 2.4, k.y + Math.random() * 2.6, k.z + (Math.random() - 0.5) * 2.4, 0, 1.4, 0, 0.6, 0.45, RAINBOW[(Math.random() * 6) | 0], { glow: true }); } else if (k.shine) mat.emissive.setHex(0); k.shine = star;
    if (k.bits & BITS.storm && Math.random() < 0.7) this.puff(k.x + (Math.random() - 0.5) * 5, k.y + 4, k.z + (Math.random() - 0.5) * 5, 1, -3, 0, 0.9, 0.55, '#ffffff', { a: 0.9 });
  }
  /** What hit car i. */
  splat(i, kind, saved) {
    const k = this.cars[i], cs = saved ? ['#9fe4ff', '#ffffff', '#5cc8ff'] : kind === 'pudding' ? ['#5a3018', '#7a4424', '#fff6e6'] : kind === 'reindeer' ? ['#9a6236', '#ff5148', '#ffd23f'] : ['#ffffff', '#dfe9ff']; this.burst(k.x, k.y + 1.3, k.z, 40, 9, cs, { g: 11, size: 0.65, life: 1, up: 4 });
  }
  clash(a, b) { const p = this.cars[a], q = this.cars[b]; if (p && q) this.burst((p.x + q.x) / 2, p.y + 0.9, (p.z + q.z) / 2, 12, 6, ['#ffe08a', '#ffffff'], { g: 9, size: 0.28, life: 0.5, up: 2, glow: true }); this.shake = Math.min(0.4, this.shake + 0.18); }
  /** A blizzard around my own car. */
  fog(on) { const f = this.scene.fog; if (!f) return; if (on) { f.near = 6; f.far = 62; f.color.set('#e9f0ff'); } else { f.near = 55; f.far = 235; f.color.set(this.look.low); } }
}
