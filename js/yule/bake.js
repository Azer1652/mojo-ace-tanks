// The photo studio. Every toy is a clay model; here it poses, is photographed from all sides, and
// becomes a stack of tiny pictures. That is how it was done in 1993, and it is quick to draw, too.
import * as T from '../../vendor/three.min.js';
import { toy } from '../toys.js';
import '../toys/common.js';
import '../toys/yule.js';
import { SMALL, bang, FIRE, CUSTARD, PUFF, BLUE } from './paint.js';

const HATS = ['santa', 'reindeer', 'star', 'snowman', 'crown', 'pudding', 'elf', 'bobble'];
/** Clay in the light of a lamp behind the photographer. */
export const clay = (o = {}) => new T.ShaderMaterial({
  uniforms: { lamp: { value: new T.Vector3(1, 1, 1) }, lift: { value: 0 }, coarse: { value: 0 }, ...o }, side: T.DoubleSide,
  vertexShader: 'attribute vec3 color;attribute vec4 surf;varying vec3 vC,vN,vV;varying vec4 vS;void main(){vC=color;vS=surf;vN=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);vV=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `uniform vec3 lamp;uniform float lift,coarse;varying vec3 vC,vN,vV;varying vec4 vS;float grid(vec2 p){vec2 q=mod(floor(p),4.);vec2 a=mod(q,2.),b=floor(q*.5);return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.)+.5)/16.;}
    void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float d=max(0.,dot(n,normalize(vec3(-.55,.8,.75)))),r=max(0.,dot(n,normalize(vec3(.8,.1,.1)))),h=pow(max(0.,dot(reflect(-normalize(vec3(-.5,.8,.7)),n),vV)),mix(26.,5.,vS.x))*(1.-vS.x*.8);
      vec3 c=vC*(.3+d*1.0)+vC*vec3(.35,.4,.7)*r*.5+mix(vec3(1.),vC,vS.y)*h*.55+vC*vS.z*.8;c=pow(max(c,0.),vec3(.4545))*lamp+lift;if(coarse>0.)c=floor(min(c,1.)*22.+grid(gl_FragCoord.xy))/22.;gl_FragColor=vec4(c,1.);}`,
});
const part = (name, m, paint) => new T.Mesh(toy('yu-' + name, paint), m);
/** Hangs things in each other: a joint at x, y, z, turned by a, b, c, with this in it. */
export const joint = (x, y, z, a = 0, b = 0, c = 0, ...in_) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.set(a, b, c); g.add(...in_); return g; };

// Each figure: how wide and high one picture is, in dots and in metres, and its poses. A pose gives a group standing on y = 0 that looks towards -z.
const FIGURES = {
  s: { w: 60, h: 68, size: 1.72, scale: 0.82, poses: {
    a: (m) => soldier(m, 0.55, 0.5), b: (m) => soldier(m, -0.55, 0.42), c: (m) => soldier(m, 0, 0.46), aim: (m) => soldier(m, 0.12, 1.5), pop: (m) => soldier(m, 0.12, 1.62, -0.14), ow: (m) => soldier(m, 0.2, 0.3, -0.35) } },
  j: { w: 64, h: 80, size: 2.2, scale: 0.78, poses: { shut: (m) => jack(m, 0, 0), low: (m) => jack(m, 0.3, 1.9), high: (m) => jack(m, 0.95, 2.1), bite: (m) => jack(m, 0.8, 2.1, 0.75), ow: (m) => jack(m, 0.35, 1.9, -0.6) } },
  d: { w: 36, h: 34, size: 0.86, scale: 0.98, poses: { a: (m) => duck(m, 0.16, 0), b: (m) => duck(m, -0.16, 0), quack: (m) => duck(m, 0, 0.7) } },
  B: { w: 120, h: 120, size: 5, scale: 0.86, poses: { a: (m) => king(m, 0.42, 0.5), b: (m) => king(m, -0.42, 0.35), crack: (m) => king(m, 0.1, 0.7, -0.75, 0.7), up: (m) => king(m, 0.3, 2.75, -0.3, 0.3), down: (m) => king(m, -0.2, 0.75, -0.1, 0.4), roar: (m) => king(m, 0, 2.5, -0.8, 2.5) } },
};
const HERO = { w: 52, h: 60, size: 1.9, scale: 1, poses: { a: 0.55, b: -0.55, c: 0 } };
function soldier(m, step, arm, lean = 0) {
  const gun = arm > 1 ? part('sol-gun', m) : null, reach = 0.4, hand = [0, -Math.cos(arm) * reach, -Math.sin(arm) * reach], g = part('sol-gun', m);
  g.position.set(0.3 - (arm > 1 ? 0.12 : 0), 0.46 + hand[1], hand[2] - (arm > 1 ? 0.05 : 0)); g.rotation.set(arm > 1 ? 0 : 0.35, 0, 0); if (gun) gun.geometry.dispose();
  return joint(0, 0.5, 0, 0, 0, 0, joint(-0.14, 0, 0, step, 0, 0, part('sol-leg', m)), joint(0.14, 0, 0, -step, 0, 0, part('sol-leg', m)), joint(0, 0, 0, -lean, 0, 0, part('sol-body', m), joint(0, 0.6, 0, lean * 0.6, 0, 0, part('sol-head', m)), joint(0.33, 0.46, 0, arm, 0, arm > 1 ? -0.25 : 0.05, part('sol-arm', m)), joint(-0.33, 0.46, 0, arm > 1 ? 1.35 : -step * 0.9, 0, arm > 1 ? 0.55 : -0.12, part('sol-arm', m)), g));
}
function jack(m, high, lid, lean = 0) {
  const s = part('jack-spring', m); s.scale.set(1, Math.max(0.01, high), 1); const g = [part('jack-box', m), joint(0, 0.86, 0.46, lid ? -lid : 0, 0, 0, part('jack-lid', m))];
  if (lid) g.push(joint(0, 0.55, 0, -lean, 0, 0, s, joint(0, high, 0, lean * 0.7, 0, 0, part('jack-head', m), joint(0.46, 0.1, 0, lean ? 1.4 : 0.5, 0, 0.6, part('jack-hand', m)), joint(-0.46, 0.1, 0, lean ? 1.4 : 0.5, 0, -0.6, part('jack-hand', m))))); return joint(0, 0, 0, 0, 0, 0, ...g);
}
const duck = (m, roll, open) => joint(0, 0.01, 0, 0, 0, roll, part('duck', m), joint(0, 0.44, -0.26, -open * 0.9, 0, 0, part('duck-beak', m)));
function king(m, step, arm, jaw = 0, left = -step) {
  const mace = part('king-mace', m), a = joint(0, -1.12, -0.05, arm > 2 ? -1.2 : arm > 0.6 && !jaw ? 0.3 : -0.2, 0, 0, mace);
  return joint(0, 1.17, 0, 0, 0, 0, joint(-0.38, 0, 0, step, 0, 0, part('king-leg', m)), joint(0.38, 0, 0, -step, 0, 0, part('king-leg', m)), part('king-body', m), joint(0, 1.36, 0, jaw ? 0.12 : 0, 0, 0, part('king-head', m), joint(0, 0.32, 0, jaw, 0, 0, part('king-jaw', m))), joint(0.98, 1.2, 0, arm, 0, 0.18, part('king-arm', m), a), joint(-0.98, 1.2, 0, left, 0, -0.22, part('king-arm', m)));
}
function hero(m, step, color, hat, gun) {
  const h = new T.Mesh(toy('hat-' + (HATS[hat % 8] || 'santa'), color), m); h.scale.setScalar(0.37); const g = part(gun, m); g.scale.setScalar(0.62); g.position.set(0.14, 0.2, -0.46);
  return joint(0, 0.5, 0, 0, 0, 0, joint(-0.17, 0, 0, step, 0, 0, part('hero-leg', m, color)), joint(0.17, 0, 0, -step, 0, 0, part('hero-leg', m, color)), part('hero-body', m, color), joint(0, 0.62, 0, 0, 0, 0, part('hero-head', m, color), joint(0, 0.4, 0, 0, 0, 0, h)), joint(0.36, 0.46, 0, 1.2, 0, -0.42, part('hero-arm', m, color)), joint(-0.36, 0.46, 0, 1.25, 0, 0.75, part('hero-arm', m, color)), g);
}
const ITEMS = { m: ['pie', 1.25, 0.5], h: ['cocoa', 1, 0], w: ['jumper', 1, 0.2], a: ['ice', 1, 0.5], c: ['canes', 0.95, 0.3], p: ['puds', 1, 0], S: ['cane', 0.62, 1.35], L: ['pud', 0.72, 1.35], K: ['gold', 1.05, 0], $: ['', 1, 0.5] };

/** The album all small pictures are stuck in. Rows of pictures of about the same height. */
export class Album {
  constructor(r, w = 1024, h = 2048) {
    this.r = r; this.w = w; this.h = h; this.d = new Uint8Array(w * h * 4); this.x = this.y = this.high = 0; this.at = {};
    this.tex = new T.DataTexture(this.d, w, h); this.tex.magFilter = this.tex.minFilter = T.NearestFilter; this.tex.colorSpace = T.NoColorSpace;
    this.stage = new T.Scene(); this.stage.matrixWorldAutoUpdate = true; this.m = clay(); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 40);
  }
  /** Room for a picture of w by h dots. → its place */
  room(name, w, h, flip = false) { if (this.x + w + 1 > this.w) { this.x = 0; this.y += this.high; this.high = 0; } if (this.y + h + 1 > this.h) throw new Error('album full: ' + name); const o = (this.at[name] = { x: this.x, y: this.y, w, h, u0: this.x / this.w, v0: this.y / this.h, u1: (this.x + w) / this.w, v1: (this.y + h) / this.h, flip }); this.x += w + 1; this.high = Math.max(this.high, h + 1); return o; }
  stick(name, p) { const o = this.room(name, p.w, p.h); for (let y = 0; y < p.h; y++) this.d.set(p.d.subarray(y * p.w * 4, (y + 1) * p.w * 4), ((o.y + y) * this.w + o.x) * 4); }
  /** Photographs a list of [name, group, how far round in steps of 45°] in one go. w, h in dots; size: metres from top to bottom; tip: how far from above. */
  shoot(list, w, h, size, tip = 0.14) {
    const cols = Math.max(1, Math.min(list.length, Math.floor(1000 / w))), rows = Math.ceil(list.length / cols), R = this.r, rt = new T.WebGLRenderTarget(cols * w, rows * h, { samples: 4, colorSpace: T.NoColorSpace }), was = R.getRenderTarget(), auto = R.autoClear, tint = R.getClearColor(new T.Color()), a = R.getClearAlpha(), shadow = R.shadowMap.enabled;
    const c = this.cam; c.top = size * 0.97; c.bottom = -size * 0.03; c.left = (-size * w) / h / 2; c.right = -c.left; c.updateProjectionMatrix(); R.shadowMap.enabled = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.autoClear = false; R.clear();
    list.forEach(([, g, k], n) => { const e = -Math.PI / 2 + (k * Math.PI) / 4; c.position.set(Math.cos(e) * 12, 12 * Math.tan(tip), Math.sin(e) * 12); c.lookAt(0, 0, 0); this.stage.add(g); rt.viewport.set((n % cols) * w, Math.floor(n / cols) * h, w, h); rt.scissor.copy(rt.viewport); rt.scissorTest = true; R.setRenderTarget(rt); R.render(this.stage, c); this.stage.remove(g); });
    const px = new Uint8Array(cols * w * rows * h * 4); R.readRenderTargetPixels(rt, 0, 0, cols * w, rows * h, px); R.setRenderTarget(was); R.setClearColor(tint, a); R.autoClear = auto; R.shadowMap.enabled = shadow; rt.dispose();
    list.forEach(([name, , , o0], n) => { const o = o0 || this.room(name, w, h), X = (n % cols) * w, Y = Math.floor(n / cols) * h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = ((Y + h - 1 - y) * cols * w + X + x) * 4, q = ((o.y + y) * this.w + o.x + x) * 4, a = px[p + 3], on = a > 110; for (let k = 0; k < 3; k++) this.d[q + k] = on ? Math.min(255, Math.round(((px[p + k] * 255) / a) / 11.6) * 11.6) : 0; this.d[q + 3] = on ? 255 : 0; } });
    for (const g of new Set(list.map((l) => l[1]))) g.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
  /** All sides of one figure. Of the back half, one side is the other in a mirror. */
  figure(key, F, poses) { const list = []; for (const [pose, make] of Object.entries(poses)) { const g = make(this.m); g.scale.setScalar(F.scale); g.position.multiplyScalar(F.scale); const o = new T.Group(); o.add(g); for (let k = 0; k < 5; k++) list.push([`${key}-${pose}-${k}`, o, k]); } this.shoot(list, F.w, F.h, F.size); }
  /** Everything that is the same every night. */
  all() {
    for (const [k, F] of Object.entries(FIGURES)) this.figure(k, F, F.poses);
    const goods = Object.entries(ITEMS).map(([k, [name, s, turn]]) => { const g = k === '$' ? new T.Mesh(toy('present2'), this.m) : part(name, this.m, 0x3a78d8); if (k === '$') s = 0.42; g.scale.setScalar(s); g.rotation.y = turn; const o = new T.Group(); g.position.y = k === 'S' || k === 'L' ? 0.28 : 0.02; o.add(g); return ['item-' + k, o, 0]; }); this.shoot(goods, 48, 40, 0.98, 0.32);
    const big = (name, h) => { const g = new T.Mesh(toy(name, 0xd22a2c), this.m), o = new T.Group(); g.geometry.computeBoundingBox(); const b = g.geometry.boundingBox, tall = b.max.y * 1.08, w = Math.ceil((h * Math.max(b.max.x - b.min.x, b.max.z - b.min.z) * 1.12) / tall); o.add(g); this.shoot([['big-' + name, o, 0.4]], w, h, tall, 0.08); }; big('xmas', 200); big('tree', 110); big('snowman', 74); big('lolly', 72);
    for (const [k, F] of Object.entries(SMALL)) this.stick(k, F()); for (const [k, n, size, hot, seed] of [['fire', 7, 48, FIRE, 2], ['custard', 7, 56, CUSTARD, 3], ['puff', 5, 40, PUFF, 4], ['splat', 4, 18, BLUE, 5]]) bang(n, size, hot, seed).forEach((p, i) => this.stick(k + i, p));
    this.mark = [this.x, this.y, this.high]; this.tex.needsUpdate = true;
  }
  /** The players of tonight, in their own colours and hats. */
  heroes(list) {
    [this.x, this.y, this.high] = this.mark; list.forEach((p, i) => { const poses = Object.fromEntries(Object.entries(HERO.poses).map(([k, step]) => [k, (m) => hero(m, step, p.color, p.hat, 'snow')])); this.figure('p' + i, HERO, poses); const g = part('parcel', this.m, p.color), o = new T.Group(); o.add(g); this.shoot([[`p${i}-down`, o, 0.6]], 64, 48, 1.5, 0.3); }); this.tex.needsUpdate = true;
  }
}
/** Which picture shows somebody who looks towards a, seen from (x, y)? → [name, mirrored] */
export function sideOf(f, a, x, y) { let k = Math.round((Math.atan2(y - f.y, x - f.x) - a) / (Math.PI / 4)) % 8; if (k < 0) k += 8; return k > 4 ? [8 - k, true] : [k, false]; }
export { FIGURES, HERO, part };
