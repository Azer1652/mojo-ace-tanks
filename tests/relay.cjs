// A web server for this folder in which phones talk through the server instead of to each other.
// For browsers without WebRTC, such as Safari's engine on Linux. Run: node tests/relay.cjs [port]
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '..'), port = +process.argv[2] || 8140, TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', mp3: 'audio/mpeg', woff2: 'font/woff2', webmanifest: 'application/json' };
/** Takes the place of PeerJS: only what js/net.js uses of it. */
function shim() {
  class Emitter { constructor() { this.h = {}; } on(k, f) { (this.h[k] = this.h[k] || []).push(f); } emit(k, v) { for (const f of this.h[k] || []) f(v); } }
  window.Peer = class extends Emitter {
    constructor(id) {
      super(); this.id = typeof id === 'string' ? id : 'p' + Math.random().toString(36).slice(2); this.conns = new Map(); this.out = []; this.open = false; this.socket = { _socket: { readyState: 1 }, on() {}, send() {} };
      const es = (this.es = new EventSource('/relay?id=' + this.id));
      es.onmessage = (e) => {
        if (this.destroyed) return; const m = JSON.parse(e.data), c = this.conns.get(m.c);
        if (m.t === 'open') { this.open = true; this.emit('open', this.id); } else if (m.t === 'nobody') this.emit('error', { type: 'peer-unavailable' });
        else if (m.t === 'syn') { const q = this.conn(m.c, m.from); this.emit('connection', q); setTimeout(() => { q.open = true; q.emit('open'); this.post({ t: 'ack', to: m.from, c: m.c }); }, 0); /* first listen, then answer: otherwise a busy page misses the first word, which a real line never does */ }
        else if (!c) return; else if (m.t === 'ack') { c.open = true; c.peerConnection.connectionState = 'connected'; c.emit('open'); } else if (m.t === 'data') c.emit('data', m.d); else if (m.t === 'bye') { c.open = false; this.conns.delete(m.c); c.emit('close'); }
      };
    }
    conn(id, to) { const c = new Emitter(); Object.assign(c, { open: false, peerConnection: { connectionState: 'connecting', createDataChannel() { throw new Error('one lane only'); } }, send: (d) => this.post({ t: 'data', to, c: id, d }), close: () => { if (!this.conns.delete(id)) return; c.open = false; this.post({ t: 'bye', to, c: id }); c.emit('close'); } }); this.conns.set(id, c); return c; }
    connect(to) { const id = Math.random().toString(36).slice(2), c = this.conn(id, to); this.post({ t: 'syn', to, c: id }); return c; }
    // One request at a time, so that everything arrives in order.
    async post(m) { this.out.push({ ...m, from: this.id }); if (this.busy) return; this.busy = true; while (this.out.length) { const l = this.out.splice(0); await fetch('/relay', { method: 'POST', body: JSON.stringify(l) }).catch(() => {}); } this.busy = false; }
    destroy() { if (this.destroyed) return; for (const c of [...this.conns.values()]) c.close(); this.destroyed = true; this.open = false; this.es.close(); }
    disconnect() {}
    reconnect() {}
  };
}
const peers = new Map(), pairs = new Map(), tell = (id, m) => { const r = peers.get(id); if (r) r.write(`data: ${JSON.stringify(m)}\n\n`); return !!r; };
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname === '/relay' && q.method === 'GET') {
    const id = u.searchParams.get('id'); r.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); peers.set(id, r); tell(id, { t: 'open' });
    q.on('close', () => { if (peers.get(id) === r) peers.delete(id); for (const [c, two] of pairs) if (two.includes(id)) { pairs.delete(c); tell(two.find((x) => x !== id), { t: 'bye', c }); } }); return;
  }
  if (u.pathname === '/relay') { let s = ''; q.on('data', (d) => (s += d)); q.on('end', () => { for (const m of JSON.parse(s)) { if (m.t === 'syn') pairs.set(m.c, [m.from, m.to]); if (!tell(m.to, m) && m.t === 'syn') tell(m.from, { t: 'nobody', c: m.c }); if (m.t === 'bye') pairs.delete(m.c); } r.end(); }); return; }
  if (u.pathname.endsWith('/peerjs.min.js')) { r.writeHead(200, { 'content-type': TYPES.js }); return r.end(`(${shim})();`); }
  const f = path.join(root, path.normalize(decodeURIComponent(u.pathname)).replace(/\/$/, '/index.html')); if (!f.startsWith(root)) { r.writeHead(403); return r.end(); }
  fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(e ? '' : d); });
}).listen(port, '127.0.0.1', () => console.log('relay on', port));
