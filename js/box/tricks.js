// The dirty tricks. Everybody has one in their pocket; a new one comes a while after it is used.
//   hurt    how much it hurts (a fighter starts with 1000)       stun     ticks before they can do something again
//   act     what it does to them: trip (on the floor for a moment) or tied (tap to get loose)
//   blind   ticks in which half of their punches miss            sneeze   ticks in which they cannot block, for sneezing
//   loaded  your own next punches that hit twice as hard, right through a guard
export const TRICKS = {
  cane: { name: 'Candy cane', icon: '🍭', does: 'hooks their legs from under them', hurt: 120, act: 'trip' },
  poke: { name: 'Eye poke', icon: '👁️', does: 'makes them miss half their punches for a while', hurt: 50, blind: 260 },
  rock: { name: 'Rocky snowball', icon: '⛄', does: 'is a snowball. With a rock in it', hurt: 190, stun: 30 },
  tinsel: { name: 'Tinsel', icon: '🎀', does: 'ties them up until they wriggle loose', hurt: 30, act: 'tied' },
  pepper: { name: 'Pepper', icon: '🌶️', does: 'makes them sneeze, and nobody can block while sneezing', hurt: 30, sneeze: 330 },
  pudding: { name: 'Loaded glove', icon: '🍮', does: 'hides a pudding in your glove: three punches hit twice as hard, right through a guard', loaded: 3 },
  wedgie: { name: 'Wedgie', icon: '🩲', does: 'pulls their pants over their head', hurt: 100, stun: 44, blind: 110 },
  lights: { name: 'Fairy lights', icon: '💡', does: 'plugs them into the Christmas tree', hurt: 160, stun: 46 },
};
export const KEYS = Object.keys(TRICKS);
