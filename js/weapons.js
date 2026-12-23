// Every weapon in the game. Pure data: the simulation (sim.js) reads `kind`,
// the view reads `color`/`size`, the UI reads `name`/`icon`/`desc`.
//
// r = blast radius, dmg = damage at the centre, n = shells per shot,
// g = gravity multiplier, wind = wind multiplier, tier 1..3 = common..rare.
export const WEAPONS = {
  snowball: { name: 'Snowball', icon: '⚪', desc: 'Never runs out.', kind: 'shell', r: 3.4, dmg: 32, color: 0xffffff, size: 0.55, tier: 0 },
  bauble: { name: 'Big Bauble', icon: '🔴', desc: 'A bigger, shinier bang.', kind: 'shell', r: 5, dmg: 46, color: 0xe23b32, size: 0.8, tier: 1 },
  canes: { name: 'Candy Canes', icon: '🍬', desc: 'Three shots in a fan.', kind: 'shell', n: 3, fan: 5, r: 3, dmg: 24, color: 0xff8d8d, size: 0.45, tier: 1 },
  buckshot: { name: 'Star Shower', icon: '✨', desc: 'Eight sparks at once. Best up close.', kind: 'shell', n: 8, scatter: 0.11, r: 1.9, dmg: 13, color: 0xffd766, size: 0.35, tier: 1 },
  rocket: { name: 'Firework', icon: '🎆', desc: 'Flies nearly straight. Ignores most wind.', kind: 'shell', g: 0.2, wind: 0.2, r: 3.6, dmg: 36, color: 0xff6ad5, size: 0.5, tier: 1 },
  log: { name: 'Yule Log', icon: '🪵', desc: 'Lands, then rolls downhill until it hits someone.', kind: 'roller', r: 4.2, dmg: 44, color: 0x8a5a34, size: 0.75, tier: 1 },
  sprout: { name: 'Bouncing Sprout', icon: '🥬', desc: 'Pops every time it bounces. Four pops.', kind: 'bouncer', bounces: 4, r: 3, dmg: 22, color: 0x7ccf4e, size: 0.6, tier: 1 },
  mound: { name: 'Snow Mountain', icon: '🏔️', desc: 'Raises a hill where it lands. Build cover or bury a view.', kind: 'mound', r: 7, dmg: 8, color: 0xdff4ff, size: 0.8, tier: 1 },
  cocoa: { name: 'Hot Cocoa', icon: '☕', desc: 'Skip your shot and get 40 health back.', kind: 'heal', heal: 40, color: 0xb06b3a, size: 0.5, tier: 1 },
  pudding: { name: 'Pudding Cluster', icon: '🍮', desc: 'Bursts into seven at the top of its arc.', kind: 'cluster', n: 7, sub: 'berry', r: 3, dmg: 24, color: 0x6b3b22, size: 0.8, tier: 2 },
  drill: { name: 'Icicle Drill', icon: '🧊', desc: 'Tunnels through hills, then blows from inside.', kind: 'digger', r: 5.2, dmg: 48, color: 0x8fe0ff, size: 0.55, tier: 2 },
  robin: { name: 'Homing Robin', icon: '🐦', desc: 'Swoops at the nearest rival on the way down.', kind: 'homing', r: 3.2, dmg: 36, color: 0xff7043, size: 0.55, tier: 2 },
  ornament: { name: 'Glass Pinger', icon: '🔮', desc: 'Bounce it off the globe: +18 damage per bounce.', kind: 'shell', maxGlass: 5, glassDmg: 18, r: 4, dmg: 30, color: 0xb98cff, size: 0.65, tier: 2 },
  chimney: { name: 'Chimney Hop', icon: '🎩', desc: 'You teleport to wherever it lands.', kind: 'teleport', r: 4, dmg: 20, color: 0x44405c, size: 0.6, tier: 2 },
  vortex: { name: 'Polar Vortex', icon: '🌀', desc: 'Sucks tanks in, then bursts.', kind: 'vortex', r: 5.4, dmg: 42, color: 0x5cc8ff, size: 0.6, tier: 2 },
  sleigh: { name: 'Sleigh Drop', icon: '🛷', desc: 'Marks a spot. Six presents fall on it.', kind: 'strike', n: 6, sub: 'present', r: 0, dmg: 0, color: 0xff3b3b, size: 0.4, tier: 3 },
  cracker: { name: 'Mega Cracker', icon: '🧨', desc: 'The big one. Stand well back.', kind: 'shell', r: 8.5, dmg: 70, color: 0xffb52e, size: 1, tier: 3 },
  // Fragments, never dealt as cards.
  berry: { name: 'Pudding Cluster', kind: 'shell', r: 2.7, dmg: 19, color: 0xd8232a, size: 0.4, tier: -1 },
  present: { name: 'Sleigh Drop', kind: 'shell', wind: 0.3, r: 3.6, dmg: 25, color: 0x35b36b, size: 0.7, tier: -1 },
};

const byTier = (t) => Object.keys(WEAPONS).filter((k) => WEAPONS[k].tier === t);
export const TIERS = [null, byTier(1), byTier(2), byTier(3)];
