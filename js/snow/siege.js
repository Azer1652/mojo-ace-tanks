// The referee's part of "Storm the fort": the wall, the elves on it, the giant and his plans, how far we are, whose turn it is on a shared phone, and how late it is.
// It hangs on the referee of the snowball fight (host.js), who looks after our own people, their walls and all the balls. A match is cut in legs: one for each stage we
// get to, for each time we are pushed back, and for each turn on a shared phone. A leg is what a round is in the other ways to play: a fresh start, that every phone hears of.
import { TPS, SNOW, GIFTS, strike, crumble, goesOn, spared } from './sim.js';
import { STAGES, LEVELS, NIGHT, DOWN, layFort, foesFor, graceFor, need, tired, wallFor, resting, attack, choked, swallows, inhales, isOpen, newFoe, worth, crumbled, caught, blown, meets } from './fort.js';
import { foe, post, SENSE } from './mates.js';

const DEAL = 40; // seconds: about how long a turn lasts when more than two share a phone
export const RUN = 5200, BACK = 4300; // ms: to run on to the next stage, and to be blown back
const angle = (o) => Math.atan2(o.x, o.z), LATEST = 200; // ticks: how long ago it may be that somebody was hit
const DEEDS = () => ({ bricks: 0, elves: 0, noses: 0, opens: 0, digs: 0, dodged: 0, mouth: 0, dealt: 0 });
/** What a match against the giant has to remember, next to the usual. */
export function newFort(level, heats) { const laps = heats ? Math.max(1, Math.round(NIGHT / DEAL / heats.length)) : 0; return { level, stage: 1, left: 1, used: 0, limit: NIGHT * TPS, pushed: 0, turn: 0, deal: heats ? Math.floor((NIGHT * TPS) / (laps * heats.length)) : 0, spent: 0, why: 'start', won: null }; }

export class Siege {
  constructor(host) { this.h = host; this.g = resting(); this.foes = []; this.had = []; this.wall = []; this.count = 0; this.balls = 0; this.all = 0; this.trick = ''; this.tricks = 0; this.asked = {}; this.gift = 0; }
  get S() { return this.h.S; }
  get T() { return this.h.S.fort; }
  /** What somebody has done so far. */
  deeds(i) { const s = this.S.stats[this.S.players[i].id]; return s.deeds || (s.deeds = DEEDS()); }
  /** How many of us are playing right now? */
  get n() { return this.h.men.reduce((n, m) => n + (m.out ? 0 : 1), 0); }
  /** What the rules need to know, see fort.js. */
  get Z() { const Z = this.z_ || (this.z_ = {}); Z.stage = this.T.stage; Z.level = this.T.level; Z.wall = this.wall; Z.foes = this.foes; Z.g = this.g; const n = this.n; Z.ease = Math.max(0.75, this.foes.length / Math.max(1, n * 0.95)); return Z; }
  /** For strike(). */
  more(F) { const Z = this.Z; F.z = Z; F.at = null; F.sides = this.S.players.map(() => 0); F.more = (b, k, p, q, hit) => meets(Z, F, b, k, p, q, hit); return F; }
  lay(n) { return layFort(n); }
  /** What a hit counts for right now. */
  worth(b, what, k) { const T = this.T; return worth(this.Z, b, what, k) * tired(T.level, T.stage, T.left, (T.used + Math.max(0, k)) / T.limit); }
  /** ms before a leg begins. 0: as always. */
  get pause() { return { on: RUN, back: BACK }[this.T.why] || 0; }
  /** A fresh leg: new elves, and the giant has to think first. */
  leg() {
    const T = this.T, n = this.n; this.g = resting(0); this.foes = []; this.all = 0; this.wait = Math.round(LEVELS[T.level].gap[0] * (T.stage === 3 ? 0.9 : 1.3)); this.spread(); const m = foesFor(T.stage, n); for (let j = 0; j < m; j++) { this.foes.push(newFoe(0)); this.foes[j].c = post(this.Z, j, Math.random); } this.gift = Math.floor((9 + Math.random() * 10) * TPS);
    this.h.men.forEach((m, i) => { m.now = this.S.stats[this.S.players[i].id].pts || 0; });
  }
  /** The wall as it is with what is left of the stage. */
  spread() { const T = this.T, W = wallFor(T.stage), on = W.filter(Boolean).length, all = need(T.level, T.stage, this.n), gone = T.stage < 3 ? (1 - T.left) * all : 0; this.had = W.map((q) => (q ? (gone / on) * 0.7 : 0)); this.wall = crumbled(T.stage, this.had, all); }
  /** When does this leg end? In ticks. */
  get end() { const T = this.T, left = T.limit - T.used; return T.deal ? Math.min(left, T.deal - T.spent) : left; }

  // ---------- every tick ----------
  beat(F, k) {
    const h = this.h, T = this.T, g = this.g; if (T.won !== null) return;
    if (k <= this.end) this.foes.forEach((f, j) => { const Z = F.z, b = foe(Z, F, j, k, ++this.balls); if (b) { b.seen = k; h.balls.push(b); h.known.set(b.id, b); h.ev.push({ e: 'b', l: [bare(b)] }); } if (f.mind.moved) { f.mind.moved = false; this.tell(j); } });
    if (g.kind) this.act(F, g, k); else if (k >= g.k + this.wait && k < this.end - 90) this.plan(k);
    if (this.S.treats && k >= this.gift && k < this.end - 400) { const j = this.foes.findIndex((f) => f.act === 0 && f.mind && f.mind.at - k > 5); if (j >= 0 && !this.foes.some((f) => f.gift)) { this.foes[j].gift = 1 + Math.floor(Math.random() * GIFTS.length); this.foes[j].mind.at = k + 20; this.gift = k + Math.floor((16 + Math.random() * 12) * TPS); } }
    // Everybody under the snow? Then the giant gets his way, unless somebody is out in time.
    const on = h.men.filter((m) => !m.out); if (on.length && on.every((m) => m.act === SNOW)) { this.all = this.all || k; if (k - this.all > graceFor(T.level, on.length)) this.push(); } else this.all = 0;
  }
  tell(j) { const f = this.foes[j]; this.h.ev.push({ e: 'foe', j, l: slimFoe(f) }); }
  /** What shall the giant do now? Something else than just before, and in the first stages only what they have learnt so far. */
  plan(k) {
    const h = this.h, T = this.T, angry = T.stage === 3 && T.left < 0.35, can = T.stage === 1 ? ['boulder'] : T.stage === 2 ? ['stomp', 'boulder'] : ['breath', 'stomp', 'boulder'], first = T.stage > 1 && !this.asked[T.stage]; this.asked[T.stage] = true;
    const list = can.filter((q) => q !== this.trick || can.length < 2), kind = first ? can[0] : list[Math.floor(Math.random() * list.length)]; this.trick = kind; const on = h.men.map((m, i) => i).filter((i) => !h.men[i].out && h.forts[i]); if (!on.length) return;
    // The boulders are for whoever has had to run the least so far.
    const turn = on.map((i) => [(h.men[i].aims || 0) + Math.random() * 0.9, i]).sort((a, b) => a[0] - b[0]).map((q) => q[1]), some = kind === 'boulder' ? turn.slice(0, Math.max(1, Math.round(on.length * (angry ? 0.75 : 0.5)))) : turn.slice(0, 1); if (kind === 'boulder') for (const i of some) h.men[i].aims = (h.men[i].aims || 0) + 1;
    this.g = attack(T.level, kind, k + 6, { a: angle(h.forts[some[0]]) * (kind === 'boulder' ? 1 : 0.5), to: kind === 'boulder' ? some.map((i) => [i, h.men[i].p]) : [], rage: angry ? 1 : 0 }); this.g.sips = 0; this.tricks++; this.news();
  }
  news() { const { sips, ...g } = this.g; void sips; this.h.ev.push({ e: 'g', g }); }
  /** He is busy. */
  act(F, g, k) {
    const h = this.h, T = this.T; if (g.hit && k === g.hit) { this.S.players.forEach((p, i) => { const m = h.men[i]; if (m.out) return; const w = blown(g, i, m.wall); if (w !== m.wall && w.some((q, c) => q !== m.wall[c])) { m.wall = w; h.ev.push({ e: 'wall', i, w: w.reduce((n, q) => n * 4 + q, 0), b: 0 }); } if (g.kind !== 'boulder' || g.to.some(([j]) => j === i)) m.dodge = k; }); }
    h.men.forEach((m, i) => { if (!m.out && h.mine(i) && caught(g, m, i, k)) this.bury(i, k, g.kind); });
    if (k === g.from + 20) h.men.forEach((m, i) => { if (m.dodge && m.act !== SNOW) this.deeds(i).dodged++; m.dodge = 0; });
    if (k > g.till + 24) { const L = LEVELS[T.level]; this.g = resting(k); this.wait = Math.round((L.gap[0] + Math.random() * (L.gap[1] - L.gap[0])) * (T.stage < 3 ? 1.5 : 1) * (g.rage ? 0.6 : 1)); }
  }

  // ---------- what the balls do ----------
  lands(F, b, h, k) {
    const H = this.h, S = this.S, m = H.men[h.i];
    if (b.i < 0) { b.done = true; if (h.what === 'block') { m.wall = crumble(m.wall, b, h.c).wall; H.ev.push({ e: 'wall', i: h.i, w: m.wall.reduce((n, q) => n * 4 + q, 0), b: b.id }); } else if (h.what === 'man' && H.mine(h.i)) this.bury(h.i, k, 'ball'); return; }
    const d = this.deeds(b.i), w = this.worth(b, h.what, k);
    if (h.what === 'brick') { this.had[h.c] += w * (b.kind === 'snow' ? 1 : 0.7); if (b.kind !== 'snow') for (const c of [h.c - 1, h.c + 1]) if (this.wall[c]) this.had[c] += w * 0.3; d.bricks += w; this.dents(); this.deal(b.i, w, 0); if (goesOn(b)) { (b.past = b.past || []).push(-1); const more = strike(F, b, k); if (more && more.what !== 'brick') this.lands(F, b, more, k); } else b.done = true; return; }
    b.done = true; if (h.what === 'pal') return this.free(b.i, h.i, b, k); if (h.what === 'elf') return this.fell(b.i, h.i, b, k);
    if (h.what === 'giant' || h.what === 'nose') {
      const g = this.g, open = isOpen(g, k, 24); if (h.what === 'nose' && inhales(g, k)) { g.sips = (g.sips || 0) + 1; d.mouth++; H.ev.push({ e: 'gulp', i: b.i, n: g.sips, of: swallows(this.n) }); if (g.sips >= swallows(this.n)) { this.g = choked(this.T.level, g, k); this.g.sips = g.sips; this.news(); } }
      if (open) { if (h.what === 'nose') d.noses++; d.opens++; } this.deal(b.i, w, open ? (h.what === 'nose' ? 2 : 1) : 0); if (open) H.ev.push({ e: 'bonk', i: b.i, what: h.what, b: b.id, now: H.men[b.i].now });
    }
  }
  /** The wall of the fort looks different? */
  dents() { const w = crumbled(this.T.stage, this.had, need(this.T.level, this.T.stage, this.n)); if (w.some((q, c) => q < this.wall[c])) { this.wall = w.map((q, c) => Math.min(q, this.wall[c])); this.h.ev.push({ e: 'fort', w: this.wall.slice(), left: this.T.left }); } }
  /** Another bit nearer to the presents. */
  deal(i, w, pts) {
    const H = this.h, T = this.T, S = this.S, s = S.stats[S.players[i].id], m = H.men[i]; if (pts) { m.now += pts; s.pts = m.now; s.hits += 1; } if (!w || T.won !== null || H.phase !== 'play') return; this.deeds(i).dealt += w; T.left = Math.max(0, T.left - w / need(T.level, T.stage, this.n)); this.moved = true;
    if (T.left <= 0) this.won = true; // at the end of this tick
  }
  /** One of his elves falls over. */
  fell(i, j, b, k) {
    const f = this.foes[j], H = this.h, L = LEVELS[this.T.level]; if (!f || f.act === DOWN) return; const gift = f.gift; Object.assign(f, { act: DOWN, k, until: k + L.away + Math.floor(Math.random() * 120), gift: 0 }); this.deeds(i).elves++; this.deal(i, this.worth(b, 'elf', k), 1);
    H.ev.push({ e: 'fell', i, j, k, until: f.until, b: b.id, now: H.men[i].now }); if (gift) { const m = H.men[i]; m.load = GIFTS[gift - 1]; this.S.stats[this.S.players[i].id].gifts++; H.ev.push({ e: 'got', i, kind: m.load, s: 0 }); }
  }
  /** Somebody throws at the snow on a friend. */
  free(by, i, b, k) { const H = this.h, m = H.men[i]; if (m.act !== SNOW) return; m.until = Math.max(k + 4, m.until - Math.round(52 + (b.r / 1000 - 0.12) * 260)); this.deeds(by).digs++; H.ev.push({ e: 'dug', i, by, until: m.until, b: b.id }); }
  /** One of ours is under the snow. */
  bury(i, k, how) {
    const H = this.h, S = this.S, m = H.men[i], p = S.players[i]; if (m.act === SNOW) return; const len = H.mine(i) ? SENSE[p.bot || 'normal'].dig * (0.8 + Math.random() * 0.5) : 170; Object.assign(m, { act: SNOW, k, until: k + Math.round(len / (1 + (m.b || 0) / 130)) }); m.dodge = 0; S.stats[p.id].got++;
    H.ev.push({ e: 'snowed', i, k, until: m.until, how, load: m.load });
  }
  /** "I was hit", says a phone. Nobody says so without a reason; but look whether it can be true. */
  owns(i, m) {
    const H = this.h, q = H.men[i]; if (spared(q, H.k - 6) && spared(q, H.k)) return; const k = Number.isInteger(m.k) ? Math.max(H.k - 60, Math.min(H.k + 20, m.k)) : H.k;
    if (m.z) { const g = this.g; if (g.kind !== m.z || !g.hit || k < g.hit - 4 || k > g.hit + 60) return; return this.bury(i, k, m.z); } const b = H.known.get(m.b); if (!b || b.i >= 0) return; H.balls = H.balls.filter((x) => x !== b); b.done = true; this.bury(i, k, 'ball');
  }
  /** "My ball hit an elf", says a phone: on that screen he was still standing there. */
  claims(i, m) { const H = this.h, b = H.known.get(m.b), f = this.foes[m.j], k = m.k; if (!b || b.i !== i || b.felled || !f || f.act === DOWN || !Number.isInteger(k) || k < b.k || k < H.k - LATEST || k > H.k + 20 || !(f.act !== 0 || H.k - f.k < 90)) return; b.felled = b.done = true; H.balls = H.balls.filter((x) => x !== b); this.fell(i, m.j, b, H.k); }

  // ---------- on, back, and the end ----------
  /** After every tick: has something been decided? */
  decide(k) {
    const T = this.T, H = this.h; if (H.phase !== 'play') return; if (this.won) { this.won = false; if (T.stage >= STAGES) return this.finish(true); T.stage++; T.left = 1; this.next('on'); return; }
    if (this.back) { this.back = false; T.pushed++; T.left = Math.min(1, T.left + LEVELS[T.level].back); this.next('back'); return; } if (k > this.end + 50) { if (T.used + k >= T.limit) return this.finish(false); this.next('turn'); }
  }
  push() { this.back = true; }
  /** The next leg. On a shared phone a turn that is nearly over ends here as well. */
  next(why) {
    const T = this.T, H = this.h, k = Math.min(H.k, this.end); H.flush(); T.used += k; if (T.deal) { T.spent += k; if (why === 'turn' || T.deal - T.spent < 13 * TPS) { T.used += Math.max(0, Math.min(T.deal - T.spent, T.limit - T.used)); T.turn++; T.spent = 0; T.then = why; why = 'turn'; } } if (T.used >= T.limit) return this.finish(false); T.why = why; this.S.r++; H.round('snap');
  }
  finish(won) { const H = this.h, T = this.T; if (won) T.left = 0; T.won = won; T.used = Math.min(T.limit, T.used + Math.min(H.k, this.end)); this.S.over = true; H.flush(); H.phase = 'over'; H.balls = []; H.send({ ...H.word(), t: 'round' }); H.save(); H.settle(fortResult(this.S)); }

  // ---------- what goes over the line ----------
  word() { const { sips, ...g } = this.g; void sips; return { g, wall: this.wall, foes: this.foes.map(slimFoe), left: this.T.left, all: this.all }; }
  /** Ten times a second while something happens: how far we are. */
  brief() { this.moved = false; return { left: Math.round(this.T.left * 1e4) / 1e4 }; }
  /** Twice a second, in case something got lost. */
  full() { this.moved = false; return this.word(); }
  keeps() { const { h, z_, ...rest } = this; void h; void z_; return JSON.parse(JSON.stringify({ ...rest, foes: rest.foes.map(({ mind, ...f }) => f) })); }
  restore(o, k) { Object.assign(this, o); this.g = resting(k); this.wait = 150; this.all = 0; this.foes = this.foes.map((f) => ({ ...f, act: 0, k, gift: 0 })); }
}
/** A ball as it goes over the line. */
const bare = ({ id, i, k, kind, r, x, y, z, vx, vy, vz }) => ({ id, i, k, kind, r, x, y, z, vx, vy, vz, b: 0 });
export const slimFoe = (f) => [f.act, f.k, f.c, f.until, f.gift];
export const thickFoe = (l) => ({ act: l[0], k: l[1], c: l[2], until: l[3], gift: l[4] });

// ---------- afterwards ----------
/** Everybody who took part, whoever did most first. We win or lose together, so everybody has the same place. */
export const fortTable = (S) => S.players.map((p) => ({ p, pts: (S.stats[p.id] && S.stats[p.id].pts) || 0, place: 1 })).sort((a, b) => b.pts - a.pts);
/** For the Family Cup: a team against the computer. All of us win, or none; and there is a star for the best thrower. */
export function fortResult(S) { const rows = fortTable(S), people = rows.filter((r) => !r.p.bot), star = people.length > 1 && people[0].pts > people[1].pts ? { id: people[0].p.id, icon: '❄️' } : null; return { rows: rows.map((r) => ({ id: r.p.id, name: r.p.name, color: r.p.color, hat: r.p.hat, bot: !!r.p.bot, team: 0, key: 'all' })), teams: S.fort.won ? 0 : 1, star }; }
