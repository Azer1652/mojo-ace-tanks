// The toy cars and what stands along the road.
import * as T from '../../vendor/three.min.js';
import { bake, hatOn, toyMaterial, shared, sign, COLORS } from '../models.js';
import { toy } from '../toys.js';
import '../toys/race.js';

const H = Math.PI / 2;
/** Draws only some of the dots, in a fixed pattern, so that things can turn see-through without having to be sorted. */
const SIEVE = 'float sieve(vec2 p){ivec2 q=ivec2(mod(p,4.));int k=q.x+q.y*4;float m=k==0?0.:k==1?8.:k==2?2.:k==3?10.:k==4?12.:k==5?4.:k==6?14.:k==7?6.:k==8?3.:k==9?11.:k==10?1.:k==11?9.:k==12?15.:k==13?7.:k==14?13.:5.;return (m+.5)/16.;}\n';
/** Paint for one car. fade: 1 is solid; lean and nod: how far the driver hangs into the bend and forward; wag: moves the scarf; star: 1 paints it in rainbow colours, which run along with hue. */
export function carPaint() {
  const m = toyMaterial(), base = m.onBeforeCompile; m.sway = { fade: { value: 1 }, lean: { value: 0 }, nod: { value: 0 }, wag: { value: 0 }, star: { value: 0 }, hue: { value: 0 } };
  m.onBeforeCompile = (s) => {
    base(s); Object.assign(s.uniforms, m.sway);
    // surf.w marks the driver (1) and their hat (1): they bend from the hips.
    s.vertexShader = 'uniform float lean,nod,wag;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif(surf.w>.5){float up=max(0.,transformed.y-1.);transformed.x+=lean*up*(1.+.25*up);transformed.z+=nod*up;transformed.y-=abs(lean)*up*.12;float tail=max(0.,transformed.z-.72)*step(transformed.y,1.75);transformed.x+=sin(wag+transformed.z*4.)*tail*.28;transformed.y+=cos(wag*1.3+transformed.z*3.)*tail*.2;}');
    s.fragmentShader = SIEVE + 'uniform float fade,star,hue;\n' + s.fragmentShader.replace('#include <lights_physical_fragment>', 'if(star>.01){float rim=1.-abs(dot(normalize(vViewPosition),normal));vec3 bow=.5+.5*cos(6.283*(vec3(0.,.33,.67)+hue+vViewPosition.y*.3+vViewPosition.x*.12+rim*.5));diffuseColor.rgb=mix(diffuseColor.rgb,bow*bow,.7*star);totalEmissiveRadiance+=bow*bow*star*(.12+1.1*rim*rim);}\n#include <lights_physical_fragment>').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(fade<.99&&sieve(gl_FragCoord.xy)>fade)discard;');
  };
  m.customProgramCacheKey = () => 'car'; return m;
}
/** Paint for everything there are many of. All of it shares one shader, because phones take long to prepare each: `jump` makes a crowd out of them,
 *  and a copy can have a `hidden` of its own, from 0 (or none at all) to 1. */
export const cheering = { value: 0 }, clock = { value: 0 };
const crowdly = (jump) => {
  const m = toyMaterial(), base = m.onBeforeCompile;
  m.onBeforeCompile = (s) => {
    base(s); Object.assign(s.uniforms, { cheering, clock, jump: { value: jump } }); // they jump and sway, each at their own moment
    s.vertexShader = 'uniform float cheering,clock,jump;attribute float hidden;varying float vShown;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvShown=1.-hidden;if(jump>.5){float own=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7,hop=sin(clock*(6.5+fract(own)*2.)+own);transformed.y*=1.+hop*.045;transformed.x+=sin(clock*2.6+own)*transformed.y*.05;transformed.y+=max(0.,hop)*(.1+cheering*.55);}');
    s.fragmentShader = SIEVE + 'varying float vShown;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vShown<.99&&sieve(gl_FragCoord.xy)>vShown)discard;');
  };
  m.customProgramCacheKey = () => 'many'; return m;
};
export const many = crowdly(0); const fans = crowdly(1);
/** Gives every copy a colour, white to begin with, also where none is needed: then they all share one shader. */
export const tinted = (o) => { o.instanceColor = new T.InstancedBufferAttribute(new Float32Array(o.instanceMatrix.count * 3).fill(1), 3); o.instanceColor.setUsage(T.DynamicDrawUsage); return o; };
/** How much of a baked shape there is to draw. What comes after that is a simple copy, for shapes that take care of their own shadow: these do not. */
const whole = (g) => (g.userData.far ? g.userData.far[0] : g.index.count);
/** One shape in two versions, [simple, detailed]: the simple one is what casts the shadow, so that it costs next to nothing. */
export function twofold(mesh, simple) {
  const g = mesh.geometry, all = whole(g); g.setDrawRange(simple, all - simple); mesh.onBeforeShadow = () => g.setDrawRange(0, simple); mesh.onAfterShadow = () => g.setDrawRange(simple, all - simple); return mesh;
}
/** A wind-up car in the player's colour, with a gingerbread driver wearing their hat. Faces -z. */
export function makeCar(color, hat) {
  const c = COLORS[color % COLORS.length].hex, top = hatOn(hat, 0, 2.42, 0.24), g = bake([['car-far', null], ...top, ['car', c], ['driver', c]]), size = (n) => { const q = bake(n); return [q.attributes.position.count, q.index.count]; }, low = size([['car-far', null]]), h = size(top), car = size([['car', null]]), w = g.attributes.surf.array;
  g.attributes.surf.array.forEach((_, k) => { const i = k >> 2; if (k % 4 === 3) w[k] = (i >= low[0] && i < low[0] + h[0]) || i >= low[0] + h[0] + car[0] ? 255 : 0; }); // everything that is driver or hat
  const m = new T.Mesh(g, carPaint()), all = whole(g); m.castShadow = true; g.setDrawRange(low[1], all - low[1]); m.onBeforeShadow = () => g.setDrawRange(0, low[1] + h[1]); m.onAfterShadow = () => g.setDrawRange(low[1], all - low[1]); // the hat belongs to both
  const root = new T.Group(); root.add(m); return { root, body: m };
}
export const wheel = () => bake([['tyre-far', null], ['tyre', null]]);
export const windup = () => toy('key');

// ---------- along the road ----------
/** What grows beside the road: [toy, how often, smallest and largest size, room it needs]. */
export const SCENERY = { tree: ['tree', 125, 0.7, 1.9, 1.7], xmas: ['xmas', 8, 1.1, 1.7, 3], house: ['house', 11, 1.4, 2.1, 5], snowman: ['snowman', 8, 0.8, 1.2, 2], cane: ['cane', 9, 0.9, 1.5, 1.5], gift: ['present', 6, 0.8, 1.7, 2], gift3: ['present3', 5, 0.8, 1.6, 2], lolly: ['lolly', 8, 1, 1.6, 1.6] };
/** What a track is known by: [toy, size, room it needs, part of the lap at whose nearest bend it stands]. */
export const SIGHTS = {
  ring: [['biscuit', 1, 7, 0.12], ['xmas', 3.6, 8, 0.45], ['biscuit', 0.7, 6, 0.75]], lake: [['icecastle', 1.15, 11, 0.1], ['xmas', 3.2, 7, 0.52], ['icecastle', 0.8, 9, 0.72]],
  pass: [['sleigh', 1.5, 9, 0.1], ['biscuit', 0.8, 6, 0.62], ['xmas', 3.4, 7, 0.36]], market: [['ferris', 1.25, 11, 0.1], ['xmas', 4, 9, 0.5], ['sleigh', 1.2, 8, 0.7]],
  peak: [['biscuit', 1, 7, 0.14], ['icecastle', 1, 10, 0.55], ['xmas', 3.8, 8, 0.36], ['xmas', 3.2, 7, 0.9]],
};
const FAR = new Set(['tree', 'xmas', 'house', 'snowman', 'cane', 'lolly']), FLAT = new Set(['cane', 'lolly', 'lantern', 'present3', 'fan', 'elf', 'penguin']); // too thin or small for anyone to miss their shadow
/** Everything there is a lot of. Only what the camera can see is drawn, and what is further away in a simpler shape. */
export class Woods {
  constructor() { this.group = new T.Group(); this.kinds = new Map(); this.last = [1e9, 0, 0, 0]; }
  add(name, x, y, z, turn, size, colour) { let k = this.kinds.get(name); if (!k) this.kinds.set(name, k = { at: [], colours: [] }); k.at.push([x, y, z, turn, size]); if (colour !== undefined) k.colours.push(new T.Color(colour)); }
  finish(crowd = new Set()) {
    const up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), m = new T.Matrix4(), v = new T.Vector3(), s = new T.Vector3();
    for (const [name, k] of this.kinds) {
      const n = k.at.length, mat = crowd.has(name) ? fans : many; k.m = new Float32Array(n * 16); k.at.forEach(([x, y, z, r, e], i) => m.compose(v.set(x, y, z), q.setFromAxisAngle(up, r), s.set(e, e, e)).toArray(k.m, i * 16));
      const make = (toyName, shadow) => { const o = new T.InstancedMesh(typeof toyName === 'string' ? toy(toyName) : bake(toyName.map((q) => [q, null])), mat, n); if (toyName.pop) twofold(o, toy(toyName[0]).index.count); o.frustumCulled = false; o.castShadow = o.receiveShadow = shadow; o.instanceMatrix.setUsage(T.DynamicDrawUsage); tinted(o); o.count = 0; this.group.add(o); return o; };
      k.near = make(FAR.has(name) && !FLAT.has(name) ? [name + '-far', name] : name, !FLAT.has(name)); k.nigh = crowd.has(name) ? 24 : 44; k.far = FAR.has(name) ? make(name + '-far', false) : null; if (!k.far) { k.near.onBeforeShadow = () => { k.near.count = k.close; }; k.near.onAfterShadow = () => { k.near.count = k.all; }; } // one picture for both, but only the close ones cast a shadow
      k.reach = crowd.has(name) || name === 'lantern' ? 120 : 235;
    }
  }
  /** cam: the camera. Things that are close cast shadows and have all their detail. */
  look(cam) {
    const e = cam.matrixWorld.elements, x = cam.position.x, z = cam.position.z; let fx = -e[8], fz = -e[10]; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l; const L = this.last;
    if (Math.abs(L[0] - x) + Math.abs(L[1] - z) < 1.2 && Math.abs(L[2] - fx) + Math.abs(L[3] - fz) < 0.03) return; this.last = [x, z, fx, fz];
    const wide = Math.tan((cam.fov * Math.PI) / 360) * Math.max(1, cam.aspect) * 1.15 + 0.15, seen = [];
    for (const k of this.kinds.values()) {
      let a = 0, b = 0; const n = k.at.length, near = k.near.instanceMatrix.array, far = k.far && k.far.instanceMatrix.array, put = (o, to, at, i) => { for (let q = 0; q < 16; q++) to[at * 16 + q] = k.m[i * 16 + q]; if (k.colours.length) o.setColorAt(at, k.colours[i]); }; seen.length = 0;
      for (let i = 0; i < n; i++) {
        const dx = k.m[i * 16 + 12] - x, dz = k.m[i * 16 + 14] - z, on = dx * fx + dz * fz, d = Math.hypot(dx, dz); if (d > k.reach || on < -14 || Math.abs(dx * fz - dz * fx) > Math.max(0, on) * wide + 16) continue;
        if (d < k.nigh) put(k.near, near, a++, i); else if (far) put(k.far, far, b++, i); else seen.push(i);
      }
      k.close = a; for (const i of seen) put(k.near, near, a++, i); k.all = a;
      for (const [o, c] of [[k.near, a], [k.far, b]]) if (o) { o.count = c; o.visible = c > 0; if (c) { o.instanceMatrix.needsUpdate = true; if (k.colours.length) o.instanceColor.needsUpdate = true; } }
    }
  }
}

/** The arch over the start line, `w` from its middle to a pillar. */
export function makeGate(w) {
  const g = new T.Group(), posts = new T.Mesh(bake([['gatepost', null, [-w, 0, 0]], ['gatepost', null, [w, 0, 0]], ['gatebeam', null, [0, 2.3, 0], [0, 0, 0], [w / 8.2, 1, 1]]]), shared); posts.castShadow = true; g.add(posts);
  const m = sign(1024, 176, (c) => {
    c.fillStyle = '#fdf3dd'; c.fillRect(0, 0, 1024, 176); c.fillStyle = '#23232e';
    for (let x = 0; x < 47; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2 && (x < 8 || x > 37)) c.fillRect(x * 22, y * 22, 22, 22);
    c.font = '128px Lilita, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 18; c.strokeStyle = '#fff'; c.strokeText('MOJO RACE', 512, 95); c.fillStyle = '#c9302b'; c.fillText('MOJO RACE', 512, 95);
  });
  const face = new T.PlaneGeometry((w / 8.2) * 15, 2.55), a = face.clone().translate(0, 8.9, 0.2), b = face.clone().rotateY(Math.PI).translate(0, 8.9, -0.2);
  const both = new T.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) both.setAttribute(k, new T.BufferAttribute(new Float32Array([...a.attributes[k].array, ...b.attributes[k].array]), a.attributes[k].itemSize)); both.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + 4)]);
  g.add(new T.Mesh(both, m)); return g;
}
/** The picture on an arrow board, for the outside of a bend. dir: 1 points right. */
export function arrow(dir) {
  const m = sign(256, 128, (c) => { const gr = c.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, '#e0403a'); gr.addColorStop(1, '#a81e20'); c.fillStyle = gr; c.fillRect(0, 0, 256, 128); c.lineJoin = c.lineCap = 'round'; for (const [w, col] of [[34, '#ffd23f'], [22, '#fff']]) { c.lineWidth = w; c.strokeStyle = col; for (const x of [50, 118, 186]) { c.beginPath(); c.moveTo(x - 14 * dir, 28); c.lineTo(x + 24 * dir, 64); c.lineTo(x - 14 * dir, 100); c.stroke(); } } });
  m.emissiveIntensity = 0.6; const g = new T.PlaneGeometry(2.8, 1.4); g.translate(0, 1.7, -0.08); return [g, m];
}
/** The strip that throws you forward: moving arrows between the rails of toy 'strip'. */
export function makePad() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#b8301c'; g.fillRect(0, 0, 128, 128); for (const [w, col] of [[34, '#ff7a1e'], [18, '#ffd34a'], [7, '#fffbe0']]) { g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; for (const y of [-64, 0, 64, 128]) { g.beginPath(); g.moveTo(6, y + 54); g.lineTo(64, y + 14); g.lineTo(122, y + 54); g.stroke(); } }
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(1, 1.5); tex.anisotropy = 4;
  const p = new T.PlaneGeometry(4.6, 4.8); p.rotateX(-H); return { geo: p, mat: new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tex };
}
/** Wedges of packed snow to jump from, all in one. list: [{ at(s, d, up): a point on the road, s metres up the ramp; w: half its width; long; rise(0..1): how high }]. */
export function makeRamps(list) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#fff4e2'; g.fillRect(0, 0, 384, 512); g.lineJoin = 'round'; for (const [w, col] of [[64, '#a8141c'], [48, '#e0342f']]) { g.strokeStyle = col; g.lineWidth = w; for (let y = -40; y < 640; y += 160) { g.beginPath(); g.moveTo(52, y + 60); g.lineTo(192, y - 50); g.lineTo(332, y + 60); g.stroke(); } }
  for (const x of [0, 362]) { g.fillStyle = '#ffc62e'; g.fillRect(x, 0, 22, 512); } g.fillStyle = '#ffffff'; g.fillRect(384, 0, 128, 512); g.strokeStyle = '#d8242a'; g.lineWidth = 42; for (let y = -128; y < 640; y += 128) { g.beginPath(); g.moveTo(370, y + 96); g.lineTo(526, y - 60); g.stroke(); } // the sides are a candy cane
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
  const pos = [], uv = [], N = 8, four = (P, U) => { for (const k of [0, 1, 2, 0, 2, 3]) { pos.push(...P[k]); uv.push(...U[k]); } };
  for (const { at, w, long, rise } of list) for (let k = 0; k < N; k++) {
    const a = (k / N) * long, b = ((k + 1) / N) * long, y = rise(k / N) + 0.07, z = rise((k + 1) / N) + 0.07, v = a / 5, t = b / 5, L = 0.004, R = 0.746;
    four([at(a, -w, y), at(a, w, y), at(b, w, z), at(b, -w, z)], [[L, v], [R, v], [R, t], [L, t]]);
    four([at(a, -w, 0), at(a, -w, y), at(b, -w, z), at(b, -w, 0)], [[0.76, v], [0.76 + y * 0.11, v], [0.76 + z * 0.11, t], [0.76, t]]); four([at(a, w, y), at(a, w, 0), at(b, w, 0), at(b, w, z)], [[0.76 + y * 0.11, v], [0.76, v], [0.76, t], [0.76 + z * 0.11, t]]);
    if (k === N - 1) four([at(b, -w, 0), at(b, -w, z), at(b, w, z), at(b, w, 0)], [[0.76, 0], [0.76 + z * 0.11, 0], [0.76 + z * 0.11, w / 2.5], [0.76, w / 2.5]]);
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  return [geo, new T.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 })];
}
/** A soft round light. */
export function glowSprite() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [at, a] of [[0, 1], [0.12, 0.75], [0.35, 0.26], [0.7, 0.06], [1, 0]]) r.addColorStop(at, `rgba(255,255,255,${a})`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }

// ---------- the surface of the road ----------
export const TILE = 14; // metres of road before its picture repeats
/** kind: 'ginger', 'ice', 'stone', 'cobble' or 'piste'. Drawn once for each look; `wide` is half the width of the road. */
export function roadTexture(kind, base, wide, dash) {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), px = S / (wide * 2), py = S / TILE, col = new T.Color(base); let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tone = (k, warm = 0) => { const c = col.clone(); if (k > 1) c.lerp(new T.Color(0xffffff), k - 1); else c.multiplyScalar(k); c.r *= 1 + warm; return '#' + c.getHexString(); }, again = (y, r, draw) => { for (const o of [-S, 0, S]) if (y + o > -r && y + o < S + r) { g.save(); g.translate(0, y + o); draw(); g.restore(); } };
  g.fillStyle = tone(1); g.fillRect(0, 0, S, S);
  const cloud = (n, r0, r1, a, light) => { for (let k = 0; k < n; k++) { const x = rnd() * S, y = rnd() * S, r = r0 + rnd() * (r1 - r0), up = rnd() < light; again(y, r, () => { const q = g.createRadialGradient(x, 0, 0, x, 0, r); q.addColorStop(0, up ? `rgba(255,240,225,${a})` : `rgba(30,8,20,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, -r, r * 2, r * 2); }); } };
  if (kind === 'ginger') { // baked: brown at the edges, pricked with a fork, sprinkled with sugar
    cloud(60, 50, 170, 0.13, 0.5); for (let row = 0; row < 8; row++) for (let c = 0; c < 8; c++) { const x = (c + (row % 2 ? 0.75 : 0.25)) * (S / 8), y = (row + 0.5) * (S / 8); again(y, 20, () => { g.fillStyle = tone(0.55); g.beginPath(); g.ellipse(x, 0, 8, 7, 0, 0, 7); g.fill(); g.strokeStyle = tone(1.22); g.lineWidth = 3; g.beginPath(); g.arc(x, 1, 10, 0.3, 2.8); g.stroke(); }); }
    for (let k = 0; k < 1500; k++) { g.fillStyle = rnd() < 0.7 ? 'rgba(255,246,228,.75)' : tone(0.7); const r = 1.5 + rnd() * 2.6; g.fillRect(rnd() * S, rnd() * S, r, r); }
    g.strokeStyle = tone(0.62); g.lineWidth = 3; for (let k = 0; k < 14; k++) { let x = rnd() * S, y = rnd() * S; again(y, 200, () => { const keep = seed; g.beginPath(); g.moveTo(x, 0); let u = x, v = 0, a = rnd() * 6.3; for (let j = 0; j < 6; j++) { a += rnd() - 0.5; u += Math.cos(a) * 24; v += Math.sin(a) * 24; g.lineTo(u, v); } g.stroke(); seed = keep; }); }
  } else if (kind === 'cobble') { // rows of small rounded stones, some snow between them
    g.fillStyle = tone(0.5); g.fillRect(0, 0, S, S); const rows = 28, h = S / rows; for (let r = 0; r < rows; r++) for (let c = -1; c < 23; c++) { const w = S / 22, x = (c + (r % 2 ? 0.5 : 0)) * w + (rnd() - 0.5) * 6, y = r * h, k = 0.8 + rnd() * 0.42; g.fillStyle = tone(k, (rnd() - 0.5) * 0.2); g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 11); g.fill(); g.fillStyle = tone(Math.min(1.5, k + 0.24)); g.globalAlpha = 0.55; g.beginPath(); g.roundRect(x + 8, y + 6, w - 20, h * 0.3, 6); g.fill(); g.globalAlpha = 1; }
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(255,255,255,${0.12 + rnd() * 0.3})`; g.beginPath(); g.ellipse(rnd() * S, Math.round(rnd() * rows) * h, 6 + rnd() * 22, 2 + rnd() * 3, 0, 0, 7); g.fill(); } cloud(26, 70, 190, 0.12, 0.35);
  } else if (kind === 'piste') { // groomed snow: fine ridges all the way down, as the machine left them
    for (let x = 0; x < S; x += 16) { g.fillStyle = tone(1.3); g.fillRect(x, 0, 6, S); g.fillStyle = tone(0.88); g.fillRect(x + 9, 0, 5, S); } cloud(46, 60, 190, 0.09, 0.7);
    for (let k = 0; k < 900; k++) { g.fillStyle = rnd() < 0.7 ? 'rgba(255,255,255,.7)' : tone(0.8); g.fillRect(rnd() * S, rnd() * S, 2 + rnd() * 3, 2 + rnd() * 3); }
  } else { // big flat stones, or slabs of ice, with frost in the seams
    const icy = kind === 'ice', n = icy ? 6 : 7, cell = S / n, pts = Array.from({ length: n * n }, () => [rnd() * 0.72 + 0.14, rnd() * 0.72 + 0.14]), m = n + 2, PX = new Float32Array(m * m), PY = new Float32Array(m * m), WHO = new Uint8Array(m * m); for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) { const w = ((j + n) % n) * n + ((i + n) % n), o = (j + 1) * m + i + 1; PX[o] = (i + pts[w][0]) * cell; PY[o] = (j + pts[w][1]) * cell; WHO[o] = w; }
    const img = g.createImageData(S, S), D = img.data, flat = parseInt(tone(1).slice(1), 16), tones = pts.map(() => (icy ? 0.9 : 0.84) + rnd() * 0.3), lo = 2; // which stone is each dot on, and how near to its edge
    for (let y = 0; y < S; y += lo) for (let x = 0; x < S; x += lo) {
      const ci = Math.floor(x / cell), cj = Math.floor(y / cell), wx = x + Math.sin(x * 0.05 + Math.sin(y * 0.04) * 2) * 5; let a = 1e9, b = 1e9, who = 0; for (let j = cj; j <= cj + 2; j++) for (let o = j * m + ci; o <= j * m + ci + 2; o++) { const dx = PX[o] - wx, dy = PY[o] - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; who = WHO[o]; } else if (d < b) b = d; }
      const e = Math.sqrt(b) - Math.sqrt(a), seam = Math.max(0, 1 - e / (icy ? 7 : 11)), rim = Math.max(0, 1 - Math.abs(e - 20) / 12), k = tones[who] + rim * 0.07, f = icy ? [225, 242, 255] : [238, 240, 252];
      for (let v = 0; v < lo; v++) for (let u = 0; u < lo; u++) { const o = ((y + v) * S + x + u) * 4; for (let c = 0; c < 3; c++) D[o + c] = Math.min(255, ((flat >> (16 - c * 8)) & 255) * k * (1 - seam) + f[c] * (icy ? 0.9 : 0.72) * seam); D[o + 3] = 255; }
    }
    g.putImageData(img, 0, 0); cloud(40, 60, 180, 0.1, 0.55); g.lineCap = 'round'; for (let k = 0; k < (icy ? 90 : 40); k++) { const x = rnd() * S, y = rnd() * S, a = 1.2 + rnd() * 0.8, l = 20 + rnd() * 110; again(y, 140, () => { g.strokeStyle = `rgba(255,255,255,${icy ? 0.34 : 0.14})`; g.lineWidth = 1.5 + (l % 2); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + Math.cos(a) * l, Math.sin(a) * l); g.stroke(); }); }
  }
  // Where everyone drives: two pairs of dark tracks with a tread in them.
  for (const [mid, w, a] of [[-0.3, 0.5, 0.16], [-0.3 + 1.96 / (wide * 1.0) * 0.5, 0.5, 0.16], [0.16, 0.46, 0.11], [0.16 + 1.96 / (wide * 1.0) * 0.5, 0.46, 0.11]]) for (let y = 0; y < S; y += 8) { const x = S / 2 + mid * S * 0.5 * 1.0 + Math.sin((y / S) * 6.2832) * 14, half = (w * px) / 2; g.fillStyle = `rgba(25,8,18,${a})`; g.fillRect(x - half, y, half * 2, 8); if ((y / 8) % 3 === 0) { g.fillStyle = `rgba(25,8,18,${a * 0.8})`; g.fillRect(x - half, y, half * 0.8, 5); g.fillRect(x + half * 0.2, y + 4, half * 0.8, 5); } }
  // Icing down the middle: dabs from a piping bag.
  const line = '#' + new T.Color(dash).getHexString(); for (let k = 0; k < 2; k++) { const y0 = (k * S) / 2 + S * 0.07, L = S * 0.24; for (const [ox, oy, c, w] of [[5, 6, 'rgba(30,8,20,.35)', 34], [0, 0, line, 30], [-5, -4, 'rgba(255,255,255,.85)', 9]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); for (let y = 0; y <= L; y += 6) g[y ? 'lineTo' : 'moveTo'](S / 2 + ox + Math.sin(y * 0.16) * 5, y0 + oy + y); g.stroke(); } }
  // Snow blown in from the sides.
  for (let k = 0; k < 420; k++) { const side = rnd() < 0.5 ? 0 : 1, d = rnd() ** 2.6 * 1.5 * px, x = side ? S - d : d, y = rnd() * S, r = (0.06 + rnd() * 0.24) * px * (1 - d / (2 * px)); again(y, r, () => { g.fillStyle = `rgba(246,250,255,${0.25 + rnd() * 0.45})`; g.beginPath(); g.ellipse(x, 0, Math.max(1, r * 0.8), Math.max(1, r * 1.3), 0, 0, 7); g.fill(); }); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.ClampToEdgeWrapping; t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}
/** Clear ice with cracks and air in it. */
export function iceTexture() {
  const S = 512, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'); let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gr = g.createLinearGradient(0, 0, S, 0); for (const [a, c] of [[0, '#d9f3ff'], [0.12, '#8fd2f2'], [0.5, '#63b4e2'], [0.88, '#8fd2f2'], [1, '#d9f3ff']]) gr.addColorStop(a, c); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  for (let k = 0; k < 40; k++) { const x = rnd() * S, y = rnd() * S, r = 30 + rnd() * 80; for (const o of [-S, 0, S]) { const q = g.createRadialGradient(x, y + o, 0, x, y + o, r); q.addColorStop(0, rnd() < 0.5 ? 'rgba(255,255,255,.2)' : 'rgba(20,80,140,.22)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y + o - r, r * 2, r * 2); } }
  g.lineCap = 'round'; const crack = (x, y, a, l, w) => { g.lineWidth = w; g.strokeStyle = `rgba(240,252,255,${0.35 + rnd() * 0.5})`; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < l; k++) { a += (rnd() - 0.5) * 0.9; x += Math.cos(a) * 16; y += Math.sin(a) * 16; g.lineTo(x, y); if (w > 1.2 && rnd() < 0.3) { g.stroke(); crack(x, y, a + (rnd() < 0.5 ? 0.9 : -0.9), 4, w * 0.55); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); } } g.stroke(); }; for (let k = 0; k < 15; k++) crack(rnd() * S, rnd() * S, rnd() * 6.3, 12, 2.6);
  for (let k = 0; k < 90; k++) { g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(rnd() * S, rnd() * S, 1 + rnd() * 3, 0, 7); g.fill(); }
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t;
}

// ---------- the horizon ----------
/** Mountains and a line of firs all around, on a ring that moves along with the camera. */
export function makeHorizon(look) {
  const W = 4096, Hh = 384, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d'); let seed = 31; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, mix = (a, b, t) => '#' + new T.Color(a).lerp(new T.Color(b), t).getHexString();
  const low = look.low, sunX = ((Math.atan2(look.dir[0], -look.dir[2]) / 6.2832 + 1) % 1) * W;
  const range = (count, base, h0, h1, haze, cap) => {
    const list = Array.from({ length: count }, (_, k) => ({ x: ((k + rnd() * 0.8) / count) * W, h: h0 + rnd() * (h1 - h0), w: 0.85 + rnd() * 0.7 })).sort((a, b) => b.h - a.h);
    for (const { x, h, w } of list) for (const o of [-W, 0, W]) {
      const X = x + o, half = h * w * 1.5; if (X + half < 0 || X - half > W) continue; const keep = seed; seed = 1 + ((Math.round(x) * 7919) % 99991);
      const edge = (s) => { const e = []; for (let k = 0; k <= 9; k++) { const t = k / 9; e.push([X + s * half * t + (k && k < 9 ? (rnd() - 0.5) * half * 0.1 : 0), base - h * (1 - t) ** 1.18 + (k && k < 9 ? (rnd() - 0.5) * h * 0.09 : 0)]); } return e; }, l = edge(-1), r = edge(1), spine = []; for (let k = 0; k <= 7; k++) spine.push([X + (k ? (rnd() - 0.42) * half * 0.34 * (k / 7) : 0) , base - h * (1 - k / 7)]);
      const lit = ((sunX - X + W * 1.5) % W) - W / 2 > 0 ? 1 : -1, fill = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); g.fill(); };
      const bright = mix(mix(look.hill, '#ffffff', 0.2), low, haze), dull = mix(mix(look.hill, '#120a2a', 0.28), low, haze); fill(lit < 0 ? bright : dull, [...l, ...spine.slice().reverse()]); fill(lit > 0 ? bright : dull, [...r, ...spine.slice().reverse()]);
      if (cap) for (const [s, e] of [[-1, l], [1, r]]) { const n = 4, pts = e.slice(0, n), last = pts[n - 1], sp = spine[2], teeth = []; for (let k = 1; k < 6; k++) { const t = k / 6; teeth.push([last[0] + (sp[0] - last[0]) * t, last[1] + (sp[1] - last[1]) * t + (k % 2 ? 1 : -0.6) * h * 0.07]); } fill(mix(s === lit ? '#ffffff' : mix(look.snow, look.hill, 0.42), low, haze * 0.75), [...pts, ...teeth, sp, spine[1], spine[0]]); }
      seed = keep;
    }
  };
  range(26, 330, 120, 250, 0.62, true); range(34, 336, 70, 165, 0.38, true); range(60, 342, 28, 66, 0.3, false);
  for (let k = 0; k < 620; k++) { const x = rnd() * W, h = 9 + rnd() * 17, y = 346 + rnd() * 4; g.fillStyle = mix(mix(look.hill, '#0c2a2a', 0.5), low, 0.34 + rnd() * 0.16); g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + h * 0.32, y); g.lineTo(x - h * 0.32, y); g.fill(); }
  const f = g.createLinearGradient(0, 318, 0, 352); f.addColorStop(0, low + '00'); f.addColorStop(1, low); g.fillStyle = f; g.fillRect(0, 318, W, Hh - 318);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.anisotropy = 4; const R = 330, tall = (2 * Math.PI * R * Hh) / W, geo = new T.CylinderGeometry(R, R, tall, 48, 1, true); geo.translate(0, tall / 2 - (tall * (Hh - 346)) / Hh, 0); geo.scale(-1, 1, 1);
  const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); m.frustumCulled = false; m.renderOrder = -2; return m;
}
/** Marks that wheels leave behind: a long strip that keeps starting over. */
export class Skids {
  constructor(n = 420) {
    this.n = n; this.i = 0; const g = new T.BufferGeometry(), ix = []; this.p = new Float32Array(n * 12); this.c = new Float32Array(n * 16); for (let k = 0; k < n; k++) ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2);
    g.setAttribute('position', new T.BufferAttribute(this.p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(this.c, 4).setUsage(T.DynamicDrawUsage)); g.setIndex(ix);
    this.mesh = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1;
  }
  /** From (x, y, z) to (u, v, w): one print, `half` wide to each side. */
  add(x, y, z, u, v, w, half, color, a) {
    const k = this.i++ % this.n, l = Math.hypot(u - x, w - z) || 1, sx = (-(w - z) / l) * half, sz = ((u - x) / l) * half; this.p.set([x - sx, y, z - sz, x + sx, y, z + sz, u - sx, v, w - sz, u + sx, v, w + sz], k * 12); for (let q = 0; q < 4; q++) this.c.set([color.r, color.g, color.b, a], k * 16 + q * 4); this.fresh = true;
  }
  flush() { if (!this.fresh) return; this.fresh = false; this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true; }
  clear() { this.p.fill(0); this.i = 0; this.fresh = true; this.flush(); }
}
