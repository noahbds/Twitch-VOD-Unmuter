// Menu, Live tab. Pure: what the background's record of live saving
// (background/live-save.js liveState) means, in words. Dev version only, so
// not translated yet (docs/IDEAS.md, 21, step 5).
import { LIVE_EVERY_MINUTES, LIVE_LIMIT_BYTES, LIVE_REASONS } from '../../../common/live-choice.js';
import { cleanRules } from '../../../common/settings-defaults.js';

/** "1 part", "3 parts". */
export const count = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
/** Bytes: "3.4 MB", "87 MB", "1.92 GB". */
export const sizeText = (b) =>
  b >= 1e9 ? `${(b / 1e9).toFixed(2)} GB` : `${(b / 1e6).toFixed(b && b < 1e7 ? 1 : 0)} MB`;
/** Seconds: "42 s", "12 min", "2 h 05 min". */
export function lengthText(sec) {
  if (sec < 60) return `${Math.max(0, Math.round(sec))} s`;
  const m = Math.round(sec / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}
/** How long ago: "just now", "5 min ago", "3 h ago", "2 days ago". */
export function agoText(at, now) {
  const m = Math.round((now - at) / 6e4);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  return m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
}
/** When a time to come is: "in 4 min", "in a moment". */
const inText = (at, now) => (at - now < 6e4 ? 'in a moment' : `in ${Math.round((at - now) / 6e4)} min`);

/** The channel rules with `live` set as `ticks` ({ login: boolean }) say. */
export function withTicks(rules, ticks) {
  const out = Object.assign({}, rules);
  for (const [login, on] of Object.entries(ticks))
    out[login] = Object.assign({}, out[login], { live: on ? true : undefined });
  return cleanRules(out);
}

/** When the next catch-up of a stream is due. */
const nextAt = (s) => (s.lastAt || 0) + LIVE_EVERY_MINUTES * 6e4;
/** Whether a stream still takes the place of the one followed. */
const isFollowed = (s) => !s.stopped && !s.final;

/** What came of a stream: { text, tone: run | ok | bad | '' }. `task`: what a tab is doing now, or null. */
export function outcomeOf(s, { now, task }) {
  const busy = task && task.vodId === s.vodId;
  const c = s.compare;
  const muted = s.mutedSec ? `Twitch muted ${lengthText(s.mutedSec)}` : '';
  if (busy && task.act === 'catchUp')
    return { text: task.why === 'end' ? 'Stream over: getting the last minutes…' : 'Downloading now…', tone: 'run' };
  if (muted && c && c.muted) {
    if (c.stored >= c.muted) return { text: `${muted}: all of that sound is stored`, tone: 'ok' };
    return { text: `${muted}: ${c.stored} of ${count(c.muted, 'part')} stored`, tone: 'bad' };
  }
  if (s.stopped) return { text: `No longer followed: ${s.stopped}`, tone: '' };
  if (muted && s.final) return { text: `${muted}. Checking what is stored…`, tone: 'run' };
  if (s.final)
    return s.missing || s.stored < s.there
      ? { text: `Stream over: ${count(s.there - s.stored, 'part')} missing`, tone: 'bad' }
      : { text: 'Stream over, stored whole. Nothing muted so far', tone: 'ok' };
  if (!s.live) return { text: 'Stream over: the last minutes are next', tone: 'run' };
  if (s.problem)
    return { text: `Last download incomplete (${s.problem}). Next ${inText(nextAt(s), now)}`, tone: 'bad' };
  if (!s.lastAt) return { text: 'First download in a moment', tone: 'run' };
  return { text: `Being saved. Next download ${inText(nextAt(s), now)}`, tone: 'run' };
}

/** Seconds of the stream that are stored. */
const storedSec = (s) => (s.there ? Math.round(((s.length || 0) * s.stored) / s.there) : 0);

/**
 * The recordings to show: { key, vodId, channel, title, live, at, facts, text,
 * tone, bytes, sec, busy }, those being saved first, then the newest. Streams
 * left with nothing stored are not shown. What is stored without a record any
 * more (only the last 40 streams have one) still is: it takes room.
 */
export function liveRows(state, { now, task }) {
  const stored = new Map((((state && state.space) || {}).vods || []).map((v) => [String(v.vodId), v]));
  const streams = Object.values((state && state.streams) || {});
  const known = new Set(streams.map((s) => s.vodId));
  const rows = streams
    .filter((s) => isFollowed(s) || stored.has(s.vodId))
    .map((s) => {
      const bytes = (stored.get(s.vodId) || {}).bytes || 0;
      const sec = storedSec(s);
      return Object.assign(outcomeOf(s, { now, task }), {
        key: s.vodId,
        vodId: s.vodId,
        channel: s.channel,
        title: s.title || `${s.channel}'s stream`,
        live: !!s.live,
        first: isFollowed(s),
        muted: !!s.mutedSec,
        at: s.streamedAt || s.followedAt || 0,
        bytes,
        sec,
        facts: [bytes && sec ? `${lengthText(sec)} of sound` : '', bytes ? sizeText(bytes) : 'nothing stored yet'],
        busy: !!task && task.vodId === s.vodId,
      });
    });
  for (const [vodId, v] of stored)
    if (!known.has(vodId))
      rows.push({
        muted: true,
        key: vodId,
        vodId,
        channel: v.channel,
        title: v.title || `${v.channel}'s stream`,
        live: false,
        first: false,
        at: v.streamedAt || v.firstAt || 0,
        bytes: v.bytes,
        sec: 0,
        facts: [sizeText(v.bytes)],
        text: 'An older stream',
        tone: '',
        busy: false,
      });
  return rows.sort((a, b) => b.first - a.first || b.at - a.at);
}

/** Why nothing can be downloaded now, and what to do about it. */
const WAITING = {
  'no Twitch tab': 'No Twitch tab is open. Open one, or turn on “Open a Twitch tab if needed” in Auto-save.',
  'the open Twitch tabs run older code': 'Your Twitch tabs were open before the extension changed. Reload one.',
  'no access to twitch.tv': "The extension isn't allowed on twitch.tv.",
};

/**
 * The card at the top: { title, detail, tone, percent (of the download going
 * on, or null) }. `on`: auto-save is on; `task` and `going`: what a tab is
 * doing (background/live-save.js liveTask, and how far it is).
 */
export function liveCard(state, { mode, on, now, task, going, name }) {
  const card = (title, detail, tone = '', percent = null) => ({ title, detail, tone, percent });
  if (mode === 'off')
    return card(
      'Off',
      'Twitch often deletes the sound as soon as it mutes a VOD. Turned on, the sound is stored while the stream is still live, before that can happen.',
    );
  if (!on) return card('Auto-save is off', 'Add channels in Auto-save first: live saving chooses among them.', 'bad');
  const s = Object.values((state && state.streams) || {}).find((x) => x.live && isFollowed(x));
  if (task) {
    const parts = going && going.vodId === task.vodId && going.todo;
    const far = parts
      ? `${Math.min(going.done, going.todo)} of ${count(going.todo, 'part')}`
      : 'Reading the list of parts…';
    if (task.act === 'compare')
      return card(
        `Checking ${name(task.channel)}'s VOD`,
        'Twitch muted it: which parts are stored, and what Twitch still has.',
      );
    return card(
      task.why === 'first'
        ? `Catching up with ${name(task.channel)}'s stream`
        : task.why === 'end'
          ? `Getting the end of ${name(task.channel)}'s stream`
          : `Downloading ${name(task.channel)}'s new sound`,
      far,
      'run',
      parts ? Math.round((Math.min(going.done, going.todo) / going.todo) * 100) : null,
    );
  }
  const waiting = state && state.waiting;
  if (waiting)
    return card(
      'Waiting to download',
      `${WAITING[waiting.why] || `Reason: ${waiting.why}.`} Since ${agoText(waiting.at, now)}.`,
      'bad',
    );
  if (s)
    return card(
      `Saving ${name(s.channel)} live`,
      s.lastAt
        ? `Stored up to ${agoText(s.lastAt, now)} · next download ${inText(nextAt(s), now)}`
        : 'The first download starts in a moment.',
      'run',
    );
  const chosen = ((state && state.choices) || []).filter((c) => c.chosen);
  if (chosen.length)
    return card(
      'Ready',
      `None of the ${count(chosen.length, 'chosen channel')} is live. It starts by itself when one is.`,
    );
  return card(
    'No channel chosen',
    mode === 'manual'
      ? 'Tick at least one channel below.'
      : 'Automatic takes channels that already lost sound for good. None of yours has so far. To choose yourself, pick “I choose”.',
  );
}

/** What is stored in all: { text, percent, sub, full }. */
export function roomOf(state, now) {
  const space = (state && state.space) || { bytes: 0, limit: LIVE_LIMIT_BYTES, vods: [] };
  const limit = space.limit || LIVE_LIMIT_BYTES;
  const left = Math.max(0, limit - space.bytes);
  return {
    text: `${sizeText(space.bytes)} of ${sizeText(limit)}`,
    percent: Math.min(100, (space.bytes / limit) * 100),
    full: left < 2e8,
    sub:
      left < 2e8
        ? 'Nearly full: new sound soon stops being stored. Delete recordings you no longer need.'
        : `${count((space.vods || []).length, 'stream')} · room for about ${Math.floor(left / 75e6)} h more${space.at ? ` · checked ${agoText(space.at, now)}` : ''}`,
  };
}

/** Every channel, chosen ones first: { login, name, picture, chosen, live, text }. `rows`: the Auto-save tab's. */
export function choiceRows(state, rows, { mode, rules }) {
  const by = new Map(((state && state.choices) || []).map((c) => [c.login, c]));
  return rows
    .filter((r) => r.kind !== 'leftOut')
    .map((r) => {
      const c = by.get(r.login);
      const known =
        c &&
        (c.lost
          ? `lost ${count(c.lost, 'part')} lately`
          : LIVE_REASONS[c.muted ? 'whole' : c.vods ? 'unmuted' : 'unknown']);
      return {
        key: r.login,
        login: r.login,
        name: r.name,
        picture: r.picture,
        live: !!r.live,
        chosen: mode === 'manual' ? !!(rules[r.login] || {}).live : !!c && c.chosen,
        text: !c
          ? ''
          : c.reason === 'over'
            ? 'chosen, but another stream is being saved: one at a time'
            : mode === 'manual' && c.reason !== 'paused'
              ? known
              : c.reason === 'lost'
                ? known
                : LIVE_REASONS[c.reason] || c.reason,
      };
    })
    .sort((a, b) => b.chosen - a.chosen);
}

/** One line of a stream's history. */
export function stepText(e) {
  if (e.type === 'follow') return `Followed: ${LIVE_REASONS[e.why] || e.why}`;
  if (e.type === 'hole') return `Computer asleep or browser closed for ${lengthText(e.ms / 1000)}`;
  if (e.type === 'ended') return 'The stream ended';
  if (e.type === 'muted') return `Twitch muted ${lengthText(e.mutedSec)}`;
  if (e.type === 'stop') return `No longer followed: ${e.why}`;
  if (e.type === 'compare')
    return e.error
      ? `Check failed: ${e.error}`
      : `Checked: ${e.stored || 0} of ${count(e.muted || 0, 'muted part')} stored`;
  if (e.error) return `Download failed: ${e.error}`;
  const what =
    { first: 'First download', end: 'Last download' }[e.why] || (e.times > 1 ? `${e.times} downloads` : 'Download');
  return `${what}: ${e.added ? `${count(e.added, 'part')} added` : 'nothing new'}`;
}

/** What Twitch still had of the muted sound at the last check, or ''. */
function twitchHas(c) {
  if (!c || !c.asked || c.gone === null) return '';
  if (c.gone === c.asked) return 'Deleted: only your copy is left';
  return c.gone ? `${c.gone} of ${c.asked} checked parts deleted` : 'Still there at the last check';
}

/** A recording's details: { facts: [[name, value]], steps: [{ at, text, bad }] }, the newest step first. */
export function liveDetails(row, state, now) {
  const s = ((state && state.streams) || {})[row.vodId] || {};
  const c = s.compare;
  const facts = [
    [
      'Stored',
      [row.sec ? lengthText(row.sec) : '', row.bytes ? sizeText(row.bytes) : 'nothing'].filter(Boolean).join(', '),
    ],
    s.there ? ['Parts', `${s.stored} of ${s.there}`] : null,
    s.missing ? ['Missing', count(s.missing, 'part')] : null,
    s.bytes ? ['Downloaded', sizeText(s.bytes)] : null,
    s.lastAt ? ['Last download', agoText(s.lastAt, now)] : null,
    s.endedAt ? ['Stream ended', agoText(s.endedAt, now)] : null,
    s.vodId ? ['Muted by Twitch', s.mutedSec ? lengthText(s.mutedSec) : 'nothing so far'] : null,
    c && c.muted ? ['Muted parts stored', `${c.stored} of ${c.muted}`] : null,
    twitchHas(c) ? ["Twitch's own files", twitchHas(c)] : null,
  ].filter(Boolean);
  const steps = (s.steps || []).map((e) => ({ at: e.at, text: stepText(e), bad: !!e.error })).reverse();
  return { facts, steps };
}
