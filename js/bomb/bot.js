// The elves of Bauble Bombers: they look where it is going to burn and when, find a way out before they lay anything, blow presents open,
// pick up what falls out, and go after whoever is near. The sleepy ones look late and are happy with presents; the sharp ones shut you in.
import { TPS, DASH, DX, DZ, BOX, WALL, ITEM, FLY, SHORT, FUSE, LONG, FIRE, HOP, BELT, KICK, GIFTS, KINDS, thumb, speed, blast, cell, falling } from './sim.js';

/** look: how many ticks between two thoughts while nothing moves, eyes: until they notice what somebody else has laid, quick: and while they are running; late: how close a blast has to be before they run; spare: how many ticks of air they want; nerve: how often they go for you instead of a present, hunt: and how much they want that; blind: how often they lay a bauble without looking for a way out; rest: how long they stop and think after something; trap: do they see that somebody has no way out; care: do they think of being shut in themselves? */
export const SKILL = {
  easy: { look: 26, eyes: 60, quick: 13, late: 70, spare: 2, nerve: 0.08, hunt: 6, blind: 0.12, rest: 55, trap: false, care: false },
  normal: { look: 14, eyes: 32, quick: 6, late: 110, spare: 5, nerve: 0.35, hunt: 9, blind: 0.02, rest: 30, trap: false, care: false },
  hard: { look: 6, eyes: 0, quick: 3, late: 999, spare: 8, nerve: 0.85, hunt: 3, blind: 0, rest: 0, trap: true, care: true },
};
export const memory = () => ({ next: 0, w: 0, at: -1, idle: 0, goal: -1 });
const WORTH = { big: 13, more: 13, skates: 11, boots: 8, wool: 13, star: 8, giant: 10, sprouts: -14 }, NEVER = 1e9;
const SLOTS = 32; // time is cut into pieces of half a square's walk; what burns after the last piece counts as the last piece
const board = () => ({ mask: new Int32Array(200), from: new Int32Array(200), taken: new Uint8Array(200) /* squares with a bauble on them */, l: [] }), D0 = board(), D1 = board(), D2 = board();

/** Where a bauble that rolls or rides along will lie when it goes off, and when that is: also when it runs into a fire. */
const AT = { c: 0, t: 0 };
function drift(L, S, b) { let c = cell(L, b), d = b.dir; const v = b.roll === 1 ? KICK : BELT, n = Math.floor(b.fuse * v); AT.t = Math.max(1, b.fuse); if (!b.dir) d = L.belt[c]; if (d) for (let k = 1; k <= n; k++) { const x = (c % L.W) + DX[d], z = Math.floor(c / L.W) + DZ[d], q = z * L.W + x; if (x < 0 || z < 0 || x >= L.W || z >= L.H || L.pillar[q] || S.c[q] === BOX || S.c[q] === WALL || L.pipe[q] >= 0 || S.b.some((o) => o !== b && cell(L, o) === q)) break; c = q; if (S.f[q] > (k - 0.5) / v) { AT.t = Math.min(AT.t, Math.ceil((k - 0.5) / v) + 4); break; } if (b.roll !== 1) { d = L.belt[c]; if (!d) break; } } AT.c = c; return AT; }
/**
 * Where does it burn, and when? mask: a bit for each piece of time (`slot` ticks long); from: the first tick. extra: baubles that are not there yet. own: whose blasts do not matter. spare: it counts as burning this many ticks sooner. eyes: how many ticks it takes until player `me` has noticed what somebody else lays.
 */
export function danger(L, S, balls, extra, own, slot, spare, D, eyes = 0, me = -1) {
  const N = L.N, when = falling(L), l = D.l; D.mask.fill(0); D.from.fill(NEVER); l.length = 0; D.taken.fill(0); for (const b of S.b) D.taken[cell(L, b)] = 1; if (extra) for (const q of extra) D.taken[q.c] = 1;
  const mark = (c, a, b) => { if (a < D.from[c]) D.from[c] = a; const i = Math.min(SLOTS - 1, Math.max(0, Math.floor((a - spare) / slot))), j = Math.min(SLOTS - 1, Math.floor(b / slot)); D.mask[c] |= (j - i >= 31 ? -1 : ((1 << (j - i + 1)) - 1)) << i; };
  for (const b of S.b) if (!eyes || b.by === me || (b.kind === KINDS.GIANT ? LONG : FUSE) - b.fuse > eyes) { drift(L, S, b); l.push({ c: AT.c, now: cell(L, b), t: AT.t, reach: b.reach, kind: b.kind, star: b.star, by: b.by }); }
  for (const q of balls) if (q.at + FLY >= S.t && S.c[q.c] !== BOX && S.c[q.c] !== WALL && !L.pillar[q.c]) l.push({ c: q.c, t: q.at + FLY + SHORT - S.t, reach: 1, kind: 0, star: 0, by: q.i }); if (extra) for (const q of extra) l.push({ ...q });
  // One sets off the next: the earliest first.
  for (let n = 0; n < l.length; n++) { let k = n; for (let j = n + 1; j < l.length; j++) if (l[j].t < l[k].t) k = j; const q = l[k]; l[k] = l[n]; l[n] = q; blast(L, S, q.c, q.reach, q.kind, q.star, (c, box) => { if (!box && q.by !== own) mark(c, q.t, q.t + FIRE); for (let j = n + 1; j < l.length; j++) if ((l[j].c === c || l[j].now === c) && l[j].t > q.t + 4) { l[j].t = q.t + 4; if (l[j].now >= 0) l[j].c = l[j].now; } }); }
  const near = L.end - S.t < 400; for (let c = 0; c < N; c++) { if (S.f[c] && S.c[c] !== BOX && !(own !== undefined && S.o[c] === 1 << own)) mark(c, 0, S.f[c]); if (near && when[c] - S.t < 330 && when[c] > S.t - 1) mark(c, when[c] - S.t - 6, NEVER); } return D;
}
const V = { first: new Int8Array(200), seen: new Int32Array(200), act: new Uint8Array(200 * SLOTS), list: [], q: Array.from({ length: SLOTS + 8 }, () => []) };
/** Everywhere somebody can get to without being burnt, and when: also by waiting until a blast is over. first: the first moment on a square, -1 for never; act: what to do now to be there then. */
export function survey(L, S, p, D, slot) {
  const { first, seen, act, list, q } = V, W = L.W, M = D.mask, c0 = cell(L, p), hop = Math.ceil(HOP / slot), off = Math.abs(p.x - Math.round(p.x)) + Math.abs(p.z - Math.round(p.z)) > 0.2 ? 1 : 0; first.fill(-1); seen.fill(0); list.length = 0; for (const l of q) l.length = 0;
  const put = (c, k, a) => { if (k > SLOTS - 1) k = SLOTS - 1; if (seen[c] & (1 << k)) return; seen[c] |= 1 << k; act[c * SLOTS + k] = a; if (first[c] < 0) { first[c] = k; list.push(c); } q[k].push(c); }; put(c0, 0, 9);
  for (let k = 0; k < SLOTS - 1; k++) for (let n = 0; n < q[k].length; n++) {
    const c = q[k][n], a0 = act[c * SLOTS + k], x = c % W, z = (c - x) / W, belt = L.belt[c], still = k === 0 ? !belt && !(L.ice[c] && p.m) : !belt && !L.ice[c]; if (still && !(M[c] & (1 << (k + 1)))) put(c, k + 1, a0 === 9 ? 0 : a0);
    for (let d = 1; d < 5; d++) {
      const a = x + DX[d], b = z + DZ[d]; if (a < 0 || b < 0 || a >= W || b >= L.H) continue; const g = b * W + a; if (L.pillar[g] || S.c[g] === BOX || S.c[g] === WALL || D.taken[g]) continue; const cost = (belt && DX[belt] + DX[d] === 0 && DZ[belt] + DZ[d] === 0 ? 4 : 2) + (a0 === 9 && (p.x - x) * DX[d] + (p.z - z) * DZ[d] <= 0 ? off : 0), k2 = Math.min(SLOTS - 1, k + cost); let bad = M[g] & (1 << k2); for (let j = k + 1; j < k2; j++) bad |= (M[c] | M[g]) & (1 << j); if (bad) continue; const go = a0 === 9 ? d : a0;
      if (L.pipe[g] >= 0) { const o = L.pipe[g], k3 = Math.min(SLOTS - 1, k2 + hop); if (S.c[o] !== WALL && !(M[o] & (1 << k3))) put(o, k3, go); } else put(g, k2, go);
    }
  } return V;
}
const slips = (L, c) => (L.ice[c] || L.belt[c] ? 1 : 0), fine = (D, c, k) => D.mask[c] >>> k === 0;
/** The quickest way to a place where nothing is going to happen: { c, a } what to do now, or null. */
export function shelter(L, D) { let slip = null; for (let k = 0; k < SLOTS; k++) { for (const c of V.q[k]) if (fine(D, c, k)) { if (!slips(L, c)) return { c, a: V.act[c * SLOTS + k] % 9, k }; if (!slip) slip = { c, a: V.act[c * SLOTS + k] % 9, k }; } if (slip && k > slip.k + 5) return slip; } return slip; }
/** No way out: then as long as possible. */
function longest() { for (let k = SLOTS - 1; k > 0; k--) if (V.q[k].length) { const c = V.q[k][0]; return { c, a: V.act[c * SLOTS + k] % 9, k }; } return { c: -1, a: 0, k: 0 }; }

/** What elf i does with its thumb at tick t. m: its memory. own: its own baubles do not matter to it. */
export function wish(L, S, i, m, sk, t, rnd, balls, own) {
  const p = S.s[i]; if (!p || p.fell) return 0; const c0 = cell(L, p); if (t < m.next && c0 === m.at) return m.w; m.next = t + sk.look + Math.floor(rnd() * 3); m.at = c0; if (p.hop) return (m.w = 0);
  const w = think(L, S, i, m, sk, t, rnd, balls, own, c0); if (w & (DASH - 1)) return w;
  // Whoever stands still does so in the middle of a square, not with one foot in the next.
  const dx = p.x - Math.round(p.x), dz = p.z - Math.round(p.z), v = speed(p), d = Math.abs(dx) > v ? (dx > 0 ? 2 : 1) : Math.abs(dz) > v ? (dz > 0 ? 4 : 3) : 0; if (d) { m.w = thumb(d); m.next = Math.min(m.next, t + Math.max(1, Math.floor((Math.abs(dx) + Math.abs(dz)) / v))); } return w + m.w;
}
const R = { q: new Int16Array(200), d: new Int8Array(200) };
/** How much room there is around square c: how many squares within four steps. */
function room(L, S, D, c) { const { q, d } = R, W = L.W; d.fill(-1); let head = 0, tail = 0; q[tail++] = c; d[c] = 0; while (head < tail) { const e = q[head++]; if (d[e] > 3) break; const x = e % W, z = (e - x) / W; for (let k = 1; k < 5; k++) { const a = x + DX[k], b = z + DZ[k]; if (a < 0 || b < 0 || a >= W || b >= L.H) continue; const g = b * W + a; if (d[g] >= 0 || L.pillar[g] || S.c[g] === BOX || S.c[g] === WALL || D.taken[g]) continue; d[g] = d[e] + 1; q[tail++] = g; } } return tail; }
/** What somebody who stands close by could lay right now, to shut us in. */
function threats(L, S, p, i) { const l = []; S.s.forEach((o, j) => { if (!o || o.fell || o.hop || j === i || Math.abs(o.x - p.x) + Math.abs(o.z - p.z) > 6) return; let n = 0; for (const b of S.b) if (b.by === j && b.kind !== KINDS.SMALL) n++; if (n < o.more) l.push({ c: cell(L, o), t: o.giant ? LONG : FUSE, reach: o.big, kind: o.giant ? KINDS.GIANT : 0, star: o.star, by: j }); }); return l; }
/** Is there a way out when these baubles lie there as well? The careful ones also think of what the others might do. */
function way(L, S, p, i, balls, plan, mine, slot, sk) {
  survey(L, S, p, danger(L, S, balls, plan, mine, slot, sk.spare + 5, D1, sk.eyes, i), slot); const s = shelter(L, D1); if (!s || !sk.care) return s;
  for (const q of threats(L, S, p, i)) { if (q.c === plan[0].c) continue; survey(L, S, p, danger(L, S, balls, [...plan, q], mine, slot, 2, D1), slot); if (!shelter(L, D1)) return null; } return s;
}
function think(L, S, i, m, sk, t, rnd, balls, own, c0) {
  const p = S.s[i];
  const mine = own ? i : undefined, slot = 0.5 / speed(p), D = danger(L, S, balls, null, mine, slot, sk.spare, D0, sk.eyes, i), W = L.W; survey(L, S, p, D, slot);
  // First of all: is it going to burn here?
  if (D.mask[c0]) { if (D.from[c0] > sk.late) { m.next = t + Math.min(sk.look, D.from[c0] - sk.late + 1); if (t < m.idle) return (m.w = 0); } else m.next = Math.min(m.next, t + sk.quick); let s = shelter(L, D); if (!s) { survey(L, S, p, danger(L, S, balls, null, mine, slot, 0, D0, sk.eyes, i), slot); s = shelter(L, D0) || longest(); } return (m.w = thumb(s.a)); }
  if (t < m.idle) return (m.w = 0);
  // What is worth going to? Things to pick up, a good place for a bauble, somebody to get.
  let n = 0; for (const b of S.b) if (b.by === i && b.kind !== KINDS.SMALL) n++; const can = n < p.more && !p.jam, kind = p.giant ? KINDS.GIANT : 0, foes = [], late = S.t > L.end - 12 * TPS, bold = rnd() < sk.nerve, cx = (W - 1) / 2, cz = (L.H - 1) / 2; S.s.forEach((q, j) => { if (q && !q.fell && j !== i) foes.push(cell(L, q)); });
  // The careful ones: could somebody shut us in here, right now? Then away from here, to where there is room.
  let scared = false; if (sk.care && foes.length) { for (const q of threats(L, S, p, i)) { survey(L, S, p, danger(L, S, balls, [q], mine, slot, 4, D1), slot); if (!shelter(L, D1)) { scared = true; break; } } survey(L, S, p, D, slot); }
  const l = []; let best = null; for (const c of V.list) {
    const k = V.first[c]; if (!fine(D, c, k)) continue; const x = c % W, z = (c - x) / W; let v = -k * 0.62 - slips(L, c) * 1.5 + rnd() * 0.6, b = false; if (scared) { if (k > 14) continue; v += Math.min(24, room(L, S, D, c)) * 0.8; for (const f of foes) v -= Math.max(0, 5 - Math.abs((f % W) - x) - Math.abs(Math.floor(f / W) - z)) * 1.2; if (S.c[c] >= ITEM) v += 3; if (!best || v > best.v) best = { c, v, b, k }; continue; } if (late) v -= (Math.abs(x - cx) + Math.abs(z - cz)) * 1.6;
    if (S.c[c] >= ITEM) v += WORTH[GIFTS[S.c[c] - ITEM]]; else if (can && L.pipe[c] < 0) { let g = 0; blast(L, S, c, p.big, kind, p.star, (q, box) => { if (box) g += S.f[q] ? 0 : 3.4; else { if (S.c[q] >= ITEM) g -= 5; if (foes.includes(q)) g += bold ? sk.hunt : 1.5; } }); if (g > 0) { v += Math.min(g, 13); b = true; } }
    if (!best || v > best.v) best = { c, v, b, k }; if (can && L.pipe[c] < 0 && S.c[c] < ITEM && sk.trap && bold) l.push({ c, v, b: true, k });
  }
  // The sharp ones look a step further: whoever stands there, can they still get away?
  if (l.length) { const near = (c) => Math.min(...foes.map((f) => Math.abs((f % W) - (c % W)) + Math.abs(Math.floor(f / W) - Math.floor(c / W)))); for (const q of l.filter((e) => e.k < 9 && near(e.c) < 4).sort((a, b) => a.k - b.k).slice(0, 7)) { let v = q.v; S.s.forEach((o, j) => { if (!o || o.fell || j === i || o.hop || Math.abs(o.x - (q.c % W)) + Math.abs(o.z - Math.floor(q.c / W)) > 4) return; const s2 = 0.5 / speed(o); danger(L, S, balls, [{ c: q.c, t: kind ? LONG : FUSE, reach: p.big, kind, star: p.star, by: i }], undefined, s2, 0, D2); survey(L, S, o, D2, s2); if (!shelter(L, D2)) v += 16; }); if (v > best.v) best = { ...q, v }; } survey(L, S, p, D, slot); }
  if (!best) return (m.w = 0);
  // Nothing much: towards whoever is nearest.
  if (!best.b && best.v < -1 && foes.length) { let least = 1e9; for (const c of V.list) { const k = V.first[c]; if (!fine(D, c, k)) continue; for (const f of foes) { const d = Math.abs((c % W) - (f % W)) + Math.abs(Math.floor(c / W) - Math.floor(f / W)) + (rnd() < 0.15 ? 2 : 0) + slips(L, c); if (d < least) { least = d; best = { c, k, v: 0, b: false }; } } } }
  if (best.c !== c0) return (m.w = thumb(V.act[best.c * SLOTS + best.k] % 9)); if (!best.b) return (m.w = 0);
  // Here is the place. Only if there is a way out.
  const plan = [{ c: c0, t: kind ? LONG : FUSE, reach: p.big, kind, star: p.star, by: i }], s = way(L, S, p, i, balls, plan, mine, slot, sk); void D1;
  if (!s && rnd() >= sk.blind) { survey(L, S, p, D, slot); const w = V.list.filter((c) => c !== c0 && V.first[c] < 9 && fine(D, c, V.first[c]) && !slips(L, c)), c = w[Math.floor(rnd() * w.length)]; m.next = t + 20; return (m.w = c === undefined ? 0 : thumb(V.act[c * SLOTS + V.first[c]] % 9)); }
  if (sk.rest && rnd() < 0.6) m.idle = t + Math.floor(rnd() * sk.rest); m.w = thumb(s ? s.a : 0); return m.w + DASH;
}
