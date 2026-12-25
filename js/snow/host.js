// The referee of the snowball fight. Everyone's own phone comes up, throws and ducks for its own person, decides whether a ball hit them, and says so:
// that way a slow line never costs anybody a throw, and nobody is ever hit behind a wall on their own screen. Walls, trees, the sleigh and the points
// are the referee's, and so are the elves. Balls are known everywhere from the moment they leave a hand, and every device works out the same flight.
import { Room } from '../room.js';
import { TPS, DUCK, UP, THROW, RUN, SNOW, BURIED, LEAST, SAFE, COLS, PLACES, TREE, KINDS, GIFTS, lay, newMan, whereAt, running, spared, mends, sizeAt, launch, fine, strike, crumble, goesOn, sleighGone, SLEIGH, WIND } from './sim.js';
import { newMatch, plays, even, closeRound, done, result } from './score.js';
import { newMind, think } from './bot.js';
import { Siege } from './siege.js';
import { mate } from './mates.js';

const BEAT = 1000 / TPS;
export const COUNT = 5600, HOLD = 3300, PATIENCE = 12000; // ms: the countdown; how long it still takes once the last phone is ready; how long we wait for that phone
const CARD = 45000; // ms: on a shared phone we wait this long for "ready"
const SILENT = 4000; // so long without news from a phone, and an elf takes over
const ALONE = 60000; // so long does the clock stand still when nobody is there at all
export const TAIL = 75, GOLD = 1500; // ticks: for balls that are still in the air when the bell rings; how long the golden snowball takes at most
export const REST = 7500; // ms between two rounds
const LATE = 300; // ticks: how old a ball may be that somebody says has hit them

const STATS = () => ({ hits: 0, got: 0, balls: 0, blocks: 0, gifts: 0, trees: 0, far: 0 });
/** Somebody behind their wall, in as few numbers as possible, and back. */
export const slim = (m) => [m.act, m.k, m.p, m.from, Math.round(m.yaw * 1000), Math.round(m.pitch * 1000), m.wall.reduce((n, h) => n * 4 + h, 0), m.pile, m.load ? GIFTS.indexOf(m.load) + 1 : 0, m.tree, m.until, m.safe, m.now, m.away ? 1 : 0, m.n];
export function thick(l, m) { Object.assign(m, { act: l[0], k: l[1], p: l[2], from: l[3], yaw: l[4] / 1000, pitch: l[5] / 1000, pile: l[7], load: l[8] ? GIFTS[l[8] - 1] : null, tree: l[9], until: l[10], safe: l[11], now: l[12], away: !!l[13], n: Math.max(m.n || 0, l[14]) }); let w = l[6]; for (let c = COLS - 1; c >= 0; c--) { m.wall[c] = w % 4; w = Math.floor(w / 4); } return m; }

export class SnowHost extends Room {
  static kind = 'snow'; static least = 1; static beat = 33;
  static defaults = { sides: true, snowSecs: 90, bouts: 3, treats: true };

  setUp() { this.S = null; this.men = []; this.forts = []; this.at = []; this.balls = []; this.known = new Map(); this.falls = []; this.ev = []; this.busy = new Set(); this.k = 0; this.base = 0; this.goAt = 0; this.until = 0; this.sleigh = null; this.next = 0; this.gold = 0; this.lonely = 0; this.siege = null; }

  // ---------- rounds ----------
  start() {
    if (this.roster.length < this.constructor.least) return; this.openCup(); const people = this.roster.filter((r) => !r.bot);
    this.S = newMatch(this.roster, this.set, Math.floor(Math.random() * 2 ** 31), !this.net && people.length > 1); this.S.stats = {}; this.siege = this.S.fort ? new Siege(this) : null; this.lobby(); this.round('start');
  }
  /** A fresh square, with whole walls. */
  round(t = 'snap') {
    const S = this.S; even(S); const on = plays(S), was = this.men; this.men = S.players.map((p, i) => this.body(p, !on[i])); if (this.siege) this.men.forEach((m, i) => { if (was[i]) { m.load = was[i].load; m.aims = was[i].aims; m.away = was[i].away; m.heard = was[i].heard; } }); for (const p of S.players) if (!S.stats[p.id]) S.stats[p.id] = STATS();
    this.set_(); this.balls = []; this.known.clear(); this.falls = []; this.ev = []; this.k = this.base = 0; this.sleigh = null; this.next = 8 * TPS + Math.floor(Math.random() * 300); this.gold = 0; if (this.siege) this.siege.leg(); this.count(t);
  }
  body(p, out) { return { ...newMan(), out, b: p.boost, bot: !!p.bot, now: 0, heard: Date.now(), away: false, mind: newMind(p.bot || 'normal') }; }
  /** Gives everybody a place. */
  set_() {
    const S = this.S, on = this.men.map((m, i) => i).filter((i) => !this.men[i].out), spots = this.siege ? this.siege.lay(on.length) : lay(S.sides ? on.map((i) => S.players[i].t) : null, on.length); this.forts = this.men.map(() => null); on.forEach((i, n) => { this.forts[i] = spots[n]; });
    this.at = this.men.map((_, i) => (this.at[i] !== undefined && this.k ? this.at[i] : Math.floor(Math.random() * PLACES)));
  }
  /** Everybody ready? People who share a phone say so themselves. */
  count(t = 'snap') {
    const S = this.S, now = Date.now(), on = (this.siege && this.siege.pause) || 0, /* they run on to the next stage: nobody has to be ready for that */ here = on ? [] : S.players.filter((p, i) => !p.bot && !this.men[i].out && this.present(p.id)).map((p) => p.id), cards = !this.net && !this.demo && here.length > 0 && (here.length > 1 || !!S.heats) && !this.k;
    this.phase = cards ? 'pass' : 'grid'; this.goAt = now + (on || COUNT) - this.k * BEAT; this.base = this.k; this.lined = now; this.held = cards; this.busy = new Set(this.demo ? [] : here); this.send({ ...this.word(), t }); this.save();
  }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  /** Milliseconds in this round. In the countdown it is still before `base`. */
  clock() { return this.phase === 'pass' ? this.base * BEAT - COUNT : Date.now() - this.goAt; }
  /** What the rules need to know. */
  get F() { const F = { forts: this.forts, men: this.men, sides: this.S.sides ? this.S.players.map((p) => p.t) : null, at: this.at, sleigh: this.sleigh, balls: this.balls, falls: this.falls }; return this.siege ? this.siege.more(F) : F; }
  /** When the bell rings. */
  get end() { return this.siege ? this.siege.end : this.S.secs * TPS; }
  word() {
    const S = this.S; return { t: 'snap', game: 'snow', S, phase: this.phase, clock: this.clock(), s: this.goAt, base: this.base, wait: this.held ? [...this.busy] : null, left: this.phase === 'rest' ? Math.max(0, this.until - Date.now()) : null, forts: this.forts, at: this.at, men: this.men.map((m) => (m.out ? null : slim(m))), balls: this.balls.map(wire), falls: this.falls, sleigh: this.sleigh, gold: this.gold, ...(this.siege ? { z: this.siege.word() } : {}) };
  }
  catchUp(link) { link.send(this.word()); }
  /** Somebody comes in halfway: takes over from an elf who was only helping, or gets a wall of their own and everybody moves up a little. */
  late(r) {
    const S = this.S; if (!S || S.over || S.players.some((p) => p.id === r.id)) return; const p = { id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist, t: r.team && !S.fort ? 1 : 0, help: false }; S.stats[r.id] = STATS();
    let i = S.players.findIndex((q) => q.help && q.t === p.t); if (i < 0) i = S.players.findIndex((q) => q.help);
    if (i >= 0) { p.t = S.players[i].t; S.players[i] = p; Object.assign(this.men[i], { bot: false, b: p.boost, heard: Date.now(), now: 0 }); } else { S.players.push(p); this.men.push(this.body(p, false)); if (this.phase !== 'rest') { this.set_(); this.balls = []; this.falls = []; } else { this.men.at(-1).out = true; this.forts.push(null); this.at.push(1); } }
    this.ev = []; this.send(this.word()); this.save();
  }
  /** Only for phones that already have the whole picture. */
  report(m, quick) { this.deliver(m); for (const l of this.links.keys()) l.send(m, quick); }

  // ---------- what the players say ----------
  hear(id, m, link) {
    const S = this.S; if (!S || S.over || m.n !== S.id) return;
    if (m.t === 'here') { if (this.busy.delete(id)) this.lineUp(); return; }
    if (m.t === 'on' && !this.net && this.phase === 'rest') { this.until = Math.min(this.until, Date.now() + 250); return; } // whoever shares a phone has seen enough
    const i = S.players.findIndex((p) => p.id === id), q = this.men[i]; if (!q || q.out || S.players[i].bot) return; q.heard = Date.now();
    if (q.away) { q.away = false; if (link) this.catchUp(link); else if (this.phase === 'play') this.deliver(this.word()); return; } // an elf has been standing in: first see how things are
    if (this.phase !== 'play' || m.r !== S.r) return;
    if (m.t === 'p') this.moves(i, m, link); else if (m.t === 'a') { if (q.act === UP && Number.isFinite(m.y) && Number.isFinite(m.q)) { q.yaw = m.y / 1000; q.pitch = m.q / 1000; } } else if (m.t === 'ow') { if (this.siege) this.siege.owns(i, m); else this.owns(i, m); } else if (m.t === 'hit' && this.siege) this.siege.claims(i, m);
    this.flush();
  }
  /** Somebody comes up, ducks, runs or throws. */
  moves(i, m, link) {
    const q = this.men[i], l = m.l; if (!Array.isArray(l) || l.length !== 6 || !l.every(Number.isInteger) || l[0] < DUCK || l[0] > RUN || l[2] < 0 || l[3] < 0 || l[2] >= PLACES || l[3] >= PLACES) return;
    const k = Math.max(this.k - 90, Math.min(this.k + 30, l[1])); if (q.act === SNOW) { if (k < q.k + LEAST - 12) return; q.safe = k + SAFE; }
    Object.assign(q, { act: l[0], k, p: l[2], from: l[3], yaw: l[4] / 1000, pitch: l[5] / 1000 }); this.ev.push({ e: 'p', i, l: [l[0], k, l[2], l[3], l[4], l[5]] });
    if (l[0] !== THROW) return; const b = Array.isArray(m.b) ? m.b.slice(0, 5) : [], kind = b[0] && b[0].kind;
    if (!b.length || !b.every((x) => fine(x) && x.i === i && x.kind === kind && !this.known.has(x.id) && Math.abs(x.k - k) < 3) || b.length > (KINDS[kind].n || 1) || (kind !== 'snow' && q.load !== kind)) { if (link) this.catchUp(link); return; } // that cannot be: show them how things really are
    this.away_(i, b.map((x) => ({ ...wire(x), b: q.b || 0 })));
  }
  /** Balls that leave a hand. */
  away_(i, list) { const q = this.men[i], s = this.S.stats[this.S.players[i].id]; for (const b of list) { b.seen = b.k; this.balls.push(b); this.known.set(b.id, b); q.n = Math.max(q.n, (b.id % 100000) + 1); } if (list[0].kind !== 'snow') q.load = null; s.balls++; this.ev.push({ e: 'b', l: list.map(wire) }); }
  /** "I was hit!" Nobody says so without a reason. */
  owns(i, m) {
    const q = this.men[i]; if (spared(q, this.k - 6) && spared(q, this.k)) return; const b = m.f ? null : this.known.get(m.b), f = m.f && this.falls.find((x) => x.i === i); if (!b && !f) return; if (b && (b.i === i || (this.S.sides && this.S.players[b.i].t === this.S.players[i].t))) return;
    this.bury(i, b ? b.i : f.by, b, Number.isInteger(m.k) ? Math.max(this.k - 60, Math.min(this.k + 20, m.k)) : this.k); if (b) this.balls = this.balls.filter((x) => x !== b);
  }

  // ---------- what happens ----------
  /** Somebody disappears under the snow. */
  bury(i, by, b, k = this.k) {
    if (this.over_) return; // the golden snowball: only the very first one counts
    const S = this.S, q = this.men[i], o = this.men[by], a = S.stats[S.players[by].id], s = S.stats[S.players[i].id], len = Math.round(BURIED / (1 + (q.b || 0) / 130)); Object.assign(q, { act: SNOW, k, until: k + len }); s.got++; if (o) { o.now++; a.hits++; if (b) { const w = this.forts[i], d = Math.round(Math.sqrt((w.x - b.x / 1000) ** 2 + (w.z - b.z / 1000) ** 2) * 10) / 10; a.far = Math.max(a.far, d); } else a.trees++; }
    this.ev.push({ e: 'hit', i, by, k, until: q.until, b: b ? b.id : 0, kind: b ? b.kind : 'tree', now: o ? o.now : 0, load: q.load }); if (this.gold) this.over_ = true;
  }
  dig(i, k = this.k) { const q = this.men[i]; Object.assign(q, { act: DUCK, k, safe: k + SAFE }); this.ev.push({ e: 'p', i, l: [DUCK, k, q.p, q.from, Math.round(q.yaw * 1000), Math.round(q.pitch * 1000)] }); }
  /** Is somebody else than their own phone looking after this one? */
  mine(i) { return this.S.players[i].bot || this.men[i].away; }
  /** One tick. */
  beat() {
    const S = this.S, k = ++this.k, F = this.F, play = k <= this.end || this.gold;
    this.men.forEach((m, i) => {
      if (m.out) return; const c = mends(m, k); if (c >= 0) { m.wall[c]++; m.pile--; this.ev.push({ e: 'mend', i, c }); }
      if (m.act === SNOW && k >= m.until + (this.mine(i) ? 0 : 60)) this.dig(i); if (m.act === THROW && k - m.k > 22) { m.act = DUCK; m.k += 18; } else if (m.act === RUN && !running(m, k)) { m.act = DUCK; m.k = k; }
      if (this.mine(i) && play) this.elf(F, i, m, k);
    });
    if (this.siege) this.siege.beat(F, k);
    // The balls: each goes on from where it was the last time.
    for (const b of this.balls) while (b.seen < k && !b.done) { const h = strike(F, b, ++b.seen); if (h) this.lands(F, b, h, b.seen); } this.balls = this.balls.filter((b) => !b.done);
    for (const [id, b] of this.known) if (k - b.k > LATE) this.known.delete(id);
    if (this.siege) return this.siege.decide(k);
    for (const f of this.falls) if (f.at === k) { const m = this.men[f.i]; if (this.mine(f.i) && m.p === this.at[f.i] && !running(m, k) && !spared(m, k)) this.bury(f.i, f.by, null); } this.falls = this.falls.filter((f) => f.at > k - 90);
    if (this.sleigh && sleighGone(this.sleigh, k)) this.sleigh = null;
    if (S.treats && !this.sleigh && k >= this.next && k < this.end - 9 * TPS && !this.gold) { this.sleigh = { id: k, k: k + 20, dir: Math.random() < 0.5 ? 1 : -1, kind: GIFTS[Math.floor(Math.random() * GIFTS.length)], got: false }; this.next = k + Math.floor((SLEIGH.far * 2) / SLEIGH.v + 9 + Math.random() * 7) * TPS; this.ev.push({ e: 'sleigh', s: this.sleigh }); }
    if (this.over_) { this.over_ = false; this.finish(); } else if (this.gold ? k > this.gold + GOLD : k > this.end + TAIL) this.bell();
  }
  lands(F, b, h, k) {
    if (this.siege) return this.siege.lands(F, b, h, k);
    const m = this.men[h.i], S = this.S, a = S.stats[S.players[b.i].id];
    if (h.what === 'block') { const { wall, gone } = crumble(m.wall, b, h.c); m.wall = wall; a.blocks += gone; this.ev.push({ e: 'wall', i: h.i, w: slim(m)[6], b: b.id }); if (goesOn(b)) { (b.past = b.past || []).push(h.i); const more = strike(F, b, k); if (more && more.what !== 'block') this.lands(F, b, more, k); } else b.done = true; return; }
    if (h.what === 'man') { b.done = true; if (this.mine(h.i)) this.bury(h.i, b.i, b, k); return; } // people say so themselves
    if (h.what === 'tree') { b.done = true; if (k >= m.tree) { m.tree = k + TREE.again; const f = { i: h.i, by: b.i, at: Math.max(k + TREE.fall, this.k + 12) }; this.falls.push(f); this.ev.push({ e: 'tree', ...f, tree: m.tree }); } return; }
    if (h.what === 'gift') { b.done = true; if (this.sleigh && !this.sleigh.got) { this.sleigh.got = true; const o = this.men[b.i]; o.load = this.sleigh.kind; a.gifts++; this.ev.push({ e: 'got', i: b.i, kind: o.load, s: this.sleigh.id }); } return; }
    b.done = true;
  }
  /** An elf at the buttons. */
  elf(F, i, m, k) {
    for (const c of (this.siege ? mate : think)(F, i, m.mind, k)) {
      if (c === 'up') { if (m.act === DUCK) { m.act = UP; m.k = k; this.says(i); } } else if (c === 'throw') { if (m.act !== UP || k - m.k < WIND) continue; const kind = m.load || 'snow', b = launch(this.forts[i], whereAt(m, k), m.yaw, m.pitch, kind, sizeAt(k - m.k), k, i, m.n); for (const x of b) x.b = m.b || 0; m.act = THROW; m.k = k; m.ready = k + 40; this.says(i); this.away_(i, b); }
      else if (c.run !== undefined) { if (m.act === SNOW || c.run === m.p) continue; m.from = m.p; m.p = c.run; m.act = RUN; m.k = k; this.says(i); } else if (Number.isFinite(c.yaw) && Number.isFinite(c.pitch)) { m.yaw = c.yaw; m.pitch = c.pitch; }
    }
  }
  says(i) { const m = this.men[i]; this.ev.push({ e: 'p', i, l: [m.act, m.k, m.p, m.from, Math.round(m.yaw * 1000), Math.round(m.pitch * 1000)] }); }

  // ---------- the clock ----------
  tick() {
    const S = this.S, now = Date.now(); if (!S || S.over) return; const gap = now - (this.ticked || now); this.ticked = now;
    if (this.phase === 'pass') { for (const id of this.busy) if (now - this.lined > CARD || !this.present(id)) this.busy.delete(id); if (!this.busy.size) this.lineUp(); return; }
    if (this.phase === 'grid') {
      const was = this.held, left = () => this.clock() - this.base * BEAT; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id);
      this.held = this.busy.size > 0 && (was || left() > -HOLD); if (this.held) this.goAt = now + HOLD - this.base * BEAT; if (this.held !== was || (left() < -300 && now - (this.told || 0) > 450)) this.tellTime();
      if (left() >= 0) { this.phase = 'play'; for (const m of this.men) m.heard = Math.max(m.heard, now); this.tellTime(); }
    }
    if (this.phase === 'rest') { if (now > this.until) { S.r++; this.round(); } return; }
    if (this.phase !== 'play') return;
    this.men.forEach((m, i) => { if (!S.players[i].bot && !m.out && !m.away && (now - m.heard > SILENT || !this.present(S.players[i].id))) { m.away = true; m.mind = newMind('normal'); if (m.act === UP) { m.act = DUCK; m.k = this.k; } } });
    // Nobody there at all? Then the clock waits for them, for a while.
    if (!this.demo && S.players.some((p) => !p.bot) && this.men.every((m, i) => S.players[i].bot || m.out || m.away)) { this.lonely += gap; if (this.lonely < ALONE) { this.goAt += gap; this.stood = true; return; } } else this.lonely = 0;
    if (this.stood) { this.stood = false; this.tellTime(); }
    let to = Math.floor(this.clock() / BEAT); if (to - this.k > 90) { this.goAt = now - (this.k + 1) * BEAT; to = this.k + 1; this.tellTime(); } // this phone was asleep, and so was the square
    while (this.k < to && this.phase === 'play') this.beat(); this.flush(); if (this.phase !== 'play') return;
    if (now - (this.cast_ || 0) > 95) { this.cast_ = now; this.news(now); } if (now - (this.kept || 0) > 1500) { this.kept = now; this.save(); }
  }
  /** One phone fewer to wait for. */
  lineUp() { if (this.phase === 'pass') { if (this.busy.size) return this.tellTime(); this.phase = 'grid'; this.held = false; this.goAt = Date.now() + HOLD - this.base * BEAT; this.tellTime(); } else if (this.phase === 'grid' && !this.busy.size && this.held) { this.held = false; this.goAt = Date.now() + HOLD - this.base * BEAT; this.tellTime(); } }
  tellTime() { this.told = Date.now(); this.report({ t: 'go', n: this.S.id, r: this.S.r, phase: this.phase, clock: this.clock(), s: this.goAt, base: this.base, w: this.held ? [...this.busy] : null }); }
  flush() { if (this.ev.length) this.report({ t: 'ev', n: this.S.id, r: this.S.r, at: this.clock(), l: this.ev.splice(0) }); }
  /** Where everybody aims, and twice a second everything there is to know, so that nothing that got lost stays lost. */
  news(now) {
    const full = now - (this.full || 0) > 480; if (full) this.full = now; const up = this.men.flatMap((m, i) => (!m.out && m.act === UP ? [[i, Math.round(m.yaw * 1000), Math.round(m.pitch * 1000)]] : [])); const Z = this.siege; if (!full && !up.length && !(Z && Z.moved)) return;
    this.report({ t: 'w', n: this.S.id, r: this.S.r, at: this.clock(), a: up, ...(full ? { k: this.k, m: this.men.map((m) => (m.out ? null : slim(m))), g: this.gold } : {}), ...(Z ? { z: full ? Z.full() : Z.brief() } : {}) }, true);
  }

  // ---------- the bell ----------
  bell() {
    const S = this.S; if (S.sides && !this.gold) { const s = [0, 1].map((t) => this.men.reduce((n, m, i) => n + (S.players[i].t === t ? m.now : 0), 0)); if (s[0] === s[1]) { this.gold = this.k; this.balls = []; this.ev.push({ e: 'gold', k: this.k }); return; } }
    this.finish();
  }
  /** The end of a round, and perhaps of the match. */
  finish() {
    const S = this.S; this.flush(); this.gold = 0; closeRound(S, this.men.map((m) => (m.out ? null : m.now))); this.balls = []; this.falls = []; this.sleigh = null; const end = done(S); S.over = end || null; this.phase = end ? 'over' : 'rest'; this.until = Date.now() + REST;
    this.send({ ...this.word(), t: 'round' }); this.save(); if (end) this.settle(result(S));
  }

  // ---------- surviving a reload ----------
  keeps() { return this.S && this.phase !== 'lobby' ? { snap: { S: this.S, phase: this.phase, k: this.k, base: this.base, gold: this.gold, next: this.next, forts: this.forts, at: this.at, men: this.men.map(({ mind, ...m }) => m), ...(this.siege ? { z: this.siege.keeps() } : {}) } } : null; }
  restore({ snap }) {
    const now = Date.now(); Object.assign(this, { S: snap.S, phase: snap.phase, k: snap.k, base: snap.base, gold: snap.gold, next: snap.next, forts: snap.forts, at: snap.at, until: now + 5000, lined: now, held: false });
    this.men = snap.men.map((m, i) => ({ ...m, mind: newMind(this.S.players[i].bot || 'normal'), heard: now + 6000, away: false })); if (this.S.fort) { this.siege = new Siege(this); if (snap.z) this.siege.restore(snap.z, this.k); } if (this.phase === 'rest' || this.phase === 'over') return;
    for (const m of this.men) if (m.act === UP || m.act === THROW || m.act === RUN) { m.act = DUCK; m.k = this.k; } // a moment to get your thumbs back in place
    if (this.phase === 'pass') { this.held = true; this.busy = new Set(this.S.players.filter((p, i) => !p.bot && !this.men[i].out).map((p) => p.id)); } else { this.phase = 'grid'; this.base = this.k; this.goAt = now + COUNT - this.base * BEAT; }
  }
}
/** A ball as it goes over the line: without what the referee has scribbled on it. */
const wire = ({ id, i, k, kind, r, x, y, z, vx, vy, vz, b }) => ({ id, i, k, kind, r, x, y, z, vx, vy, vz, b: b || 0 });
