// The host's phone stands still just as a race starts, and after that only gets a moment now and then.
// The other phone has to find its way back. Run a PeerServer on 9000, then: node tests/net.e2e.cjs [freeze ms] [block ms]
const { room, test } = require('./kit.cjs'), [freeze = 20000, block = 4000] = process.argv.slice(2).map(Number);
test(async (b) => {
  const [host, guest] = await room(b, ['Host', 'Ann'], { size: [320, 568] });
  await host.locator('#games-row button', { has: host.locator('b', { hasText: /^Race$/ }) }).click(); await guest.waitForTimeout(500);
  host.evaluate(([freeze, block]) => {
    const stall = (ms) => { const end = performance.now() + ms; while (performance.now() < end); }, till = performance.now() + freeze + 80000;
    stall(freeze); document.getElementById('b-start').click(); (function again() { if (!block || performance.now() > till) return; stall(block); setTimeout(again, 60); })();
  }, [freeze, block]).catch(() => {});
  const t = Date.now(), secs = () => ((Date.now() - t) / 1000).toFixed(1);
  await guest.waitForSelector('#link:not([hidden])', { timeout: 30000 }); console.log('ok the guest notices after', secs(), 's');
  await guest.waitForSelector('#link', { state: 'hidden', timeout: 90000 }); console.log('ok connected again after', secs(), 's');
  await guest.waitForFunction(() => { const g = window.__game.game; return document.body.dataset.game === 'race' && !g.demo && g.S; }, null, { timeout: 60000 }); console.log('ok in the race after', secs(), 's');
});
