// What you see of the chimney drop: the sky, the village, the sleighs and whatever else is up there.
// The toys come out of art/drop.py. Houses look towards +z, whatever flies towards -z; here it is all turned the right way.
import * as T from '../../vendor/three.min.js';
import { bake, shared, hatOn, toyMaterial } from '../models.js';
import { toy } from '../toys.js';
import '../toys/drop.js';
import { dice, haze } from '../sky.js';
import { snowy, C } from '../scene.js';
import { goose } from './sim.js';

const H = Math.PI / 2;
/** Every flight has an evening of its own. air: up high, down at the horizon; hill: near and far. aurora: how much of it. */
export const LOOKS = [
  { name: 'blue hour', sun: 0xd6cdfb, sunI: 2.1, dir: [-17, 38, 27], sky: 0xa9b4f2, ground: 0x6a5f92, hemi: 1.25, glow: ['#ffd23f', '#ff9d6b', '#ff8fc0', '#8fc7ff'], high: '#101a4d', mid: '#3a3f93', low: '#c27bb0', far: '#5a5aa6', near: '#363f86', aurora: 0.12, moon: [0.74, 0.8, 0.105], snow: 0xc4cbf4, road: 0x9da6dc },
  { name: 'moonlight', sun: 0xbccfff, sunI: 2.0, dir: [-17, 40, 27], sky: 0x9fb4f6, ground: 0x4a4f86, hemi: 1.15, glow: ['#ffd23f', '#ff6b6b', '#6be3a8', '#8fc7ff'], high: '#060b2c', mid: '#142060', low: '#4a64b4', far: '#33488f', near: '#1d2b66', aurora: 0.42, moon: [0.7, 0.78, 0.13], snow: 0xb4c6f2, road: 0x8b9fd6 },
  { name: 'northern lights', sun: 0xb6e2f2, sunI: 1.9, dir: [-17, 40, 27], sky: 0x95d0e6, ground: 0x3f4a80, hemi: 1.15, glow: ['#ffd23f', '#7dffc8', '#b48bff', '#8fc7ff'], high: '#070a2a', mid: '#10275c', low: '#2f7f9c', far: '#2a5c86', near: '#1a3164', aurora: 1, moon: [0.76, 0.84, 0.085], snow: 0xaed0ec, road: 0x86a8d0 },
];
/** What the walls are painted with. */
const WALLS = [0xb23c36, 0xd79a38, 0x3c8c86, 0x4a72b4, 0xc7667c, 0xe6cfa4, 0x5a8f5c, 0x8457a0];

// ---------- the sky ----------
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t; };
function stars() { const rnd = dice(5), t = canvas(512, 512, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512); for (let k = 0; k < 190; k++) { const r = 0.6 + rnd() * rnd() * 1.7, x = rnd() * 512, y = rnd() * 512; g.globalAlpha = 0.3 + rnd() * 0.7; g.fillStyle = rnd() < 0.75 ? '#fff' : rnd() < 0.5 ? '#ffe1b0' : '#b9d2ff'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); if (r > 1.75) { g.globalAlpha *= 0.35; g.fillRect(x - 6, y - 0.4, 12, 0.8); g.fillRect(x - 0.4, y - 6, 0.8, 12); } } }); t.wrapS = t.wrapT = T.RepeatWrapping; return t; }
function moon() {
  const rnd = dice(9); return canvas(512, 512, (g) => {
    const q = g.createRadialGradient(256, 256, 96, 256, 256, 256); q.addColorStop(0, 'rgba(255,240,205,.62)'); q.addColorStop(0.16, 'rgba(236,226,255,.3)'); q.addColorStop(0.5, 'rgba(190,200,255,.1)'); q.addColorStop(1, 'rgba(190,200,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 512);
    g.save(); g.beginPath(); g.arc(256, 256, 118, 0, 7); g.clip(); const d = g.createRadialGradient(215, 205, 20, 256, 256, 128); d.addColorStop(0, '#fffdf2'); d.addColorStop(0.7, '#fdf0cf'); d.addColorStop(1, '#e8d3a8'); g.fillStyle = d; g.fillRect(130, 130, 252, 252);
    for (const [x, y, w, h, a] of [[214, 212, 34, 26, 0.3], [262, 196, 26, 20, 0.24], [236, 258, 42, 30, 0.26], [300, 240, 22, 30, 0.2], [286, 306, 36, 20, 0.18], [204, 296, 18, 14, 0.16]]) { g.globalAlpha = a; g.fillStyle = '#b79a72'; g.beginPath(); g.ellipse(x, y, w, h, rnd() * 3, 0, 7); g.fill(); }
    for (let k = 0; k < 26; k++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * 108, x = 256 + Math.cos(a) * r, y = 256 + Math.sin(a) * r, s = 2 + rnd() * rnd() * 11; g.globalAlpha = 0.3; g.fillStyle = '#c9ad80'; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.globalAlpha = 0.55; g.strokeStyle = '#fffbe8'; g.lineWidth = 1.3; g.beginPath(); g.arc(x + 0.6, y + 0.6, s, 0.2, 2.6); g.stroke(); } g.restore();
  });
}
/** Mountains far away, and below them hills with woods and here and there a light on. They pass by slowly: they are a picture that comes round again. */
function ranges() {
  const rnd = dice(31), W = 2048; const t = canvas(W, 512, (g) => {
    const wrap = (f) => { for (const o of [-W, 0, W]) { g.save(); g.translate(o, 0); f(); g.restore(); } };
    // red: snow in the moonlight, green: how solid, blue: windows. The shader gives them their colours.
    for (let k = 0; k < 13; k++) { const x = ((k + rnd() * 0.6) / 13) * W, h = 110 + rnd() * 120, w = h * (1.1 + rnd() * 0.5), z = [rnd(), rnd(), rnd(), rnd()]; wrap(() => { g.fillStyle = 'rgb(40,255,0)'; g.beginPath(); g.moveTo(x - w, 256); g.lineTo(x - w * 0.42, 256 - h * 0.55); g.lineTo(x, 256 - h); g.lineTo(x + w * 0.38, 256 - h * 0.5); g.lineTo(x + w, 256); g.fill(); g.fillStyle = 'rgb(215,255,0)'; g.beginPath(); g.moveTo(x, 256 - h); z.forEach((q, j) => g.lineTo(x + (q - 0.62) * w * 0.3 * (1 + j * 0.3), 256 - h * (0.78 - j * 0.2))); g.lineTo(x - w * 0.8, 256 - h * 0.16); g.lineTo(x - w * 0.42, 256 - h * 0.55); g.fill(); }); }
    const hill = (x) => 128 + 34 * Math.sin((x / W) * 6.2832 * 3 + 1) + 22 * Math.sin((x / W) * 6.2832 * 7 + 2); g.fillStyle = 'rgb(120,255,0)'; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= W; x += 8) g.lineTo(x, 256 + hill(x)); g.lineTo(W, 512); g.fill();
    for (let k = 0; k < 900; k++) { const x = rnd() * W, d = rnd(), y = 256 + hill(x) + d * d * 120, h = 9 + d * 15; if (Math.sin(x * 0.012) + Math.sin(x * 0.031) < -0.4 && d > 0.12) continue; g.fillStyle = `rgb(${14 + Math.floor(rnd() * 26)},255,0)`; wrap(() => { g.beginPath(); g.moveTo(x - h * 0.34, y); g.lineTo(x, y - h); g.lineTo(x + h * 0.34, y); g.fill(); }); }
    for (let k = 0; k < 46; k++) { const x = rnd() * W, y = 256 + hill(x) + 18 + rnd() * 80; g.fillStyle = 'rgb(120,255,255)'; g.fillRect(x, y, 2.6, 2.6); if (rnd() < 0.5) g.fillRect(x + 5, y, 2.6, 2.6); }
  }); t.wrapS = T.RepeatWrapping; return t;
}
let art = null;
/** Always the same way we look, so the sky can be a picture that stays in its place; only the mountains drift by, and the northern lights wave. */
export function makeSky() {
  art = art || { stars: stars(), moon: moon(), ranges: ranges() }; const u = { t: { value: 0 }, size: { value: new T.Vector2(1, 1) }, edge: { value: 0.4 }, px: { value: 0 }, high: { value: C(0) }, mid: { value: C(0) }, low: { value: C(0) }, far: { value: C(0) }, near: { value: C(0) }, aurora: { value: 0 }, moon: { value: new T.Vector3() }, stars: { value: art.stars }, disc: { value: art.moon }, ranges: { value: art.ranges } };
  const o = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `varying vec2 vU;uniform float t,edge,px,aurora;uniform vec2 size;uniform vec3 high,mid,low,far,near,moon;uniform sampler2D stars,disc,ranges;
      float band(vec2 p,float k,float s){float c=.36+.13*sin(p.x*1.7+t*.05*s+k)+.05*sin(p.x*4.3-t*.09+k*2.);float d=p.y-c;float ray=.62+.38*sin(p.x*26.+sin(p.x*5.+t*.2)*3.+t*.5*s+k*4.);return smoothstep(-.03,.02,d)*exp(-max(d,0.)*(5.2-2.*ray))*ray*(.55+.45*sin(p.x*2.6-t*.11*s+k));}
      void main(){float s=min(size.x,size.y);vec2 p=vec2(vU.x*size.x/s,(vU.y-edge)*size.y/s);float h=clamp(p.y*.95,0.,1.);
        vec3 c=mix(low,mid,smoothstep(0.,.42,h));c=mix(c,high,smoothstep(.3,1.05,h));
        vec3 st=texture2D(stars,vU*size/420.).rgb;c+=st*smoothstep(.04,.4,h)*(.7+.3*sin(t*2.+vU.x*90.+vU.y*70.));
        if(aurora>0.){float a=band(p,0.,1.),b=band(p*vec2(.8,.9)+vec2(.4,-.09),2.3,-.8);c+=aurora*(a*mix(vec3(.1,.95,.55),vec3(.55,.25,.95),smoothstep(.3,.85,p.y))+b*vec3(.12,.6,.75)*.7)*.62;}
        float side=step(size.y,size.x);vec2 at=mix(vec2(moon.x,edge+(1.-edge)*moon.y*.62),vec2(.845,.8),side),q0=vec2(p.x,p.y*(1.+.75*side));vec2 m=(vU-at)*size/s/(moon.z*4.33)+.5;if(m.x>0.&&m.x<1.&&m.y>0.&&m.y<1.){vec4 d=texture2D(disc,m);c=c*(1.-d.a)+d.rgb*d.a*1.02;}
        float w=size.y/s;vec4 r=texture2D(ranges,vec2(p.x*.42+px*.00055,.5+q0.y*1.7));if(p.y>-.004)c=mix(c,mix(far,low+vec3(.12),r.r*.72),step(.3,r.g)*.94*(1.-smoothstep(.27,.288,q0.y)));
        vec4 q=texture2D(ranges,vec2(p.x*.62+px*.0016,.02+(q0.y+.12)*1.9));if(q0.y<.125&&q.g>.3){c=mix(near,low,q.r*.55);c+=q.b*vec3(1.,.72,.3);}
        c=mix(c,low,.55*exp(-abs(p.y)*9.));gl_FragColor=vec4(c,1.);}` })); o.frustumCulled = false; o.renderOrder = -9; void H;
  return { o, u, set(l) { const raw = (k, v) => k.value.setStyle(v, T.LinearSRGBColorSpace); raw(u.high, l.high); raw(u.mid, l.mid); raw(u.low, l.low); raw(u.far, l.far); raw(u.near, l.near); u.aurora.value = l.aurora; u.moon.value.set(...l.moon); } };
}

// ---------- lights that only shine ----------
/** Everything that glows and has no body, in one go. Fill it every frame: at, wide, high, colour, strength. kind: 0 a halo, 1 a beam that goes up, 2 a pool of light on the snow, 3 a dot, 4 a ring lying down. */
export function makeGlows(n = 110) {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); const buf = (k, name) => { const a = new T.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; }, at = buf(4, 'at'), size = buf(2, 'size'), ink = buf(3, 'ink');
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: 'attribute vec4 at;attribute vec2 size;attribute vec3 ink;varying vec3 vI;varying vec3 vP;void main(){vI=ink;vP=vec3(position.xy,at.w);vec4 m;if(at.w>1.5&&at.w<2.5||at.w>3.5)m=viewMatrix*vec4(at.xyz+vec3(position.x*size.x,0.,-position.y*size.y),1.);else{m=viewMatrix*vec4(at.xyz,1.);m.xy+=at.w>.5&&at.w<1.5?vec2(position.x*size.x,(position.y+1.)*.5*size.y):position.xy*size;if(at.w<.5)m.xyz*=1.-1.2/max(2.,-m.z);}gl_Position=projectionMatrix*m;}',
    fragmentShader: 'varying vec3 vI;varying vec3 vP;void main(){float d=length(vP.xy),a;if(vP.z>.5&&vP.z<1.5){float y=vP.y*.5+.5;a=pow(max(0.,1.-abs(vP.x)/(.45+.55*y)),1.6)*(1.-y)*(1.-y)*smoothstep(0.,.03,y);}else if(vP.z>3.5)a=smoothstep(.16,.05,abs(d-.8));else if(vP.z>2.5)a=smoothstep(1.,.55,d);else{a=max(0.,1.-d);a*=a;}gl_FragColor=vec4(vI*a,1.);}' }));
  o.frustumCulled = false; o.renderOrder = 3; g.instanceCount = 0; const c = new T.Color(); let k = 0;
  return { o, begin() { k = 0; }, add(kind, x, y, z, w, h, hex, a) { if (k >= n || a <= 0) return; at.setXYZW(k, x, y, z, kind); size.setXY(k, w, h); c.set(hex); ink.setXYZ(k++, c.r * a, c.g * a, c.b * a); }, end() { g.instanceCount = k; at.needsUpdate = size.needsUpdate = ink.needsUpdate = true; } };
}
/** The dust behind every sleigh: ribbons of light. */
export function makeRibbons(n, len = 22) {
  const N = n * len * 2, g = new T.BufferGeometry(), pos = new Float32Array(N * 3), ink = new Float32Array(N * 4), idx = []; for (let s = 0; s < n; s++) for (let k = 0; k < len - 1; k++) { const a = (s * len + k) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setIndex(idx); const P = new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage), K = new T.BufferAttribute(ink, 4).setUsage(T.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('ink', K); const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, vertexShader: 'attribute vec4 ink;varying vec4 vI;void main(){vI=ink;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec4 vI;void main(){float a=1.-abs(vI.w);gl_FragColor=vec4(vI.rgb*a*a*(1.+a*.7),1.);}' }));
  o.frustumCulled = false; o.renderOrder = 3; const c = new T.Color();
  return { o, len, /** line: [x, y] from new to old. */ put(s, line, m, z, hex, wide, a) { c.set(hex); for (let k = 0; k < len; k++) { const j = Math.min(k, m - 1), f = 1 - k / (len - 1), w = wide * (0.3 + 1.1 * Math.sin(Math.PI * Math.sqrt(k / (len - 1)))), i = (s * len + k) * 2, x = m ? line[j * 2] : 0, y = m ? line[j * 2 + 1] + Math.sin(x * 1.25 + s * 2) * 0.2 * Math.min(1, k / 6) : -99, e = f * f * a * Math.min(1, k * 0.4 + 0.15) * (m > 1 ? 1 : 0); pos[i * 3] = pos[i * 3 + 3] = x; pos[i * 3 + 1] = y - w; pos[i * 3 + 4] = y + w; pos[i * 3 + 2] = pos[i * 3 + 5] = z; for (let q = 0; q < 2; q++) { const b = (i + q) * 4; ink[b] = c.r * e; ink[b + 1] = c.g * e; ink[b + 2] = c.b * e; ink[b + 3] = q ? 1 : -1; } } }, done() { P.needsUpdate = K.needsUpdate = true; } };
}

// ---------- things with legs and wings ----------
/** Several toys in one, of which some parts move: [part for bake(), [kind, phase, along, high]?]. kind: 1 a leg, 2 a wing, 3 hangs and swings, 4 a head, 5 an arm. */
function limbs(parts) {
  const pos = [], nor = [], col = [], surf = [], limb = [], idx = []; for (const [part, l] of parts) { const g = bake([part]), at = pos.length / 3, n = g.attributes.position.count, f = g.userData.far, end = f ? f[0] : g.index.count; for (const [to, k] of [[pos, 'position'], [nor, 'normal'], [col, 'color'], [surf, 'surf']]) { const a = g.attributes[k].array; for (let i = 0; i < a.length; i++) to.push(a[i]); } for (let i = 0; i < n; i++) limb.push(...(l || [0, 0, 0, 0])); for (let i = 0; i < end; i++) idx.push(at + g.index.array[i]); g.dispose(); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setAttribute('surf', new T.BufferAttribute(new Uint8Array(surf), 4, true)); g.setAttribute('limb', new T.Float32BufferAttribute(limb, 4)); g.setIndex(idx); return g;
}
const MOVE = `attribute vec4 limb;uniform float run,swing,cheer,nod;
void limbed(inout vec3 p,inout vec3 n){if(limb.x<.5)return;float a=0.,k=0.;if(limb.x<1.5){a=sin(run+limb.y)*.92+.12;k=max(0.,sin(run+limb.y+2.1))*1.25;}else if(limb.x<2.5){a=sin(run+limb.y)*.72+.12;a*=p.x<0.?-1.:1.;float c=cos(a),s=sin(a);p.xy=vec2(c*p.x-s*(p.y-limb.w),s*p.x+c*(p.y-limb.w)+limb.w);n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);return;}else if(limb.x<3.5)a=swing;else if(limb.x<4.5)a=nod;else a=cheer*(2.5+limb.y*.4)+.25;
 vec2 q=p.zy-limb.zw,m=n.zy;if(limb.x<1.5&&q.y<-.27){float c=cos(k),s=sin(k);q.y+=.27;q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);q.y-=.27;m=vec2(c*m.x-s*m.y,s*m.x+c*m.y);}
 float c=cos(a),s=sin(a);p.zy=vec2(c*q.x+s*q.y,-s*q.x+c*q.y)+limb.zw;n.zy=vec2(c*m.x+s*m.y,-s*m.x+c*m.y);}
`;
function lively(ghost = 1) {
  const m = toyMaterial(), was = m.onBeforeCompile, u = { run: { value: 0 }, swing: { value: 0 }, cheer: { value: 0 }, nod: { value: 0 } }; m.onBeforeCompile = (s) => { was(s); Object.assign(s.uniforms, u); s.vertexShader = MOVE + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 lp=position,ln=objectNormal;limbed(lp,ln);objectNormal=ln;').replace('#include <begin_vertex>', 'vec3 transformed=lp;'); }; m.customProgramCacheKey = () => 'dr-limb'; if (ghost < 1) { m.transparent = true; m.opacity = ghost; } return { m, u };
}
/** A sleigh with two reindeer, in somebody's colour and with their hat. Its root goes where the sim says; nose to +x. */
export function makeSleigh(ink, hat, ghost) {
  const parts = [[['dr-sleigh', ink]], [['dr-lantern', ink, [0.36, 1.12, 1.74]], [3, 0, 1.74, 1.12]], [[new T.CylinderGeometry(0.022, 0.03, 1.0, 5), 0xd99a35, [0.36, 0.66, 1.74]]], [['dr-sack', ink, [0, -0.02, 1.52], [0, 0.3, 0], 0.92]], [['dr-head', ink, [0, 0.62, 0.72], [0, -0.72, 0]], [4, 0, 0.72, 0.6]], [[...hatOn(hat, 0, 0, 0)[0].slice(0, 2), [0, 0.62 + 0.55, 0.72], [0, -0.72, 0], 0.6], [4, 0, 0.72, 0.6]], [['dr-arm', ink, [0.3, 0.46, 0.76]], [5, 1, 0.76, 0.46]], [['dr-arm', ink, [-0.3, 0.46, 0.76]], [5, 0, 0.76, 0.46]]];
  [[-0.34, -1.02, 'dr-deer', 0], [0.34, -1.2, 'dr-deer', 1.1]].forEach(([x, z, name, w]) => { const y = -0.86, hip = y + 0.6; parts.push([[name, ink, [x, y, z]]]); for (const [lx, lz, p] of [[-0.13, -0.24, 0], [0.13, -0.24, 0.55], [-0.13, 0.26, 3.3], [0.13, 0.26, 3.85]]) parts.push([['dr-leg', ink, [x + lx, hip, z + lz], [0, 0, 0], 0.94], [1, p + w, z + lz, hip]]); });
  parts.push([[new T.SphereGeometry(0.095, 9, 7), 0xff3a28, [0.34, 0.248, -2.09]]]); // you know who
  const { m, u } = lively(ghost), root = new T.Group(), body = new T.Group(), mesh = new T.Mesh(limbs(parts), m); mesh.rotation.y = -H; mesh.castShadow = !(ghost < 1); mesh.receiveShadow = true; mesh.frustumCulled = false; body.add(mesh); root.add(body); return { root, body, mesh, u };
}
const BIRDS = {};
export function makeBird(kind, n = 1) {
  const parts = []; for (let k = 0; k < n; k++) { const [x, y] = kind === 'goose' ? goose(k) : [0, 0], z = kind === 'goose' ? (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.5 : 0, s = kind === 'goose' ? 1.15 : 1.2, high = y + 0.08; parts.push([['dr-' + kind, null, [z, y, x], [0, 0, 0], s]]); for (const w of [1, -1]) parts.push([[`dr-${kind}wing`, null, [0, high, x], [0, w > 0 ? 0 : Math.PI, 0], s], [2, k * 1.3, z, high]]); } void BIRDS;
  const { m, u } = lively(), mesh = new T.Mesh(limbs(parts), m); mesh.rotation.y = H; mesh.castShadow = true; mesh.frustumCulled = false; const root = new T.Group(); root.add(mesh); return { root, u }; // they come towards us, nose to -x
}

// ---------- the street ----------
const cache = new Map(), kept = (key, make) => { let g = cache.get(key); if (!g) { g = make(); g.userData.keep = true; cache.set(key, g); } return g; };
/** A house has its lights on as soon as somebody has thought of it. on: how much, 0 to 1. */
function lamps() { const m = toyMaterial(), was = m.onBeforeCompile, u = { on: { value: 0 }, t: { value: 0 } }; m.onBeforeCompile = (s) => { was(s); Object.assign(s.uniforms, u); s.vertexShader = 'varying float vX;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvX=position.x+position.y*.7;'); s.fragmentShader = 'varying float vX;uniform float on,t;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif(vSurf.z>.97)diffuseColor.rgb*=.06+on*.94;else if(vSurf.z>.9)diffuseColor.rgb*=mix(vec3(.2,.2,.42),vec3(1.),on);else if(vSurf.z>.4)diffuseColor.rgb*=.42+on*.58;').replace('diffuseColor.rgb*vSurf.z*1.6', 'diffuseColor.rgb*(vSurf.z>.97?on*2.2:vSurf.z>.9?.1+on*1.9:vSurf.z>.4?.12+on*(1.5+1.3*sin(t*5.+floor(vX*2.4)*2.1)):vSurf.z*1.6)'); }; m.customProgramCacheKey = () => 'dr-house'; return { m, u }; }
export function makeHouse(h) {
  const root = new T.Group(), { m, u } = lamps(), tint = h.tint; if (h.k === 'tree') { const g = kept('tree', () => bake([['xmas', null, [0, 0, 0], [0, 0.4, 0], 1.88], [new T.CylinderGeometry(2.2, 2.8, 0.5, 18), 0xeaf2ff, [0, 0, 0]]])); const o = new T.Mesh(g, m); o.receiveShadow = true; root.add(o); }
  else { const o = new T.Mesh(kept(h.k + tint, () => toy('dr-' + h.k, WALLS[tint])), m); o.receiveShadow = true; if (h.flip) o.scale.x = -1; root.add(o); }
  if (h.k === 'grump') { const s = new T.Mesh(kept('no', () => toy('dr-no')), shared); s.position.set(h.flip ? -0.2 : 0.2, 5.75, 1.74); s.rotation.z = -0.12; root.add(s); }
  if (h.k === 'mill') { root.position.z = -2.15; const s = new T.Mesh(kept('sails', () => toy('dr-sails')), m); s.position.set(0, 7.4, 2.15); s.castShadow = true; root.add(s); root.userData.sails = s; } root.position.x = h.x; return { h, root, u, lit: 0, hop: 0, done: false };
}
/** Simple bodies that throw the shadows of the houses, so that the real ones need not. */
export function makeShades(S) {
  const pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (const h of S.houses) { const l = [[h.roof[0][0], 0], ...h.roof, [h.roof[h.roof.length - 1][0], 0]], d = h.k === 'mill' ? -0.6 : 1.7, b = h.k === 'mill' ? -3.6 : -1.7; for (let i = 1; i < l.length; i++) quad([l[i - 1][0], l[i - 1][1] - 0.3, d], [l[i][0], l[i][1] - 0.3, d], [l[i][0], l[i][1] - 0.3, b], [l[i - 1][0], l[i - 1][1] - 0.3, b]); for (let i = 2; i < l.length - 1; i++) for (const z of [d, b]) pos.push(l[0][0], 0, z, l[i - 1][0], l[i - 1][1] - 0.3, z, l[i][0], l[i][1] - 0.3, z); }
  for (const p of S.pots) { const w = p.w + 0.2; for (const [x0, z0, x1, z1] of [[-w, 0.8, w, 0.8], [w, 0.8, w, -0.8], [w, -0.8, -w, -0.8], [-w, -0.8, -w, 0.8]]) quad([p.x + x0, p.y - 2.4, z0], [p.x + x1, p.y - 2.4, z1], [p.x + x1, p.y - 0.1, z1], [p.x + x0, p.y - 0.1, z0]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const o = new T.Mesh(g, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide })); o.castShadow = true; o.renderOrder = -8; return o;
}
/** The snow, wide enough to come along with the camera: it repeats every 40 metres. */
export function makeGround(look) {
  const g = new T.PlaneGeometry(280, 1, 112, 26), p = g.attributes.position, col = new Float32Array(p.count * 3), c = new T.Color(), a = new T.Color(look.snow), b = new T.Color(look.road), far = haze(look.low), rows = [-95, -62, -44, -32, -24, -18, -13, -9, -6, -4, -2.4, 0, 2.4, 3.6, 4.4, 4.9, 5.3, 5.8, 6.4, 7, 7.4, 7.9, 9, 11, 14, 18, 26];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = rows[Math.floor(i / 113)], u = (x / 40) * 6.28318, wild = Math.max(0, Math.min(1, z > 0 ? (z - 8) / 6 : (-z - 5) / 10)), road = z > 4.6 && z < 7.6, y = wild * (0.55 * Math.sin(u + z * 0.3) + 0.4 * Math.sin(u * 2 - z * 0.21)) + (road ? -0.1 : z > 3 && z < 9 ? 0.1 : 0) + (z < -9 ? (-z - 9) * 0.05 : 0); p.setXYZ(i, x, y, z); c.copy(road ? b : a); if (z === 5.3 || z === 7) c.multiplyScalar(0.86); if (z < -30) c.lerp(far, Math.min(0.7, (-z - 30) / 60)); c.toArray(col, i * 3); }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.computeVertexNormals(); const o = new T.Mesh(g, snowy({}, 9, 1)); o.receiveShadow = true; o.frustumCulled = false; return o;
}
export const LANE = 28, BACK = 72; // how long the pieces are of which the front and the back of the village are made
/** Whatever is only there to look at fades a little into the night, so that the chimneys that count stand out. Lit windows stay warm. */
function veil(g) { const c = g.attributes.color, s = g.attributes.surf; for (let i = 0; i < c.count; i++) { const glow = s.getZ(i) > 0.3, k = glow ? 0.25 : 0.42, m = glow ? 0.6 : 0.8; c.setXYZ(i, (c.getX(i) * (1 - k) + 0.13 * k) * m, (c.getY(i) * (1 - k) + 0.15 * k) * m, (c.getZ(i) * (1 - k) + 0.36 * k) * m); } }
/** What stands along the road in front of the houses, and the houses behind them. They come round again and again. */
export function makeSides() {
  const front = kept('front', () => { const l = []; for (const [k, x, y, z, r, s] of [['dr-lamp', 3, 0, 3.9, 0, 1], ['dr-lamp', 17, 0, 3.9, 0, 1], ['dr-fence', 8, 0, 4.2, 0, 1], ['dr-fence', 11, 0, 4.2, 0, 1], ['dr-fence', 22, 0, 4.2, 0, 1], ['snowman', 13.6, 0, 9.3, 2.6, 0.62], ['tree', 26.5, 0, 9.8, 0, 0.5], ['tree', 1, 0, 9.4, 1, 0.42], ['cane', 19.4, 0, 8.9, 2.4, 0.42]]) l.push([k, null, [x, y, z], [0, r, 0], s]); return bake(l); });
  const back = kept('back', () => { const rnd = dice(12), l = []; for (let k = 0; k < 9; k++) l.push(['house', null, [k * 8 + rnd() * 3, 0.2, -11 - rnd() * 8], [0, Math.PI + (rnd() - 0.5) * 0.9, 0], 1.25 + rnd() * 0.5]); for (let k = 0; k < 30; k++) l.push(['tree', null, [rnd() * 72, 0.2, -9 - rnd() * 22], [0, rnd() * 6, 0], 0.8 + rnd() * 0.9]); for (const x of [14, 52]) l.push(['xmas', null, [x, 0.2, -9], [0, 0, 0], 1]); const g = bake(l), f = g.userData.far; if (f) { g.setIndex(Array.from(g.index.array.slice(f[0], f[0] + f[1]))); delete g.userData.far; g.setDrawRange(0, Infinity); } veil(g); return g; });
  const m4 = new T.Matrix4(), many = (g, n) => { const o = new T.InstancedMesh(g, shared, n); o.frustumCulled = false; return o; }, a = many(front, 5), b = many(back, 4); a.receiveShadow = true;
  return { a, b, lamps: [3, 17], move(x) { for (const [o, len, n, off] of [[a, LANE, 5, 1], [b, BACK, 4, 1]]) { const at = Math.floor(x / len) - off; if (o.userData.at === at) continue; o.userData.at = at; for (let k = 0; k < n; k++) o.setMatrixAt(k, m4.makeTranslation((at + k) * len, 0, 0)); o.instanceMatrix.needsUpdate = true; } } };
}
export function makeWash(w) {
  const o = new T.Group(), parts = [], n = Math.max(3, Math.floor((w.x1 - w.x0) / 1.05)); for (let k = 0; k < n; k++) { const x = w.x0 + ((k + 0.5) / n) * (w.x1 - w.x0), y = -0.3 * Math.sin(Math.PI * ((k + 0.5) / n)); parts.push(['dr-' + ['johns', 'sock', 'shirt', 'sock'][(k + Math.floor(w.x0)) % 4], null, [x, y, 0], [0, 0, 0], 0.88]); }
  const pts = []; for (let k = 0; k <= 12; k++) pts.push(new T.Vector3(w.x0 + (k / 12) * (w.x1 - w.x0), -0.3 * Math.sin((Math.PI * k) / 12), 0)); parts.push([new T.TubeGeometry(new T.CatmullRomCurve3(pts), 12, 0.03, 4), 0xf3ead2]); const cloth = new T.Mesh(bake(parts), shared); cloth.castShadow = true; cloth.position.y = w.y; const poles = new T.Mesh(bake([w.x0, w.x1].map((x) => [new T.CylinderGeometry(0.07, 0.09, w.y + 0.3, 7), 0x7c4d2a, [x, w.y / 2, 0]])), shared); o.add(cloth, poles); o.userData.cloth = cloth; return o;
}
const SAYS = ['MERRY CHRISTMAS!', 'EAT MORE SPROUTS', 'SANTA WAS HERE', 'LOST: ONE GLOVE', 'WASH YOUR SOCKS', 'HO HO HO!'];
/** An aeroplane with something to say. Nose to +x. */
export function makePlane(say) {
  const root = new T.Group(), body = new T.Mesh(kept('plane', () => toy('dr-plane')), shared), prop = new T.Mesh(kept('prop', () => bake([[new T.BoxGeometry(0.1, 1.7, 0.05), 0xa8703f, [0, 0, -1.5]]])), shared), map = canvas(1024, 112, (g) => { g.fillStyle = '#fff6e2'; g.fillRect(0, 0, 1024, 112); g.fillStyle = '#d3262b'; g.fillRect(0, 0, 1024, 9); g.fillRect(0, 103, 1024, 9); g.font = '400 82px Lilita, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(SAYS[say]).width; g.translate(512, 61); g.scale(Math.min(1.5, 960 / w), 1); g.fillText(SAYS[say], 0, 0); }); map.colorSpace = T.SRGBColorSpace;
  body.rotation.y = prop.rotation.y = -H; body.castShadow = true; const t = { value: 0 }, m = new T.MeshBasicMaterial({ map, side: T.DoubleSide, toneMapped: false, color: 0xe4e4f2 }); m.onBeforeCompile = (s) => { s.uniforms.t = t; s.vertexShader = 'uniform float t;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=sin(position.x*1.1+t*7.)*.22*(1.-uv.x);transformed.y+=sin(position.x*.8+t*5.)*.1*(1.-uv.x);'); }; const b = new T.Mesh(new T.PlaneGeometry(7.6, 0.92, 36, 1), m); b.position.set(-6.5, 0.06, 0); b.castShadow = true;
  const rope = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.2, 4).rotateZ(H), shared); rope.position.set(-2.1, 0.06, 0); const pr = new T.Group(); pr.add(prop); root.add(body, pr, b); void rope; root.userData = { pr, t }; return root;
}
export function makeCloud() { const root = new T.Group(), a = new T.Mesh(kept('cloud', () => toy('dr-cloud')), shared), b = new T.Mesh(kept('bolt', () => bake([['dr-bolt', null, [-0.7, -0.75, 0.2]], ['dr-bolt', null, [0.8, -0.7, 0.1], [0, 0, 0.2], 0.8]])), shared); a.castShadow = true; root.add(a, b); root.userData.bolt = b; return root; }
let glass = null;
export function makeTreat(kind) { const root = new T.Group(), o = new T.Mesh(kept(kind, () => toy(kind === 'sack' ? 'dr-balloon' : 'dr-flake')), shared); o.castShadow = true; root.add(o); if (kind === 'star') { glass = glass || new T.MeshStandardMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.1, depthWrite: false }); glass.userData.keep = true; const g = new T.Mesh(kept('globe', () => new T.SphereGeometry(0.86, 20, 14)), glass); g.renderOrder = 2; root.add(g); } return root; }
export const makeGift = (kind, ink) => { const o = new T.Mesh(kept(`gift${kind}.${ink}`, () => toy('dr-gift' + kind, ink)), shared); o.castShadow = true; return o; };
export const makeCoal = () => new T.Mesh(kept('coal', () => toy('dr-coal')), shared);
export const makeFolk = (k) => { const o = new T.Mesh(kept('folk' + k, () => toy('dr-folk' + k)), shared); o.receiveShadow = true; return o; };
