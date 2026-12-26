// The sounds in a real browser. Usage: serve this folder on port 8123, then
//   node tests/sound.e2e.cjs files            every sound there is loads, decodes and plays, and nothing is fetched before the first tap
//   node tests/sound.e2e.cjs games            music in the lobby, the sounds of the tanks, and they go on and off as they should
//   node tests/sound.e2e.cjs games race golf  each of these games plays its own sounds
//   node tests/sound.e2e.cjs missing          the games still play, with simple sounds, when no sound file can be fetched
//   node tests/sound.e2e.cjs iphone           an old iPhone's way of doing things, and sound that comes back after a phone call
//   node tests/sound.e2e.cjs render <folder>  writes all music and some busy moments to WAV files, as the game would play them, to listen to or to measure
const { assert, BASE, test, phone, touch } = require('./kit.cjs'), fs = require('fs');
const [part = 'files', ...rest] = process.argv.slice(2), folder = rest[0];
// Anything that the browser complains about, except files that are not there on purpose.
const odd = (m) => (m.type() === 'error' && !/404|net::ERR|Failed to load/.test(m.text())) || /no sound/.test(m.text());
const until = (p, f, a, ms = 40000) => p.waitForFunction(f, a, { timeout: ms });
async function open(b, o = {}) {
  const p = await phone(b, { odd }); p.asked = [];
  p.on('request', (r) => { const m = /sounds\/(\w+)\.mp3/.exec(r.url()); if (m) p.asked.push(m[1]); }); if (o.missing) await p.route('**/sounds/*.mp3*', (r) => r.fulfill({ status: 404, body: 'gone' }));
  // Keeps a list of what is started, so that the test can hear with its eyes.
  await p.addInitScript(() => { window.heard = []; const s = AudioScheduledSourceNode.prototype, start = AudioBufferSourceNode.prototype.start, on = OscillatorNode.prototype.start; AudioBufferSourceNode.prototype.start = function (...a) { window.heard.push({ at: a[1] || 0, d: this.buffer ? this.buffer.duration : 0, loop: this.loop }); return start.apply(this, a); }; OscillatorNode.prototype.start = function (...a) { window.heard.push({ simple: true }); return on.apply(this, a); }; void s; });
  // Older Safari: another name, answers through functions only, no stereo panner, and no sound before a touch has ended.
  if (o.old) await p.addInitScript(() => { const AC = window.AudioContext; class Old extends AC { constructor() { super(); window.ctx = this; } decodeAudioData(d, ok, no) { super.decodeAudioData(d).then(ok, no); } resume() { super.resume(); } } Old.prototype.createStereoPanner = undefined; window.webkitAudioContext = Old; window.AudioContext = undefined; });
  await p.goto(BASE); return p; // or a slow computer sits out the whole countdown drawing one picture
}
/** Which of our sounds were started since the last time, by name. */
const heard = (p) => p.evaluate(async () => { const { SHEETS } = await import('./js/soundlist.js'), { loaded } = await import('./js/samples.js'), out = new Set(); for (const h of window.heard.splice(0)) { if (h.simple) { out.add('simple'); continue; } for (const [f, l] of Object.entries(SHEETS)) { const size = window.sizes && window.sizes[f]; if (!loaded(f) || (size && Math.abs(size - h.d) > 0.01)) continue; for (const [n, v] of Object.entries(l)) { const t = v.slice(v[1] === 'loop' ? 2 : 1); for (let k = 0; k < t.length; k += 2) if (h.at >= t[k] - 0.03 && h.at < t[k] + (h.loop ? t[k + 1] : 0.03)) out.add(n); } } } return [...out]; });
const measure = (p) => p.evaluate(async () => { const { SHEETS } = await import('./js/soundlist.js'); window.sizes = {}; const c = new OfflineAudioContext(1, 1, 44100); for (const f of Object.keys(SHEETS)) { const d = await (await fetch(`sounds/${f}.mp3`)).arrayBuffer(); window.sizes[f] = (await c.decodeAudioData(d)).duration; } });

/** What each game has to be heard to play. The first list is over soon after the start: who misses it does not get another chance. */
const SOUNDS = {
  race: [['count', 'go'], ['motor1', 'motor2']], kart: [['count', 'go'], ['box', 'drum']], rally: [['count', 'go'], ['rallyglide', 'rallytoss', 'rallyboost', 'rallycane']], golf: [[], ['turn', 'stretch', 'rolling']], box: [[], ['gong', 'jab', 'windup', 'swing']], yule: [['retrobeep', 'retrogo'], ['snowgun', 'footstep']], curl: [[], ['turn', 'push', 'granite', 'brush']],
  ice: [['icecount', 'icego'], ['icecrack', 'icesnap']], drop: [['dropcount', 'hohoho'], ['parcelgo', 'chimney', 'sleighbells']], bomb: [['bombcount', 'bombgo'], ['bomblay', 'bombboom', 'bombfuse', 'bombbox']], sled: [['sledcount', 'sledgo'], ['sledbump', 'sleddash']], stack: [[], ['burner', 'letgo', 'parcel']], snow: [['countdown'], ['comeup', 'throwball', 'wallhit']],
};
/** Stays put and shoots straight ahead. */
async function fire(p) { for (let k = 0; k < 30; k++) { if (await p.evaluate(() => window.__game.game.phase === 'resolve')) return; if (await p.evaluate(() => !!window.__game.game.cur)) await p.click('#fire', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(700); } throw new Error('the round never starts'); }

/** Each of these games by itself, in one browser. */
async function some(b, kinds) {
  // A computer that stands still during "3, 2, 1, go" has missed it, and a slow one may not reach a present. Then that game starts once more, now that everything has been built.
  const { choose, play, inside } = require('./players.cjs'), wait = require('./kit.cjs').until, past = (p) => p.evaluate(() => { const g = window.__game.game; return !g.demo && !!g.S && !!g.clock && g.clock() > 1500; });
  const p = await open(b); await measure(p); await p.fill('#home-me input', 'Arthur');
  for (const kind of kinds) {
    const [soon, later] = SOUNDS[kind], want = [...soon, ...later], s = new Set(), more = async (n) => { for (let k = 0; k < n; k++) { await p.waitForTimeout(400); (await heard(p)).forEach((x) => s.add(x)); } }, has = (l) => l.every((w) => s.has(w)), cars = kind === 'race' || kind === 'kart';
    const go = async () => {
      await p.click('#b-solo'); await choose(p, kind, wait, {}); await heard(p); await p.click('#b-start'); await more(6);
      if (kind === 'golf') { await until(p, () => window.__game.game.can()); await p.touchscreen.tap(180, 300); const T = (type, ...pts) => touch(p, type, pts); await more(1.5); const at = await p.evaluate(() => { const g = window.__game.game, b = g.balls.get(g.turn); return g.view.spot(b.x, b.z); }); await T('touchStart', [at.x, at.y]); for (let k = 1; k <= 8; k++) await T('touchMove', [at.x, at.y + k * 18]); await T('touchEnd'); return more(12); }
      if (cars) { await wait(kind + ' starts', () => inside(p, kind)); await p.evaluate(async () => { const g = window.__game.game, C = await import('./js/race/car.js'); g.hands = () => C.autopilot(g.cars[g.S.me].c, g.t); }); } else await play(p, kind);
      for (let k = 0; k < 33 && !has(want); k++) { const late = await past(p); await more(1); if (late && !has(soon)) return; await more(4); }
    };
    await go(); for (let k = 0; k < 3 && !has(want); k++) { console.log(kind + ': has not been heard ' + want.filter((w) => !s.has(w)).join(' ') + ', so once more'); await p.click('#b-menu'); await p.click('#m-leave'); await go(); }
    console.log(kind + ':', [...s].join(' ')); for (const w of want) assert.ok(s.has(w), `${kind} plays "${w}"`); assert.ok(!s.has('simple'), kind + ' has only real sounds'); await p.click('#b-menu'); await p.click('#m-leave');
  }
}

const parts = {
  async files(b) {
    const p = await open(b); await p.waitForTimeout(1500); assert.deepEqual(p.asked, [], 'nothing is fetched before the first tap');
    const all = await p.evaluate(async () => {
      const { SHEETS } = await import('./js/soundlist.js'), out = {}, c = new OfflineAudioContext(1, 1, 44100);
      for (const [f, l] of Object.entries(SHEETS)) {
        const r = await fetch(`sounds/${f}.mp3`); if (!r.ok) throw new Error(f + ' is missing'); const buf = await c.decodeAudioData(await r.arrayBuffer()), d = buf.getChannelData(0); let top = 0, at = 0; for (let i = 0; i < 0.24 * 44100; i++) if (Math.abs(d[i]) > top) { top = Math.abs(d[i]); at = i / 44100; }
        for (const [n, v] of Object.entries(l)) { const t = v.slice(v[1] === 'loop' ? 2 : 1); for (let k = 0; k < t.length; k += 2) { const a = Math.round((t[k] + at - 0.1) * 44100), e = a + Math.round(t[k + 1] * 44100); let m = 0, w = 0; for (let i = a; i < e; i++) if (Math.abs(d[i]) > m) m = Math.abs(d[i]); for (let i = a - 1300; i < a - 220; i++) w = Math.max(w, Math.abs(d[i])); out[`${f}/${n}/${k / 2}`] = [m, v[1] === 'loop' ? 0 : w, v[0], e <= d.length]; } }
      } return out;
    });
    for (const [n, [top, before, gain, whole]] of Object.entries(all)) { assert.ok(top > 0.5 && top < 1.15, `${n} is there: ${top}`); assert.ok(before < 0.03, `${n}: silence comes before it: ${before}`); assert.ok(gain > 0.01 && gain < 1.6, `${n} at a sensible volume: ${gain}`); assert.ok(whole, n + ' ends before the file does'); }
    console.log(Object.keys(all).length, 'sounds decode'); 
    // Every name the game can ask for plays, from the files alone.
    await p.click('#b-how'); await until(p, async () => (await import('./js/samples.js')).loaded('common'));
    const res = await p.evaluate(async () => {
      const A = await import('./js/audio.js'), { race } = await import('./js/race/sounds.js'), { rally } = await import('./js/rally/sounds.js'), { golf } = await import('./js/golf/sounds.js'), { box } = await import('./js/box/sounds.js'), { yule } = await import('./js/yule/sounds.js'), { curl } = await import('./js/curl/sounds.js'), { ice } = await import('./js/ice/sounds.js'), { drop } = await import('./js/drop/sounds.js'), { bomb } = await import('./js/bomb/sounds.js'), { sled } = await import('./js/sled/sounds.js'), { stack } = await import('./js/stack/sounds.js'), { snow } = await import('./js/snow/sounds.js'), { WEAPONS } = await import('./js/weapons.js'), { loaded } = await import('./js/samples.js'), silent = [], wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.__game.game.events = () => {}; A.sound.quiet = false; A.pack('tanks'); // the battle behind the menu holds its breath
      const get = async (f) => { for (let k = 0; k < 100 && !loaded(f); k++) await wait(50); }; await get('tanks'); const go = async (what, f) => { for (let k = 0; ; k++) { window.heard.length = 0; await wait(60 + k * 200); f(); if (window.heard.length && !window.heard.some((h) => h.simple)) return; if (k === 4) return silent.push(what); } }; /* the same sound twice in a row is held back, and a slow machine cannot tell time */
      for (const n in A.sfx) await go('sfx.' + n, () => (n === 'boom' ? A.sfx.boom(4) : n === 'talk' ? A.sfx.talk('Hello there!', 0.4) : n === 'drum' ? A.sfx.drum(1.4) : A.sfx[n]())); for (const n in WEAPONS) { await go('fire ' + n, () => A.sfx.fire(n, WEAPONS[n])); if (WEAPONS[n].r) await go('boom ' + n, () => A.sfx.boom(WEAPONS[n].r, n)); }
      A.pack('race'); await get('race'); for (const n in race) await go('race.' + n, () => race[n](n === 'spark' ? true : n === 'ouch' ? 'pudding' : 0.5)); A.packToo('rally'); await get('rally'); for (const n in rally) await go('rally.' + n, () => rally[n](n === 'cane' ? 3 : 1)); A.pack('golf'); await get('golf'); for (const n in golf) await go('golf.' + n, () => golf[n](n === 'rolling' ? 6 : 0.6)); A.pack('box'); await get('box'); for (const n in box) await go('box.' + n, () => box[n](1)); A.pack('yule'); await get('yule'); for (const n in yule) await go('yule.' + n, () => yule[n](1)); A.pack('curl'); await get('curl'); for (const n in curl) await go('curl.' + n, () => curl[n](n === 'cheer' ? 0.5 : 1)); A.pack('ice'); await get('ice'); for (const n in ice) await go('ice.' + n, () => ice[n](1)); A.pack('drop'); await get('drop'); for (const n in drop) await go('drop.' + n, () => drop[n](1, 3)); A.pack('bomb'); await get('bomb'); for (const n in bomb) await go('bomb.' + n, () => bomb[n](1, 4)); A.pack('sled'); await get('sled'); for (const n in sled) await go('sled.' + n, () => sled[n](n === 'slide' ? 0.6 : 1)); A.pack('stack'); await get('stack'); for (const n in stack) await go('stack.' + n, () => stack[n](1, 6)); A.pack('snow'); await get('snow'); const here = () => ['common', 'tanks', 'race', 'golf', 'box', 'yule', 'curl', 'ice', 'drop', 'sled', 'stack', 'snow', 'fort', 'orchestra'].filter(loaded), kept = here(); /* the giant's sounds are a file of their own, for who storms his fort */ A.packToo('fort'); await get('fort'); for (const n in snow) await go('snow.' + n, () => snow[n](1)); return { silent, kept, fort: here() };
    }); assert.equal(res.silent.join(', '), '', 'these have no sound of their own'); assert.deepEqual(res.kept, ['common', 'snow'], 'only what this game needs stays in memory'); assert.deepEqual(res.fort, ['common', 'snow', 'fort'], 'and the giant only when he plays along');
  },
  async games(b) {
    if (rest.length) return some(b, rest);
    const p = await open(b); await measure(p); await p.fill('#home-me input', 'Arthur'); await p.click('#b-solo'); await p.waitForSelector('#lobby:not([hidden])'); await p.check('#l-music'); await until(p, async () => (await import('./js/samples.js')).loaded('orchestra')); await heard(p); await p.waitForTimeout(2500);
    const m = await heard(p); assert.ok(m.some((n) => /^(celesta|harp|strings)\d/.test(n)), 'music in the lobby: ' + m); assert.ok(!m.some((n) => /boom|fire/.test(n)), 'the battle behind the menu is silent');
    await heard(p); await p.click('#b-bot'); assert.ok((await heard(p)).includes('join'), 'someone joins'); await p.click('#b-start'); await until(p, () => window.__game.game.cur, null, 60000);
    // Tanks: drive with the stick, aim, fire.
    await heard(p); await p.evaluate(() => { window.__game.game.joy = [0, 1]; }); await p.waitForTimeout(900); await p.evaluate(() => { window.__game.game.joy = [0, 0]; }); assert.ok((await heard(p)).includes('treads'), 'the tracks rattle');
    await fire(p); const s = new Set(); for (let k = 0; k < 24; k++) { await p.waitForTimeout(500); (await heard(p)).forEach((n) => s.add(n)); } console.log('tanks:', [...s].join(' '));
    assert.ok([...s].some((n) => /^fire|^shot|^launch/.test(n)) && [...s].some((n) => /^boom/.test(n)), 'shots and bangs'); assert.ok(!s.has('simple'), 'nothing simple');
    await p.click('#b-menu'); assert.ok(await p.isChecked('#m-music')); await p.uncheck('#m-music'); await p.waitForTimeout(400); await heard(p); await p.waitForTimeout(1200); assert.ok(!(await heard(p)).some((n) => /^(pluck|tuba|clarinet)\d/.test(n)), 'the music stops'); await p.uncheck('#m-sound'); await p.waitForTimeout(3500); await heard(p); await p.waitForTimeout(2500); assert.deepEqual(await heard(p), [], 'sound off is silent'); await p.check('#m-sound'); await p.click('#m-leave');
  },
  async iphone(b) {
    const p = await open(b, { old: true }); assert.equal(await p.evaluate(() => !!window.ctx), false, 'no sound before a tap'); await p.fill('#home-me input', 'Arthur'); await p.tap('#b-solo'); await p.waitForSelector('#lobby:not([hidden])'); await p.check('#l-music');
    const files = (l) => until(p, async (l) => { const S = await import('./js/samples.js'); return l.every(S.loaded); }, l); await files(['common', 'tanks', 'orchestra']); await p.waitForTimeout(1500); assert.ok(await p.evaluate(() => window.heard.splice(0).filter((h) => h.d > 20).length) > 4, 'music'); const st = () => p.evaluate(() => window.ctx.state);
    // A phone call: the sound stops. The next tap brings it back, and so does coming back to the page.
    await p.evaluate(() => window.ctx.suspend()); assert.equal(await st(), 'suspended'); await p.tap('#b-bot'); await until(p, () => window.ctx.state === 'running'); await p.waitForTimeout(1500); assert.ok(await p.evaluate(() => window.heard.splice(0).length) > 4, 'the music goes on');
    const see = (v) => p.evaluate((v) => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v); await see('hidden'); await until(p, () => window.ctx.state === 'suspended'); await see('visible'); await until(p, () => window.ctx.state === 'running');
  },
  async missing(b) {
    const p = await open(b, { missing: true }); await p.fill('#home-me input', 'Arthur'); await p.click('#b-solo'); await p.check('#l-music'); await p.waitForTimeout(1500); const n = () => p.evaluate(() => window.heard.splice(0).filter((h) => h.simple).length); assert.ok(await n() > 2, 'the old music box plays'); await p.uncheck('#l-music');
    await p.click('#b-start'); await until(p, () => window.__game.game.cur, null, 60000); await fire(p); let bangs = 0; for (let k = 0; k < 30 && bangs <= 3; k++) { await p.waitForTimeout(1000); bangs += await n(); } assert.ok(bangs > 3, 'tanks bang all the same');
    await p.click('#b-menu'); await p.click('#m-leave'); for (const name of ['Race', 'Kart race', 'Mini golf', 'Silent Fight', 'Yule Nukem']) { await p.click('#b-solo'); await p.locator('#games-row button', { has: p.locator('b', { hasText: new RegExp(`^${name}$`) }) }).click(); await n(); await p.click('#b-start'); await p.waitForTimeout(8500); assert.ok(await n() > 0, name + ' still makes sounds'); await p.click('#b-menu'); await p.click('#m-leave'); }
    assert.ok(p.asked.length < 40, `does not keep asking for what is not there: ${p.asked.length}`); assert.ok(p.asked.length > 3, 'but does try');
  },
  async render(b) {
    fs.mkdirSync(folder, { recursive: true }); const save = (name, d) => { const pcm = Buffer.from(d, 'base64'), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(3, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(352800, 28); h.writeUInt16LE(8, 32); h.writeUInt16LE(32, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40); fs.writeFileSync(`${folder}/${name}.wav`, Buffer.concat([h, pcm])); };
    const ps = await Promise.all([1, 2, 3].map(async () => { const p = await b.newPage(); await p.route('**/empty.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>tape</title>' })); await p.goto(BASE + 'empty.html'); await p.evaluate(async () => {
      // The game's own sound code, but on a tape recorder instead of a loudspeaker.
      window.tape = async (secs, plan) => {
        const c = new OfflineAudioContext(2, Math.ceil(secs * 44100), 44100); Object.defineProperty(c, 'state', { value: 'running' }); await plan(c); const out = await c.startRendering(), f = new Float32Array(out.length * 2), l = out.getChannelData(0), r = out.getChannelData(1); for (let i = 0; i < l.length; i++) { f[i * 2] = l[i]; f[i * 2 + 1] = r[i]; }
        const u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s);
      };
      const S = await import('./js/samples.js'); const c = new OfflineAudioContext(1, 1, 44100); for (const f of ['common', 'tanks', 'race', 'golf', 'orchestra']) S.load(c, f); while (!['common', 'tanks', 'race', 'golf', 'orchestra'].every(S.loaded)) await new Promise((r) => setTimeout(r, 50));
    }); return p; }));
    const list = await ps[0].evaluate(async () => { const { SETS } = await import('./js/music.js'); return [...new Map(Object.entries(SETS).flatMap(([m, l]) => l.map((x) => [x.join('-'), [m, x]])))].map(([n, [m, x]]) => [n, m, x]); });
    const jobs = list.map(([name, mood, x]) => async (p) => save(`music-${name}`, await p.evaluate(async ([mood, x]) => {
      const { compose } = await import('./js/music.js'), { mixer, LOUD } = await import('./js/audio.js'), q = compose(x); return window.tape(q.beats.length * q.beat + 1.5, async (c) => { const M = mixer(c); M.musicOut.gain.value = LOUD[mood] || LOUD.game; const hall = compose.stage(c, M.musicOut); let t = 0.05, k = 0;
        const ahead = (to) => { while (k < q.beats.length && t < to) { for (const n of q.beats[k]) compose.note(c, hall, n, t + n.at * q.beat, q.beat); t += q.beat; k++; } }; ahead(3); for (let s = 2; s < q.beats.length * q.beat; s += 2) c.suspend(s).then(() => { ahead(s + 3); c.resume(); }); });
    }, [mood, x])));
    // Busy moments, by the game's own calls. AudioContext is swapped for the tape recorder in a page of its own each time.
    const scenes = { 'fight-few': [[0.2, 'fire', 'snowball'], [1.4, 'boom', 3.4, 'snowball'], [2.6, 'fire', 'cracker'], [4, 'boom', 8.5, 'cracker'], [6, 'fire', 'gatling'], ...Array.from({ length: 24 }, (_, k) => [6 + k * 0.066, 'pop']), ...Array.from({ length: 24 }, (_, k) => [7 + k * 0.066, 'boom', 1.8, 'gatling'])],
      'fight-all': [...Array.from({ length: 8 }, (_, k) => [0.2 + k * 0.06, 'fire', ['snowball', 'rocket', 'cracker', 'train', 'bauble', 'geese', 'silent', 'gatling'][k]]), ...Array.from({ length: 40 }, (_, k) => [2 + k * 0.05, 'boom', 4.8, 'boulder']), [4.5, 'boom', 16, 'silent'], [4.55, 'boom', 8.5, 'cracker'], [4.6, 'boom', 11, 'cracker'], [4.6, 'crack'], [4.7, 'ko'], [4.75, 'bell']],
      'menus-and-ends': [[0.1, 'tap'], [0.6, 'lock'], [1.4, 'turn'], [2.8, 'tick'], [3.2, 'join'], [4.5, 'drum', 2.6], [7.1, 'tada'], [9.5, 'fanfare'], [17, 'win'], [21, 'ko']] };
    for (const [name, l] of Object.entries(scenes)) jobs.push(async (p) => save(name, await p.evaluate(async ([l]) => { const A = await import('./js/audio.js?tape=' + Math.random()), { WEAPONS } = await import('./js/weapons.js'); return window.tape(l.at(-1)[0] + 5, async (c) => { const AC = window.AudioContext; window.AudioContext = function () { return c; }; A.sound.quiet = false; A.unlock(); window.AudioContext = AC; for (const [t, n, ...a] of l) c.suspend(t).then(() => { A.sfx[n](...(n === 'fire' ? [a[0], WEAPONS[a[0]]] : a)); c.resume(); }); }); }, [l.filter((e, k) => k === 0 || Math.floor(e[0] * 344.5) !== Math.floor(l[k - 1][0] * 344.5))])));
    await Promise.all(ps.map(async (p) => { while (jobs.length) await jobs.shift()(p); }));
    console.log('written to', folder);
  },
};
test(parts[part], ['--autoplay-policy=user-gesture-required']);
