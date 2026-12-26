// Computers without a graphics chip draw slowly, and a slow one would get round to nothing else. This keeps drawing
// to a fixed share of the time, so that the game itself keeps its pace. Use: await page.addInitScript(light(0.07, 1000))
// for one of several devices (at most one picture a second), or light(0.4) for a device that is alone.
module.exports = (share, gap = 0) => `(${function (share, gap) {
  const dot = new Uint8Array(4), now = () => performance.now();
  setInterval(() => {
    const v = window.__game && window.__game.view; if (!v || !v.draw || v.__light) return;
    v.__light = true; /* a name that no game uses itself: with "light", Bauble Bombers was left out */ const draw = v.draw.bind(v), gl = v.r.getContext(); let next = 0;
    v.draw = () => { const t = now(); const first = (window.__game.game || {}).fresh; if (t < next && !(Number.isInteger(first) && first)) return; /* a race that waits for its first pictures gets them, or the slowest one falls in the countdown */ draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot); /* waits until it is really done */ next = now() + Math.max(gap, (now() - t) * (1 / share - 1)); };
  }, 50);
}})(${share}, ${gap});`;
