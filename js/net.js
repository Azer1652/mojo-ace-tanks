// Phone-to-phone connections: everyone connects to the host in a star.
// Some phones cannot reach the host, however long they try, although they can reach somebody else in the
// room. Then the host names a few people who are in already, and the phone comes in by way of one of them.
// That phone passes everything on, word for word. The games never notice: to them it is a line like any other.
import { peerOptions } from './config.js';

const PREFIX = 'mojo-ace-tanks-';
const BEAT = 2500, DEAD = 10000;
const PATIENCE = 240000; // how long to keep knocking when the host's phone is asleep or in another app
const WAIT = 3000, WAYS = 6; // how long the host waits before it names others, and how many people can come in by way of one phone
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export const newRoomCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

/** Wraps a data connection with JSON framing and a heartbeat. */
class Link {
  constructor(conn, onMsg, onDead) {
    this.conn = conn; this.seen = Date.now(); this.dead = false;
    const die = () => { if (this.dead) return; this.dead = true; clearInterval(this.timer); try { conn.close(); } catch { /* already gone */ } onDead(this); };
    this.close = die;
    const take = (d, quick) => {
      this.seen = Date.now();
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m && m.t && m.t !== 'hb') onMsg(m, this, quick);
    };
    conn.on('data', (d) => take(d));
    // Positions in a race are old news in a moment, so they go over a second channel
    // that never waits for something lost. Without it, they take the ordinary one.
    this.quick = quickLane(conn, (d) => take(d, true));
    conn.on('close', die);
    conn.on('error', die);
    let beat = Date.now(), grace = 0;
    this.timer = setInterval(() => {
      const now = Date.now(); if (now - beat > BEAT * 2) grace = now + BEAT * 1.5; beat = now; // it was us who slept: first read what came in meanwhile
      if (now - this.seen > DEAD && now > grace) die(); else this.send({ t: 'hb' });
    }, BEAT);
  }
  send(m, quick) {
    try {
      pass(this.conn, this.quick, JSON.stringify(m), quick);
    } catch { /* the heartbeat will notice */ }
  }
}
const quickLane = (conn, take) => { try { const q = conn.peerConnection.createDataChannel('quick', { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); q.onmessage = (e) => take(e.data); return q; } catch { return null; } };
function pass(conn, lane, text, quick) {
  if (conn.way) conn.send(text, quick); else if (quick && lane && lane.readyState === 'open') { if (lane.bufferedAmount < 9000) lane.send(text); } else if (conn.open) conn.send(text);
}

/** What the host sees of somebody who comes in by way of another phone: it looks like a connection. say(o, quick) brings something to the phone in between. */
class Way {
  constructor(say) { this.say = say; this.way = this.open = true; this.ears = {}; }
  on(what, f) { this.ears[what] = f; }
  send(d, quick) { if (this.open) this.say({ d }, quick); }
  close() { if (!this.open) return; this.open = false; this.say({ end: 1 }); }
  /** The other side is gone, or the phone in between. */
  gone() { this.open = false; this.ears.close(); }
}

/** Keeps the line to the introduction server alive, so that others can find us. A line can die without a word: another Wi-Fi, a phone
    that slept. So when it has been quiet for a while, we send ourselves a message by way of the server. If it does not
    arrive, or a new line does not come about, we hang up and dial again. Phones already connected notice nothing. */
function tend(net, peer) {
  peer.on('disconnected', () => setTimeout(() => { if (!net.closed && net.peer === peer && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* retried on next event */ } }, 2000));
  let quiet = 13, down = 0, echo = false, most = 24; // in seconds that we were awake
  peer.socket.on('message', (m) => { quiet = 0; if (m && m.type === 'LEAVE' && m.src === peer.id) { echo = true; most = 24; } });
  const wake = () => { if (document.visibilityState === 'visible') quiet = Math.max(quiet, 13); }, timer = setInterval(() => {
    if (net.closed || peer.destroyed || net.peer !== peer) { clearInterval(timer); document.removeEventListener('visibilitychange', wake); return; }
    if (peer.disconnected) { down = 0; return; } // dialling again already
    const s = peer.socket._socket, up = s && s.readyState === 1; if (up) { down = 0; quiet++; } else down++;
    // A server that never sent anything back may just not do that. Then we dial again less and less often, but never give up: the line can also have died twice before the first echo.
    if (down > 10 || quiet > most) { if (!echo) most = Math.min(most * 2, 190); down = quiet = 0; peer.disconnect(); } else if (up && quiet >= 14 && quiet % 3 === 2) peer.socket.send({ type: 'LEAVE', src: peer.id, dst: peer.id });
  }, 1000);
  document.addEventListener('visibilitychange', wake);
}

export class HostNet {
  /** on: { open(), msg(m, link), leave(link), fail(text) }. token: this room's secret, the same after a reload.
      patient: never give up, because there is a match to go back to. */
  constructor(room, on, token, patient) {
    this.on = on; this.token = token; this.patient = patient; this.links = new Set(); this.waiting = new Set(); this.closed = false; this.tries = 0; this.room = room;
    this.start();
  }
  start() {
    if (this.closed) return;
    const peer = (this.peer = new window.Peer(PREFIX + this.room, peerOptions(this.token)));
    let opened = false;
    peer.on('open', () => { opened = true; this.tries = 0; this.on.open(); });
    // Taking our room back from a page that died, the server lets us in but does not say so.
    let quiet = 0; const knock = setInterval(() => {
      if (opened || peer.destroyed || this.closed) return clearInterval(knock);
      const s = peer.socket && peer.socket._socket;
      if (!s || s.readyState !== 1) quiet = 0; else if (++quiet > 3) peer._handleMessage({ type: 'OPEN' });
    }, 400);
    peer.on('connection', (conn) => {
      let inside = false; const show = () => { if (!inside) this.pointOut(peer, conn); }; conn.on('open', () => { inside = true; this.waiting.delete(show); this.enter(conn); });
      setTimeout(() => { if (inside) return; show(); this.waiting.add(show); setTimeout(() => this.waiting.delete(show), 45000); }, conn.metadata && conn.metadata.far ? 0 : WAIT); // far: last time they could not reach us either
    });
    tend(this, peer); // losing the introduction server does not affect phones already connected
    peer.on('error', (e) => {
      if (this.closed || opened) return;
      // After a page reload the old code can stay reserved for a few seconds.
      if (++this.tries > (e.type === 'unavailable-id' ? 8 : 3) && !this.patient) return this.on.fail(e.type === 'unavailable-id' ? 'That room code is still in use. Try hosting a new game.' : 'Could not reach the matchmaking server. Check your internet connection.');
      peer.destroy();
      setTimeout(() => this.start(), this.tries > 8 ? 5000 : 2500);
    });
  }
  /** Somebody is in, straight or by way of another phone. */
  enter(conn) {
    const ways = new Map(), link = new Link(conn, (m, l, quick) => (m.t === 'via' ? this.via(l, ways, m, quick) : this.on.msg(m, l)), (l) => { this.links.delete(l); this.on.leave(l); for (const w of [...ways.values()]) w.gone(); });
    link.ways = ways; this.links.add(link); if (!conn.way) setTimeout(() => { for (const show of this.waiting) show(); }, 300); // somebody who can take others along
  }
  /** Post for somebody behind this phone, or from them. */
  via(link, ways, { k, d, first, end }, quick) {
    let w = ways.get(k);
    if (end) { ways.delete(k); if (w) w.gone(); return; }
    if (!w && !first) { if (!quick) link.send({ t: 'via', k, end: 1 }); return; } // we hung up already
    if (!w) { ways.set(k, (w = new Way((o, fast) => { if (o.end) ways.delete(k); link.send({ t: 'via', k, ...o }, fast); }))); this.enter(w); }
    w.ears.data(d, quick);
  }
  /** They found us, but no line comes about. Who else could they try? Those who are here themselves without a detour, the least busy first. */
  pointOut(peer, conn) {
    if (this.closed || peer.destroyed || peer.disconnected) return;
    const who = [...this.links].filter((l) => !l.conn.way && l.conn.open && l.conn.peer !== conn.peer && l.ways.size < WAYS).sort((a, b) => a.ways.size - b.ways.size).slice(0, 3).map((l) => l.conn.peer);
    if (who.length) peer.socket.send({ type: 'CANDIDATE', src: peer.id, dst: conn.peer, payload: { ways: who } }); // the server passes on only what it knows, so it has to look like one of its own
  }
  broadcast(m, except, quick) { for (const l of this.links) if (l !== except) l.send(m, quick); }
  close() { this.closed = true; for (const l of [...this.links]) l.close(); this.peer.destroy(); }
}

export class ClientNet {
  /** on: { open(), msg(m), lost(), fail(text), slow(text) }. Reconnects on its own until close().
      sure: the code came with a link, so the room exists even if nobody is home. A host who shares the
      link through another app leaves the game asleep, and that is just when the others tap it. */
  constructor(room, on, sure) {
    this.room = room.toUpperCase(); this.on = on; this.sure = sure; this.closed = false; this.ever = false; this.fails = this.tried = 0; this.since = Date.now();
    this.far = false; this.ways = new Map(); // did we need a detour, and who comes in by way of us
    this.wake = () => { if (document.visibilityState === 'visible' && this.link && Date.now() - this.link.seen > BEAT * 2) { this.tried = 0; this.retry(200); } };
    document.addEventListener('visibilitychange', this.wake);
    this.start();
  }
  start() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const peer = (this.peer = new window.Peer(peerOptions())), host = PREFIX + this.room, tried = new Map(); let conn = null, used = null; // tried: everybody we call, the host and those who might pass us on
    // How long to wait for each step: the introduction server, an answer from the host, the line itself, the first word on it.
    // Starting afresh too soon keeps a busy host from ever finishing, so every next attempt gets more time, and more still once there is an answer.
    const first = [12, 12, 20, 30][Math.min(this.tried++, 3)]; let step = 0, secs = 0;
    const judge = () => {
      if (this.closed || this.peer !== peer) return;
      const pc = conn && conn.peerConnection, at = used ? 3 : !peer.open ? 0 : !(pc && pc.remoteDescription) ? 1 : 2;
      if (at !== step) { step = at; secs = 0; } else secs += 0.5; // counted in turns, so that time spent asleep does not matter
      if (secs === 12 && at) this.slow('timeout');
      if (secs >= [12, first, 30, 30][at]) return this.failed(at ? 'timeout' : 'server');
      this.timer = setTimeout(judge, 500);
    };
    judge();
    const call = (id) => {
      if (tried.has(id)) return; const c = peer.connect(id, { reliable: true, metadata: id === host ? { far: this.far } : { room: this.room } }); if (!c) return; tried.set(id, c);
      c.on('error', () => {}); // whether that matters is for the clock to say
      c.on('open', () => {
        if (this.closed || this.peer !== peer) return;
        if (used) return c.close(); // the first one who picks up will do
        used = c; for (const o of tried.values()) if (o !== c) o.close();
        // A connection only counts once the host has answered on it.
        let heard = false;
        this.link = new Link(c, (m, l, quick) => { if (!heard) { clearTimeout(this.timer); if (id === host) tend(this, peer); /* others may come in by way of us */ } heard = this.ever = true; this.far = id !== host; this.fails = this.tried = 0; if (m.t === 'via') this.pass(m, quick); else this.on.msg(m); }, () => { if (this.peer !== peer || this.closed) return; if (!this.ever) return this.failed('timeout'); this.on.lost(); this.retry(800); });
        this.link.seen += 14000; this.on.open();
      });
      return c;
    };
    peer.on('open', () => { if (!conn) conn = call(host); });
    peer.socket.on('message', (m) => { const w = m && m.type === 'CANDIDATE' && m.src === host && m.payload && m.payload.ways; if (Array.isArray(w) && !used && this.peer === peer) for (const id of w.slice(0, 3)) call(String(id)); });
    peer.on('connection', (c) => this.guide(peer, c));
    peer.on('error', (e) => { if (e.type === 'peer-unavailable' && [...tried.keys()].some((id) => id !== host && String(e.message).includes(id))) return; /* somebody who could have passed us on has just left */ if (this.peer === peer && !(this.link && !this.link.dead)) this.failed(e.type); });
  }
  /** Somebody cannot reach the host, and comes in by way of us. We pass everything on and look at none of it. */
  guide(peer, c) {
    const link = this.link, k = c.connectionId, off = () => { if (this.ways.get(k) === w) { this.ways.delete(k); link.send({ t: 'via', k, end: 1 }); } }, w = { c, lane: null, first: true };
    if (!link || link.dead || this.peer !== peer || this.far || this.ways.size >= WAYS || !c.metadata || c.metadata.room !== this.room) { c.on('open', () => c.close()); return; }
    this.ways.set(k, w); c.on('close', off); c.on('error', off); setTimeout(() => { if (w.first) { off(); c.close(); } }, 40000); // or they found another way
    c.on('open', () => { w.lane = quickLane(c, (d) => { if (!w.first) link.send({ t: 'via', k, d }, true); }); });
    c.on('data', (d) => { link.send({ t: 'via', k, d, ...(w.first ? { first: 1 } : {}) }); w.first = false; });
  }
  /** Post from the host for somebody behind us. */
  pass({ k, d, end }, quick) {
    const w = this.ways.get(k); if (!w) return;
    if (end) { this.ways.delete(k); w.c.close(); } else try { pass(w.c, w.lane, d, quick); } catch { /* their heartbeat will notice */ }
  }
  slow(type) {
    if (!this.ever && this.on.slow) this.on.slow(type === 'peer-unavailable'
      ? 'The game is not open on the host\'s screen right now. Stay here, and you join as soon as they are back.'
      : 'The game is there, but it does not answer yet. Ask the host to have it open on their screen. If that does not help, let somebody else host, or use the same Wi-Fi as the host.');
  }
  failed(type) {
    if (this.closed) return;
    clearTimeout(this.timer);
    if (!this.ever) {
      const wait = type === 'timeout' || (type === 'peer-unavailable' && this.sure);
      if (++this.fails >= 3 && (!wait || Date.now() - this.since > PATIENCE)) {
        this.close();
        return this.on.fail(type === 'peer-unavailable'
          ? `No game found with code ${this.room}. Check the code, and that the host still has the game open.`
          : type === 'timeout'
            ? 'Found the game but could not connect. Let somebody else host, or use the same Wi-Fi as the host.'
            : 'Could not reach the matchmaking server. Check your internet connection.');
      }
      if (wait) this.slow(type); else if (type === 'peer-unavailable' && this.on.slow) this.on.slow(`Nobody answers at ${this.room} yet. Is the code right?`);
    }
    this.retry(2500);
  }
  retry(ms) {
    if (this.closed) return;
    clearTimeout(this.timer);
    const old = this.peer; this.peer = null;
    if (this.link) this.link.close();
    this.link = null; this.ways.clear();
    if (old) old.destroy();
    this.timer = setTimeout(() => this.start(), ms);
  }
  send(m, quick) { if (this.link) this.link.send(m, quick); }
  close() {
    this.closed = true; clearTimeout(this.timer);
    document.removeEventListener('visibilitychange', this.wake);
    if (this.link) this.link.close();
    if (this.peer) this.peer.destroy();
  }
}
