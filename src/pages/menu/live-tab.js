// Menu: the Live tab, in the dev version only (dev-debugging): the prototype of
// saving the sound during the stream (docs/IDEAS.md, 21). The switch, what is
// happening now, what is stored, and which channels are saved live and why. It
// reads the background's record (liveState, liveTask); live/ has the words.
import { h as el } from '../../common/dom.js';
import { VU_LIVE_ASK } from '../../common/messages.js';
import { autoSaveOn, DEFAULTS } from '../../common/settings-defaults.js';
import { $, api } from '../page-parts/background-request.js';
import { confirmBox } from '../page-parts/confirm-box.js';
import { keyedList, onceAFrame } from '../page-parts/keyed-list.js';
import { openSheet } from '../page-parts/sheet.js';
import { channelRows } from './auto-save/channel-model.js';
import { faceOf } from './saved/channel-faces.js';
import { choiceRow, recordingDetails, recordingRow } from './live/live-list.js';
import { choiceRows, liveCard, liveDetails, liveRows, roomOf, sizeText, withTicks } from './live/live-model.js';

const WARNING = [
  'The sound of a live stream is downloaded every 10 minutes and kept in this browser, one stream at a time.',
  'Downloads: about 100 MB per hour of stream. Avoid it on a limited connection.',
  'Space: up to 4 GB until the stream ends. Then the muted sound goes to your saved audio, and the rest is deleted 3 hours later.',
  'Your computer must be on, with the browser open, during the stream.',
];
const HELP = {
  off: 'Turn it on to keep sound that Twitch would delete',
  auto: 'Channels that already lost sound for good',
  manual: 'Only the channels you tick below',
};
const STORED = { autoState: { vods: {}, channels: {} }, followedChannels: null, liveState: null };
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
    sheet.close = openSheet('Recording details', box);
  },
  /** Deletes a recording, once confirmed. */
  async remove(r) {
    const sure = await confirmBox({
      title: 'Delete this recording?',
      text: [
        `${r.title}: ${sizeText(r.bytes)}. This can't be undone.`,
        r.first ? [el('br'), el('br'), "The stream isn't over: it won't be saved live any more."] : null,
        r.muted
          ? [el('br'), el('br'), 'Some of its sound is muted and not in Saved yet: this can be the only copy.']
          : null,
      ]
        .flat()
        .filter(Boolean),
      button: 'Delete',
    });
    if (!sure) return;
    if (sheet && sheet.close) sheet.close();
    say('Deleting…');
    const reply = await ask('remove', [r.vodId]);
    if (reply.space) say(`Deleted: ${sizeText(r.bytes)} freed.`);
    else if (reply.busy) say('This stream is being downloaded right now. Try again in a moment.', true);
    else say(`Not deleted: ${reply.error || 'no answer'}.`, true);
  },
  /** Ticks a channel, or not. */
  async tick(login, ticked) {
    const { channelRules } = await api.storage.sync.get({ channelRules: {} });
    try {
      await api.storage.sync.set({ channelRules: withTicks(channelRules, { [login]: ticked }) });
    } catch (e) {
      say("The browser couldn't store this: too many channels have settings of their own.", true);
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
  $('liveModeHelp').textContent = HELP[mode];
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
  const room = roomOf(liveState, Date.now());
  $('liveStored').hidden = mode === 'off' && !rows.length;
  $('liveRoom').textContent = room.text;
  $('liveRoomFill').style.width = `${room.percent}%`;
  $('liveRoomSub').textContent = room.sub;
  $('liveRoomSub').className = room.full ? 'warn' : '';
  $('liveNone').hidden = rows.length > 0;
  $('liveUse').hidden = !rows.length;
  showRecordings(rows);

  const f = stored.followedChannels;
  const channels = channelRows({ settings, followed: (f && f.logins) || [], state: stored.autoState });
  const choices = choiceRows(liveState, channels, { mode, rules: settings.channelRules || {} });
  $('liveChoice').hidden = mode === 'off' || !choices.length;
  $('liveChosen').textContent = String(choices.filter((c) => c.chosen).length);
  showChoices(mode === 'off' ? [] : choices.map((c) => Object.assign(c, { manual: mode === 'manual' })));
  drawDetails();
});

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
  const text = WARNING.flatMap((line, i) => (i ? [el('br'), el('br'), line] : [line]));
  if (
    settings.liveSave === 'off' &&
    mode !== 'off' &&
    !(await confirmBox({ title: 'Save during the stream?', text, button: 'Turn on' }))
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
  });
  if (shown()) open();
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
