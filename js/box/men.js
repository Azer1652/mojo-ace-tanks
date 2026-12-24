// The boxers. They are all equally strong; only their looks and their endings differ.
// Heights and joints are in the measures of art/box.py:
//   hip   how high the hips are            neck  where the head sits on the body
//   sh    the shoulders [out, up]          arm   length of [upper arm, forearm]
//   eyes  [up, forward, size]              mouth the same, or none for who has one of his own
//   lid   the colour of the eyelids        thick how thick they are when they lie on their back
export const MEN = {
  santa: { name: 'Santa', icon: '🎅', nick: 'The Midnight Belly', brag: 'He knows if you have been naughty.', hip: 0.82, neck: 1.2, sh: [0.6, 1.0], arm: [0.5, 0.4], eyes: [0.66, 0.46, 0.8], mouth: [0.19, 0.56, 0.75], lid: '#eab894', thick: 0.6 },
  mrs: { name: 'Mrs. Claus', icon: '🤶', nick: 'The Rolling Pin', brag: 'Four hundred years of kneading dough.', hip: 0.82, neck: 1.14, sh: [0.46, 0.98], arm: [0.48, 0.4], eyes: [0.53, 0.45, 0.72], mouth: [0.24, 0.42, 0.7], lid: '#eab894', thick: 0.5 },
  snowman: { name: 'The Snowman', icon: '⛄', nick: 'Cold Fist', brag: 'Has lost his head before. Found it again.', hip: 0.72, neck: 1.33, sh: [0.5, 1.02], arm: [0.5, 0.42], eyes: [0.58, 0.42, 0.8], mouth: [0.24, 0.42, 0.8], lid: '#dfeaf5', thick: 0.7, hops: true },
  nut: { name: 'The Nutcracker', icon: '💂', nick: 'Iron Jaw', brag: 'Do not let him bite.', hip: 0.82, neck: 1.26, sh: [0.6, 0.98], arm: [0.5, 0.4], eyes: [0.66, 0.4, 0.66], mouth: null, lid: '#e2ab86', thick: 0.42, jaw: [0.24, -0.1] },
  ginger: { name: 'The Gingerbread Man', icon: '🍪', nick: 'Tough Cookie', brag: 'Falls to pieces under pressure.', hip: 0.82, neck: 1.16, sh: [0.52, 0.94], arm: [0.44, 0.36], eyes: [0.62, 0.34, 0.86], mouth: [0.27, 0.32, 0.85], lid: '#a8632f', thick: 0.35 },
  turkey: { name: 'The Turkey', icon: '🦃', nick: 'The Angry Dinner', brag: 'Has read the menu. Is not amused.', hip: 0.82, neck: 1.14, sh: [0.54, 0.86], arm: [0.48, 0.4], eyes: [0.66, 0.33, 0.7], mouth: null, lid: '#b84450', thick: 0.55 },
  deer: { name: 'The Reindeer', icon: '🦌', nick: 'Red Light', brag: 'Nobody laughs at his nose twice.', hip: 0.82, neck: 1.2, sh: [0.48, 1.0], arm: [0.5, 0.42], eyes: [0.72, 0.38, 0.78], mouth: [0.18, 0.62, 0.62], lid: '#a4693a', thick: 0.5, nose: [0.42, 0.68] },
  yeti: { name: 'The Yeti', icon: '👹', nick: 'Fluffy', brag: 'Terribly cuddly. Mostly terribly.', hip: 0.82, neck: 1.24, sh: [0.62, 1.04], arm: [0.5, 0.38], eyes: [0.6, 0.52, 0.72], mouth: [0.3, 0.54, 0.78], lid: '#6b92cc', thick: 0.62 },
};
