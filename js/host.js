// The referee. Exactly one device runs this: it owns the roster and the clock,
// gathers commands, and tells everyone (itself included) when a volley fires.
// It works out each result immediately and never waits for the 3D playback.
import * as sim from './sim.js';
import { botCommand } from './bot.js';
import { PROTOCOL } from './config.js';

const BOT_NAMES = ['Tinsel', 'Nutmeg', 'Jingle', 'Pudding', 'Rudolf', 'Frosty', 'Sprout', 'Marzipan'];
const GRACE = 2500;
export const DEFAULTS = { mode: 'party', turns: false, rounds: 8, secs: 30, map: 'random', teams: false };

export class Host {
  /** deliver(msg) hands a message to this device's own screen; net may be null. */
  constructor({ net, room, deliver, settings, saved }) {
    this.net = net; this.room = room || ''; this.deliver = deliver;
    this.set = { ...DEFAULTS, ...settings };
    this.roster = []; this.links = new Map(); // link -> player id
    this.phase = 'lobby'; this.S = null; this.cmds = new Map(); this.live = new Map(); this.joins = [];
    if (saved) {
      this.set = saved.set; this.roster = saved.roster.map((r) => ({ ...r, on: !!(r.bot || r.local) }));
      if (saved.snap) { this.S = sim.loadState(saved.snap); this.phase = 'resolve'; this.until = Date.now() + 6000; }
    }
    this.timer = setInterval(() => this.tick(), 200);
  }

  send(m) { this.deliver(m); if (this.net) this.net.broadcast(m); }
  lobby() { this.send(this.lobbyMsg()); this.save(); }
  lobbyMsg() { return { t: 'lobby', room: this.room, roster: this.roster, set: this.set, playing: this.phase !== 'lobby' }; }

  // ---------- roster ----------
  add(p) {
    const taken = new Set(this.roster.map((r) => r.color));
    let color = p.color;
    if (taken.has(color)) for (color = 0; taken.has(color) && color < 7; color++);
    const count = [0, 0];
    for (const r of this.roster) count[r.team]++;
    const r = {
      id: p.id, name: String(p.name || 'Player').slice(0, 14), color: color | 0, hat: p.hat | 0, assist: !!p.assist,
      team: count[1] < count[0] ? 1 : 0, bot: p.bot || null, local: !!p.local, on: true,
    };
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
  setBot(id, level) { const r = this.roster.find((q) => q.id === id); if (r && r.bot) r.bot = level; this.lobby(); }
  change(set) { Object.assign(this.set, set); this.lobby(); }

  // ---------- network ----------
  onMsg(m, link) {
    if (m.t === 'hello') return this.hello(m, link);
    const id = this.links.get(link);
    if (!id) return;
    if (m.t === 'sync') { if (this.S) link.send(this.snapMsg()); } else this.fromPlayer(id, m, link);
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
      link.send(this.snapMsg());
      if (this.phase === 'aim') link.send(this.aimMsg());
    }
  }
  onLeave(link) {
    const id = this.links.get(link);
    this.links.delete(link);
    const r = this.roster.find((q) => q.id === id);
    if (!r) return;
    if (this.phase === 'lobby') this.roster = this.roster.filter((q) => q !== r); else r.on = false;
    this.lobby();
  }
  /** A message from a player, whether over the network or on this device. */
  fromPlayer(id, m, link) {
    if (m.t === 'cmd' && this.phase === 'aim' && m.n === this.S.n && sim.activeIds(this.S).includes(id)) {
      const c = sim.cleanCommand(this.S, m.c, id);
      if (c) { this.cmds.set(id, c); this.send({ t: 'locked', n: this.S.n, ids: [...this.cmds.keys()] }); }
    } else if (m.t === 'live' && this.phase === 'aim' && m.n === this.S.n && m.a) {
      this.live.set(id, m.a);
      const { w, power, ...pub } = m.a; // weapon and power stay secret
      const out = { t: 'live', n: m.n, id, a: pub };
      if (link) this.deliver(out);
      if (this.net) this.net.broadcast(out, link);
    } else if (m.t === 'emote') this.send({ t: 'emote', id, k: m.k | 0 });
  }

  // ---------- match flow ----------
  start() {
    if (this.roster.length < 2) return;
    const maps = Object.keys(sim.MAPS);
    const map = this.set.map === 'random' ? maps.filter((m) => !this.S || m !== this.S.cfg.map)[Math.floor(Math.random() * (maps.length - (this.S ? 1 : 0)))] : this.set.map;
    this.joins = [];
    this.S = sim.createMatch({ ...this.set, map, seed: Math.floor(Math.random() * 2 ** 31), roster: this.roster });
    this.phase = 'resolve';
    this.until = Date.now() + 2600;
    this.send({ ...this.snapMsg(), t: 'start' });
    this.lobby();
  }
  snapMsg() { return { t: 'snap', snap: sim.saveState(this.S) }; }
  aimMsg() { return { t: 'aim', n: this.S.n, secs: this.set.secs, left: this.set.secs ? Math.max(0, this.deadline - Date.now()) / 1000 : 0, ids: [...this.cmds.keys()] }; }

  beginAim() {
    this.phase = 'aim'; this.cmds.clear(); this.live.clear();
    this.aimAt = Date.now(); this.deadline = this.aimAt + this.set.secs * 1000;
    this.send(this.aimMsg());
  }
  tick() {
    const now = Date.now();
    if (this.phase === 'resolve' && now >= this.until) {
      if (this.S.over) { this.phase = 'over'; this.save(); } else this.beginAim();
      return;
    }
    if (this.phase !== 'aim') return;
    const ids = sim.activeIds(this.S), seat = (id) => this.roster.find((r) => r.id === id);
    const waiting = ids.filter((id) => { const r = seat(id); return r && r.on && !r.bot && !this.cmds.has(id); });
    if (waiting.length && !(this.set.secs && now > this.deadline + GRACE)) return;
    if (now - this.aimAt < 1300) return; // let bot turns breathe
    this.fire(ids, seat);
  }
  fire(ids, seat) {
    const S = this.S, cmds = [];
    for (const id of ids) {
      const r = seat(id);
      let c = this.cmds.get(id);
      // Ran out of time on a slow phone: use the last aim it reported.
      if (!c && r && r.on && !r.bot) c = sim.cleanCommand(S, this.live.get(id), id);
      // Bots, and players who dropped out, are driven by the computer.
      else if (!c && r) c = botCommand(S, id, r.bot || 'normal');
      if (c) cmds.push(c);
    }
    const joins = this.joins; this.joins = [];
    const n = S.n, ticks = sim.runRound(S, cmds, joins);
    this.phase = 'resolve';
    this.until = Date.now() + (ticks / 60) * 1000 + 1700;
    this.send({ t: 'round', n, cmds, joins, hash: sim.hashState(S) });
    this.save();
  }
  toLobby() {
    this.phase = 'lobby'; this.S = null;
    this.roster = this.roster.filter((r) => r.on);
    this.lobby();
  }
  save() {
    if (!this.net) return;
    try {
      localStorage.setItem('mat-host', JSON.stringify({ at: Date.now(), room: this.room, set: this.set, roster: this.roster, snap: this.S && !this.S.over ? sim.saveState(this.S) : null }));
    } catch { /* storage full or blocked: only costs reload recovery */ }
  }
  close() { clearInterval(this.timer); if (this.net) this.net.close(); localStorage.removeItem('mat-host'); }
}

/** A game this device was hosting before a reload, if recent. */
export function savedHost() {
  try {
    const s = JSON.parse(localStorage.getItem('mat-host'));
    return s && Date.now() - s.at < 3 * 3600e3 && s.roster.length ? s : null;
  } catch { return null; }
}
