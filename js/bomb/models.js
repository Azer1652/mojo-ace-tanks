// What a board of Bauble Bombers is made of: painted floors, belts that run, an edge and what stands around it, the little people, and the fire.
// The toys themselves come from art/bomb.py. A square is 1 wide. Everything here is built the way you see it: u goes to the right of the screen, v to the bottom.
import * as T from '../../vendor/three.min.js';
import { bake, shared, hatOn, toyMaterial } from '../models.js';
import { toy, thrifty } from '../toys.js';
import '../toys/bomb.js';
import '../toys/snow.js';
import { dice, SKY } from '../sky.js';
import { snowy } from '../scene.js';

const H = Math.PI / 2, PX = 88;
/** How a board lies on the screen: turned a quarter when the screen is wider than it is high, so that the long side lies down. */
export function layout(L, quarter) {
  const U = quarter ? L.H : L.W, V = quarter ? L.W : L.H; return { L, quarter, U, V, uv: (x, z) => (quarter ? [L.H - 1 - z, x] : [x, z]), at: (u, v) => [(U - 1) / 2 - u, (V - 1) / 2 - v], put(x, z) { const [u, v] = this.uv(x, z); return this.at(u, v); },
    back(wx, wz) { const u = (U - 1) / 2 - wx, v = (V - 1) / 2 - wz; return quarter ? [v, L.H - 1 - u] : [u, v]; } /* [x, z] on the board */, way: (dx, dz) => (quarter ? [dz, -dx] : [-dx, -dz]) };
}
/** Which way something turns that looks along the world direction (x, z). Toys look to -z. */
export const facing = (x, z) => Math.atan2(-x, -z);

// ---------- the four boards ----------
const indoors = { sun: 0xffe3b8, sunI: 3, dir: [-20, 46, -26], sky: 0xffe9cf, ground: 0x9a6b45, hemi: 1.35, bg: ['#8a4a34', '#4a221d'], glow: ['#ffb04a', '#ff6b3d', '#ffd98a', '#7be0a0'], shine: 0.8 };
export const THEMES = {
  square: { look: { ...SKY.dusk, sunI: 2.5, dir: [26, 44, -20], hemi: 1.2 }, block: 'bb-town', edge: 'bb-bank', tiles: ['#a7a5cc', '#918fba'], joint: '#5f5e8c', ground: 0xf3e9f6 },
  pond: { look: { ...SKY.day, dir: [-24, 46, -22] }, block: 'bb-pond', edge: 'bb-bank', tiles: ['#c3d5ec', '#aec4e2'], joint: '#8fa9cf', ice: ['#5fbcee', '#49a8e2'], ground: 0xe6effa },
  works: { look: indoors, block: 'bb-works', edge: 'bb-rail', tiles: ['#e3b57c', '#d3a066'], joint: '#9a6a3c', ground: 0xa86c43, inside: true },
  roofs: { look: { ...SKY.night, sunI: 2.5, hemi: 1.75, dir: [-22, 46, -24] }, block: 'bb-roofs', edge: 'bb-wall', tiles: ['#8d86c2', '#7a73ae'], joint: '#4d4882', ground: 0xc9d6ff, high: true },
};
/** The floor, painted: two shades of tiles so that you can count squares, and snow, scratches or grain on top. */
function paint(G, look, seed) {
  const L = G.L, c = document.createElement('canvas'), rnd = dice(seed + 5); c.width = G.U * PX; c.height = G.V * PX; const g = c.getContext('2d'), key = L.key, round = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  g.fillStyle = look.joint; g.fillRect(0, 0, c.width, c.height);
  for (let z = 0; z < L.H; z++) for (let x = 0; x < L.W; x++) {
    const [u, v] = G.uv(x, z), X = u * PX, Y = v * PX, odd = (u + v) % 2, ice = L.ice[z * L.W + x], ink = (ice ? look.ice : look.tiles)[odd], shade = (a, w) => { g.globalAlpha = a; g.fillStyle = w; };
    g.globalAlpha = 1; g.fillStyle = ink;
    if (ice) { g.fillRect(X, Y, PX, PX); const s = g.createLinearGradient(X, Y, X + PX, Y + PX); s.addColorStop(0, 'rgba(255,255,255,.34)'); s.addColorStop(0.45, 'rgba(255,255,255,0)'); s.addColorStop(1, 'rgba(20,80,150,.12)'); g.fillStyle = s; g.fillRect(X, Y, PX, PX); g.strokeStyle = '#ffffff'; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { g.globalAlpha = 0.25 + rnd() * 0.3; g.lineWidth = 1 + rnd() * 1.6; const a = X + rnd() * PX, b = Y + rnd() * PX, w = rnd() * 6.3, l = 14 + rnd() * 40; g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + Math.cos(w) * l * 0.5 + 8, b + Math.sin(w) * l * 0.5, a + Math.cos(w) * l, b + Math.sin(w) * l); g.stroke(); } g.globalAlpha = 0.35; g.lineWidth = 2; g.strokeRect(X + 0.5, Y + 0.5, PX, PX); continue; }
    if (key === 'square') { // cobbles: four stones to a square, none of them quite the same
      for (let k = 0; k < 4; k++) { const a = X + (k % 2) * PX * 0.5 + 2, b = Y + (k > 1 ? PX * 0.5 : 0) + 2, w = PX * 0.5 - 4; g.globalAlpha = 1; g.fillStyle = ink; round(a, b, w, w, 9); g.fill(); shade(0.05 + rnd() * 0.09, rnd() < 0.5 ? '#ffffff' : '#5a5a90'); g.fill(); shade(0.35, '#ffffff'); round(a + 3, b + 2, w - 9, 4, 2); g.fill(); }
    } else if (key === 'works') { // boards, one square this way and the next that way
      for (let k = 0; k < 4; k++) { const p = k * PX * 0.25; g.globalAlpha = 1; g.fillStyle = ink; const box = odd ? [X + p + 1, Y + 1, PX * 0.25 - 2, PX - 2] : [X + 1, Y + p + 1, PX - 2, PX * 0.25 - 2]; round(...box, 3); g.fill(); shade(rnd() * 0.12, rnd() < 0.5 ? '#ffe2b4' : '#7a4a22'); g.fill(); g.strokeStyle = '#8a5a2e'; g.globalAlpha = 0.22; g.lineWidth = 1.2; for (let j = 0; j < 2; j++) { const q = (0.25 + j * 0.4 + rnd() * 0.12) * PX * 0.25; g.beginPath(); if (odd) { g.moveTo(X + p + q, Y + 3); g.lineTo(X + p + q + rnd() * 3, Y + PX - 3); } else { g.moveTo(X + 3, Y + p + q); g.lineTo(X + PX - 3, Y + p + q + rnd() * 3); } g.stroke(); } }
    } else if (key === 'roofs') { // rows of tiles that lie over each other
      for (let r = 0; r < 4; r++) for (let k = -1; k < 3; k++) { const a = X + (k + (r % 2 ? 0.5 : 0)) * PX * 0.5, b = Y + r * PX * 0.25; g.save(); g.beginPath(); g.rect(X, Y, PX, PX); g.clip(); g.globalAlpha = 1; g.fillStyle = ink; g.beginPath(); g.moveTo(a + 1, b); g.lineTo(a + PX * 0.5 - 1, b); g.lineTo(a + PX * 0.5 - 1, b + 9); g.quadraticCurveTo(a + PX * 0.25, b + PX * 0.3, a + 1, b + 9); g.fill(); shade(rnd() * 0.13, rnd() < 0.5 ? '#c9c4ff' : '#2a2660'); g.fill(); g.restore(); }
    } else { round(X + 1, Y + 1, PX - 2, PX - 2, 12); g.fill(); shade(0.5, '#ffffff'); g.beginPath(); g.ellipse(X + PX * (0.3 + rnd() * 0.4), Y + PX * (0.3 + rnd() * 0.4), PX * 0.3, PX * 0.2, rnd() * 3, 0, 7); g.fill(); }
  }
  // The dark of the edge, and snow that has blown in from the sides.
  g.globalAlpha = 1; if (!look.inside) for (let k = 0; k < (G.U + G.V) * 5; k++) { const side = k % 4, s = rnd(), r = PX * (0.1 + rnd() * 0.22), a = side < 2 ? s * c.width : side === 2 ? 0 : c.width, b = side < 2 ? (side ? c.height : 0) : s * c.height, q = g.createRadialGradient(a, b, 0, a, b, r); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(0.6, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(a - r, b - r, 2 * r, 2 * r); }
  for (let c1 = 0; c1 < L.N; c1++) if (L.pillar[c1]) { const [u, v] = G.uv(c1 % L.W, Math.floor(c1 / L.W)), a = (u + 0.5) * PX, b = (v + 0.5) * PX, q = g.createRadialGradient(a, b, PX * 0.4, a, b, PX * 0.72); q.addColorStop(0, 'rgba(24,20,70,.42)'); q.addColorStop(1, 'rgba(24,20,70,0)'); g.fillStyle = q; g.fillRect(a - PX * 0.75, b - PX * 0.75, PX * 1.5, PX * 1.5); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; return map;
}
export function makeFloor(G, look, seed) {
  const L = G.L, map = paint(G, look, seed), sets = [[], []]; for (let c = 0; c < L.N; c++) sets[L.ice[c] ? 1 : 0].push(G.uv(c % L.W, Math.floor(c / L.W)));
  const o = new T.Group(); sets.forEach((l, k) => {
    if (!l.length) return; const pos = [], uv = [], nor = [], idx = []; for (const [u, v] of l) { const [x, z] = G.at(u, v), n = pos.length / 3; for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { pos.push(x - a, 0, z - b); nor.push(0, 1, 0); uv.push((u + 0.5 + a) / G.U, 1 - (v + 0.5 + b) / G.V); } idx.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new T.Mesh(g, new T.MeshStandardMaterial({ map, roughness: k ? 0.16 : 0.9, metalness: 0, envMapIntensity: k ? 1.3 : 0.6 })); m.receiveShadow = true; o.add(m);
  }); return o;
}
let wood = null;
const planks = () => { if (wood) return wood; const c = document.createElement('canvas'), rnd = dice(4); c.width = c.height = 512; const g = c.getContext('2d'); for (let k = 0; k < 8; k++) { let x = -rnd() * 200; while (x < 512) { const w = 150 + rnd() * 160; g.fillStyle = ['#e9c39c', '#dcb187', '#f2cfa9', '#d4a578'][Math.floor(rnd() * 4)]; g.fillRect(x, k * 64, w - 2, 62); g.fillStyle = 'rgba(90,40,10,.16)'; for (let j = 0; j < 4; j++) g.fillRect(x, k * 64 + 6 + rnd() * 50, w, 1 + rnd() * 1.5); x += w; } g.fillStyle = '#6d3f22'; g.fillRect(0, k * 64 + 61, 512, 3); } wood = new T.CanvasTexture(c); wood.colorSpace = T.SRGBColorSpace; wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(11, 11); wood.anisotropy = 4; return wood; };
let ribs = null;
/** The conveyor belts, all in one: rubber ribs with arrows, that run as fast as they carry you. */
export function makeBelts(G) {
  const L = G.L, pos = [], uv = [], idx = [], DIR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]; for (let c = 0; c < L.N; c++) { const d = L.belt[c]; if (!d) continue; const [x, z] = G.put(c % L.W, Math.floor(c / L.W)), [a, b] = G.way(...DIR[d]), n = pos.length / 3; for (const [s, f] of [[-0.46, -0.5], [0.46, -0.5], [0.46, 0.5], [-0.46, 0.5]]) { pos.push(x + a * f - b * s, 0.03, z + b * f + a * s); uv.push(s / 0.92 + 0.5, f + 0.5); } idx.push(n, n + 1, n + 2, n, n + 2, n + 3); } if (!pos.length) return null;
  if (!ribs) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#4a4660'; g.fillRect(0, 0, 128, 128); for (let k = 0; k < 8; k++) { g.fillStyle = '#5b5674'; g.fillRect(0, k * 16, 128, 8); } g.fillStyle = '#ffd23f'; for (const y of [0, 64]) { g.beginPath(); g.moveTo(64, y + 10); g.lineTo(98, y + 38); g.lineTo(98, y + 54); g.lineTo(64, y + 27); g.lineTo(30, y + 54); g.lineTo(30, y + 38); g.fill(); } g.fillStyle = '#c94a3c'; g.fillRect(0, 0, 9, 128); g.fillRect(119, 0, 9, 128); ribs = new T.CanvasTexture(c); ribs.colorSpace = T.SRGBColorSpace; ribs.wrapS = ribs.wrapT = T.RepeatWrapping; ribs.anisotropy = 4; }
  const g = new T.BufferGeometry(), nor = new Float32Array(pos.length); for (let k = 1; k < nor.length; k += 3) nor[k] = 1; g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const m = new T.MeshStandardMaterial({ map: ribs, roughness: 0.7, side: T.DoubleSide }); m.userData.keep = true; const o = new T.Mesh(g, m); o.receiveShadow = true; o.run = (t) => { ribs.offset.y = -(t % 1); }; return o;
}
const still = (parts) => { const m = new T.Mesh(bake(parts), shared); m.castShadow = m.receiveShadow = true; return thrifty(m); };
/** Everything that stands still on the board and along its edge. */
export function makeBlocks(G, look) {
  const L = G.L, parts = [], { U, V } = G; for (let c = 0; c < L.N; c++) { const x = c % L.W, z = Math.floor(c / L.W), [a, b] = G.put(x, z); if (L.pillar[c]) parts.push([look.block, null, [a, 0, b], look.block === 'bb-pond' ? [0, 0, 0] : [0, H * ((x * 3 + z) % 4), 0]]); if (L.pipe[c] >= 0) parts.push(['bb-pipe', null, [a, 0, b]]); }
  const x1 = U / 2, z1 = V / 2; for (let k = 0; k < U; k++) { const x = k - (U - 1) / 2; parts.push([look.edge, null, [x, 0, z1]], [look.edge, null, [x, 0, -z1], [0, Math.PI, 0]]); } for (let k = 0; k < V; k++) { const z = k - (V - 1) / 2; parts.push([look.edge, null, [x1, 0, z], [0, H, 0]], [look.edge, null, [-x1, 0, z], [0, -H, 0]]); }
  for (const s of [-1, 1]) for (const q of [-1, 1]) parts.push(['bb-post', null, [s * (x1 + 0.28), 0, q * (z1 + 0.28)]]); return still(parts);
}
/** What stands around the board: high things behind it, only low ones in front, where your thumb is. */
export function makeAround(G, look, seed, lamps) {
  const L = G.L, rnd = dice(seed + 17), { U, V } = G, x1 = U / 2 + 0.7, z1 = V / 2 + 0.7, o = new T.Group(), parts = [], put = (n, x, y, z, s, a = 0, c = null) => parts.push([n, c, [x, y, z], [0, a, 0], s]), taken = [], seen = (x, z) => (G.quarter ? Math.abs(x) < x1 + 11 && z < z1 + 9 && z > -z1 - 5 : Math.abs(x) < x1 + 4.5 && z < z1 + 15 && z > -z1 - 11), free = (x, z, r) => { if (!seen(x, z) || taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2] + r)) return false; taken.push([x, z, r]); return true; };
  const deep = look.high ? -7 : 0, ground = new T.Mesh(new T.PlaneGeometry(90, 90, 44, 44).rotateX(-H), look.inside ? new T.MeshStandardMaterial({ color: look.ground, roughness: 0.85 }) : snowy({ color: look.ground, vertexColors: false, emissive: 0xdfeaff, emissiveIntensity: look.look.snow || 0.05 }, 8)); ground.receiveShadow = true;
  if (!look.inside) { const p = ground.geometry.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), d = Math.max(Math.abs(x) - x1, Math.abs(z) - z1, 0); p.setY(k, deep - 0.03 + Math.min(1, d / 5) * (0.35 + 0.35 * Math.sin(x * 0.5 + z * 0.23) + 0.22 * Math.sin(z * 0.71 - x * 0.2))); } ground.geometry.computeVertexNormals(); } else { // a floor of planks, and a carpet under the board
    ground.position.y = -0.09; ground.material.map = planks(); for (const [w, c, y] of [[1.75, 0xb02f2b, -0.075], [1.5, 0xf6e3b8, -0.07], [1.34, 0x1f7a4a, -0.065], [1.08, 0xf6e3b8, -0.06], [0.98, 0xb02f2b, -0.055]]) parts.push([new T.BoxGeometry(U + w * 2, 0.04, V + w * 2), c, [0, y, 0]]);
  } o.add(ground);
  if (look.high) { // over the roofs of the town: the board lies on the biggest house of all
    const wall = new T.Mesh(new T.BoxGeometry(U + 1.1, 7, V + 1.1), new T.MeshStandardMaterial({ color: 0x8e4a4e, roughness: 0.9 })); wall.position.y = -3.52; wall.receiveShadow = true; o.add(wall); for (let k = 0; k < Math.floor(U / 1.7); k++) { const x = (k - (Math.floor(U / 1.7) - 1) / 2) * 1.75, z = -V / 2 - 0.55; for (const y of [-1.35, -3.6]) { parts.push([new T.BoxGeometry(0.98, 1.3, 0.1), 0xf3ead6, [x, y, z]], [new T.BoxGeometry(0.8, 1.12, 0.14), k * 3 % 4 === 1 ? 0x6b5a8c : 0xffc862, [x, y, z]], [new T.BoxGeometry(0.07, 1.12, 0.18), 0xf3ead6, [x, y, z]], [new T.BoxGeometry(0.8, 0.07, 0.18), 0xf3ead6, [x, y + 0.12, z]], [new T.BoxGeometry(1.16, 0.12, 0.26), 0xf4f8ff, [x, y - 0.68, z - 0.06]]); if (k * 3 % 4 !== 1) lamps.push([x, y, z - 0.2, 2.1, 0xffb040]); } }
    for (let k = 0; k < 90; k++) { const a = rnd() * 6.3, r = 6 + rnd() * 16, x = Math.sin(a) * r, z = Math.cos(a) * r; if (Math.abs(x) < x1 + 1.6 && Math.abs(z) < z1 + 1.6) continue; if (free(x, z, 1.55)) put('house', x, deep, z, 0.62 + rnd() * 0.24, Math.floor(rnd() * 4) * H + 0.1); } for (let k = 0; k < 40; k++) { const a = rnd() * 6.3, r = 6 + rnd() * 14, x = Math.sin(a) * r, z = Math.cos(a) * r; if ((Math.abs(x) > x1 + 0.7 || Math.abs(z) > z1 + 0.7) && free(x, z, 0.6)) put('tree', x, deep, z, 0.5 + rnd() * 0.25, rnd() * 6); }
  } else {
    const back = z1 + 1.6; if (look.inside) {
      const shelf = (x, z, a) => { const c = Math.cos(a), s = Math.sin(a), at = (u, y, w) => [x + u * c + w * s, y, z - u * s + w * c]; for (const y of [0.1, 1.5, 2.9]) parts.push([new T.BoxGeometry(5, 0.16, 1.2), 0x8a5530, at(0, y, 0), [0, a, 0]]); for (const u of [-2.45, 2.45]) parts.push([new T.BoxGeometry(0.16, 4, 1.2), 0x7a4826, at(u, 1.9, 0), [0, a, 0]]); const toys = ['present', 'present2', 'present3', 'snowman', 'xmas', 'sn-penguin', 'cane']; for (const y of [0.18, 1.58, 2.98]) for (let k = 0; k < 4; k++) { const n = toys[Math.floor(rnd() * toys.length)], size = /present/.test(n) ? 0.62 : n === 'sn-penguin' ? 0.8 : n === 'cane' ? 0.4 : 0.32; parts.push([n, null, at(-1.8 + k * 1.2, y, 0), [0, a + rnd() - 0.5, 0], size]); } };
      for (let k = -2; k <= 2; k++) if (seen(k * 5.3 * 0.7, z1)) shelf(k * 5.3, z1 + 3.4, 0); for (const s of [-1, 1]) for (let k = 0; k < (G.quarter ? 3 : 1); k++) shelf(s * (x1 + 2.6), z1 - 1 - k * 5.4, s * H);
      for (let k = 0; k < 26; k++) { const x = (rnd() - 0.5) * 2 * (x1 + 5), z = -z1 - 0.8 - rnd() * 5; if (free(x, z, 0.7)) put(['present', 'present2', 'present3'][k % 3], x, 0, z, 0.5 + rnd() * 0.25, rnd() * 6); } for (let k = 0; k < 8; k++) { const x = (rnd() - 0.5) * 2 * x1, z = z1 + 1 + rnd() * 0.8; if (free(x, z, 0.7)) put(['present', 'present2', 'present3'][k % 3], x, 0, z, 0.42 + rnd() * 0.2, rnd() * 6); }
    } else {
      const town = L.key === 'square'; if (town) { const l = [['sn-church', 0.95, 2.2], ['house', 0.62, 2.2], ['sn-stall', 0.95, 1.4]]; let x = -x1 - 5.5; for (let k = 0; x < x1 + 6; k++) { const [n, s, w] = l[[1, 2, 0, 1, 2, 1][k % 6]]; const z = back + (n === 'sn-stall' ? 0.2 : 1.5) + rnd() * 0.5; if (free(x, z, w * 0.8)) put(n, x, 0, z, s * (0.92 + rnd() * 0.16), Math.PI * 0 + (rnd() - 0.5) * 0.24); x += w + 0.9; } }
      for (let k = 0; k < (town ? 50 : 90); k++) { const x = (rnd() - 0.5) * 2 * (x1 + 9), z = town ? back + 4 + rnd() * 9 : back - 0.2 + rnd() * 12; if (free(x, z, 0.75)) put(rnd() < 0.15 ? 'xmas' : 'tree', x, 0.15, z, 0.5 + rnd() * 0.35, rnd() * 6); }
      for (const s of [-1, 1]) for (let k = 0; k < 26; k++) { const x = s * (x1 + 1.1 + rnd() * 9), z = (rnd() * 2 - 1) * (z1 + 3); if (free(x, z, 0.8)) put(town && k % 5 === 0 ? 'house' : 'tree', x, 0.1, z, town && k % 5 === 0 ? 0.55 : 0.45 + rnd() * 0.3, town && k % 5 === 0 ? -s * H : rnd() * 6); }
      for (let k = 0; k < 34; k++) { const x = (rnd() - 0.5) * 2 * (x1 + 6), z = -z1 - 0.9 - rnd() * 7, n = ['sn-mound', 'sn-heap', 'present', 'sn-mound', 'snowman', 'tree', 'present2'][k % 7]; if (free(x, z, 0.8)) put(n, x, 0.05, z, { 'sn-mound': 0.8, 'sn-heap': 0.7, snowman: 0.36, tree: 0.4 }[n] || 0.42, n === 'snowman' ? (rnd() - 0.5) * 0.8 : rnd() * 6); }
      for (const s of [-1, 1]) { put('sn-bench', s * (x1 - 1.6), 0, z1 + 0.75, 0.62, 0); free(s * (x1 - 1.6), z1 + 0.75, 0.8); }
    }
    for (const s of [-1, 1]) if (!look.inside) { const x = s * (x1 + 0.5), z = z1 + 0.6; put('sn-lamp', x, 0, z, 0.85); lamps.push([x, 1.9, z, 3.2, 0xffd08a]); }
  }
  for (const s of [-1, 1]) for (const q of [-1, 1]) lamps.push([s * (U / 2 + 0.28), 1.05, q * (V / 2 + 0.28), 1.5, 0xff8a6a]); if (parts.length) { const m = still(parts); m.castShadow = !look.high; o.add(m); } return o;
}

// ---------- many of the same ----------
/** n times the same toy in one go. dye: its colours can be different for each of them. */
export function many(name, n, dye = false) { const m = new T.InstancedMesh(toy(name), shared, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage); if (dye) { m.setColorAt(0, new T.Color(0xffffff)); m.instanceColor.setUsage(T.DynamicDrawUsage); } return thrifty(m); }
/** A flat round light under a present, or a red square where something is going to come down. */
export function makeSpots(n) {
  const m = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-H), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 vP;varying vec3 vC;void main(){vP=position.xz*2.;vC=instanceColor;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 vP;varying vec3 vC;uniform float t;void main(){float sq=step(1.5,vC.r+vC.g+vC.b);vec3 c;float a;
    if(sq<.5&&vC.g>0.){float r=max(abs(vP.x),abs(vP.y));c=vec3(1.,.42+.2*vC.g,.05);a=smoothstep(1.,.6,r)*(.12+.6*vC.g);}
    else if(sq>.5){c=vC;float r=length(vP);a=smoothstep(.98,.9,r)*(.28+.62*smoothstep(.7,.86,r));}
    else{float r=max(abs(vP.x),abs(vP.y)),u=vC.r;float s=smoothstep(.45,.55,fract((vP.x+vP.y)*1.6-t*1.4));c=mix(vec3(1.,.16,.12),vec3(1.,.86,.3),s*.55);a=smoothstep(.98,.92,r)*(.3+.5*u+.35*smoothstep(.74,.8,r));}
    gl_FragColor=linearToOutputTexel(vec4(c,a));}` }), n); m.setColorAt(0, new T.Color(1, 1, 1)); m.instanceColor.setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.renderOrder = 1; m.count = 0; return m;
}
/** The fire: lumps that boil and burn out. They cover what is behind them, so that you see at once where not to go. instanceColor: how hot, a number to make each one different, and how much smoke. */
export function makeFire(n) {
  const m = new T.InstancedMesh(new T.IcosahedronGeometry(1, 3), new T.ShaderMaterial({ uniforms: { t: { value: 0 } }, vertexShader: `uniform float t;varying float vF,vH,vS;varying vec3 vO;
    float lump(vec3 p,float s){return sin(p.x*4.+s+t*9.)*sin(p.y*4.6+s*2.-t*8.)*sin(p.z*4.2+s*3.+t*7.)+.45*sin(p.x*9.-s+t*11.)*sin(p.y*10.-t*13.)*sin(p.z*9.+s);}
    void main(){float s=instanceColor.g*40.;vH=instanceColor.r;vS=instanceColor.b;vO=position;float l=lump(position,s);vec4 q=modelViewMatrix*instanceMatrix*vec4(position*(1.+l*.2),1.);vec3 n=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normal);vF=dot(n,normalize(-q.xyz))+l*.22;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying float vF,vH,vS;varying vec3 vO;void main(){float h=vF*.85+vH*.55-.35;vec3 c=mix(vec3(.86,.11,.05),vec3(1.,.36,.06),smoothstep(0.,.28,h));c=mix(c,vec3(1.,.72,.12),smoothstep(.22,.5,h));c=mix(c,vec3(1.,.97,.72),smoothstep(.5,.82,h));c=mix(c,vec3(.93,.9,.98)*(.55+.45*vF),vS);gl_FragColor=linearToOutputTexel(vec4(c,1.));}` }), n); m.setColorAt(0, new T.Color(1, 1, 1)); m.instanceColor.setUsage(T.DynamicDrawUsage); m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; return m;
}
export const makeRing = (r0, r1, color, opacity = 0.9) => { const m = new T.Mesh(new T.RingGeometry(r0, r1, 40).rotateX(-H), new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })); m.renderOrder = 3; m.visible = false; return m; };

// ---------- the little people ----------
// A body, two heads (a clean one and one that has just been blown up), two arms and two legs that move by themselves, and still only one draw.
const BONES = 7, boned = (m, bones, key) => { const was = m.onBeforeCompile; m.onBeforeCompile = (s) => { if (was) was(s); s.uniforms.bones = bones; s.vertexShader = `attribute float part;uniform mat4 bones[${BONES}];\n` + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=mat3(bones[int(part+.5)])*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=(bones[int(part+.5)]*vec4(position,1.)).xyz;'); }; m.customProgramCacheKey = () => key; return m; };
const GONE = new T.Matrix4().makeScale(0, 0, 0);
/** root stands on the ground and points where it goes, rock leans and squashes. These are only places: skin is what you see. */
export function makeMan(ink, hat, crown, shade = true) {
  const spot = (up, x = 0, y = 0, z = 0) => { const o = new T.Object3D(); o.position.set(x, y, z); if (up) up.add(o); return o; }, root = spot(null), rock = spot(root), body = spot(rock), head = spot(rock, 0, 0.55, 0), arms = [-1, 1].map((s) => spot(rock, s * 0.21, 0.5, 0)), legs = [-1, 1].map((s) => spot(rock, s * 0.105, 0.21, 0));
  const hats = [...hatOn(hat, 0, 0, 0).map((h) => [h[0], h[1], 1, [0, 0.4, 0.015], 0.345]), ...(crown ? [['crown', null, 1, [0, 0.84, 0], 0.26]] : [])], list = [['bb-body', ink, 0], ['bb-head', ink, 1], ...hats, ['bb-soot', null, 2], ...hats.slice(0, 1).map((h) => [h[0], h[1], 2, h[3], h[4]]), ['bb-arm', ink, 3], ['bb-arm', ink, 4], ['bb-leg', ink, 5], ['bb-leg', ink, 6]], geo = bake(list.map((q) => [q[0], q[1], q[3] || [0, 0, 0], [0, 0, 0], q[4] || 1])), part = new Float32Array(geo.attributes.position.count); let at = 0;
  for (let k = 0; k < list.length; k++) { const l = toy(list[k][0]).attributes.position.count; part.fill(list[k][2], at, at + l); at += l; } geo.setAttribute('part', new T.BufferAttribute(part, 1));
  const bones = { value: Array.from({ length: BONES }, () => new T.Matrix4()) }, skin = new T.Mesh(geo, boned(toyMaterial(), bones, 'bomber')); skin.customDepthMaterial = boned(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }), bones, 'bomberd'); skin.castShadow = shade; skin.receiveShadow = false; skin.frustumCulled = false; const f = geo.userData.far; if (f) { skin.onBeforeShadow = (r, o, c, s, g) => g.setDrawRange(f[0], f[1]); skin.onAfterShadow = (r, o, c, s, g) => g.setDrawRange(0, f[0]); }
  return { root, rock, body, head, arms, legs, skin, bones: bones.value, soot: false };
}
/** After everything has been put in its place. */
export function settleMan(k) { k.skin.visible = k.root.visible; if (!k.root.visible) return; k.root.updateMatrixWorld(true); [k.body, k.head, k.head, k.arms[0], k.arms[1], k.legs[0], k.legs[1]].forEach((o, n) => k.bones[n].copy((n === 1 && k.soot) || (n === 2 && !k.soot) ? GONE : o.matrixWorld)); }
/** How somebody holds himself. step: how far they have walked; v: how fast, 0 to 1; joy: cheering; fear: arms up; sit: on the edge, legs hanging down; look, nod: the head. */
export function pose(k, { step = 0, v = 0, joy = 0, fear = 0, sit = 0, t = 0, look = 0, nod = 0 }) {
  const s = Math.sin(step) * v, up = Math.max(joy, fear); k.body.rotation.set(0, s * 0.16, 0); k.head.rotation.set(nod, look, Math.cos(step) * 0.05 * v + Math.sin(t * 13) * 0.08 * joy);
  k.arms.forEach((a, i) => { const q = i ? 1 : -1; a.rotation.set(s * q * 1.1 * (1 - up) - sit * 0.5 * (1 - up), 0, q * (0.32 + 0.1 * v + up * 2.35 + Math.sin(t * 15 + i * 2) * 0.35 * joy + Math.sin(t * 33 + i) * 0.4 * fear)); }); k.legs.forEach((l, i) => { const q = i ? 1 : -1; l.rotation.set(-s * q * 1.15 - sit * 1.25 + Math.sin(t * 3 + i * 1.7) * 0.16 * sit, 0, 0); });
}
