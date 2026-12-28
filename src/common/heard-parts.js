// Shared by the hook, the storage worker, the background and the menu. Pure:
// "Delete saved audio" (deleteHeard, deleteHeardAfter): what was heard of a
// VOD's saved parts, and when that deletes something. Of a saved VOD (`v`,
// from the saved list): `heard`: [[time, parts], …], when its saved parts were
// last heard, in order; `heardGone`: the parts heard that aren't saved (any more).
import { reachedEnd } from './watched-ranges.js';

/** Heard "all" of the saved parts: this share of them. */
const HEARD_ALL = 0.9;
/** Times are rounded down to this in the saved list, to keep it small (never up: it would then be deleted late). */
const ROUND_MS = 6e4;

/** How long after it was last heard, by the settings. */
export const waitMs = (settings) => (Number(settings.deleteHeardAfter) || 0) * 864e5;

/** The times parts were heard, as the saved list has them: [[time, parts], …]. */
export function groupTimes(times) {
  const groups = new Map();
  for (const at of times) {
    const rounded = Math.floor(at / ROUND_MS) * ROUND_MS;
    groups.set(rounded, (groups.get(rounded) || 0) + 1);
  }
  return [...groups].sort((a, b) => a[0] - b[0]);
}

/** How many of a VOD's saved parts were heard. */
export const heardCount = (v) => (v.heard || []).reduce((n, [, parts]) => n + parts, 0);
/** Whether (nearly) all of them were. */
export const heardAll = (v) => v.segments > 0 && heardCount(v) >= v.segments * HEARD_ALL;

/**
 * What the settings delete of a VOD, and when: { at, whole } or null (nothing:
 * off, pinned, or not heard). `whole`: all its audio, else the parts heard,
 * `at` being the first ones' time. `watch`: what was played of it
 * (background/leave-alone.js), for "When I reach the end".
 */
export function heardDeletion(v, settings, watch) {
  if (v.pinned) return null;
  const wait = waitMs(settings);
  const heard = v.heard || [];
  if (settings.deleteHeard === 'parts') return heard.length ? { at: heard[0][0] + wait, whole: false } : null;
  if (settings.deleteHeard === 'all')
    return heardAll(v) ? { at: heard[heard.length - 1][0] + wait, whole: true } : null;
  if (settings.deleteHeard === 'end')
    return watch && reachedEnd(watch.played, watch.length) ? { at: watch.at + wait, whole: true } : null;
  return null;
}
