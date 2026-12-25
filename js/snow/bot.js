// How an elf fights: sits behind its wall, comes up, looks for somebody to throw at, and ducks when a ball is on its way.
// It gets to see what everybody can see, and it has the same buttons as you: come up, aim, let go, run.
import { DUCK, UP, THROW, RUN, SNOW, WIND, PACK, FOLLOW, DROP, LOW, TALL, TOP, HIGH, ROWS, PLACES, WALL, BODY, TREE, KINDS, SLEIGH, TPS, hand, into, out, at, upAt, whereAt, placeOf, cover, spared, pitchFor, sleighAt } from './sim.js';

// rest: ticks behind the wall between two throws. hold: how long it stands there aiming. err: how far off it throws, in radians. react: ticks before it sees a ball coming, and duck: how often it does something about that.
// wits: how often it picks the clever thing to do. wait: how long it stays up waiting for somebody to show their face.
export const LEVELS = {
  easy: { rest: [80, 190], hold: [55, 120], err: 0.052, react: 34, duck: 0.35, wits: 0.15, wait: 30 },
  normal: { rest: [45, 125], hold: [30, 75], err: 0.03, react: 22, duck: 0.7, wits: 0.5, wait: 55 },
  hard: { rest: [22, 80], hold: [18, 50], err: 0.014, react: 13, duck: 0.94, wits: 0.9, wait: 85 },
};
export const newMind = (level) => ({ level: LEVELS[level] ? level : 'normal', at: 0, plan: null, seen: new Map() });
const bell = (rnd) => rnd() + rnd() + rnd() - 1.5; // mostly small, now and then large

/** Which way and how high to aim from wall o, place u, at a point in the world. */
export function aimAt(o, u, x, y, z, kind = 'snow') {
  const h = hand(u), p = out(o, h.u, h.d), q = into(o, x, z), du = q.u - h.u, dd = q.d - h.d; void p;
  return { yaw: Math.atan2(-du, dd), pitch: pitchFor(Math.hypot(du, dd), y - h.y, kind), far: Math.hypot(du, dd) };
}
/** Everybody i may throw at. */
export const foes = (F, i) => F.men.map((m, j) => j).filter((j) => j !== i && !F.men[j].out && F.forts[j] && !(F.sides && F.sides[j] === F.sides[i]));

/** A ball that is going to hit me if I stay as I am: in how many ticks? */
export function danger(F, i, k, react = 0) {
  const o = F.forts[i], m = F.men[i], w = whereAt(m, k), up = upAt(m, k) > 0.3; let soon = Infinity, roll = false;
  for (const b of F.balls) {
    if (b.i === i || (F.sides && F.sides[b.i] === F.sides[i]) || k - b.k < react) continue; const K = KINDS[b.kind], p = into(o, at(b, k).x, at(b, k).z), q = into(o, at(b, k + 1).x, at(b, k + 1).z), dd = p.d - q.d; if (p.d < 0 || dd <= 0) continue;
    const n = p.d / dd, u = p.u + (q.u - p.u) * n - w, y = at(b, k + n).y, wide = b.r / 1000 + BODY + 0.15; if (Math.abs(u) > wide || n > 90) continue;
    if (K.rolls || K.through || (up && y < TALL + 0.25 && y > TOP - 0.2) || (!up && m.wall[cover(m.p)] < ROWS && y < LOW + 0.3)) { if (n < soon) { soon = n; roll = !!(K.rolls || K.through); } }
  }
  for (const f of F.falls || []) if (f.i === i && F.at[i] === m.p && f.at > k && k - (f.at - TREE.fall) > react && f.at - k < soon) { soon = f.at - k; roll = true; }
  return { soon, roll };
}
/** The best place to stand behind what is left of the wall. */
function shelter(m, rnd) { let best = m.p, most = -1; for (let p = 0; p < PLACES; p++) { const c = cover(p), n = m.wall[c] * 2 + m.wall[c - 1] * 0.5 + m.wall[c + 1] * 0.5 + (p === m.p ? 0.4 : 0) + rnd() * 0.8; if (n > most) { most = n; best = p; } } return best; }

/** Whom or what to throw at. */
function choose(F, i, mind, k, rnd) {
  const L = LEVELS[mind.level], m = F.men[i], list = foes(F, i); if (!list.length) return null; const S = F.sleigh;
  if (S && !S.got && !m.load && rnd() < 0.35 + L.wits * 0.4) { const t = ((k - S.k) / TPS) * SLEIGH.v; if (t > 5 && t < 22) return { gift: true }; }
  let best = null, most = -Infinity; for (const j of list) { const o = F.men[j], c = o.wall[cover(o.p)]; let n = rnd() * (3.2 - L.wits * 1.6); if (spared(o, k)) n -= 6; if (o.act === UP) n += 2.5 * L.wits + 0.5; n += (ROWS - c) * 0.9 * L.wits; if (j === mind.last) n += 0.5; if (o.bot) n -= 0.3; if (n > most) { most = n; best = j; } }
  const o = F.men[best]; mind.last = best; const tree = !m.load && o.act !== UP && F.at[best] === o.p && k > o.tree && rnd() < L.wits * 0.45; return { i: best, tree, wall: !tree && o.act !== UP && o.wall[cover(o.p)] === ROWS && rnd() < 0.3 + L.wits * 0.25 };
}
/** Where exactly to aim for that plan, right now. */
export function point(F, i, plan, k, kind) {
  const m = F.men[i], o = F.forts[i], u = whereAt(m, k); let x, y, z;
  if (plan.gift) { if (!F.sleigh || F.sleigh.got) return null; let t = 40; for (let n = 0; n < 3; n++) { const s = sleighAt(F.sleigh, k + 2 + t), a = aimAt(o, u, s.x, s.y, s.z, kind); t = (a.far / (KINDS[kind].v * Math.cos(a.pitch))) * TPS; } const s = sleighAt(F.sleigh, k + 2 + t); if (Math.abs(s.x) > 14.5) return null; ({ x, y, z } = s); }
  else {
    const q = F.men[plan.i], f = F.forts[plan.i]; if (!f) return null; const w = plan.tree ? placeOf(F.at[plan.i]) : placeOf(q.p), h = q.wall[cover(q.p)], c = plan.tree ? { d: TREE.d, y: 2.75 } : kind === 'ice' ? { d: 0, y: 0.75 } : plan.wall ? { d: WALL, y: Math.max(0.2, h * HIGH - 0.22) } : q.act === UP || h === ROWS ? { d: 0, y: 1.52 } : { d: 0, y: Math.max(h * HIGH + 0.02, 0.5) + 0.1 };
    const p = out(f, w, c.d); x = p.x; z = p.z; y = c.y;
  }
  return aimAt(o, u, x, y, z, kind);
}

/** What the elf does at tick k: a list of 'up', 'throw', { run: place } and { yaw, pitch }. */
export function think(F, i, mind, k, rnd = Math.random) {
  const L = LEVELS[mind.level], m = F.men[i], span = ([a, b]) => a + Math.floor(rnd() * (b - a)), kind = m.load || 'snow', out_ = []; if (m.act === SNOW) { mind.plan = null; mind.at = k + 25 + span(L.rest) * 0.4; return out_; }
  if (m.act === THROW) { if (mind.plan) { mind.plan = null; mind.at = k + FOLLOW + DROP + span(L.rest); } return out_; }
  if (m.act === RUN) return out_;
  const no = danger(F, i, k, L.react); if (no.soon < Infinity && mind.scare !== Math.round(k + no.soon)) { mind.scare = Math.round(k + no.soon); mind.brave = rnd() > L.duck; }
  if (m.act === DUCK) {
    if (no.roll && !mind.brave && no.soon > 6) { const p = m.p === 1 ? (rnd() < 0.5 ? 0 : 2) : 1; mind.at = Math.max(mind.at, k + 30); return [{ run: p }]; }
    if (k < mind.at || (no.soon < 60 && !mind.brave)) return out_;
    if (!mind.moved && rnd() < 0.18 + L.wits * 0.5) { mind.moved = true; const p = rnd() < 0.3 ? Math.floor(rnd() * PLACES) : shelter(m, rnd); if (p !== m.p) { mind.at = k + 22 + Math.floor(rnd() * 25); return [{ run: p }]; } }
    mind.moved = false; const plan = choose(F, i, mind, k, rnd); if (!plan) { mind.at = k + 40; return out_; }
    mind.plan = { ...plan, hold: span(L.hold) + (plan.wall ? 25 : 0), ey: bell(rnd) * L.err * 1.25, ep: bell(rnd) * L.err, from: k }; const a = point(F, i, mind.plan, k, kind) || { yaw: 0, pitch: 0.2 }; mind.plan.yaw = a.yaw * 0.6 + (rnd() - 0.5) * 0.3; mind.plan.pitch = a.pitch + 0.05 + rnd() * 0.1;
    return ['up', { yaw: mind.plan.yaw, pitch: mind.plan.pitch }];
  }
  // Up: swing round to the target, and let go when the moment has come.
  const p = mind.plan || (mind.plan = { i: foes(F, i)[0], hold: 30, ey: 0, ep: 0, from: k, yaw: m.yaw, pitch: m.pitch }), a = p.i === undefined && !p.gift ? null : point(F, i, p, k, kind), t = k - m.k; if (!a) { if (p.gift) { const list = foes(F, i); if (list.length) { p.gift = false; p.i = list[Math.floor(rnd() * list.length)]; return out_; } } if (t >= WIND) out_.push('throw'); return out_; }
  const g = 0.1 + L.wits * 0.08; p.yaw += (a.yaw + p.ey - p.yaw) * g; p.pitch += (a.pitch + p.ep - p.pitch) * g; out_.push({ yaw: p.yaw, pitch: p.pitch }); if (t < WIND || k < m.ready) return out_;
  const close = Math.abs(a.yaw + p.ey - p.yaw) < 0.02 && Math.abs(a.pitch + p.ep - p.pitch) < 0.02, foe = p.gift ? null : F.men[p.i], flee = no.soon < FOLLOW + DROP + 14 && !mind.brave;
  const shows = foe && (foe.act === UP && k - foe.k > 4 + L.react * 0.5), gone = foe && spared(foe, k + 40); if (gone && t < p.hold) { const other = foes(F, i).filter((j) => !spared(F.men[j], k)); if (other.length) { p.i = other[Math.floor(rnd() * other.length)]; p.tree = p.wall = false; } }
  if (flee || (close && (p.gift || p.tree || p.wall || kind !== 'snow' ? t >= Math.min(p.hold, PACK) : shows ? t >= p.hold * 0.5 : t >= p.hold + L.wait * L.wits)) || t > 190) out_.push('throw'); return out_;
}
