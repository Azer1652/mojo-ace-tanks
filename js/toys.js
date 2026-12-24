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
/** A toy ready to draw with toyMaterial(). paint: the colour for the parts that take the player's. */
export function toy(name, paint = 0xffffff, dyes = null) {
  const b = open(name), n = b.ink.length, col = new Float32Array(n * 3), surf = new Uint8Array(n * 4), own = coat(paint), g = new T.BufferGeometry(), swap = dyes && Object.fromEntries(Object.entries(dyes).map(([k, v]) => [NAMES.indexOf(k), new T.Color(v)]));
  for (let i = 0; i < n; i++) {
    const k = b.ink[i], c = (swap && swap[k]) || (k < 3 ? own[k] : lin[k]), [, rough, metal, glow] = PALETTE[k], s = (b.shade[i] / 63) * 1.1, d = Math.max(0, 1 - s) * 0.35; // corners turn a little purple instead of grey
    col[i * 3] = c.r * s + night.r * d * c.r; col[i * 3 + 1] = c.g * s + night.g * d * c.g; col[i * 3 + 2] = c.b * s + night.b * d * c.b;
    surf[i * 4] = Math.round(rough * 255); surf[i * 4 + 1] = Math.round(metal * 255); surf[i * 4 + 2] = Math.round(glow * 255);
  }
  g.setAttribute('position', new T.BufferAttribute(b.pos, 3)); g.setAttribute('normal', new T.BufferAttribute(b.nor, 4, true)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('surf', new T.BufferAttribute(surf, 4, true)); g.setIndex(new T.BufferAttribute(b.idx, 1));
  return g;
}
export const toyNames = () => [...box.keys()], hasToy = (name) => box.has(name);
/** Teaches a standard material how glossy, metallic and bright each corner is. Shapes without that keep the material's own. */
export function surfaced(m) {
  m.onBeforeCompile = (s) => {
    s.vertexShader = 'attribute vec4 surf;varying vec3 vSurf;\n' + s.vertexShader.replace('#include <color_vertex>', '#include <color_vertex>\nvSurf=surf.xyz;');
    s.fragmentShader = 'varying vec3 vSurf;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(vSurf.x>0.)roughnessFactor=vSurf.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=max(metalnessFactor,vSurf.y);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vSurf.z*1.6;');
  };
  m.customProgramCacheKey = () => 'toy'; return m;
}
