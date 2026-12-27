// Background: "Delete after I've watched it". Saved audio of the VODs you
// watched (common/watched-ranges.js) is deleted a day after they were last
// played. Looked at every 20 minutes, with auto-save on or off.
import { api, log } from './background-state.js';
import { watchedVods } from './leave-alone.js';
import { menuUsedOwnTab, pickTab, sendToTab, TWITCH_TABS } from './work-tab.js';
import { ACTION_DELETE, ACTION_LIST, VU_STORAGE } from '../common/messages.js';
import { DEFAULTS } from '../common/settings-defaults.js';
import { GQL_MAX_FIELDS, gqlJson } from '../common/twitch-names.js';
import { DELETE_WATCHED_MS, playedSeconds, watchedWhole } from '../common/watched-ranges.js';

/**
 * Whether a saved VOD (`v`, from the saved list) may be due, from what is
 * known here. `w`: what was played of it; `rec`: what auto-save knows about
 * it, if anything. Without a known length, Twitch's decides (isDue).
 */
function maybeDue(v, w, rec, now = Date.now()) {
  if (v.pinned || !w || now - w.at < DELETE_WATCHED_MS) return false;
  const length = knownLength(w, rec);
  return length ? watchedWhole(w.played, length) : playedSeconds(w.played) > 0;
}
/** The VOD's length in seconds, as far as it's known here. */
const knownLength = (w, rec) => Math.max(w.length || 0, (rec && rec.length) || 0);

/**
 * Whether it is due, now that Twitch was asked (`video`: null when Twitch
 * deleted the VOD). Not while its stream goes on, and by its final length:
 * what you watched may have been all there was then, not the whole of it.
 */
function isDue(video, w, rec) {
  if (!video) return watchedWhole(w.played, knownLength(w, rec));
  return video.status !== 'RECORDING' && watchedWhole(w.played, Number(video.lengthSeconds) || 0);
}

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

/** The ids of the VODs open in a Twitch tab. */
async function openVods() {
  const tabs = await api.tabs.query({ url: TWITCH_TABS }).catch(() => []);
  return tabs.map((t) => (/\/videos?\/v?(\d+)/.exec(t.url || '') || [])[1]).filter(Boolean);
}

/**
 * Deletes them, when the option is on.
 * - Which ones: from the extension's copy of the saved list, so no tab is
 *   needed when nothing is due. A VOD open in a tab waits.
 * - Where: a Twitch tab running this build's code, or else our own, closed a
 *   minute later (unless "Open a Twitch tab if needed" is off: it then waits
 *   for one). The tab's own list is read first, in case one was just pinned.
 * - Our tab is marked as in use first: an auto-save run ending meanwhile would
 *   close it.
 * Auto-save doesn't save them again (leave-alone.js: watched).
 */
export async function deleteWatched() {
  const settings = await api.storage.sync.get(DEFAULTS);
  if (!settings.deleteWatched) return;
  const { savedCache, autoState } = await api.storage.local.get({ savedCache: null, autoState: null });
  const watched = await watchedVods();
  const recs = (autoState && autoState.vods) || {};
  const open = await openVods();
  const maybe = ((savedCache && savedCache.vods) || []).filter(
    (v) => v.vodId && !open.includes(String(v.vodId)) && maybeDue(v, watched[v.vodId], recs[v.vodId]),
  );
  if (!maybe.length) return;
  const videos = await askTwitch(maybe.map((v) => String(v.vodId)));
  const due = maybe.filter((v) => {
    const id = String(v.vodId);
    return videos.has(id) && isDue(videos.get(id), watched[id], recs[id]);
  });
  if (!due.length) return;

  const waits = (why) => log('info', `saved audio of ${due.length} VOD(s) you watched not deleted yet: ${why}`);
  const picked = await pickTab({ open: settings.autoOpenTab, current: true });
  if (!picked) return waits('no Twitch tab is open');
  if (picked.noAccess) return waits('no access to twitch.tv');
  if (picked.oldPage) return waits('the open Twitch tabs run older extension code until they are reloaded');
  if (picked.opened) await menuUsedOwnTab();
  const now = await sendToTab(picked.tab.id, { vu: VU_STORAGE, action: ACTION_LIST });
  if (!now || !Array.isArray(now.vods)) return waits((now && now.error) || 'the Twitch tab did not answer');
  const gone = due.filter((v) => now.vods.some((x) => x.vod === v.vod && !x.pinned));
  if (!gone.length) return;
  const reply = await sendToTab(picked.tab.id, {
    vu: VU_STORAGE,
    action: ACTION_DELETE,
    vodKeys: gone.map((v) => v.vod),
  });
  if (!reply || reply.error) return waits((reply && reply.error) || 'the Twitch tab did not answer');
  log('info', `saved audio of ${gone.length} VOD(s) you watched deleted (${gone.map((v) => v.vodId).join(', ')})`);
}
