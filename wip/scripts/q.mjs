import { mountain, newRound, step, thumb, TPS } from '../wt-sled/js/sled/sim.js';
const L = mountain('dome', 2, 3); L.gifts = []; for (const p of L.pieces) p.fall = 1e7; const S = newRound([{ x: -3, z: 0 }]); const E = thumb(1, 0);
for (let k = 1; k <= 900; k++) { step(L, S, () => (k <= 36 ? E : 0), [{ mass: 1 }], [], 0.028); if (k % 60 === 36) console.log(k, S.s[0].x.toFixed(2), S.s[0].vx.toFixed(2), S.s[0].fell); }
