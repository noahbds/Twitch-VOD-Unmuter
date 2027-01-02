// Background: what each auto-saved VOD gave, the toolbar badge, and the
// optional notifications.
import { api, EMPTY_STATE, log, session, updateState } from './background-state.js';
import { activeList, getFollowed } from './followed-channels.js';
import { noteActivity } from './activity.js';
import { isLagging, MUTE_LATE_HOURS, MUTE_SLACK_SECONDS, noteLasting } from './channel-vods.js';
import { shownError } from '../common/stored-errors.js';
import { t, tn } from '../common/translate.js';
import { noteMuteResult } from '../dev/collect/background/mute-watch.js';

/**
 * Nothing muted yet, in the MUTE_LATE_HOURS after the stream: the tab
 * checks again this often (only when Twitch's API doesn't say: channel-vods.js).
 */
const MUTE_LATE_EVERY_MINUTES = 60;
/**
 * Runs that find parts without an answer (the network failed during the check)
 * before the VOD can be done without them: one of them may never get any.
 */
const MAX_UNKNOWN_RUNS = 10;
/**
 * The API says more is muted than the playlist shows yet: at the end watch's
 * look 2 minutes later (a little less here, not to miss it).
 */
const LAG_RETRY_MINUTES = 1.75;

/**
 * The toolbar icon shows "…" while auto-save runs and "!" when something
 * needs attention (an error on a channel or VOD).
 * A subscriber-only VOD without a subscription is expected, not a problem.
 */
const SUB_ONLY = /subscriber-only/i;
/** Whether a run's error needs the viewer's attention. */
const isProblem = (err) => !!err && !SUB_ONLY.test(err);

/**
 * Dev version: a mark of its own when nothing else is shown
 * (src/dev/collect/background/background-tools.js): async () => { text, title } or null.
 */
export const badgeHooks = { dev: null };

/** Shows the badge from the stored state. Only channels still in the list, and not paused, count. */
export async function refreshBadge() {
  if (!api.action) return;
  const { autoState } = await api.storage.local.get({ autoState: EMPTY_STATE });
  const settings = await api.storage.sync.get({ autoChannels: [], autoFollowed: false, leftOut: [], channelRules: {} });
  const autoChannels = activeList(settings, settings.autoFollowed ? await getFollowed() : null);
  const { autoBusyUntil } = await session.get({ autoBusyUntil: 0 });
  const vods = Object.values(autoState.vods || {}).filter((v) => autoChannels.includes(v.channel));
  const problem =
    autoChannels.some((c) => isProblem((autoState.channels[c] || {}).error)) ||
    vods.some((v) => isProblem(v.error) && v.lastRun && Date.now() - v.lastRun < 36 * 36e5) ||
    !!autoState.note;
  const running = autoBusyUntil > Date.now() || vods.some((v) => v.running);
  const extra = !problem && !running && badgeHooks.dev ? await badgeHooks.dev() : null;
  const text = problem ? '!' : running ? '…' : extra ? extra.text : '';
  try {
    await api.action.setBadgeText({ text });
    await api.action.setBadgeBackgroundColor({ color: problem ? '#dc2626' : extra ? '#b45309' : '#9146ff' });
    await api.action.setTitle({
      title: problem
        ? 'VOD Unmuter: ' + t('auto-save needs attention (open the menu)')
        : running
          ? 'VOD Unmuter: ' + t('auto-saving…')
          : extra
            ? extra.title
            : 'VOD Unmuter',
    });
  } catch (e) {}
}

/** The muted parts Twitch said it no longer has. */
const goneOf = (r) => Math.max(0, (r.muted || 0) - (r.restorable || 0) - (r.unknown || 0));

/**
 * Optional (off by default): one notification per auto-saved VOD. Nothing
 * happens when notifications are blocked.
 */
async function notify(rec, result, before) {
  const { notify: on } = await api.storage.sync.get({ notify: false });
  if (!on || !api.notifications) return;
  const who = rec.channel || t('a channel');
  const gone = goneOf(result);
  let title, message;
  if (!result.ok) {
    title = t('Auto-save failed for {channel}', { channel: who });
    message = result.error ? shownError(result.error) : t('Unknown error. Open the extension menu for details.');
  } else if (result.limitReached) {
    title = t('Storage limit reached ({channel})', { channel: who });
    message = tn(
      result.restorable,
      '{saved} of {n} muted part saved. Raise the limit in the extension menu.',
      '{saved} of {n} muted parts saved. Raise the limit in the extension menu.',
      { saved: result.saved },
    );
  } else if ((result.saved || 0) > (before || 0)) {
    title = t("Saved {channel}'s VOD", { channel: who });
    message =
      tn(result.saved, '{n} muted part saved', '{n} muted parts saved') +
      (gone > 0 ? ` (${tn(gone, '{n} already deleted by Twitch', '{n} already deleted by Twitch')})` : '') +
      (result.tooBig ? ` (${tn(result.tooBig, '{n} only in big files', '{n} only in big files')})` : '') +
      '.';
  } else return;
  try {
    await api.notifications.create('vu-' + result.vodId, {
      type: 'basic',
      iconUrl: api.runtime.getURL('icons/icon-128.png'),
      title,
      message,
    });
  } catch (e) {}
}

/**
 * Records what a Twitch tab's run gave for one VOD (logged, stored, notified;
 * in the dev version, also on the mute watch's timeline).
 * - Done once the stream is over and everything still on Twitch is saved
 *   (originals only ever disappear, so there's nothing more to get later).
 *   Nothing muted yet: Twitch may still mute parts in the hours after the
 *   stream, so keep looking for a while (one small playlist request). All of it
 *   saved: remembered with Twitch's muted total at the time, so the next runs
 *   skip it until Twitch mutes more (channel-vods.js). (The total when the run
 *   started: Twitch may have muted more since.)
 * - What is muted counts as shown in the playlist (a tab from before an
 *   update doesn't say: its muted parts count).
 * - "Small files": the parts only a big file has (`tooBig`) don't count
 *   as restorable, so the VOD can be done without them.
 * - Parts Twitch gave no answer for (`unknown`) may still be there: the VOD
 *   isn't done, and the next runs ask again, MAX_UNKNOWN_RUNS times at most.
 * - The playlist is late, but the parts the API announced were saved already
 *   (`earlySeconds`): looked at again in an hour, not every 2 minutes.
 * - A VOD asked for in the menu (save-asked.js) has its answer.
 * - Subscriber-only without a subscription: retrying every 15 minutes won't
 *   change that. Try again only every 3 hours (in case you subscribe).
 */
export function recordResult(result) {
  noteMuteResult(result).catch(() => {});
  if (result.ok) {
    log(
      'info',
      `VOD ${result.vodId}: ${
        result.muted
          ? `${result.saved || 0} of ${result.restorable || 0} restorable muted parts saved` +
            ` (${((result.bytes || 0) / 1e6).toFixed(1)} MB)` +
            (goneOf(result) ? ` · ${goneOf(result)} of ${result.muted} already deleted by Twitch` : '') +
            (result.unknown ? ` · no answer about ${result.unknown}: asked again at a later run` : '') +
            (result.early ? ` · ${result.early} of them not in the VOD's playlist yet` : '') +
            (result.tooBig ? ` · ${result.tooBig} only in big files: left on Twitch ("Small files")` : '') +
            (result.limitReached ? ' · stopped at the storage limit' : '')
          : 'nothing muted (yet)'
      }`,
    );
  } else
    log(
      SUB_ONLY.test(result.error || '') ? 'info' : 'warn',
      `VOD ${result.vodId}: not saved: ${result.error || 'failed'}`,
    );
  return updateState((state) => {
    const rec = state.vods[result.vodId] || (state.vods[result.vodId] = { channel: '' });
    const before = rec.saved || 0;
    const wasError = rec.error;
    const hadLostAll = !!rec.muted && !rec.restorable;
    const lostAll = !!result.muted && !result.restorable && !result.unknown;
    Promise.resolve().then(() => {
      if (result.ok ? (result.saved || 0) > before || result.limitReached : result.error !== wasError)
        notify(rec, result, before);
      if (!result.ok || (result.saved || 0) > before || result.limitReached || (lostAll && !hadLostAll))
        noteActivity({
          at: Date.now(),
          vodId: String(result.vodId),
          channel: rec.channel || '',
          title: rec.title || '',
          saved: result.saved || 0,
          muted: result.muted || 0,
          restorable: result.restorable || 0,
          unknown: result.unknown || 0,
          bytes: result.bytes || 0,
          error: result.ok ? '' : result.error || 'failed',
          limitReached: !!result.limitReached,
        });
    });
    Object.assign(rec, {
      running: false,
      asked: false,
      lastRun: Date.now(),
      muted: result.muted || 0,
      restorable: (result.restorable || 0) - (result.tooBig || 0),
      tooBig: result.tooBig || 0,
      unknown: result.unknown || 0,
      unknownRuns: result.unknown ? (rec.unknownRuns || 0) + 1 : 0,
      saved: result.saved || 0,
      bytes: result.bytes || 0,
      error: result.ok ? null : result.error || 'failed',
      limitReached: !!result.limitReached,
    });
    if (typeof result.mp4 === 'boolean') rec.mp4 = result.mp4;
    noteLasting(state.channels[rec.channel], rec, result);
    const sentFor = rec.runMutedSeconds ?? null;
    const shown = result.mutedSeconds ?? (rec.muted ? Infinity : 0);
    const notShownYet = !!result.ok && sentFor > shown + (shown ? MUTE_SLACK_SECONDS : 0);
    const whole = !!result.ok && rec.saved >= rec.restorable && !(rec.unknown && rec.unknownRuns < MAX_UNKNOWN_RUNS);
    const covered = whole && shown + (result.earlySeconds || 0) + MUTE_SLACK_SECONDS >= sentFor;
    rec.lagChecks = notShownYet && !covered ? (rec.lagChecks || 0) + 1 : 0;
    if (notShownYet)
      log(
        'info',
        `VOD ${result.vodId}: Twitch's API says ${sentFor} s are muted, but the VOD's playlist shows ${Math.round(shown)} s so far: checked again ${isLagging(rec) ? 'in 2 min' : `in ${MUTE_LATE_EVERY_MINUTES} min`}`,
      );
    const justEnded = rec.endedAt && Date.now() - rec.endedAt < MUTE_LATE_HOURS * 36e5;
    if (whole && !rec.live && !((rec.muted === 0 || notShownYet) && justEnded)) rec.done = true;
    rec.checkedMutedSeconds = whole && (!notShownYet || rec.done) ? sentFor : null;
    rec.retryAfter =
      !result.ok && SUB_ONLY.test(result.error || '')
        ? Date.now() + 3 * 36e5
        : isLagging(rec) && !rec.done
          ? Date.now() + LAG_RETRY_MINUTES * 6e4
          : result.ok && !rec.done && (rec.muted === 0 || notShownYet) && !rec.live
            ? Date.now() + MUTE_LATE_EVERY_MINUTES * 6e4
            : 0;
  });
}
