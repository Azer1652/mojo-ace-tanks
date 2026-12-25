// The open air, for every game that is played outside: what colour the light, the snow and the mountains have, and the sky itself.
import * as T from '../vendor/three.min.js';
import { C as Col } from './scene.js';

/** Random, but the same on every device and every time. */
export function dice(seed) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// top, mid, low: the sky from high up to the horizon. peak: sunny and shady side of the mountains. rim, post: the borders and the posts at their corners. pool, halo: light around the lamps.
export const SKY = {
  day: { sun: 0xfff1d8, sunI: 2.9, dir: [-30, 46, -18], sky: 0xdcefff, ground: 0x9fb8c8, hemi: 1.25, glow: ['#ffffff', '#fff3cf', '#d8f0ff'], top: '#2f7fd2', mid: '#7fc0ee', low: '#cbd9e6', peak: ['#f4faff', '#9dbfdf'], wood: '#7ba3b8', cloud: '#ffffff', snow: 0.16, felt: '#2fa257', rim: ['#fffaf2', '#dd2f2d'], post: 0xdd2f2d, beam: 0xfff3c4 },
  dusk: { sun: 0xffbe85, sunI: 2.8, dir: [34, 34, -14], sky: 0xf6c9dd, ground: 0x7f6f9a, hemi: 1.15, glow: ['#ffd98a', '#ff9db0', '#ffffff'], top: '#443a86', mid: '#c9769f', low: '#f7c4a0', peak: ['#f3b9a8', '#8a68a0'], wood: '#a4709a', cloud: '#ffc9b0', stars: 60, snow: 0.1, felt: '#2f9c56', rim: ['#c68648', '#8f5526'], edge: 'timber', post: 0x2f9a55, halo: 0.45, pool: [1.25, 1.02, 0.72], white: 0xfff4f2, beam: 0xffdf9a },
  night: { sun: 0xb4caff, sunI: 1.9, dir: [-26, 44, -16], sky: 0xa9bdf4, ground: 0x4c4c7c, hemi: 1.3, glow: ['#ffd23f', '#ff6b6b', '#6be3a8', '#8fc7ff'], top: '#0a1033', mid: '#22316f', low: '#5468ad', peak: ['#a9bdee', '#46589c'], wood: '#33447f', cloud: '#7488cc', stars: 420, moon: true, snow: 0.02, white: 0xd3defa, ice: ['#6aa2bf', '#8abcd2', '#b8dbe6'], felt: '#2c9c5a', rim: ['#fffaf2', '#23904c'], post: 0xdd2f2d, halo: 0.6, pool: [1.75, 1.2, 0.62], cup: 0.6, beam: 0xffe08a },
};
/** The colour that comes out as `hex` after the film look of the renderer: so that fog and sky meet without a seam. */
export function haze(hex) {
  const M = (...n) => new T.Matrix3().set(...n), c = Col(hex), v = new T.Vector3(c.r, c.g, c.b).applyMatrix3(M(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert());
  const un = (y) => { const k = Math.min(0.9, Math.max(0, y)), a = 1 - 0.983729 * k, b = 0.0245786 - 0.432951 * k; return (-b + Math.sqrt(b * b + 4 * a * (0.000090537 + 0.238081 * k))) / (2 * a); };
  v.set(un(v.x), un(v.y), un(v.z)).applyMatrix3(M(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert()).multiplyScalar(0.6 / 1.12); const grey = (v.x + v.y + v.z) / 3; return new T.Color(Math.max(0, v.x), Math.max(0, v.y), Math.max(0, v.z)).lerp(new T.Color(grey, grey, grey), 0.25); // a little paler, or hills halfway turn out too bright
}
/** The sky, painted on the inside of a dome that comes along with the camera: from straight up to a little below the horizon. For the backdrop() of a view that plays outside;
  in every frame, put view.dome where the camera is. */
export function skyDome(view, t, near = 42, far = 165) {
  const W = 2048, L = 768, deg = L / 100, H0 = 90 * deg, c = document.createElement('canvas'), rnd = dice(77); c.width = W; c.height = L; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, H0);
  for (const [at, col] of [[0, t.top], [0.45, t.top], [0.78, t.mid], [0.97, t.low], [1, t.low]]) gr.addColorStop(at, col); g.fillStyle = gr; g.fillRect(0, 0, W, L);
  const around = (x, f) => { for (const o of [-W, 0, W]) { g.save(); g.translate(x + o, 0); f(); g.restore(); } }, spot = (x, y, r, col, a, flat = 1) => around(x, () => { g.translate(0, y); g.scale(1, flat); const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, col); q.addColorStop(1, col + '00'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); });
  for (let k = 0; k < (t.stars || 0); k++) { const y = Math.pow(rnd(), 0.7) * 560, r = 0.7 + rnd() * rnd() * 2.4; g.globalAlpha = (0.35 + rnd() * 0.65) * (1 - y / 620); g.fillStyle = rnd() < 0.8 ? '#ffffff' : '#ffe2b0'; g.beginPath(); g.arc(rnd() * W, y, r, 0, 7); g.fill(); }
  if (t.moon) { const x = 640, y = 420; spot(x, y, 190, '#b8c8ff', 0.5); g.globalAlpha = 1; around(x, () => { g.fillStyle = '#fff8e2'; g.beginPath(); g.arc(0, y, 32, 0, 7); g.fill(); g.fillStyle = 'rgba(196,186,160,.4)'; for (const [a, b, q] of [[-9, -8, 8], [10, 6, 6], [-3, 13, 5], [13, -12, 4]]) { g.beginPath(); g.arc(a, y + b, q, 0, 7); g.fill(); } }); for (let k = 0; k < 90; k++) { const x = 1000 + k * 9, y = 400 + Math.sin(k * 0.09) * 46 + Math.sin(k * 0.23) * 14; g.globalAlpha = 0.1 * Math.sin((k / 90) * Math.PI) * (0.6 + 0.4 * Math.sin(k * 0.7)); const q = g.createLinearGradient(0, y - 130, 0, y); q.addColorStop(0, '#5fffc800'); q.addColorStop(0.7, '#5fffc8'); q.addColorStop(1, '#5fffc800'); g.fillStyle = q; g.fillRect(x, y - 130, 26, 130); } }
  else spot(t.edge ? 512 : 1320, t.edge ? 640 : 470, t.edge ? 460 : 300, t.edge ? '#ffe9b8' : '#fffbe8', 0.75); // glow of the sun
  for (let k = 0; k < 15; k++) { const x = (k / 15) * W + rnd() * 90, y = 400 + rnd() * 170, w = 60 + rnd() * 110; for (let j = 0; j < 9; j++) spot(x + (rnd() - 0.5) * w * 2, y + (rnd() - 0.5) * 14 - Math.abs(4 - j) * -2, w * (0.35 + rnd() * 0.4), t.cloud, t.moon ? 0.12 : 0.3, 0.42); }
  // Two ranges of mountains with snow on them, the far one lost in the haze, and woods at their feet.
  const mix = (a, b, k) => '#' + Col(a).lerp(Col(b), k).getHexString();
  for (const [n, high, dim, base] of [[17, 104, 0.62, H0 + 6], [23, 66, 0.3, H0 + 10]]) for (let k = 0; k < n; k++) {
    const x = ((k + rnd() * 0.7) / n) * W, h = high * (0.55 + rnd() * 0.6), w = h * (1.25 + rnd() * 0.7), sun = mix(t.peak[0], t.low, dim), shade = mix(t.peak[1], t.low, dim), zig = Array.from({ length: 5 }, () => rnd() - 0.5), rock = Array.from({ length: 4 }, () => rnd());
    around(x, () => { g.globalAlpha = 1; g.fillStyle = shade; g.beginPath(); g.moveTo(-w, base); g.lineTo(-w * 0.52, base - h * 0.42); g.lineTo(-w * 0.4, base - h * 0.5); g.lineTo(0, base - h); g.lineTo(w * 0.34, base - h * 0.6); g.lineTo(w * 0.5, base - h * 0.52); g.lineTo(w, base); g.fill();
      g.fillStyle = sun; g.beginPath(); g.moveTo(0, base - h); zig.forEach((q, j) => g.lineTo(w * (0.05 + q * 0.26) + w * 0.03 * j, base - h * (0.82 - j * 0.2))); g.lineTo(-w, base); g.lineTo(-w * 0.52, base - h * 0.42); g.lineTo(-w * 0.4, base - h * 0.5); g.fill();
      g.fillStyle = shade; g.globalAlpha = 0.55; rock.forEach((q, j) => { const a = -w * (0.12 + 0.17 * j), b = base - h * (0.72 - 0.16 * j - q * 0.08); g.beginPath(); g.moveTo(a, b); g.lineTo(a - w * 0.05, b + h * 0.2); g.lineTo(a + w * 0.045, b + h * 0.13); g.fill(); }); });
  }
  g.globalAlpha = 1; for (const [a, high, step] of [[0.62, 17, 13], [0.42, 12, 9]]) { g.fillStyle = mix(t.wood, t.low, a); for (let x = 0; x < W; x += step * (0.6 + rnd() * 0.8)) { const h = high * (0.6 + rnd() * 0.8) * (0.8 + 0.35 * Math.sin(x * 0.0123)); around(x, () => { g.beginPath(); g.moveTo(-h * 0.36, H0 + 6); g.lineTo(0, H0 + 1 - h); g.lineTo(h * 0.36, H0 + 6); g.fill(); }); } }
  const fade = g.createLinearGradient(0, H0 - 34, 0, H0 + 12); fade.addColorStop(0, t.low + '00'); fade.addColorStop(1, t.low); g.fillStyle = fade; g.fillRect(0, H0 - 34, W, L);
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.wrapS = T.RepeatWrapping; map.generateMipmaps = false; map.minFilter = T.LinearFilter;
  if (!view.dome) { view.dome = new T.Mesh(new T.SphereGeometry(200, 48, 20, 0, Math.PI * 2, 0, (100 / 180) * Math.PI), new T.MeshBasicMaterial({ side: T.BackSide, fog: false, toneMapped: false, depthWrite: false, depthTest: false })); view.dome.renderOrder = -9; view.dome.frustumCulled = false; view.scene.add(view.dome); }
  if (view.dome.material.map) view.dome.material.map.dispose(); view.dome.material.map = map; view.dome.material.needsUpdate = true; view.scene.background = Col(t.low); view.scene.fog = new T.Fog(haze(t.low), near, far);
}
