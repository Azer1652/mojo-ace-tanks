// A lab full of virtual phones. Each one runs the real app (main.js and
// everything below it, except drawing and sound) in a world of its own, on a
// virtual clock, joined by a network that can be as bad as we like. An hour of
// family chaos takes seconds, and the same seed always gives the same evening.
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url), src = {}, read = (p) => src[p] || (src[p] = readFileSync(new URL(p, ROOT), 'utf8'));
export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- just enough of a web page ----------
const ctx2d = new Proxy(function () {}, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'measureText' ? () => ({ width: 10 }) : ctx2d), set: () => true, apply: () => ctx2d });
class El {
  constructor(tag, doc) {
    this.tagName = tag.toUpperCase(); this.doc = doc; this.kids = []; this.up = null; this.id = ''; this.cls = new Set(); this.hidden = false; this.dataset = {}; this.attrs = {}; this.on = {}; this.value = ''; this.checked = false; this.disabled = false; this.text = '';
    this.style = { setProperty() {} }; this.scrollLeft = 0; this.type = '';
    const c = this.cls; this.classList = { add: (...a) => a.forEach((x) => c.add(x)), remove: (...a) => a.forEach((x) => c.delete(x)), contains: (x) => c.has(x), toggle: (x, f) => { const v = f === undefined ? !c.has(x) : !!f; if (v) c.add(x); else c.delete(x); return v; } };
  }
  get className() { return [...this.cls].join(' '); } set className(v) { this.cls.clear(); for (const x of String(v).split(/\s+/)) if (x) this.cls.add(x); }
  get children() { return this.kids.filter((k) => k instanceof El); } get firstChild() { return this.kids[0] || null; }
  get textContent() { return this.text + this.kids.map((k) => (k instanceof El ? k.textContent : k)).join(''); } set textContent(v) { this.kids = []; this.text = String(v ?? ''); }
  set innerHTML(v) { this.kids = []; }
  append(...a) { for (const k of a) { if (k instanceof El) { k.remove(); k.up = this; } this.kids.push(k); } } prepend(k) { this.append(k); }
  replaceChildren(...a) { this.text = ''; for (const k of this.kids) if (k instanceof El) k.up = null; this.kids = []; this.append(...a); }
  remove() { if (this.up) { this.up.kids = this.up.kids.filter((k) => k !== this); this.up = null; } }
  setAttribute(k, v) { this.attrs[k] = String(v); } getAttribute(k) { return this.attrs[k] ?? null; }
  addEventListener(t, f) { (this.on[t] = this.on[t] || []).push(f); } removeEventListener(t, f) { this.on[t] = (this.on[t] || []).filter((g) => g !== f); }
  fire(t, more = {}) { const e = { type: t, target: this, preventDefault() {}, stopPropagation() {}, pointerId: 1, clientX: 50, clientY: 50, button: 0, buttons: 1, ...more }; if (this['on' + t]) this['on' + t](e); for (const f of this.on[t] || []) f(e); }
  click() { if (!this.disabled) this.fire('click'); }
  focus() {} blur() {} setPointerCapture() {} getContext() { return ctx2d; } scrollIntoView() {}
  getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 50, width: 100, height: 50 }; }
  get shown() { for (let e = this; e; e = e.up) if (e.hidden) return false; return true; }
  get offsetParent() { return this.shown ? this.doc.body : null; }
  get clientWidth() { return 100; } get clientHeight() { return 100; } get offsetWidth() { return 100; } get offsetHeight() { return 20; } get offsetLeft() { return 0; }
  is(sel) { return sel.split(',').some((s) => this.chain(s.trim().split(/\s+/))); }
  chain(parts) { if (!this.one(parts.at(-1))) return false; if (parts.length === 1) return true; for (let e = this.up; e; e = e.up) if (e.chain(parts.slice(0, -1))) return true; return false; }
  one(s) {
    s = s.replace(/:not\(\[hidden\]\)/g, () => (this.hidden ? '\0' : '')); if (s.includes('\0')) return false;
    for (const [m, k, v] of s.matchAll(/([#.]?)([\w-]+)(?![^[]*\])/g)) if (k === '#' ? this.id !== v : k === '.' ? !this.cls.has(v) : this.tagName !== v.toUpperCase()) return false;
    for (const [, k] of s.matchAll(/\[([\w-]+)/g)) if (!(k in this.attrs)) return false;
    return true;
  }
  *all() { for (const k of this.children) { yield k; yield* k.all(); } }
  querySelectorAll(s) { return [...this.all()].filter((e) => e.is(s)); } querySelector(s) { return this.querySelectorAll(s)[0] || null; }
}
const VOID = new Set(['input', 'meta', 'link', 'br', 'path', 'circle', 'img']);
function page() {
  const doc = new El('#document', null), byId = new Map(); doc.doc = doc; let at = doc;
  const make = (t) => new El(t, doc);
  for (const [, end, tag, attrs, self, text] of read('index.html').replace(/<!doctype[^>]*>|<!--[\s\S]*?-->/gi, '').matchAll(/<(\/?)([\w]+)([^>]*?)(\/?)>([^<]*)/g)) {
    if (end) { for (let e = at; e; e = e.up) if (e.tagName === tag.toUpperCase()) { at = e.up; break; } } else {
      const e = make(tag); at.append(e);
      for (const [, k, v] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) { e.attrs[k] = v ?? ''; if (k === 'id') { e.id = v; byId.set(v, e); } else if (k === 'class') e.className = v; else if (k === 'hidden') e.hidden = true; else if (k.startsWith('data-')) e.dataset[k.slice(5)] = v; else if (k === 'type') e.type = v; }
      if (tag === 'body') doc.body = e;
      if (!self && !VOID.has(tag)) at = e;
    }
    if (text.trim()) at.append(text);
  }
  return Object.assign(doc, { createElement: make, visibilityState: 'visible', documentElement: doc.children[0], fonts: { load: () => Promise.resolve([]) }, fullscreenElement: null, getElementById: (id) => { const e = byId.get(id) || [...doc.all()].find((x) => x.id === id); if (!e) throw new Error('no element #' + id); return e; } });
}

// ---------- time, and a network that misbehaves ----------
export class World {
  constructor(seed) { this.rnd = dice(seed); this.now = 1.8e12; this.heap = []; this.seq = 0; this.ids = new Map(); this.serverUp = true; this.lag = [15, 60]; this.phones = []; this.errors = []; this.log = []; this.blocked = 0; }
  note(...a) { this.log.push(((this.now - 1.8e12) / 1000).toFixed(1) + ' ' + a.join(' ')); }
  between(a, b) { return a + this.rnd() * (b - a); }
  after(ms, fn, phone) {
    return this.put({ t: (phone ? phone.clock() : this.now) + Math.max(0, ms), s: this.seq++, fn, phone, life: phone && phone.life, off: false, said: false });
  }
  put(e) {
    const h = this.heap; let i = h.push(e) - 1;
    while (i) { const p = (i - 1) >> 1; if (h[p].t < e.t || (h[p].t === e.t && h[p].s < e.s)) break; h[i] = h[p]; i = p; } h[i] = e; return e;
  }
  pop() {
    const h = this.heap, top = h[0], e = h.pop(); if (!h.length) return top; let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= h.length) break; if (c + 1 < h.length && (h[c + 1].t < h[c].t || (h[c + 1].t === h[c].t && h[c + 1].s < h[c].s))) c++; if (e.t < h[c].t || (e.t === h[c].t && e.s < h[c].s)) break; h[i] = h[c]; i = c; }
    h[i] = e; return top;
  }
  exec(e) { const p = e.phone; if (e.off || (p && p.life !== e.life)) return; if (p && p.frozen) { p.held.push(e); return; } if (p && p.until > this.now) { e.t = p.until; if (e.said === (p.first === 'words')) e.s -= 1e12; this.put(e); return; } try { e.fn(); } catch (err) { this.errors.push(`${p ? p.name : 'world'}: ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`); } }
  async run(ms) { const end = this.now + ms; while (this.heap.length && this.heap[0].t <= end) { const e = this.pop(); this.now = e.t; this.exec(e); await null; if (this.errors.length > 5) break; } this.now = end; }
}

/** PeerJS as the app sees it, including the habits that hurt. */
function peerClass(W, phone) {
  class Emitter { constructor() { this.fs = {}; } on(k, f) { (this.fs[k] = this.fs[k] || []).push(f); } emit(k, v) { for (const f of this.fs[k] || []) f(v); } later(ms, k, v) { W.after(ms, () => this.emit(k, v), phone); } }
  class Conn extends Emitter {
    constructor(peer) { super(); this.owner = phone; this.peerObj = peer; this.open = false; this.next = 0; this.early = []; peer.conns.add(this); }
    ready() { if (this.shut || this.open) return; this.open = true; this.emit('open'); for (const d of this.early.splice(0)) this.emit('data', d); }
    send(d) {
      if (!this.open || !this.mate) return;
      if (typeof d !== 'string') throw new Error('only strings');
      const o = this.mate, wait = Math.max(phone.offline, o.owner.offline) - W.now; // a reliable channel holds on to messages for a while
      this.next = Math.max(this.next, phone.clock() + Math.max(0, wait) + W.between(...W.lag) + d.length / 400); // about 400 kB/s
      W.put({ t: this.next, s: W.seq++, fn: () => { if (o.open) o.emit('data', d); else if (!o.shut) o.early.push(d); }, phone: o.owner, life: o.owner.life, off: false, said: true });
    }
    drop(tell) { if (!this.open && this.shut) return; this.open = false; this.shut = true; this.peerObj.conns.delete(this); const o = this.mate; if (tell && o && !o.shut) W.after(W.between(...W.lag), () => o.drop(false), o.owner); this.later(0, 'close'); }
    close() { this.drop(true); }
  }
  return class Peer extends Emitter {
    constructor(a, b) { super(); this.want = typeof a === 'string' ? a : ''; this.token = (b || (typeof a === 'object' ? a : null) || {}).token || W.rnd(); this.conns = new Set(); this.destroyed = this.disconnected = this.open = false; this.id = null; this.turn = 0; phone.peers.add(this);
      // Whatever you send yourself comes back by way of the server, unless the line is dead.
      const line = (this.socket = new Emitter()); line._socket = null; line.send = (m) => { const e = W.ids.get(this.id); W.after(W.between(30, 200), () => { if (line._socket && e && e.peer === this && !e.dead && W.serverUp && phone.offline <= W.now && W.ids.get(m.dst) === e) line.emit('message', m); }, phone); };
      this.start(); }
    start() {
      const turn = ++this.turn;
      W.after(W.between(80, 400), () => {
        if (this.destroyed || turn !== this.turn) return;
        if (!W.serverUp || phone.offline > W.now) return W.after(W.between(500, 4000), () => turn === this.turn && this.abort(this.id ? 'network' : 'server-error'), phone);
        const id = this.id || this.want || 'x' + W.rnd(), had = W.ids.get(id);
        if (had && had.token !== this.token && (had.until === undefined || had.until > W.now)) return this.abort('unavailable-id');
        W.ids.set(id, { peer: this, token: this.token, phone }); this.id = id; this.socket._socket = { readyState: 1 };
        if (!had || (had.until !== undefined && had.until <= W.now)) this._handleMessage({ type: 'OPEN' }); // a takeover goes unannounced, as in the real server
      }, phone);
    }
    _handleMessage(m) { if (m.type === 'OPEN') { this.known = this.open = true; this.emit('open', this.id); } }
    abort(type) { if (this.destroyed) return; const had = this.known; this.socket._socket = null; this.emit('error', Object.assign(new Error(type), { type })); if (!had) this.destroy(); else this.disconnect(); }
    leaveServer(rude) { const e = W.ids.get(this.id); if (e && e.token === this.token) { if (rude) e.until = W.now + 90000; else W.ids.delete(this.id); } this.open = false; this.socket._socket = null; this.turn++; }
    disconnect() { if (this.disconnected) return; this.leaveServer(); this.disconnected = true; this.later(0, 'disconnected', this.id); }
    reconnect() { if (this.disconnected && !this.destroyed) { this.disconnected = false; this.start(); } else throw new Error('cannot reconnect'); }
    destroy() { if (this.destroyed) return; this.leaveServer(); const was = this.disconnected; this.disconnected = this.destroyed = true; phone.peers.delete(this); if (!was) this.later(0, 'disconnected', this.id); for (const c of [...this.conns]) c.drop(true); this.later(0, 'close'); }
    connect(id) {
      const c = new Conn(this);
      W.after(W.between(60, 300), () => {
        if (this.destroyed) return;
        const e = W.ids.get(id);
        if (!W.serverUp || phone.offline > W.now) return; // the offer goes nowhere
        if (e && e.dead) return; // swallowed by a line that died without a word
        if (!e || e.until !== undefined || e.peer.destroyed) return this.emit('error', Object.assign(new Error('nobody there'), { type: 'peer-unavailable' }));
        if (W.rnd() < W.blocked) return; // no route between these two networks
        W.after(W.between(50, 300), () => { // the offer reaches the other phone
          if (e.peer.destroyed) return;
          const o = e.peer.accept(); o.mate = c; c.mate = o; e.peer.emit('connection', o);
          W.after(W.between(150, 900), () => { if (this.destroyed || c.shut || o.shut) return; W.after(W.between(5, 60), () => o.ready(), o.owner); c.ready(); }, phone);
        }, e.phone);
      }, phone);
      return c;
    }
    accept() { return new Conn(this); }
  };
}

// ---------- a phone ----------
// Drawing needs a real screen. Only a game's view.js may use three.js; the lab has one stand-in for all of them.
const fake = (p) => FAKES[p.endsWith('/view.js') ? 'js/view.js' : p];
const FAKES = {
  'js/view.js': `const quiet = () => {}; export class View { constructor(canvas) { const own = { canvas, time: 0, w: 400, h: 700, zoom: 1, orbit: { yaw: 0, pitch: 20, zoom: 1 }, leaders: new Set(), tanks: [], floaters: [], hideTags: false, update(dt, p, f, real = dt) { own.time += dt; own.frames = (own.frames || 0) + 1; }, heading: () => 0, rise: (at) => at.y + 6, world: { add: quiet, remove: quiet } }; let raw = false; own.settle = () => { if (raw) __settle(); raw = false; }; own.build = (S) => { if (own.built === S.track) return; __build(); own.built = S.track; raw = true; }; /* the first picture of a new world takes long, the next ones do not */ return new Proxy(own, { get: (t, k) => (k in t ? t[k] : FIELDS.has(k) ? undefined : quiet) }); } }
    const FIELDS = new Set(['mine', 'cam', 'from', 'lined', 'side', 'lift', 'shrink', 'hudBottom', 'H0', 'S', 'cut', 'frac', 'calm', 'rate', 'then']);`,
  'js/models.js': `export const COLORS = Array.from({ length: 8 }, (_, k) => ({ name: 'c' + k, hex: k * 999 })), HATS = Array(8).fill('hat'), css = (h) => '#' + h; export const makePodium = () => ({ position: {}, traverse() {} });`,
};
// In a world of its own every look at something global takes a detour, and that made sums some thirty times slower. So every file gets the usual ones as its own.
const OWN = 'const { Math, Object, Array, Number, JSON, Map, Set, Date } = globalThis; ';
export class Phone {
  constructor(W, name, o = {}) { Object.assign(this, { W, name, fps: 12, store: {}, tab: {}, search: '', life: 0, offline: 0, frozen: false, held: [], peers: new Set(), until: 0, first: 'words', builds: 0, settles: 0, ...o }); W.phones.push(this); }
  get app() { return this.win && this.win.__game; } get game() { return this.app.game; } get ses() { return this.app && this.app.ses; }
  $(id) { return this.doc.getElementById(id); }
  /** What time this phone thinks it is, also in the middle of something that takes long. */
  clock() { return Math.max(this.W.now, this.until); }
  /** Busy: the screen stays on, but nothing else happens. After that everything comes at once: first what the others said, or first its own pictures and timers. */
  busy(ms) { if (ms) this.until = this.clock() + ms; }
  /** Loads the page, as after a tap on the link. */
  async open(search = this.search) {
    const W = this.W, me = this; this.life++; this.frozen = false; this.held = []; this.search = search; this.warned = 0;
    const doc = (this.doc = page()), rnd = dice((W.rnd() * 2 ** 31) | 0), start = W.now;
    const store = this.store, timer = (fn, ms, again) => { const h = { off: false }; const go = () => { h.e = W.after(Math.max(again ? 10 : 0, ms || 0), () => { if (h.off) return; if (again) go(); fn(); }, me); }; go(); return h; }, clear = (h) => { if (h && h.e) { h.off = true; h.e.off = true; } };
    const con = (k) => (...a) => { const t = a.map((x) => (x && x.stack) || String(x)).join(' '); if (/out of step/.test(t)) { me.warned++; W.errors.push(`${me.name}: ${t}`); } else if (k === 'error') W.errors.push(`${me.name}: ${t}`); };
    const win = vm.createContext({
      document: doc, navigator: {}, location: new URL('https://tanks.test/' + search), history: { state: null, pushState() {}, replaceState(s, t, u) { if (u) { const n = new URL(u, 'https://tanks.test/'); me.search = n.search; win.location.href = n.href; } } },
      sessionStorage: { getItem: (k) => (k in me.tab ? me.tab[k] : null), setItem: (k, v) => { me.tab[k] = String(v); }, removeItem: (k) => { delete me.tab[k]; } }, devicePixelRatio: 2, innerWidth: 400, innerHeight: 700, URL, URLSearchParams, btoa, atob,
      localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
      performance: { now: () => me.clock() - start }, setTimeout: (f, ms) => timer(f, ms), setInterval: (f, ms) => timer(f, ms, true), clearTimeout: clear, clearInterval: clear,
      requestAnimationFrame: (f) => W.after(1000 / me.fps, () => f(me.clock() - start), me), console: { log() {}, info() {}, warn: con('warn'), error: con('error') }, matchMedia: () => ({ matches: true }), Path2D: class { constructor() { return ctx2d; } }, __rnd: rnd, __now: () => me.clock(), __build: () => me.busy(me.builds), __settle: () => me.busy(me.settles), on: {},
    });
    win.window = win; win.addEventListener = (t, f) => { (win.on[t] = win.on[t] || []).push(f); }; win.Peer = peerClass(W, me);
    vm.runInContext('Math.random = __rnd; Date = class extends Date { constructor(...a) { if (a.length) super(...a); else super(__now()); } static now() { return __now(); } };', win);
    const mods = new Map(), load = (p) => { if (!mods.has(p)) mods.set(p, new vm.SourceTextModule(OWN + (fake(p) || read(p)), { context: win, identifier: p })); return mods.get(p); };
    const main = load('js/main.js'); await main.link((spec, from) => load(new URL(spec, new URL(from.identifier, ROOT)).href.slice(ROOT.href.length)));
    await main.evaluate(); this.win = win;
  }
  /** The page goes away. A rude exit tells nobody: the server and the others find out later. */
  kill(rude) { this.life++; this.win = null; for (const p of this.peers) { p.leaveServer(rude); p.destroyed = true; for (const c of [...p.conns]) { c.open = false; c.shut = true; if (!rude && c.mate) this.W.after(60, () => c.mate.drop(false), c.mate.owner); } } this.peers.clear(); }
  /** Screen off, or another app in front: nothing runs until it comes back. */
  freeze() { this.doc.visibilityState = 'hidden'; this.doc.fire('visibilitychange'); this.frozen = true; }
  wake() { if (!this.frozen) return; this.frozen = false; const h = this.held; this.held = []; const seen = new Set(); for (const e of h) { if (seen.has(e)) continue; seen.add(e); this.W.exec(e); } this.doc.visibilityState = 'visible'; this.doc.fire('visibilitychange'); }
  /** No network for a while. Long enough, and connections really break. */
  lose(ms) {
    this.offline = Math.max(this.offline, this.W.now + ms); const life = this.life;
    this.W.after(Math.min(ms, 3000), () => { if (this.life === life) for (const p of [...this.peers]) if (p.open) { p.leaveServer(true); p.disconnected = true; p.later(0, 'disconnected'); } });
    if (ms > 20000) this.W.after(20000, () => { if (this.life === life) for (const p of this.peers) for (const c of [...p.conns]) { const m = c.mate; c.drop(false); if (m) m.drop(false); } });
  }
}
