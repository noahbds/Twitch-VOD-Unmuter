// Shared by the background, the storage worker, the menu and the Dev page. Pure: saving
// the sound while a stream is live (docs/IDEAS.md, 21): its limits, and which
// auto-save channels are saved live, with the reason for each.
import { lastingOf } from './channel-lasting.js';
import { isPaused } from './settings-defaults.js';

/** Minutes between two catch-ups of a stream. */
export const LIVE_EVERY_MINUTES = 10;
/** Streams followed at once in automatic, those that lose the most first. Channels ticked by the user aren't limited. */
export const LIVE_AT_ONCE = 6;
/** Parts of one catch-up (20 minutes of stream): the rest follows, after any stream that is ending. */
export const LIVE_PARTS_AT_ONCE = 120;
/** The most the sound of streams not over yet may take. What waits after the end is deleted within hours. */
export const LIVE_LIMIT_BYTES = 4e9;
/** What an hour of stream weighs (measured 2026-12-30 on 8 streams: about 85 MB downloaded, 75 MB stored; the dearest 100). */
export const LIVE_BYTES_PER_HOUR = 100e6;
/** Left free in twitch.tv's storage for the real saves and the browser. */
export const LIVE_KEEP_FREE_BYTES = 2e9;
/**
 * Streams that may be followed at once in automatic, with this much room
 * (store-worker/live-db.js liveSpace): fewer and fewer in the last fifth, so
 * that what is left goes to the channels that lose the most.
 */
export function placesFor(space) {
  const limit = (space && space.limit) || LIVE_LIMIT_BYTES;
  const free = ((space && space.room) ?? limit) / LIVE_LIMIT_BYTES;
  return free >= 0.2 ? LIVE_AT_ONCE : Math.max(1, Math.ceil(free * 5 * LIVE_AT_ONCE));
}
/** How long Twitch's API is given to confirm its message of a stream's end. */
const CONFIRM_MS = 10 * 6e4;
/** The VODs of a background record (liveState) being saved live, or whose end isn't confirmed or stored yet. */
export const followedLive = (state) =>
  Object.values((state && state.streams) || {})
    .filter((s) => !s.stopped && (!s.final || (s.messageAt && !s.endSeenAt && Date.now() - s.messageAt < CONFIRM_MS)))
    .map((s) => s.vodId);
/** How long sound that wasn't muted is kept after the stream. */
export const LIVE_WAIT_HOURS = 3;

/**
 * Why automatic leaves an MP4 recording: Twitch keeps a copy of its muted sound.
 * On 20 days of streams (288, 60 channels), 3,492 of the 3,507 parts lost were
 * on .ts recordings. A channel can have both kinds, so each stream is looked at.
 */
export const LIVE_KEPT = "Twitch keeps this kind of recording's sound";

/** Why a channel is saved live (the first three, and `unknown` in automatic), or isn't. */
export const LIVE_REASONS = {
  ticked: 'ticked by you',
  lost: 'it lost sound before',
  muted: 'muted before: its sound could be lost',
  unticked: 'not ticked',
  lasts: 'Twitch keeps its sound: not needed',
  whole: 'muted before, but nothing was lost',
  unmuted: 'never seen muted',
  unknown: 'no finished stream seen yet',
  paused: 'auto-save is paused for it',
  over: 'too many streams at once',
  full: 'little space is left: channels that lose more come first',
};

/**
 * What auto-save knows of a channel's losses: { vods, muted, lost } (parts),
 * from its state's VODs. What only live saving kept counts as lost: without
 * it, it would be (background/live-save.js tellAutoSave).
 */
export function lossesOf(state, login) {
  const out = { vods: 0, muted: 0, lost: 0 };
  for (const v of Object.values((state && state.vods) || {})) {
    if (v.channel !== login || v.live || !v.endedAt) continue;
    out.vods++;
    out.muted += v.muted || 0;
    const gone = v.lastRun && !v.error ? Math.max(0, (v.muted || 0) - (v.restorable || 0) - (v.unknown || 0)) : 0;
    out.lost += Math.max(gone, v.rescued || 0);
  }
  return out;
}

/**
 * Whether live saving is about to move this VOD's new muting (`mutedSec`) to
 * the saves, and has every part: auto-save, started at the same moment, would
 * download the same ones.
 */
export function sortsFirst(liveState, vodId, mutedSec) {
  const s = ((liveState && liveState.streams) || {})[vodId];
  return !!s && !s.stopped && !s.live && !s.cleaned && s.stored > 0 && !s.missing && mutedSec > (s.comparedSec || 0);
}

/** What saving a channel's streams live would have downloaded in the last 7 days, from the VODs auto-save saw. */
export function weekBytes(state, login, now) {
  const from = now - 7 * 864e5;
  let ms = 0;
  for (const v of Object.values((state && state.vods) || {})) {
    const start = Date.parse(v.createdAt);
    if (v.channel !== login || !(start > 0) || (!v.live && !v.endedAt)) continue;
    ms += Math.max(0, (v.live ? now : v.endedAt) - Math.max(start, from));
  }
  return (ms / 36e5) * LIVE_BYTES_PER_HOUR;
}

/**
 * Whether Twitch keeps the sound of a channel's recordings: its last one was an
 * MP4 file, or, when that isn't known, sound was still there days later.
 */
function keepsSound(state, login) {
  const known = Object.values(state.vods || {})
    .filter((v) => v.channel === login && v.endedAt && typeof v.mp4 === 'boolean')
    .sort((a, b) => b.endedAt - a.endedAt)[0];
  return known ? known.mp4 : lastingOf((state.channels || {})[login]) === 'long';
}

/**
 * Whether a channel would be saved live, and why: { chosen, reason, vods, muted,
 * lost }. Automatic takes those muted before, and new ones: waiting for a first
 * loss covered 52% of the lost parts, this 98% (docs/IDEAS.md, 21). `look`: its
 * recordings are usually kept by Twitch, but its stream has to be looked at, as
 * it can be of the other kind (then `wanted` is the reason).
 */
function verdict(settings, state, login) {
  const known = lossesOf(state, login);
  const say = (chosen, reason) => Object.assign({ login, chosen, reason }, known);
  if (isPaused(settings, login)) return say(false, 'paused');
  const lasts = keepsSound(state, login);
  if (settings.liveSave === 'manual') {
    const ticked = !!((settings.channelRules || {})[login] || {}).live;
    return Object.assign(say(ticked, ticked ? 'ticked' : 'unticked'), lasts ? { lasts } : null);
  }
  if (known.vods && !known.muted) return say(false, 'unmuted');
  const wanted = known.lost ? 'lost' : known.muted ? 'muted' : 'unknown';
  return lasts ? Object.assign(say(false, 'lasts'), { look: true, wanted }) : say(true, wanted);
}

/**
 * Every auto-save channel, those that lose the most first, then those muted the
 * most: [{ login, chosen, reason (LIVE_REASONS), vods, muted, lost }]. `channels`: the auto-save list,
 * paused ones too; `state`: auto-save's (background-state.js).
 */
export const chooseLive = (settings, state, channels) =>
  channels
    .map((login) => verdict(settings, state || {}, login))
    .sort((a, b) => b.chosen - a.chosen || b.lost - a.lost || b.muted - a.muted || a.login.localeCompare(b.login));
