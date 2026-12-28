// Which muted parts were heard with their sound back, for "Delete saved
// audio" (common/heard-parts.js). Kept in the VOD's saved record, so it
// outlives the page; a job's qualities share one Map (job.heard: part number
// -> when it was last heard).

import { settings } from '../base/hook-state.js';
import { trace } from '../base/hook-log.js';
import { noteHeard } from '../saved-audio/saved-parts.js';
import { heardDeletion, waitMs } from '../../common/heard-parts.js';
import { addPlayed } from '../../common/watched-ranges.js';

/** A part heard again within this isn't written again. */
const AGAIN_MS = 60e3;
/** This much of a part played: heard. (The player's position is only told every second.) */
const HEARD_SHARE = 0.8;

/**
 * "Each part I've heard": this one was, long enough ago to be deleted, so it
 * isn't saved (again), unless the whole VOD was asked for.
 */
export const isHeardOut = (job, seg) =>
  settings.deleteHeard === 'parts' && !job.forceSave && job.heard.get(seg.num) <= Date.now() - waitMs(settings);

/** Writes what was heard; it waits for the VOD's first saved part, which makes its record. */
export async function storeHeard(job) {
  const heard = job.heardToStore;
  if (!heard || !heard.size) return;
  job.heardToStore = null;
  if (await noteHeard(job.vodKey, heard)) return;
  job.heardToStore = new Map([...heard, ...(job.heardToStore || [])]);
}

/**
 * The player went from `from` to `to` (seconds of the VOD). A part played
 * (almost) entirely, while its sound was found, was heard. Hearing any of it
 * again counts from now. Returns whether anything was.
 */
export function hearParts(job, from, to, now = Date.now()) {
  if (!settings.enabled) return false;
  const heard = new Map();
  for (const s of job.segs) {
    const overlap = Math.min(to, s.start + s.duration) - Math.max(from, s.start);
    if (overlap <= 0 || !s.source) continue;
    const before = job.heard.get(s.num);
    if (before === undefined) {
      s.heardSeconds = (s.heardSeconds || 0) + overlap;
      if (s.heardSeconds < s.duration * HEARD_SHARE) continue;
    } else if (now - before < AGAIN_MS) continue;
    heard.set(s.num, now);
    job.heard.set(s.num, now);
  }
  if (!heard.size) return false;
  trace('save', job, `heard ${heard.size} part(s)`, { parts: [...heard.keys()] });
  job.heardToStore = new Map([...(job.heardToStore || []), ...heard]);
  storeHeard(job);
  return true;
}

/** When the saved parts among these were heard, the earliest first. */
export const heardTimes = (job, segs) =>
  segs
    .filter((s) => job.saved.has(s.num) && job.heard.has(s.num))
    .map((s) => job.heard.get(s.num))
    .sort((a, b) => a - b);

/** The player went from `from` to `to`: kept for "Once I reach the end", which goes by this visit here. */
export function notePlayed(job, from, to, now = Date.now()) {
  job.watch = { at: now, played: addPlayed((job.watch || {}).played, from, to) };
}

/**
 * What the settings delete of this VOD and when, for the UI
 * (common/heard-parts.js heardDeletion), or null. All of it only once its
 * stream is over.
 */
export function plannedDeletion(job) {
  const v = {
    pinned: job.pinned,
    segments: job.saved.size,
    heard: heardTimes(job, job.segs).map((at) => [at, 1]),
  };
  const planned = v.segments ? heardDeletion(v, settings, job.watch && { ...job.watch, length: job.total }) : null;
  return planned && planned.whole && job.live ? null : planned;
}

/** The VOD's sound was asked for again, or deleted: what was heard before no longer counts. */
export function forgetHeard(job) {
  job.heard.clear();
  job.heardToStore = null;
  for (const s of job.segs) s.heardSeconds = 0;
  return noteHeard(job.vodKey, null);
}
