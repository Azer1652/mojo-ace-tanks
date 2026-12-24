// What you carry in Yule Nukem, and what lies on the floor.
// Weapons: wait     ms between two shots                hurt   what one hit does to a toy (a wind-up soldier starts with 45)
//          n        how many bits fly out at once       spread how far they fan out, in radians
//          uses     what it eats (nothing: it never runs out)
//          blast    [metres, hurt] when it bursts       speed  metres a second (nothing: it is there at once)
export const ARMS = {
  snow: { name: 'Snowball gun', icon: '❄️', wait: 330, hurt: 15, n: 1, spread: 0.012, far: 60 },
  cane: { name: 'Candy cane shotgun', icon: '🍭', wait: 950, hurt: 11, n: 9, spread: 0.1, far: 30, uses: 'canes' },
  pud: { name: 'Pudding launcher', icon: '🍮', wait: 1050, hurt: 40, n: 1, spread: 0, far: 60, uses: 'puds', speed: 17, blast: [3.4, 105] },
};
export const ORDER = Object.keys(ARMS);
export const ICE = { wait: 150, hurt: 18 }; // the snowball gun while the ice balls last
export const MOST = { hp: 100, wool: 100, ice: 150, canes: 40, puds: 16 };

/** Things on the floor. Everybody finds their own, so nobody has to be quick. give: added to what you have. arm: a weapon. */
export const GOODS = {
  m: { name: 'Mince pie', icon: '🥧', give: { hp: 20 } },
  h: { name: 'Hot chocolate', icon: '☕', give: { hp: 60 } },
  w: { name: 'Woolly jumper', icon: '🧶', give: { wool: 60 } },
  a: { name: 'Ice balls', icon: '🧊', give: { ice: 45 } },
  c: { name: 'Candy canes', icon: '🍭', give: { canes: 8 } },
  p: { name: 'Puddings', icon: '🍮', give: { puds: 4 } },
  S: { name: 'Candy cane shotgun', icon: '🍭', give: { canes: 10 }, arm: 'cane' },
  L: { name: 'Pudding launcher', icon: '🍮', give: { puds: 6 }, arm: 'pud' },
  K: { name: 'The golden bauble', icon: '🟡', key: true },
  $: { name: 'A present', icon: '🎁', points: 50 },
};
/** Is there any use in picking this up? */
export const wants = (h, kind) => { const g = GOODS[kind]; return !g.give || (g.arm && !h.have[g.arm]) || Object.keys(g.give).some((k) => h[k] < MOST[k]); };
export function take(h, kind) { const g = GOODS[kind]; if (g.give) for (const k in g.give) h[k] = Math.min(MOST[k], h[k] + g.give[k]); if (g.arm && !h.have[g.arm]) { h.have[g.arm] = true; h.arm = g.arm; return true; } return false; }
