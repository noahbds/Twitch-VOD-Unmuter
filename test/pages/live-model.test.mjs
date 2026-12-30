// src/pages/menu/live/live-model.js: what the menu's Live tab says.
import test from 'node:test';
import assert from 'node:assert/strict';
import '../helpers/env.mjs';
import { src } from '../helpers/env.mjs';

const { choiceRows, dayBytes, liveCard, liveDetails, liveRows, lostParts, outcomeOf, rescuedParts, roomOf, withTicks } =
  await import(src('pages/menu/live/live-model.js'));
const NOW = Date.UTC(2026, 11, 30, 12);
Date.now = () => NOW;
const MIN = 6e4;
const s = (more) =>
  Object.assign(
    {
      vodId: '50',
      channel: 'chan',
      title: 'Now',
      live: true,
      lastAt: NOW - 3 * MIN,
      there: 100,
      stored: 100,
      length: 1000,
    },
    more,
  );
const about = { now: NOW, task: null };
const card = (state, more) =>
  liveCard(state, Object.assign({ mode: 'auto', on: true, now: NOW, task: null, going: null, name: (x) => x }, more));

test('what came of a stream', () => {
  const say = (more, a = about) => outcomeOf(s(more), a);
  assert.match(say({}).text, /Next download in 7 min/);
  assert.match(say({}, { now: NOW, task: { vodId: '50', act: 'catchUp', why: 'end' } }).text, /last minutes/);
  assert.equal(say({ live: false, final: 1 }).tone, 'ok');
  assert.match(say({ live: false, final: 1, stored: 98 }).text, /2 parts missing/);
  assert.match(say({ live: false, final: 1, mutedSec: 720 }).text, /to your saved audio next/);
  const muted = { live: false, final: 1, mutedSec: 720 };
  assert.match(
    say({ ...muted, moved: 70, compare: { muted: 76, stored: 70 } }).text,
    /70 of 76 parts are now in your saved audio/,
  );
  assert.match(say({ problem: 'timeout' }).text, /incomplete \(the Twitch tab did not answer\)/);
});

test('the recordings: the one being saved first, empty ones left out, unknown ones shown', () => {
  const state = {
    streams: {
      50: s({ streamedAt: 1 }),
      51: s({ vodId: '51', live: false, final: 1, streamedAt: 9 }),
      52: s({ vodId: '52', stopped: 'you deleted it' }),
    },
    space: {
      bytes: 3,
      vods: [
        { vodId: '51', bytes: 87e6 },
        { vodId: '9', channel: 'old', bytes: 5e6 },
      ],
    },
  };
  const rows = liveRows(state, about);
  assert.deepEqual(
    rows.map((r) => r.vodId),
    ['50', '51', '9'],
  );
  assert.deepEqual(rows[1].facts, ['17 min of sound', '87 MB']);
  assert.deepEqual(liveRows(null, about), []);
});

test('the card says what happens now, or why nothing does', () => {
  assert.equal(card(null, { mode: 'off' }).title, 'Off');
  assert.equal(card(null, { on: false }).tone, 'bad');
  assert.equal(card(null).title, 'No channel chosen');
  assert.equal(card({ choices: [{ chosen: true }] }).title, 'Ready');
  assert.match(card({ streams: { 50: s() } }).detail, /Stored up to 3 min ago · next download in 7 min/);
  assert.match(card({ waiting: { why: 'no Twitch tab', at: NOW } }).detail, /Open one/);
  const task = { vodId: '50', act: 'catchUp', why: 'first', channel: 'chan' };
  assert.equal(card(null, { task }).percent, null);
  const half = card(null, { task, going: { vodId: '50', done: 50, todo: 100 } });
  assert.equal(half.percent, 50);
  assert.equal(half.detail, '50 of 100 parts');
  const many = { streams: { 50: s(), 51: s({ vodId: '51', channel: 'b' }) } };
  assert.equal(card(many).title, 'Saving chan and b live');
  many.streams[52] = s({ vodId: '52', lastAt: undefined });
  assert.deepEqual(
    [card(many).title, card(many).detail],
    ['Saving 3 streams live', 'The first download starts in a moment.'],
  );
});

test('room, channels and details', () => {
  assert.equal(roomOf(null).text, '0.0 MB of 4 GB');
  assert.equal(roomOf({ space: { bytes: 3.9e9, limit: 4e9, vods: [] } }).full, true);
  const rows = [
    { login: 'a', name: 'A' },
    { login: 'b', name: 'B' },
    { login: 'c', kind: 'leftOut' },
  ];
  const state = {
    choices: [
      { login: 'b', chosen: true, reason: 'lost', lost: 9 },
      { login: 'a', chosen: false, reason: 'unmuted', vods: 1 },
    ],
  };
  assert.deepEqual(
    choiceRows(state, rows, { mode: 'auto', rules: {}, now: NOW }).map((c) => [c.login, c.chosen, c.text]),
    [
      ['b', true, 'lost 9 parts lately'],
      ['a', false, 'never seen muted'],
    ],
  );
  assert.equal(choiceRows(state, rows, { mode: 'manual', rules: { a: { live: true } }, now: NOW })[0].login, 'a');
  assert.deepEqual(withTicks({ chan_a: { live: true }, chan_b: { paused: true } }, { chan_a: false, chan_b: true }), {
    chan_b: { paused: true, live: true },
  });
  const one = s({
    mutedSec: 180,
    compare: { muted: 19, stored: 19, asked: 19, gone: 18 },
    steps: [
      { type: 'follow', at: 1, why: 'lost' },
      { type: 'catchUp', at: 2, why: '10 minutes', added: 180, times: 3 },
    ],
  });
  const d = liveDetails({ vodId: '50', sec: 1000, bytes: 87e6 }, { streams: { 50: one } }, NOW);
  assert.ok(d.facts.some(([k, v]) => k === "Twitch's own files" && v === '18 of 19 checked parts deleted'));
  assert.equal(d.steps[0].text, '3 downloads: 180 parts');
});

test('after the muting: where the sound went, and when the rest is deleted', () => {
  const over = { live: false, final: 1, endedAt: NOW - 60 * MIN, mutedSec: 720, compare: { muted: 76, stored: 76 } };
  assert.deepEqual(outcomeOf(s({ ...over, moved: 76 }), about), {
    text: 'Twitch muted 12 min. That sound is now in your saved audio. The rest is deleted in 2h 00m.',
    tone: 'ok',
  });
  assert.match(outcomeOf(s({ ...over, moved: 70, unmoved: 6 }), about).text, /No room for 6 parts in your saved audio/);
  assert.match(outcomeOf(s({ live: false, final: 1, endedAt: NOW }), about).text, /Deleted in 3h 00m if nothing is/);
  const done = s({ ...over, moved: 76, cleaned: NOW - MIN });
  const [row] = liveRows({ streams: { 50: done }, space: { bytes: 0, vods: [] } }, about);
  assert.deepEqual(
    [row.text, row.facts],
    ['Twitch muted 12 min. That sound is now in your saved audio.', ['only the muted sound was kept']],
  );
  const later = { now: NOW + 49 * 60 * MIN, task: null };
  assert.deepEqual(liveRows({ streams: { 50: done }, space: { bytes: 0, vods: [] } }, later), []);
  const d = liveDetails(row, { streams: { 50: done } }, NOW);
  assert.ok(d.facts.some(([k, v]) => k === 'In your saved audio' && v === '76 parts, 13 min'));
});

test('the 4 GB count only sound from before the end', () => {
  const room = roomOf({ space: { bytes: 5e9, before: 1e9, limit: 4e9, vods: [] } });
  assert.deepEqual([room.text, room.percent, room.full], ['1 GB of 4 GB', 25, false]);
  assert.match(room.sub, /4 GB of ended streams not counted/);
});

test('what it costs, and what it could keep', () => {
  const iso = (h) => new Date(NOW - h * 36e5).toISOString();
  const autoState = {
    channels: {},
    vods: {
      1: {
        channel: 'a',
        createdAt: iso(30),
        endedAt: NOW - 20 * 36e5,
        lastRun: 1,
        muted: 9,
        restorable: 2,
        rescued: 3,
      },
      2: { channel: 'a', createdAt: iso(4), live: true },
      3: { channel: 'a', createdAt: iso(300), endedAt: NOW - 290 * 36e5 },
      4: { channel: 'b', createdAt: iso(10), endedAt: NOW },
    },
  };
  const [a] = choiceRows({ choices: [{ login: 'a', chosen: true, reason: 'lost', lost: 7 }] }, [{ login: 'a' }], {
    mode: 'auto',
    rules: {},
    autoState,
    now: NOW,
  });
  assert.equal(a.text, 'lost 7 parts lately · about 1.4 GB a week');
  assert.equal(Math.round(dayBytes({}, autoState, ['a', 'b'], NOW) / 1e6), 200, 'only channels it would choose');
  assert.deepEqual([lostParts(autoState, ['a', 'b']), rescuedParts(autoState)], [7, 3]);
  assert.equal(dayBytes({}, null, ['a'], NOW), 0);
});
