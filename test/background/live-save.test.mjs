// src/background/live-save.js (with its Dev record, live-watch.js), in a fake
// browser: which stream is followed, when it is caught up with, the end, the
// muting, and what happens without a tab or after the computer slept.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../helpers/env.mjs';

const MIN = 6e4;
let now = Date.UTC(2026, 11, 30, 12);
Date.now = () => now;
const stores = { sync: {}, local: {}, session: {} };
const area = (s) => ({
  get: async (d) => {
    const from = stores[s],
      out = d === null ? structuredClone(from) : {};
    for (const [k, v] of Object.entries(d || {})) out[k] = structuredClone(k in from ? from[k] : v);
    return out;
  },
  set: async (p) => void Object.assign(stores[s], structuredClone(p)),
});
/** Twitch's connection for its messages, and its API: every channel's number is its name's length. */
const sockets = [];
globalThis.WebSocket = class {
  constructor() {
    this.sent = [];
    sockets.push(this);
  }
  send(text) {
    this.sent.push(JSON.parse(text));
  }
  close() {
    this.closed = true;
  }
  say(type, data) {
    this.onmessage({ data: JSON.stringify({ type, [type]: data }) });
  }
};
globalThis.fetch = async (url, { body }) => ({
  ok: true,
  json: async () => ({
    data: Object.fromEntries(
      [...JSON.parse(body).query.matchAll(/(c\d+): user\(login: "(\w+)"/g)].map(([, k, login]) => [
        k,
        { id: String(login.length) },
      ]),
    ),
  }),
});
const noop = { addListener() {} };
/** The Twitch tab: open or not, what it was sent, whether it is still at it. */
const tab = { open: true, sent: [], asked: [], answer: null, busy: false, accept: true };
globalThis.browser = {
  runtime: { onMessage: noop, getManifest: () => ({ version: '1' }) },
  permissions: { contains: async () => true },
  alarms: { create() {}, clear() {} },
  storage: { sync: area('sync'), local: area('local'), session: area('session') },
  tabs: {
    query: async ({ url }) =>
      tab.open && !String(url).includes('robots')
        ? [{ id: 7, url: 'https://www.twitch.tv/x', status: 'complete' }]
        : [],
    get: async () => null,
    create: async () => null,
    remove: async () => {},
    sendMessage: async (id, m) => {
      if (m.vu === 'live') {
        if (tab.accept) tab.busy = true;
        tab.sent.push(m.task);
        return { accepted: tab.accept };
      }
      if (m.action === 'build') return { build: BUILD };
      if (m.action === 'live') {
        tab.asked.push(m.live);
        if (m.live.act === 'progress') return { going: { vodId: '50', done: 3, todo: 9 } };
        return tab.answer || { space: { bytes: 0, limit: 4e9, vods: [] } };
      }
      return { busy: false, compressing: false, live: tab.busy };
    },
  },
};
for (const k of ['log', 'info', 'warn']) console[k] = () => {};
const { BUILD } = await import('../../src/common/build-id.js');
const { LIVE_KEPT } = await import('../../src/common/live-choice.js');
const { setDevMode } = await import('../../src/background/background-state.js');
const { DELETED, dueFor, liveAsk, liveDone, liveTick } = await import('../../src/background/live-save.js');
const { waitLiveWatchIdle } = await import('../../src/dev/collect/background/live-watch.js');
const { watchListeners } = await import('../../src/background/stream-end-watch.js');
setDevMode(true);

const start = (more = {}) => {
  stores.sync = Object.assign({ saveAudio: true, liveSave: 'auto', autoChannels: ['loses', 'fine'] }, more);
  stores.local = {
    autoState: {
      channels: {},
      vods: {
        1: { channel: 'loses', endedAt: 1, lastRun: 2, muted: 9, restorable: 1 },
        2: { channel: 'fine', endedAt: 1, lastRun: 2, muted: 0, restorable: 0 },
        50: { channel: 'loses', live: true, createdAt: new Date(now - 60 * MIN).toISOString(), title: 'Now' },
        51: { channel: 'fine', live: true, createdAt: new Date(now).toISOString() },
      },
    },
  };
  stores.session = {};
  Object.assign(tab, { open: true, sent: [], asked: [], answer: null, busy: false, accept: true });
};
/** The tab reports: `r` over a catch-up that went well. */
const report = async (r = {}) => {
  tab.busy = false;
  const task = tab.sent[tab.sent.length - 1];
  await liveDone(
    Object.assign(
      {
        act: task.act,
        vodId: task.vodId,
        startedAt: now,
        ms: 1000,
        there: 100,
        had: 0,
        added: 100,
        failed: 0,
        gone: 0,
        bytes: 5e6,
        storedBytes: 4e6,
        ended: false,
        space: { bytes: 4e6, room: 1e9, vods: [] },
      },
      r,
    ),
  );
  await waitLiveWatchIdle();
};
const stream = (id = 50) => stores.local.liveState.streams[id];
const events = (id = 50) => stores.local.devLive[id].events.map((e) => e.type);
const look = async (e) => {
  watchListeners.forEach((fn) =>
    fn(
      Object.assign(
        {
          type: 'look',
          at: now,
          vodId: '50',
          channel: 'loses',
          live: true,
          mutedSec: 0,
          endedAt: null,
          before: { at: now - 2 * MIN },
        },
        e,
      ),
    ),
  );
  await new Promise((r) => setTimeout(r, 30));
  await waitLiveWatchIdle();
};

test('off: nothing is followed, nothing is asked', async () => {
  start({ liveSave: 'off' });
  await liveTick();
  assert.equal(tab.sent.length, 0);
  assert.equal(stores.local.liveState, undefined);
});

test('automatic: the channel that lost sound is caught up with at once, then every 10 minutes', async () => {
  start();
  await liveTick();
  assert.deepEqual(
    tab.sent.map((t) => [t.vodId, t.act, t.why, t.channel]),
    [['50', 'catchUp', 'first', 'loses']],
  );
  await liveTick();
  assert.equal(tab.sent.length, 1, 'one task at a time');
  await report();
  assert.equal(stream().stored, 100);
  now += 2 * MIN;
  await liveTick();
  assert.equal(tab.sent.length, 1);
  for (let i = 0; i < 4; i++) {
    now += 2 * MIN;
    await liveTick();
  }
  assert.equal(tab.sent[1].why, '10 minutes');
  assert.equal(stream(51), undefined, 'a channel never muted is left alone');
  assert.equal(stores.local.liveState.choices.find((c) => c.login === 'fine').reason, 'unmuted');
  await report({ had: 100, added: 60, there: 160 });
});

test('the computer slept: a hole is noted, and the stream caught up with on waking', async () => {
  now += 90 * MIN;
  await liveTick();
  assert.equal(tab.sent[2].why, 'awake again');
  await report();
  assert.ok(events().includes('hole'));
});

test('the end: a last catch-up at once, again until Twitch closes the list, then the comparison once muted', async () => {
  now += 3 * MIN;
  await look({ live: false, endedAt: now - 30e3 });
  assert.equal(tab.sent[3].why, 'end');
  await report({ ended: false });
  assert.equal(stream().final, undefined);
  await liveTick();
  assert.equal(tab.sent.length, 4, 'not again at once');
  now += MIN / 2;
  await liveTick();
  assert.equal(tab.sent.length, 5);
  await report({ ended: true });
  assert.ok(stream().final);
  now += MIN;
  await look({ live: false, endedAt: now - 3 * MIN, mutedSec: 180, ranges: [[60, 180]] });
  assert.equal(tab.sent[5].act, 'compare');
  assert.deepEqual(tab.sent[5].ranges, [[60, 180]]);
  await report({ act: 'compare', muted: 18, stored: 18, missing: 0, parts: [], left: {} });
  await liveTick();
  assert.equal(tab.sent.length, 6, 'asked once per muting');
  await look({ live: false, endedAt: now - 3 * MIN, mutedSec: 360, ranges: [[60, 360]] });
  assert.equal(tab.sent[6].act, 'compare', 'again when more is muted');
  await report({ act: 'compare', muted: 36, stored: 36, missing: 0, parts: [], left: {} });
  now += 11 * MIN;
  await liveTick();
  assert.equal(tab.sent[7].why, 'later', 'once more when Twitch has had time to delete');
  await report({ act: 'compare', muted: 36, stored: 36, missing: 0, parts: [], left: {} });
  now += 11 * MIN;
  await liveTick();
  assert.equal(tab.sent.length, 8);
  assert.deepEqual(
    events().filter((t) => !['catchUp', 'hole'].includes(t)),
    ['follow', 'ended', 'muted', 'compare', 'muted', 'compare', 'compare'],
  );
});

test('no Twitch tab: said once however often, and done as soon as there is one', async () => {
  start({ autoOpenTab: false });
  tab.open = false;
  await liveTick();
  now += 2 * MIN;
  await liveTick();
  await waitLiveWatchIdle();
  const skip = stores.local.devLive[50].events.filter((e) => e.type === 'skip');
  assert.equal(skip.length, 1);
  assert.equal(skip[0].why, 'no Twitch tab');
  assert.equal(skip[0].times, 2);
  tab.open = true;
  await liveTick();
  assert.equal(tab.sent.length, 1);
});

test('a tab closed in the middle: the task is given to one again', async () => {
  tab.busy = false;
  now += 2 * MIN;
  await liveTick();
  assert.equal(tab.sent.length, 2);
  await waitLiveWatchIdle();
  assert.match(stores.local.devLive[50].events.pop().why, /closed or reloaded/);
  await report();
});

test('turned off: left; turned on again: taken up', async () => {
  stores.sync.liveSave = 'off';
  await liveTick();
  assert.equal(stream().stopped, 'live saving was turned off');
  stores.sync.liveSave = 'auto';
  now += 20 * MIN;
  await liveTick();
  assert.equal(stream().stopped, undefined);
  assert.equal(tab.sent.length, 3);
  await report();
});

test('six failures in a row: the stream is left to auto-save', async () => {
  for (let i = 0; i < 6; i++) {
    now += 11 * MIN;
    await liveTick();
    await report({ error: 'no answer' });
  }
  assert.match(stream().stopped, /6 catch-ups in a row failed: no answer/);
  assert.equal(stream().stored, 100, 'what it has stays counted');
});

test('paused, or by hand and not ticked: left', async () => {
  start();
  await liveTick();
  await report();
  stores.sync.liveSave = 'manual';
  await liveTick();
  assert.match(stream().stopped, /unticked/);
});

test('left by a setting (ticks, a pause, the list): taken up when its channel is chosen again', async () => {
  const back = async (left, why) => {
    start();
    await liveTick();
    await report();
    const before = structuredClone(stores.sync);
    Object.assign(stores.sync, left);
    await liveTick();
    assert.match(stream().stopped, why);
    stores.sync = before;
    now += 11 * MIN;
    await liveTick();
    assert.equal(stream().stopped, undefined);
    assert.equal(tab.sent.length, 2, 'caught up with again');
    await report();
  };
  await back({ liveSave: 'manual' }, /unticked/);
  await back({ channelRules: { loses: { paused: true } } }, /paused/);
  await back({ autoChannels: ['fine'] }, /left auto-save/);
});

test('left by hand, then not chosen by automatic: says why now, not that it is unticked', async () => {
  start({ liveSave: 'manual', channelRules: { fine: { live: true } } });
  await liveTick();
  await report();
  stores.sync.channelRules = {};
  await liveTick();
  assert.equal(stream('51').stopped, 'its channel is unticked');
  stores.sync.liveSave = 'auto';
  await liveTick();
  assert.equal(stream('51').stopped, 'its channel is unmuted');
});

/** `n` channels live at once; the first loses the most. */
const many = (n, more) => {
  const names = Array.from({ length: n }, (_, i) => `chan${i}`);
  start(Object.assign({ autoChannels: names }, more));
  stores.local.autoState.vods = Object.fromEntries(
    names.flatMap((channel, i) => [
      [100 + i, { channel, endedAt: 1, lastRun: 2, muted: 50 - i, restorable: 0 }],
      [200 + i, { channel, live: true, createdAt: new Date(now).toISOString() }],
    ]),
  );
};
const reasons = () => Object.fromEntries(stores.local.liveState.choices.map((c) => [c.login, c.reason]));
const followed = () =>
  Object.values(stores.local.liveState.streams)
    .filter((s) => !s.stopped)
    .map((s) => s.channel);

test('automatic: six streams at once, those that lose the most; ticked ones are never left out', async () => {
  many(7);
  await liveTick();
  assert.deepEqual(followed(), ['chan0', 'chan1', 'chan2', 'chan3', 'chan4', 'chan5']);
  assert.equal(reasons().chan6, 'over');
  const rules = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`chan${i}`, { live: true }]));
  many(7, { liveSave: 'manual', channelRules: rules });
  await liveTick();
  assert.equal(followed().length, 7);
});

test('automatic: an MP4 recording is left at once, whatever its channel, and saved if you tick it', async () => {
  start();
  const { vods } = stores.local.autoState;
  Object.assign(vods[1], { mp4: true });
  await liveTick();
  assert.deepEqual([tab.sent[0].vodId, tab.sent[0].auto], ['50', true], 'looked at: it can be of the other kind');
  assert.equal(reasons().loses, 'lost');
  await report({ left: LIVE_KEPT, there: undefined, added: undefined });
  assert.equal(stream().stopped, LIVE_KEPT);
  assert.equal(reasons().loses, 'lasts');
  for (let i = 0; i < 3; i++) {
    now += 11 * MIN;
    await liveTick();
  }
  assert.equal(tab.sent.length, 1, 'looked at once');
  Object.assign(stores.sync, { liveSave: 'manual', channelRules: { loses: { live: true } } });
  await liveTick();
  assert.equal(stream().stopped, undefined);
  assert.equal(tab.sent[1].auto, false);
});

test('automatic: a channel muted before, or new, is saved before it loses anything', async () => {
  start();
  const { vods } = stores.local.autoState;
  Object.assign(vods[1], { muted: 9, restorable: 9 });
  delete vods[2];
  await liveTick();
  assert.deepEqual(followed().sort(), ['fine', 'loses']);
  assert.deepEqual([reasons().loses, reasons().fine], ['muted', 'unknown']);
});

test('little space left: the channels that lose the least give way, one after the other', async () => {
  many(5);
  await liveTick();
  await report({ space: { limit: 4e9, room: 2.5e8, vods: [] } });
  await liveTick();
  await liveTick();
  await liveTick();
  assert.deepEqual(followed(), ['chan0', 'chan1']);
  assert.match(stores.local.liveState.streams[204].stopped, /little space/);
});

test('no space: not a failure, tried again', async () => {
  start();
  await liveTick();
  for (let i = 0; i < 8; i++) {
    await report({ added: 0, full: true, failed: 9 });
    now += 11 * MIN;
    await liveTick();
  }
  assert.equal(stream().stopped, undefined);
  assert.equal(stream().problem, 'no space left');
});

test('a long catch-up goes in pieces: another stream that ends comes in between', async () => {
  many(2);
  await liveTick();
  assert.equal(tab.sent[0].vodId, '200');
  await report({ there: 900, added: 120, rest: 780, last: 119 });
  assert.deepEqual([tab.sent[1].vodId, tab.sent[1].why], ['201', 'first'], 'in turn');
  await report({ there: 900, added: 120, rest: 780, last: 119 });
  assert.deepEqual([tab.sent[2].vodId, tab.sent[2].after], ['200', 119]);
  await look({ vodId: '201', live: false, endedAt: now });
  await report({ there: 900, had: 120, added: 120, rest: 660, last: 239 });
  assert.deepEqual([tab.sent[3].vodId, tab.sent[3].why, tab.sent[3].after ?? null], ['201', 'end', null]);
  await report({ there: 900, had: 120, added: 120, rest: 660, last: 239, ended: true });
  assert.deepEqual([tab.sent[4].vodId, tab.sent[4].why], ['201', 'end'], 'to the end first');
  await report({ there: 900, had: 240, added: 660, rest: 0, last: 899, ended: true });
  assert.ok(stream(201).final);
  assert.equal(tab.sent[5].vodId, '200');
});

test("Twitch's message of the end: the last minutes at once, before the API says so", async () => {
  start();
  await liveTick();
  await report();
  const ws = sockets.at(-1);
  ws.say('welcome', { keepaliveSec: 15 });
  const { subscribe } = ws.sent.at(-1);
  assert.equal(subscribe.pubsub.topic, 'video-playback-by-id.5');
  const say = (type) =>
    ws.say('notification', { subscription: { id: subscribe.id }, pubsub: JSON.stringify({ type }) });
  say('viewcount');
  await look({ live: true });
  assert.equal(tab.sent.length, 1);
  say('stream-down');
  await new Promise((r) => setTimeout(r, 30));
  assert.deepEqual([tab.sent.at(-1).why, stream().messageAt], ['end', now]);
  await report({ ended: true });
  now += 20e3;
  await look({ live: false, endedAt: now - 22e3 });
  assert.equal(tab.sent.length, 2, 'nothing more to do');
  const ended = stores.local.devLive[50].events.find((e) => e.type === 'ended');
  assert.deepEqual([ended.messageAt, ended.connected], [now - 20e3, true]);
  await liveTick();
  assert.equal(ws.closed, true, 'no stream left to wait for');
});

test('a message of the end, but the stream goes on: followed again', async () => {
  start();
  await liveTick();
  await report();
  const ws = sockets.at(-1);
  ws.say('welcome', { keepaliveSec: 15 });
  const { id } = ws.sent.at(-1).subscribe;
  ws.say('notification', { subscription: { id }, pubsub: '{"type":"stream-down"}' });
  await new Promise((r) => setTimeout(r, 30));
  await report({ ended: false });
  now += 30e3;
  await look({ live: true });
  assert.equal(stream().live, false, 'the API can be late');
  tab.busy = false;
  now += 2 * MIN;
  await look({ live: true });
  assert.deepEqual([stream().live, stream().messageAt], [true, null]);
});

test('the connection: opened again when lost, and nothing waits for it', async () => {
  start();
  await liveTick();
  const ws = sockets.at(-1);
  ws.onmessage({ data: 'not JSON' });
  ws.onclose({ code: 1006 });
  assert.equal(ws.closed, true);
  await report();
  assert.match(stores.local.liveState.signal.error, /1006/);
  await new Promise((r) => setTimeout(r, 2100));
  assert.notEqual(sockets.at(-1), ws);
});

test('for the menu: what a stream went through, what is in the way, how far a download is', async () => {
  start();
  tab.open = false;
  await liveTick();
  assert.equal(stores.local.liveState.waiting.why, 'no Twitch tab');
  tab.open = true;
  await liveTick();
  assert.equal(stores.local.liveState.waiting, null, 'no longer waiting');
  assert.deepEqual(await liveAsk({ act: 'progress' }), { going: { vodId: '50', done: 3, todo: 9 } });
  await report({ length: 1000 });
  assert.deepEqual(await liveAsk({ act: 'progress' }), { going: null });
  for (let i = 0; i < 3; i++) {
    for (let m = 0; m < 10; m += 2) {
      now += 2 * MIN;
      await liveTick();
    }
    await report({ had: 100, added: 60, there: 160, length: 1600 });
  }
  assert.deepEqual(
    stream().steps.map((e) => [e.type, e.why, e.added, e.times]),
    [
      ['follow', 'lost', undefined, undefined],
      ['catchUp', 'first', 100, undefined],
      ['catchUp', '10 minutes', 180, 3],
    ],
    'the regular catch-ups are one step',
  );
  assert.equal(stream().length, 1600);
  assert.equal(stream().bytes, 20e6);
});

test('deleted in the menu: not followed any more, refused during its download, kept when the tab fails', async () => {
  start();
  await liveTick();
  assert.deepEqual(await liveAsk({ act: 'remove', vodIds: ['50'] }), { busy: true });
  assert.equal(tab.asked.length, 0);
  await report();
  tab.answer = { error: 'the storage did not answer' };
  assert.ok((await liveAsk({ act: 'remove', vodIds: ['50'] })).error);
  assert.equal(stream().stopped, undefined, 'still followed');
  assert.equal(stream().stored, 100);
  tab.answer = null;
  assert.ok((await liveAsk({ act: 'remove', vodIds: ['50'] })).space);
  assert.deepEqual(tab.asked.at(-1), { act: 'remove', vodIds: ['50'] });
  assert.equal(stream().stopped, DELETED);
  assert.equal(stream().stored, 0);
  now += 11 * MIN;
  await liveTick();
  assert.equal(tab.sent.length, 1, 'not downloaded again');
});

test('what is due', () => {
  assert.equal(dueFor({ live: true, lastAt: now - MIN }, now, false), null);
  assert.equal(dueFor({ live: true, stopped: 'x' }, now, false), null);
  assert.equal(dueFor({ live: true, stopped: 'x', stored: 5, lastAt: now }, now, false), null);
  assert.equal(dueFor({ live: false, final: 1, mutedSec: 5, comparedSec: 5 }, now, false), null);
});

const HOUR = 60 * MIN;
/** A stream followed to its end, everything stored. */
const toTheEnd = async (more) => {
  start(more);
  await liveTick();
  await report();
  now += MIN;
  await look({ live: false, endedAt: now });
  await report({ ended: true });
};

test('muted: moved once, the rest deleted 3 hours after the end, and auto-save is told', async () => {
  await toTheEnd();
  Object.assign(stores.local.autoState.vods[50], { lastRun: now, muted: 18, restorable: 0, done: true });
  now += MIN;
  await look({ live: false, endedAt: now - MIN, mutedSec: 180, ranges: [[60, 180]] });
  assert.equal(tab.sent.at(-1).leave, false);
  const parts = Array.from({ length: 18 }, (_, i) => [i, 1, i < 9 ? 'chunked/N' : null]);
  await report({ act: 'compare', muted: 18, stored: 18, moved: 18, unmoved: 0, parts, left: {} });
  assert.deepEqual([stream().moved, stream().unmoved], [18, 0]);
  const v = stores.local.autoState.vods[50];
  assert.deepEqual([v.rescued, v.done], [9, false], 'looked at again: its parts are saved now');
  now += 2 * HOUR;
  await liveTick();
  await report({ act: 'compare', muted: 18, stored: 18, moved: 0, unmoved: 0, parts: [], left: {} });
  const sent = tab.sent.length;
  await liveTick();
  assert.equal(tab.sent.length, sent, 'not before 3 hours');
  now += HOUR;
  await liveTick();
  assert.equal(tab.sent.at(-1).act, 'clean');
  await report({ act: 'clean', moved: 0, unmoved: 0, cleaned: 82, freed: 1 });
  assert.equal(stream().cleaned, now);
  now += HOUR;
  await liveTick();
  assert.equal(tab.sent.length, sent + 1, 'once');
});

test('nothing muted: deleted too; no room in the saves, or no answer: again an hour later', async () => {
  await toTheEnd();
  now += 3 * HOUR;
  await liveTick();
  assert.deepEqual([tab.sent.at(-1).act, tab.sent.at(-1).sure], ['clean', false]);
  await report({ act: 'clean', moved: 0, unmoved: 4, cleaned: 96 });
  assert.deepEqual([stream().cleaned, stream().unmoved], [undefined, 4]);
  const sent = tab.sent.length;
  now += 30 * MIN;
  await liveTick();
  assert.equal(tab.sent.length, sent);
  for (let i = 0; i < 3; i++) {
    now += HOUR;
    await liveTick();
    assert.equal(tab.sent.at(-1).sure, false);
    await report({ act: 'clean', error: 'Twitch did not give access to this VOD', refused: true });
  }
  now += HOUR;
  await liveTick();
  assert.equal(tab.sent.at(-1).sure, true, 'refused three times');
});

test('turned off during the stream: its sound is still sorted and deleted, without opening a tab', async () => {
  start();
  await liveTick();
  await report();
  stores.sync.liveSave = 'off';
  await liveTick();
  const sent = tab.sent.length;
  now += 2 * HOUR;
  await look({ live: true });
  now += 2 * HOUR;
  await liveTick();
  assert.equal(tab.sent.length, sent, 'still live at the last look: 3 hours from there');
  await look({ live: false, endedAt: now, mutedSec: 60, ranges: [[0, 60]] });
  assert.equal(tab.sent.at(-1).act, 'compare');
  await report({ act: 'compare', muted: 6, stored: 6, moved: 6, unmoved: 0, parts: [], left: {} });
  now += 3 * HOUR + MIN;
  await liveTick();
  await report({ act: tab.sent.at(-1).act, muted: 6, stored: 6, moved: 0, parts: [], left: {} });
  await liveTick();
  assert.equal(tab.sent.at(-1).act, 'clean');
});

test('a VOD you deleted is left alone, and sound found without a record gets one', async () => {
  await toTheEnd();
  stores.local.autoState.deleted = { 50: now };
  const v = { vodId: '60', channel: 'old', parts: 5, bytes: 5, firstAt: now - 9 * HOUR, lastAt: now - 8 * HOUR };
  stores.local.liveState.space = { bytes: 5, vods: [v] };
  await look({ live: false, endedAt: now, mutedSec: 60, ranges: [[0, 60]] });
  assert.equal(tab.sent.at(-1).leave, true);
  await report({ act: 'compare', muted: 6, stored: 6, parts: [], left: {} });
  assert.deepEqual([tab.sent.at(-1).act, tab.sent.at(-1).vodId], ['clean', '60']);
});

test('new muting of a stream saved whole: auto-save waits until it is moved, not for ever', async () => {
  const { sortsFirst } = await import('../../src/common/live-choice.js');
  const s = (more) => ({ streams: { 50: { live: false, stored: 9, there: 9, missing: 0, ...more } } });
  assert.equal(sortsFirst(s(), '50', 540), true);
  assert.equal(sortsFirst(s({ comparedSec: 540 }), '50', 540), false, 'moved');
  assert.equal(sortsFirst(s({ comparedSec: 540 }), '50', 900), true, 'more muted since');
  for (const more of [{ missing: 2 }, { stored: 0 }, { stopped: 'x' }, { live: true }, { cleaned: 1 }])
    assert.equal(sortsFirst(s(more), '50', 540), false, JSON.stringify(more));
  assert.equal(sortsFirst(null, '50', 540), false);

  const { endWatchTick } = await import('../../src/background/stream-end-watch.js');
  start({ autoChannels: ['loses'] });
  stores.local.autoState.vods[50] = {
    channel: 'loses',
    createdAt: new Date(now - 60 * MIN).toISOString(),
    endedAt: now - MIN,
  };
  stores.local.liveState = { mode: 'auto', ...s({ vodId: '50', channel: 'loses', final: now }) };
  const before = globalThis.fetch;
  const at = now - 60 * MIN;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({
      data: {
        v0: {
          id: '50',
          status: 'RECORDED',
          createdAt: new Date(at).toISOString(),
          lengthSeconds: 3540,
          muteInfo: { mutedSegmentConnection: { nodes: [{ offset: 0, duration: 540 }] } },
        },
      },
    }),
  });
  tab.open = false;
  const runs = [];
  const tick = () => endWatchTick(async (channels) => (runs.push(channels), { ok: true, work: 1 }));
  await tick();
  assert.equal(runs.length, 0, 'live saving first');
  now += 2 * MIN;
  await tick();
  assert.deepEqual(runs, [['loses']], 'not moved after 2 minutes: saved anyway');
  globalThis.fetch = before;
});

test('the mute watch: saved copies are not counted as still at Twitch', async () => {
  const { foundText } = await import('../../src/dev/collect/background/mute-watch.js');
  const found = (x) => foundText({ muted: 265, restorable: 265, deleted: 0, unknown: 0, ...x });
  assert.equal(found({ asked: 0, onTwitch: 0 }), '265 saved before, not asked about');
  assert.equal(found({ asked: 265, onTwitch: 265 }), '265 of 265 muted originals still there, 0 already deleted');
  assert.equal(
    found({ muted: 148, restorable: 98, deleted: 2, unknown: 48, asked: 100, onTwitch: 98 }),
    '98 of 148 muted originals still there, 2 already deleted, 48 without an answer',
  );
});
