// Two kinds of elves, when a fort has to be stormed. Those of the giant: they come up from behind his wall, take aim and throw. And those who are with us: added in the lobby,
// or standing in for a phone that says nothing. These have the same buttons as you, see what you see, and do more or less what a sensible person would do.
import { DUCK, UP, THROW, RUN, SNOW, WIND, PACK, FOLLOW, DROP, PLACES, ROWS, KINDS, TPS, out, whereAt, placeOf, cover, upAt } from './sim.js';
import { LEVELS as SHARP, aimAt, danger } from './bot.js';
import { LEVELS, WALLS, STAND, COLUMNS, GIANT, DOWN, POST, RING, isOpen, inhales, noseAt, headAt, foeUp, foeAt, lob, angleOf } from './fort.js';

const bell = (rnd) => rnd() + rnd() + rnd() - 1.5, span = (rnd, [a, b]) => a + Math.floor(rnd() * (b - a)), N = {};
/** Those who heed what the giant is up to, how many ticks later they notice, how often they think of a friend, and how fast they shake off the snow. */
export const SENSE = { easy: { heeds: 0.5, late: 55, pal: 0.25, dig: 150 }, normal: { heeds: 0.8, late: 36, pal: 0.5, dig: 128 }, hard: { heeds: 0.95, late: 22, pal: 0.75, dig: 100 } };

/** What the elf of the giant does at tick k. Z: { stage, foes, wall, g, level }. mind: its own, made here. Gives a ball it throws, or null. */
export function foe(Z, F, j, k, n, rnd = Math.random) {
  const f = Z.foes[j], L = LEVELS[Z.level], mind = f.mind || (f.mind = { at: k + 40 + Math.floor(rnd() * 150) });
  if (f.act === DOWN) { if (k >= f.until) { f.act = DUCK; f.k = k; f.gift = 0; f.c = post(Z, j, rnd); mind.at = k + 30 + Math.floor(rnd() * 60); mind.moved = true; } return null; }
  if (f.act === DUCK) { if (k < mind.at) return null; f.act = UP; f.k = k; mind.moved = true; mind.go = k + Math.max(WIND + 12, Math.round(L.hold * (0.75 + rnd() * 0.6))) + (f.gift ? 50 : 0); mind.who = whom(F, mind.last, rnd); return null; }
  if (f.act === UP) {
    if (k < mind.go) return null; f.act = THROW; f.k = k; mind.moved = true; mind.last = mind.who; const i = mind.who, o = F.forts[i], m = F.men[i]; if (!o || m.out || f.gift) return null;
    const w = out(o, whereAt(m, k) + bell(rnd) * L.err * 9, 0), y = 1.45 + bell(rnd) * L.err * 7; return lob(f, Z.stage, w.x, y, w.z, 9.6 + rnd() * 1.6, k, n);
  }
  if (k - f.k > FOLLOW + DROP) { f.act = DUCK; f.k = k; f.gift = 0; mind.moved = true; mind.at = k + Math.round(span(rnd, L.rest) * Z.ease); } return null;
}
/** Somebody to throw at: not always the same one, and nobody who is under the snow already. */
function whom(F, last, rnd) { let best = -1, most = -9; F.men.forEach((m, i) => { if (m.out || !F.forts[i]) return; const v = rnd() + (m.act === SNOW ? -2 : 0) + (i === last ? -0.4 : 0) + (m.act === UP ? 0.3 : 0); if (v > most) { most = v; best = i; } }); return best; }
/** Somewhere to stand where nobody else is, and preferably behind something. */
export function post(Z, j, rnd) { const W = WALLS[Z.stage], reach = Math.max(2, Math.ceil(Z.foes.length * 0.9) + 1), mid = (COLUMNS - 1) / 2; let best = 0, most = -99; for (let c = 0; c < COLUMNS; c++) { if (!W.on[c] || Z.foes.some((f, q) => q !== j && f && f.c === c)) continue; const far = Math.abs(c - mid), v = rnd() * 2 - Math.max(0, far - reach) * 3 + (Z.wall[c] - W.least) * 0.4; if (v > most) { most = v; best = c; } } return best; }

/** Where to aim for a plan, right now. */
function where(F, i, p, k, kind) {
  const Z = F.z, W = WALLS[Z.stage]; if (p.pal !== undefined) { const o = F.forts[p.pal]; return o ? { ...out(o, whereAt(F.men[p.pal], k), 0), y: 0.95 } : null; }
  if (p.nose) return noseAt(Z.g, k + 45, N); if (p.belly) return { x: 0, y: GIANT.mid - 0.4, z: 0 }; if (p.brick !== undefined) { const q = POST[p.brick]; return { x: q.s * RING, z: q.c * RING, y: Math.max(0.2, Z.wall[p.brick] * W.high - 0.25) }; }
  const f = Z.foes[p.elf]; if (!f) return null; const s = foeAt(f, Z.stage); s.y += foeUp(f, k) > 0.3 || kind === 'ice' ? 1.45 : 0.6; return s;
}
/** What to throw at. */
function choose(F, i, mind, k, rnd) {
  const Z = F.z, g = Z.g, L = SHARP[mind.level], S = SENSE[mind.level], me = F.forts[i], knows = mind.saw === g.k; let lead = 62;
  if (knows && (isOpen(g, k + lead) || (g.from > k && g.from - k < 40 + L.wits * 60 && !g.hit) || (g.hit && g.hit < k && g.till > k + 50))) return rnd() < 0.25 + L.wits * 0.72 ? { nose: true, wait: true } : { belly: true, wait: true };
  if (knows && inhales(g, k + 50) && rnd() < 0.3 + L.wits * 0.6) return { nose: true };
  const stuck = F.men.map((m, j) => j).filter((j) => j !== i && F.forts[j] && F.men[j].act === SNOW && F.men[j].until - k > 60 && !F.men[j].out); if (stuck.length && rnd() < S.pal) { const near = (j) => Math.hypot(F.forts[j].x - me.x, F.forts[j].z - me.z); return { pal: stuck.sort((a, b) => near(a) - near(b))[0] }; }
  const up = Z.foes.map((f, j) => j).filter((j) => Z.foes[j].act === UP || (Z.foes[j].act !== DOWN && rnd() < 0.3)), gold = up.find((j) => Z.foes[j].gift); if (gold !== undefined && rnd() < 0.5 + L.wits * 0.4) return { elf: gold };
  if (up.length && rnd() < (Z.stage === 3 ? 0.9 : 0.5)) return { elf: up[Math.floor(rnd() * up.length)] }; if (Z.stage === 3) return rnd() < 0.5 ? { belly: true } : null;
  const c0 = Math.floor(((me.a + 1.3) / 2.6) * COLUMNS), list = Z.wall.map((h, c) => c).filter((c) => Z.wall[c] > 0 && Math.abs(c - c0) < 5); return list.length ? { brick: list[Math.floor(rnd() * list.length)] } : { belly: true };
}

/** One of ours at tick k: a list of 'up', 'throw', { run: place } and { yaw, pitch }, as think() in bot.js gives them. */
export function mate(F, i, mind, k, rnd = Math.random) {
  const L = SHARP[mind.level], S = SENSE[mind.level], m = F.men[i], Z = F.z, g = Z.g, kind = m.load || 'snow', no = []; if (m.act === SNOW) { mind.plan = null; mind.at = k + 12 + Math.floor(rnd() * 20); return no; }
  if (g.kind && mind.sees !== g.k) { mind.sees = g.k; mind.when = g.k + Math.round(S.late * (0.7 + rnd() * 0.8)); mind.heeds = rnd() < S.heeds; } if (g.kind && k >= mind.when) mind.saw = g.k;
  const knows = g.kind && mind.saw === g.k && mind.heeds, soon = g.hit - k, target = g.kind === 'boulder' && g.to.find(([j]) => j === i), low = knows && !g.choke && (g.kind === 'stomp' ? soon < 46 && soon > -8 : g.kind === 'breath' ? soon < 34 && soon > -42 : false), flee = knows && target && soon > 0 && target[1] === m.p;
  if (m.act === THROW) { if (mind.plan) { mind.plan = null; mind.at = k + FOLLOW + DROP + span(rnd, L.rest) * 0.8; } return no; } if (m.act === RUN) return no;
  const hurt = danger(F, i, k, L.react); if (hurt.soon < Infinity && mind.scare !== Math.round(k + hurt.soon)) { mind.scare = Math.round(k + hurt.soon); mind.brave = rnd() > L.duck; }
  if (m.act === DUCK) {
    if (flee) { mind.at = Math.max(mind.at, k + 16); return [{ run: m.p === 1 ? (rnd() < 0.5 ? 0 : 2) : 1 }]; } if (low || k < mind.at || (hurt.soon < 55 && !mind.brave)) return no;
    if (m.wall[cover(m.p)] < 2 && rnd() < L.wits * 0.03) { let best = m.p; for (let p = 0; p < PLACES; p++) if (m.wall[cover(p)] > m.wall[cover(best)] && !(target && soon > 0 && target[1] === p)) best = p; if (best !== m.p) return [{ run: best > m.p ? m.p + 1 : m.p - 1 }]; }
    const plan = choose(F, i, mind, k, rnd); if (!plan) { mind.at = k + 25; return no; } const a0 = where(F, i, plan, k, kind); if (!a0) { mind.at = k + 20; return no; }
    mind.plan = { ...plan, hold: span(rnd, L.hold), ey: bell(rnd) * L.err * 1.6, ep: bell(rnd) * L.err * 1.2 }; const a = aimAt(F.forts[i], whereAt(m, k), a0.x, a0.y, a0.z, kind); mind.plan.yaw = a.yaw * 0.6 + (rnd() - 0.5) * 0.3; mind.plan.pitch = a.pitch + 0.05; return ['up', { yaw: mind.plan.yaw, pitch: mind.plan.pitch }];
  }
  const p = mind.plan || (mind.plan = { belly: true, hold: 30, ey: 0, ep: 0, yaw: m.yaw, pitch: m.pitch }), t = k - m.k; let q = where(F, i, p, k, kind); if (!q) { p.belly = true; p.pal = p.elf = undefined; q = where(F, i, p, k, kind); }
  const a = aimAt(F.forts[i], whereAt(m, k), q.x, q.y, q.z, kind), turn = 0.12 + L.wits * 0.08; p.yaw += (a.yaw + p.ey - p.yaw) * turn; p.pitch += (a.pitch + p.ep - p.pitch) * turn; const list = [{ yaw: p.yaw, pitch: p.pitch }]; if (t < WIND || k < m.ready) return list;
  const there = k + (a.far / (KINDS[kind].v * Math.cos(a.pitch))) * TPS, f = p.elf !== undefined && Z.foes[p.elf], close = Math.abs(a.yaw + p.ey - p.yaw) < 0.03 && Math.abs(a.pitch + p.ep - p.pitch) < 0.03; if (f && f.act === DOWN) { p.elf = undefined; if (Z.stage < 3) p.brick = f.c; else p.belly = true; return list; }
  const run = (hurt.soon < FOLLOW + DROP + 14 && !mind.brave) || flee || (knows && !g.choke && ((g.kind === 'stomp' && soon > 0 && soon < 40) || (g.kind === 'breath' && soon > 0 && soon < 28)));
  const ready = p.wait ? !(g.from > there + 2 && g.from - there < 90) && t >= Math.min(p.hold, 26 + L.wits * 20) : f ? (foeUp(f, k) > 0.3 ? t >= p.hold * 0.5 : t >= p.hold + L.wait) : t >= p.hold;
  if (run || (close && ready) || t > 190) list.push('throw'); return list;
}
void DUCK; void PACK; void ROWS; void placeOf; void STAND; void headAt; void angleOf; void upAt;
