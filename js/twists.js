// Christmas crackers: every few rounds one is pulled. Inside are a joke and a
// surprise rule that lasts for that round. js/sim.js applies the rules.

/** Pulled at the start of rounds 2, 5, 8 and so on. */
export const crackerRound = (round) => round % 3 === 2;
/** Milliseconds on every screen: wait for the last hit, then pull, joke, answer, rule, done. */
export const CRACKER = { wait: 1500, snap: 900, answer: 3500, rule: 5300, end: 9000 };

// `now` rules happen at once; the others last the whole round.
export const TWISTS = {
  moon: { icon: '🌙', name: 'Moon gravity', desc: 'Everything flies much further. Go easy on the power.' },
  double: { icon: '💥', name: 'Double damage', desc: 'Every hit hurts twice as much.' },
  gale: { icon: '🌬️', name: 'Howling gale', desc: 'The wind is stronger than ever. Lean into it.' },
  icy: { icon: '⛸️', name: 'Slippery island', desc: 'Every hit sends tanks flying.' },
  wide: { icon: '🧨', name: 'Extra gunpowder', desc: 'Every explosion is half as big again.' },
  shields: { icon: '🛡️', name: 'Shields for everyone', desc: 'Every tank gets a 40 point shield.', now: true },
  overkill: { icon: '🎁', name: 'Overkill for everyone', desc: 'Every tank gets a red overkill card. Good luck.', now: true },
  gifts: { icon: '🎀', name: 'It\'s raining gifts', desc: 'Four extra gifts land on the island. Go, go, go!', now: true },
  parcel: { icon: '🔄', name: 'Pass the parcel', desc: 'Everyone hands all their cards to the next player.', now: true },
  cocoa: { icon: '☕', name: 'Cocoa for everyone', desc: 'Every tank is back to full health.', now: true },
};

export const JOKES = [
  ['What do snowmen eat for breakfast?', 'Snowflakes.'],
  ['What do you get if you cross a snowman with a vampire?', 'Frostbite.'],
  ['Why did nobody bid for Rudolph and Blitzen?', 'They were two deer.'],
  ['What do elves learn at school?', 'The elf-abet.'],
  ['Why was the snowman looking through the carrots?', 'He was picking his nose.'],
  ['How does Good King Wenceslas like his pizza?', 'Deep pan, crisp and even.'],
  ['Who hides in the bakery at Christmas?', 'A mince spy.'],
  ['What goes "Oh! Oh! Oh!"?', 'Santa walking backwards.'],
  ['Why are Christmas trees so bad at knitting?', 'They keep dropping their needles.'],
  ['What did the stamp say to the Christmas card?', 'Stick with me and we\'ll go places.'],
  ['What do you call an elf who sings?', 'A wrapper.'],
  ['Why did the turkey join the band?', 'It already had the drumsticks.'],
  ['What is the best thing to put into a Christmas cake?', 'Your teeth.'],
  ['How do snowmen get around?', 'By icicle.'],
  ['What did Adam say the day before Christmas?', 'It\'s Christmas, Eve!'],
  ['Why does Santa have three gardens?', 'So he can hoe, hoe, hoe.'],
  ['What do you get if you cross a bell with a skunk?', 'Jingle smells.'],
  ['What falls at the North Pole but never gets hurt?', 'Snow.'],
  ['What do monkeys sing at Christmas?', 'Jungle Bells.'],
  ['What does a tank wear to a Christmas party?', 'A turret-neck.'],
  ['How do you find a tank in the snow?', 'Easy. It leaves tracks.'],
  ['What do you call a snowman in July?', 'A puddle.'],
  ['Why did the gingerbread man go to the doctor?', 'He was feeling crumby.'],
  ['What is a snowman\'s favourite lunch?', 'An iceberger.'],
  ['How much did Santa pay for his sleigh?', 'Nothing. It was on the house.'],
  ['What did one snowman say to the other?', 'Can you smell carrots?'],
  ['What do reindeer hang on their Christmas tree?', 'Horn-aments.'],
  ['Which side of a turkey has the most feathers?', 'The outside.'],
  ['What do you call Santa when he stops moving?', 'Santa Pause.'],
  ['What do fish sing at Christmas?', 'Christmas corals.'],
  ['Why is it always so cold at Christmas?', 'Because it\'s Decembrrr.'],
  ['What happened to the man who stole an advent calendar?', 'He got 25 days.'],
  ['What is every parent\'s favourite carol?', 'Silent Night.'],
  ['Why did the tank go to bed early?', 'It was completely shelled out.'],
];
