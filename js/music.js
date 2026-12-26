// The music: traditional carols, arranged here and played live, note by note, by the little orchestra
// in sounds/orchestra.mp3. Nothing loops, so nothing clicks, and it can speed up for the last lap.
// The tunes are all old enough to belong to everybody. The arrangements are ours.
import { strike, names } from './samples.js';

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'Bb4' → 70 */
const key = (s) => { const m = /^([A-G])([#b]?)(\d?)$/.exec(s); if (!m) throw new Error('no such note: ' + s); return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] ? -1 : 0) + (m[3] === '' ? 0 : 12 * (+m[3] + 1)); };
/** Bars of 'G4:1.5 A4:.5 G4', R for a rest and one beat if nothing is said. → bars of [note or 0, beats] */
const tune = (s) => s.split('|').map((b) => b.trim().split(/\s+/).map((t) => { const [n, l] = t.split(':'); return [n === 'R' ? 0 : key(n), l ? +l : 1]; }));
/** Bars of chords, 'Am:2 D:1', or 'C G' for half a bar each. → bars of [root, minor?, beats] */
const chords = (s, time) => s.split('|').map((b) => { const l = b.trim().split(/\s+/); return l.map((t) => { const [n, d] = t.split(':'), low = n.endsWith('m'); return [key(low ? n.slice(0, -1) : n), low, d ? +d : time / l.length]; }); });
const twice = (s) => s + '|' + s;

const DECK = 'G5:1.5 F5:.5 E5 D5|C5 D5 E5 C5|D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5|C5 B4 C5:2', KING = 'G4 G4 G4 A4|G4 G4 D4:2|E4 D4 E4 F#4|G4:2 G4:2', TREE = 'F4:.75 F4:.25 F4:1.5 G4:.5|A4:.75 A4:.25 A4:1.5 A4:.5|G4:.5 A4:.5 Bb4 E4|G4 F4 R:.5', DING = 'C5 C5 D5:.5 C5:.5 B4:.5 A4:.5|G4:3 G4|A4 C5 C5 B4|C5:2 C5:2';
const ANGEL = 'A4 A4 A4 C5|C5:1.5 Bb4:.5 A4:2|A4 G4 A4 C5|A4:1.5 G4:.5 F4:2', GLORIA = 'C5:2 D5:.5 C5:.5 Bb4:.5 A4:.5|Bb4:2 C5:.5 Bb4:.5 A4:.5 G4:.5|A4:2 Bb4:.5 A4:.5 G4:.5 F4:.5|G4:1.5 C4:.5 C4:2|F4 G4 A4 Bb4';
/** time: beats in a bar. up: the notes before the first bar, taken from the end of the last one. */
export const SONGS = {
  silent: { time: 3, tune: `${twice('G4:1.5 A4:.5 G4|E4:3')}|D5:2 D5|B4:3|C5:2 C5|G4:3|${twice('A4:2 A4|C5:1.5 B4:.5 A4|G4:1.5 A4:.5 G4|E4:3')}|D5:2 D5|F5:1.5 D5:.5 B4|C5:3|E5:3|C5:1.5 G4:.5 E4|G4:1.5 F4:.5 D4|C4:3|C4:3`, chords: 'C|C|C|C|G|G|C|C|F|F|C|C|F|F|C|C|G|G|C|C|C|G|C|C' },
  tree: { time: 3, up: 'C4:.5', tune: `${TREE} C4:.5|${TREE} C5:.5|C5:.5 A4:.5 D5:1.5 C5:.5|C5:.75 Bb4:.25 Bb4:1.5 Bb4:.5|Bb4:.5 G4:.5 C5:1.5 Bb4:.5|Bb4:.75 A4:.25 A4 R:.5 C4:.5|${TREE}`, chords: `${twice('F|F|Gm:2 C:1|C:1 F:2')}|F:1 Bb:2|Gm|C|F|F|F|Gm:2 C:1|C:1 F:2` },
  angels: { time: 4, tune: `${twice(ANGEL)}|${GLORIA}|A4:2 G4:2|${GLORIA}|A4:2 G4:2|F4:4`, chords: `${twice('F|F|F|C F')}|F Dm|Gm C|F Bb|C|F Bb|F C|F Dm|Gm C|F Bb|C|F Bb|F C|F` },
  deck: { time: 4, tune: `${twice(DECK)}|D5:1.5 E5:.5 F5 D5|E5:1.5 F5:.5 G5 D5|E5:.5 F#5:.5 G5 A5:.5 B5:.5 C6|B5 A5 G5:2|G5:1.5 F5:.5 E5 D5|C5 D5 E5 C5|A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5|E5 D5 C5:2`, chords: `${twice('C|C|G C|G C')}|G|C G|C D|G|C|C|F C|G C` },
  king: { time: 4, tune: `${twice(KING)}|D5 C5 B4 A4|B4 A4 G4:2|E4 D4 E4 F#4|G4:2 G4:2|D4 D4 E4 F#4|G4 G4 A4:2|D5 C5 B4 A4|G4:2 C5:2|G4:4`, chords: `${twice('G|G|C D|G')}|G D|G|C D|G|D|G D|G D|Em C|G` },
  rest: { time: 4, up: 'E4', tune: 'E4 B4 B4 A4|G4 F#4 E4 D4|E4 F#4 G4 A4|B4:3 E4|E4 B4 B4 A4|G4 F#4 E4 D4|E4 F#4 G4 A4|B4:3 B4|C5 A4 B4 C5|D5 E5 B4 A4|G4 E4 F#4 G4|A4:2 G4 A4|B4:2 C5 B4|B4 A4 G4 F#4|E4:2 G4:.5 F#4:.5 E4|A4:2 G4 A4|B4 C5 D5 E5|B4 A4 G4 F#4|E4:3', chords: `${twice('Em|Em Bm|C Am|B')}|Am|G|Em|D|G|Em B|Em|D|G|Em B|Em` },
  jingle: { time: 4, tune: 'G4 E5 D5 C5|G4:3 G4:.5 G4:.5|G4 E5 D5 C5|A4:4|A4 F5 E5 D5|B4:4|G5 G5 F5 D5|E5:4|G4 E5 D5 C5|G4:4|G4 E5 D5 C5|A4:3 A4|A4 F5 E5 D5|G5 G5 G5 G5|A5 G5 F5 D5|C5:2 G5:2|E5 E5 E5:2|E5 E5 E5:2|E5 G5 C5:1.5 D5:.5|E5:4|F5 F5 F5:1.5 F5:.5|F5 E5 E5 E5:.5 E5:.5|E5 D5 D5 E5|D5:2 G5:2|E5 E5 E5:2|E5 E5 E5:2|E5 G5 C5:1.5 D5:.5|E5:4|F5 F5 F5:1.5 F5:.5|F5 E5 E5 E5:.5 E5:.5|G5 G5 F5 D5|C5:4', chords: 'C|C|C|F|Dm|G|G|C|C|C|C|F|Dm|G|G|C|C|C|C|C|F|C|D|G|C|C|C|C|F|C|G|C' },
  wish: { time: 3, up: 'D4', tune: 'G4 G4:.5 A4:.5 G4:.5 F#4:.5|E4 E4 E4|A4 A4:.5 B4:.5 A4:.5 G4:.5|F#4 D4 D4|B4 B4:.5 C5:.5 B4:.5 A4:.5|G4 E4 D4:.5 D4:.5|E4 A4 F#4|G4:2 D4|G4 G4 G4|F#4:2 F#4|G4 F#4 E4|D4:2 A4|B4 A4 G4|D5 D4 D4:.5 D4:.5|E4 A4 F#4|G4:2', chords: 'G|C|A|D|G|C|Am:2 D:1|G|G|D|A|D|G|G|Am:2 D:1|G' },
  ding: { time: 4, tune: `${twice(DING)}|G5:1.5 F5:.5 E5:.5 F5:.5 G5:.5 E5:.5|F5:1.5 E5:.5 D5:.5 E5:.5 F5:.5 D5:.5|E5:1.5 D5:.5 C5:.5 D5:.5 E5:.5 C5:.5|D5:1.5 C5:.5 B4:.5 C5:.5 D5:.5 B4:.5|C5:1.5 B4:.5 A4:.5 B4:.5 C5:.5 A4:.5|B4:1.5 A4:.5 G4 G4|A4 C5 C5 B4|C5:2 C5:2`, chords: `${twice('C|C|F G|C')}|C|Dm|Am|G|F|G|F G|C` },
  // The old Ukrainian new year's song: four notes, over and over, and everything around them moves.
  bells: { time: 3, tune: Array(16).fill('Bb4 A4:.5 Bb4:.5 G4').concat(Array(8).fill('D5 C5:.5 D5:.5 Bb4'), Array(8).fill('Bb4 A4:.5 Bb4:.5 G4')).join('|'), chords: 'Gm|Gm|Gm|Gm|Gm|F|Eb|D|Gm|F|Eb|D|Gm|F|Eb|D|Gm|F|Eb|Bb|Gm|F|Eb|D|Gm|F|Eb|D|Gm|D|Gm|Gm' },
};

/** What to play where: [song, style]. One after the other, and then again. */
export const SETS = {
  home: [['silent', 'calm'], ['tree', 'calm'], ['angels', 'calm']], tanks: [['deck', 'march'], ['king', 'march'], ['rest', 'march']], race: [['jingle', 'polka'], ['ding', 'polka'], ['wish', 'waltz']],
  kart: [['bells', 'chase'], ['jingle', 'polka'], ['deck', 'polka']], rally: [['bells', 'chase'], ['ding', 'polka'], ['jingle', 'polka']], golf: [['wish', 'lounge'], ['tree', 'lounge'], ['ding', 'lounge'], ['king', 'lounge']],
  box: [['bells', 'chase'], ['king', 'march'], ['jingle', 'polka'], ['rest', 'march']], yule: [['rest', 'drive'], ['bells', 'chase'], ['king', 'drive'], ['deck', 'drive']],
  curl: [['deck', 'lounge'], ['wish', 'lounge'], ['rest', 'march'], ['jingle', 'lounge']], ice: [['ding', 'polka'], ['bells', 'chase'], ['deck', 'polka'], ['wish', 'waltz']],
  drop: [['jingle', 'polka'], ['wish', 'waltz'], ['bells', 'chase'], ['ding', 'polka']],
  sled: [['ding', 'polka'], ['king', 'march'], ['bells', 'chase'], ['jingle', 'polka']],
  bomb: [['bells', 'chase'], ['deck', 'march'], ['ding', 'polka'], ['king', 'march']],
  stack: [['tree', 'lounge'], ['jingle', 'lounge'], ['wish', 'waltz'], ['deck', 'lounge']],
  snow: [['jingle', 'polka'], ['deck', 'march'], ['ding', 'polka'], ['king', 'march']],
  fort: [['king', 'drive'], ['bells', 'chase'], ['rest', 'drive']], // the giant himself
};
// Seconds per beat, how much later the second half of a beat comes, and how the tune is handed around: per pass, [instrument, keys higher, loudness].
const STYLES = {
  calm: { beat: 0.72, late: 0, lead: [[['celesta', 12, 0.46]], [['flute', 12, 0.34], ['harp', 0, 0.3]], [['clarinet', 0, 0.36], ['celesta', 12, 0.34]]] },
  march: { beat: 0.44, late: 0.03, lead: [[['pluck', 0, 0.62], ['clarinet', 0, 0.26]], [['clarinet', 0, 0.42], ['flute', 12, 0.2]], [['brass', 0, 0.42], ['bells', 12, 0.26], ['pluck', 0, 0.3]]] },
  polka: { beat: 0.29, late: 0, lead: [[['clarinet', 0, 0.42], ['bells', 12, 0.24]], [['brass', 0, 0.5], ['bells', 12, 0.3]]] },
  waltz: { beat: 0.29, late: 0, lead: [[['clarinet', 12, 0.4], ['bells', 12, 0.26]], [['brass', 0, 0.5], ['flute', 12, 0.24], ['bells', 12, 0.28]]] },
  chase: { beat: 0.31, late: 0, lead: [[['celesta', 12, 0.4], ['pluck', 0, 0.5]], [['bells', 12, 0.32], ['brass', 0, 0.42]]] },
  drive: { beat: 0.36, late: 0, lead: [[['pluck', 0, 0.5], ['clarinet', 0, 0.36]], [['brass', 0, 0.5], ['bells', 12, 0.22]]] },
  lounge: { beat: 0.56, late: 0.13, lead: [[['vibes', 0, 0.62]], [['clarinet', 0, 0.4], ['celesta', 12, 0.16]], [['flute', 12, 0.34], ['vibes', 0, 0.34]]] },
};

/** Works out every note of a piece. → { beat: seconds, beats: per beat, a list of { i: instrument, n: key, l: beats or 0 to let it ring, v: loudness, at: where in the beat } } */
export function compose([song, style]) {
  const S = SONGS[song], Y = STYLES[style], bars = tune(S.tune), harm = chords(S.chords, S.time), beats = [], T = S.time;
  const put = (i, n, at, l, v) => { const b = Math.floor(at + 1e-6), f = at - b; (beats[b] = beats[b] || []).push({ i, n, l, v, at: f > 0.45 && f < 0.55 ? f + Y.late : Math.max(0, f) }); };
  const hit = (i, at, v) => put(i, 0, at, 0, v), near = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);
  const triad = ([r, low], lo) => [r, r + (low ? 3 : 4), r + 7].map((n) => near(n, lo)).sort((a, b) => a - b), RING = { celesta: 1, bells: 1, vibes: 1, harp: 1, pluck: 1, bass: 1 };
  const intro = 2, long = bars.length; let t = 0;
  for (let q = -1; q < Y.lead.length; q++) {
    const first = q < 0, count = first ? intro : long, last = q === Y.lead.length - 1; // the first two bars are only the band
    for (let b = 0; b < count; b++, t += T) {
      const H = first ? harm[0] : harm[b], full = q + (b >= long / 2 ? 0.5 : 0), end = b === count - 1; let at = 0;
      if (!first) for (const [n, l] of bars[b]) { if (n) for (const [i, up, v] of Y.lead[q]) put(i, n + up, t + at, RING[i] ? 0 : l * 0.92, v * (at === 0 ? 1.08 : 1)); at += l; }
      if (S.up && end && !last) { let u = t + T; const l = tune(S.up)[0]; for (const [, d] of l) u -= d; if (first || at < T) for (const [n, d] of l) { for (const [i, up, v] of Y.lead[q + 1]) put(i, n + up, u, RING[i] ? 0 : d * 0.9, v * 0.9); u += d; } }
      let c = 0; for (const h of H) { band[style]({ put, hit, near, T, h, len: h[2], at: t + c, c, bar: b, full, end, fin: last && end, chord: (lo) => triad(h, lo), first }); c += h[2]; }
    }
  }
  const [r, low] = harm[long - 1][0], close = [r, r + (low ? 3 : 4), r + 7, r + 12].map((n, k) => near(n % 12, 60) + (k === 3 ? 12 : 0)); // a last chord, a breath, and on to the next
  for (const n of close) { put(style === 'calm' || style === 'lounge' ? 'harp' : 'pluck', n, t, 0, 0.4); if (style !== 'lounge') put('strings', n, t, 1.6, 0.1); } put('bells', near(r, 79), t, 0, 0.3); put('bass', near(r, 28), t, 0, 0.5); if (Y.beat < 0.5) hit('crash', t, 0.14);
  for (let b = 0; b < t + Math.max(3, Math.ceil(1.6 / Y.beat)); b++) beats[b] = beats[b] || [];
  return { name: song, style, beat: Y.beat, time: T, beats };
}
// What the others do under the tune, for one chord. c: the beat of the bar it starts on.
const band = {
  calm({ put, hit, near, h, len, at, c, full, chord, bar }) {
    for (const n of chord(55)) put('strings', n, at, len * 1.02, 0.1); put('bass', near(h[0], 31), at, 0, 0.34);
    const a = chord(48), up = [a[0], a[1], a[2], a[0] + 12, a[2], a[1], a[0] + 12, a[2]]; for (let k = 0; k < len * 2; k++) put('harp', up[(k + c * 2) % 8], at + k / 2, 0, 0.17); if (c === 0 && bar % 4 === 0 && full >= 1) hit('triangle', at, 0.05);
  },
  march({ put, hit, near, h, len, at, c, full, chord, end }) {
    const root = near(h[0], 31), fifth = near(h[0] + 7, 28);
    for (let k = 0; k < len; k++) { const b = c + k, p = at + k; if (b % 2 === 0) put('tuba', b % 4 ? fifth : root, p, 0.6, 0.5); else for (const n of chord(55)) put('pluck', n, p, 0, 0.17); hit(b % 2 ? 'rim' : 'block', p, 0.13); hit('hat', p + 0.5, 0.05); if (full >= 1) { hit('snare', p, b % 2 ? 0.13 : 0.05); if (end || b % 4 === 3) { hit('snare', p + 0.5, 0.07); hit('snare', p + 0.75, 0.06); } } }
    if (full >= 2) for (const n of chord(55)) put('strings', n, at, len * 0.95, 0.07);
  },
  polka({ put, hit, near, h, len, at, c, full, chord, end, bar, first }) {
    const root = near(h[0], 31), fifth = near(h[0] + 7, 28);
    for (let k = 0; k < len; k++) { const b = c + k, p = at + k; put(b % 2 ? 'pluck' : 'tuba', b % 2 ? chord(52)[0] : b % 4 ? fifth : root, p, 0.7, b % 2 ? 0.2 : 0.5); if (b % 2) for (const n of chord(55)) put(full >= 1 ? 'brass' : 'pluck', n, p, 0.35, full >= 1 ? 0.1 : 0.18); hit(b % 2 ? 'snare' : 'kick', p, b % 2 ? 0.16 : 0.26); hit('sleigh', p, 0.13); hit('shaker', p + 0.5, 0.06); if (end && b >= 2) hit('snare', p + 0.5, 0.12); }
    if (full >= 1) for (const n of chord(60)) put('strings', n, at, len * 0.95, 0.06); if (c === 0 && bar === 0 && !first) hit('crash', at, 0.12);
  },
  waltz({ put, hit, near, h, len, at, c, full, chord }) {
    for (let k = 0; k < len; k++) { const b = c + k, p = at + k; if (b === 0) { put('tuba', near(h[0], 31), p, 0.8, 0.5); hit('kick', p, 0.26); } else { for (const n of chord(55)) put(full >= 1 ? 'brass' : 'pluck', n, p, 0.35, full >= 1 ? 0.09 : 0.18); hit('snare', p, 0.1); } hit('sleigh', p, 0.13); hit('shaker', p + 0.5, 0.05); }
    if (full >= 1) for (const n of chord(60)) put('strings', n, at, len * 0.95, 0.06);
  },
  chase({ put, hit, near, h, len, at, bar, full, chord, first, end }) {
    const more = first ? 0 : bar < 4 && full < 1 ? 1 : bar < 8 && full < 1 ? 2 : 3, a = chord(55);
    if (more > 0) { put('bass', near(h[0], 28), at, 0, 0.5); hit('sleigh', at, 0.13); hit('sleigh', at + 1.5, 0.07); } hit('shaker', at + 1, 0.07); hit('shaker', at + 2, 0.07); hit('hat', at + 0.5, 0.04); hit('hat', at + 2.5, 0.05);
    if (more > 1) { for (const n of a) put('strings', n, at, len, 0.1); put('tuba', near(h[0], 31), at, 1.2, 0.4); hit('kick', at, 0.24); hit('snare', at + 2, 0.12); }
    if (more > 2) { hit('kick', at + 1.5, 0.16); for (let k = 0; k < 6; k++) put('pluck', [a[0], a[1], a[2], a[0] + 12, a[2], a[1]][k], at + k / 2, 0, 0.22); if (full >= 1) for (const n of a) put('brass', n, at, 0.5, 0.12); }
    if (end) for (let k = 0; k < 4; k++) hit('snare', at + 1 + k / 2, 0.08 + k * 0.03);
  },
  // As in the shooters of the nineties: a bass that gallops, and drums that will not stop.
  drive({ put, hit, near, h, len, at, c, bar, full, chord, end, first }) {
    const root = near(h[0], 28), a = chord(52);
    for (let k = 0; k < len; k++) { const b = c + k, p = at + k; put('bass', root, p, 0, 0.6); put('bass', root, p + 0.5, 0, 0.42); put('bass', root, p + 0.75, 0, 0.36); if (!first) { put('tuba', near(h[0], 31), p, 0.4, 0.3); hit(b % 2 ? 'snare' : 'kick', p, b % 2 ? 0.17 : 0.27); if (b % 4 === 2) hit('kick', p + 0.5, 0.18); } hit('hat', p, 0.07); hit('hat', p + 0.5, 0.05); if (full >= 1) { hit('sleigh', p, 0.08); for (const n of [a[0], a[2]]) put('strings', n, p, 0.45, 0.1); } }
    if (c === 0 && bar % 8 === 0 && !first) hit('crash', at, 0.12); if (end || (first && bar === 1)) for (let k = 0; k < 4; k++) hit('snare', at + len - 1 + k / 4, 0.09 + k * 0.03);
  },
  lounge({ put, hit, near, h, len, at, c, T, bar, full, chord }) {
    const root = near(h[0], 31), a = chord(53);
    for (let k = 0; k < len; k++) { const b = c + k, p = at + k; if (T === 3 ? b === 0 : b % 2 === 0) put('bass', b % 4 ? near(h[0] + 7, 31) : root, p, 0, 0.62); else for (const n of a) put('pluck', n, p, 0, 0.12); hit(b % 2 ? 'rim' : 'shaker', p, b % 2 ? 0.07 : 0.08); hit('shaker', p + 0.5, 0.05); }
    if (len >= T && bar % 2 && T === 4) put('bass', root + 2, at + 3.5, 0, 0.3); if (full >= 1) for (const n of a) put('strings', n, at, len, 0.055);
  },
};

// ---------- playing it ----------
const SEAT = { celesta: 0.2, bells: 0.35, vibes: -0.1, pluck: -0.25, harp: -0.4, strings: 0, clarinet: -0.15, flute: 0.25, brass: 0.15, bass: 0, tuba: 0, kick: 0, snare: 0.05, sleigh: 0.4, shaker: -0.4, hat: 0.3, block: -0.3, triangle: -0.4 };
const WET = { bass: 0.05, kick: 0.05, tuba: 0.1, strings: 0.5, celesta: 0.4, bells: 0.4, flute: 0.4, harp: 0.4 };
let have = null; // instrument → the keys there are
const keys = (i) => { if (!have) { have = {}; for (const n of Object.keys(names())) { const m = /^([a-z]+)(\d\d)$/.exec(n); if (m) (have[m[1]] = have[m[1]] || []).push(+m[2]); } } return have[i]; };
/** A small hall with everyone in their own seat. */
compose.stage = (ctx, out) => {
  const len = Math.floor(ctx.sampleRate * 1.5), ir = ctx.createBuffer(2, len, ctx.sampleRate), room = ctx.createConvolver(), seats = {};
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let k = 0; k < len; k++) { const t = k / len; y += (Math.random() * 2 - 1 - y) * (0.75 - 0.6 * t); d[k] = y * Math.min(1, k / 300) * Math.exp(-5.5 * t); } }
  room.buffer = ir; const back = ctx.createGain(); back.gain.value = 0.7; room.connect(back); back.connect(out);
  return (i) => { if (seats[i]) return seats[i]; const g = ctx.createGain(), wet = ctx.createGain(); wet.gain.value = WET[i] || 0.22; let to = g; if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = SEAT[i] || 0; g.connect(p); to = p; } to.connect(out); to.connect(wet); wet.connect(room); return (seats[i] = g); };
};
/** beat: seconds a beat takes now. No two notes are exactly alike. */
compose.note = (ctx, stage, { i, n, l, v }, start, beat) => {
  const vol = v * (0.92 + Math.random() * 0.16), at = Math.max(ctx.currentTime, start + Math.random() * 0.008); if (!n) return strike(ctx, stage(i), i, { start: at, vol });
  let best = keys(i)[0]; for (const k of keys(i)) if (Math.abs(k - n) < Math.abs(best - n)) best = k;
  return strike(ctx, stage(i), i + best, { start: at, vol, rate: 2 ** ((n - best) / 12), secs: l * beat, fade: i === 'strings' ? 0.18 : 0.06 });
};
