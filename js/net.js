// Phone-to-phone connections: everyone connects to the host in a star.
import { peerOptions } from './config.js';
import { Diary } from './why.js';

const PREFIX = 'mojo-ace-tanks-';
const BEAT = 2500, DEAD = 10000;
const PATIENCE = 240000; // how long to keep knocking when the host's phone is asleep or in another app
const TELL = 30; // seconds of waiting before we say what goes wrong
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
    let beat = Date.now(), grace = 0;
    this.timer = setInterval(() => {
      const now = Date.now(); if (now - beat > BEAT * 2) grace = now + BEAT * 1.5; beat = now; // it was us who slept: first read what came in meanwhile
      if (now - this.seen > DEAD && now > grace) die(); else this.send({ t: 'hb' });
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
      this.tell(peer, conn);
    });
    this.watch(peer);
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
  /** Somebody found us, but the line does not come about. The server still knows both of us, so they hear by way of it what it looks like from here. */
  tell(peer, conn) {
    const diary = new Diary(conn); let n = 0; if (!diary.pc) return;
    const timer = setInterval(async () => {
      if (conn.open || this.closed || peer.destroyed || ++n > 12) return clearInterval(timer);
      const why = await diary.report(`${this.links.size} in already, ${document.visibilityState}`); if (n > 1 && !conn.open && !peer.disconnected && !peer.destroyed) peer.socket.send({ type: 'CANDIDATE', src: peer.id, dst: conn.peer, payload: { why } }); // the server passes on only what it knows, so it has to look like one of its own
    }, 3000);
  }
  /** Nobody can join unless the introduction server can find us, and a line can die without a word: another Wi-Fi, a phone
      that slept. So when it has been quiet for a while, we send ourselves a message by way of the server. If it does not
      arrive, or a new line does not come about, we hang up and dial again. Phones already connected notice nothing. */
  watch(peer) {
    let quiet = 13, down = 0, echo = false, most = 24; // in seconds that we were awake
    peer.socket.on('message', (m) => { quiet = 0; if (m && m.type === 'LEAVE' && m.src === peer.id) { echo = true; most = 24; } });
    const wake = () => { if (document.visibilityState === 'visible') quiet = Math.max(quiet, 13); }, timer = setInterval(() => {
      if (this.closed || peer.destroyed || this.peer !== peer) { clearInterval(timer); document.removeEventListener('visibilitychange', wake); return; }
      if (peer.disconnected) { down = 0; return; } // dialling again already
      const s = peer.socket._socket, up = s && s.readyState === 1; if (up) { down = 0; quiet++; } else down++;
      // A server that never sent anything back may just not do that. Then we dial again less and less often, but never give up: the line can also have died twice before the first echo.
      if (down > 10 || quiet > most) { if (!echo) most = Math.min(most * 2, 190); down = quiet = 0; peer.disconnect(); } else if (up && quiet >= 14 && quiet % 3 === 2) peer.socket.send({ type: 'LEAVE', src: peer.id, dst: peer.id });
    }, 1000);
    document.addEventListener('visibilitychange', wake);
  }
  broadcast(m, except, quick) { for (const l of this.links) if (l !== except) l.send(m, quick); }
  close() { this.closed = true; for (const l of [...this.links]) l.close(); this.peer.destroy(); }
}

export class ClientNet {
  /** on: { open(), msg(m), lost(), fail(text), slow(text), why(w) }. Reconnects on its own until close(). why: see explain() in why.js.
     
      sure: the code came with a link, so the room exists even if nobody is home. A host who shares the
      link through another app leaves the game asleep, and that is just when the others tap it. */
  constructor(room, on, sure) {
    this.room = room.toUpperCase(); this.on = on; this.sure = sure; this.closed = false; this.ever = false; this.fails = this.tried = 0; this.since = Date.now(); this.spent = this.tries = 0; this.past = null;
    this.wake = () => { if (document.visibilityState === 'visible' && this.link && Date.now() - this.link.seen > BEAT * 2) { this.tried = 0; this.retry(200); } };
    document.addEventListener('visibilitychange', this.wake);
    this.start();
  }
  start() {
    if (this.closed) return;
    clearTimeout(this.timer);
    const peer = (this.peer = new window.Peer(peerOptions())), now = (this.now = { step: 0, tries: ++this.tries, mine: null, theirs: null, gone: false }); let conn = null, diary = null;
    // How long to wait for each step: the introduction server, an answer from the host, the line itself, the first word on it.
    // Starting afresh too soon keeps a busy host from ever finishing, so every next attempt gets more time, and more still once there is an answer.
    const first = [12, 12, 20, 30][Math.min(this.tried++, 3)]; let step = 0, secs = 0;
    const judge = () => {
      if (this.closed || this.peer !== peer) return;
      const pc = conn && conn.peerConnection, at = !peer.open ? 0 : !(pc && pc.remoteDescription) ? 1 : !conn.open ? 2 : 3;
      this.spent += 0.5; now.step = Math.max(now.step, at); if (diary && !this.ever && this.spent % 2 === 0) diary.report().then((r) => { now.mine = r; });
      if (at !== step) { step = at; secs = 0; } else secs += 0.5; // counted in turns, so that time spent asleep does not matter
      if (secs === 12 && at) this.slow('timeout'); if (this.spent >= TELL && this.spent % 2 === 0) this.tell();
      if (secs >= [12, first, 30, 30][at]) return this.failed(at ? 'timeout' : 'server');
      this.timer = setTimeout(judge, 500);
    };
    judge();
    peer.on('open', () => {
      conn = peer.connect(PREFIX + this.room, { reliable: true }); diary = new Diary(conn); if (peer.socket) peer.socket.on('message', (m) => { if (m && m.src === PREFIX + this.room && m.payload && m.payload.why) now.theirs = m.payload.why; });
      conn.on('open', () => {
        if (this.closed || this.peer !== peer) return clearTimeout(this.timer);
        // A connection only counts once the host has answered on it.
        let heard = false;
        this.link = new Link(conn, (m) => { if (!heard) clearTimeout(this.timer); heard = this.ever = true; this.fails = this.tried = 0; this.on.msg(m); }, () => { if (this.peer !== peer || this.closed) return; if (!this.ever) return this.failed('timeout'); this.on.lost(); this.retry(800); });
        this.link.seen += 14000; this.on.open();
      });
    });
    peer.on('error', (e) => { if (this.peer === peer && !(this.link && !this.link.dead)) this.failed(e.type); });
  }
  /** The try that got furthest says most. One that has only just begun says nothing yet. */
  tell() { if (this.ever || !this.on.why) return; const n = this.now, p = this.past, w = !p || p === n || n.step > p.step || (n.step === p.step && n.mine && n.mine.secs >= 8 && (n.theirs || !p.theirs)) ? n : p; this.on.why({ ...w, tries: this.tries, spent: this.spent }); }
  slow(type) {
    if (!this.ever && this.on.slow) this.on.slow(type === 'peer-unavailable'
      ? 'The game is not open on the host\'s screen right now. Stay here, and you join as soon as they are back.'
      : this.now.step > 1 ? 'The host\'s phone answers, but the line between the two phones is not there yet. If this takes long, let somebody else host.'
      : 'The game is there, but it does not answer yet. Ask the host to have it open on their screen. If that does not help, let somebody else host.');
  }
  failed(type) {
    if (this.closed) return;
    clearTimeout(this.timer); this.now.gone = type === 'peer-unavailable'; if (this.now.gone || !this.past || this.now.step >= this.past.step) this.past = this.now;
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
