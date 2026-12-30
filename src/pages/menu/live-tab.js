// Menu: the Live tab, in the dev version only until it is released: saving the
// sound during the stream (docs/IDEAS.md, 21). The switch, what is
// happening now, what is stored, and which channels are saved live and why. It
// reads the background's record (liveState, liveTask); live/ has the words.
import { h as el } from '../../common/dom.js';
import { VU_LIVE_ASK } from '../../common/messages.js';
import { autoSaveOn, DEFAULTS } from '../../common/settings-defaults.js';
import { t, tn } from '../../common/translate.js';
import { $, api } from '../page-parts/background-request.js';
import { confirmBox } from '../page-parts/confirm-box.js';
import { keyedList, onceAFrame } from '../page-parts/keyed-list.js';
import { openSheet } from '../page-parts/sheet.js';
import { channelRows } from './auto-save/channel-model.js';
import { faceOf } from './saved/channel-faces.js';
import { choiceRow, recordingDetails, recordingRow } from './live/live-list.js';
import {
  choiceRows,
  dayBytes,
  liveCard,
  liveDetails,
  liveRows,
  lostParts,
  rescuedParts,
  roomOf,
  withTicks,
} from './live/live-model.js';
import { whyText } from './live/live-words.js';
import { size } from './saved/saved-model.js';

/** What to know before turning it on. `day`: what it would download in a day with these channels (0: not known). */
const warning = (day) =>
  [
    t(
      'Twitch often deletes the sound as soon as it mutes a VOD. With this on, VOD Unmuter saves the sound while the stream is still live, for channels that often lose it. You can also choose the channels yourself.',
    ),
    t(
      'Downloads: about 100 MB per hour of stream, several GB a day with many channels. Avoid it on a limited connection.',
    ),
    day ? t('With your channels: about {size} a day.', { size: size(day) }) : '',
    t(
      'Space: up to 4 GB until the streams end. Then the muted sound goes to your saved audio, and the rest is deleted 3 hours later.',
    ),
    t(
      'Your computer must be on, with the browser open, during the stream. If you have no Twitch tab, one stays open in the background until the stream ends.',
    ),
  ].filter(Boolean);
/** What each mode does. */
const help = (mode) =>
  ({
    off: () => t('Turn it on to keep sound that Twitch would delete'),
    auto: () => t('Channels that already lost sound for good'),
    manual: () => t('Only the channels you tick below'),
  })[mode]();
const STORED = { autoState: { vods: {}, channels: {} }, followedChannels: null, liveState: null, liveHintSeen: false };
/** Where the background keeps what a tab is doing (background-state.js). */
const session = api.storage.session || api.storage.local;
/** How often what is shown is brought up to date: the times, and a download going on. */
const REDRAW_MS = 10000,
  PROGRESS_MS = 1500;

/** What was read last. */
let settings = DEFAULTS,
  stored = STORED,
  task = null,
  going = null;
/** The open details: { vodId, box, close }, or null. */
let sheet = null;

/** Asks the background (background/live-save.js liveAsk). */
const ask = (act, vodIds) =>
  api.runtime.sendMessage({ vu: VU_LIVE_ASK, act, vodIds }).then(
    (r) => r || { error: 'no answer' },
    () => ({ error: 'no answer' }),
  );
/** Says what came of an action. */
function say(text, bad) {
  $('liveSaid').hidden = !text;
  $('liveSaid').className = bad ? 'error' : 'note';
  $('liveSaid').textContent = text || '';
}
/** A channel's name and picture, as auto-save knows them. */
const face = (login) => faceOf(login, stored.autoState.channels || {});
/** The channels, as the Auto-save tab lists them. */
const channels = () => {
  const f = stored.followedChannels;
  return channelRows({ settings, followed: (f && f.logins) || [], state: stored.autoState });
};
/** The names of those that aren't left out. */
const logins = () =>
  channels()
    .filter((r) => r.kind !== 'leftOut')
    .map((r) => r.login);
/** What the texts depend on. */
const about = () => ({ now: Date.now(), task });
/** The recordings, with their channels' names and pictures. */
const recordings = () => liveRows(stored.liveState, about()).map((r) => Object.assign(r, { face: face(r.channel) }));

const on = {
  /** "Details…". */
  details(vodId) {
    const box = el('div');
    sheet = { vodId, box };
    drawDetails();
    sheet.close = openSheet(t('Recording details'), box);
  },
  /** Deletes a recording, once confirmed. */
  async remove(r) {
    const sure = await confirmBox({
      title: t('Delete this recording?'),
      text: [
        t("{title}: {size}. This can't be undone.", { title: r.title, size: size(r.bytes) }),
        r.first ? [el('br'), el('br'), t("The stream isn't over: it won't be saved live any more.")] : null,
        r.muted
          ? [
              el('br'),
              el('br'),
              t('Some of its sound is muted and not in your saved audio yet: this can be the only copy.'),
            ]
          : null,
      ]
        .flat()
        .filter(Boolean),
      button: t('Delete'),
    });
    if (!sure) return;
    if (sheet && sheet.close) sheet.close();
    say(t('Deleting…'));
    const reply = await ask('remove', [r.vodId]);
    if (reply.space) say(t('{size} freed.', { size: size(r.bytes) }));
    else if (reply.busy) say(t('This stream is being downloaded right now. Try again in a moment.'), true);
    else say(t('Not deleted: {why}', { why: whyText(reply.error || 'timeout') }), true);
  },
  /** Ticks a channel, or not. */
  async tick(login, ticked) {
    const { channelRules } = await api.storage.sync.get({ channelRules: {} });
    try {
      await api.storage.sync.set({ channelRules: withTicks(channelRules, { [login]: ticked }) });
    } catch (e) {
      say(t("The browser couldn't store this: too many channels have settings of their own."), true);
      load();
    }
  },
};
const showRecordings = keyedList($('liveList'), (r) => recordingRow(r, on));
const showChoices = keyedList($('liveChannels'), (c) => choiceRow(c, on));

/** Draws the open details again. */
function drawDetails() {
  if (!sheet) return;
  const r = recordings().find((x) => x.vodId === sheet.vodId);
  if (r)
    sheet.box.replaceChildren(...recordingDetails(r, liveDetails(r, stored.liveState, Date.now()), on).filter(Boolean));
}

/** Draws the tab from what was read. */
const draw = onceAFrame(() => {
  const mode = settings.liveSave;
  const { liveState } = stored;
  $('liveMode').value = mode;
  $('liveModeHelp').textContent = help(mode);
  const card = liveCard(liveState, {
    mode,
    on: autoSaveOn(settings),
    now: Date.now(),
    task,
    going,
    name: (login) => face(login).name,
  });
  $('liveTitle').textContent = card.title;
  $('liveTitle').className = card.tone ? `status-${card.tone}` : '';
  $('liveDetail').textContent = card.detail;
  $('liveBar').hidden = card.percent === null;
  $('liveFill').style.width = `${card.percent || 0}%`;
  $('liveBar').setAttribute('aria-valuenow', String(card.percent || 0));

  const rows = recordings();
  const room = roomOf(liveState);
  $('liveStored').hidden = mode === 'off' && !rows.length;
  $('liveRoom').textContent = room.text;
  $('liveRoomFill').style.width = `${room.percent}%`;
  $('liveRoomSub').textContent = room.sub;
  $('liveRoomSub').className = room.full ? 'warn' : '';
  $('liveNone').hidden = rows.length > 0;
  $('liveUse').hidden = !rows.length;
  const rescued = rescuedParts(stored.autoState);
  $('liveRescued').hidden = !rescued;
  $('liveRescued').textContent = tn(
    rescued,
    'Saved so far: {n} part that Twitch has deleted since.',
    'Saved so far: {n} parts that Twitch has deleted since.',
  );
  showRecordings(rows);

  const choices = choiceRows(liveState, channels(), {
    mode,
    rules: settings.channelRules || {},
    autoState: stored.autoState,
    now: Date.now(),
  });
  $('liveChoice').hidden = mode === 'off' || !choices.length;
  $('liveChosen').textContent = String(choices.filter((c) => c.chosen).length);
  showChoices(mode === 'off' ? [] : choices.map((c) => Object.assign(c, { manual: mode === 'manual' })));
  drawDetails();
});

/** In the Auto-save tab, once: what live saving could have kept. Gone for good when dismissed, or once it is on. */
function drawHint() {
  const lost = settings.liveSave === 'off' && !stored.liveHintSeen ? lostParts(stored.autoState, logins()) : 0;
  $('liveHint').hidden = !lost;
  if (lost)
    $('liveHintText').textContent = tn(
      lost,
      '{n} part was deleted before it could be saved. Saving during the stream could help.',
      '{n} parts were deleted before they could be saved. Saving during the stream could help.',
    );
}

/** Reads everything again, then draws. */
async function load() {
  const [sync, local, now] = await Promise.all([
    api.storage.sync.get(DEFAULTS),
    api.storage.local.get(STORED),
    session.get({ liveTask: null }),
  ]);
  settings = sync;
  stored = local;
  task = now.liveTask;
  if (!task) going = null;
  drawHint();
  draw();
}

/** Whether the tab is shown: nothing is asked or drawn otherwise. */
const shown = () => !$('panel-live').hidden;
/** While a download goes on, how far it is. */
async function followProgress() {
  if (!shown() || !task) return;
  going = (await ask('progress')).going || null;
  draw();
}

/** Changes the mode, after the warning when it is turned on. The first time channels are chosen by hand, automatic's are ticked. */
async function setMode(mode) {
  const text = warning(dayBytes(settings, stored.autoState, logins(), Date.now())).flatMap((line, i) =>
    i ? [el('br'), el('br'), line] : [line],
  );
  if (
    settings.liveSave === 'off' &&
    mode !== 'off' &&
    !(await confirmBox({ title: t('Save during the stream?'), text, button: t('Turn on') }))
  )
    return draw();
  const change = { liveSave: mode };
  const rules = settings.channelRules || {};
  if (mode === 'manual' && !Object.values(rules).some((r) => r.live)) {
    const chosen = ((stored.liveState && stored.liveState.choices) || []).filter((c) => c.chosen);
    change.channelRules = withTicks(rules, Object.fromEntries(chosen.map((c) => [c.login, true])));
  }
  await api.storage.sync.set(change);
  if (mode === 'manual') $('liveChoice').open = true;
  return load();
}

/** Shows the tab in the dev version, and keeps it up to date while it is on screen. */
function start() {
  $('tab-live').hidden = false;
  $('liveMode').addEventListener('change', (e) => setMode(e.target.value));
  /** Opened: what is really stored is asked, when a Twitch tab can say. */
  const open = () => {
    load();
    ask('space');
  };
  document.addEventListener('vu-tab', (e) => {
    if (e.detail === 'live') open();
    if (e.detail === 'auto') load();
  });
  $('liveHintShow').addEventListener('click', () => $('tab-live').click());
  $('liveHintDismiss').addEventListener('click', async () => {
    await api.storage.local.set({ liveHintSeen: true });
    load();
  });
  if (shown()) open();
  else load();
  api.storage.onChanged.addListener((changes) => {
    const keys = Object.keys(changes);
    if (shown() && keys.some((k) => k in DEFAULTS || k in STORED || k === 'liveTask')) load();
  });
  setInterval(() => shown() && draw(), REDRAW_MS);
  setInterval(followProgress, PROGRESS_MS);
}

/** Starts in the dev version only. Just installed, the background may not have said yet which one it is. */
async function startInDev() {
  const { devInstall } = await api.storage.local.get({ devInstall: false });
  if (devInstall) return start();
  if (shown()) $('tab-settings').click();
  const wait = (changes) => {
    if (!changes.devInstall || !changes.devInstall.newValue) return;
    api.storage.onChanged.removeListener(wait);
    start();
  };
  return api.storage.onChanged.addListener(wait);
}
startInDev();
