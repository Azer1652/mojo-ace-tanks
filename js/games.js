// The games on offer. A game is a referee (a Room, run by the host only), a view
// (its picture) and a Play (controls and HUD on every device). To add one, write
// those three and describe it here; the lobby, the results, the Family Cup,
// reconnecting and publishing then work by themselves. Rules for a new game:
// - Its files go in js/<kind>/, its looks in css/<kind>.css. Only its view.js and
//   what that imports may touch three.js, so that the rest can be tested without a screen.
// - Its first message of a match is { t: 'start', game: kind, ... }, and for people
//   coming in halfway the same with t: 'snap'.
// - Its settings live next to everyone else's in room.set, so give them names of their own.
import { Host } from './host.js';
import { Game } from './game.js';
import { View } from './view.js';
import { MAPS } from './sim.js';

export const GAMES = {
  tanks: {
    name: 'Tanks', icon: '💥', blurb: 'Drive, aim and bounce shells off the glass.',
    Referee: Host, Play: Game, View,
    need: 'Need two tanks', // on the start button while there are too few players
    boost: 'more health and stronger hits', // what 💪 does
    help: ['Longer aim line (for beginners)', 'Give them a longer aim line'], // the beginner's option: for yourself, for someone else
    teams: true, // the roster shows who is in which team
    /** Settings in the lobby: [key, label, [[value, text], ...]]. `alone`: everyone is on this device. */
    options: (set, alone) => [
      ['mode', 'Goal', [['party', 'Most points'], ['last', 'Last one standing'], ['royale', 'Battle royale']]],
      !alone && ['turns', 'Firing', [[false, 'All at once'], [true, 'Take turns']]],
      set.mode === 'party' && ['rounds', 'Rounds', [[5, '5'], [8, '8'], [12, '12']]],
      !alone && ['secs', 'Time to aim (half that to drive)', [[20, '20s'], [30, '30s'], [45, '45s'], [0, 'No limit']]],
      ['teams', 'Teams', [[false, 'Everyone for themselves'], [true, 'Santas v Elves']]],
      ['crackers', 'Christmas crackers (a joke and a surprise rule)', [[true, 'Every few rounds'], [false, 'Off']]],
      ['map', 'Globe', [['random', 'Surprise'], ...Object.entries(MAPS)]],
    ],
  },
};
