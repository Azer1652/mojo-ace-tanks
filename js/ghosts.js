// The Ghosts of Christmas Past: what knocked-out players can get up to when
// they are out for good. js/sim.js applies it once everyone has parked and
// before anyone aims, so nobody's aim is spoiled.

export const HAUNTS = {
  snow: { icon: '☃️', name: 'Snowball', ask: 'Who gets the snowball?', done: (n) => `Snowball for ${n}`, rivals: true },
  gift: { icon: '🎁', name: 'Drop a gift', ask: 'Who gets a gift next to them?', done: (n) => `A gift for ${n}` },
  wind: { icon: '🌬️', name: 'Stir the wind', done: () => 'Stirring the wind' },
};
export const SNOWBALL = 5; // damage: never enough to knock anyone out
export const PELT_MAX = 3; // snowballs that hurt the same tank in one round

/** Groups mischief by victim into at most three short scenes. */
export function scenes(list) {
  const by = new Map();
  for (const h of list) { const k = h.k === 'wind' ? 'wind' : h.to; by.set(k, [...(by.get(k) || []), h]); }
  const all = [...by.values()];
  return all.length > 3 ? [all[0], all[1], all.slice(2).flat()] : all;
}
/** Seconds. The referee waits this long before aiming starts. */
export const SCENE = { lead: 0.5, hit: 0.6, each: 1.7, tail: 0.8 };
export const hauntSecs = (list) => (list.length ? SCENE.lead + scenes(list).length * SCENE.each + SCENE.tail : 0);
