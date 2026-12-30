// Menu, Live tab. Pure: the words for what the background notes of live saving
// (background/live-save.js): its reasons, a stream's history, times and sizes.
// The background writes its reasons in English: they are translated here.
import { LIVE_KEPT } from '../../../common/live-choice.js';
import { shownError } from '../../../common/stored-errors.js';
import { t, tn } from '../../../common/translate.js';

/** "1 part", "3 parts". */
export const parts = (n) => tn(n, '{n} part', '{n} parts');
/** Two digits: "05". */
const pad = (n) => String(n).padStart(2, '0');
/** Seconds: "42s", "12 min", "2h 05m". */
export function lengthText(sec) {
  if (sec < 60) return t('{s}s', { s: Math.max(0, Math.round(sec)) });
  const m = Math.round(sec / 60);
  return m < 60 ? t('{n} min', { n: m }) : t('{h}h {m}m', { h: Math.floor(m / 60), m: pad(m % 60) });
}
/** When a time to come is: "in 4 min", "in a moment". */
export const inText = (at, now) =>
  at - now < 6e4 ? t('in a moment') : t('in {time}', { time: lengthText((at - now) / 1000) });

/** Why a channel is saved live, or isn't (common/live-choice.js LIVE_REASONS). */
export function reasonText(reason) {
  const known = {
    ticked: () => t('ticked by you'),
    lost: () => t('it lost sound before'),
    muted: () => t('muted before: its sound could be lost'),
    unticked: () => t('not ticked'),
    lasts: () => t('Twitch keeps its sound: not needed'),
    whole: () => t('muted before, but nothing was lost'),
    unmuted: () => t('never seen muted'),
    unknown: () => t('no finished stream seen yet'),
    paused: () => t('auto-save is paused for it'),
    over: () => t('chosen, but 6 other streams come first'),
    full: () => t('little space is left: channels that lose more come first'),
  }[reason];
  return known ? known() : reason;
}

/** Why a stream isn't saved any more, or what stopped a download. */
export function whyText(why) {
  const known = {
    'live saving was turned off': () => t('saving during the stream was turned off'),
    [LIVE_KEPT]: () => t('Twitch keeps its sound: not needed'),
    'you deleted it': () => t('you deleted it'),
    'little space is left, and other channels lose more': () => t('little space is left, and other channels lose more'),
    'its channel left auto-save': () => t('its channel left auto-save'),
    'its channel is paused': () => t('auto-save is paused for it'),
    'its channel is unticked': () => t('its channel is no longer ticked'),
    'found in storage': () => t('stored by an earlier install'),
    'no audio-only file': () => t('Twitch has no sound-only file of it'),
    'no space left': () => t('no space left'),
    timeout: () => t('the Twitch tab did not answer'),
  }[why];
  if (known) return known();
  const channel = /^its channel is (\w+)$/.exec(why);
  if (channel) return reasonText(channel[1]);
  const failed = /catch-ups in a row failed: (.*)$/.exec(why);
  return failed ? t('too many downloads failed ({why})', { why: whyText(failed[1]) }) : shownError(why);
}

/** What a sorting did (moving muted parts to the real saves). */
function sortedText(e) {
  if (e.error) return t('Moving the muted sound failed: {why}', { why: whyText(e.error) });
  if (e.moved)
    return tn(e.moved, '{n} muted part moved to your saved audio', '{n} muted parts moved to your saved audio');
  return t('Checked: {n} of {total} muted parts are stored', { n: e.stored || 0, total: e.muted || 0 });
}
/** What a download brought. */
function downloadText(e) {
  if (e.error) return t('Download failed: {why}', { why: whyText(e.error) });
  const values = { parts: parts(e.added || 0) };
  if (e.why === 'first') return t('First download: {parts}', values);
  if (e.why === 'end') return t('Last download: {parts}', values);
  return e.times > 1
    ? tn(e.times, '{n} download: {parts}', '{n} downloads: {parts}', values)
    : t('Download: {parts}', values);
}
/** One line of a stream's history. */
export function stepText(e) {
  const known = {
    follow: () => t('Saving started: {why}', { why: reasonText(e.why) }),
    hole: () => t('Computer asleep or browser closed for {time}', { time: lengthText(e.ms / 1000) }),
    message: () => t('The stream ended'),
    ended: () => t('Twitch confirmed the end of the stream'),
    resumed: () => t('The stream started again'),
    muted: () => t('Twitch muted {time}', { time: lengthText(e.mutedSec) }),
    stop: () => t('No longer saved live: {why}', { why: whyText(e.why) }),
    compare: () => sortedText(e),
    clean: () =>
      e.error
        ? t('Clean-up put off: {why}', { why: whyText(e.error) })
        : tn(e.cleaned || 0, '{n} part that was not muted deleted', '{n} parts that were not muted deleted'),
  }[e.type];
  return known ? known() : downloadText(e);
}
