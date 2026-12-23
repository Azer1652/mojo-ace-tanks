// The referee. Exactly one device runs this: it owns the roster and the clock,
// gathers commands, and tells everyone (itself included) when a volley fires.
// It works out each result immediately and never waits for the 3D playback.
import * as sim from './sim.js';
import { botCommand, botMove, botHaunt } from './bot.js';
import { hauntSecs } from './ghosts.js';
import { PROTOCOL } from './config.js';
import { CRACKER } from './twists.js';
import { Judge } from './replay.js';
import { newCup, award } from './cup.js';

const BOT_NAMES = ['Tinsel', 'Nutmeg', 'Jingle', 'Pudding', 'Rudolf', 'Frosty', 'Sprout', 'Marzipan'];
const GRACE = 2500;
const AWAY = 12000; // how long everyone waits for a phone that just dropped out
export const DEFAULTS = { mode: 'party', turns: false, rounds: 8, secs: 30, map: 'random', teams: false, crackers: true, cup: 0 };

/** Extras such as elves, the replay and the cup may fail. The match goes on without them. */
function steady(fn, plan) { try { return fn(); } catch (e) { console.error(e); return plan && plan(); } }

export class Host {
  /** deliver(msg) hands a message to this device's own screen; net may be null.
      cup: one to carry on with. keepCup(cup) stores it. demo: nobody is watching closely. */
  constructor({ net, room, token, local, solo, deliver, settings, saved, cup, keepCup, demo }) {
    /* local: () => the players sharing this phone */ this.net = net; this.local = local; this.solo = !!solo; this.room = room || ''; this.token = token || ''; this.deliver = deliver;
    this.set = { ...DEFAULTS, ...settings };
    this.roster = []; this.links = new Map(); // link -> player id
    this.phase = 'lobby'; this.S = null; this.done = new Map(); this.live = new Map(); this.joins = []; this.haunts = new Map(); // ghost id -> mischief waiting for its moment
    this.past = new Map(); // id -> team and boost of someone who left the lobby; they may be back in a moment
    this.cup = cup || null; this.keepCup = keepCup || (() => {}); this.judge = demo ? null : new Judge();
    if (cup && !saved) this.set.cup = cup.paused ? 0 : cup.of;
    if (saved) {
      this.set = saved.set; this.roster = saved.roster.map((r) => ({ ...r, on: !!(r.bot || r.local), left: Date.now() + 8000 })); // finding the way back takes a while
      // A match that had just ended is kept too, so that a reload does not cost anyone the podium.
      if (saved.snap) { this.S = sim.loadState(saved.snap); this.phase = this.S.over ? 'over' : 'resolve'; this.until = Date.now() + 6000; this.judge = new Judge(saved.best); }
    }
    this.timer = setInterval(() => this.tick(), 200);
  }

  send(m) { this.deliver(m); if (this.net) this.net.broadcast(m); }
  lobby() { this.send(this.lobbyMsg()); this.save(); }
  lobbyMsg() { return { t: 'lobby', room: this.room, roster: this.roster, set: this.set, playing: this.phase !== 'lobby', cup: this.cup && (this.set.cup || (this.cup.played && !this.cup.done)) ? { ...this.cup, paused: !this.set.cup } : null }; }

  // ---------- roster ----------
  add(p) {
    const taken = new Set(this.roster.map((r) => r.color));
    let color = p.color;
    if (taken.has(color)) for (color = 0; taken.has(color) && color < 7; color++);
    const count = [0, 0];
    for (const r of this.roster) count[r.team]++;
    const r = {
      id: p.id, name: String(p.name || 'Player').slice(0, 14), color: color | 0, hat: p.hat | 0, assist: !!p.assist,
      team: count[1] < count[0] ? 1 : 0, bot: p.bot || null, boost: 0, local: !!p.local, on: true,
    };
    const was = !p.bot && this.past.get(p.id);
    if (was) Object.assign(r, was);
    this.roster.push(r);
    return r;
  }
  addBot(level = 'normal') {
    if (this.roster.length >= sim.MAX_PLAYERS) return;
    const used = new Set(this.roster.map((r) => r.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || 'Elf';
    this.add({ id: 'bot-' + Math.random().toString(36).slice(2, 8), name, color: Math.floor(Math.random() * 8), hat: Math.floor(Math.random() * 8), bot: level });
    this.lobby();
  }
  remove(id) {
    this.roster = this.roster.filter((r) => r.id !== id);
    for (const [l, pid] of this.links) if (pid === id) { l.send({ t: 'no', why: 'The host removed you from the game.' }); this.links.delete(l); }
    this.lobby();
  }
  setTeam(id) { const r = this.roster.find((q) => q.id === id); if (r) r.team = 1 - r.team; this.lobby(); }
  /** Steps through the handicaps: more health and stronger hits. */
  setBoost(id) { const r = this.roster.find((q) => q.id === id), k = sim.BOOSTS; if (r) r.boost = k[(k.indexOf(r.boost) + 1) % k.length]; this.lobby(); }
  setBot(id, level) { const r = this.roster.find((q) => q.id === id); if (r && r.bot) r.bot = level; this.lobby(); }
  change(set) {
    Object.assign(this.set, set);
    // Switching the cup off only pauses it: the points stay.
    const c = this.cup;
    if ('cup' in set && c && !c.done) { if (set.cup > c.played) c.of = set.cup; c.paused = !set.cup; this.keepCup(c); }
    this.lobby();
  }
  dropCup() { this.cup = null; this.keepCup(null); this.lobby(); }

  // ---------- network ----------
  onMsg(m, link) {
    if (m.t === 'hello') return this.hello(m, link);
    const id = this.links.get(link);
    if (!id) return;
    if (m.t === 'sync') { if (this.S) this.catchUp(link); } else this.fromPlayer(id, m, link);
  }
  hello(m, link) {
    if (m.v !== PROTOCOL) return link.send({ t: 'no', why: 'Your game is a different version from the host\'s. Refresh the page and join again.' });
    const id = String(m.id || '').slice(0, 40);
    if (!id) return;
    let r = this.roster.find((q) => q.id === id);
    if (r) {
      for (const [l, pid] of this.links) if (pid === id && l !== link) this.links.delete(l);
      r.on = true; r.assist = !!m.assist;
      if (this.phase === 'lobby') { r.name = String(m.name || r.name).slice(0, 14); r.hat = m.hat | 0; if (!this.roster.some((q) => q !== r && q.color === m.color)) r.color = m.color | 0; }
    } else {
      if (this.roster.length >= sim.MAX_PLAYERS) {
        const spare = this.roster.findIndex((q) => q.bot);
        if (this.phase !== 'lobby' || spare < 0) return link.send({ t: 'no', why: `This game is full (${sim.MAX_PLAYERS} tanks).` });
        this.roster.splice(spare, 1); // people take a bot's seat
      }
      r = this.add({ id, name: m.name, color: m.color, hat: m.hat, assist: m.assist });
      if (this.phase !== 'lobby') this.joins.push(r);
    }
    this.links.set(link, id);
    this.lobby();
    if (this.S && this.phase !== 'lobby') {
      this.catchUp(link);
    }
  }
  onLeave(link) {
    const id = this.links.get(link);
    this.links.delete(link);
    const r = this.roster.find((q) => q.id === id);
    if (!r) return;
    r.on = false; r.left = Date.now();
    if (this.phase === 'lobby') this.drop();
    this.lobby();
  }
  /** Takes everyone who is away off the list, but remembers how they were set up. */
  drop() { for (const r of this.roster) if (!r.on) this.past.set(r.id, { team: r.team, boost: r.boost }); this.roster = this.roster.filter((r) => r.on); }
  /** A message from a player, whether over the network or on this device. */
  fromPlayer(id, m, link) {
    if (m.t === 'emote') return this.send({ t: 'emote', id, k: m.k | 0 });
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
    if (this.set.cup && (!this.cup || this.cup.done)) this.cup = newCup(this.set.cup);
    this.S = sim.createMatch({ ...this.set, map, seed: Math.floor(Math.random() * 2 ** 31), roster: this.roster });
    this.phase = 'resolve';
    this.until = Date.now() + 2600;
    this.lobby(); // first, so everyone knows whose tank gets the crown
    this.send({ ...this.snapMsg(), t: 'start' });
  }
  snapMsg() { return { t: 'snap', snap: sim.saveState(this.S) }; }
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
    if (this.set.cup) steady(() => { this.cup = award(this.cup || newCup(this.set.cup), S, J.best); this.keepCup(this.cup); });
    this.send(this.shotMsg()); this.lobby();
  }
  /** Everyone here has seen enough of the cracker. Only used when one device plays alone. */
  skip() { if (this.phase === 'resolve' && this.S.cracker === this.S.n) this.until = Math.min(this.until, Date.now() + 250); }
  toLobby() {
    this.phase = 'lobby'; this.S = null;
    this.drop();
    this.lobby();
  }
  save() {
    if (!this.net && !this.local) return;
    try {
      if (this.solo && (!this.S || this.S.over)) { localStorage.removeItem('mat-one'); return; } // practice that is over is over
      localStorage.setItem(this.net ? 'mat-host' : 'mat-one', JSON.stringify({ ...(this.net ? {} : { local: this.local(), solo: this.solo }), v: PROTOCOL, at: Date.now(), room: this.room, token: this.token, set: this.set, roster: this.roster, snap: this.S ? sim.saveState(this.S) : null, best: this.judge && this.S ? this.judge.best : null }));
    } catch { /* storage full or blocked: only costs reload recovery */ }
  }
  /** The saved match stays: leaving by accident must not end everyone's game. */
  close() { clearInterval(this.timer); if (this.net) this.net.close(); }
}

/** A recent game this device was running before a reload: a hosted one, or one on this phone alone. */
export function savedGame(one) {
  try {
    const s = JSON.parse(localStorage.getItem(one ? 'mat-one' : 'mat-host'));
    return s && s.v === PROTOCOL && Date.now() - s.at < 3 * 3600e3 && s.roster.length ? s : null;
  } catch { return null; }
}
