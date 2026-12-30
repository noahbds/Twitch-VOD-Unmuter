// Menu, Live tab. Pure: what the background's record of live saving
// (background/live-save.js liveState) means, in words (live-words.js).
import {
  chooseLive,
  LIVE_BYTES_PER_HOUR,
  LIVE_EVERY_MINUTES,
  LIVE_LIMIT_BYTES,
  LIVE_WAIT_HOURS,
  lossesOf,
  weekBytes,
} from '../../../common/live-choice.js';
import { listed, timeAgo } from '../../../common/format.js';
import { cleanRules } from '../../../common/settings-defaults.js';
import { t, tn } from '../../../common/translate.js';
import { size } from '../saved/saved-model.js';
import { inText, lengthText, parts, reasonText, stepText, whyText } from './live-words.js';

/** The channel rules with `live` set as `ticks` ({ login: boolean }) say. */
export function withTicks(rules, ticks) {
  const out = Object.assign({}, rules);
  for (const [login, on] of Object.entries(ticks))
    out[login] = Object.assign({}, out[login], { live: on ? true : undefined });
  return cleanRules(out);
}

/** When the next catch-up of a stream is due. */
const nextAt = (s) => (s.lastAt || 0) + LIVE_EVERY_MINUTES * 6e4;
/** Whether a stream is still followed. */
const isFollowed = (s) => !s.stopped && !s.final;

/** When what is left of a stream is deleted, as background/live-save.js cleanAt; null while that isn't known. */
const goneAt = (s) => s.cleanAgainAt || (s.endedAt ? s.endedAt + LIVE_WAIT_HOURS * 36e5 : null);
/** "The rest is deleted in 2 h 10 min.", once the stream is over. */
const restText = (s, now) =>
  s.cleaned || !goneAt(s) ? '' : t('The rest is deleted {when}.', { when: inText(goneAt(s), now) });
/** Sentences in a row. */
const said = (...texts) => texts.filter(Boolean).join(' ');

/** What came of a stream whose VOD Twitch muted: { text, tone }, or null while its sound isn't sorted. */
function mutedOutcome(s, now) {
  const c = s.compare,
    muted = t('Twitch muted {time}.', { time: lengthText(s.mutedSec) });
  if (s.unmoved)
    return {
      text: said(
        muted,
        tn(
          s.unmoved,
          'No room for {n} part in your saved audio: kept here, tried again every hour.',
          'No room for {n} parts in your saved audio: kept here, tried again every hour.',
        ),
      ),
      tone: 'bad',
    };
  if (!c || !c.muted)
    return s.final && !c ? { text: said(muted, t('Moving that sound to your saved audio next.')), tone: 'run' } : null;
  if (!c.stored) return { text: said(muted, t('None of that sound was stored.')), tone: 'bad' };
  if (!s.moved) return null;
  if (c.stored >= c.muted)
    return { text: said(muted, t('That sound is now in your saved audio.'), restText(s, now)), tone: 'ok' };
  return {
    text: said(
      muted,
      t('{n} of {total} parts are now in your saved audio.', { n: c.stored, total: c.muted }),
      restText(s, now),
    ),
    tone: 'bad',
  };
}

/** What came of a stream: { text, tone: run | ok | bad | '' }. `task`: what a tab is doing now, or null. */
export function outcomeOf(s, { now, task }) {
  if (task && task.vodId === s.vodId) {
    if (task.act === 'compare') return { text: t('Moving the muted sound to your saved audio…'), tone: 'run' };
    if (task.act === 'clean') return { text: t('Deleting what was not muted…'), tone: 'run' };
    return { text: task.why === 'end' ? t('Stream over: getting the last minutes…') : t('Downloading…'), tone: 'run' };
  }
  const muted = s.mutedSec ? mutedOutcome(s, now) : null;
  if (muted) return muted;
  if (s.stopped) return { text: t('No longer saved live: {why}', { why: whyText(s.stopped) }), tone: '' };
  if (s.final) {
    if (s.missing || s.stored < s.there)
      return {
        text: tn(s.there - s.stored, 'Stream over: {n} part missing', 'Stream over: {n} parts missing'),
        tone: 'bad',
      };
    return {
      text: said(
        t('Stream over, all of it is stored.'),
        s.mutedSec ? '' : t('Nothing muted so far.'),
        s.cleaned || !goneAt(s) ? '' : t('Deleted {when} if nothing is.', { when: inText(goneAt(s), now) }),
      ),
      tone: 'ok',
    };
  }
  if (!s.live) return { text: t('Stream over: the last minutes are next'), tone: 'run' };
  const when = inText(nextAt(s), now);
  if (s.problem)
    return {
      text: t('Last download incomplete ({why}). Next one {when}', { why: whyText(s.problem), when }),
      tone: 'bad',
    };
  if (!s.lastAt || s.restAfter != null) return { text: t('Getting what was streamed so far…'), tone: 'run' };
  return { text: t('Being saved. Next download {when}', { when }), tone: 'run' };
}

/** Seconds of the stream that `n` parts of it last. */
const secondsOf = (s, n) => (s.there ? Math.round(((s.length || 0) * n) / s.there) : 0);
/** How long a stream is still shown once only its muted sound was kept. */
const SHOWN_AFTER_MS = 48 * 36e5;
/** A stream's title, or "chan's stream". */
const titleOf = (x) => x.title || t("{channel}'s stream", { channel: x.channel });

/** A stream's row (liveRows). `bytes`: what is stored of it. */
function streamRow(s, bytes, about) {
  const sec = bytes ? secondsOf(s, Math.max(0, s.stored - (s.moved || 0))) : 0;
  return Object.assign(outcomeOf(s, about), {
    key: s.vodId,
    vodId: s.vodId,
    channel: s.channel,
    title: titleOf(s),
    live: !!s.live,
    first: isFollowed(s),
    muted: !!s.unmoved || (!!s.mutedSec && !s.compare),
    at: s.streamedAt || s.followedAt || 0,
    bytes,
    sec,
    facts: s.cleaned
      ? [t('only the muted sound was kept')]
      : [
          bytes && sec ? t('{time} of sound', { time: lengthText(sec) }) : '',
          bytes ? size(bytes) : t('nothing stored yet'),
        ],
    busy: !!about.task && about.task.vodId === s.vodId,
  });
}

/**
 * The recordings to show: { key, vodId, channel, title, live, at, facts, text,
 * tone, bytes, sec, busy }, those being saved first, then the newest. Streams
 * left with nothing stored are not shown, unless their muted sound went to the
 * real saves lately. What is stored without a record any
 * more (only the last 40 streams have one) still is: it takes room.
 */
export function liveRows(state, about) {
  const stored = new Map((((state && state.space) || {}).vods || []).map((v) => [String(v.vodId), v]));
  const streams = Object.values((state && state.streams) || {});
  const known = new Set(streams.map((s) => s.vodId));
  const rows = streams
    .filter((s) => isFollowed(s) || stored.has(s.vodId) || (s.moved && about.now - s.cleaned < SHOWN_AFTER_MS))
    .map((s) => streamRow(s, (stored.get(s.vodId) || {}).bytes || 0, about));
  for (const [vodId, v] of stored)
    if (!known.has(vodId))
      rows.push({
        muted: true,
        key: vodId,
        vodId,
        channel: v.channel,
        title: titleOf(v),
        live: false,
        first: false,
        at: v.streamedAt || v.firstAt || 0,
        bytes: v.bytes,
        sec: 0,
        facts: [size(v.bytes)],
        text: t('An older stream'),
        tone: '',
        busy: false,
      });
  return rows.sort((a, b) => b.first - a.first || b.at - a.at);
}

/** Why nothing can be downloaded now, and what to do about it. */
function waitingText(why) {
  if (why === 'no Twitch tab')
    return t('No Twitch tab is open. Open one, or turn on "Open a Twitch tab if needed" in Auto-save.');
  if (why === 'the open Twitch tabs run older code')
    return t('Your Twitch tabs were open before the extension changed. Reload one.');
  if (why === 'no access to twitch.tv') return t("The extension isn't allowed on twitch.tv.");
  return t('The Twitch tab is busy or does not answer.');
}

/** A card: what is going on, more about it, how it looks, and how far it is. */
const card = (title, detail, tone = '', percent = null) => ({ title, detail, tone, percent });
/** The card while a tab does something (background/live-save.js liveTask, and how far it is). */
function taskCard(task, going, channel) {
  if (task.act === 'compare')
    return card(
      t("Sorting {channel}'s VOD", { channel }),
      t('Twitch muted it: the muted sound goes to your saved audio, like any other save.'),
      'run',
    );
  if (task.act === 'clean')
    return card(t("Cleaning up {channel}'s stream", { channel }), t('What was not muted is deleted.'), 'run');
  const todo = going && going.vodId === task.vodId && going.todo,
    done = todo && Math.min(going.done, todo);
  return card(
    task.why === 'end'
      ? t("Getting the end of {channel}'s stream", { channel })
      : t("Downloading {channel}'s stream", { channel }),
    todo ? tn(todo, '{done} of {n} part', '{done} of {n} parts', { done }) : t('Reading the list of parts…'),
    'run',
    todo ? Math.round((done / todo) * 100) : null,
  );
}

/**
 * The card at the top: { title, detail, tone, percent (of the download going
 * on, or null) }. `on`: auto-save is on; `task` and `going`: what a tab is
 * doing.
 */
export function liveCard(state, { mode, on, now, task, going, name }) {
  if (mode === 'off')
    return card(
      t('Off'),
      t(
        'Twitch often deletes the sound as soon as it mutes a VOD. Turned on, the sound is stored while the stream is still live, before that can happen.',
      ),
    );
  if (!on)
    return card(t('Auto-save is off'), t('Add channels in Auto-save first: live saving chooses among them.'), 'bad');
  if (task) return taskCard(task, going, name(task.channel));
  if (state && state.waiting)
    return card(
      t('Waiting to download'),
      said(waitingText(state.waiting.why), `(${timeAgo(state.waiting.at)})`),
      'bad',
    );
  const live = Object.values((state && state.streams) || {}).filter((x) => x.live && isFollowed(x));
  if (live.length) {
    const soonest = Math.min(...live.map(nextAt));
    return card(
      live.length < 3
        ? t('Saving {channel} live', { channel: listed(live.map((s) => name(s.channel))) })
        : tn(live.length, 'Saving {n} stream live', 'Saving {n} streams live'),
      live.some((s) => !s.lastAt)
        ? t('The first download starts in a moment.')
        : t('Stored up to {ago} · next download {when}', {
            ago: timeAgo(Math.min(...live.map((s) => s.lastAt))),
            when: inText(soonest, now),
          }),
      'run',
    );
  }
  if (((state && state.choices) || []).some((c) => c.chosen))
    return card(t('Ready'), t('None of the chosen channels is live. It starts by itself when one is.'));
  return card(
    t('No channel chosen'),
    mode === 'manual'
      ? t('Tick at least one channel below.')
      : t(
          'Automatic takes the channels Twitch muted before, and new ones. None of yours needs it so far. To choose yourself, pick "I choose".',
        ),
  );
}

/**
 * The room taken: { text, percent, sub, full }. Only the sound of streams not
 * over yet counts against the limit; what waits after the end is said apart.
 */
export function roomOf(state) {
  const space = (state && state.space) || { bytes: 0, limit: LIVE_LIMIT_BYTES, vods: [] };
  const limit = space.limit || LIVE_LIMIT_BYTES;
  const before = space.before ?? space.bytes;
  const left = Math.max(0, limit - before);
  const after = space.bytes - before;
  const full = left < 2e8;
  return {
    text: t('{size} of {limit}', { size: size(before), limit: size(limit) }),
    percent: Math.min(100, (before / limit) * 100),
    full,
    sub: full
      ? t('Nearly full: new sound soon stops being stored.')
      : [
          t('Room for about {n} h more of live sound', { n: Math.floor(left / LIVE_BYTES_PER_HOUR) }),
          after > 0 ? t('{size} of ended streams not counted', { size: size(after) }) : '',
        ]
          .filter(Boolean)
          .join(' · '),
  };
}

/** What auto-save knows of a channel's losses, in words. `c`: live-choice.js chooseLive. */
const knownText = (c) =>
  c.lost
    ? tn(c.lost, 'lost {n} part lately', 'lost {n} parts lately')
    : reasonText(c.muted ? 'whole' : c.vods ? 'unmuted' : 'unknown');

/**
 * Every channel, chosen ones first: { login, name, picture, chosen, live, text
 * }. `rows`: the Auto-save tab's; `autoState`: what a week of it would cost.
 */
export function choiceRows(state, rows, { mode, rules, autoState, now }) {
  const by = new Map(((state && state.choices) || []).map((c) => [c.login, c]));
  return rows
    .filter((r) => r.kind !== 'leftOut')
    .map((r) => {
      const c = by.get(r.login);
      const plain = c && (c.reason === 'lost' || (mode === 'manual' && ['ticked', 'unticked'].includes(c.reason)));
      const why = !c
        ? ''
        : c.reason === 'unticked' && c.lasts
          ? reasonText('lasts')
          : plain
            ? knownText(c)
            : reasonText(c.reason);
      const week = weekBytes(autoState, r.login, now);
      return {
        key: r.login,
        login: r.login,
        name: r.name,
        picture: r.picture,
        live: !!r.live,
        chosen: mode === 'manual' ? !!(rules[r.login] || {}).live : !!c && c.chosen,
        text: [why, week ? t('about {size} a week', { size: size(week) }) : ''].filter(Boolean).join(' · '),
      };
    })
    .sort((a, b) => b.chosen - a.chosen);
}

/** What automatic would download in a day with these channels, in bytes (0: not known). */
export const dayBytes = (settings, autoState, logins, now) =>
  chooseLive(Object.assign({}, settings, { liveSave: 'auto' }), autoState, logins)
    .filter((c) => c.chosen)
    .reduce((n, c) => n + weekBytes(autoState, c.login, now) / 7, 0);
/** Parts of these channels that were gone before auto-save could save them. */
export const lostParts = (autoState, logins) => logins.reduce((n, l) => n + lossesOf(autoState, l).lost, 0);
/** Parts live saving kept, that Twitch had deleted. */
export const rescuedParts = (autoState) =>
  Object.values((autoState && autoState.vods) || {}).reduce((n, v) => n + (v.rescued || 0), 0);

/** What Twitch still had of the muted sound at the last check, or ''. */
function twitchHas(c) {
  if (!c || !c.asked || c.gone === null) return '';
  if (c.gone === c.asked) return t('Deleted: only your copy is left');
  return c.gone
    ? t('{n} of {total} checked parts deleted', { n: c.gone, total: c.asked })
    : t('Still there at the last check');
}

/** What became of the sound that wasn't muted, or '' while the stream is live. */
function restOf(s, row, now) {
  if (s.cleaned) return t('deleted: {ago}', { ago: timeAgo(s.cleaned) });
  return goneAt(s) && row.bytes ? t('deleted {when}', { when: inText(goneAt(s), now) }) : '';
}

/** A recording's details: { facts: [[name, value]], steps: [{ at, text, bad }] }, the newest step first. */
export function liveDetails(row, state, now) {
  const s = ((state && state.streams) || {})[row.vodId] || {};
  const c = s.compare;
  const facts = [
    [
      t('Stored here'),
      !s.cleaned && row.bytes && [row.sec ? lengthText(row.sec) : '', size(row.bytes)].filter(Boolean).join(', '),
    ],
    [t('In your saved audio'), s.moved && `${parts(s.moved)}, ${lengthText(secondsOf(s, s.moved))}`],
    [t('The rest'), restOf(s, row, now)],
    [t('Parts downloaded'), s.there && t('{n} of {total}', { n: s.stored, total: s.there })],
    [t('Downloaded'), s.bytes && size(s.bytes)],
    [t('Last download'), s.lastAt && timeAgo(s.lastAt)],
    [t('Stream ended'), s.endedAt && timeAgo(s.endedAt)],
    [t('Muted by Twitch'), s.vodId && (s.mutedSec ? lengthText(s.mutedSec) : t('nothing so far'))],
    [t('Muted parts stored'), c && c.muted && t('{n} of {total}', { n: c.stored, total: c.muted })],
    [t("Twitch's own files"), twitchHas(c)],
  ].filter(([, value]) => value);
  const steps = (s.steps || []).map((e) => ({ at: e.at, text: stepText(e), bad: !!e.error })).reverse();
  return { facts, steps };
}
