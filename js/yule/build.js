// A level as a picture: every wall, floor and door from level.js as flat squares with a painted tile
// on them, and one small map of how light it is everywhere. Shaders in the way it was done in 1993:
// no smooth corners, light in steps, and colours made of dots.
import * as T from '../../vendor/three.min.js';
import { CELL } from './level.js';
import { ray, shut } from './world.js';
import { dice } from './paint.js';

export const FINE = 4; // dots of light along one square
export const HIGH = { door: 2.8, gold: 4, red: 4, shutter: 3, secret: 2.8, closet: 2.8 }, YARD = 4; // how high doors are, and the walls outside
const SINKS = { secret: 1, closet: 1 }; // these are a piece of wall that goes down into the floor

/** For each kind of place: the walls from the floor up (a list: one of these, for a change; two lists of the same length belong together), the floor, what you climb on, its sides, the ceiling, the wall that hides a secret, and how light it is of itself. box: what you hide behind there: its sides and its top. */
const LOOK = {
  velvet: { rows: [['velvet', 'velvet', 'velvetArt'], ['velvetUp', 'velvetWin'], ['velvetUp'], ['velvetTop']], floor: 'marble', up: 'marble', side: 'step', roof: 'coffer', crack: 'velvet', dim: [0.5, 0.43, 0.46] },
  gifts: { rows: [['gifts', 'gifts', 'crates', 'gifts', 'list'], ['giftsUp', 'giftsUp', 'crates']], floor: 'boards', up: 'lid', side: 'step', roof: 'beams', crack: 'gifts', dim: [0.42, 0.36, 0.42] },
  ginger: { rows: [['ginger', 'jars', 'ginger', 'oven'], ['gingerTop']], floor: 'tiles', up: 'lid', side: 'step', roof: 'cream', crack: 'gingerCrack', dim: [0.54, 0.45, 0.42] },
  bath: { rows: [['bath', 'porthole', 'bath', 'pipes'], ['bathTop']], floor: 'water', up: 'rim', side: 'rim', roof: 'cream', crack: 'bathCrack', dim: [0.42, 0.52, 0.58] },
  planks: { rows: [['planks', 'gears', 'planks', 'panel', 'toys'], ['planksUp'], ['planksTop']], floor: 'boards', up: 'steel', side: 'step', roof: 'beams', crack: 'planks', dim: [0.44, 0.4, 0.45] },
  bricks: { rows: [['bricks', 'bricks', 'bricksWin', 'bricks', 'poster'], ['bricksTop']], floor: 'snow', up: 'snow', side: 'step', roof: 'beams', crack: 'bricks', dim: [0.5, 0.56, 0.84], high: ['bricks', 'bricks', 'bricksWin'] },
  timber: { rows: [['timber', 'timberWin', 'timber', 'timberShop', 'timberWin', 'timberDoor'], ['timberTop']], floor: 'cobble', up: 'snow', side: 'bricks', roof: 'beams', crack: 'timberCrack', dim: [0.46, 0.52, 0.8], high: ['timber', 'timberWin'] },
  post: { rows: [['post', 'postWall', 'postStamp', 'post', 'postDesk'], ['postUp'], ['postUp', 'postTop', 'postTop', 'postUp', 'postTop']], floor: 'lino', up: 'lid', side: 'step', roof: 'cream', crack: 'postCrack', dim: [0.46, 0.44, 0.4], box: ['crates', 'lid'] },
  store: { rows: [['store', 'storeBalls', 'store', 'storeSale'], ['storeUp', 'storeBack', 'storeUp', 'storeBack'], ['storeTop']], floor: 'puzzle', up: 'puzzle', side: 'wrap', roof: 'cream', crack: 'storeCrack', dim: [0.56, 0.5, 0.62], box: ['storeBalls', 'puzzle'] },
  cabin: { rows: [['cabin', 'cabinWin', 'cabinSeat', 'cabinWin'], ['cabinTop']], floor: 'rug', up: 'lid', side: 'step', roof: 'ribs', crack: 'cabinCrack', dim: [0.46, 0.38, 0.36], box: ['giftsUp', 'lid'] },
  wagon: { rows: [['steel'], ['steel']], floor: 'grit', up: 'lid', side: 'crates', roof: 'beams', crack: 'steel', dim: [0.44, 0.5, 0.78], box: ['crates', 'lid'] },
  canvas: { rows: [['canvasLow', 'canvasLow', 'canvasTed', 'canvasLow'], ['canvas'], ['canvas'], ['canvasTop']], floor: 'sawdust', up: 'ring', side: 'canvasLow', roof: 'canvas', crack: 'canvasCrack', dim: [0.5, 0.42, 0.42] },
  ice: { rows: [['ice', 'iceGem', 'ice', 'ice', 'iceDuck'], ['iceUp', 'iceUp'], ['iceTop']], floor: 'snow', up: 'snow', side: 'ice', roof: 'iceUp', crack: 'iceCrack', dim: [0.36, 0.5, 0.72], box: ['ice', 'slick'] },
  rock: { rows: [['rock', 'rockProp', 'rock', 'rock', 'rockProp', 'rock', 'rockVein'], ['rock', 'rock', 'rockVein', 'rock', 'rock', 'rock'], ['rockTop']], floor: 'gravel', up: 'gravel', side: 'rock', roof: 'rock', crack: 'rockCrack', dim: [0.42, 0.34, 0.32], box: ['crates', 'lid'] },
  lab: { rows: [['lab', 'labScreen', 'labPipes', 'lab', 'labTank'], ['labUp'], ['labTop']], floor: 'grate', up: 'steel', side: 'steel', roof: 'steel', crack: 'labCrack', dim: [0.46, 0.49, 0.58], box: ['steel', 'grate'] },
};
/** Tiles that give light: which colour, how far, how much it flickers. */
const WARM = 0xffc878, FIRE = 0xff7828, SHINE = { oven: [FIRE, 5, 0.6], bricksWin: [WARM, 4, 0], timberWin: [WARM, 4.5, 0], timberShop: [WARM, 6, 0], rockProp: [WARM, 5, 0.3], iceGem: [0x70f0f0, 5.5, 0], labTank: [0x50e090, 5, 0], labScreen: [0x50d070, 3.5, 0.2], cabin: [WARM, 4, 0.1] };
/** Tiles that move. */
const MOVES = { water: 1000, belt: 2000, cocoa: 3000, rush: 4000 };
const rgb = (c) => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

/** Builds everything that stands still in a level, and its doors and buttons. at: where each tile is on the big picture. */
export function rooms(L, at) {
  const R = dice(11), open = new Set(L.doors.map((d) => d.id)), glows = [], idx = (x, y) => (x < 0 || y < 0 || x >= L.w || y >= L.h ? -1 : y * L.w + x), part = (i) => L.parts[L.part[i]], rim = (P, along) => (Array.isArray(P.rim) ? P.rim[along] : P.rim) || YARD;
  const look = (i) => LOOK[part(i).wall], kind = (i) => (L.door[i] >= 0 ? L.doors[L.door[i]].kind : null), top = (i, along = 0) => { const P = part(i), roof = P.roof || rim(P, along), k = kind(i); return k ? Math.min(HIGH[k], P.roof || YARD) : roof; }, ground = (i) => (L.crate[i] === 2 ? 0 : L.floor[i]);
  /** Which row of tiles goes n squares up a wall this high. */
  const row = (K, n, high) => K.rows[n && (n + 1) * CELL >= high - 0.01 ? K.rows.length - 1 : Math.min(n, Math.max(1, K.rows.length - 2))];
  /** The wall over a door that is a secret looks just like the door itself, or it would be no secret. */
  const plain = (K, high) => (n) => row(K, n, high)[0];
  const sheet = () => ({ pos: [], uv: [], pic: [], lit: [], n: 0 });
  /** One square: a corner, along u, along v (from its bottom left), a tile, which part of the tile, how bright this side is, and where to look up the light. */
  const quad = (s, p, u, v, tile, [u0, v0, u1, v1], bright, lm) => {
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { s.pos.push(p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b, p[2] + u[2] * a + v[2] * b); s.uv.push(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b); s.pic.push(tile, bright); s.lit.push(lm ? lm[0] : p[0] + u[0] * a + v[0] * b, lm ? lm[1] : p[2] + u[2] * a + v[2] * b, lm ? lm[2] : 0, lm ? lm[3] : 0); } s.n += 6;
  };
  /** A piece of wall between two heights, on the side of a square that faces (nx, ny). */
  const side = (s, x, y, nx, ny, z0, z1, pick, whole = false) => {
    const bright = nx ? 0.86 : 1, w = CELL, c = [(x + 0.5) * CELL + nx, (y + 0.5) * CELL + ny], ux = ny ? ny : 0, uy = nx ? -nx : 0, a = [c[0] - ux, z0, c[1] - uy], n0 = whole ? 0 : Math.floor(z0 / CELL + 1e-6), n1 = whole ? 1 : Math.ceil(z1 / CELL - 1e-6);
    for (let n = n0; n < n1; n++) { const lo = whole ? z0 : Math.max(z0, n * CELL), hi = whole ? z1 : Math.min(z1, (n + 1) * CELL), t = pick(Math.max(0, n)); quad(s, [a[0], lo, a[2]], [ux * w, 0, uy * w], [0, hi - lo, 0], at[t], whole ? [0, 1, 1, 0] : [0, 1 - (lo - n * CELL) / CELL, 1, 1 - (hi - n * CELL) / CELL], bright, null); const k = s.lit.length - 24; for (let q = 0; q < 6; q++) { s.lit[k + q * 4 + 2] = nx * 0.25; s.lit[k + q * 4 + 3] = ny * 0.25; } }
  };
  const flat = (s, x, y, z, tile, bright, down = false, uv = [0, 0, 1, 1]) => { const X = x * CELL, Y = y * CELL; if (down) quad(s, [X, z, Y], [CELL, 0, 0], [0, 0, CELL], tile, uv, bright, null); else quad(s, [X, z, Y + CELL], [CELL, 0, 0], [0, 0, -CELL], tile, [uv[0], uv[3], uv[2], uv[1]], bright, null); };
  const S = sheet(), DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [cx0, cy0, cx1, cy1] = L.carpet || [9, 9, 0, 0]; // a red carpet, two squares wide
  for (let y = 0; y < L.h; y++) for (let x = 0; x < L.w; x++) {
    const i = idx(x, y), tree = L.wall[i] === 2; if (L.wall[i] === 1) continue; const P = part(i), K = look(i), z = tree ? 0.5 : ground(i), box = K.box || ['box', 'lid'], roof = top(i), door = L.door[i] >= 0 && L.doors[L.door[i]], outside = !P.roof;
    const red = x >= cx0 && x <= cx1 && y >= cy0 && y <= cy1, half = red ? [(x - cx0) / 2, (y % 2) / 2, (x - cx0 + 1) / 2, (y % 2) / 2 + 0.5] : [0, 0, 1, 1];
    // The floor.
    if (L.crate[i] === 1) flat(S, x, y, z, at[box[1]], 1); else if (L.belt[i]) { const [bx, by] = L.belt[i], n = S.uv.length; flat(S, x, y, z + 0.03, at.belt + MOVES.belt, 1); for (let q = 0; q < 6; q++) { const u = S.uv[n + q * 2] - 0.5, v = S.uv[n + q * 2 + 1] - 0.5; S.uv[n + q * 2] = 0.5 + (-by * u + bx * v); S.uv[n + q * 2 + 1] = 0.5 - (bx * u + by * v); } } else { const t = tree ? 'wrap' : red ? 'carpet' : L.pool[i] ? 'cocoa' : L.slick[i] ? 'slick' : z > 0 ? K.up : at[P.floor] !== undefined ? P.floor : K.floor; flat(S, x, y, z, at[t] + (MOVES[t] || 0), 1, false, half); if (L.pool[i] && (x + y * 2) % 4 === 0) glows.push([x + 0.5, y + 0.5, 0.3, 0xff9040, 4.5, null, 0.25]); }
    if (P.roof || door) flat(S, x, y, roof, at[P.roof ? K.roof : 'beams'], 0.72, true);
    for (const [dx, dy] of DIRS) {
      const j = idx(x + dx, y + dy), high = outside && !door ? top(i, dy ? 1 : 0) : roof, up = L.front && y === L.front && dy < 0 && outside, face_ = (lo, hi, pick, whole) => side(S, x + dx, y + dy, -dx, -dy, lo, hi, pick, whole);
      if (L.wall[j] === 1 || j < 0) {
        const h = Math.floor(R() * 1000), lo = z < 0 ? z : Math.max(0, z); if (door) { face_(0, roof, () => (door.kind === 'gold' ? 'velvetUp' : door.kind === 'red' || door.kind === 'shutter' ? 'steel' : 'step')); continue; }
        if (up) { const l = K.high; face_(lo, 8, (n) => (n === 3 ? K.rows[K.rows.length - 1][0] : n && (x + n) % 3 === 0 ? l[l.length - 1] : n ? l[0] : K.rows[0][h % K.rows[0].length])); continue; } /* the front of a big building */ const pick = (n) => { const l = row(K, n, high); return l[(l.length === K.rows[0].length ? h : h + n) % l.length]; };
        face_(lo, high, pick); const lit = SHINE[pick(0)]; if (lit && high > 1.5) glows.push([x + 0.5 + dx * 0.2, y + 0.5 + dy * 0.2, 1, lit[0], lit[1], null, lit[2]]); continue;
      }
      const zj = L.wall[j] === 2 ? 0.5 : ground(j); if (zj > z + 0.01 && !(L.crate[i] === 1 && L.crate[j] === 1)) { const B = look(j).box || ['box']; if (L.crate[j] === 1) face_(z, zj, () => B[0], true); else if (L.wall[j] === 2) face_(z, zj, () => 'wrap', true); else side(S, x + dx, y + dy, -dx, -dy, z, zj, () => look(j).side); }
      const rj = top(j, dy ? 1 : 0), roofed = part(j).roof || L.door[j] >= 0; if (up) face_(rj, 8, (n) => (n === 3 ? K.rows[K.rows.length - 1][0] : K.high[0])); else if (roofed && rj < high - 0.01) { const h = Math.floor(R() * 1000), hides = SINKS[kind(j)]; face_(rj, high, hides ? plain(K, high) : (n) => { const l = row(K, n, high); return l[n ? (h + n) % l.length : 0]; }); }
    }
  }
  // Doors slide up into the wall. A secret one is a whole block that sinks into the floor.
  const doors = L.doors.map((D) => {
    const s = sheet(), h = Math.max(...D.cells.map(([x, y]) => top(idx(x, y)))), slab = { gold: ['gate', 'lock'], red: ['gateRed', 'lockRed'], shutter: ['shutter', 'shutter'] }[D.kind] || ['door', 'door']; for (const [n, [x, y]] of D.cells.entries()) {
      const across = shut(L, idx(x - 1, y), open) || (L.door[idx(x - 1, y)] === D.id); // the way through runs up and down the map
      if (SINKS[D.kind]) { for (const [dx, dy] of DIRS) { const j = idx(x + dx, y + dy); if (j < 0 || L.wall[j] || L.door[j] === D.id) continue; const K = look(j); side(s, x, y, dx, dy, 0, h, (q) => (!q && D.kind === 'secret' ? K.crack : plain(K, top(j, dy ? 1 : 0))(q))); } flat(s, x, y, h - 0.02, at.step, 0.8); continue; }
      const t = slab[n ? 1 : 0], c = [(x + 0.5) * CELL, (y + 0.5) * CELL], e = 0.16, b = CELL / 2, pair = D.kind === 'gold' || D.kind === 'red';
      for (const k of [1, -1]) { const flip = pair && k < 0, uv = flip ? [1, 1, 0, 0] : [0, 1, 1, 0]; if (across) quad(s, [c[0] - b * k, 0, c[1] + e * k], [CELL * k, 0, 0], [0, h, 0], at[t], uv, 1, [c[0], c[1], 0, 1.3 * k]); else quad(s, [c[0] + e * k, 0, c[1] + b * k], [0, 0, -CELL * k], [0, h, 0], at[t], uv, 0.86, [c[0], c[1], 1.3 * k, 0]); }
      if (across) quad(s, [c[0] - b, 0, c[1] - e], [CELL, 0, 0], [0, 0, e * 2], at.step, [0, 0, 1, 0.2], 0.6, [c[0], c[1], 0, 1.3]); else quad(s, [c[0] - e, 0, c[1] - b], [e * 2, 0, 0], [0, 0, CELL], at.step, [0, 0, 0.2, 1], 0.6, [c[0], c[1], 1.3, 0]);
    }
    return { id: D.id, kind: D.kind, h, sinks: !!SINKS[D.kind], geometry: pack(s) };
  });
  // A button on the wall, before and after somebody has pushed it.
  const buttons = L.buttons.map((b) => { const one = (t, out) => { const s = sheet(), w = 0.95, [dx, dy] = [b.dx, b.dy], c = [(b.cx + 0.5 + dx * 0.5) * CELL + dx * out, (b.cy + 0.5 + dy * 0.5) * CELL + dy * out], u = [dy, 0, -dx]; quad(s, [c[0] - (u[0] * w) / 2, 0.85, c[1] - (u[2] * w) / 2], [u[0] * w, 0, u[2] * w], [0, w, 0], at[t], [0, 1, 1, 0], 1.1, [c[0] + dx * 0.3, c[1] + dy * 0.3, 0, 0]); return pack(s); }; return { on: b.on, off: one('button', 0.07), pressed: one('pressed', 0.03) }; });
  for (const b of L.buttons) glows.push([b.cx + 0.5 + b.dx * 0.7, b.cy + 0.5 + b.dy * 0.7, 1.4, 0xff7060, 3, null, 0]); for (const e of L.exit) glows.push([e.x / CELL, e.y / CELL, 2, 0x80ffa0, 7, null, 0]);
  const lamps = [...L.lamps, ...glows], over = (x, y) => part(idx(Math.floor(x), Math.floor(y))).roof || YARD; return { walls: pack(S), doors, buttons, light: lightmap(L, lamps, open), lamps: lamps.filter((l) => l[5]).map(([x, y, , , , kind]) => ({ x: x * CELL, y: y * CELL, z: kind === 'candles' || kind === 'post' ? 0 : over(x, y), kind })) };
}
function pack(s) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(s.pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(s.uv, 2)); g.setAttribute('pic', new T.Float32BufferAttribute(s.pic, 2)); g.setAttribute('lit', new T.Float32BufferAttribute(s.lit, 4)); return g; }

/** How light it is, for every half metre. The fourth number: how much of that flickers. */
export function lightmap(L, lamps, open) {
  const w = L.w * FINE, h = L.h * FINE, sum = new Float32Array(w * h * 4), f = CELL / FINE, inside = (x, y) => { const i = Math.floor(y / FINE) * L.w + Math.floor(x / FINE); return L.wall[i] !== 1; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!inside(x, y)) continue; const i = Math.floor(y / FINE) * L.w + Math.floor(x / FINE), P = L.parts[L.part[i]], a = LOOK[P.wall].dim, D = P.dim || 1, q = (y * w + x) * 4; for (let n = 0; n < 3; n++) sum[q + n] = a[n] * D; }
  for (const [lx, ly, , c, far, , flick] of lamps) {
    const px = lx * CELL, py = ly * CELL, [r, g, b] = rgb(c); for (let y = Math.max(0, Math.floor((py - far) / f)); y <= Math.min(h - 1, (py + far) / f); y++) for (let x = Math.max(0, Math.floor((px - far) / f)); x <= Math.min(w - 1, (px + far) / f); x++) {
      if (!inside(x, y)) continue; const wx = (x + 0.5) * f, wy = (y + 0.5) * f, d = Math.hypot(wx - px, wy - py); if (d >= far || (d > 0.1 && ray(L, px, py, 1.9, (wx - px) / d, (wy - py) / d, 0, d - 0.02, open).hit)) continue; const k = 0.95 * (1 - d / far) ** 1.6, q = (y * w + x) * 4; sum[q] += r * k; sum[q + 1] += g * k; sum[q + 2] += b * k; sum[q + 3] += flick * k;
    }
  }
  const out = new Uint8Array(w * h * 4), corner = (x, y) => { let n = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) if (x + a < 0 || y + b < 0 || x + a >= w || y + b >= h || !inside(x + a, y + b)) n++; return n; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (!inside(x, y)) continue; const q = (y * w + x) * 4, all = sum[q] + sum[q + 1] + sum[q + 2], dim = 1 - Math.min(5, corner(x, y)) * 0.07; for (let n = 0; n < 3; n++) out[q + n] = Math.min(255, sum[q + n] * dim * 140); out[q + 3] = Math.min(255, (sum[q + 3] / (all / 3 + 0.01)) * 255); }
  // Inside a wall it is as light as next to it, or else the dark would leak out along every skirting board.
  for (let n = 0; n < 2; n++) { const was = out.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = (y * w + x) * 4; if (was[q] + was[q + 1] + was[q + 2]) continue; let c = 0; const s = [0, 0, 0, 0]; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const p = (Y * w + X) * 4; if (!(was[p] + was[p + 1] + was[p + 2])) continue; c++; for (let k = 0; k < 4; k++) s[k] += was[p + k]; } if (c) for (let k = 0; k < 4; k++) out[q + k] = s[k] / c; } }
  const t = new T.DataTexture(out, w, h); t.magFilter = t.minFilter = T.LinearFilter; t.colorSpace = T.NoColorSpace; t.needsUpdate = true; t.data_ = out; return t;
}
/** A picture as a texture whose dots stay dots. */
export function dots(p, repeat = false) { const t = new T.DataTexture(new Uint8Array(p.d.buffer), p.w, p.h); t.magFilter = t.minFilter = T.NearestFilter; t.colorSpace = T.NoColorSpace; if (repeat) t.wrapS = T.RepeatWrapping; t.needsUpdate = true; return t; }

// ---------- how it is drawn ----------
/** What all shaders know: the light everywhere, up to four flashes, and how far into the dark you can see. */
export const LIGHT = `uniform sampler2D light;uniform vec2 size;uniform float time,flick;uniform vec4 lamp[4];uniform vec3 glow[4];uniform vec3 eye;
float grid(vec2 p){vec2 q=mod(floor(p),4.);vec2 a=mod(q,2.),b=floor(q*.5);return (4.*mod(2.*a.x+3.*a.y,4.)+mod(2.*b.x+3.*b.y,4.)+.5)/16.;}
vec3 bright(vec2 at,vec3 p){vec4 l=texture2D(light,at/size);vec3 c=l.rgb*1.82*(1.-l.a*flick);for(int i=0;i<4;i++){float d=length(p-lamp[i].xyz)/lamp[i].w;if(d<1.)c+=glow[i]*(1.-d)*(1.-d);}return c/(1.+length(p-eye)*.017);}
vec3 few(vec3 c){return floor(min(c,1.)*22.+grid(gl_FragCoord.xy))/22.;}`;
export const knobs = () => ({ light: { value: null }, size: { value: new T.Vector2() }, time: { value: 0 }, flick: { value: 0 }, lamp: { value: Array.from({ length: 4 }, () => new T.Vector4(0, -99, 0, 1)) }, glow: { value: Array.from({ length: 4 }, () => new T.Vector3()) }, eye: { value: new T.Vector3() } });
export const wallpaper = (map, U) => new T.ShaderMaterial({
  uniforms: { ...U, map: { value: map }, lift: { value: 0 } }, side: T.FrontSide,
  vertexShader: 'attribute vec2 pic;attribute vec4 lit;varying vec2 vU,vP,vL;varying vec3 vW;void main(){vU=uv;vP=pic;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vL=lit.xy+lit.zw;gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `uniform sampler2D map;varying vec2 vU,vP,vL;varying vec3 vW;${LIGHT}
    void main(){float t=floor(vP.x+.5),kind=floor(t/1000.);t-=kind*1000.;vec2 u=vU;if(kind==1.){u+=vec2(sin(time*.8+u.y*6.283)*.06,time*.05);}else if(kind==2.)u.y+=time*.85;else if(kind==3.)u+=vec2(sin(time*.5+u.y*6.283)*.09,sin(time*.37+u.x*6.283)*.07+time*.02);else if(kind==4.)u.x+=time*1.6;
      vec2 f=(floor(fract(u)*64.)+.5)/64.;vec4 c=texture2D(map,(vec2(mod(t,16.),floor(t/16.))+f)/vec2(16.,8.));vec3 k=bright(vL,vW)*vP.y;float g=0.;if(c.a<.99){g=1.;if(c.a>.72)g=step(-.2,sin(time*2.6+floor(vL.x*2.+u.x*9.)*2.4+floor(vL.y*2.)*1.7));}
      gl_FragColor=vec4(few(c.rgb*max(k,vec3(g))),1.);}`,
});
/** Everything that always faces you. Its light is that of the spot it stands on. */
export const cards = (map, U) => new T.ShaderMaterial({
  uniforms: { ...U, map: { value: map } }, side: T.DoubleSide,
  vertexShader: 'attribute vec4 spot,tint;varying vec2 vU;varying vec4 vT;varying vec3 vW,vS;void main(){vU=uv;vT=tint;vS=spot.xyz;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D map;varying vec2 vU;varying vec4 vT;varying vec3 vW,vS;${LIGHT}
    void main(){vec4 c=texture2D(map,vU);if(c.a<.2||(c.a<.45&&grid(gl_FragCoord.xy)<.5))discard;float g=c.a<.99&&c.a>.45?1.:0.;vec3 k=max(max(bright(vS.xy,vW),vec3(g)),vec3(fract(vT.a)*1.02));vec3 q=c.rgb*vT.rgb*k;if(vT.a>=1.)q=mix(q,vec3(1.),.75);gl_FragColor=vec4(few(q),1.);}`,
});
export const heaven = (map, U) => new T.ShaderMaterial({ uniforms: { ...U, map: { value: map }, aim: { value: new T.Vector4() } }, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: `uniform sampler2D map;uniform vec4 aim;varying vec2 vP;${LIGHT} void main(){float a=(aim.x+atan(vP.x*aim.z))/6.2832*2.;float y=(aim.y+atan(vP.y*aim.w))/1.05;gl_FragColor=vec4(few(texture2D(map,vec2(a,clamp(.93-y,.004,.996))).rgb),1.);}` });
