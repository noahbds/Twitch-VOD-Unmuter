// Menu: the Auto-save tab. Reads the settings and auto-save's state, and
// draws its parts (auto-save/) again when they change, once per frame.
import { h as el } from '../../common/dom.js';
import { $, api } from '../page-parts/background-request.js';
import { bindChannelForm, parseChannelLogin } from '../page-parts/channel-input.js';
import { filterChips } from '../page-parts/filter-chips.js';
import { keyedList, onceAFrame } from '../page-parts/keyed-list.js';
import { openSheet } from '../page-parts/sheet.js';
import { timeAgo } from '../../common/format.js';
import { shownError } from '../../common/stored-errors.js';
import { t, tn } from '../../common/translate.js';
import { followedTaken } from '../../common/settings-defaults.js';
import { channelRows, filterCounts, groupProblems, pickRows } from './auto-save/channel-model.js';
import { channelDetails, channelRow, suggestionChips, suggestions } from './auto-save/channel-list.js';
import { saveNow } from './auto-save/channel-actions.js';
import { activityItems, activityRow } from './auto-save/activity.js';
import { drawLiveSave } from './auto-save/live-save-dev.js';
import { startStatusCard } from './auto-save/status-card.js';

const SETTINGS = { autoChannels: [], autoFollowed: false, leftOut: [], channelRules: {}, keepDays: 60 };
const STORED = {
  autoState: { vods: {}, channels: {} },
  followedChannels: null,
  savedCache: null,
  autoHistory: [],
};
/** What was read last. */
let settings = SETTINGS,
  stored = STORED,
  rows = [];
/** What is shown: the filter, and whether every channel is. */
const view = { filter: 'all', showAll: false };
/** The open details panel: { login, box }. */
let sheet = null;

/** A VOD's id when the text is a link to one, else null. */
const vodLink = (text) => (/twitch\.tv\/(?:videos|[^/\s]+\/v(?:ideo)?)\/(\d+)/i.exec(text) || [])[1] || null;
/** Says what came of an action, under the search field. */
function say({ text, bad }) {
  $('autoSaid').hidden = !!bad || !text;
  $('channelError').hidden = !bad;
  $(bad ? 'channelError' : 'autoSaid').textContent = text;
}

const on = {
  say,
  /** Runs an action, and says when the browser can't store the change (synced settings hold little). */
  async act(run) {
    try {
      await run();
    } catch (e) {
      say({ text: t("The browser couldn't store this: too many channels have settings of their own."), bad: true });
      drawnDetails = '';
      draw();
    }
  },
  /** "Details…": over the menu. */
  details(login) {
    const box = el('div');
    sheet = { login, box };
    drawDetails();
    openSheet(t('Channel details'), box);
  },
};
const showRows = keyedList($('channels'), (r) => channelRow(r, on));
const showActivity = keyedList($('activity'), activityRow);
const showProblems = keyedList($('problems'), (p) =>
  el(
    'div',
    { class: 'alert' },
    el('span', null, el('b', null, p.name), el('small', null, p.text)),
    el(
      'button',
      {
        type: 'button',
        'data-act': 'fix',
        onclick: async (e) => {
          e.target.disabled = true;
          if (p.failed.length) say(await saveNow(p.failed));
          else $('checkNow').click();
          e.target.disabled = false;
        },
      },
      t('Try again'),
    ),
  ),
);
const showFilters = filterChips(
  $('autoFilters'),
  { all: t('All'), live: t('Live'), problem: t('Problems'), paused: t('Paused'), leftOut: t('Left out') },
  (key) => {
    view.filter = key;
    draw();
  },
);

/** What was drawn last in the details, so the same isn't drawn again (a list open in it would close). */
let drawnDetails = '';
/** Draws a channel's details, when they are open. */
function drawDetails() {
  if (!sheet) return;
  const { box, login } = sheet;
  const r = rows.find((x) => x.login === login);
  const vods = Object.entries(stored.autoState.vods || {}).filter(([, v]) => v.channel === login);
  const now = JSON.stringify([r, vods, settings.keepDays, settings.channelRules]);
  if (now === drawnDetails && box.childElementCount) return;
  drawnDetails = now;
  box.replaceChildren(
    ...(r
      ? channelDetails(r, { settings, state: stored.autoState }, on).filter(Boolean)
      : [el('p', { class: 'muted' }, t('No longer in the list.'))]),
  );
}

/** "Channels I follow": how many, and when the list was read. */
function followedNote() {
  const f = stored.followedChannels;
  if (!settings.autoFollowed) return '';
  if (!f || !f.at) return t('Not read yet');
  const channels = tn(followedTaken(settings, f.logins).length, '{n} channel', '{n} channels');
  if (f.error) return `${channels} · ${t('last read failed: {why}', { why: shownError(f.error) })}`;
  return [
    channels + (f.partial ? ' ' + t('(the 100 most recent: open a Twitch tab to read the rest)') : ''),
    t('read {ago}', { ago: timeAgo(f.at) }),
  ].join(' · ');
}

/** The problems to show at the top: the channels', and the followed list's. */
function problems() {
  const list = groupProblems(rows).slice(0, 3);
  const f = stored.followedChannels;
  if (settings.autoFollowed && f && f.error)
    list.push({
      key: '*followed',
      name: t('Channels you follow'),
      text: t('Could not be read: {why}', { why: shownError(f.error) }),
      failed: [],
    });
  return list;
}

/** Draws the whole tab from what was read. */
const draw = onceAFrame(() => {
  const text = $('channelInput').value;
  const link = vodLink(text);
  const login = text.trim() ? parseChannelLogin(text) : null;
  const counts = filterCounts(rows);
  const picked = pickRows(rows, {
    filter: view.filter,
    text: link ? '' : /[/.]/.test(text) && login ? login : text,
    showAll: view.showAll,
  });
  $('addButton').textContent = link ? t('Save VOD') : t('Add');
  showFilters(counts, view.filter);
  $('autoFilters').hidden = !rows.length;
  showProblems(problems());
  showRows(picked.rows);
  $('showAll').hidden = !picked.more;
  $('showAll').textContent = tn(picked.more, 'Show {n} more channel', 'Show {n} more channels');
  $('noChannels').hidden = !rows.length || picked.rows.length > 0 || picked.more > 0;
  $('noChannels').textContent = text.trim() ? t('Not in your list. Press Add to auto-save it.') : t('No channel here.');
  const saved = (stored.savedCache || {}).vods || [];
  const chips = text.trim() ? [] : suggestions(saved, rows);
  $('suggest').hidden = !chips.length;
  $('suggest').replaceChildren(...(chips.length ? suggestionChips(chips) : []));
  $('followedNote').textContent = followedNote();
  $('activityBox').hidden = !stored.autoHistory.length;
  if ($('activityBox').open) showActivity(activityItems(stored.autoHistory));
  drawDetails();
});

/** Reads everything again, then draws. */
async function load() {
  [settings, stored] = await Promise.all([api.storage.sync.get(SETTINGS), api.storage.local.get(STORED)]);
  const f = stored.followedChannels;
  rows = channelRows({ settings, followed: (f && f.logins) || [], state: stored.autoState });
  draw();
  drawLiveSave(rows).catch(() => {});
}

const drawCard = startStatusCard(() => ({
  state: stored.autoState,
  count: rows.filter((r) => !['paused', 'leftOut'].includes(r.kind)).length,
}));

// A VOD's link: saved, not added as a channel.
$('addChannel').addEventListener('submit', async (e) => {
  const id = vodLink($('channelInput').value);
  if (!id) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  $('addButton').disabled = true;
  say({ text: t('Asking Twitch…') });
  const said = await saveNow([id]);
  $('addButton').disabled = false;
  if (!said.bad) $('channelInput').value = '';
  say(said);
  draw();
});
bindChannelForm({
  api,
  form: $('addChannel'),
  input: $('channelInput'),
  error: $('channelError'),
  onAdded: (login) => say({ text: t('{channel} is auto-saved from now on.', { channel: login }) }),
});
$('channelInput').addEventListener('input', () => {
  say({ text: '' });
  draw();
});
$('showAll').addEventListener('click', () => {
  view.showAll = true;
  draw();
});
$('activityBox').addEventListener('toggle', draw);

/** The tab is read when it is first shown, then kept up to date. */
let loaded = false;
/** Reads it, and draws the card. */
const start = () => {
  loaded = true;
  load().then(drawCard);
};
document.addEventListener('vu-tab', (e) => {
  if (e.detail === 'auto') start();
});
if (!$('panel-auto').hidden) start();
api.storage.onChanged.addListener((changes) => {
  if (loaded && Object.keys(changes).some((k) => k in SETTINGS || k in STORED))
    load().then(() => (changes.autoState || changes.autoChannels || changes.autoFollowed) && drawCard());
});
