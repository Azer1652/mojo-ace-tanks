// Does Safari's engine keep working when it builds everything over and over? An engine compiles what it runs often, and
// the iPhone's (26.5) then broke `for (const [what, color, p = …] of parts)` in js/models.js: nothing could be built any more.
// This lets it build every world of every game on fresh pages, for a few minutes. With `old` it does so with that line
// put back, to see whether the engine at hand has the fault at all.
// Run: node tests/engine.e2e.cjs iphone|safari|webkit|chromium [seconds] [old]
const http = require('http'), fs = require('fs'), path = require('path'), safari = require('./safari.cjs'), root = path.join(__dirname, '..');
const [kind = 'webkit', secs = 120, old] = process.argv.slice(2), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json' };
const spoil = (s) => { const from = s.indexOf('  for (let j = 0; j < parts.length; j++) {'), to = s.indexOf('    nm.getNormalMatrix(m);', from); if (from < 0 || to < 0) throw new Error('bake() looks different now: change this test too'); return s.slice(0, from) + `  for (const [what, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]] of parts) {
    const g = typeof what === 'string' ? toy(what, color === null ? undefined : color) : what, at = pos.length / 3;
    m.compose(V(...p), q.setFromEuler(e.set(...r)), V(...(Array.isArray(s) ? s : [s, s, s])));\n` + s.slice(to); };
const server = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } let d = fs.readFileSync(f); if (old && f.endsWith('/js/models.js')) d = spoil(d.toString()); a.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(d); });
server.listen(8171, async () => {
  let p, pages = 0, tours = 0; const bad = [];
  try {
    if (kind === 'chromium') { const b = await require('playwright').chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); p = await b.newPage({ viewport: { width: 300, height: 400 } }); } else p = await safari.launch(kind, 4490);
    for (const t = Date.now(); Date.now() - t < secs * 1000; pages++) {
      await p.goto('http://localhost:8171/?' + pages); for (let k = 0; !(await p.evaluate(() => !!window.__game)); k++) { if (k > 300) throw new Error('the page does not start'); await sleep(200); }
      // Three rounds past every world. Drawing is not what this is about, so only a few pictures.
      await p.evaluate(() => { const s = document.createElement('script'); s.type = 'module'; s.src = 'js/tour.js'; document.head.append(s); window.__tours = 0; window.__broke = ''; const v = window.__game.view.r, draw = v.render.bind(v); let n = 0; v.render = (...a) => { if (n++ % 40 === 0) draw(...a); };
        (async () => { while (!window.__tour) await new Promise((r) => setTimeout(r, 50)); for (let k = 0; k < 3; k++) { await window.__tour(); window.__tours++; } })().catch((e) => { window.__broke = e.message + ' ' + String(e.cause && e.cause.stack).split('\n').slice(0, 3).join(' < '); }); });
      for (const t2 = Date.now(); ;) { const [n, broke] = await p.evaluate(() => [window.__tours, window.__broke]); if (broke) { bad.push(broke); if (bad.length < 4) console.log('page', pages + 1, 'broke in round', n + 1, broke); tours += n; break; } if (n === 3) { tours += 3; break; } if (Date.now() - t2 > 240000) { console.log('page', pages + 1, 'got to round', n + 1, 'in 4 minutes'); tours += n; break; } await sleep(300); }
    }
    console.log(`${kind}, ${old ? 'the old way' : 'as it is now'}: ${pages} pages, ${tours} times every world, ${bad.length} broke`); if (!old && (bad.length || !tours)) throw new Error('something cannot be built'); console.log('ALL OK engine'); await p.close(); process.exit(0);
  } catch (e) { console.log('FAIL', e.message.slice(0, 800)); if (p) await p.close().catch(() => {}); process.exit(1); }
});
