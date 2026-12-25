// Tiles of ice that crack, the dark water under them, and the gingerbread people who had better not get wet.
// What stands around the lake is that of the golf course.
import * as T from '../../vendor/three.min.js';
import { bake, shared, hatOn } from '../models.js';
import { toy } from '../toys.js';
import '../toys/ice.js';
import { dice } from '../sky.js';
import { snowy } from '../scene.js';
import { A } from './sim.js';

const H = Math.PI / 2, THICK = 0.42, TALL = 0.62; // how thick a tile is; how big people are
export const GIFT = { cocoa: 0.86, feather: 0.95, frost: 0.8 };
/** The shape of a golf hole, round, so that the snow and all that stands around it can be made in the same way. */
export function pond(L, id) {
  const rnd = dice((id % 9973) + 5), n = 26, R = L.reach + 5.4, a0 = rnd() * 6, outline = Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, r = R * (1 + 0.05 * Math.sin(a * 3 + a0) + 0.03 * Math.sin(a * 5 + a0 * 2)); return [L.cx + Math.sin(a) * r, L.cz + Math.cos(a) * r]; }).reverse(), X = outline.map((p) => p[0]), Z = outline.map((p) => p[1]);
  const segs = outline.map(([ax, az], i) => { const [bx, bz] = outline[(i + 1) % n]; return { ax, az, bx, bz }; });
  return { id: 'ice' + (id % 5), name: L.name, sign: 'Thin Ice!', sky: ['day', 'dusk', 'night'][id % 3], R, edge: (a) => R * (1 + 0.05 * Math.sin(a * 3 + a0) + 0.03 * Math.sin(a * 5 + a0 * 2)), outline, segs, box: { x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }, tee: [L.cx, L.cz - R + 2], hole: [L.cx, L.cz + R - 3], movers: [], patches: [], gates: [], posts: [], blocks: [], pits: [], steps: [], ramps: [], mounds: [], pipes: [], loops: [], soft: false, edgy: false, flat: true };
}

// ---------- tiles ----------
let plate = null, cracks = null;
/** A hexagon with a soft edge, and icicles hanging from it. */
function hexagon() {
  if (plate) return plate; const pos = [], nor = [], col = [], idx = [], rings = [[0.8, 0, 1, [1, 1, 1]], [0.915, -0.035, 0.6, [0.93, 0.98, 1]], [0.965, -0.11, 0.05, [0.6, 0.85, 1]], [0.93, -0.3, -0.2, [0.42, 0.72, 0.95]], [0.74, -THICK, -0.7, [0.3, 0.58, 0.86]]], put = (x, y, z, nx, ny, nz, c) => { const l = Math.hypot(nx, ny, nz); pos.push(x, y, z); nor.push(nx / l, ny / l, nz / l); col.push(...c); return pos.length / 3 - 1; };
  const mid = put(0, 0, 0, 0, 1, 0, [1, 1, 1]), at = rings.map(([r, y, up, c]) => Array.from({ length: 6 }, (_, k) => { const a = (k * Math.PI) / 3, s = Math.sin(a), t = Math.cos(a); return put(s * r * A, y, t * r * A, s * (up === 1 ? 0.12 : 1), up === 1 ? 1 : up, t * (up === 1 ? 0.12 : 1), c); }));
  for (let k = 0; k < 6; k++) { const n = (k + 1) % 6; idx.push(mid, at[0][k], at[0][n]); for (let j = 0; j < rings.length - 1; j++) idx.push(at[j][k], at[j + 1][k], at[j][n], at[j][n], at[j + 1][k], at[j + 1][n]); }
  for (const [x, z, r, l] of [[0.42, 0.3, 0.13, 0.5], [-0.38, 0.36, 0.1, 0.34], [0.1, -0.52, 0.12, 0.62], [-0.3, -0.2, 0.15, 0.42]]) { const tip = put(x * A, -THICK - l, z * A, 0, -1, 0, [0.75, 0.92, 1]), b = Array.from({ length: 4 }, (_, k) => put(x * A + Math.sin(k * H) * r, -THICK + 0.05, z * A + Math.cos(k * H) * r, Math.sin(k * H), -0.2, Math.cos(k * H), [0.38, 0.66, 0.92])); for (let k = 0; k < 4; k++) idx.push(b[k], tip, b[(k + 1) % 4]); }
  plate = new T.BufferGeometry(); plate.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); plate.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); plate.setAttribute('color', new T.Float32BufferAttribute(col, 3)); plate.setIndex(idx); plate.userData.keep = true; return plate;
}
/** Red: where a crack runs. Green: when it gets there, dark for early. Blue: snow that the wind left on top. */
function crackle() {
  if (cracks) return cracks; const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d'), rnd = dice(21); g.fillStyle = '#00ff00'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
  const branch = (x, y, a, l, w, t) => { let px = x, py = y; const steps = Math.ceil(l / 9); for (let k = 0; k < steps; k++) { a += (rnd() - 0.5) * 0.75; const qx = px + Math.cos(a) * 9, qy = py + Math.sin(a) * 9, late = Math.min(1, t + (Math.hypot(qx - n / 2, qy - n / 2) / (n / 2)) * 0.62); g.strokeStyle = `rgb(255,${Math.round(late * 255)},0)`; g.lineWidth = Math.max(1.6, w * (1 - (k / steps) * 0.6)); g.beginPath(); g.moveTo(px, py); g.lineTo(qx, qy); g.stroke(); if (rnd() < 0.42 && w > 2.4) branch(qx, qy, a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.7), l * 0.45, w * 0.6, t + 0.12); px = qx; py = qy; } };
  for (let k = 0; k < 7; k++) branch(n / 2 + (rnd() - 0.5) * 14, n / 2 + (rnd() - 0.5) * 14, (k / 7) * 6.283 + rnd() * 0.5, 118, 6.5, 0.02);
  for (let k = 0; k < 12; k++) { const a = rnd() * 6.283, r = 40 + rnd() * 60; branch(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r, a + H + rnd(), 46, 3.4, 0.42); }
  g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 16; k++) { const x = rnd() * n, y = rnd() * n, r = 16 + rnd() * 34, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(0,0,255,${0.25 + rnd() * 0.5})`); q.addColorStop(1, 'rgba(0,0,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  cracks = new T.CanvasTexture(cv); cracks.colorSpace = T.NoColorSpace; cracks.anisotropy = 4; return cracks;
}
const LAYERS = [[0xf3faff, 0xffffff], [0x9fd8f7, 0xe6f7ff], [0x7da9ee, 0xd5e4ff]]; // the ice, and the snow on it: bluer the deeper you are
/** One layer of the lake. Every tile has its own `crack`, from 0 to 1. */
export function makeLayer(f, n, look) {
  const g = hexagon().clone(); g.setAttribute('crack', new T.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(T.DynamicDrawUsage)); g.setAttribute('seed', new T.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, k) => (k * 0.618) % 1), 1));
  const m = new T.MeshStandardMaterial({ color: LAYERS[f][0], vertexColors: true, roughness: 0.34, metalness: 0, transparent: true, envMapIntensity: 0.7, emissive: 0x9fd0ff, emissiveIntensity: look.stars ? 0.16 : 0.05 }), pow = { value: new T.Color(LAYERS[f][1]) };
  m.onBeforeCompile = (s) => {
    s.uniforms.cracks = { value: crackle() }; s.uniforms.powder = pow;
    s.vertexShader = 'attribute float crack,seed;varying vec3 vT;varying vec2 vK;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=position;vK=vec2(crack,seed);');
    s.fragmentShader = 'varying vec3 vT;varying vec2 vK;uniform sampler2D cracks;uniform vec3 powder;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float up=smoothstep(-.07,-.01,vT.y),k=vK.x;vec4 ink=texture2D(cracks,vT.xz/${(2 * A).toFixed(3)}+.5);
      diffuseColor.rgb=mix(diffuseColor.rgb,powder,up*clamp(ink.b*1.3+vK.y*.25,0.,1.)*(1.-k));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.52,.86),up*k*.62);
      float line=ink.r*step(.001,k)*smoothstep(ink.g-.03,ink.g+.1,k*1.25);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01,.06,.17),up*line*.92);`);
  };
  m.customProgramCacheKey = () => 'thin'; const o = new T.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(T.DynamicDrawUsage); o.frustumCulled = false; o.receiveShadow = o.castShadow = true; o.renderOrder = 1 - f * 0.1; return o; // the lowest first: what is above lies over it
}

// ---------- water ----------
/** Dark, cold and full of rings where somebody has just fallen in. spots: [x, z, seconds since] of the last eight. */
export function makeWater(C, L, look) {
  const day = look.sunI > 2.85, deep = new T.Color(look.stars ? 0x071d38 : day ? 0x0e4a6e : 0x173a5c), sky = new T.Color(look.stars ? 0x35598c : day ? 0x9fd3ee : 0xc78f8f), spots = Array.from({ length: 8 }, () => new T.Vector3(0, 0, 99));
  const m = new T.ShaderMaterial({ uniforms: { t: { value: 0 }, deep: { value: deep }, sky: { value: sky }, spots: { value: spots }, mid: { value: new T.Vector3(L.cx, L.cz, L.reach) } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `
    varying vec3 vW;uniform float t;uniform vec3 deep,sky,mid;uniform vec3 spots[8];
    float wave(vec2 p){float a=0.;a+=sin(p.x*1.9+p.y*.7+t*.9+sin(p.y*1.3+t*.4)*1.2);a+=sin(p.y*2.3-p.x*.9-t*.8+sin(p.x*1.7-t*.3)*1.4);a+=.5*sin(p.x*4.3-p.y*3.1+t*1.3+sin(p.y*2.9)*1.1);a+=.4*sin(p.y*5.3+p.x*3.7-t*1.1+sin(p.x*4.1)*.9);return a*.5;}
    void main(){vec2 p=vW.xz;float e=.1,h=wave(p),foam=0.;vec2 n=vec2(wave(p+vec2(e,0.))-h,wave(p+vec2(0.,e))-h)/e*.034;
      for(int k=0;k<8;k++){vec3 s=spots[k];if(s.z<4.){vec2 d=p-s.xy;float r=length(d),f=(r-s.z*2.6)*3.4,a=exp(-f*f*1.6)*(1.-s.z/4.)/(1.+r*.35);n+=normalize(d+.001)*cos(f*1.6)*a*.9;foam+=a*.34+smoothstep(.9,.1,r)*max(0.,1.-s.z*1.4)*.6;}}
      vec3 v=normalize(cameraPosition-vW),nn=normalize(vec3(-n.x,1.,-n.y));float f=.05+.95*pow(1.-max(0.,dot(v,nn)),3.2),shade=1.-.5*smoothstep(mid.z+1.5,mid.z-3.,distance(p,mid.xy));
      vec3 c=mix(deep*(1.+h*.16),sky,clamp(f*1.25,0.,.85))*shade;float g=smoothstep(1.02,1.5,h)*smoothstep(26.,8.,distance(vW,cameraPosition)*.6);c+=sky*g*.34*shade;c=mix(c,vec3(.78,.93,1.),clamp(foam,0.,.75));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new T.Mesh(new T.CircleGeometry(C.R + 3, 40).rotateX(-H), m); o.position.set(L.cx, -0.04, L.cz); return { o, spots, t: m.uniforms.t };
}

/** A bank of snow all around the water, so that the shore is round and soft. */
export function makeShore(C, L, look) {
  const n = 72, rows = [[-1.5, -0.35, 0.72], [-0.95, 0.02, 0.86], [-0.5, 0.26, 0.98], [0.3, 0.42, 1], [1.3, 0.34, 1], [2.6, 0.02, 1]], pos = [], col = [], idx = []; for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI * 2, r = C.edge(a); rows.forEach(([d, y, c], j) => { const w = 0.12 * Math.sin(a * 17 + j) + 0.1 * Math.sin(a * 29 + j * 2); pos.push(L.cx + Math.sin(a) * (r + d + w), y + (j > 1 && j < 5 ? w * 0.5 : 0), L.cz + Math.cos(a) * (r + d + w)); col.push(c * 0.98, c, c); }); }
  const m = rows.length; for (let k = 0; k < n; k++) for (let j = 0; j < m - 1; j++) { const a = k * m + j, b = a + m; idx.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new T.Mesh(g, snowy({ color: look.white || 0xf4f9ff, emissive: 0xdfeaff, emissiveIntensity: look.snow, side: T.DoubleSide }, 7)); o.receiveShadow = true; return o;
}

// ---------- people ----------
/** A gingerbread person in somebody's colour. It looks to -z, as all toys do. */
export function makeCookie(ink, hat = -1) {
  const root = new T.Group(), tilt = new T.Group(), head = new T.Group(), part = (name, to, paint) => { const m = new T.Mesh(toy(name, paint), shared); m.castShadow = name === 'cookie-body' || name === 'cookie-head'; to.add(m); return m; };
  root.add(tilt); part('cookie-body', tilt, ink).position.y = 0.34; head.position.y = 0.94; part('cookie-head', head); tilt.add(head); if (hat >= 0) { const h = new T.Mesh(bake(hatOn(hat, 0, 0, 0)), shared); h.scale.setScalar(0.43); h.position.y = 0.64; head.add(h); }
  const arms = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(s * 0.29, 0.82, 0); const m = part('cookie-arm', g); if (s < 0) m.scale.x = -1; tilt.add(g); return g; }), legs = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(s * 0.15, 0.4, 0); part('cookie-leg', g); tilt.add(g); return g; });
  const ring = part('duck-ring', tilt, ink); ring.visible = false; ring.position.y = 0.42; root.scale.setScalar(TALL); return { root, tilt, head, arms, legs, ring };
}
/** How it holds itself. step: how far it has walked. v: how fast, 0 to 1. air: 0 on the ice, 1 in the air. fall: how much it panics. swim: in the rubber ring. */
export function pose(k, { step = 0, v = 0, air = 0, fall = 0, swim = 0, joy = 0, t = 0, look = 0 }) {
  const sw = Math.sin(step) * v * (1 - air), up = Math.max(joy, fall), flap = Math.sin(t * 31) * fall + Math.sin(t * 13) * joy * 0.5;
  k.tilt.rotation.set(-0.2 * v * (1 - air) + air * 0.12 - fall * 0.15, 0, Math.cos(step) * 0.07 * v * (1 - air) + (swim ? Math.sin(t * 1.7) * 0.07 : 0)); k.tilt.position.y = Math.abs(Math.cos(step)) * 0.09 * v * (1 - air) - swim * 0.52; k.head.rotation.set(fall * -0.25 + swim * 0.05, look, Math.sin(step) * 0.05 * v);
  k.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.set(s * sw * 1.15 + swim * -0.5, 0, s * (0.3 + air * 0.9 * (1 - up) + up * 2.2 + flap * 0.45 + swim * 0.75 * (1 - joy))); });
  k.legs.forEach((l, i) => { const s = i ? 1 : -1; l.rotation.set(-s * sw * 1.05 + (air && !swim ? (i ? 0.5 : -0.75) * (1 - fall) + Math.sin(t * 27 + i * Math.PI) * 0.9 * fall : 0), 0, s * 0.04); }); k.ring.visible = swim > 0;
}
/** Something nice on the ice, with a glow around it. */
export function makeGift(kind) {
  const root = new T.Group(), m = new T.Mesh(toy(kind), shared), glow = new T.Mesh(new T.RingGeometry(0.62, 0.8, 32).rotateX(-H), new T.MeshBasicMaterial({ color: { cocoa: 0xff8a4a, feather: 0xffe27a, frost: 0x7fe6ff }[kind], transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false })); m.castShadow = true; m.scale.setScalar(GIFT[kind]); glow.position.y = 0.03; glow.renderOrder = 3; root.add(m, glow); return { root, m, glow };
}
export const makeRing = (r0, r1, color, opacity = 0.9) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 40).rotateX(-H), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })); m.renderOrder = 3; m.visible = false; return m; };
