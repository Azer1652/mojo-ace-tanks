// Phone-to-phone connections: everyone connects to the host in a star.
import { peerOptions } from './config.js';

const PREFIX = 'mojo-ace-tanks-';
const BEAT = 2500, DEAD = 10000;
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
export const newRoomCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

/** Wraps a data connection with JSON framing and a heartbeat. */
class Link {
  constructor(conn, onMsg, onDead) {
    this.conn = conn; this.seen = Date.now(); this.dead = false;
    const die = () => { if (this.dead) return; this.dead = true; clearInterval(this.timer); try { conn.close(); } catch { /* already gone */ } onDead(this); };
    this.close = die;
    const take = (d) => {
      this.seen = Date.now();
      let m; try { m = JSON.parse(d); } catch { return; }
      if (m && m.t && m.t !== 'hb') onMsg(m, this);
    };
    conn.on('data', take);
    // Positions in a race are old news in a moment, so they go over a second channel
    // that never waits for something lost. Without it, they take the ordinary one.
    try { this.quick = conn.peerConnection.createDataChannel('quick', { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); this.quick.onmessage = (e) => take(e.data); } catch { this.quick = null; }
    conn.on('close', die);
    conn.on('error', die);
    this.timer = setInterval(() => {
      if (Date.now() - this.seen > DEAD) die(); else this.send({ t: 'hb' });
    }, BEAT);
  }
  send(m, quick) {
    try {
      if (quick && this.quick && this.quick.readyState === 'open') { if (this.quick.bufferedAmount < 9000) this.quick.send(JSON.stringify(m)); } else if (this.conn.open) this.conn.send(JSON.stringify(m));
    } catch { /* the heartbeat will notice */ }
  }
}

export class HostNet {
  /** on: { open(), msg(m, link), leave(link), fail(text) }. token: this room's secret, the same after a reload.
      patient: never give up, because there is a match to go back to. */
  constructor(room, on, token, patient) {
    this.on = on; this.token = token; this.patient = patient; this.links = new Set(); this.closed = false; this.tries = 0; this.room = room;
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
      conn.on('open', () => {
        const link = new Link(conn, this.on.msg, (l) => { this.links.delete(l); this.on.leave(l); });
        this.links.add(link);
      });
    });
    // Losing the introduction server does not affect phones already connected.
    peer.on('disconnected', () => setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* retried on next event */ } }, 2000));
    peer.on('error', (e) => {
      if (this.closed || opened) return;
      // After a page reload the old code can stay reserved for a few seconds.
      if (++this.tries > (e.type === 'unavailable-id' ? 8 : 3) && !this.patient) return this.on.fail(e.type === 'unavailable-id' ? 'That room code is still in use. Try hosting a new game.' : 'Could not reach the matchmaking server. Check your internet connection.');
      peer.destroy();
      setTimeout(() => this.start(), this.tries > 8 ? 5000 : 2500);
    });
  }
  broadcast(m, except, quick) { for (const l of this.links) if (l !== except) l.send(m, quick); }
  close() { this.closed = true; for (const l of [...this.links]) l.close(); this.peer.destroy(); }
}

export class ClientNet {
  /** on: { open(), msg(m), lost(), fail(text) }. Reconnects on its own until close(). */
  constructor(room, on) {
    this.room = room.toUpperCase(); this.on = on; this.closed = false; this.ever = false; this.fails = 0;
    this.wake = () => { if (document.visibilityState === 'visible' && this.link && Date.now() - this.link.seen > BEAT * 2) this.retry(200); };
    document.addEventListener('visibilitychange', this.wake);
    this.start();
  }
  start() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const peer = (this.peer = new window.Peer(peerOptions()));
    this.timer = setTimeout(() => this.failed('timeout'), 12000);
    peer.on('open', () => {
      const conn = peer.connect(PREFIX + this.room, { reliable: true });
      conn.on('open', () => {
        clearTimeout(this.timer);
        if (this.closed || this.peer !== peer) return;
        // A connection only counts once the host has answered on it.
        let heard = false; this.timer = setTimeout(() => { if (!heard && this.peer === peer) this.failed('timeout'); }, 7000);
        this.link = new Link(conn, (m) => { heard = this.ever = true; this.fails = 0; this.on.msg(m); }, () => { if (this.peer === peer && !this.closed) { this.on.lost(); this.retry(800); } });
        this.on.open();
      });
    });
    peer.on('error', (e) => { if (this.peer === peer && !(this.link && !this.link.dead)) this.failed(e.type); });
  }
  failed(type) {
    if (this.closed) return;
    clearTimeout(this.timer);
    if (!this.ever && ++this.fails >= 3) {
      this.close();
      return this.on.fail(type === 'peer-unavailable'
        ? `No game found with code ${this.room}. Check the code, and that the host still has the game open.`
        : type === 'timeout'
          ? 'Found the game but could not connect. Try joining the same Wi-Fi as the host.'
          : 'Could not reach the matchmaking server. Check your internet connection.');
    }
    this.retry(2500);
  }
  retry(ms) {
    if (this.closed) return;
    clearTimeout(this.timer);
    const old = this.peer; this.peer = null;
    if (this.link) this.link.close();
    this.link = null;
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
