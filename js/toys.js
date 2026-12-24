// The modelled toys. art/*.py makes them in Blender and packs them into js/toys/*.js:
// corners with a colour and the shade baked in. This takes them out of the box again.
import * as T from '../vendor/three.min.js';
import { PALETTE, NAMES } from './toys/palette.js';

const box = new Map();
/** Called by the files in js/toys/. head: { name: [offset, corners, indices, x, y, z, size of a step] }. */
export function unpack(head, text) {
  const raw = atob(text); for (const [name, h] of Object.entries(head)) box.set(name, { raw, h });
}
function open(name) {
  const b = box.get(name); if (!b) throw new Error('No toy called ' + name); if (b.pos) return b;
  const [at, n, m, x, y, z, s] = b.h, r = (k) => b.raw.charCodeAt(at + k); let k = 0;
  const line = (n) => { const out = new Int32Array(n); let sum = 0; for (let i = 0; i < n; i++) { const v = r(k + i) | (r(k + n + i) << 8); sum += (v >>> 1) ^ -(v & 1); out[i] = sum; } k += n * 2; return out; };
  const P = [line(n), line(n), line(n)]; b.pos = new Float32Array(n * 3); b.nor = new Int8Array(n * 4); b.ink = new Uint8Array(n); b.shade = new Uint8Array(n);
  for (let i = 0; i < n; i++) { b.pos[i * 3] = x + P[0][i] * s; b.pos[i * 3 + 1] = y + P[1][i] * s; b.pos[i * 3 + 2] = z + P[2][i] * s; for (let c = 0; c < 3; c++) b.nor[i * 4 + c] = r(k + c * n + i) - 128; b.ink[i] = r(k + 3 * n + i); b.shade[i] = r(k + 4 * n + i); }
  k += n * 5; b.idx = Uint16Array.from(line(m)); b.raw = null; return b;
}
const lin = PALETTE.map(([c]) => new T.Color(c)), night = new T.Color(0x2a1238);
/** The three shades of a player's paint. */
const coat = (c) => { const p = new T.Color(c); return [p, p.clone().multiplyScalar(0.55), p.clone().lerp(new T.Color(0xffffff), 0.32)]; };
/** A toy ready to draw with toyMaterial(). paint: the colour for the parts that take the player's.
    Behind the toy itself comes its simple version, if it has one: see thrifty(). */
export function toy(name, paint = 0xffffff, dyes = null) {
  const all = [open(name)]; if (box.has(name + '~')) all.push(open(name + '~'));
  const n = all.reduce((k, b) => k + b.ink.length, 0), pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), col = new Float32Array(n * 3), surf = new Uint8Array(n * 4), idx = [], own = coat(paint), g = new T.BufferGeometry(), swap = dyes && Object.fromEntries(Object.entries(dyes).map(([k, v]) => [NAMES.indexOf(k), new T.Color(v)])); let at = 0;
  for (const b of all) {
    pos.set(b.pos, at * 3); nor.set(b.nor, at * 4); if (at) g.userData.far = [idx.length, b.idx.length]; for (const i of b.idx) idx.push(at + i);
    for (let i = 0; i < b.ink.length; i++) {
      const k = b.ink[i], c = (swap && swap[k]) || (k < 3 ? own[k] : lin[k]), [, rough, metal, glow] = PALETTE[k], s = (b.shade[i] / 63) * 1.1, d = Math.max(0, 1 - s) * 0.35, j = at + i; // corners turn a little purple instead of grey
      col[j * 3] = c.r * s + night.r * d * c.r; col[j * 3 + 1] = c.g * s + night.g * d * c.g; col[j * 3 + 2] = c.b * s + night.b * d * c.b;
      surf[j * 4] = Math.round(rough * 255); surf[j * 4 + 1] = Math.round(metal * 255); surf[j * 4 + 2] = Math.round(glow * 255);
    }
    at += b.ink.length;
  }
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('surf', new T.BufferAttribute(surf, 4, true)); g.setIndex(idx);
  return simple(g, false);
}
/** Which of its two versions a shape draws. */
export function simple(g, yes) { const f = g.userData.far; if (f) { if (yes) g.setDrawRange(f[0], f[1]); else g.setDrawRange(0, f[0]); } return g; }
const spot = new T.Vector3();
/** Shadows are drawn with the simple version, and beyond `far` metres from the camera so is the toy itself. */
export function thrifty(m, far = 0) {
  m.onBeforeShadow = (r, o, c, s, g) => simple(g, true); m.onAfterShadow = (r, o, c, s, g) => simple(g, false);
  if (far) m.onBeforeRender = (r, s, c, g) => simple(g, spot.setFromMatrixPosition(m.matrixWorld).distanceTo(c.position) > far);
  return m;
}
export const toyNames = () => [...box.keys()].filter((k) => !k.endsWith('~')), hasToy = (name) => box.has(name);
/** Teaches a standard material how glossy, metallic and bright each corner is. Shapes without that keep the material's own. */
export function surfaced(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 surf;varying vec3 vSurf;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvSurf=surf.xyz;');
    s.fragmentShader = 'varying vec3 vSurf;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vSurf.x>0.)roughnessFactor=vSurf.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,vSurf.y);\n#ifndef USE_ENVMAP\nmetalnessFactor*=.3;\n#endif').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vSurf.z*1.6;');
  };
  m.customProgramCacheKey = () => 'toy'; return m;
}
