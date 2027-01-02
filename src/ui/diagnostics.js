// UI (page MAIN world, in ui.js): the diagnostic report for bug reports, and
// its self-check.

import { settings, ui } from './ui-state.js';
import { unreachableMessage } from './explanations.js';
import { CHANNEL } from '../common/messages.js';
import { agoText } from '../common/format.js';
import { inEnglish, t } from '../common/translate.js';
import { h } from '../common/dom.js';
import { browserName, issueUrl } from '../common/problem-report.js';

/**
 * What the video itself is doing: "stopped at 0 s, nothing to play yet (ready 0
 * of 4), no picture". A black screen shows here.
 */
export function videoLine(v) {
  if (!v) return 'none on this page';
  const ready = v.readyState >= 3 ? 'can play' : v.readyState ? 'waiting for more' : 'nothing to play yet';
  return (
    `${v.ended ? 'ended' : v.paused ? 'paused' : 'playing'} at ${Math.round(v.currentTime || 0)} s, ` +
    `${ready} (ready ${v.readyState} of 4), ${v.videoWidth ? `${v.videoWidth}x${v.videoHeight}` : 'no picture'}` +
    (v.error ? `, error ${v.error.code} ${v.error.message || ''}`.trimEnd() : '')
  );
}

/** What the browser has of the video, and whether it moved since it was at `before` seconds. */
function videoDetails(v, before) {
  const at = v.currentTime || 0;
  const ranges = Array.from({ length: v.buffered.length }, (_, i) => [v.buffered.start(i), v.buffered.end(i)]);
  const here = ranges.find(([from, to]) => from <= at + 0.5 && to > at);
  const ahead = here ? `${Math.round(here[1] - at)} s loaded ahead` : 'nothing loaded at this point';
  const elsewhere = !here && ranges.length ? ` (but ${Math.round(ranges[0][0])}–${Math.round(ranges[0][1])} s is)` : '';
  const moved = at !== before ? 'moving' : v.paused ? 'not moving (paused)' : 'NOT MOVING';
  return `${moved}, ${ahead}${elsewhere}, network state ${v.networkState} of 3${v.seeking ? ', seeking' : ''}`;
}

/** What kind of Twitch page this is, without naming the channel. */
function pageKind() {
  if (ui.vodId) return `VOD ${ui.vodId}`;
  const path = typeof location === 'undefined' ? '/' : location.pathname;
  return path === '/'
    ? 'not a VOD (home page)'
    : /^\/\w+\/?$/.test(path)
      ? 'not a VOD (a channel: live?)'
      : 'not a VOD';
}

/** The message Twitch's player shows over the video, if any. */
function playerMessage() {
  const box = document.querySelector('[data-a-target="player-overlay-content-gate"]');
  return box ? box.textContent.trim().replace(/\s+/g, ' ').slice(0, 200) : '';
}

/** What other code changed in a part's browser functions, in words; '' for nothing. */
function othersLine({ where, info }) {
  const o = info.others || { before: [], after: [] };
  const said = [];
  if (o.before.length) said.push(`${o.before.join(', ')} before the extension`);
  if (o.after.length) said.push(`${o.after.join(', ')} after it`);
  return said.length ? `${where}: ${said.join(', ')}` : '';
}

/** The report's lines about how the video loads: what the player shows, its workers, and each step. */
function loadingLines(replies, workers) {
  const message = playerMessage();
  const others = replies.map(othersLine).filter(Boolean);
  const errors = workers.map((w) => w.error).filter(Boolean);
  const unhooked = workers.filter((w) => !w.hooked && !w.live).length;
  const live = workers.filter((w) => !w.hooked && w.live).length;
  return [
    ...(message ? [`- Twitch's player says: ${message}`] : []),
    `- Tab: opened ${Math.round(performance.now() / 1000)} s ago, ${document.visibilityState}`,
    `- Player workers seen starting: ${workers.length}` +
      (live ? `, ${live} left alone (live page)` : '') +
      (unhooked ? `, ${unhooked} without the extension` : '') +
      (errors.length ? `, errors: ${errors.join('; ')}` : ''),
    `- Browser functions changed by other code: ${others.join('; ') || 'none'}`,
    '- Loading steps:',
    ...replies.flatMap((r) => (r.info.steps || []).map((s) => `  - ${r.where} step ${s}`)),
  ];
}

/** Asks every hook instance of this tab for its part of the report; what came in `timeoutMs`. */
function collectReplies(timeoutMs) {
  return new Promise((resolve) => {
    const id = Math.random().toString(36).slice(2);
    const replies = [];
    const listen = (ev) => {
      const d = ev.data;
      if (d && d.type === 'diag-reply' && d.id === id && (!d.tab || d.tab === window.__vodUnmuterTab)) replies.push(d);
    };
    const ch = new BroadcastChannel(CHANNEL);
    ch.addEventListener('message', listen);
    ch.postMessage({ type: 'diag-request', id });
    setTimeout(() => {
      ch.close();
      resolve(replies);
    }, timeoutMs);
  });
}

/**
 * The report, in English: { text, problems, notes }, with the problems the self-check finds first.
 * `__vodUnmuterWorkers`: the player workers this page started (hook/page-only/worker-injection.js).
 */
export async function buildDiag() {
  const workers = window.__vodUnmuterWorkers || [];
  const video = document.querySelector('video');
  const before = video ? video.currentTime : 0;
  const replies = await collectReplies(700);
  const player = replies.filter((r) => r.where === 'player');
  const all = replies.map((r) => r.info);
  const problems = [];
  const notes = [];
  if (!settings.enabled) problems.push('"Restore muted audio" is turned off');
  if (all.some((i) => i.idb === false))
    problems.push('browser storage (IndexedDB) is blocked here, e.g. a private window: nothing can be saved');
  if (all.some((i) => i.idb === null)) problems.push("the browser's storage for twitch.tv doesn't answer");
  if (all.some((i) => i.storageFull)) problems.push('browser storage for twitch.tv is full: saving stopped');
  if (ui.state && ui.state.type === 'unreachable')
    problems.push(inEnglish(() => unreachableMessage(player.length > 0)));
  if (ui.vodId && !player.length && !(ui.state && ui.state.type === 'restricted'))
    problems.push("the extension isn't running inside Twitch's player on this page");
  if (all.some((i) => i.restricted))
    notes.push('embedded player or mobile site: Twitch only gives the original sound to www.twitch.tv');
  if (all.some((i) => i.aac === false))
    notes.push("this browser can't compress saved audio (no AAC encoder): saves stay lossless");
  const restarts = Math.max(0, ...all.map((i) => (i.store && i.store.restarts) || 0));
  if (restarts) notes.push(`the saved-audio worker stopped and was started again (${restarts})`);
  const st = ui.state || {};
  const reasons = st.reasons
    ? Object.entries(st.reasons)
        .map(([k, v]) => `${k} ${v}`)
        .join(', ')
    : '';
  const sv = st.save || {};
  const host = typeof location !== 'undefined' ? location.hostname : 'www.twitch.tv';
  const lines = [
    '### VOD Unmuter diagnostic report',
    `- Version: ${settings.version || '?'} · ${browserName()} · ${new Date().toISOString()}`,
    `- Page: ${host} · ${pageKind()}`,
    `- Video: ${videoLine(video)}${video ? `; ${videoDetails(video, before)}` : ''}`,
    ...loadingLines(replies, workers),
    `- Settings: restore ${settings.enabled ? 'on' : 'off'}, saving ${settings.saveAudio ? 'on' : 'off'} (${settings.saveMode}, ${settings.saveQuality}, ${settings.maxStorageMB ? `limit ${settings.maxStorageMB} MB` : 'no storage limit'}, ${settings.keepDays ? `keep ${settings.keepDays} days` : 'keep forever'}${settings.deleteHeard && settings.deleteHeard !== 'never' ? `, delete heard: ${settings.deleteHeard} after ${settings.deleteHeardAfter} day(s)` : ''}), ` +
      `counter ${settings.badge ? 'on' : 'off'}, green bar ${settings.recolor ? 'on' : 'off'}, skip muted ${settings.skipMuted ? 'on' : 'off'}, debug ${settings.debug ? 'on' : 'off'}, ${(settings.autoChannels || []).length} auto-save channel(s)${settings.autoFollowed ? ` + ${(settings.followedLogins || []).length} followed` : ''}`,
    st.type === 'result'
      ? `- Result: ${st.quality} · ${st.restored}/${st.muted} unmuted · ${reasons}` +
        (st.endedAt ? ` · stream ended ${inEnglish(() => agoText(Date.now() - st.endedAt))}` : '') +
        ` · saved ${sv.saved || 0}/${sv.savable || 0}` +
        (sv.limitReached ? ' (limit reached)' : '')
      : `- State: ${st.type || 'nothing from the player yet'}`,
    `- Extension parts answering: ${replies.map((r) => r.where).join(', ') || 'none'}`,
    ...replies.flatMap((r) =>
      r.info.jobs.map(
        (j) =>
          `  - ${r.where} job ${j.name}${j.auto ? ' (auto-save)' : ''}${j.current ? ' (playing)' : ''}${j.paused ? ' (paused)' : ''}: ` +
          `${j.muted} muted, ${Object.entries(j.reasons)
            .map(([k, v]) => `${k} ${v}`)
            .join(', ')}, saved ${j.saved}`,
      ),
    ),
    `- Self-check: ${problems.length ? problems.join('; ') : 'OK'}` +
      (notes.length ? ` (notes: ${notes.join('; ')})` : ''),
    '',
    '```',
    ...replies
      .flatMap((r) => r.logs)
      .sort((a, b) => a.t - b.t)
      .slice(-80)
      .map((l) => `${new Date(l.t).toISOString().slice(11, 19)} ${l.level.padEnd(5)} ${l.where}: ${l.text}`),
    '```',
  ];
  return { text: lines.join('\n'), problems, notes };
}

/** Copies `text`: the clipboard API, or else a hidden text field. True when it worked. */
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {}
  const ta = h('textarea', { style: 'position:fixed;opacity:0' });
  ta.value = text;
  document.body.append(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch (e) {
    ok = false;
  }
  ta.remove();
  return ok;
}

/** What the report button says for now, and the button last drawn: the panel is redrawn while it speaks. */
const reporting = { text: '', button: null, timer: 0 };

/** Makes the report button say `text`, for `ms` if given; '' is its own label again. */
function sayOnReportButton(text, ms) {
  clearTimeout(reporting.timer);
  reporting.text = text;
  if (reporting.button) reporting.button.textContent = text || t('Report a problem ↗');
  if (ms) reporting.timer = setTimeout(() => sayOnReportButton(''), ms);
}

/**
 * The "Report a problem" button: opens a GitHub issue with the report filled in.
 * When the browser doesn't open it, the report is copied instead (or written in
 * the console when copying is refused too).
 */
export function reportButton() {
  reporting.button = h(
    'button',
    {
      class: 'vu-link',
      title: t(
        'Opens a public GitHub issue with the technical details filled in. Nothing is published until you submit it.',
      ),
      onclick: async (e) => {
        e.stopPropagation();
        sayOnReportButton(t('Preparing…'));
        const { text } = await buildDiag();
        const tab = window.open(issueUrl(text), '_blank');
        if (tab) {
          tab.opener = null;
          sayOnReportButton('');
          return;
        }
        const copied = await copyText(text);
        sayOnReportButton(copied ? t('Copied ✓ paste it in a GitHub issue') : t("Couldn't copy (see console)"), 8000);
        if (!copied)
          console.log(
            '[VOD Unmuter] · page: the browser refused to open GitHub and to copy the diagnostic report; here it is, to copy by hand:\n\n' +
              text,
          );
      },
    },
    reporting.text || t('Report a problem ↗'),
  );
  return reporting.button;
}
