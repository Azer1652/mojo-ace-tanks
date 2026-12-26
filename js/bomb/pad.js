// The four arrows of Bauble Bombers, for whoever has a phone to themselves: which way a thumb that lies there wants to go.
// The place of the thumb counts, not the road it took. Only in the middle, where the four arrows meet, it matters where it is going. No drawing, no page: npm test tries it out.
const FIRST = 0.03, HOLE = 0.08, OVER = 0.05, MID = 0.2; // from the middle, in widths of the pad: a thumb that has only just come down chooses from here on; one that has chosen changes its mind from here on, or when it is this far past the middle; and so far the middle goes
const TURN = 0.6, SIDE = 0.4; // so far beside the middle of an arrow (as a part of how far out you are) the arrow next to it takes over; and from here on that one is at least your second choice

/** How wide the arrows are, on a screen of w by h. */
export const wide = (w, h) => Math.round(w < h ? Math.min(168, Math.max(118, Math.min(w * 0.4, h * 0.22))) : Math.min(168, Math.max(112, Math.min(w * 0.19, h * 0.42))));
/** A thumb that has just come down. a: the way it wants to go, 1 right, 2 left, 3 down, 4 up, 0 nowhere yet; b: and where to if that is closed; sure: it lies well on arrow a; x, y: where it was. */
export const newThumb = () => ({ a: 0, b: 0, sure: false, x: 0, y: 0 });
/**
 * The thumb is now x to the right of the middle and y below it.
 * Between two arrows the one you came to last goes first and the other one second: whoever walks to the right and pushes up a little walks on, and goes up at the first corner.
 */
export function feel(q, x, y) {
  const u = Math.abs(x), v = Math.abs(y), far = Math.hypot(x, y), flat = q.a < 3, dx = Math.abs(x - q.x), dy = Math.abs(y - q.y); q.x = x; q.y = y; if (!q.a && far < FIRST) return q;
  if (q.a && Math.max(u, v) < MID) { // over the middle: who pulls straight back turns round, and does not touch the arrows beside it, also when that goes a little askew
    const lane = flat ? dx > dy : dy > dx, past = (flat ? x : y) * (q.a % 2 ? -1 : 1); if (past > OVER && (lane || (flat ? u >= v : v >= u))) { q.a = flat ? 3 - q.a : 7 - q.a; q.b = 0; q.sure = false; return q; } if (lane || far < HOLE) return q;
  }
  const h = x > 0 ? 1 : 2, k = y > 0 ? 3 : 4; if (q.a !== h && q.a !== k) { q.a = u >= v ? h : k; q.sure = false; }
  let beside = q.a === h ? v / u : u / v; if (beside < TURN) q.sure = true; if (beside > (q.sure ? TURN : 1 / SIDE)) { q.a = q.a === h ? k : h; beside = 1 / beside; q.sure = beside < TURN; }
  q.b = beside > SIDE ? (q.a === h ? k : h) : 0; return q;
}
