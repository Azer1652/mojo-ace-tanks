// Storm the fort: the rules. Everybody together against a giant snowman who has taken all the Christmas presents. Three stages: his wall with elves on it, the second
// line in the courtyard, and then the giant himself. The middle of the fort is always at (0, 0), and the people stand around it with their own walls: when they run on,
// the fort moves on underneath, see castle.js. As in sim.js: every device works out what a ball hits, so only + - * / and square roots, and whole numbers on the line.
import { KINDS, SNOW, LOW, TALL, BODY, out, whereAt, placeOf, upAt, spared } from './sim.js';

export const STAGES = 3, NAMES = ['The wall', 'The courtyard', 'The giant'];
export const DOWN = 5; // an elf that has fallen over (the others are as in sim.js: DUCK, UP, THROW)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), round = (v) => Math.round(v * 1e4) / 1e4;

/** How hard it is. warn: ticks between seeing what the giant is up to and feeling it. open: how long he sees stars afterwards. gap: then he thinks for a while.
    rest, hold, err: how long an elf sits, stands there with a ball, and how far off he throws. away: how long an elf who fell stays away. back: how much of the fort is built up again when
    everybody is under the snow for more than `grace` ticks. need: how much it takes, for one person, to get through each of the stages.
    many: so many times as much for one, two, ... eight people: measured, so that a few have as good a chance as many. */
export const LEVELS = {
  easy: { name: 'Easy', warn: 138, open: 260, gap: [230, 340], rest: [170, 290], hold: 80, err: 0.085, away: 560, back: 0.12, soft: [14, 3, 0.86], grace: 190, need: [47, 58, 51], many: [1, 2.05, 2.91, 3.93, 4.68, 5.68, 6.45, 7.33] },
  normal: { name: 'Normal', warn: 108, open: 200, gap: [180, 280], rest: [110, 210], hold: 58, err: 0.055, away: 450, back: 0.2, soft: [10, 1.5, 0.94], grace: 160, need: [94, 115, 105], many: [1, 2, 2.87, 3.85, 4.64, 5.54, 6.31, 7.12] },
  hard: { name: 'Hard', warn: 84, open: 150, gap: [130, 210], rest: [70, 145], hold: 44, err: 0.034, away: 350, back: 0.3, soft: [6, 0.6, 0.96], grace: 130, need: [120, 146, 133], many: [1, 1.96, 2.82, 3.76, 4.59, 5.43, 6.17, 6.92] },
};
/** Who falls behind gets some help: the giant grows tired, so that what you do counts for more. Without this a group that is only a little slower than another
 *  never wins, however often it tries. PLAN: how far along a group should be after each stage. soft: how fast the help grows, how far, and by what part of the night they should be done. */
const PLAN = [0, 0.24, 0.55, 1];
export function tired(level, stage, left, used) { const [fast, most, end] = LEVELS[level].soft, far = (PLAN[stage - 1] + (PLAN[stage] - PLAN[stage - 1]) * (1 - left)) * end; return 1 + Math.max(0, Math.min(most, (used - far - 0.02) * fast)); }
export const levelOf = (set) => (LEVELS[set.fortHard] ? set.fortHard : 'normal');
export const NIGHT = 330; // seconds until the children wake up: then the giant has won
export const need = (level, stage, n) => LEVELS[level].need[stage - 1] * LEVELS[level].many[clamp(n, 1, 8) - 1];
/** How long everybody may be under the snow before the giant blows them away. Alone that is every time you are hit, so then it takes longer: whoever taps is out in time. */
export const graceFor = (level, n) => LEVELS[level].grace * (n < 2 ? 1.25 : 1);
/** How many elves help the giant. In the end most of them have gone into hiding. */
export const foesFor = (stage, n) => (stage === 1 ? 1 + Math.ceil(n * 0.75) : stage === 2 ? 2 + Math.ceil(n * 0.75) : Math.ceil(n * 0.5));

// ---------- where everything is ----------
export const AWAY = 12, NEXT = 3.85; // how far from the middle people stand, and how far from each other
/** Where the walls of n people stand: a bow around the front of the fort. Only the referee works this out. */
export const layFort = (n) => Array.from({ length: n }, (_, i) => { const a = ((i - (n - 1) / 2) * NEXT) / AWAY; return { x: round(Math.sin(a) * AWAY), z: round(Math.cos(a) * AWAY), a: round(a), s: round(Math.sin(a)), c: round(Math.cos(a)) }; });
export const RING = 4.2, COLUMNS = 12, SPAN = 1.3, STAND = 3.35; // the wall of the fort: how far from the middle, in how many pieces, how far round (radians, to both sides); and where the elves stand
/** Per stage: how high a block is, how many there are on top of each other, how many of those can go before the whole thing comes down, which pieces there are, and how high the elves stand. */
export const WALLS = [null, { high: 0.6, rows: 4, least: 2, on: Array(COLUMNS).fill(1), floor: 1.4 }, { high: 0.5, rows: 2, least: 0, on: [1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1], floor: 0 }, { high: 0.5, rows: 2, least: 0, on: [1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 1], floor: 0 }];
const TAN = Array.from({ length: COLUMNS + 1 }, (_, c) => round(Math.tan((c / COLUMNS) * 2 * SPAN - SPAN)));
export const angleOf = (c) => ((c + 0.5) / COLUMNS) * 2 * SPAN - SPAN;
export const POST = Array.from({ length: COLUMNS }, (_, c) => ({ s: round(Math.sin(angleOf(c))), c: round(Math.cos(angleOf(c))) }));
/** Which piece of the wall is that way? -1: none. */
export function pieceAt(x, z) { if (z <= 0) return -1; const u = x / z; if (u < TAN[0] || u >= TAN[COLUMNS]) return -1; let c = 0; while (u >= TAN[c + 1]) c++; return c; }
export const wallFor = (stage) => WALLS[stage].on.map((q) => q * WALLS[stage].rows);

// ---------- the giant ----------
export const GIANT = { low: 1.8, wide: 2, mid: 3.5, round: 1.55, head: 4.85, big: 1.4, nose: 1.5 }; // the middle and the size of his two halves and his head, and how far his carrot sticks out
export const FLY = 55, WAVE = 22, BLOW = 16, LATE = 24, EARLY = 8; // ticks: a boulder in the air; from his boots to your wall; from his mouth to your wall; and how much too late or too early a ball may be for the open moment
/** What he can do, and what helps. */
export const TRICKS = { boulder: { say: 'Run!', icon: '🏃' }, stomp: { say: 'Duck!', icon: '⬇️' }, breath: { say: 'Into his mouth!', icon: '🎯' } };
export const resting = (k = 0) => ({ kind: '', k, warn: 0, hit: 0, from: k, till: k, s: 0, c: 1, to: [], choke: 0, rage: 0 });
/** The whole plan of an attack that begins at tick k: everybody can work out from this what he does at any moment. a: which way he looks. to: [who, which place] for the boulders. */
export function attack(level, kind, k, { a = 0, to = [], rage = 0 } = {}) {
  const L = LEVELS[level], warn = Math.round(L.warn * (rage ? 0.78 : 1) * (kind === 'breath' ? 1.35 : 1)), hit = k + warn + (kind === 'boulder' ? FLY : kind === 'stomp' ? WAVE : BLOW), from = hit + (kind === 'breath' ? 62 : 26);
  return { kind, k, warn, hit, from, till: from + Math.round(L.open * (rage ? 0.85 : 1)), s: round(Math.sin(a)), c: round(Math.cos(a)), to, choke: 0, rage };
}
/** Snowballs in his mouth: he chokes, and the storm is off. He needs longer to get over that. */
export function choked(level, g, k) { return { ...g, choke: k, hit: 0, from: k + 12, till: k + 12 + Math.round(LEVELS[level].open * 1.35) }; }
/** How many of them does he swallow? */
export const swallows = (n) => 1 + Math.ceil(n * 0.7);
/** Does he see stars at tick k? `more`: how many ticks too late still counts. */
export const isOpen = (g, k, more = 0) => !!g.kind && g.from > 0 && k >= g.from - (more ? EARLY : 0) && k <= g.till + more;
export const inhales = (g, k) => g.kind === 'breath' && !g.choke && k >= g.k + 18 && k <= g.k + g.warn + 6;
/** How far he hangs forward while he sees stars, 0..1. */
export const bows = (g, k) => (g.kind ? clamp(Math.min((k - g.from) / 16, (g.till + 14 - k) / 14), 0, 1) : 0);
/** Seeing stars, he sways to and fro: -1..1. */
export function sways(g, k) { const b = bows(g, k); if (!b) return 0; let t = (((k - g.from) % 132) + 132) % 132 / 66; if (t > 1) t = 2 - t; return (t * t * (3 - 2 * t) * 2 - 1) * b; }
/** The middle of his head at tick k. */
export function headAt(g, k, p = {}) { const b = bows(g, k), w = sways(g, k) * 0.6; p.x = g.s * b * 1.25 + g.c * w; p.z = g.c * b * 1.25 - g.s * w; p.y = GIANT.head - b * 0.85; return p; }
export function noseAt(g, k, p = {}) { headAt(g, k, p); p.x += g.s * GIANT.nose; p.z += g.c * GIANT.nose; return p; }

// ---------- the elves of the giant ----------
export const newFoe = (c, k = 0) => ({ c, act: 0, k, until: 0, gift: 0 });
/** How far an elf has come up: as with people, but they stand there longer. */
export const foeUp = (f, k) => (f.act === DOWN ? 0 : upAt(f, k));
export const foeAt = (f, stage) => { const q = POST[f.c]; return { x: q.s * STAND, z: q.c * STAND, y: WALLS[stage].floor }; };

// ---------- what a ball does ----------
/** How much a ball does: the longer you packed it, the more. */
export const power = (b) => (b.kind === 'giant' ? 9 : b.kind === 'ice' ? 4.5 : b.kind === 'fan' ? 1.6 : 0.75 + (b.r / 1000 - 0.12) * 12.7) * (1 + (b.b || 0) / 140);
export const WORTH = { brick: 1, elf: 3, open: 1.25, nose: 3, shut: 0.12 };
/** What ball b is worth when it hits this. stage 3 is only about the giant; before that he shakes his own wall when he sees stars. */
export const worth = (Z, b, what, k) => { const w = power(b); if (what === 'brick') return Z.stage < 3 ? w * WORTH.brick : 0; if (what === 'elf') return Z.stage < 3 ? WORTH.elf + w * 0.5 : 0; const open = isOpen(Z.g, k, LATE); return open ? w * (what === 'nose' ? WORTH.nose : WORTH.open) : Z.stage < 3 ? 0 : b.kind === 'giant' ? w * 0.6 : w * WORTH.shut; };

const H = {}, N = {};
/** The nearest a ball comes to (x, y, z) between p and q: when (0..1), if that is nearer than r. -1: never. */
function near(p, q, x, y, z, r) { const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l = dx * dx + dy * dy + dz * dz || 1e-9, t = clamp(((x - p.x) * dx + (y - p.y) * dy + (z - p.z) * dz) / l, 0, 1), a = p.x + dx * t - x, b = p.y + dy * t - y, c = p.z + dz * t - z; return a * a + b * b + c * c < r * r ? t : -1; }
/** What a ball of our people meets in the fort between two ticks, for strike() in sim.js. Z: { stage, wall, foes, g }. F: as there. hit(t, what, i, more). */
export function meets(Z, F, b, k, p, q, hit) {
  if (b.i < 0) return; const r = b.r / 1000, W = WALLS[Z.stage], K = KINDS[b.kind], d0 = Math.sqrt(p.x * p.x + p.z * p.z), d1 = Math.sqrt(q.x * q.x + q.z * q.z);
  // Friends under the snow: a ball helps them out.
  for (let i = 0; i < F.men.length; i++) { const m = F.men[i], o = F.forts[i]; if (i === b.i || !o || m.out || m.act !== SNOW || q.y > 1.7 + r || K.rolls) continue; const s = out(o, whereAt(m, k), 0), t = near(p, q, s.x, clamp(q.y, 0.2, 1.35), s.z, 0.6 + r); if (t >= 0) hit(t, 'pal', i); }
  if (d1 > 7) return;
  if (d0 > RING && d1 <= RING && !(b.past && b.past.includes(-1))) { const t = (d0 - RING) / (d0 - d1), x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t, y = p.y + (q.y - p.y) * t, c = pieceAt(x, z); if (c >= 0 && Z.wall[c] > 0 && y - r * 0.5 < Z.wall[c] * W.high) hit(t, 'brick', -1, { c }); }
  for (let j = 0; j < Z.foes.length; j++) {
    const f = Z.foes[j]; if (f.act === DOWN) continue; const s = POST[f.c], up = foeUp(f, k), top = W.floor + LOW + (TALL - LOW) * up + r * 0.7, wide = K.rolls ? r + 0.3 : BODY + 0.1 + r * 0.8 + (b.b || 0) * 0.0022, x = s.s * STAND, z = s.c * STAND, y = clamp(q.y, W.floor, top), t = near(p, q, x, y, z, wide); if (t >= 0 && (up > 0.3 || K.rolls || K.through || Z.wall[f.c] * W.high < W.floor + 0.9)) hit(t, 'elf', j);
  }
  const n = noseAt(Z.g, k, N); let t = near(p, q, n.x, n.y, n.z, 0.5 + r + (b.b || 0) * 0.002); if (t >= 0) hit(t, 'nose', -1); const h = headAt(Z.g, k, H); t = near(p, q, h.x, h.y, h.z, GIANT.big + r * 0.5); if (t >= 0) hit(t, 'giant', -1);
  t = near(p, q, 0, GIANT.mid, 0, GIANT.round + r * 0.5); if (t >= 0) hit(t, 'giant', -1); t = near(p, q, 0, GIANT.low, 0, GIANT.wide + r * 0.5); if (t >= 0) hit(t, 'giant', -1);
}
/** Which blocks are left of a wall that has had so much? had: per piece. all: what the whole stage needs. */
export function crumbled(stage, had, all) { const W = WALLS[stage], n = W.on.reduce((a, q) => a + q, 0), one = Math.max(1.5, ((all / n) * 0.8) / (W.rows - W.least)); return had.map((d, c) => (W.on[c] ? Math.max(W.least, W.rows - Math.floor(d / one)) : 0)); }

/** Does the attack of the giant get somebody at tick k? Every phone works that out for its own people. */
export function caught(g, m, i, k) {
  if (!g.kind || g.choke || spared(m, k)) return false;
  if (g.kind === 'boulder') { if (k !== g.hit) return false; const w = whereAt(m, k); return g.to.some(([j, p]) => j === i && Math.abs(w - placeOf(p)) < 0.6); }
  return k >= g.hit && k < g.hit + (g.kind === 'stomp' ? 6 : 40) && upAt(m, k) > 0.35;
}
/** What it does to a wall: the new one. */
export function blown(g, i, wall) {
  if (g.kind === 'boulder') { const w = wall.slice(); for (const [j, p] of g.to) if (j === i) for (const c of [2 * p, 2 * p + 1, 2 * p + 2]) w[c] = Math.max(0, w[c] - 2); return w; }
  return g.kind === 'breath' ? wall.map((h, c) => (c > 0 && c < 6 ? Math.max(0, h - 2) : h)) : wall;
}
/** A ball that elf f throws at (x, y, z). flight: how fast. n: its number. */
export function lob(f, stage, x, y, z, v, k, n) {
  const s = foeAt(f, stage), h = { x: s.x, y: s.y + 1.62, z: s.z }, dx = x - h.x, dz = z - h.z, d = Math.sqrt(dx * dx + dz * dz) || 1, T = d / v, mm = (q) => Math.round(q * 1000);
  return { id: 90000000 + n, i: -1, k, kind: 'snow', r: 130, x: mm(h.x), y: mm(h.y), z: mm(h.z), vx: mm(dx / T), vy: mm((y - h.y) / T + 4 * T), vz: mm(dz / T), b: 0 }; // 4: half of how hard it falls, see G in sim.js
}
