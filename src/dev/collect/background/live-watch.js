// Background, dev version only: keeps what live saving did (background/
// live-save.js), stream by stream, for the Dev page's Live saving tab. Apart
// from the other traces, so a night of streams doesn't push them out:
// storage.local devLive { vodId: { vodId, channel, title, streamedAt, events:
// [{ type, at, … }] } }, read by dev/analysis/live.js.
import { api, isDevMode, session } from '../../../background/background-state.js';
import { liveListeners } from '../../../background/live-save.js';

/** Streams kept, the newest, and events of each (a 40-hour stream has 240 catch-ups). */
const STREAMS_KEPT = 40,
  EVENTS_KEPT = 600;
/** The last write: the next one waits for it. */
let writes = Promise.resolve();
/** Resolves once every write so far is done (background-tools.js). */
export const waitLiveWatchIdle = () => writes.then(() => {});

/**
 * Adds a step to its stream's record. The same catch-up put off again and
 * again (no Twitch tab…) is one event, with how many times and until when.
 */
export function addLiveEvent(all, { vodId, channel, title, streamedAt, ...event }) {
  const s = all[vodId] || (all[vodId] = { vodId, channel, events: [] });
  if (title) s.title = title;
  if (streamedAt) s.streamedAt = streamedAt;
  const last = s.events[s.events.length - 1];
  if (last && event.type === 'skip' && last.type === 'skip' && last.why === event.why) {
    Object.assign(last, { times: (last.times || 1) + 1, until: event.at });
    return all;
  }
  s.events = s.events.concat(event).slice(-EVENTS_KEPT);
  const old = Object.values(all)
    .sort((a, b) => b.events[b.events.length - 1].at - a.events[a.events.length - 1].at)
    .slice(STREAMS_KEPT);
  for (const x of old) delete all[x.vodId];
  return all;
}

liveListeners.push((e) => {
  writes = writes
    .then(async () => {
      if (!isDevMode()) return;
      const { devLive } = await api.storage.local.get({ devLive: {} });
      await api.storage.local.set({ devLive: addLiveEvent(devLive || {}, e) });
    })
    .catch(() => {});
});

/** What a tab does now, for the Dev page: storage.session isn't read from there in every browser. */
api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || msg.vu !== 'devLiveTask' || !isDevMode()) return undefined;
  session.get({ liveTask: null }).then(
    ({ liveTask }) => sendResponse({ task: liveTask }),
    () => sendResponse({ task: null }),
  );
  return true;
});
