// A boxer of clay: loose pieces on joints, and the ways he holds them. He moves in every
// picture the phone can draw, and never lags behind the fight: when a punch lands, the glove is there.
import * as T from '../../vendor/three.min.js';
import { toy, surfaced } from '../toys.js';
import { COLORS } from '../models.js';
import '../toys/box.js';
import { MEN } from './men.js';
import { MOVES } from './sim.js';

/** Clay: dull, a little lumpy, with a thumbprint here and there. */
export const clay = surfaced(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 }));
{
  const first = clay.onBeforeCompile;
  clay.onBeforeCompile = (s) => {
    first(s);
    s.vertexShader = 'varying vec3 vClay;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvClay=position;');
    s.fragmentShader = 'varying vec3 vClay;\n' + s.fragmentShader
      .replace('#include <metalnessmap_fragment>', 'if(vSurf.y<.5)roughnessFactor=mix(roughnessFactor,.72,.7);\n#include <metalnessmap_fragment>')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {vec3 q=vClay*6.5;vec3 bump=vec3(sin(q.y*1.7+sin(q.z*1.3)*1.6),sin(q.z*1.9+sin(q.x*1.1)*1.7),sin(q.x*1.6+sin(q.y*1.5)*1.5));
        vec3 cell=floor(vClay*2.6+.5),at=vClay*2.6-cell;float pick=fract(sin(dot(cell,vec3(12.99,78.23,37.72)))*43758.5);
        float mark=step(.62,pick)*smoothstep(.42,.2,length(at)),rid=sin(length(at+vec3(.12,-.1,.05))*62.)*mark;
        normal=normalize(normal+bump*.055+rid*.05*normalize(at+.001));}`);
  };
  clay.customProgramCacheKey = () => 'clay';
}
const kept = new Map();
/** Toys in a certain colour, unpacked only once. */
export function shape(name, hex = 0xffffff, lid) { const k = name + hex + (lid || ''); if (!kept.has(k)) kept.set(k, toy(name, hex, lid ? { eyelid: lid } : null)); return kept.get(k); }
export const piece = (name, hex, lid) => { const m = new T.Mesh(shape(name, hex, lid), clay); m.castShadow = m.receiveShadow = true; return m; };

// ---------- how to hold yourself ----------
// step: forward. up: off the ground. lean, twist, tilt: the body forward, round and sideways. hx, hy, hz: the head down, round, sideways.
// l, lo, le and r, ro, re: left and right arm raised, outwards, and bent at the elbow. a, b: left and right leg forward.
// fall: 1 is flat on your back. spin: turned round. sq: squashed (below 1) or stretched.
const P = { step: 0, up: 0, lean: 0.1, twist: -0.3, tilt: 0, hx: 0, hy: 0.2, hz: 0, l: 1.0, lo: 0.1, le: 1.45, r: 0.55, ro: 0.12, re: 2.0, a: 0.34, b: -0.32, fall: 0, spin: 0, sq: 1, al: 0, ar: 0 }; // al, ar: how much the left or right glove goes straight for the other's face
const KEYS = Object.keys(P), pose = (o) => ({ ...P, ...o });
export const mix = (a, b, t) => { const o = {}; for (const k of KEYS) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
// quick: off at once, and gently to a stop, for whatever answers a button. hard: faster and faster until it hits.
const smooth = (t) => t * t * (3 - 2 * t), quick = (t) => 1 - (1 - t) ** 3, hard = (t) => t * t;
/** Goes from pose to pose: [[tick, pose, how to get there], ...]. */
function film(t, l) { let i = 0; while (i < l.length - 1 && l[i + 1][0] <= t) i++; if (i === l.length - 1) return l[i][1]; const [a, p] = l[i], [b, q, how] = l[i + 1]; return mix(p, q, (how || smooth)(Math.max(0, Math.min(1, (t - a) / (b - a))))); }
/** The same pose, only more so. */
const more = (p, by) => mix(P, p, by);

const JAB0 = pose({ step: -0.12, lean: -0.05, twist: 0.35, l: 0.15, le: 2.3, lo: 0.25, r: 0.8, re: 2.0, hx: 0.05 }), JAB1 = pose({ step: 0.55, lean: 0.24, twist: -0.75, l: 1.62, le: 0.05, lo: -0.08, r: 0.3, re: 2.1, a: 0.6, b: -0.55, hx: 0.05, al: 1 });
const WAL0 = pose({ step: -0.35, lean: -0.3, twist: -0.85, l: 1.2, le: 0.9, r: -1.3, ro: 0.3, re: 0.5, a: 0.55, b: -0.25, hx: -0.1 }), WAL1 = pose({ step: 0.85, lean: 0.42, twist: 0.8, l: -0.5, le: 0.9, lo: 0.5, r: 1.75, ro: 0.05, re: 0.12, a: -0.3, b: 0.62, hx: 0.1, sq: 1.05, ar: 1 });
const SLY = pose({ step: -0.1, lean: 0.32, twist: 0.5, l: 0.7, le: 1.9, r: -0.6, ro: 0.1, re: 0.9, hx: -0.15, hy: -0.5, a: 0.2, b: -0.4, sq: 0.94 }), SLY1 = pose({ step: 0.6, lean: 0.35, twist: 0.5, l: -0.2, le: 1.2, r: 1.5, ro: 0, re: 0.3, a: -0.2, b: 0.5, ar: 0.8 });
const BLOCK = pose({ step: -0.1, lean: 0.12, twist: 0, l: 1.15, lo: -0.18, le: 1.95, r: 1.15, ro: -0.18, re: 1.95, hx: 0.3, a: 0.2, b: -0.25, sq: 0.93 });
const OUCH = pose({ step: -0.45, lean: -0.45, twist: 0.35, l: 0.5, lo: 0.9, le: 0.6, r: 0.2, ro: 1.0, re: 0.7, hx: -0.65, hz: 0.3, a: 0.5, b: -0.1 }), SAG = pose({ lean: 0.2, l: 0.5, le: 1.4, r: 0.3, re: 1.6, hx: 0.25 });
const OPEN = pose({ step: 0.4, lean: 0.5, twist: -0.5, l: 0.8, lo: 1.1, le: 0.2, r: -0.7, ro: 0.9, re: 0.4, hx: -0.25, a: -0.2, b: 0.4 });
const SLAP = pose({ step: -0.2, lean: 0.05, twist: 0.2, l: 1.5, lo: -0.3, le: 2.1, r: 0, ro: 0.2, re: 0.3, hx: 0.1, hz: -0.5, a: 0, b: 0 });
const FLAT = pose({ step: -0.5, lean: 0, twist: 0, l: 0.2, lo: 1.3, le: 0.2, r: 0.2, ro: 1.2, re: 0.2, hx: -0.15, a: 0.15, b: -0.1, fall: 1 }), AIR = pose({ step: -0.3, up: 0.7, lean: -0.2, l: 2.0, lo: 0.8, le: 0.3, r: 2.2, ro: 0.8, re: 0.3, a: 0.9, b: 0.6, fall: 0.55 });
const JAB2 = more(JAB0, 1.15), OUCH2 = more(OUCH, 1.25), OVER = WAL1.r - Math.PI * 2; // the arm of a wallop goes on round, over the top
const TIED = pose({ lean: 0, twist: 0, l: 0, lo: -0.05, le: 0.1, r: 0, ro: -0.05, re: 0.1, hx: 0, a: 0, b: 0 });
const WIN = pose({ lean: -0.12, twist: 0, l: 2.75, lo: 0.35, le: 0.25, r: 2.75, ro: 0.35, re: 0.25, hx: -0.2, a: 0.05, b: -0.05 });

/** The pose for what a fighter is doing. age: seconds, for whoever just stands there bouncing. */
export function posed(f, t, age, o = {}) {
  const beat = Math.sin(age * 7.5);
  switch (f.act) {
    case 'jab': { const w = o.wind || MOVES.jab.wind; return film(t, [[0, P], [w * 0.5, JAB0, quick], [w - 4, JAB2], [w, JAB1, hard], [w + 5, JAB1], [w + 16, P]]); }
    case 'wallop': { // a windmill, faster and faster
      const w = o.wind || MOVES.wallop.wind, k = Math.min(1, t / (w - 5)); if (t < w - 5) { const p = mix(P, WAL0, quick(Math.min(1, k * 2.5))); p.r = 0.55 - 1.85 * Math.min(1, k * 2) - Math.PI * 4 * k * k; p.up = Math.max(0, beat) * 0.05 * (1 - k); return p; }
      const p = film(t, [[w - 5, WAL0], [w, WAL1, hard], [w + 9, WAL1], [w + 30, P]]); if (t < w) p.r = WAL0.r + (OVER - WAL0.r) * ((t - w + 5) / 5); return p;
    }
    case 'dirty': { const w = o.wind || MOVES.dirty.wind; const p = { ...film(t, [[0, P], [w * 0.35, SLY, quick], [w - 5, SLY], [w, SLY1, hard], [w + 8, SLY1], [w + 20, P]]) }; if (t < w - 5) p.hy = Math.sin(t * 0.35) * 0.7; return p; }
    case 'block': { const p = mix(P, BLOCK, Math.min(1, 0.4 + t / 5)); p.up = Math.max(0, beat) * 0.03; p.lean += beat * 0.025; return p; }
    case 'hurt': case 'achoo': { if (f.act === 'achoo') return film(t, [[0, pose({ hx: -0.6, lean: -0.2 })], [10, pose({ hx: 0.7, lean: 0.6, step: 0.15, sq: 0.9 })], [24, P]]); return film(t, [[0, OUCH2], [Math.max(5, f.stun * 0.5), OUCH], [Math.max(10, f.stun), SAG]]); }
    case 'open': return film(t, [[0, JAB1], [6, OPEN, quick], [22, OPEN], [34, P]]);
    case 'slap': { const p = { ...film(t, [[0, P], [12, P], [16, SLAP, hard], [44, SLAP], [56, P]]) }; p.hy = t > 14 && t < 34 ? Math.sin(t * 0.9) * 0.9 : 0; return p; }
    case 'trip': return film(t, [[0, AIR], [14, FLAT, hard], [20, { ...FLAT, up: 0.18 }], [26, FLAT], [44, FLAT], [70, P]]);
    case 'tied': { const p = { ...TIED }; p.tilt = Math.sin(age * 19) * 0.16; p.up = Math.abs(Math.sin(age * 9)) * 0.16; p.hy = Math.sin(age * 11) * 0.5; return p; }
    case 'down': { const p = { ...film(t, [[0, OUCH2], [10, AIR, quick], [20, FLAT, hard], [26, { ...FLAT, up: 0.22 }, quick], [32, FLAT, hard]]) }; if (t > 34) { const k = Math.min(1, f.meter / 100), n = Math.min(1, (t - 34) / 15); p.lean = k * 1.1; p.hx = -0.15 + k * 0.5; p.l = 0.2 + k * 0.9; p.hy += (Math.sin(age * 5) * 0.4 - p.hy) * n; p.up = k * 0.1; } return p; }
    case 'rise': return film(t, [[0, { ...FLAT, lean: 1.0 }], [18, pose({ fall: 0.35, lean: 0.9, sq: 0.85, l: 0.4, r: 0.2 })], [34, pose({ lean: 0.4, sq: 0.95 })], [48, P]]);
    case 'win': { const p = { ...WIN }; p.up = Math.abs(Math.sin(age * 6)) * 0.35; p.tilt = Math.sin(age * 6) * 0.12; p.hy = Math.sin(age * 3) * 0.4; return p; }
    default: { const p = { ...P }; p.up = Math.max(0, beat) * 0.07; p.lean += beat * 0.03; p.l += Math.sin(age * 5.1) * 0.09; p.r += Math.sin(age * 4.3 + 1) * 0.08; p.sq = 1 + beat * 0.015; if (o.tired) { p.lean = 0.34; p.hx = 0.35; p.l = 0.5; p.le = 1.1; p.r = 0.3; p.re = 1.2; p.sq = 1 + Math.sin(age * 11) * 0.03; } return p; }
  }
}

// What goes round and round: half a turn is the most that anybody has to go back.
const ROUND = new Set(['l', 'r', 'hy']), TAU = Math.PI * 2, DOWN = new T.Vector3(0, -1, 0), TO = new T.Vector3(), DIR = new T.Vector3(), WAY = new T.Quaternion();
export class Figure {
  constructor(man, color) {
    const m = (this.m = MEN[man] || MEN.santa), hex = (this.hex = COLORS[color % 8].hex); this.man = MEN[man] ? man : 'santa';
    this.root = new T.Group(); this.tip = new T.Group(); this.hips = new T.Group(); this.root.add(this.tip); this.tip.add(this.hips);
    const p = (s) => piece(`${this.man}-${s}`, hex); this.body = p('body'); this.hips.add(this.body); this.head = new T.Group(); this.head.position.y = m.neck; this.hips.add(this.head); this.skull = p('head'); this.head.add(this.skull);
    this.eyes = piece('eyes-open', hex, m.lid); this.eyes.position.set(0, m.eyes[0], -m.eyes[1]); this.eyes.scale.setScalar(m.eyes[2]); this.head.add(this.eyes);
    if (m.mouth) { this.mouth = piece('mouth-grin', hex); this.mouth.position.set(0, m.mouth[0], -m.mouth[1]); this.mouth.scale.setScalar(m.mouth[2]); this.head.add(this.mouth); }
    if (this.man === 'santa') { this.hat = piece('santa-hat', hex); this.hat.position.set(0, 0.8, 0.03); this.hat.rotation.set(0.12, 0.4, 0); this.head.add(this.hat); }
    if (m.jaw) { this.jaw = piece('nut-jaw', hex); this.jaw.position.set(0, m.jaw[0], m.jaw[1]); this.head.add(this.jaw); }
    if (m.nose) { this.nose = piece('deer-nose', hex); this.nose.position.set(0, m.nose[0], -m.nose[1]); this.head.add(this.nose); }
    this.arms = [-1, 1].map((d) => {
      const s = new T.Group(), e = new T.Group(), a = p('arm'), b = p('fore'), g = piece('glove', hex); s.position.set(d * m.sh[0], m.sh[1], 0); a.scale.x = b.scale.x = g.scale.x = d; e.position.y = -m.arm[0]; g.position.y = -m.arm[1]; s.add(a, e); e.add(b, g); this.hips.add(s); return { s, e, a, b, g };
    });
    this.legs = m.hops ? [] : [-1, 1].map((d) => { const q = p('leg'); q.position.set(d * 0.24, m.hip, 0); q.scale.x = d; this.tip.add(q); return q; });
    this.now = { ...P }; this.goal = P; this.rest = Object.fromEntries(KEYS.map((k) => [k, 0])); this.face('open', 'grin');
  }
  /** eyes: open, mean, wide, dizzy, shut. mouth: grin, ouch, teeth. */
  face(eyes, mouth) { if (this.look === eyes + mouth) return; this.look = eyes + mouth; this.eyes.geometry = shape('eyes-' + eyes, this.hex, this.m.lid); if (this.mouth) this.mouth.geometry = shape('mouth-' + mouth, this.hex); if (this.jaw) this.jaw.rotation.x = mouth === 'ouch' ? 0.75 : mouth === 'grin' ? 0.12 : 0; }
  /** Holds himself like p. When something else begins (fresh), whatever is left of the old pose melts away in about `soft` seconds,
      on top of p: so he is never late. wary: look out for jumps in p as well. */
  flow(p, dt, fresh, soft = 0.03, wary = false) {
    const o = this.rest, q = Math.exp(-dt / soft), r = {}; if (!fresh && wary) fresh = KEYS.some((k) => Math.abs(p[k] - this.goal[k]) > 0.1 + dt * 30); this.goal = p;
    for (const k of KEYS) { if (fresh) { o[k] = this.now[k] - p[k]; if (ROUND.has(k)) o[k] -= TAU * Math.round(o[k] / TAU); } r[k] = p[k] + (o[k] *= q); } this.bend(r);
  }
  /** Puts every joint where the pose says. */
  bend(p) {
    this.now = p; const m = this.m; this.tip.rotation.x = (p.fall * Math.PI) / 2; this.tip.position.y = p.up + p.fall * m.thick; this.tip.position.z = -p.fall * 0.2;
    const h = this.hips; h.position.y = m.hip * (m.hops ? 1 : 0.5 + 0.5 * p.sq); h.rotation.set(-p.lean, p.twist, p.tilt); h.scale.set(2 - p.sq, p.sq, 2 - p.sq); this.head.rotation.set(-p.hx, p.hy - p.twist * 0.8 + (this.backwards ? Math.PI : 0), p.hz);
    const [l, r] = this.arms; l.s.rotation.set(p.l, 0, -p.lo); l.e.rotation.x = p.le; r.s.rotation.set(p.r, 0, p.ro); r.e.rotation.x = p.re;
    if (this.legs.length) { this.legs[0].rotation.x = p.a; this.legs[1].rotation.x = p.b; }
  }
  /** A punch goes where the other one's face is (a place in the world), however he is turned, with a step that is just big enough. d: 1 if that is to the left. */
  aim(face, d) {
    const n = this.now, l = [n.al, n.ar]; if (l[0] < 0.01 && l[1] < 0.01) return; const i = l[1] > l[0] ? 1 : 0, far = this.m.arm[0] + this.m.arm[1] + 0.72, look = () => this.hips.updateWorldMatrix(true, false);
    look(); DIR.copy(face).sub(this.hips.localToWorld(TO.copy(this.arms[i].s.position))); this.root.position.x -= d * Math.min(1, l[i]) * Math.max(-0.5, Math.min(0.7, Math.abs(DIR.x) - Math.sqrt(Math.max(0.1, far * far - DIR.y * DIR.y - DIR.z * DIR.z)))); look(); this.hips.worldToLocal(TO.copy(face));
    this.arms.forEach((a, i) => { if (l[i] < 0.01) return; a.s.rotation.set(i ? n.r : n.l, 0, i ? n.ro : -n.lo); a.s.quaternion.slerp(WAY.setFromUnitVectors(DOWN, DIR.copy(TO).sub(a.s.position).normalize()), Math.min(1, l[i])); });
  }
  /** Where a part of this figure is, in the world. */
  at(part, v = new T.Vector3()) { return part.getWorldPosition(v); }
  dispose() { this.root.removeFromParent(); }
}
