// Menu, Saved tab. Pure: from the saved VODs to what the list shows (which
// ones, in which order, what each says). `about` is what is known besides
// the list: { gone: Set of VOD ids deleted on Twitch, played: watchedVods,
// deleteHeard, deleteHeardAfter, keepDays, rules: channelRules, limit: bytes, 0 for none }.
import { mb } from '../../../common/format.js';
import { decimals, t, tn } from '../../../common/translate.js';
import { heardAll, heardDeletion } from '../../../common/heard-parts.js';
import { playedSeconds, reachedEnd, watchedWhole } from '../../../common/watched-ranges.js';

/** Close to the storage limit from this share of it. */
const NEARLY_FULL = 0.85;

/** "1.35", "1.3", "5": at most two decimals. */
const gigabytes = (n) =>
  decimals(
    n,
    [0, 1, 2].find((d) => Number(n.toFixed(d)) === Number(n.toFixed(2))),
  );
/** Bytes as "3.4 MB", or "1.35 GB" from a gigabyte. */
export const size = (bytes) => (bytes >= 1e9 ? t('{n} GB', { n: gigabytes(bytes / 1e9) }) : mb(bytes));
/** The bytes of these VODs, added up. */
export const bytesOf = (vods) => vods.reduce((n, v) => n + (v.bytes || 0), 0);
/** "3 VODs, 27 MB". */
export const amount = (vods) => `${tn(vods.length, '{n} VOD', '{n} VODs')}, ${size(bytesOf(vods))}`;

/**
 * How much of a VOD's muted sound is saved: { total, saved, left (Twitch
 * still had it at the last check, not saved), lost (deleted by Twitch), heard
 * (you heard it, so its copy was deleted or never made), text }.
 */
export function coverage(v) {
  const saved = v.segments || 0;
  const total = Math.max(v.muted || 0, saved);
  const lost = Math.min(total - saved, Math.max(0, (v.muted || 0) - (v.restorable || 0) - (v.unknown || 0)));
  const heard = Math.min(total - saved - lost, v.heardGone || 0);
  const left = total - saved - lost - heard;
  const text =
    saved === total
      ? v.muted
        ? tn(total, 'All {n} part saved', 'All {n} parts saved')
        : tn(saved, '{n} part saved', '{n} parts saved')
      : [
          tn(total, '{saved} of {n} part saved', '{saved} of {n} parts saved', { saved }),
          heard && tn(heard, '{n} heard, no longer saved', '{n} heard, no longer saved'),
          left && tn(left, '{n} not saved yet', '{n} not saved yet'),
          lost && tn(lost, '{n} deleted by Twitch', '{n} deleted by Twitch'),
        ]
          .filter(Boolean)
          .join(' · ');
  return { total, saved, left, lost, heard, text };
}

/** Whether Twitch deleted the VOD. */
export const isGone = (v, about) => !!v.vodId && about.gone.has(String(v.vodId));
/** How much of the VOD was played, 0 to 100, or null when it isn't known. */
export function watchedPercent(v, about) {
  const w = v.vodId && about.played[v.vodId];
  return w && w.length > 0 ? Math.min(100, Math.round((playedSeconds(w.played, w.length) / w.length) * 100)) : null;
}
/** Whether the VOD counts as watched, or all that is saved of it was heard. */
const isWatched = (v, about) => {
  const w = v.vodId && about.played[v.vodId];
  return heardAll(v) || (!!w && watchedWhole(w.played, w.length));
};
/** Whether the VOD's end was reached. */
export const isEndReached = (v, about) => {
  const w = v.vodId && about.played[v.vodId];
  return !!w && reachedEnd(w.played, w.length);
};

/** What "Delete saved audio" deletes of a VOD and when (common/heard-parts.js), or null. */
const heardRule = (v, about) => heardDeletion(v, about, v.vodId && about.played[v.vodId]);
/** When it deletes all of a VOD's audio, or null. */
export const watchedDeletedOn = (v, about) => {
  const d = heardRule(v, about);
  return d && d.whole ? d.at : null;
};
/** When it deletes the first of the parts you heard, or null. */
export const heardDeletedOn = (v, about) => {
  const d = heardRule(v, about);
  return d && !d.whole ? d.at : null;
};

/** When a VOD's audio is deleted automatically, or null: pinned, or kept always. */
export function deletedOn(v, about) {
  const kept = keptUntil(v, about),
    watched = watchedDeletedOn(v, about);
  return kept && watched ? Math.min(kept, watched) : kept || watched;
}
/** When the "Keep for" setting, or its channel's own, deletes it, or null. */
function keptUntil(v, about) {
  const rule = about.rules[String(v.channel || '').toLowerCase()];
  const days = rule && rule.keepDays !== undefined ? rule.keepDays : about.keepDays;
  return v.pinned || !days || !v.savedAt ? null : v.savedAt + days * 864e5;
}

/** The filters: name -> which VODs it takes. */
export const FILTERS = {
  all: () => true,
  pinned: (v) => !!v.pinned,
  incomplete: (v) => coverage(v).left + coverage(v).lost > 0,
  watched: isWatched,
  gone: isGone,
};
/** How many VODs each filter takes. */
export const filterCounts = (vods, about) =>
  Object.fromEntries(Object.entries(FILTERS).map(([k, test]) => [k, vods.filter((v) => test(v, about)).length]));

/** The orders: name -> compare(a, b, about). */
const ORDERS = {
  newest: (a, b) => (b.streamedAt || b.savedAt) - (a.streamedAt || a.savedAt),
  biggest: (a, b) => b.bytes - a.bytes,
  expiring: (a, b, about) =>
    (deletedOn(a, about) ?? Infinity) - (deletedOn(b, about) ?? Infinity) || a.savedAt - b.savedAt,
};

/** The VODs to list: `view` is { text, filter, order }. */
export function pickVods(vods, view, about) {
  const words = String(view.text || '')
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  const test = FILTERS[view.filter] || FILTERS.all;
  const order = ORDERS[view.order] || ORDERS.newest;
  return vods
    .filter((v) => {
      const text = `${v.channel || ''} ${v.title || ''}`.toLowerCase();
      return words.every((w) => text.includes(w)) && test(v, about);
    })
    .sort((a, b) => order(a, b, about) || 0);
}

/** VODs per channel, the biggest first: [{ channel, vods, bytes }]. */
export function byChannel(vods) {
  const groups = new Map();
  for (const v of vods) {
    const channel = v.channel || t('Unknown channel');
    if (!groups.has(channel)) groups.set(channel, []);
    groups.get(channel).push(v);
  }
  return [...groups]
    .map(([channel, list]) => ({ channel, vods: list, bytes: bytesOf(list) }))
    .sort((a, b) => b.bytes - a.bytes);
}

/**
 * The storage used: { total, pinned, percent and pinnedPercent of the limit
 * (0 without one), next: the VODs deleted first when it is full, once it
 * nearly is (store-worker/saved-db.js makeRoom: oldest saves first) }.
 */
export function storageUse(vods, limit) {
  const total = bytesOf(vods);
  const pinned = bytesOf(vods.filter((v) => v.pinned));
  const percent = (n) => (limit ? Math.min(100, (n / limit) * 100) : 0);
  const next =
    limit && total >= limit * NEARLY_FULL
      ? vods
          .filter((v) => !v.pinned)
          .sort((a, b) => a.savedAt - b.savedAt)
          .slice(0, 3)
      : [];
  return { total, pinned, percent: percent(total), pinnedPercent: percent(pinned), next };
}
