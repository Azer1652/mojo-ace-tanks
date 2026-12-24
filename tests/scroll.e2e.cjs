// One finger has to scroll every screen that is longer than the phone, upright and sideways.
// Needs the static server on 8123. Run: node tests/scroll.e2e.cjs [360,640|740,360]
const { assert, BASE, test, phone, swipe: finger } = require('./kit.cjs');
const stuck = [];
test(async (b) => {
  for (const [w, h] of process.argv[2] ? [process.argv[2].split(',').map(Number)] : [[360, 640], [740, 360]]) { const p = await phone(b, { size: [w, h], name: w + '' });
    const swipe = async (what, sel) => { const at = () => p.evaluate((sel) => { const e = sel ? document.querySelector(sel) : document.scrollingElement; return [Math.round(e.scrollTop), e.scrollHeight - e.clientHeight]; }, sel); const [a, room] = await at(); if (room < 5) return console.log(w, what, 'fits, nothing to scroll');
      const d = Math.round(h * 0.45); await finger(p, [w / 2, h * 0.75], [w / 2, h * 0.75 - d]); await p.waitForTimeout(400); const [z] = await at(); console.log(w, what, `room ${room}, one finger moved it ${z - a}`, z - a > Math.min(room, d) * 0.5 ? 'ok' : (stuck.push(`${what} (${w} wide)`), 'STUCK')); };
    await p.goto(BASE + 'check.html'); await p.waitForSelector('#list li'); await swipe('check page'); await p.goto(BASE); await p.fill('#home-me input', 'Ann'); await swipe('home', '#home'); await p.click('#b-how'); await p.waitForTimeout(300); await swipe('how to play', '#how'); await p.evaluate(() => { document.getElementById('how').hidden = true; });
    await p.click('#b-solo'); await p.waitForTimeout(400); for (const n of ['Tanks', 'Mini golf']) { await p.locator('#games-row button', { has: p.locator('b', { hasText: new RegExp(`^${n}$`) }) }).click(); await p.waitForTimeout(200); await swipe('lobby ' + n, '#lobby'); } await p.click('#b-start'); await p.waitForTimeout(1500); await p.click('#b-menu'); await p.waitForTimeout(300); await swipe('menu', '#menu'); await p.context().close(); }
  assert.deepEqual(stuck, [], 'these do not scroll with one finger');
});
