// The picture of Yule Nukem: few dots, flat toys, and a weapon at the bottom of the screen.
// play.js says where everything is; this draws it. In play, z is up; in three.js that is y.
import * as T from '../../vendor/three.min.js';
import { Scene3D } from '../scene.js';
import { LEVEL as L, CELL } from './level.js';
import { floorAt } from './world.js';
import { tiles, sky } from './paint.js';
import { workshop, wallpaper, cards, heaven, dots, knobs, FINE } from './build.js';
import { Album, FIGURES, HERO, sideOf, clay, part, joint } from './bake.js';

const DOTS = [92000, 64000, 44000], MOST = 1400; // how many dots the picture has, and how many cards fit in it
export const PAPER = [0xe83840, 0x40b060, 0xf0c040, 0x50a0f0, 0xffffff, 0xd070d0];
const HANDS = { snow: ['snow', 0.5, [0.17, -0.41, -0.56], 0.2], cane: ['cane', 0.62, [0.12, -0.41, -0.5], 0.24], pud: ['pud', 0.55, [0.16, -0.45, -0.62], 0.26] }; // which model, how big, where the hand is, and how far the barrel points up
const lerp = (a, b, k) => a + (b - a) * k;

export class View extends Scene3D {
  constructor(canvas, tags) {
    super(canvas, tags, { near: 0.05, far: 140 }); this.on = false; this.sun.castShadow = false; this.pane = { x: 0, y: 0, w: this.w || 1, h: this.h || 1 }; this.coarse = 0;
    this.scene.remove(this.sun, this.hemi, this.flash, this.partMesh); for (const b of this.balls) this.scene.remove(b.m, b.o); // the other games' light and smoke stay outside
    this.bits = []; this.bangs = []; this.lamps = []; this.kick = 0; this.swap = 1; this.wash = [0, 0xff2020]; this.held = null; this.names = [];
  }
  /** Building the workshop and photographing the toys takes a moment, so only when somebody wants to play. */
  build() {
    if (this.album) return; const t = tiles(), W = workshop(L, t.at), U = (this.U = knobs()); U.light.value = W.light; U.size.value.set(L.w * CELL, L.h * CELL); this.album = new Album(this.r); this.album.all();
    this.wall = wallpaper(dots(t.pic), U); const still = (g) => { const m = new T.Mesh(g, this.wall); m.frustumCulled = false; m.matrixAutoUpdate = false; this.scene.add(m); return m; }; still(W.walls);
    this.doors = W.doors.map((d) => ({ ...d, m: still(d.geometry), t: 0 })); this.hanging = W.lamps;
    this.sky = new T.Mesh(new T.PlaneGeometry(2, 2), heaven(dots(sky(), true), U)); this.sky.frustumCulled = false; this.sky.renderOrder = -1; this.scene.add(this.sky);
    const g = (this.cg = new T.BufferGeometry()), a = (n, k) => { const q = new T.BufferAttribute(new Float32Array(MOST * 4 * k), k).setUsage(T.DynamicDrawUsage); g.setAttribute(n, q); return q.array; }; this.cp = a('position', 3); this.cu = a('uv', 2); this.cs = a('spot', 4); this.ct = a('tint', 4);
    const ix = new Uint16Array(MOST * 6); for (let k = 0; k < MOST; k++) ix.set([0, 1, 2, 0, 2, 3].map((q) => q + k * 4), k * 6); g.setIndex(new T.BufferAttribute(ix, 1)); this.cn = 0; const m = new T.Mesh(g, cards(this.album.tex, U)); m.frustumCulled = false; this.scene.add(m);
    // What you hold, in a picture of its own on top.
    this.near = new T.Scene(); this.nearCam = new T.PerspectiveCamera(50, 1, 0.05, 10); this.gunMat = clay({ coarse: { value: 1 } }); this.guns = {}; this.hold = new T.Group(); this.near.add(this.hold);
    this.spark = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ uniforms: { map: { value: this.album.tex }, box: { value: new T.Vector4() } }, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;uniform vec4 box;varying vec2 vU;void main(){vec4 c=texture2D(map,mix(box.xy,box.zw,vec2(vU.x,1.-vU.y)));if(c.a<.2)discard;gl_FragColor=vec4(c.rgb,1.);}' })); this.spark.visible = false; this.near.add(this.spark);
    this.veil = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, uniforms: { c: { value: new T.Color() }, k: { value: 0 } }, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform vec3 c;uniform float k;varying vec2 vP;float grid(vec2 p){vec2 q=mod(floor(p),4.);vec2 a=mod(q,2.),b=floor(q*.5);return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.)+.5)/16.;}void main(){if(grid(gl_FragCoord.xy)>k*(.25+dot(vP,vP)*.7))discard;gl_FragColor=vec4(c,1.);}' })); this.veil.renderOrder = 9; this.veil.frustumCulled = false; this.front = new T.Scene(); this.front.add(this.veil);
  }
  enter() { this.on = true; this.tagBox.hidden = false; this.canvas.classList.add('dots'); this.build(); this.resize(); }
  leave() { this.on = false; this.tagBox.hidden = true; this.canvas.classList.remove('dots'); this.r.setScissorTest(false); this.bits = []; this.bangs = []; this.name([]); }
  resize() { this.w = window.innerWidth; this.h = window.innerHeight; if (!this.on) return; this.layout(this.ask || { x: 0, y: 0, w: this.w, h: this.h }); }
  /** Which part of the screen the picture gets. */
  layout(p) {
    this.ask = p; this.pane = p; if (!this.on) return; const ratio = Math.min(1, Math.sqrt(DOTS[this.coarse] / Math.max(1, p.w * p.h))); this.sharp = ratio; this.r.setPixelRatio(ratio); this.r.setSize(this.w, this.h, false);
    const c = this.camera, side = p.w > p.h ? Math.min(92, 58 + 20 * (p.w / p.h)) : 72; c.aspect = p.w / p.h; this.tan = Math.tan((side * Math.PI) / 360); c.fov = (Math.atan(this.tan / c.aspect) * 360) / Math.PI; c.updateProjectionMatrix(); this.nearCam.aspect = c.aspect; this.nearCam.fov = p.w > p.h ? 46 : 62; this.nearCam.updateProjectionMatrix();
  }
  get ratio() { return this.sharp || 1; }
  adapt(dt) { this.slow = lerp(this.slow, Math.min(dt, 0.09), 0.03); this.settled = (this.settled || 0) + dt; if (this.settled < 4 || this.slow < 0.03 || this.coarse > 1) return; this.coarse++; this.settled = 0; this.layout(this.pane); }
  /** The players of tonight. list: [{ color, hat, name }], colours as numbers. */
  heroes(list) { this.build(); const key = JSON.stringify(list); if (this.cast === key) return; this.cast = key; this.album.heroes(list); this.people = list; for (const k in this.guns) { this.guns[k].traverse((o) => o.geometry && o.geometry.dispose()); delete this.guns[k]; } this.held = null; }

  // ---------- cards ----------
  card(name, x, y, z, m, { flip = false, tint = null, glow = 0, mid = false, wide = 1, tall = 1 } = {}) {
    const o = this.album.at[name]; if (!o || this.cn >= MOST) return; const n = this.cn++, w = (o.w * m * wide) / 2, h = o.h * m * tall, r = this.right, z0 = mid ? z - h / 2 : z, p = this.cp, q = n * 12, X = r[0] * w, Y = r[1] * w;
    p[q] = x - X; p[q + 1] = z0; p[q + 2] = y - Y; p[q + 3] = x + X; p[q + 4] = z0; p[q + 5] = y + Y; p[q + 6] = x + X; p[q + 7] = z0 + h; p[q + 8] = y + Y; p[q + 9] = x - X; p[q + 10] = z0 + h; p[q + 11] = y - Y; this.stamp(n, o, flip, x, y, tint, glow);
  }
  stamp(n, o, flip, x, y, tint, glow) { const u0 = flip ? o.u1 : o.u0, u1 = flip ? o.u0 : o.u1; this.cu.set([u0, o.v1, u1, o.v1, u1, o.v0, u0, o.v0], n * 8); const r = tint === null ? 1 : (tint >> 16) / 255, g = tint === null ? 1 : ((tint >> 8) & 255) / 255, b = tint === null ? 1 : (tint & 255) / 255; for (let k = 0; k < 4; k++) { const q = (n * 4 + k) * 4; this.cs[q] = x; this.cs[q + 1] = y; this.ct[q] = r; this.ct[q + 1] = g; this.ct[q + 2] = b; this.ct[q + 3] = glow; } }
  /** Something flat on the floor. */
  mat(name, x, y, z, w, tint = null, glow = 0) { const o = this.album.at[name]; if (!o || this.cn >= MOST) return; const n = this.cn++, r = w / 2; this.cp.set([x - r, z, y + r, x + r, z, y + r, x + r, z, y - r, x - r, z, y - r], n * 12); this.stamp(n, o, false, x, y, tint, glow); }
  toy(f, eye, t) {
    const F = FIGURES[f.kind], m = F.size / F.h, [k, flip] = sideOf(f, f.a, eye.x, eye.y); let pose = 'a', z = f.z, wide = 1, tall = 1; const step = Math.floor(f.walked * (f.kind === 'B' ? 0.55 : 1.6)) % 2, a = f.act;
    if (f.kind === 's') pose = a === 'aim' ? 'aim' : a === 'shoot' ? (f.t < 3 ? 'pop' : 'aim') : a === 'hurt' ? 'ow' : a === 'sleep' ? 'c' : step ? 'a' : 'b';
    else if (f.kind === 'j') { pose = a === 'sleep' ? 'shut' : a === 'hop' || a === 'pop' ? 'high' : a === 'bite' ? (f.t < 9 ? (f.t < 5 ? 'low' : 'high') : 'bite') : a === 'hurt' ? 'ow' : 'low'; if (a === 'hop') z += Math.sin(Math.min(1, f.t / 9) * Math.PI) * 0.75; if (a === 'squat' && f.t < 4) { tall = 0.9; wide = 1.08; } }
    else if (f.kind === 'd') { pose = a === 'fuse' ? 'quack' : step ? 'a' : 'b'; if (a === 'fuse') { const s = 1 + (f.t / 11) * 0.5 + Math.sin(t * 40) * 0.05; wide = tall = s; } }
    else pose = a === 'sleep' ? 'c' : a === 'crack' ? (f.t > 5 ? 'crack' : 'a') : a === 'stomp' ? (f.t < 20 ? 'up' : 'down') : a === 'roar' || a === 'call' ? 'roar' : step ? 'a' : 'b'; if (pose === 'c' && f.kind !== 's') pose = f.kind === 'B' ? 'b' : 'a';
    const red = a === 'fuse' && Math.floor(f.t / 2) % 2, hit = f.lit > 0 ? (f.kind === 'B' ? 0.3 : 0.8) : 0; /* a big white flash is not kind to your eyes */ this.mat('shade', f.x, f.y, floorAt(L, f.x, f.y) + 0.03, f.kind === 'B' ? 3.4 : f.kind === 'd' ? 0.8 : 1.15); this.card(`${f.kind}-${pose}-${k}`, f.x, f.y, z, m, { flip, wide, tall, tint: red ? 0xff6050 : null, glow: hit || (a === 'shoot' && f.t < 3 ? 0.9 : 0) });
  }
  man(p, i, eye) { const m = HERO.size / HERO.h; if (p.down) { this.card(`p${i}-down`, p.x, p.y, p.z, 1.5 / 48); return; } const [k, flip] = sideOf(p, p.a, eye.x, eye.y), step = p.busy ? (Math.floor(p.walked * 1.3) % 2 ? 'a' : 'b') : 'c'; this.mat('shade', p.x, p.y, p.z + 0.03, 1.1); this.card(`p${i}-${step}-${k}`, p.x, p.y, p.z, m, { flip, glow: p.flash > 0 ? 0.95 : p.away ? 0 : 0 }); }

  // ---------- what happens ----------
  lamp(x, y, z, far, c, life = 0.18) { this.lamps.unshift({ x, y, z, far, c: new T.Color(c), t: life, life }); if (this.lamps.length > 4) this.lamps.length = 4; }
  bang(kind, x, y, z, size, life = 0.45) { const n = { fire: 7, custard: 7, puff: 5, splat: 4 }[kind]; this.bangs.push({ kind, x, y, z, size, t: 0, life, n, flip: Math.random() < 0.5 }); if (this.bangs.length > 40) this.bangs.shift(); if (kind === 'fire' || kind === 'custard') this.lamp(x, y, z + 0.4, size * 2.6, 0xffb050, 0.35); }
  bit(x, y, z, vx, vy, vz, o) { if (this.bits.length > 420) this.bits.shift(); this.bits.push({ x, y, z, vx, vy, vz, pic: 'dot', size: 0.05, life: 1, g: 12, tint: 0xffffff, glow: 0, ...o }); }
  /** Glitter and wrapping paper: nobody gets hurt here, they only come undone. */
  paper(x, y, z, n, speed, colors = PAPER) { for (let k = 0; k < n; k++) { const a = Math.random() * 6.28, u = Math.random(), v = speed * (0.4 + Math.random() * 0.6), f = Math.random() < 0.3; this.bit(x, y, z, Math.cos(a) * v * Math.sqrt(1 - u * u * 0.6), Math.sin(a) * v * Math.sqrt(1 - u * u * 0.6), v * (0.3 + u * 0.8), { tint: colors[(Math.random() * colors.length) | 0], size: f ? 0.035 : 0.05 + Math.random() * 0.07, life: 0.9 + Math.random() * 1.2, g: f ? 4 : 8, glow: f ? 0.98 : 0.25, flap: Math.random() * 9 }); } }
  /** A toy comes undone. */
  pop(f) { const big = f.kind === 'B', z = f.z + (big ? 2 : f.kind === 'd' ? 0.3 : 0.8); this.bang('puff', f.x, f.y, z, big ? 5 : f.kind === 'd' ? 1.1 : 1.9, big ? 0.7 : 0.4); this.paper(f.x, f.y, z, big ? 260 : f.kind === 'd' ? 16 : 36, big ? 9 : 5); if (big) for (let k = 0; k < 5; k++) setTimeout(() => { if (this.on) { this.bang('fire', f.x + Math.random() * 4 - 2, f.y + Math.random() * 4 - 2, 1 + Math.random() * 3, 3); this.paper(f.x, f.y, 2 + Math.random() * 2, 50, 8); } }, 160 + k * 230); }
  /** A snowball or a bit of candy cane hits a wall, or a toy. */
  chip(x, y, z, kind) { this.bang(kind === 'cane' ? 'puff' : 'splat', x, y, z, kind === 'cane' ? 0.35 : 0.5, 0.2); for (let k = 0; k < (kind === 'cane' ? 3 : 5); k++) this.bit(x, y, z, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, Math.random() * 2.5, { tint: kind === 'cane' ? [0xe83840, 0xffffff][k % 2] : kind === 'ice' ? 0x90d8ff : 0xffffff, size: 0.05, life: 0.4 + Math.random() * 0.3 }); }
  /** Your own weapon goes off. */
  shoot(arm, iced) { this.kick = 1; this.fired = { t: 0, arm, iced }; }
  splashOf(c, k) { this.wash = [Math.max(this.wash[0], k), c]; }

  // ---------- one picture ----------
  /** S: { eye: { x, y, z, a, p, roll }, me, arm, sway, foes, men, shots, lobs, things, open, hand } */
  frame(dt, S) {
    if (!this.on || !this.album) return; this.time += dt; const t = this.time, U = this.U, c = this.camera, e = S.eye; if (Math.abs(this.r.getPixelRatio() - this.sharp) > 1e-6) this.layout(this.pane); // another picture has been here
    this.shake = Math.max(0, this.shake - dt * 2.5); const q = this.shake * this.shake * 0.12, sx = (Math.random() - 0.5) * q, sy = (Math.random() - 0.5) * q; c.rotation.order = 'YXZ'; c.position.set(e.x + sx, e.z + sy, e.y); c.rotation.set(e.p + sy * 0.5, -e.a - Math.PI / 2 + sx * 0.4, (e.roll || 0) + sx * 0.3); this.right = [-Math.sin(e.a), Math.cos(e.a)];
    U.time.value = t; U.flick.value = 0.35 + 0.35 * Math.sin(t * 11 + Math.sin(t * 7.3) * 2) * Math.sin(t * 3.1) + (Math.sin(t * 1.7) > 0.93 ? 0.3 : 0); U.eye.value.set(e.x, e.z, e.y); this.sky.material.uniforms.aim.value.set(e.a, e.p, this.tan, this.tan / c.aspect);
    this.lamps = this.lamps.filter((l) => (l.t -= dt) > 0); for (let k = 0; k < 4; k++) { const l = this.lamps[k]; U.lamp.value[k].set(l ? l.x : 0, l ? l.z : -99, l ? l.y : 0, l ? l.far : 1); const s = l ? (l.t / l.life) * 1.5 : 0; U.glow.value[k].set(l ? l.c.r * s : 0, l ? l.c.g * s : 0, l ? l.c.b * s : 0); }
    for (const d of this.doors) { const to = S.open.has(d.id) ? 1 : 0; if (d.t === to) continue; d.t = to ? Math.min(1, d.t + dt / (d.kind === 'gold' ? 2.2 : d.kind === 'secret' ? 1.6 : 0.55)) : 0; d.m.position.y = (d.kind === 'secret' ? -1 : 1) * d.t * (d.h - 0.02); d.m.visible = d.t < 1; d.m.updateMatrix(); d.m.matrixWorldNeedsUpdate = true; if (d.t < 1 && d.kind !== 'door') this.shake = Math.max(this.shake, 0.35); }
    this.cn = 0; this.all(dt, S, t); this.cg.setDrawRange(0, this.cn * 6); for (const n of ['position', 'uv', 'spot', 'tint']) { const a = this.cg.attributes[n]; a.clearUpdateRanges(); a.addUpdateRange(0, this.cn * 4 * a.itemSize); a.needsUpdate = true; }
    this.weapon(dt, S, t); this.draw(); this.adapt(dt); this.name(S.men.map((m, i) => (i === S.me || !m || m.out ? null : { ...m, i }))); this.placeFloaters(dt);
  }
  all(dt, S, t) {
    const e = S.eye, hang = { lamp: 0.042, star: 0.045, candles: 0.034 }; for (const l of this.hanging) { const m = hang[l.kind]; if (l.kind === 'candles') { this.mat('shade', l.x, l.y, 0.03, 0.8); this.card('candles', l.x, l.y, 0, m, { flip: Math.floor(t * 7 + l.x) % 2 === 0 }); } else this.card(l.kind, l.x, l.y, l.z - this.album.at[l.kind].h * m, m); }
    const T0 = L.tree[0]; this.card('big-xmas', T0[0] + 1, T0[1] + 1, 0.5, 0.034, { glow: 0.85 }); for (let k = 0; k < 14; k++) { const a = k * 2.4, h = 0.9 + k * 0.36, r = (1 - k / 15) * 1.9; if (Math.sin(t * 3 + k * 1.9) > -0.2) this.card('spark', T0[0] + 1 + this.right[0] * Math.cos(a) * r, T0[1] + 1 + this.right[1] * Math.cos(a) * r, 0.4 + h, 0.018, { mid: true, tint: PAPER[k % 6], glow: 0.99 }); }
    for (const [x, y, k, m] of TREES) this.card('big-' + k, x * CELL, y * CELL, floorAt(L, x * CELL, y * CELL), m); for (const q of S.things) { const u = q.kind === 'K' ? 1.4 : 1; this.mat('shade', q.x, q.y, q.z + 0.03, 0.7); this.card('item-' + q.kind, q.x, q.y, q.z + 0.12 + 0.08 * Math.sin(t * 3 + q.x), (0.98 / 40) * u, { glow: 0.5 + 0.35 * Math.sin(t * 5 + q.y) * (q.kind === 'K' || q.kind === 'S' || q.kind === 'L' ? 1 : 0.4) }); }
    for (const f of S.foes) { if (f.lit > 0) f.lit -= dt; this.toy(f, e, t); } S.men.forEach((m, i) => { if (m && !m.out && (i !== S.me || S.outside) && Math.abs(m.x - e.x) + Math.abs(m.y - e.y) > 0.9) { if (m.flash > 0) m.flash -= dt; this.man(m, i, e); } });
    for (const s of S.shots) { this.card(s.what, s.x, s.y, s.z, s.what === 'nut' ? 0.026 : 0.02, { mid: true, glow: 0.8, flip: Math.floor(t * 12) % 2 === 0 }); this.mat('shade', s.x, s.y, floorAt(L, s.x, s.y) + 0.03, 0.35); }
    for (const s of S.lobs) { this.card('pud', s.x, s.y, s.z, 0.02, { mid: true, glow: 0.6 }); if (Math.random() < dt * 50) this.bit(s.x, s.y, s.z, 0, 0, 0.4, { tint: Math.random() < 0.5 ? 0xffe070 : 0xb06a28, size: 0.09, life: 0.45, g: 0, glow: 0.7 }); }
    this.bangs = this.bangs.filter((b) => { b.t += dt; const k = Math.floor((b.t / b.life) * b.n); if (k >= b.n) return false; if (Math.hypot(b.x - e.x, b.y - e.y) < b.size * 0.4) return true; const o = this.album.at[b.kind + k]; this.card(b.kind + k, b.x, b.y, b.z, b.size / o.h, { mid: true, flip: b.flip }); return true; });
    this.bits = this.bits.filter((b) => { b.life -= dt; if (b.life <= 0) return false; b.vz -= b.g * dt; const d = Math.max(0, 1 - 1.6 * dt); b.vx *= d; b.vy *= d; if (b.flap !== undefined && b.vz < -1.4) { b.vz = -1.4; b.x += Math.sin(t * 7 + b.flap) * dt * 0.7; } b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const f = floorAt(L, b.x, b.y) + 0.03; if (Math.abs(b.x - e.x) + Math.abs(b.y - e.y) < 0.8) return true; /* not in your eyes */ if (b.z < f && b.z > f - 0.6) { b.z = f; b.vz *= -0.25; b.vx *= 0.5; b.vy *= 0.5; } this.card(b.glow > 0.9 ? 'glow' : b.pic, b.x, b.y, b.z, b.size / 2, { mid: true, tint: b.tint, glow: b.glow > 0.9 ? 0 : b.glow, wide: b.flap === undefined ? 1 : 0.3 + Math.abs(Math.sin(t * 9 + b.flap)) }); return true; });
    // Snow in the yard, only round about you.
    if (L.parts[L.part[Math.floor(e.y / CELL) * L.w + Math.floor(e.x / CELL)]].roof === 0) for (let k = 0; k < 130; k++) { const h = (n) => { const v = Math.sin(k * 12.9898 + n * 78.233) * 43758.5453; return v - Math.floor(v); }, w = 16, x = ((h(1) * w + Math.sin(t * 0.7 + k) * 0.5 - e.x) % w + w) % w + e.x - w / 2, y = ((h(2) * w + t * 0.3 - e.y) % w + w) % w + e.y - w / 2, z = 7 - ((h(3) * 7 + t * (0.9 + h(4) * 0.6)) % 7), i = Math.floor(y / CELL) * L.w + Math.floor(x / CELL); if (i >= 0 && i < L.w * L.h && !L.wall[i] && L.parts[L.part[i]].roof === 0) this.card('dot', x, y, z, 0.02, { mid: true, glow: 0.8 }); }
  }
  /** The weapon at the bottom of the picture: it bobs, kicks, and makes way for the next one. */
  weapon(dt, S, t) {
    const w = this.wash; w[0] = Math.max(0, w[0] - dt * 1.7); this.veil.visible = w[0] > 0.02; this.veil.material.uniforms.k.value = w[0]; const col = this.veil.material.uniforms.c.value; col.setRGB((w[1] >> 16) / 255, ((w[1] >> 8) & 255) / 255, (w[1] & 255) / 255);
    const want = S.hand ? S.arm : null; if (want !== this.held) { this.swap = Math.max(0, this.swap - dt * 6); if (!this.swap) { this.held = want; for (const k in this.guns) this.guns[k].visible = false; if (want) { if (!this.guns[want]) { const [n, s, p, tip] = HANDS[want], me = this.people && this.people[S.me], paint = me ? me.color : 0xd22a2c, g = joint(...p, tip, 0.1, 0, part(n, this.gunMat)); g.scale.setScalar(s); const mitt = part('mitt', this.gunMat, paint); mitt.position.set(0.03, -0.2, 0.13); g.add(mitt); if (want === 'cane') { this.pump = part('pump', this.gunMat); this.pump.position.set(0, 0.06, -0.38); g.add(this.pump); } else { const l = part('mitt', this.gunMat, paint); l.scale.x = -1; l.position.set(-0.16, -0.14, -0.3); l.rotation.set(0.1, -0.35, 0); g.add(l); } this.guns[want] = g; this.hold.add(g); } this.guns[want].visible = true; } } } else this.swap = Math.min(1, this.swap + dt * 5);
    const g = this.guns[this.held]; this.spark.visible = false; if (!g) return; const [, , p, tip] = HANDS[this.held], broad = this.nearCam.aspect > 1.2, narrow = broad ? 1 : Math.min(1, 0.45 + this.nearCam.aspect * 0.4), lift = !broad ? 0 : this.held === 'snow' ? 0.085 : 0.025, k = this.kick, sw = S.sway; this.kick = Math.max(0, k - dt * (this.held === 'snow' ? 9 : 4)); const back = k * k;
    g.position.set(p[0] * narrow + Math.sin(sw) * 0.022, p[1] + lift - Math.abs(Math.cos(sw)) * 0.02 - (1 - this.swap) * 0.5 - (S.dip || 0) * 0.12 + back * 0.03, p[2] + back * (this.held === 'snow' ? 0.07 : 0.16)); g.rotation.set(tip + back * (this.held === 'snow' ? 0.08 : 0.3), 0.1, 0);
    const f = this.fired; if (f) { f.t += dt; if (this.held === 'cane' && this.pump) { const a = f.t; this.pump.position.z = -0.38 + (a > 0.3 && a < 0.72 ? Math.sin(((a - 0.3) / 0.42) * Math.PI) * 0.2 : 0); } if (f.t < 0.07) { const o = this.album.at[f.arm === 'snow' ? (f.iced ? 'splat1' : 'puff1') : f.arm === 'cane' ? 'fire2' : 'custard1']; this.spark.visible = true; this.spark.material.uniforms.box.value.set(o.u0, o.v0, o.u1, o.v1); this.spark.scale.setScalar(f.arm === 'cane' ? 0.42 : 0.22); this.spark.position.set(p[0] * narrow - 0.05, p[1] + lift + 0.13, p[2] - (f.arm === 'cane' ? 0.7 : 0.55)); this.spark.rotation.z = Math.random() * 6; } }
    const e = S.eye, l = this.U.light.value.data_, W = L.w * FINE, i = (Math.floor((e.y / CELL) * FINE) * W + Math.floor((e.x / CELL) * FINE)) * 4, m = this.gunMat.uniforms.lamp.value, a = (n) => ((l[i + n] || 0) / 140) * 0.75 + 0.22; let fl = 0; for (const q of this.lamps) fl = Math.max(fl, (q.t / q.life) * Math.max(0, 1 - Math.hypot(q.x - e.x, q.y - e.y) / q.far)); m.set(lerp(m.x, a(0) + fl, 0.3), lerp(m.y, a(1) + fl * 0.8, 0.3), lerp(m.z, a(2) + fl * 0.5, 0.3));
  }
  draw() {
    const r = this.r, p = this.pane, auto = r.autoClear, sh = r.shadowMap.enabled; r.shadowMap.enabled = false; r.autoClear = false; r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); r.clear(); r.setViewport(p.x, this.h - p.y - p.h, p.w, p.h); r.setScissor(p.x, this.h - p.y - p.h, p.w, p.h); r.setScissorTest(true);
    r.render(this.scene, this.camera); r.clearDepth(); if (p.lift) r.setViewport(p.x, this.h - p.y - p.h + p.lift, p.w, p.h); r.render(this.near, this.nearCam); if (this.veil.visible) { r.setViewport(p.x, this.h - p.y - p.h, p.w, p.h); r.render(this.front, this.nearCam); } r.setScissorTest(false); r.setViewport(0, 0, this.w, this.h); r.autoClear = auto; r.shadowMap.enabled = sh;
  }
  /** Where a spot in the workshop is on the screen, or null if it is behind you. */
  spot(x, y, z) { const v = (this.tv || (this.tv = new T.Vector3())).set(x, z, y).project(this.camera), p = this.pane; return v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05 ? [p.x + ((v.x + 1) / 2) * p.w, p.y + ((1 - v.y) / 2) * p.h] : null; }
  place(el, x, y, z) { const q = this.spot(x, z, y); el.style.display = q ? '' : 'none'; if (q) el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px)`; return q ? q[1] : -1; }
  /** The other players' names over their heads, and who needs help. */
  name(list) {
    while (this.names.length < list.length) { const d = document.createElement('div'); d.className = 'yu-name'; this.tagBox.append(d); this.names.push(d); }
    this.names.forEach((d, k) => { const m = list[k]; if (!m || !this.people || !this.people[k]) { d.style.display = 'none'; return; } const text = m.down ? `🎁 ${this.people[k].name}` : this.people[k].name; if (d._t !== text) { d._t = text; d.textContent = text; d.classList.toggle('down', !!m.down); d.style.setProperty('--c', '#' + this.people[k].color.toString(16).padStart(6, '0')); } this.place(d, m.x, m.z + (m.down ? 1.15 : 1.95), m.y); });
  }
}
// Things that only stand there: [x, y in squares, what, metres per dot].
const TREES = [[12.8, 40.5, 'tree', 0.034], [31.2, 40.5, 'tree', 0.034], [12.6, 46.4, 'snowman', 0.026], [31.4, 42.5, 'tree', 0.03], [30.2, 46.3, 'snowman', 0.028], [9.5, 13.5, 'lolly', 0.034], [28.5, 13.4, 'lolly', 0.034], [12.6, 41.4, 'lolly', 0.03], [31.4, 45.4, 'lolly', 0.03]];
