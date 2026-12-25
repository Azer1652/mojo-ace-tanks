// Why does somebody not get in? What a phone knows about a line that does not come about: in plain words for
// whoever is waiting, and in numbers for whoever has to find out. Public addresses are never shown in full.
import { PROTOCOL } from './config.js';

const mark = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return (h % 1296).toString(36).padStart(2, '0'); };
/** An address nobody can do anything with, but two that are the same still look the same. Those at home stay as they are: every house has them. */
export function short(a) {
  if (!a || /\.local$/.test(a)) return 'hidden'; if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|127\.)/.test(a)) return a;
  if (a.includes(':')) { const p = a.toLowerCase().split(':'); return `${p[0]}:${p[1]}…${mark(p.slice(0, 4).join(':'))}`; } // phones in one house share the first half
  return `${a.split('.').slice(0, 2).join('.')}…${mark(a)}`;
}
/** What kind of phone and line this is. */
async function self() {
  const c = navigator.connection || {}, ua = navigator.userAgent, b = /(SamsungBrowser|Firefox|FxiOS|CriOS|Chrome|Version)\/(\d+)/.exec(ua); let near = '';
  for (const name of ['local-network-access', 'local-network']) try { near = (await navigator.permissions.query({ name })).state; break; } catch { /* this browser does not know that question */ }
  return [`v${PROTOCOL}`, c.type || 'line unknown', b ? `${b[1] === 'Version' ? 'Safari' : b[1]} ${b[2]}` : 'browser unknown', near && `nearby ${near}`].filter(Boolean).join(', ');
}

/** Follows one connection from its beginning. */
export class Diary {
  constructor(conn) {
    this.pc = conn && conn.peerConnection; this.from = Date.now(); this.own = []; this.trouble = []; this.states = []; this.last = null; if (!this.pc || !this.pc.addEventListener) { this.pc = null; return; }
    const pc = this.pc; pc.addEventListener('icecandidate', (e) => { const m = e.candidate && /^\S+ \d+ (\S+) \d+ (\S+) (\d+) typ (\w+)/.exec(e.candidate.candidate); if (m && this.own.length < 12) this.own.push(`${NAMES[m[4]] || m[4]} ${short(m[2])}:${m[3]}${/tcp/i.test(m[1]) ? ' tcp' : ''}`); });
    pc.addEventListener('icecandidateerror', (e) => { const t = `${String(e.url || '').replace(/^stun:/, '').split('?')[0]} ${e.errorCode}`; if (this.trouble.length < 6 && !this.trouble.includes(t)) this.trouble.push(t); });
    pc.addEventListener('iceconnectionstatechange', () => { if (this.states.length < 12) this.states.push(`${pc.iceConnectionState} ${this.secs()}s`); });
  }
  secs() { return Math.round((Date.now() - this.from) / 1000); }
  /** → { who, own: [], trouble: [], states: [], pairs: [], secs }, all of it text. more: what else there is to say. */
  async report(more = '') {
    const r = { who: await self() + (more && `, ${more}`), own: this.own.slice(), trouble: this.trouble.slice(), states: this.states.slice(), pairs: [], secs: this.secs() };
    try {
      const all = new Map(); (await this.pc.getStats()).forEach((v) => all.set(v.id, v));
      const side = (c) => (c ? `${NAMES[c.candidateType] || c.candidateType} ${short(c.address || c.ip)}:${c.port}` : '?');
      for (const p of all.values()) if (p.type === 'candidate-pair' && r.pairs.length < 8) r.pairs.push(`${side(all.get(p.localCandidateId))} > ${side(all.get(p.remoteCandidateId))} ${p.state}: asked ${p.requestsSent | 0}, heard back ${p.responsesReceived | 0}, was asked ${p.requestsReceived | 0}`);
    } catch { /* closed already */ }
    if (!r.pairs.length && this.last && this.last.pairs.length) r.pairs = this.last.pairs; return (this.last = r);
  }
}
const NAMES = { host: 'own', srflx: 'outside', prflx: 'seen', relay: 'relay' };

/** What came in from another phone: only text, and not too much of it. */
const lines = (l) => (Array.isArray(l) ? l.slice(0, 12).map((s) => String(s).slice(0, 160)) : []);
function side(title, r) {
  if (!r) return [`${title}: no word`]; const own = lines(r.own), bad = lines(r.trouble), states = lines(r.states), pairs = lines(r.pairs);
  return [`${title}: ${String(r.who || '?').slice(0, 160)}`, `  addresses: ${own.join(', ') || 'none'}`, ...(bad.length ? [`  errors: ${bad.join(', ')}`] : []), `  line: ${states.join(', ') || 'new'}, now ${r.secs | 0}s`, ...(pairs.length ? pairs.map((p) => '  ' + p) : ['  no route to try'])];
}
/** w: { step, gone, tries, spent, mine, theirs } of somebody who has been waiting for a while. → { steps: [[done, text]], text } */
export function explain(w) {
  const steps = [[w.step > 0, w.step > 0 ? 'Your phone is online' : 'The server that brings phones together does not answer']];
  if (w.step > 0) steps.push([w.step > 1, w.step > 1 ? 'The host’s phone answers' : w.gone ? 'The game is not open on the host’s phone' : 'The host’s phone does not answer']);
  if (w.step > 1) steps.push([w.step > 2, w.step > 2 ? 'The two phones found each other' : 'The two phones cannot reach each other']);
  if (w.step > 2) steps.push([false, 'The host’s phone says nothing']);
  return { steps, text: [`Waiting ${Math.round(w.spent)}s, try ${w.tries}, step ${w.step}${w.gone ? ', nobody there' : ''}`, ...side('This phone', w.mine), ...(w.step > 1 || w.theirs ? side('Host', w.theirs) : [])].join('\n') };
}
/** Puts it on the screen, or takes it away. */
export function show(box, w) {
  box.hidden = !w; if (!w) return; const { steps, text } = explain(w), list = box.querySelector('ul'), pre = box.querySelector('pre');
  list.replaceChildren(...steps.map(([ok, t]) => { const li = document.createElement('li'); li.textContent = `${ok ? '✅' : '❌'} ${t}`; return li; })); if (pre.textContent !== text) pre.textContent = text;
}
