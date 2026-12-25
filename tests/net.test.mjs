// The host's line to the introduction server, on virtual time. A line can die without a word, and nobody can join until the host dials again.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = globalThis.location || new URL('https://tanks.test/'); // js/config.js looks at the address
class Bus { constructor() { this.l = {}; } on(k, f) { (this.l[k] = this.l[k] || []).push(f); } emit(k, ...a) { for (const f of this.l[k] || []) f(...a); } }
/** Virtual time, until stop(). */
function clock() {
  const real = { now: Date.now, si: globalThis.setInterval, ci: globalThis.clearInterval, st: globalThis.setTimeout, ct: globalThis.clearTimeout }, jobs = new Set(), T = { now: 0 };
  T.later = (f, ms = 0, again) => { const j = { f, at: T.now + ms, again: again && ms }; jobs.add(j); return j; }; Date.now = () => T.now; globalThis.setInterval = (f, ms) => T.later(f, ms, true); globalThis.setTimeout = (f, ms) => T.later(f, ms); globalThis.clearInterval = globalThis.clearTimeout = (j) => jobs.delete(j);
  globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  T.run = (secs, till) => { const end = T.now + secs * 1000; while (T.now < end && !(till && till())) { T.now += 50; for (const j of [...jobs]) if (jobs.has(j) && j.at <= T.now) { if (j.again) j.at += j.again; else jobs.delete(j); j.f(); } } return !till || !!till(); };
  T.stop = () => { Object.assign(globalThis, { setInterval: real.si, clearInterval: real.ci, setTimeout: real.st, clearTimeout: real.ct }); Date.now = real.now; delete globalThis.window; delete globalThis.document; };
  return T;
}
/** The host in a room, for so many seconds. echo(seconds, dials): does the server send our own message back? Gives the moments at which the host dialled again. */
async function host(secs, echo) {
  const T = clock(), { later } = T, dials = [], secsNow = () => T.now / 1000;
  class Peer extends Bus { constructor(id) { super(); this.id = id; this.disconnected = this.destroyed = false; this.socket = new Bus(); this.socket._socket = { readyState: 1 }; this.socket.send = (m) => { if (echo(secsNow(), dials.length)) later(() => this.socket.emit('message', m), 100); }; later(() => this.emit('open', id), 200); } disconnect() { this.disconnected = true; dials.push(secsNow()); later(() => this.emit('disconnected'), 0); } reconnect() { this.disconnected = false; } destroy() { this.destroyed = true; } }
  globalThis.window = { Peer };
  try { const { HostNet } = await import('../js/net.js'), quiet = () => {}, net = new HostNet('SNOW', { open: quiet, msg: quiet, leave: quiet, fail: quiet }, 'x'); T.run(secs); net.close(); return dials; } finally { T.stop(); }
}
test('a good line is left alone', async () => { assert.deepEqual(await host(900, () => true), []); });
test('a line that dies is dialled again soon, also when it dies a second time before a word came back', async () => {
  const once = await host(400, (s, n) => n > 0 || s < 100); assert.equal(once.length, 1); assert.ok(once[0] < 130, `after ${once[0]} s`);
  const twice = await host(400, (s, n) => n > 1); assert.equal(twice.length, 2, `dialled at ${twice}`); assert.ok(twice[1] < 90);
});
test('a server that never answers itself is asked less and less often', async () => { const l = await host(1800, () => false); assert.ok(l.length > 5 && l.length < 14, `${l.length} times in half an hour`); });

// ---------- a detour ----------
/** Phones that talk to each other on virtual time. cut: pairs of names that find each other but never get a line, such as 'Host Gran'. */
async function party(cut, fn) {
  const T = clock(), { later } = T, hub = new Map(), LAG = 50; let label = '', n = 0; const walls = new Set(cut), apart = (a, b) => walls.has(`${a} ${b}`) || walls.has(`${b} ${a}`);
  class End extends Bus {
    constructor(peer, o) { super(); Object.assign(this, { peer, open: false, lanes: {}, ...o }); this.peerConnection = { remoteDescription: null, createDataChannel: (_, { id }) => (this.lanes[id] = { readyState: 'open', bufferedAmount: 0, send: (d) => later(() => { const q = this.other.lanes[id]; if (this.other.open && q && q.onmessage) q.onmessage({ data: d }); }, LAG) }) }; }
    send(d) { assert.equal(typeof d, 'string'); if (this.open) later(() => this.other.open && this.other.emit('data', d), LAG); }
    close(far) { const was = this.open; this.open = false; if (was) this.emit('close'); if (!far) later(() => this.other.close(true), LAG); }
  }
  class Peer extends Bus {
    constructor(id) {
      super(); this.id = typeof id === 'string' ? id : 'guest-' + ++n; this.name = label; this.ends = []; this.disconnected = this.destroyed = this.open = false; hub.set(this.id, this);
      this.socket = new Bus(); this.socket._socket = { readyState: 1 }; this.socket.send = (m) => later(() => { const p = hub.get(m.dst); if (p) p.socket.emit('message', { ...m, src: this.id }); }, LAG); later(() => { this.open = true; this.emit('open', this.id); }, 200);
    }
    connect(id, { metadata }) {
      const o = { connectionId: 'c' + ++n, metadata }, a = new End(id, o), b = new End(this.id, o), p = hub.get(id); a.other = b; b.other = a; this.ends.push(a);
      later(() => { if (!p || p.destroyed) return this.emit('error', { type: 'peer-unavailable', message: `Could not connect to peer ${id}` }); p.ends.push(b); p.emit('connection', b); later(() => { a.peerConnection.remoteDescription = b.peerConnection.remoteDescription = {}; if (apart(this.name, p.name) || this.destroyed || p.destroyed) return; a.open = b.open = true; b.emit('open'); a.emit('open'); }, LAG); }, LAG); return a;
    }
    destroy() { if (this.destroyed) return; this.destroyed = true; hub.delete(this.id); for (const e of this.ends) e.close(); }
    disconnect() { this.disconnected = true; later(() => this.emit('disconnected'), 0); } reconnect() { this.disconnected = false; }
  }
  globalThis.window = { Peer };
  try {
    const { HostNet, ClientNet } = await import('../js/net.js'), here = new Map(), heard = []; label = 'Host';
    const host = new HostNet('SNOW', { open() {}, fail: assert.fail, msg: (m, l) => { heard.push(m); if (m.t === 'hello') { here.set(m.name, l); l.send({ t: 'welcome', to: m.name }); } }, leave: (l) => { for (const [k, v] of here) if (v === l) here.delete(k); } }, 'x'); T.run(1);
    const join = (name) => { const p = { name, got: [], lost: 0, said: [] }; p.net = new (class extends ClientNet { start() { label = name; super.start(); } })('SNOW', { open: () => p.net.send({ t: 'hello', name }), msg: (m) => p.got.push(m), lost: () => p.lost++, fail: (t) => (p.failed = t), slow: (t) => p.said.push(t) }, true); return p; };
    await fn({ T, host, join, here, heard, walls, peers: () => hub.size }); host.close();
  } finally { T.stop(); }
}
const way = (l) => !!(l && l.conn.way);

test('who cannot reach the host comes in by way of somebody else, and notices nothing', () => party(['Host Gran'], ({ T, host, join, here, heard }) => {
  const ann = join('Ann'); assert.ok(T.run(3, () => here.has('Ann'))); const t = T.now, gran = join('Gran'); assert.ok(T.run(9, () => gran.got.length), 'Gran is in'); assert.ok(T.now - t < 6500, `after ${T.now - t} ms`); assert.ok(way(here.get('Gran')) && !way(here.get('Ann')));
  gran.net.send({ t: 'move', x: 'é"\\' }); gran.net.send({ t: 'fast', x: 1 }, true); T.run(1); assert.deepEqual(heard.filter((m) => m.t === 'move' || m.t === 'fast').map((m) => m.x).sort(), [1, 'é"\\']);
  for (const p of [ann, gran]) p.got.length = 0; host.broadcast({ t: 'news', n: 1 }); host.broadcast({ t: 'spot', n: 2 }, null, true); here.get('Gran').send({ t: 'only you' }); T.run(1);
  assert.deepEqual(gran.got.map((m) => m.t).sort(), ['news', 'only you', 'spot']); assert.deepEqual(ann.got.map((m) => m.t).sort(), ['news', 'spot'], 'Ann sees nothing of what she passes on');
  T.run(120); assert.equal(gran.lost + ann.lost, 0, 'and it holds'); gran.net.close(); assert.ok(T.run(2, () => !here.has('Gran')), 'the host notices that she leaves'); assert.ok(here.has('Ann')); assert.equal(ann.net.ways.size, 0); ann.net.close();
}));
test('when the phone in between goes, the next one takes over at once', () => party(['Host Gran'], ({ T, join, here }) => {
  const ann = join('Ann'); T.run(3); const gran = join('Gran'); assert.ok(T.run(9, () => here.has('Gran'))); const bob = join('Bob'); T.run(3);
  ann.net.close(); assert.ok(T.run(1, () => !here.has('Gran') && !here.has('Ann'))); const t = T.now; assert.ok(T.run(9, () => here.has('Gran'))); assert.ok(T.now - t < 2500, `back after ${T.now - t} ms: she remembers that she needs a detour`); assert.equal(gran.lost, 1); assert.equal(bob.net.ways.size, 1);
  here.get('Gran').close(); assert.ok(T.run(6, () => bob.net.ways.size === 0 || gran.lost === 2)); assert.ok(T.run(9, () => here.has('Gran') && gran.lost === 2), 'and also when the host hangs up'); for (const p of [gran, bob]) p.net.close();
}));
test('with nobody else there she keeps knocking, and comes in as soon as somebody can take her along', () => party(['Host Gran'], ({ T, join, here }) => {
  const gran = join('Gran'); T.run(40); assert.ok(!here.has('Gran') && !gran.failed); assert.match(gran.said[0], /let somebody else host/); const ann = join('Ann'), t = T.now; assert.ok(T.run(45, () => here.has('Gran'))); assert.ok(T.now - t < 8000, `${T.now - t} ms after Ann`); for (const p of [gran, ann]) p.net.close();
}));
test('nobody is sent to a phone that needs a detour itself, and whoever can reach the host goes straight', () => party(['Host Gran', 'Host Tom', 'Ann Tom'], ({ T, join, here, walls }) => {
  const ann = join('Ann'); T.run(3); const gran = join('Gran'); assert.ok(T.run(9, () => here.has('Gran'))); const tom = join('Tom'); assert.ok(!T.run(30, () => here.has('Tom'))); assert.equal(gran.net.ways.size, 0);
  walls.delete('Host Tom'); assert.ok(T.run(40, () => here.has('Tom'))); assert.ok(!way(here.get('Tom'))); assert.equal(tom.net.far, false); for (const p of [ann, gran, tom]) p.net.close();
}));
test('eight in the room, and only one of them can reach the host', () => party(['Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus'].map((n) => 'Host ' + n), ({ T, join, here }) => {
  const ann = join('Ann'); T.run(2); const all = ['Bo', 'Cy', 'Di', 'Ed', 'Flo', 'Gus'].map(join); assert.ok(T.run(30, () => here.size === 7), [...here.keys()].join()); T.run(60); assert.equal(ann.net.ways.size, 6); assert.ok(all.every((p) => !p.lost)); for (const p of [ann, ...all]) p.net.close();
}));
