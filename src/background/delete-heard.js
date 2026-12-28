// Background: "Delete saved audio" (deleteHeard): saved audio you heard, or of
// VODs whose end you reached, is deleted once the wait you chose is over
// (common/heard-parts.js). Looked at when a VOD is closed, and every 20 minutes,
// with auto-save on or off.
import { api, log } from './background-state.js';
import { noteFinished, watchedVods } from './leave-alone.js';
import { menuUsedOwnTab, pickTab, sendToTab, TWITCH_TABS } from './work-tab.js';
import { ACTION_DROP_HEARD, VU_STORAGE } from '../common/messages.js';
import { DEFAULTS, FROM_DELETE_WATCHED } from '../common/settings-defaults.js';
import { GQL_MAX_FIELDS, gqlJson } from '../common/twitch-names.js';
import { heardDeletion, waitMs } from '../common/heard-parts.js';

/** "Delete after I've watched it" (3.1.1 to 3.2.0) becomes its closest choice, once. */
export async function takeOldSwitch() {
  const { deleteWatched, deleteHeard } = await api.storage.sync.get({ deleteWatched: null, deleteHeard: null });
  if (deleteWatched === null) return;
  if (deleteWatched && !deleteHeard) await api.storage.sync.set({ deleteHeard: FROM_DELETE_WATCHED });
  await api.storage.sync.remove('deleteWatched');
}

/**
 * What was played of a VOD, with its length: Twitch's when it answered
 * (`video`: null when it deleted the VOD), else the longest known here (`rec`:
 * what auto-save knows about it).
 */
const watchOf = (watch, rec, video) =>
  watch &&
  Object.assign({}, watch, {
    length: video ? Number(video.lengthSeconds) || 0 : Math.max(watch.length || 0, (rec && rec.length) || 0),
  });

/**
 * Twitch's API, for these VODs: Map id -> video (null: Twitch deleted it).
 * One it gave no clear answer about is left out: it waits for the next look.
 */
async function askTwitch(ids) {
  const out = new Map();
  for (let start = 0; start < ids.length; start += GQL_MAX_FIELDS) {
    const batch = ids.slice(start, start + GQL_MAX_FIELDS);
    const fields = batch.map((id, i) => `v${i}: video(id: ${JSON.stringify(id)}) { id status lengthSeconds }`);
    const reply = await gqlJson(`query {\n${fields.join('\n')}\n}`);
    if (!reply || !reply.data) continue;
    batch.forEach((id, i) => {
      const video = reply.data['v' + i];
      if (video || (video === null && !reply.errors)) out.set(id, video);
    });
  }
  return out;
}

/** Whether the browser still has a window (on a Mac it runs without). */
const anyWindow = async () => (await api.tabs.query({}).catch(() => [])).length > 0;

/** The ids of the VODs open in a Twitch tab. */
async function openVods() {
  const tabs = await api.tabs.query({ url: TWITCH_TABS }).catch(() => []);
  return tabs.map((t) => (/\/videos?\/v?(\d+)/.exec(t.url || '') || [])[1]).filter(Boolean);
}

/**
 * Deletes what is due, when the option is on.
 * - Which: from the extension's copy of the saved list, so no tab is needed
 *   when nothing is due. A VOD open in a tab waits.
 * - All of a VOD's audio goes only once its stream is over, by its final
 *   length: what you watched may have been all there was then. One whose length
 *   isn't known here is asked about too.
 * - Where: a Twitch tab running this build's code, or else our own, closed a
 *   minute later (unless "Open a Twitch tab if needed" is off: it then waits
 *   for one, or if no window is left: a tab would open a new one). Its storage
 *   looks again at each: one may just have been pinned.
 * - Our tab is marked as in use first: an auto-save run ending meanwhile would
 *   close it.
 * Auto-save doesn't save it again: such VODs are noted (leave-alone.js), and
 * parts heard are remembered with the VOD (hook/recovery/heard-parts.js).
 */
async function deleteNow() {
  await takeOldSwitch();
  const settings = await api.storage.sync.get(DEFAULTS);
  if (settings.deleteHeard === 'never') return;
  const { savedCache, autoState } = await api.storage.local.get({ savedCache: null, autoState: null });
  const watched = await watchedVods();
  const recs = (autoState && autoState.vods) || {};
  const open = await openVods();
  const now = Date.now();
  const isDue = (deletion) => !!deletion && deletion.at <= now;
  const vods = ((savedCache && savedCache.vods) || []).filter((v) => !v.vodId || !open.includes(String(v.vodId)));

  let due;
  if (settings.deleteHeard === 'parts') due = vods.filter((v) => isDue(heardDeletion(v, settings)));
  else {
    const maybe = vods.filter((v) => {
      if (!v.vodId) return false;
      const watch = watchOf(watched[v.vodId], recs[v.vodId]);
      if (settings.deleteHeard === 'end' && watch && !watch.length)
        return !v.pinned && watch.at + waitMs(settings) <= now;
      return isDue(heardDeletion(v, settings, watch));
    });
    if (!maybe.length) return;
    const videos = await askTwitch(maybe.map((v) => String(v.vodId)));
    due = maybe.filter((v) => {
      const id = String(v.vodId);
      const video = videos.get(id);
      if (!videos.has(id) || (video && video.status === 'RECORDING')) return false;
      return isDue(heardDeletion(v, settings, watchOf(watched[id], recs[id], video)));
    });
  }
  if (!due.length) return;

  const waits = (why) => log('info', `saved audio you heard, of ${due.length} VOD(s), not deleted yet: ${why}`);
  const picked = await pickTab({ open: settings.autoOpenTab && (await anyWindow()), current: true });
  if (!picked) return waits('no Twitch tab is open');
  if (picked.noAccess) return waits('no access to twitch.tv');
  if (picked.oldPage) return waits('the open Twitch tabs run older extension code until they are reloaded');
  if (picked.opened) await menuUsedOwnTab();
  const whole = settings.deleteHeard !== 'parts';
  const reply = await sendToTab(picked.tab.id, {
    vu: VU_STORAGE,
    action: ACTION_DROP_HEARD,
    drop: due.map((v) => ({ vod: v.vod, before: now - waitMs(settings), whole })),
  });
  if (!reply || reply.error || !reply.dropped) return waits((reply && reply.error) || 'the Twitch tab did not answer');
  const gone = due.filter((v) => reply.dropped[v.vod] > 0);
  if (!gone.length) return;
  if (whole) await noteFinished(gone.map((v) => String(v.vodId)));
  const parts = gone.reduce((n, v) => n + reply.dropped[v.vod], 0);
  log(
    'info',
    `saved audio you heard deleted: ${parts} part(s) of ${gone.length} VOD(s) (${gone.map((v) => v.vodId || v.vod).join(', ')})`,
  );
}

/** The last look: the next one waits for it. */
let looking = Promise.resolve();
/** Deletes what is due (deleteNow), one look at a time. */
export function deleteHeard() {
  looking = looking
    .then(deleteNow)
    .catch((e) => log('warn', `deleting the saved audio you heard failed: ${(e && e.message) || e}`));
  return looking;
}

/** How long after a VOD was closed: its tab is gone by then, or open again if it was only reloaded. */
const CLOSED_MS = 2000;
let closedTimer = null;
/** A VOD was closed: looks soon. */
export function deleteOnceClosed() {
  clearTimeout(closedTimer);
  closedTimer = setTimeout(deleteHeard, CLOSED_MS);
}
