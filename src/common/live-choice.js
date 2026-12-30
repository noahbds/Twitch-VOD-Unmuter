// Shared by the background, the storage worker and the Dev page. Pure: saving
// the sound while a stream is live (docs/IDEAS.md, 21): its limits, and which
// auto-save channels are saved live, with the reason for each.
import { lastingOf } from './channel-lasting.js';
import { isPaused } from './settings-defaults.js';

/** Minutes between two catch-ups of a stream. */
export const LIVE_EVERY_MINUTES = 10;
/** Streams followed at once. The prototype follows one; the design says 5 in automatic. */
export const LIVE_AT_ONCE = 1;
/** The most the sound of streams not over yet may take. What waits after the end is deleted within hours. */
export const LIVE_LIMIT_BYTES = 4e9;
/** Left free in twitch.tv's storage for the real saves and the browser. */
export const LIVE_KEEP_FREE_BYTES = 2e9;
/** How long sound that wasn't muted is kept after the stream. */
export const LIVE_WAIT_HOURS = 3;

/** Why a channel is saved live (the first two), or isn't. */
export const LIVE_REASONS = {
  ticked: 'ticked by you',
  lost: 'it lost sound before',
  unticked: 'not ticked',
  lasts: 'Twitch keeps its sound: not needed',
  whole: 'muted before, but nothing was lost',
  unmuted: 'never seen muted',
  unknown: 'no finished stream seen yet',
  paused: 'auto-save is paused for it',
  over: 'too many streams at once',
  full: 'no space left',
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
    const gone = v.lastRun && !v.error ? Math.max(0, (v.muted || 0) - (v.restorable || 0)) : 0;
    out.lost += Math.max(gone, v.rescued || 0);
  }
  return out;
}

/** Whether a channel would be saved live, and why: { chosen, reason, vods, muted, lost }. */
function verdict(settings, state, login) {
  const known = lossesOf(state, login);
  const say = (chosen, reason) => Object.assign({ login, chosen, reason }, known);
  if (isPaused(settings, login)) return say(false, 'paused');
  if (settings.liveSave === 'manual') {
    const ticked = !!((settings.channelRules || {})[login] || {}).live;
    return say(ticked, ticked ? 'ticked' : 'unticked');
  }
  if (lastingOf((state.channels || {})[login]) === 'long') return say(false, 'lasts');
  if (known.lost) return say(true, 'lost');
  if (known.muted) return say(false, 'whole');
  return say(false, known.vods ? 'unmuted' : 'unknown');
}

/**
 * Every auto-save channel, those that lose the most first: [{ login, chosen,
 * reason (LIVE_REASONS), vods, muted, lost }]. `channels`: the auto-save list,
 * paused ones too; `state`: auto-save's (background-state.js).
 */
export const chooseLive = (settings, state, channels) =>
  channels
    .map((login) => verdict(settings, state || {}, login))
    .sort((a, b) => b.chosen - a.chosen || b.lost - a.lost || a.login.localeCompare(b.login));
