// The tanks referee: it owns the clock, gathers commands, and tells everyone
// (itself included) when a volley fires. It works out each result immediately
// and never waits for the 3D playback. The people are in room.js.
import * as sim from './sim.js';
import { Room, steady } from './room.js';
import { botCommand, botMove, botHaunt } from './bot.js';
import { hauntSecs } from './ghosts.js';
import { CRACKER } from './twists.js';
import { Judge } from './replay.js';

const GRACE = 2500;
const AWAY = 12000; // how long everyone waits for a phone that just dropped out

export class Host extends Room {
  static kind = 'tanks';
  static defaults = { mode: 'party', turns: false, rounds: 8, secs: 30, map: 'random', teams: false, crackers: true };

  setUp() {
    this.S = null; this.done = new Map(); this.live = new Map(); this.joins = []; this.haunts = new Map(); // ghost id -> mischief waiting for its moment
    this.judge = this.demo ? null : new Judge();
  }
  /** A match that had just ended is kept too, so that a reload does not cost anyone the podium. */
  restore({ snap, best }) { this.S = sim.loadState(snap); this.phase = this.S.over ? 'over' : 'resolve'; this.until = Date.now() + 6000; this.judge = new Judge(best); }
  keeps() { return this.S && { snap: sim.saveState(this.S), best: this.judge ? this.judge.best : null }; }

  late(r) { this.joins.push(r); }
  hear(id, m, link) {
    // Ghosts never hold up the game: they may choose at any time.
    if (m.t === 'haunt') { if (this.S && this.phase !== 'lobby') this.haunts.set(id, { k: String(m.k), to: String(m.to) }); return; }
    // Anything for a stage that has already ended is ignored: once everyone has
    // parked, nobody can move.
    if (!this.staged() || m.n !== this.S.n || m.stage !== this.phase || !sim.activeIds(this.S).includes(id)) return;
    if (m.t === 'grab' && this.phase === 'move' && !this.done.has(id) && sim.canReach(this.S, id, m.crate)) this.grab(id, m.crate);
    else if (m.t === 'done') {
      const c = this.phase === 'move' ? sim.cleanMove(this.S, m.c, id) : sim.cleanCommand(this.S, m.c, id);
      if (c) { this.done.set(id, c); this.send({ t: 'locked', n: this.S.n, ids: [...this.done.keys()] }); }
    } else if (m.t === 'live' && m.a) {
      this.live.set(id, m.a);
      // Pass on only what belongs to this stage. Weapon and power stay secret.
      const { x, z, hull, yaw, pitch } = m.a, pub = this.phase === 'move' ? { x, z, hull, yaw } : { yaw, pitch };
      const out = { t: 'live', n: m.n, stage: m.stage, id, a: pub };
      if (link) this.deliver(out);
      if (this.net) this.net.broadcast(out, link);
    }
  }

  // ---------- match flow ----------
  start() {
    if (this.roster.length < 2) return;
    const maps = Object.keys(sim.MAPS);
    const map = this.set.map === 'random' ? maps.filter((m) => !this.S || m !== this.S.cfg.map)[Math.floor(Math.random() * (maps.length - (this.S ? 1 : 0)))] : this.set.map;
    this.joins = []; this.haunts.clear(); if (this.judge) this.judge = new Judge();
    this.openCup();
    this.S = sim.createMatch({ ...this.set, map, seed: Math.floor(Math.random() * 2 ** 31), roster: this.roster });
    this.phase = 'resolve';
    this.until = Date.now() + 2600;
    this.lobby(); // first, so everyone knows whose tank gets the crown
    this.send({ ...this.snapMsg(), t: 'start' });
  }
  snapMsg() { return { t: 'snap', game: 'tanks', snap: sim.saveState(this.S) }; }
  staged() { return this.phase === 'move' || this.phase === 'aim'; }
  /** Driving gets half the aiming time. */
  secs() { return this.phase === 'move' ? Math.ceil(this.set.secs / 2) : this.set.secs; }
  stageMsg() { return { t: 'stage', stage: this.phase, n: this.S.n, secs: this.secs(), left: this.set.secs ? Math.max(0, this.deadline - Date.now()) / 1000 : 0, ids: [...this.done.keys()] }; }
  /** Everything a phone needs to rejoin at this moment. */
  catchUp(link) { link.send(this.snapMsg()); if (this.staged()) link.send(this.stageMsg()); if (this.S.over) link.send(this.shotMsg()); }
  shotMsg() { return { t: 'shot', shot: this.judge ? this.judge.best : null }; }

  beginStage() {
    this.phase = this.S.stage; this.done.clear(); this.live.clear();
    this.trips = [];
    this.stageAt = Date.now(); this.deadline = this.stageAt + this.secs() * 1000;
    const bots = [];
    if (this.phase === 'move') for (const id of sim.activeIds(this.S)) if (this.roster.some((r) => r.id === id && r.bot)) { const m = steady(() => botMove(this.S, id), () => null); if (m) { this.done.set(id, m); bots.push(m); } }
    this.send(this.stageMsg());
    for (const b of bots) {
      const p = this.S.players.find((q) => q.id === b.id), dx = b.x - p.x, dz = b.z - p.z, len = Math.hypot(dx, dz) || 1;
      for (const c of this.S.crates) {
        const along = Math.max(0, Math.min(len, ((c.x - p.x) * dx + (c.z - p.z) * dz) / len));
        if (Math.hypot(p.x + (dx / len) * along - c.x, p.z + (dz / len) * along - c.z) < sim.REACH) this.trips.push({ id: b.id, crate: c.id, at: this.stageAt + 150 + (Math.max(0, along - 2) / 13) * 1000 });
      }
    }
    for (const { id, x, z, hull } of bots) this.send({ t: 'live', n: this.S.n, stage: 'move', id, a: { x, z, hull } });
  }
  /** First come, first served: the host's order of arrival decides. */
  grab(id, crate) {
    const n = this.S.n;
    if (sim.grabCrate(this.S, id, crate)) { this.S.events.length = 0; this.send({ t: 'grab', n, id, crate }); }
  }
  /** Bots pick up a gift when their tank would visibly reach it. */
  botGrabs(all) {
    const now = Date.now();
    this.trips = this.trips.filter((t) => { if (!all && now < t.at) return true; this.grab(t.id, t.crate); return false; });
  }
  /** Everyone has parked: fix all positions, then start aiming. */
  park(ids, seat) {
    this.botGrabs(true);
    const S = this.S, moves = [];
    for (const id of ids) {
      const r = seat(id);
      let m = this.done.get(id);
      if (!m && r) m = r.on && !r.bot ? sim.cleanMove(S, this.live.get(id), id) : steady(() => botMove(S, id), () => null);
      if (m) moves.push(m);
    }
    const n = S.n, haunts = this.mischief();
    sim.applyMoves(S, moves, haunts); S.events.length = 0;
    this.send({ t: 'moved', n, moves, haunts });
    this.save();
    if (!haunts.length) return this.beginStage();
    this.phase = 'haunt'; this.until = Date.now() + hauntSecs(haunts) * 1000; // let everyone watch
  }
  /** Collects what the ghosts have chosen since last time. */
  mischief() {
    const S = this.S, out = [];
    for (const p of S.players) {
      if (!sim.isGhost(S, p)) { this.haunts.delete(p.id); continue; }
      if (p.haunted === S.round) continue; // once a round; keep it for the next one
      const r = this.roster.find((q) => q.id === p.id), c = sim.cleanHaunt(S, this.haunts.get(p.id) || (r && r.bot ? steady(() => botHaunt(S, p.id), () => null) : null), p.id);
      this.haunts.delete(p.id);
      if (c) out.push(c);
    }
    return out;
  }
  tick() {
    const now = Date.now(), gap = now - (this.ticked || now); this.ticked = now;
    if (this.phase === 'resolve' && now >= this.until) {
      if (this.S.over) { this.phase = 'over'; this.save(); } else this.beginStage();
      return;
    }
    if (this.phase === 'haunt' && now >= this.until) return this.beginStage();
    if (!this.staged()) return;
    if (this.phase === 'move') this.botGrabs();
    const ids = sim.activeIds(this.S), seat = (id) => this.roster.find((r) => r.id === id), people = this.roster.filter((r) => !r.bot);
    // This device was asleep, or everybody lost the connection at once: the clock waits too.
    if (gap > 3000) this.deadline += gap;
    if (people.length && !people.some((r) => r.on)) { this.deadline = Math.max(this.deadline, now + this.secs() * 500); return; }
    const waiting = ids.filter((id) => { const r = seat(id); return r && !r.bot && !this.done.has(id) && (r.on || now - (r.left || 0) < AWAY); });
    if (waiting.length && !(this.set.secs && now > this.deadline + GRACE)) return;
    if (now - this.stageAt < 1200) return; // time to see the bots drive or take aim
    if (this.phase === 'move') this.park(ids, seat); else this.fire(ids, seat);
  }
  fire(ids, seat) {
    const S = this.S, cmds = [];
    for (const id of ids) {
      const r = seat(id);
      let c = this.done.get(id);
      // Ran out of time on a slow phone: use the last aim it reported.
      if (!c && r && r.on && !r.bot) c = sim.cleanCommand(S, this.live.get(id), id);
      // Bots, and players who dropped out, are driven by the computer.
      else if (!c && r) c = steady(() => botCommand(S, id, r.bot || 'normal'), () => sim.cleanCommand(S, { w: 'snowball', yaw: 0, pitch: 45, power: 40 }, id));
      if (c) cmds.push(c);
    }
    const joins = this.joins; this.joins = [];
    const n = S.n, J = this.judge, note = (fn) => steady(fn, () => { this.judge.best = null; }); // no replay is better than no match
    if (J) note(() => J.start(S, cmds));
    const ticks = sim.runRound(S, cmds, joins, J && (() => note(() => J.hear(S))));
    if (J) note(() => J.close());
    this.phase = 'resolve';
    this.until = Date.now() + (ticks / 60) * 1000 + 1700 + (S.cracker === S.n && !S.over ? CRACKER.wait + CRACKER.end : 0);
    this.send({ t: 'round', n, cmds, joins, hash: sim.hashState(S) });
    this.save();
    if (!S.over || !J) return;
    // The result is known here before anyone has seen it. Screens wait for the end of the round.
    this.send(this.shotMsg()); this.settle(sim.result(S, J.best && { id: J.best.id, icon: '🎬' }));
  }
  /** Everyone here has seen enough of the cracker. Only used when one device plays alone. */
  skip() { if (this.phase === 'resolve' && this.S.cracker === this.S.n) this.until = Math.min(this.until, Date.now() + 250); }
}
