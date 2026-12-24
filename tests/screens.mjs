// Every game in a real browser, by touch, from the first screen to the last.
// Usage: node tests/screens.mjs [group ...]   groups: see below, without one all of them
// Needs Playwright and the package "peer" (NODE_PATH may say where they are). Starts its own servers, unless they run already.
import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';

const GROUPS = {
  tanks: ['multiplayer drop', 'multiplayer reload', 'multiplayer crash', 'multiplayer host', 'ghost solo', 'ghost shared'],
  evening: ['multiplayer lobby', 'multiplayer shared', 'multiplayer ghost', 'multiplayer cup', 'multiplayer podium', 'film replay 740,360', 'film cup'],
  touch: ['scroll', 'touch 360,740', 'touch 740,360', 'guide', 'cracker 360,740', 'cracker 740,360', 'sound files', 'sound games', 'sound iphone', 'sound missing'],
  race: ['race solo', 'race solo 740 360', 'race strip', 'race guided', 'race tracks', 'race jump', 'race shared', 'race net', 'race drop'],
  kart: ['kart solo', 'kart solo 740 360', 'kart tracks', 'kart items', 'kart net', 'kart drop'],
  golf: ['golf solo', 'golf solo 740,360', 'golf shared', 'golf net', 'golf tv', 'golf bowl,leap,loop', 'golf waves,bridge,volcano', 'golf crack,halfpipe,cheese', 'golf stairs,baubles,avalanche', 'golf bumps,wind,coaster'],
  trouble: ['patience freeze', 'patience away', 'patience wrong', 'patience cut', 'line half', 'line hang', 'line deaf', 'net', 'mishap tanks', 'mishap race', 'mishap kart', 'mishap golf', 'mishap spoilt', 'safety check', 'safety heal', 'safety gpu', 'safety back', 'safety old'],
};
const names = process.argv.slice(2), kids = [], sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const n of names) if (!GROUPS[n]) { console.error(`There is no group "${n}". Choose from: ${Object.keys(GROUPS).join(', ')}`); process.exit(2); }
const busy = (port) => new Promise((r) => { const s = createConnection(port, '127.0.0.1', () => { s.destroy(); r(true); }); s.on('error', () => r(false)); });
const server = async (port, cmd, args) => { if (await busy(port)) return; kids.push(spawn(cmd, args, { stdio: 'ignore' })); for (let k = 0; k < 60 && !(await busy(port)); k++) await sleep(250); if (!(await busy(port))) throw new Error('No server on port ' + port); };
const PEER = "require('peer').PeerServer({ host: '127.0.0.1', port: 9000, key: 'peerjs', path: '/' })";
let bad = 0;
try {
  await server(8123, 'python3', ['-m', 'http.server', '8123', '--bind', '127.0.0.1']); await server(9000, process.execPath, ['-e', PEER]);
  for (const test of (names.length ? names : Object.keys(GROUPS)).flatMap((n) => GROUPS[n])) {
    const [name, ...args] = test.split(' '), t = Date.now(); let out = '';
    const code = await new Promise((r) => { const p = spawn(process.execPath, [`tests/${name === 'kart' ? 'race' : name}.e2e.cjs`, ...args], { env: { ...process.env, KIND: name === 'kart' ? 'kart' : 'race' } }), stop = setTimeout(() => { out += '\ntook too long'; p.kill('SIGKILL'); }, 360000); for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (out += d)); p.on('close', (c) => { clearTimeout(stop); r(c); }); });
    console.log(code === 0 ? 'ok  ' : 'FAIL', `${((Date.now() - t) / 1000).toFixed(0)} s`.padStart(6), test); if (code !== 0) { bad++; console.log(out.slice(-5000)); }
  }
} finally { for (const k of kids) k.kill(); }
console.log(bad ? `${bad} FAILED` : 'ALL OK'); process.exit(bad ? 1 : 0);
