// Drives the real Safari, on a Mac or in an iPhone simulator, with just enough
// of Playwright's vocabulary for tests/live.e2e.cjs. Needs macOS and safaridriver.
// 'webkit' is Safari's engine on Linux (apt install webkit2gtk-driver xvfb): no room for two, but everything else.
const { spawn } = require('node:child_process');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
exports.launch = async (kind, port = 4444) => {
  const proc = spawn(kind === 'webkit' ? 'WebKitWebDriver' : 'safaridriver', ['-p', String(port)], { stdio: 'ignore' }), root = `http://localhost:${port}`; await sleep(2500);
  const call = async (method, path, body) => { const r = await fetch(root + path, { method, body: body && JSON.stringify(body), headers: { 'content-type': 'application/json' } }), { value } = await r.json(); if (value && value.error) throw new Error(`${value.error}: ${value.message}`); return value; };
  const caps = kind === 'iphone' ? { browserName: 'Safari', platformName: 'iOS', 'safari:useSimulator': true, 'safari:deviceType': 'iPhone' } : kind === 'webkit' ? { 'webkitgtk:browserOptions': { binary: process.env.MINIBROWSER || '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } : { browserName: 'Safari' };
  let s; const t0 = Date.now(); while (!s) try { s = await call('POST', '/session', { capabilities: { alwaysMatch: caps } }); } catch (e) { if (Date.now() - t0 > (kind === 'iphone' ? 480000 : 60000)) throw e; console.log('Safari does not start yet:', e.message.slice(0, 90)); await sleep(5000); } // a freshly started iPhone keeps its Mac busy for minutes
  console.log('driving', kind, s.capabilities.browserVersion, s.capabilities['safari:deviceName'] || '', s.capabilities['safari:platformVersion'] || ''); const S = '/session/' + s.sessionId;
  const evaluate = (f, arg) => call('POST', S + '/execute/sync', { script: typeof f === 'string' ? `return (${f})` : `return (${f})(arguments[0])`, args: arg === undefined ? [] : [arg] });
  const poll = async (what, fn, ms = 60000) => { const t = Date.now(); for (;;) { let v; try { v = await fn(); } catch (e) { if (Date.now() - t > ms) throw e; } if (v) return v; if (Date.now() - t > ms) throw new Error('timed out: ' + what); await sleep(250); } };
  const there = (sel, o = {}) => poll(sel, () => evaluate((q) => { const e = document.querySelector(q); return !!e && e.getBoundingClientRect().width > 0; }, sel), o.timeout);
  return {
    kind, evaluate, goto: async (url) => { await call('POST', S + '/url', { url }); await evaluate(() => { window.__errs = []; window.addEventListener('error', (e) => window.__errs.push(e.message + ' ' + (e.error && e.error.stack))); for (const k of ['warn', 'error']) { const o = console[k]; console[k] = (...a) => { const t = a.map((x) => (x && x.stack ? x + ' ' + x.stack : x)).join(' '); if (/resync|Error/.test(t) && !/PeerJS/.test(t)) window.__errs.push(t); o.apply(console, a); }; } }); },
    errors: () => evaluate('window.__errs'), waitForSelector: there, waitForFunction: (f, _, o = {}) => poll(f, () => evaluate(f), o.timeout),
    click: async (sel) => { await there(sel); await evaluate((q) => document.querySelector(q).click(), sel); }, textContent: async (sel) => { await there(sel); return evaluate((q) => document.querySelector(q).textContent, sel); },
    fill: async (sel, v) => { await there(sel); await evaluate(([q, t]) => { const e = document.querySelector(q); e.value = t; e.dispatchEvent(new Event('input', { bubbles: true })); }, [sel, v]); },
    close: async () => { try { await call('DELETE', S); } finally { proc.kill(); } },
  };
};
