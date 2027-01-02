// Popup: the Help tab. Self-check and diagnostic report: the page part comes
// from an open Twitch tab (the player, saved audio), the auto-save
// part from here.
import { followedTaken, isPaused } from '../../common/settings-defaults.js';
import { shownError } from '../../common/stored-errors.js';
import { browserName, issueUrl } from '../../common/problem-report.js';
import { accessBySite } from '../../common/host-access.js';
import { VU_AUTO_PROGRESS } from '../../common/messages.js';
import { t, tn } from '../../common/translate.js';
import { $, api, askBackground } from '../page-parts/background-request.js';

/**
 * The auto-save part of the report: { lines (in English), problems, notes (both
 * for the status box) }. Only channels still auto-saved count.
 * - Subscriber-only without a subscription is expected: a note, not a problem.
 *   One note for all of them, each channel named once (a channel can have
 *   several such VODs).
 */
async function autoSaveReport() {
  const settings = await api.storage.sync.get({
    autoChannels: [],
    autoFollowed: false,
    leftOut: [],
    channelRules: {},
    autoDownloads: 'all',
  });
  const { autoChannels: own, autoFollowed } = settings;
  const { autoState, followedChannels } = await api.storage.local.get({
    autoState: { vods: {}, channels: {} },
    followedChannels: null,
  });
  const followed = autoFollowed ? followedTaken(settings, followedChannels && followedChannels.logins) : [];
  const autoChannels = [...new Set(own.concat(followed))];
  const paused = autoChannels.filter((c) => isPaused(settings, c)).length;
  const problems = [];
  const notes = [];
  if (autoFollowed && followedChannels && followedChannels.error)
    problems.push(t('channels you follow: {why}', { why: shownError(followedChannels.error) }));
  const lines = [
    `- Auto-save: ${autoChannels.length} channel(s)${paused ? `, ${paused} paused` : ''}` +
      (autoFollowed
        ? ` (${own.length} added by hand, ${followed.length} followed, ${settings.leftOut.length} left out)`
        : '') +
      (settings.autoDownloads === 'small' ? ', small files only' : '') +
      (autoState.lastRun ? `, last run ${new Date(autoState.lastRun).toISOString()}` : ', never run'),
  ];
  for (const login of autoChannels) {
    const ch = (autoState.channels || {})[login] || {};
    if (ch.error) problems.push(t('auto-save {what}: {why}', { what: login, why: shownError(ch.error) }));
  }
  const subOnly = new Set(),
    tnsFailed = new Set(),
    tnsOld = new Set();
  for (const [id, v] of Object.entries(autoState.vods || {})) {
    if (!autoChannels.includes(v.channel)) continue;
    if (v.error && /subscriber-only/i.test(v.error))
      (/loads its code from the web/.test(v.error)
        ? tnsOld
        : /TwitchNoSub is installed/.test(v.error)
          ? tnsFailed
          : subOnly
      ).add(v.channel);
    else if (v.error)
      problems.push(t('auto-save {what}: {why}', { what: `VOD ${id} (${v.channel})`, why: shownError(v.error) }));
    if (v.lastRun)
      lines.push(
        `  - VOD ${id} (${v.channel}): ${v.saved || 0}/${v.restorable || 0} saved of ${v.muted || 0} muted${v.tooBig ? `, ${v.tooBig} only in big files` : ''}${v.error ? ', error: ' + v.error : ''}${v.limitReached ? ', limit reached' : ''}`,
      );
  }
  if (subOnly.size)
    notes.push(
      t("subscriber-only VODs can't be auto-saved without a subscription or TwitchNoSub ({channels})", {
        channels: namesOf(subOnly),
      }),
    );
  if (tnsOld.size)
    notes.push(
      t(
        "TwitchNoSub is installed, but its version for Chrome loads its code from the web, which auto-save won't run: use its newer code from github.com/besuper/TwitchNoSub to auto-save subscriber-only VODs ({channels})",
        { channels: namesOf(tnsOld) },
      ),
    );
  if (tnsFailed.size)
    notes.push(
      t('TwitchNoSub could not open some subscriber-only VODs ({channels})', { channels: namesOf(tnsFailed) }),
    );
  if (autoState.note) problems.push(shownError(autoState.note));
  return { lines, problems, notes };
}

/** How many names the status box shows. */
const SHOWN = 5;
/** "a, b, c and 12 more": the status box stays short. */
function namesOf(set) {
  const all = [...set];
  const more = all.length - SHOWN;
  return more > 0
    ? tn(more, '{names} and {n} more', '{names} and {n} more', { names: all.slice(0, SHOWN).join(', ') })
    : all.join(', ');
}

/** The report's lines only the menu can write: allowed sites, open Twitch tabs, what auto-save does now. */
async function browserLines() {
  const tabs = await api.tabs.query({ url: 'https://www.twitch.tv/*' }).catch(() => []);
  const ours = tabs.filter((x) => /#vod-unmuter-/.test(x.url || '')).length;
  const asleep = tabs.filter((x) => x.discarded).length;
  const loading = tabs.filter((x) => x.status === 'loading').length;
  const run = await api.runtime.sendMessage({ vu: VU_AUTO_PROGRESS }).catch(() => null);
  const doing = !run
    ? 'nothing'
    : run.busy
      ? `saving, ${run.done} of ${run.total} VOD(s) done`
      : run.compressing
        ? 'making saved audio smaller'
        : 'nothing';
  return [
    `- Allowed on: ${await accessBySite(api)}`,
    `- Twitch tabs: ${tabs.length} (${ours} of the extension's own, ${loading} loading, ${asleep} asleep)`,
    `- Auto-save now: ${doing}`,
  ];
}

/** The page's report (from a Twitch tab) and the auto-save part, merged: { text, problems, notes, noTab }. */
async function selfCheck() {
  const [page, auto, browser] = await Promise.all([
    askBackground('diag', null, false),
    autoSaveReport(),
    browserLines(),
  ]);
  const ownLines = [...browser, ...auto.lines].join('\n');
  const problems = [
    ...(page && page.noAccess ? [t("the extension isn't allowed on twitch.tv (click Allow at the top)")] : []),
    ...((page && page.problems) || []).map(shownError),
    ...auto.problems,
  ];
  let text =
    page && page.text
      ? page.text
      : `### VOD Unmuter diagnostic report\n- Version: ${api.runtime.getManifest().version} · ${browserName()} · ${new Date().toISOString()}\n- ${page && page.noAccess ? 'No access to twitch.tv (host permission not granted)' : page && page.noTab ? 'No Twitch tab open' : `Couldn't reach the Twitch page: ${(page && page.error) || 'no reason given'} (open since before the extension was updated or allowed? Reload it)`}`;
  text = text.replace('\n\n```', '\n' + ownLines + '\n\n```');
  if (!text.includes('```')) text += '\n' + ownLines;
  return {
    text,
    problems,
    notes: [...((page && page.notes) || []).map(shownError), ...auto.notes],
    noTab: page && page.noTab,
  };
}

/** Fills the Help tab's status box. */
export async function showStatus() {
  const { problems, notes, noTab } = await selfCheck();
  const box = $('status');
  box.className = 'status-box' + (problems.length ? ' bad' : '');
  box.textContent = problems.length
    ? tn(problems.length, 'Status: {n} problem: {what}', 'Status: {n} problems: {what}', { what: problems.join('; ') })
    : t('Status: OK') +
      (noTab ? ' ' + t('(open a Twitch tab for a full check)') : '') +
      (notes.length ? '. ' + t('Note: {what}', { what: notes.join('; ') }) : '');
  const dot = $('statusDot');
  dot.className = 'status-dot ' + (problems.length ? 'bad' : 'ok');
  dot.title = problems.length
    ? tn(problems.length, '{n} problem: open Help', '{n} problems: open Help')
    : t('Status: OK');
  dot.setAttribute('aria-label', dot.title);
}

// Dev version only (a temporary or unpacked install): the Dev page.
api.storage.local
  .get({ devInstall: false })
  .then(({ devInstall }) => {
    $('devRow').hidden = !devInstall;
  })
  .catch(() => {});
$('openDev').addEventListener('click', () => {
  api.tabs.create({ url: api.runtime.getURL('pages/dev/dev.html') });
  window.close();
});

$('reportProblem').addEventListener('click', async () => {
  const b = $('reportProblem');
  b.disabled = true;
  b.textContent = t('Preparing…');
  try {
    const { text } = await selfCheck();
    await api.tabs.create({ url: issueUrl(text) });
    window.close();
  } finally {
    b.disabled = false;
    b.textContent = t('Report a problem');
  }
});

$('copyDiag').addEventListener('click', async () => {
  const b = $('copyDiag');
  b.textContent = t('Preparing…');
  const { text } = await selfCheck();
  try {
    await navigator.clipboard.writeText(text);
    b.textContent = t('Copied ✓');
  } catch (e) {
    b.textContent = t("Couldn't copy");
  }
  setTimeout(() => {
    b.textContent = t('Copy report');
  }, 3000);
});
