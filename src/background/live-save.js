// Background: saves the sound of a stream while it is live, before Twitch
// mutes the VOD (docs/IDEAS.md, 21: a prototype, in the dev version
// only). It chooses the stream and says when to catch up; a Twitch tab
// downloads and stores (hook/page-only/live-recorder.js). Once Twitch has muted
// the VOD, the muted parts go to the real saves; the rest is deleted
// LIVE_WAIT_HOURS after the stream.
import {
  chooseLive,
  LIVE_KEPT,
  followedLive,
  LIVE_AT_ONCE,
  LIVE_EVERY_MINUTES,
  LIVE_WAIT_HOURS,
  placesFor,
} from '../common/live-choice.js';
import { ACTION_LIVE, VU_LIVE, VU_STORAGE } from '../common/messages.js';
import { autoSaveOn, DEFAULTS } from '../common/settings-defaults.js';
import { GQL_MAX_FIELDS, gqlJson } from '../common/twitch-names.js';
import { api, isDevMode, log, session, updateState } from './background-state.js';
import { autoList, getFollowed } from './followed-channels.js';
import { endListeners, signal, waitForEnds } from './stream-end-signal.js';
import { watchListeners } from './stream-end-watch.js';
import { closeOwnTabIfIdle, menuUsedOwnTab, pickTab, ping, sendTo, sendToTab } from './work-tab.js';

// storage.local liveState: { mode, tickAt, choices (live-choice.js), space,
// waiting ({ at, why }: a download is due but no tab can do it), signal
// (stream-end-signal.js),
// streams: { vodId: { vodId, channel, channelId (Twitch's number), title, streamedAt, followedAt, live,
// endedAt, messageAt (Twitch's message of the end), endSeenAt (by its API),
// restAfter (its last catch-up left parts, after this one) and restWhy, mutedSec, ranges, mutedSeenAt, lastAt (the last
// catch-up), there, stored, container, fails, final (the last catch-up is
// done), endTries, comparedSec, compareAgainAt, stopped (why), stoppedAt,
// lookAt (the last look at Twitch's API), moved (muted parts now in the real
// saves), unmoved (those with no room there), cleaned (when the rest was
// deleted), cleanAgainAt, refusals (cleanings Twitch didn't allow a look for),
// and for the menu: length (seconds of stream), bytes (downloaded), missing
// (parts), problem, compare ({ at, muted, stored, asked, gone }), steps } } }.
// session liveTask: what a tab is doing, { act, why, vodId, tabId, at }.

/** Listeners for each step (the dev version records them): ({ type, at, vodId, channel, … }). */
export const liveListeners = [];
/** Steps kept for each stream, for the menu's details. */
const STEPS_KEPT = 14;
/** Adds a step to the stream's own short history. The regular catch-ups in a row are one step. */
function noteStep(stream, type, data) {
  const steps = stream.steps || (stream.steps = []);
  const { why, added, muted, stored, mutedSec, moved, unmoved, cleaned, error, ms } = data || {};
  const last = steps[steps.length - 1];
  const at = Date.now();
  if (type === 'catchUp' && last && last.type === type && last.why === why && !last.error && !error)
    Object.assign(last, { at, added: (last.added || 0) + (added || 0), times: (last.times || 1) + 1 });
  else {
    const hole = type === 'hole' ? ms : undefined;
    steps.push({ type, at, why, added, muted, stored, mutedSec, moved, unmoved, cleaned, error, ms: hole });
  }
  stream.steps = steps.slice(-STEPS_KEPT);
}
/** Notes the step, and tells every listener; a listener's problem is ignored. */
const emit = (type, stream, data) => {
  if (type !== 'skip') noteStep(stream, type, data);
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
const END_TRIES = 4;
const END_AGAIN_MS = 25e3;
const MAX_FAILS = 6;
/** Twitch can delete the files a minute after the muting: compared again this much later. */
const COMPARE_AGAIN_MS = 10 * 6e4;
/** Between two tries at deleting what is left of a stream, and how many refusals of Twitch end the wait for its answer. */
const CLEAN_AGAIN_MS = 60 * 6e4;
const MAX_REFUSALS = 3;
/** Still live for Twitch's API this long after its message of the end: the stream was only cut for a moment. */
const RESUMED_MS = 90e3;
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
  Object.assign(stream, { stopped: why, stoppedAt: Date.now() });
  log('info', `live saving: ${stream.channel}'s stream is no longer followed: ${why}`);
  emit('stop', stream, { why });
}

/** What a look at Twitch's API said of a stream being followed (stream-end-watch.js). */
function noteLook(e) {
  if (e.type !== 'look') return;
  updateLive((state) => {
    const s = state.streams[e.vodId];
    if (!s) return false;
    s.lookAt = e.at;
    if (!e.live && !s.endSeenAt) {
      emit('ended', s, {
        endedAt: e.endedAt,
        before: e.before && e.before.at,
        messageAt: s.messageAt || null,
        connected: signal.open,
      });
      if (s.live) s.restAfter = null;
      Object.assign(s, { live: false, endedAt: e.endedAt, endSeenAt: e.at });
    } else if (e.live && !s.live && s.messageAt && e.at - s.messageAt > RESUMED_MS) {
      Object.assign(s, { live: true, messageAt: null, endedAt: null, final: undefined, endTries: 0 });
      emit('resumed', s);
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

/**
 * Twitch's message that a channel's stream is over: its last minutes are
 * downloaded at once. The API says the same later (noteLook).
 */
function noteEnd(channelId, at) {
  updateLive((state) => {
    const s = Object.values(state.streams).find((x) => x.channelId === channelId && x.live && !x.stopped);
    if (!s) return false;
    Object.assign(s, { live: false, messageAt: at, endedAt: at, restAfter: null });
    emit('message', s);
    return true;
  })
    .then((now) => now && liveTick())
    .catch(() => {});
}
endListeners.push(noteEnd);

/** Twitch's numbers of the channels followed, which its messages go by: asked once. */
async function learnIds(streams) {
  const logins = [...new Set(streams.filter((s) => !s.channelId).map((s) => s.channel))].slice(0, GQL_MAX_FIELDS);
  if (!logins.length) return;
  const fields = logins.map((login, i) => `c${i}: user(login: ${JSON.stringify(login)}) { id }`);
  const { data } = await gqlJson(`query { ${fields.join(' ')} }`);
  await updateLive((state) => {
    for (const s of Object.values(state.streams)) {
      const user = data && data[`c${logins.indexOf(s.channel)}`];
      if (user) s.channelId = String(user.id);
    }
  });
}
/** Waits for the message of the end of every stream followed. */
async function listen() {
  const read = async () => {
    const { liveState } = await api.storage.local.get({ liveState: null });
    return liveState && followedLive(liveState).map((id) => liveState.streams[id]);
  };
  const before = await read();
  if (!before) return;
  await learnIds(before).catch((e) => log('info', `live saving: no channel numbers from Twitch: ${e.message}`));
  waitForEnds((await read()).map((s) => s.channelId).filter(Boolean));
  await updateLive((state) => {
    state.signal = Object.assign({}, signal);
  });
}

/** Whether sound of a stream still waits in storage. */
const holds = (s) => s.stored > 0 && !s.cleaned;
/**
 * When what is left of a stream is deleted: LIVE_WAIT_HOURS after its end. Of
 * one left before its end, whose end may never be known (its channel isn't
 * looked at any more): as long after the last thing known of it.
 */
export const cleanAt = (s) =>
  s.cleanAgainAt || (s.endedAt || Math.max(s.lookAt || 0, s.lastAt || 0, s.stoppedAt || 0)) + LIVE_WAIT_HOURS * 36e5;

/**
 * What to do for a stream now: { act, why }, or null. `slept`: the last look
 * was long ago. A stream left before its end still has its muted parts moved,
 * and the rest deleted.
 */
export function dueFor(s, now, slept) {
  const rest = s.restAfter != null;
  if (!s.stopped && !s.live && !s.final)
    return s.endTries && !rest && now - s.lastAt < END_AGAIN_MS ? null : { act: 'catchUp', why: 'end' };
  if (s.final || s.stopped) {
    if (!holds(s)) return null;
    if (!s.live && s.mutedSec > (s.comparedSec || 0)) return { act: 'compare', why: 'muted' };
    if (s.compareAgainAt && now >= s.compareAgainAt) return { act: 'compare', why: 'later' };
    return now >= cleanAt(s) ? { act: 'clean', why: 'waited' } : null;
  }
  if (!s.lastAt) return { act: 'catchUp', why: 'first' };
  if (rest) return { act: 'catchUp', why: s.restWhy };
  if (now - s.lastAt < LIVE_EVERY_MINUTES * 6e4 - EARLY_MS) return null;
  return { act: 'catchUp', why: slept ? 'awake again' : `${LIVE_EVERY_MINUTES} minutes` };
}
/** What each task does to a stream, for the log. */
const WHAT = { catchUp: 'caught up with', compare: 'sorted', clean: 'cleaned up' };
/** Last catch-ups first, then what Twitch may be deleting, then the rest, and deletions. */
const ORDER = { end: 0, muted: 1, waited: 3 };

/**
 * Chooses the streams to follow, among those auto-save knows are live, and
 * leaves those that shouldn't be any more.
 * - In automatic, a stream begun is followed to its end even if its channel is
 *   no longer chosen, unless space gets short (placesFor). Channels ticked by
 *   the user are never left out.
 * - One left because of a setting is taken up when its channel is chosen again.
 *   Until then, it says why its channel isn't chosen now, not what it was before.
 */
function choose(state, settings, autoState, channels) {
  state.choices = chooseLive(settings, autoState, channels);
  const by = new Map(state.choices.map((c) => [c.login, c]));
  for (const s of following(state)) {
    const c = by.get(s.channel);
    if (!c) stop(s, 'its channel left auto-save');
    else if (c.reason === 'paused' || c.reason === 'unticked') stop(s, `its channel is ${c.reason}`);
  }
  const places = settings.liveSave === 'auto' ? placesFor(state.space) : Infinity;
  if (following(state).length > places && places < LIVE_AT_ONCE) {
    const least = following(state)
      .filter((s) => s.live)
      .sort((a, b) => by.get(a.channel).lost - by.get(b.channel).lost)[0];
    if (least) stop(least, LOW);
  }
  const live = Object.entries((autoState && autoState.vods) || {})
    .filter(([id, v]) => v.live && !v.skip && (!state.streams[id] || canFollow(state.streams[id], by.get(v.channel))))
    .map(([id, v]) => ({ id, v, c: by.get(v.channel) }))
    .filter((x) => x.c && (x.c.chosen || x.c.look))
    .sort((a, b) => b.c.lost - a.c.lost || b.c.muted - a.c.muted || a.id.localeCompare(b.id));
  for (const { id, v, c } of live) {
    if (following(state).length >= places) {
      if (c.look) continue;
      const reason = places < LIVE_AT_ONCE ? 'full' : 'over';
      Object.assign(c, { chosen: false, reason, wanted: c.reason });
      continue;
    }
    const s = (state.streams[id] = Object.assign(
      { vodId: id, channel: v.channel, followedAt: Date.now() },
      state.streams[id],
      { title: v.title || '', streamedAt: Date.parse(v.createdAt) || null, live: true, stopped: undefined },
      { cleaned: undefined, cleanAgainAt: undefined },
    ));
    log('info', `live saving: following ${v.channel}'s stream (VOD ${id})`);
    emit('follow', s, { why: c.wanted || c.reason, streamedAt: s.streamedAt, title: s.title });
  }
  for (const c of state.choices) {
    const now = Object.values(state.streams).filter((s) => s.channel === c.login && s.live);
    c.live = now.some((s) => !s.stopped);
    if (c.live && c.look) Object.assign(c, { chosen: true, reason: c.wanted });
    else if (settings.liveSave === 'auto' && !c.live && now.some((s) => s.stopped === LIVE_KEPT))
      Object.assign(c, { chosen: false, reason: 'lasts' });
  }
  for (const s of Object.values(state.streams)) {
    const c = by.get(s.channel);
    if (s.live && c && !c.chosen && leftBySetting(s)) s.stopped = `its channel is ${c.reason}`;
  }
  const old = Object.values(state.streams)
    .filter((s) => (s.stopped || s.final) && !holds(s))
    .sort((a, b) => b.followedAt - a.followedAt)
    .slice(STREAMS_KEPT);
  for (const s of old) delete state.streams[s.vodId];
}
/** Whether a stream was left because of a setting: its mode, a tick, a pause, or the auto-save list. */
const leftBySetting = (s) => s.stopped === OFF || /^its channel /.test(s.stopped || '');
/**
 * Whether a stream left before is taken up, if its channel is chosen again: when
 * a setting left it, or ticked by the user though Twitch keeps its sound.
 */
const canFollow = (s, c) =>
  leftBySetting(s) || s.stopped === FOUND || (s.stopped === LIVE_KEPT && !!c && c.reason === 'ticked');
/** Why streams stop when live saving is turned off: turned on again, they are taken up. */
const OFF = 'live saving was turned off';
/** Why a stream is left when space gets short. */
const LOW = 'little space is left, and other channels lose more';
/** Why a stream whose sound is stored, but not known here, isn't followed. */
const FOUND = 'found in storage';

/**
 * Sound stored for a stream with no record: the extension was installed again
 * (twitch.tv's storage outlives it). It gets one, so that it is sorted and
 * deleted like the others.
 */
function adoptFound(state) {
  for (const v of (state.space && state.space.vods) || []) {
    if (!v.parts || state.streams[v.vodId]) continue;
    state.streams[v.vodId] = {
      vodId: v.vodId,
      channel: v.channel,
      title: v.title || '',
      streamedAt: v.streamedAt || null,
      followedAt: v.firstAt,
      lastAt: v.lastAt,
      live: false,
      stored: v.parts,
      stopped: FOUND,
    };
  }
}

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

/** Notes why no download can start now, for the menu (null: nothing is in the way). */
const noteWaiting = (why) =>
  updateLive((state) => {
    state.waiting = why
      ? { why, at: (state.waiting && state.waiting.why === why && state.waiting.at) || Date.now() }
      : null;
  });

/**
 * Sends the most urgent task to a Twitch tab. Whether one was sent. `open`:
 * whether a tab may be opened for it. The sound of a VOD that auto-save leaves
 * alone (you deleted it, or watched it whole) isn't moved to the saves.
 */
async function sendNext({ open, autoState, auto }, streams, now, slept) {
  const [next] = streams
    .map((s) => ({ s, due: dueFor(s, now, slept) }))
    .filter((x) => x.due)
    .sort((a, b) => (ORDER[a.due.why] ?? 2) - (ORDER[b.due.why] ?? 2) || (a.s.lastAt || 0) - (b.s.lastAt || 0));
  if (!next) return false;
  const { s, due } = next;
  const { act, why } = due;
  const picked = await pickTab({ open, current: true });
  const tab = picked && picked.tab;
  const known = autoState || {};
  const leave = [known.deleted, known.finished].some((ids) => ids && ids[s.vodId]);
  const task = {
    act,
    why,
    vodId: s.vodId,
    channel: s.channel,
    title: s.title,
    streamedAt: s.streamedAt,
    after: s.restAfter,
    auto: !!auto,
    ranges: s.ranges,
    leave,
    sure: (s.refusals || 0) >= MAX_REFUSALS,
  };
  if (tab)
    await session.set({
      liveTask: { act, why, vodId: s.vodId, channel: s.channel, tabId: tab.id, at: now, mutedSec: s.mutedSec },
    });
  const reply = tab && (await sendTo(picked, { vu: VU_LIVE, task }));
  if (reply && reply.accepted) {
    await noteWaiting(null);
    return true;
  }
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
  log('info', `live saving: ${s.channel}'s stream can't be ${WHAT[act]} now: ${no}`);
  emit('skip', s, { why: no, act });
  if (act === 'catchUp') await noteWaiting(no);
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
    .then(listen)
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
    if (!liveState) return;
    const left = await updateLive((state) => {
      if (state.mode !== 'off') {
        for (const s of following(state)) stop(s, OFF);
        Object.assign(state, { mode: 'off', choices: [], tickAt: 0, waiting: null });
      }
      adoptFound(state);
      return Object.values(state.streams);
    });
    if (!(await taskGoing())) await sendNext({ open: false, autoState }, left, Date.now(), false);
    return;
  }
  const channels = autoList(settings, settings.autoFollowed ? await getFollowed() : null);
  const now = Date.now();
  const { streams, slept } = await updateLive((state) => {
    const hole = state.tickAt && now - state.tickAt > AWAKE_MS ? now - state.tickAt : 0;
    if (hole) for (const s of following(state)) emit('hole', s, { ms: hole });
    choose(state, settings, autoState, channels);
    adoptFound(state);
    Object.assign(state, { mode: settings.liveSave, tickAt: now });
    return { streams: Object.values(state.streams), slept: hole > 0 };
  });
  if (await taskGoing()) return;
  await sendNext({ open: settings.autoOpenTab, autoState, auto: settings.liveSave === 'auto' }, streams, now, slept);
}

/** Notes a finished catch-up in the stream's record. Without space it isn't a failure: streams that end make some. */
function noteCatchUp(s, r, task) {
  s.lastAt = task.at;
  if (r.left || /^subscriber-only/.test(r.error)) {
    stop(s, r.left || r.error);
    return;
  }
  const whole = !r.error && !r.failed && !r.full;
  const more = !r.error && !r.full && r.rest > 0;
  Object.assign(s, { restAfter: more ? r.last : null, restWhy: task.why });
  s.problem = r.full ? 'no space left' : r.error || (r.failed && r.why) || null;
  s.bytes = (s.bytes || 0) + (r.bytes || 0);
  if (!r.full) s.fails = whole ? 0 : (s.fails || 0) + 1;
  if (!r.error)
    Object.assign(s, {
      there: r.there,
      stored: r.had + r.added,
      container: r.container,
      vod: r.vod,
      length: r.length,
      missing: more ? 0 : r.there - r.had - r.added,
    });
  if (more) return;
  if (task.why === 'end') {
    s.endTries = (s.endTries || 0) + 1;
    const all = whole && r.had + r.added + (r.gone || 0) >= r.there;
    if ((all && r.ended) || s.endTries >= END_TRIES) s.final = Date.now();
  } else if (s.fails >= MAX_FAILS)
    stop(s, `${MAX_FAILS} catch-ups in a row failed: ${r.error || r.why || 'no space left'}`);
}

/**
 * A comparison, in short: `gone`, among the `asked` muted parts that are stored,
 * those Twitch has in no file any more (null when some questions got no answer).
 */
function compared(r) {
  const kept = r.parts.filter((p) => p[1]);
  return {
    at: Date.now(),
    muted: r.muted,
    stored: r.stored,
    asked: kept.length,
    gone: r.silent ? null : kept.filter((p) => !p[2]).length,
  };
}

/** Notes what was moved to the real saves, and what they had no room for. */
function noteMoved(s, r) {
  if (r.moved === undefined) return;
  s.moved = (s.moved || 0) + r.moved;
  s.unmoved = r.unmoved || 0;
}

/**
 * Notes the end of a cleaning. Tried again later when it failed, or while muted
 * parts have no room in the real saves.
 */
function noteCleaned(s, r) {
  if (r.refused) s.refusals = (s.refusals || 0) + 1;
  if (r.error || r.unmoved) s.cleanAgainAt = Date.now() + CLEAN_AGAIN_MS;
  else Object.assign(s, { cleaned: Date.now(), cleanAgainAt: null });
}

/**
 * Tells auto-save what live saving kept of a VOD: `rescued`, the parts Twitch
 * no longer has, which still count as this channel's losses (live-choice.js),
 * or saving it live would be what stops it from being saved live. A check that
 * found parts gone before they were moved is done again.
 */
const tellAutoSave = (s, r) =>
  updateState((state) => {
    const v = state.vods[s.vodId];
    if (!v) return;
    const { asked, gone, stored } = s.compare || {};
    if (asked && gone) v.rescued = Math.round((gone / asked) * stored);
    if (r.moved && v.lastRun && !v.running && v.restorable < v.muted)
      Object.assign(v, { done: false, checkedMutedSeconds: null, runMutedSeconds: null, retryAfter: 0 });
  });

/** A tab's report of its task (bridge.js runLive): noted, then the next one goes. */
export async function liveDone(result) {
  const { liveTask: task } = await session.get({ liveTask: null });
  if (!task || !result || String(result.vodId) !== task.vodId || result.act !== task.act) return;
  await session.set({ liveTask: null });
  const changed = await updateLive((state) => {
    const s = state.streams[task.vodId];
    if (result.space) state.space = Object.assign({ at: Date.now() }, result.space);
    if (!s) return null;
    noteMoved(s, result);
    if (task.act === 'compare') {
      if (!result.error && result.parts) s.compare = compared(result);
      s.compareTries = result.error ? (s.compareTries || 0) + 1 : 0;
      if (!result.error || s.compareTries >= END_TRIES) {
        s.comparedSec = task.mutedSec;
        s.compareAgainAt = task.why === 'later' ? null : Date.now() + COMPARE_AGAIN_MS;
      }
    } else if (task.act === 'clean') noteCleaned(s, result);
    else noteCatchUp(s, result, task);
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
    const moved = result.moved ? `, ${result.moved} moved to the saved audio` : '';
    log(
      'info',
      act !== 'catchUp'
        ? `live saving: ${s.channel}'s VOD ${vodId}: ${result.error || (act === 'clean' ? `${result.cleaned} parts left were deleted` : `${result.stored} of ${result.muted} muted parts were stored`)}${moved}${result.unmoved ? `, ${result.unmoved} not moved: no room` : ''}`
        : `live saving: ${s.channel}'s stream (${task.why}): ${result.error || result.left || `${result.added} parts added, ${s.stored} of ${s.there} stored`}`,
    );
    return s;
  });
  if (changed && task.act !== 'catchUp') await tellAutoSave(changed, result);
  await liveTick();
  if (!(await session.get({ liveTask: null })).liveTask) await closeOwnTabIfIdle();
}

/** Why a stream isn't followed once its sound was deleted in the menu. */
export const DELETED = 'you deleted it';

/** Asks a Twitch tab about the waiting sound (page-only/live-recorder.js answerLive). */
const askTab = (tabId, live) => sendToTab(tabId, { vu: VU_STORAGE, action: ACTION_LIVE, live });

/**
 * Deletes the sound of streams. One still live is no longer followed: its next
 * catch-up would download everything again. Refused while a tab is at one of
 * them, since it would go on storing.
 */
async function removeLive(vodIds) {
  const at = async () => {
    const { liveTask } = await session.get({ liveTask: null });
    return !!liveTask && vodIds.includes(liveTask.vodId) && (await taskGoing());
  };
  await ticking;
  if (await at()) return { busy: true };
  const picked = await pickTab({ open: true, current: true });
  if (!picked || !picked.tab) return { error: picked && picked.noAccess ? 'no access to twitch.tv' : 'no Twitch tab' };
  const was = await updateLive((state) => {
    const before = {};
    for (const id of vodIds) {
      const s = state.streams[id];
      if (!s) continue;
      before[id] = s.stopped;
      s.stopped = DELETED;
    }
    return before;
  });
  await ticking;
  const busy = await at();
  const reply = busy ? { busy } : (await askTab(picked.tab.id, { act: 'remove', vodIds })) || { error: 'no answer' };
  await updateLive((state) => {
    for (const [id, stopped] of Object.entries(was)) {
      const s = state.streams[id];
      if (!s) continue;
      if (reply.space) {
        Object.assign(s, { stored: 0, unmoved: 0, compare: null });
        emit('stop', s, { why: DELETED });
      } else s.stopped = stopped;
    }
    if (reply.space) state.space = Object.assign({ at: Date.now() }, reply.space);
  });
  if (picked.opened) await menuUsedOwnTab();
  return reply;
}

/**
 * The menu's Live tab: { act: 'progress' } → { going } (parts done of the task
 * going on), 'space' → what is stored, asked only of a Twitch tab already open,
 * 'remove' { vodIds } → { space }, { busy } or { error }.
 */
export async function liveAsk({ act, vodIds }) {
  if (!isDevMode()) return { error: 'unavailable' };
  if (act === 'remove') return removeLive((vodIds || []).map(String));
  if (act === 'progress') {
    const { liveTask } = await session.get({ liveTask: null });
    return (liveTask && (await askTab(liveTask.tabId, { act }))) || { going: null };
  }
  const picked = await pickTab({ open: false, current: true });
  if (!picked || !picked.tab) return { noTab: true };
  const reply = (await askTab(picked.tab.id, { act: 'space' })) || {};
  if (reply.space)
    await updateLive((state) => {
      state.space = Object.assign({ at: Date.now() }, reply.space);
    });
  return reply;
}
