// Shared by the page's UI and the background. Pure: which stretches of a VOD
// were really played ([[from, to], …] in seconds, in order, apart).

/** Nearly all of it played counts as watched, wherever you stopped. */
const NEARLY_ALL = 0.9;
/**
 * So does reaching the end with at least half of it played: skipping a break
 * or a game is fine, jumping straight to the end doesn't count.
 */
const FAIR_SHARE = 0.5;
/** "The end": the last 5%, at most 10 minutes (most people leave during the goodbyes). */
const END_SHARE = 0.05,
  END_SECONDS = 600;
/** "When I reach the end": this much of the end must play, so a click there by mistake doesn't count. */
const END_PLAYED_SECONDS = 60;
/** Two stretches this close are one. */
const JOIN_SECONDS = 2;

/** `stretches` with [from, to] added, joined with those it touches. */
export function addPlayed(stretches, from, to) {
  const out = [];
  for (const [a, b] of (stretches || []).concat([[from, to]]).sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + JOIN_SECONDS) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
/** How many seconds were played, counting only those before `length`. */
export const playedSeconds = (stretches, length = Infinity) =>
  (stretches || []).reduce((n, [a, b]) => n + Math.max(0, Math.min(b, length) - a), 0);
/** Where the end of a VOD `length` seconds long starts. */
const endOf = (length) => length - Math.min(length * END_SHARE, END_SECONDS);
/** Whether a VOD `length` seconds long counts as watched: auto-save then leaves it alone. */
export function watchedWhole(stretches, length) {
  if (!(length > 0)) return false;
  const share = playedSeconds(stretches, length) / length;
  return share >= NEARLY_ALL || (share >= FAIR_SHARE && stretches.some(([, to]) => to >= endOf(length)));
}
/**
 * Whether its end was reached, whatever was skipped before ("Delete saved
 * audio: when I reach the end"): a minute of the end played (half of it, when
 * shorter), or nearly all of the VOD.
 */
export function reachedEnd(stretches, length) {
  if (!(length > 0)) return false;
  const end = endOf(length);
  const atEnd = playedSeconds(stretches, length) - playedSeconds(stretches, end);
  return atEnd >= Math.min(END_PLAYED_SECONDS, (length - end) / 2) || watchedWhole(stretches, length);
}
