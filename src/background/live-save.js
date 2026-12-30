// Background: saves the sound of a stream while it is live, before Twitch
// mutes the VOD (docs/IDEAS.md, 21, step 1: a prototype, in the dev version
// only). It chooses the stream and says when to catch up; a Twitch tab
// downloads and stores (hook/page-only/live-recorder.js). Nothing goes to the
// real saves yet, and nothing is deleted.
import { chooseLive, LIVE_AT_ONCE, LIVE_EVERY_MINUTES } from '../common/live-choice.js';
import { VU_LIVE } from '../common/messages.js';
import { autoSaveOn, DEFAULTS } from '../common/settings-defaults.js';
import { api, isDevMode, log, session } from './background-state.js';
import { autoList, getFollowed } from './followed-channels.js';
import { watchListeners } from './stream-end-watch.js';
import { closeOwnTabIfIdle, pickTab, ping, sendTo } from './work-tab.js';

// storage.local liveState: { mode, tickAt, choices (live-choice.js), space,
// streams: { vodId: { vodId, channel, title, streamedAt, followedAt, live,
// endedAt, endSeenAt, mutedSec, ranges, mutedSeenAt, lastAt (the last
// catch-up), there, stored, container, fails, final (the last catch-up is
// done), endTries, comparedSec, compareAgainAt, stopped (why) } } }.
// session liveTask: what a tab is doing, { act, why, vodId, tabId, at }.

/** Listeners for each step (the dev version records them): ({ type, at, vodId, channel, … }). */
export const liveListeners = [];
/** Tells every listener; a listener's problem is ignored. */
const emit = (type, stream, data) => {
  for (const fn of liveListeners)
    try {
      fn(Object.assign({ type, at: Date.now(), vodId: stream.vodId, channel: stream.channel }, data));
    } catch (e) {}
};

/** The 2-minute look comes at most this late: a longer hole means sleep, or the browser was closed. */
const AWAKE_MS = 5 * 6e4;
/** A catch-up is due a little early, so that the look just before isn't missed. */
const EARLY_MS = 30e3;
/** Tries for the last catch-up (or for a comparison), the wait between them, and catch-ups that failed in a row before a stream is left. */
const END_TRIES = 3;
const END_AGAIN_MS = 6e4;
const MAX_FAILS = 6;
/** Twitch can delete the files a minute after the muting: compared again this much later. */
const COMPARE_AGAIN_MS = 10 * 6e4;
/** Streams whose record is kept once they are over. */
const STREAMS_KEPT = 40;

/** The last change of liveState: the next one waits for it. */
let writes = Promise.resolve();
/** Changes liveState, one change at a time; resolves to what `change` gives. */
function updateLive(change) {
  const run = writes.then(async () => {
    const { liveState } = await api.storage.local.get({ liveState: null });
    const state = Object.assign({ mode: 'off', tickAt: 0, choices: [], space: null, streams: {} }, liveState);
    const out = await change(state);
    await api.storage.local.set({ liveState: state });
    return out;
  });
  writes = run.catch(() => {});
  return run;
}

/** Streams that take one of the LIVE_AT_ONCE places: until their last catch-up is done. */
const following = (state) => Object.values(state.streams).filter((s) => !s.stopped && !s.final);

/** Leaves a stream: what it has stays, nothing more is downloaded. */
function stop(stream, why) {
  stream.stopped = why;
  log('info', `live saving: ${stream.channel}'s stream is no longer followed: ${why}`);
  emit('stop', stream, { why });
}

/** What a look at Twitch's API said of a stream being followed (stream-end-watch.js). */
function noteLook(e) {
  if (e.type !== 'look') return;
  updateLive((state) => {
    const s = state.streams[e.vodId];
    if (!s) return false;
    if (s.live && !e.live) {
      Object.assign(s, { live: false, endedAt: e.endedAt, endSeenAt: e.at });
      emit('ended', s, { endedAt: e.endedAt, before: e.before && e.before.at });
    }
    if (e.mutedSec > (s.mutedSec || 0)) {
      const first = !s.mutedSec;
      Object.assign(s, { mutedSec: e.mutedSec, ranges: e.ranges });
      if (first) s.mutedSeenAt = e.at;
      emit('muted', s, { mutedSec: e.mutedSec, ranges: (e.ranges || []).length, before: e.before && e.before.at });
    }
    return !s.live;
  })
    .then((now) => now && liveTick())
    .catch(() => {});
}
watchListeners.push(noteLook);

/** What to do for a stream now: { act, why }, or null. `slept`: the last look was long ago. */
export function dueFor(s, now, slept) {
  if (s.stopped) return null;
  if (!s.live && !s.final) return s.endTries && now - s.lastAt < END_AGAIN_MS ? null : { act: 'catchUp', why: 'end' };
  if (s.final && s.mutedSec > (s.comparedSec || 0)) return { act: 'compare', why: 'muted' };
  if (s.final) return s.compareAgainAt && now >= s.compareAgainAt ? { act: 'compare', why: 'later' } : null;
  if (!s.lastAt) return { act: 'catchUp', why: 'first' };
  if (now - s.lastAt < LIVE_EVERY_MINUTES * 6e4 - EARLY_MS) return null;
  return { act: 'catchUp', why: slept ? 'awake again' : `${LIVE_EVERY_MINUTES} minutes` };
}
/** Last catch-ups first, then what Twitch may be deleting, then the rest. */
const ORDER = { end: 0, muted: 1 };

/**
 * Chooses the streams to follow, among those auto-save knows are live, and
 * leaves those that shouldn't be any more.
 * - In automatic, a stream begun is followed to its end even if its channel is
 *   no longer chosen.
 */
function choose(state, settings, autoState, channels) {
  state.choices = chooseLive(settings, autoState, channels);
  const by = new Map(state.choices.map((c) => [c.login, c]));
  for (const s of following(state)) {
    const c = by.get(s.channel);
    if (!c) stop(s, 'its channel left auto-save');
    else if (c.reason === 'paused' || c.reason === 'unticked') stop(s, `its channel is ${c.reason}`);
  }
  const live = Object.entries((autoState && autoState.vods) || {})
    .filter(([id, v]) => v.live && !v.skip && (!state.streams[id] || state.streams[id].stopped === OFF))
    .map(([id, v]) => ({ id, v, c: by.get(v.channel) }))
    .filter((x) => x.c && x.c.chosen)
    .sort((a, b) => b.c.lost - a.c.lost || a.id.localeCompare(b.id));
  for (const { id, v, c } of live) {
    if (following(state).length >= LIVE_AT_ONCE) {
      Object.assign(c, { chosen: false, reason: 'over', wanted: c.reason });
      continue;
    }
    const s = (state.streams[id] = Object.assign(
      { vodId: id, channel: v.channel, followedAt: Date.now() },
      state.streams[id],
      { title: v.title || '', streamedAt: Date.parse(v.createdAt) || null, live: true, stopped: undefined },
    ));
    log('info', `live saving: following ${v.channel}'s stream (VOD ${id})`);
    emit('follow', s, { why: c.reason, streamedAt: s.streamedAt, title: s.title });
  }
  for (const c of state.choices)
    c.live = Object.values(state.streams).some((s) => s.channel === c.login && s.live && !s.stopped);
  const old = Object.values(state.streams)
    .filter((s) => s.stopped || s.final)
    .sort((a, b) => b.followedAt - a.followedAt)
    .slice(STREAMS_KEPT);
  for (const s of old) delete state.streams[s.vodId];
}
/** Why streams stop when live saving is turned off: turned on again, they are taken up. */
const OFF = 'live saving was turned off';

/** Whether a tab still does the task sent last. One that no longer is lost it: said, and forgotten. */
async function taskGoing() {
  const { liveTask } = await session.get({ liveTask: null });
  if (!liveTask) return false;
  const r = await ping(liveTask.tabId);
  if (r && r.live) return true;
  await session.set({ liveTask: null });
  emit('skip', liveTask, { why: 'its Twitch tab closed or reloaded', act: liveTask.act, startedAt: liveTask.at });
  return false;
}

/** Sends the most urgent task to a Twitch tab. Whether one was sent. */
async function sendNext(settings, streams, now, slept) {
  const [next] = streams
    .map((s) => ({ s, due: dueFor(s, now, slept) }))
    .filter((x) => x.due)
    .sort((a, b) => (ORDER[a.due.why] ?? 2) - (ORDER[b.due.why] ?? 2) || (a.s.lastAt || 0) - (b.s.lastAt || 0));
  if (!next) return false;
  const { s, due } = next;
  const { act, why } = due;
  const picked = await pickTab({ open: settings.autoOpenTab, current: true });
  const tab = picked && picked.tab;
  const task = {
    act,
    why,
    vodId: s.vodId,
    channel: s.channel,
    title: s.title,
    streamedAt: s.streamedAt,
    ranges: s.ranges,
  };
  if (tab)
    await session.set({
      liveTask: { act, why, vodId: s.vodId, channel: s.channel, tabId: tab.id, at: now, mutedSec: s.mutedSec },
    });
  const reply = tab && (await sendTo(picked, { vu: VU_LIVE, task }));
  if (reply && reply.accepted) return true;
  await session.set({ liveTask: null });
  const no = !picked
    ? 'no Twitch tab'
    : picked.noAccess
      ? 'no access to twitch.tv'
      : picked.oldPage
        ? 'the open Twitch tabs run older code'
        : reply && reply.busy
          ? 'the tab is still busy with another one'
          : "the Twitch tab didn't answer";
  log('info', `live saving: ${s.channel}'s stream can't be caught up with now: ${no}`);
  emit('skip', s, { why: no, act });
  return false;
}

/** The look going on: another one asked for meanwhile is done right after. */
let ticking = null,
  again = false;
/** One look: which streams to follow, then the next task, if any. At every look of stream-end-watch.js. */
export function liveTick() {
  if (ticking) {
    again = true;
    return ticking;
  }
  ticking = tick()
    .catch((e) => log('warn', `live saving: a look failed: ${(e && e.message) || e}`))
    .finally(() => {
      ticking = null;
      if (again) {
        again = false;
        liveTick();
      }
    });
  return ticking;
}

/** liveTick, once it is its turn. */
async function tick() {
  if (!isDevMode()) return;
  const settings = await api.storage.sync.get(DEFAULTS);
  const on = settings.liveSave !== 'off' && autoSaveOn(settings);
  const { autoState, liveState } = await api.storage.local.get({ autoState: null, liveState: null });
  if (!on) {
    if (liveState && liveState.mode !== 'off')
      await updateLive((state) => {
        for (const s of following(state)) stop(s, OFF);
        Object.assign(state, { mode: 'off', choices: [], tickAt: 0 });
      });
    return;
  }
  const channels = autoList(settings, settings.autoFollowed ? await getFollowed() : null);
  const now = Date.now();
  const { streams, slept } = await updateLive((state) => {
    const hole = state.tickAt && now - state.tickAt > AWAKE_MS ? now - state.tickAt : 0;
    if (hole) for (const s of following(state)) emit('hole', s, { ms: hole });
    choose(state, settings, autoState, channels);
    Object.assign(state, { mode: settings.liveSave, tickAt: now });
    return { streams: Object.values(state.streams), slept: hole > 0 };
  });
  if (await taskGoing()) return;
  await sendNext(settings, streams, now, slept);
}

/** Notes a finished catch-up in the stream's record. */
function noteCatchUp(s, r, task) {
  s.lastAt = task.at;
  if (r.left) {
    stop(s, r.left);
    return;
  }
  const whole = !r.error && !r.failed && !r.full;
  s.fails = whole ? 0 : (s.fails || 0) + 1;
  if (!r.error) Object.assign(s, { there: r.there, stored: r.had + r.added, container: r.container, vod: r.vod });
  if (task.why === 'end') {
    s.endTries = (s.endTries || 0) + 1;
    if ((whole && r.ended) || s.endTries >= END_TRIES) s.final = Date.now();
  } else if (s.fails >= MAX_FAILS)
    stop(s, `${MAX_FAILS} catch-ups in a row failed: ${r.error || r.why || 'no space left'}`);
}

/** A tab's report of its task (bridge.js runLive): noted, then the next one goes. */
export async function liveDone(result) {
  const { liveTask: task } = await session.get({ liveTask: null });
  if (!task || !result || String(result.vodId) !== task.vodId || result.act !== task.act) return;
  await session.set({ liveTask: null });
  await updateLive((state) => {
    const s = state.streams[task.vodId];
    if (result.space) state.space = Object.assign({ at: Date.now() }, result.space);
    if (!s) return;
    if (task.act === 'compare') {
      s.compareTries = result.error ? (s.compareTries || 0) + 1 : 0;
      if (!result.error || s.compareTries >= END_TRIES) {
        s.comparedSec = task.mutedSec;
        s.compareAgainAt = task.why === 'later' ? null : Date.now() + COMPARE_AGAIN_MS;
      }
    } else noteCatchUp(s, result, task);
    const { space, vodId, act, ...rest } = result;
    emit(
      act,
      s,
      Object.assign(rest, {
        why: task.why,
        noAnswer: result.error === 'timeout' || undefined,
        detail: result.why,
        waiting: space && space.bytes,
      }),
    );
    log(
      'info',
      act === 'compare'
        ? `live saving: ${s.channel}'s VOD ${vodId}: ${result.error || `${result.stored} of ${result.muted} muted parts are stored`}`
        : `live saving: ${s.channel}'s stream (${task.why}): ${result.error || result.left || `${result.added} parts added, ${s.stored} of ${s.there} stored`}`,
    );
  });
  await liveTick();
  if (!(await session.get({ liveTask: null })).liveTask) await closeOwnTabIfIdle();
}
