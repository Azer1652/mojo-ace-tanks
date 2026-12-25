// The host's line to the introduction server, on virtual time. A line can die without a word, and nobody can join until the host dials again.
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = globalThis.location || new URL('https://tanks.test/'); // js/config.js looks at the address
/** The host in a room, for so many seconds. echo(seconds, dials): does the server send our own message back? Gives the moments at which the host dialled again. */
async function host(secs, echo) {
  const real = { now: Date.now, si: globalThis.setInterval, ci: globalThis.clearInterval, st: globalThis.setTimeout, ct: globalThis.clearTimeout }; let now = 0, dials = []; const jobs = new Set();
  const later = (f, ms, again) => { const j = { f, at: now + ms, again: again && ms }; jobs.add(j); return j; }; Date.now = () => now; globalThis.setInterval = (f, ms) => later(f, ms, true); globalThis.setTimeout = (f, ms) => later(f, ms); globalThis.clearInterval = globalThis.clearTimeout = (j) => jobs.delete(j);
  class Bus { constructor() { this.l = {}; } on(k, f) { (this.l[k] = this.l[k] || []).push(f); } emit(k, ...a) { for (const f of this.l[k] || []) f(...a); } }
  class Peer extends Bus { constructor(id) { super(); this.id = id; this.disconnected = this.destroyed = false; this.socket = new Bus(); this.socket._socket = { readyState: 1 }; this.socket.send = (m) => { if (echo(now / 1000, dials.length)) later(() => this.socket.emit('message', m), 100); }; later(() => this.emit('open', id), 200); } disconnect() { this.disconnected = true; dials.push(now / 1000); later(() => this.emit('disconnected'), 0); } reconnect() { this.disconnected = false; } destroy() { this.destroyed = true; } }
  globalThis.window = { Peer }; globalThis.document = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} };
  try { const { HostNet } = await import('../js/net.js'), quiet = () => {}, net = new HostNet('SNOW', { open: quiet, msg: quiet, leave: quiet, fail: quiet }, 'x'); while (now < secs * 1000) { now += 50; for (const j of [...jobs]) if (jobs.has(j) && j.at <= now) { if (j.again) j.at += j.again; else jobs.delete(j); j.f(); } } net.close(); return dials; } finally { Object.assign(globalThis, { setInterval: real.si, clearInterval: real.ci, setTimeout: real.st, clearTimeout: real.ct }); Date.now = real.now; delete globalThis.window; delete globalThis.document; }
}
test('a good line is left alone', async () => { assert.deepEqual(await host(900, () => true), []); });
test('a line that dies is dialled again soon, also when it dies a second time before a word came back', async () => {
  const once = await host(400, (s, n) => n > 0 || s < 100); assert.equal(once.length, 1); assert.ok(once[0] < 130, `after ${once[0]} s`);
  const twice = await host(400, (s, n) => n > 1); assert.equal(twice.length, 2, `dialled at ${twice}`); assert.ok(twice[1] < 90);
});
test('a server that never answers itself is asked less and less often', async () => { const l = await host(1800, () => false); assert.ok(l.length > 5 && l.length < 14, `${l.length} times in half an hour`); });
