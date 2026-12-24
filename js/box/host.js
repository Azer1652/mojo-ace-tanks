// The referee's side of Silent Fight: who is who, who fights whom, and the clock.
// The phones of the two boxers send their buttons; this decides at which moment each
// one counts and tells everybody. The rules themselves are in sim.js, and every
// device works them out for itself.
import { Room } from '../room.js';
import { newFight, TPS } from './sim.js';
import { Reel, print } from './reel.js';
import { newMind, think } from './bot.js';
import { newDraw, current, won, result } from './bouts.js';

export const MEN = ['santa', 'mrs', 'snowman', 'nut', 'ginger', 'turkey', 'deer', 'yeti'];
const TICK = 1000 / TPS;
const PICK = 20000; // ms to choose a fighter
const INTRO = 7000, AGAIN = 4200, AFTER = 6500, HOLD = 3300, PATIENCE = 12000; // before a fight; before the next bout of it; after it; the count-down; how long to wait for a phone that still shows nothing
const LATE = 18; // ticks a button may have been on its way and still count from when it was pressed
const SILENT = 4000; // this long without a sign of life, and an elf puts on the gloves
const COOL = 9000, GAP = 1300, FLY = 40; // ms between two things from one person in the crowd, and from everybody together; ticks they are in the air

export class Box extends Room {
  static kind = 'box'; static least = 2; static beat = 50;
  static defaults = { bouts: 'auto', final: 2, dirt: true, jeer: true };

  setUp() { this.M = null; this.reel = null; this.wear = this.wear || new Map(); this.minds = []; this.busy = new Set(); this.until = 0; this.goAt = 0; this.cool = new Map(); this.serial = 0; }

  // ---------- one evening of boxing ----------
  start() {
    if (this.roster.length < this.constructor.least) return;
    this.openCup();
    const men = MEN.slice(), players = this.roster.map((r) => ({ id: r.id, name: r.name, color: r.color, hat: r.hat, bot: r.bot || null, boost: r.boost, assist: r.assist, man: null }));
    const ids = players.map((p) => p.id).sort(() => Math.random() - 0.5);
    // Somebody who fought before is probably happy with who they were.
    for (const p of players) { const m = this.wear.get(p.id); if (m && men.includes(m)) { p.man = m; men.splice(men.indexOf(m), 1); } }
    this.M = { id: Math.floor(Math.random() * 2 ** 31), players, T: null, ids, chosen: players.filter((p) => p.bot).map((p) => p.id), stats: Object.fromEntries(ids.map((id) => [id, { hurt: 0, landed: 0, blocked: 0, dirty: 0, best: 0, caught: 0, downs: 0, kos: 0, threw: 0 }])), told: [], n: 0, f: null, jeer: !!this.set.jeer };
    this.phase = 'pick'; this.until = this.net && !this.demo ? Date.now() + PICK : 0; this.lobby(); this.send({ ...this.word(), t: 'start' }); this.save(); if (this.demo) this.dress();
  }
  who(id) { return this.M.players.find((p) => p.id === id); }
  present(id) { return this.roster.some((r) => r.id === id && r.on); }
  human(id) { return !this.who(id).bot; }
  /** Everything there is to know at this moment, for a phone that knows nothing. */
  word() {
    const M = this.M, now = Date.now();
    return { t: 'snap', game: 'box', M, phase: this.phase, left: this.until ? Math.max(0, this.until - now) : null, clock: now - this.goAt, s: this.goAt, wait: this.held ? [...this.busy] : null, F: this.reel && this.reel.sure, q: this.reel ? this.reel.q : [] };
  }
  catchUp(link) { link.send(this.word()); }
  /** The state has changed: everybody gets all of it. It is small, and nobody can miss a part. */
  tell() { this.send(this.word()); this.save(); }

  /** Everybody has chosen, or time is up: hand out what is left and draw the fights. */
  dress() {
    const M = this.M, left = MEN.filter((m) => !M.players.some((p) => p.man === m)).sort(() => Math.random() - 0.5);
    for (const p of M.players) { if (!p.man) p.man = left.pop(); if (!p.bot) this.wear.set(p.id, p.man); }
    M.T = newDraw(M.ids, this.set.bouts, this.set.final); this.nextBout();
  }
  /** The next bout in which somebody is really fighting. What elves do among themselves is over in no time. */
  nextBout() {
    const M = this.M; M.told = [];
    for (;;) {
      const f = current(M.T); if (!f) return this.finish();
      const seed = Math.floor(Math.random() * 2 ** 31), two = [f.a, f.b].map((id) => this.who(id)); M.n++;
      this.reel = new Reel(newFight(M.n, seed, two, this.set.dirt)); this.minds = two.map((p) => newMind(p.bot || 'normal'));
      if (this.demo || !M.players.some((p) => !p.bot) || two.some((p) => !p.bot)) break;
      const F = this.reel.F; for (let k = 0; !F.over && k < 40000; k++) { for (let w = 0; w < 2; w++) for (const a of think(F, w, this.minds[w])) this.reel.add([F.k, w, a, this.number()]); this.reel.to(F.k + 1); }
      M.told.push([f.a, f.b, F.over ? F.over.w : 0]); this.count(F.over ? F : { ...F, over: { w: 0, how: 'bell' } }); this.reel = null;
    }
    const f = current(M.T); M.f = { a: f.a, b: f.b, name: f.name, need: f.need, won: f.won.slice() }; // the fight on the card: after a bout the list has already moved on
    const first = !f.won[0] && !f.won[1], now = Date.now();
    this.phase = 'intro'; this.until = 0; this.goAt = now + (first ? INTRO : AGAIN); this.lined = now; this.heardOf = [now, now]; this.away = [false, false]; this.jeerAt = now + 9000;
    // Nobody starts before the boxers' phones show the ring. On a shared phone the boxers say themselves when they are ready.
    this.busy = new Set(this.demo ? [] : [f.a, f.b].filter((id) => this.human(id) && this.present(id))); this.held = !this.net && !this.solo && this.busy.size > 0;
    if (this.held) this.goAt = now + 1e7;
    this.tell();
  }
  /** Writes down what a bout has done to the match. */
  count(F) {
    const M = this.M, f = current(M.T), ids = [f.a, f.b];
    F.men.forEach((m, w) => { const s = M.stats[ids[w]], o = F.men[1 - w]; for (const k of ['hurt', 'landed', 'blocked', 'dirty']) s[k] += m.st[k]; s.best = Math.max(s.best, m.st.best); s.caught += m.cards; s.downs += m.downs; s.kos += o.downs; });
    M.T.hurt = Object.fromEntries(Object.entries(M.stats).map(([id, s]) => [id, s.hurt])); won(M.T, F.over.w); if (M.f && M.f.a === f.a && M.f.b === f.b) M.f.won = f.won.slice();
  }

  // ---------- what the players say ----------
  hear(id, m, link) {
    const M = this.M; if (!M || m.n !== M.id || this.phase === 'over') return;
    if (m.t === 'man') return this.choose(id, m.k);
    const f = M.T && current(M.T), w = f ? (f.a === id ? 0 : f.b === id ? 1 : -1) : -1;
    if (m.t === 'here') { if (this.phase === 'intro' && m.b === M.n && this.busy.delete(id)) this.lineUp(); return; }
    if (m.t === 'skip') { if (!this.net && this.phase === 'after' && Date.now() > this.until - AFTER + 1800) this.until = Date.now(); return; }
    if (this.phase !== 'fight' || m.b !== M.n) return;
    if (m.t === 'jeer') return this.jeer(id, m.a);
    if (w < 0) return; this.heardOf[w] = Date.now(); if (this.away[w]) { this.away[w] = false; this.minds[w].let = 0; }
    if (m.t === 'b' && /^(jab|wallop|dirty|block|free|tap)$/.test(m.a) && Number.isFinite(m.k)) this.button([Math.min(Math.round(m.k), this.reel.F.k + 12), w, m.a, m.i | 0]);
  }
  /** Someone wants to be this fighter. First come, first served. */
  choose(id, k) {
    const M = this.M, p = this.who(id); if (this.phase !== 'pick' || !p || p.bot || !MEN.includes(k)) return;
    const o = M.players.find((q) => q.man === k && q !== p); if (o && M.chosen.includes(o.id)) return; if (o) o.man = null; // only a memory of last time
    p.man = k; if (!M.chosen.includes(id)) M.chosen.push(id);
    if (M.players.every((q) => M.chosen.includes(q.id) || !this.present(q.id))) return this.dress(); this.tell();
  }
  /** One phone fewer to wait for. */
  lineUp() {
    if (this.busy.size) return this.tell(); // on a shared phone the others can see who is ready
    if (this.held) { this.held = false; this.goAt = Date.now() + HOLD; this.tell(); }
  }
  /** Elves and the crowd count down, players count up: no button ever gets the number of another. */
  number() { return --this.serial; }
  /** News of the fight means nothing to a phone that has not had the whole picture yet: only those who have said hello get it. */
  report(m) { this.deliver(m); for (const link of this.links.keys()) link.send(m); }
  button(e) { this.report({ t: 'b', n: this.M.n, e: this.reel.add(e) }); }
  /** Somebody in the crowd wants to help. Or not. */
  jeer(id, a) {
    const now = Date.now(), M = this.M, r = this.roster.find((q) => q.id === id), f = current(M.T); if (!this.set.jeer || !r || !/^(snow0|snow1|fish|tell)$/.test(a) || id === f.a || id === f.b) return;
    if (now < (this.cool.get(id) || 0) || now < (this.thrown || 0) + GAP) return; this.cool.set(id, now + COOL); this.thrown = now; if (M.stats[id]) M.stats[id].threw++;
    this.button([this.reel.F.k + (a === 'tell' ? 6 : FLY), -1, a, this.number(), id]);
  }

  // ---------- the clock ----------
  clock() { return Date.now() - this.goAt; }
  tick() {
    const M = this.M, now = Date.now(); if (!M) return;
    if (this.phase === 'pick') { if ((this.until && now > this.until) || !M.players.some((p) => !M.chosen.includes(p.id) && this.present(p.id))) this.dress(); return; }
    if (this.phase === 'intro') {
      if (this.net) { const was = this.held; for (const id of this.busy) if (now - this.lined > PATIENCE || !this.present(id)) this.busy.delete(id); this.held = this.busy.size > 0 && (was || this.clock() > -HOLD); if (this.held) this.goAt = now + HOLD; if (was !== this.held) this.tell(); else if (now - (this.told || 0) > 450) this.time(); }
      if (this.clock() >= 0) { this.phase = 'fight'; this.heardOf = [now, now]; this.told = 0; }
    }
    if (this.phase === 'fight') this.fight(now); else if (this.phase === 'after' && now >= this.until) this.nextBout();
  }
  fight(now) {
    const R = this.reel, M = this.M, f = current(M.T), ids = [f.a, f.b]; let to = Math.floor(this.clock() / TICK);
    if (R.again) R.to(R.F.k); // a button from a moment ago: that may even have stopped the last punch
    // This device was asleep. The fight waited for it, for nobody could tell the others anything.
    if (to - R.F.k > 90) { this.goAt = now - (R.F.k + 3) * TICK; to = R.F.k + 3; this.time(); }
    const elf = ids.map((id, w) => this.demo || !this.human(id) || !this.present(id) || (this.net && !this.isLocal(id) && now - this.heardOf[w] > SILENT));
    while (R.F.k < to && !R.F.over) {
      const k = R.F.k; R.to(k);
      for (let w = 0; w < 2; w++) if (elf[w]) { this.away[w] = true; for (const a of think(R.F, w, this.minds[w])) this.button([k, w, a, this.number()]); }
      if (!this.demo && this.set.jeer && now > this.jeerAt) this.elfJeers(now, f);
      R.to(k + 1);
    }
    R.settle(R.F.over ? R.F.k - LATE : to - LATE); R.ev = [];
    if (R.F.over && to > R.F.k + LATE) { R.settle(R.F.k); if (R.sure.over) return this.done(); }
    if (now - (this.told || 0) > 300) { this.time(); if (now - (this.kept || 0) > 1000) { this.kept = now; this.save(); } }
  }
  isLocal(id) { const r = this.roster.find((q) => q.id === id); return !!(r && r.local); }
  /** What time it is, and up to where the fight is certain. */
  time() { this.told = Date.now(); const R = this.reel; this.report({ t: 'at', n: this.M.n, clock: this.clock(), s: this.goAt, k: R.sure.k, h: print(R.sure) }); }
  /** Elves who are out watch, and throw something now and then. */
  elfJeers(now, f) { const l = this.M.players.filter((p) => p.bot && p.id !== f.a && p.id !== f.b); this.jeerAt = now + 9000 + Math.random() * 14000; if (l.length) this.jeer(l[Math.floor(Math.random() * l.length)].id, ['snow0', 'snow1', 'fish', 'fish'][Math.floor(Math.random() * 4)]); }
  done() {
    const F = this.reel.sure; this.count(F); this.phase = 'after'; this.until = Date.now() + AFTER; this.tell();
  }

  // ---------- the result ----------
  finish() {
    const M = this.M, R = result(M.T); M.rank = R; this.phase = 'over'; this.until = 0; this.reel = null; M.star = this.star(); this.tell();
    this.settle({ rows: R.map(([id, key]) => { const p = this.who(id); return { id, name: p.name, color: p.color, hat: p.hat, bot: p.bot, team: 0, key }; }), star: M.star });
  }
  /** Two extra points in the Family Cup for whoever got away with the most. */
  star() { const l = this.M.players.filter((p) => !p.bot).map((p) => [this.M.stats[p.id].dirty, p.id]).sort((a, b) => b[0] - a[0]); return l.length && l[0][0] && (!l[1] || l[0][0] > l[1][0]) ? { id: l[0][1], icon: '😈' } : null; }

  // ---------- surviving a reload ----------
  keeps() { return this.M && { snap: { M: this.M, phase: this.phase, left: this.until ? this.until - Date.now() : 0, F: this.reel && this.reel.sure, q: this.reel ? this.reel.q : [], serial: this.serial } }; }
  restore({ snap }) {
    const now = Date.now(), M = snap.M, f = M.T && current(M.T);
    Object.assign(this, { M, phase: snap.phase, serial: snap.serial - 1000, until: snap.left ? now + Math.max(4000, snap.left) : 0, heardOf: [now + 6000, now + 6000], away: [false, false], jeerAt: now + 12000 });
    if (snap.F) { this.reel = new Reel(snap.F, snap.q); this.minds = f && [f.a, f.b].map((id) => newMind(this.who(id).bot || 'normal')); }
    if (snap.phase === 'intro') { this.busy = new Set([f.a, f.b].filter((id) => this.human(id))); this.lined = now; this.held = !this.net && !this.solo && this.busy.size > 0; this.goAt = now + (this.held ? 1e7 : AGAIN); }
    // The fight goes on where it was, after a moment to get your hands back on the buttons.
    if (snap.phase === 'fight') this.goAt = now + 2600 - snap.F.k * TICK;
  }
}
