// src/dev/analysis/live.js, its problems (findings/live-rules.js), and its way
// through an export: files, opened again, cut to a time, names made up.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  judgeChoice,
  liveLines,
  liveStream,
  liveStreams,
  liveText,
  liveTotals,
  marginText,
} from '../../src/dev/analysis/live.js';
import { LIVE_RULES } from '../../src/dev/analysis/findings/live-rules.js';
import { findings } from '../../src/dev/analysis/findings/rules.js';
import { sliceOf } from '../../src/dev/analysis/slice.js';
import { anonymize } from '../../src/dev/analysis/anonymize.js';
import { twitchsOwn } from '../../src/dev/analysis/contexts.js';
import { filesOfExport } from '../../src/pages/dev/data/gather.js';
import { readExport } from '../../src/pages/dev/data/import.js';
import { bgLines, fromParts } from '../../src/pages/dev/data/parts.js';
import { addLiveEvent } from '../helpers/live-events.mjs';

const T0 = Date.UTC(2026, 11, 30, 12),
  MIN = 6e4;
const up = (at, more) =>
  Object.assign(
    {
      type: 'catchUp',
      why: '10 minutes',
      at: at + 5000,
      startedAt: at,
      ms: 5000,
      container: 'ts',
      there: 360,
      had: 0,
      added: 360,
      length: 3600,
      bytes: 1e8,
      storedBytes: 9e7,
      gone: 0,
      failed: 0,
      lastStoredAt: at + 4000,
      steps: { list: 200, download: 9000, unpack: 1000, store: 500 },
      waiting: 9e7,
      memoryMb: 60,
    },
    more,
  );
/** A stream muted 90 s after its end, whose last catch-up was `late` ms after the end. */
const stream = (late = 20e3, more = {}) => ({
  vodId: '2972581237',
  channel: 'somechannel',
  title: 'My secret title',
  streamedAt: T0 - 60 * MIN,
  events: [
    { type: 'follow', at: T0, why: 'lost' },
    up(T0 + 1000),
    { type: 'ended', at: T0 + 10 * MIN, endedAt: T0 + 9 * MIN },
    up(T0 + 9 * MIN + late, {
      why: 'end',
      there: 420,
      had: 360,
      added: 60,
      bytes: 2e7,
      storedBytes: 1.8e7,
      length: 4200,
      ended: true,
      waiting: 1.08e8,
      samples: [
        [1, true],
        [2, true],
      ],
    }),
    { type: 'muted', at: T0 + 12 * MIN, before: T0 + 11 * MIN, mutedSec: 180, ranges: 1 },
    {
      type: 'compare',
      why: 'muted',
      at: T0 + 12 * MIN + 9000,
      muted: 18,
      stored: 17,
      missing: 1,
      missingParts: [[418, 418]],
      parts: [...Array(17)].map((_, i) => [400 + i, 1, i < 5 ? 'chunked/N' : null]).concat([[418, 0, null]]),
      left: { 'chunked/N': 5 },
    },
  ],
  ...more,
});
const data = (...list) => ({
  now: T0 + 60 * MIN,
  version: '3.4.0',
  live: false,
  page: true,
  bg: [],
  runs: [],
  stats: [],
  vods: [],
  lines: [],
  traces: [],
  requests: {},
  missing: [],
  notes: {},
  autoState: { vods: {}, channels: {} },
  liveSaves: Object.fromEntries(list.map((s) => [s.vodId, s])),
  liveSaving: { mode: 'auto', choices: [], streams: {}, space: null },
});
const ids = (d) =>
  findings(d)
    .filter((f) => f.rule.startsWith('live-'))
    .map((f) => f.rule);

test("a stream's numbers: parts, bytes, margin, what was rescued", () => {
  const s = liveStream(stream());
  assert.deepEqual([s.stored, s.there, s.bytes, s.storedBytes, s.state], [420, 420, 1.2e8, 1.08e8, 'done']);
  assert.equal(s.safeAt, T0 + 9 * MIN + 24e3);
  assert.deepEqual(s.margin, { least: 96e3, most: 156e3 });
  assert.deepEqual([s.compare.rescued, s.compare.lost, s.compare.backed, s.compare.rescuedAll], [12, 1, 5, 12]);
  assert.equal(s.samples.same, 2);
  const t = liveTotals([s]);
  assert.deepEqual([t.late, t.margins, t.rescued, t.lost, t.muted], [0, 1, 12, 1, 1]);
  assert.equal(Math.round(t.perPart.download), 43);
});

test('a comparison of only some of the parts is scaled to all of them', () => {
  const s = stream();
  Object.assign(s.events[5], { muted: 180, stored: 170, missing: 10 });
  const c = liveStream(s).compare;
  assert.deepEqual([c.rescuedAll, c.lostAll], [120, 10]);
});

test('the muting first: too late; between two looks: not sure', () => {
  const late = liveStream(stream(4 * MIN));
  assert.ok(late.margin.most < 0);
  assert.match(marginText(late.margin), /too late/);
  assert.ok(ids(data(stream(4 * MIN))).includes('live-late'));
  const between = liveStream(stream(2.5 * MIN - 4000));
  assert.ok(between.margin.least < 0 && between.margin.most > 0);
  assert.match(marginText(between.margin), /not sure/);
  assert.equal(liveTotals([between]).maybeLate, 1);
});

test('problems: only what went wrong', () => {
  assert.deepEqual(ids(data(stream())), ['live-lost']);
  const s = stream();
  s.events = s.events
    .slice(0, 2)
    .concat([
      { type: 'skip', act: 'catchUp', why: 'no Twitch tab', at: T0 + MIN, times: 3, until: T0 + 7 * MIN },
      { type: 'hole', at: T0 + 50 * MIN, ms: 40 * MIN },
      up(T0 + 51 * MIN, { error: 'HTTP 500', added: undefined }),
      up(T0 + 52 * MIN, { gone: 2, goneParts: [[7, 8]], had: 358, added: 0, samples: [[1, false]] }),
    ]);
  const d = data(s);
  d.liveSaving.space = { at: T0, bytes: 4e9, limit: 4e9, room: 0, vods: [] };
  assert.deepEqual(ids(d).sort(), ['live-differs', 'live-failed', 'live-gap', 'live-skipped', 'live-space']);
  assert.match(findings(d).find((f) => f.rule === 'live-skipped').text, /4 times: no Twitch tab; no look for 40 min/);
  assert.equal(new Set(LIVE_RULES.map((r) => r.id)).size, LIVE_RULES.length);
});

test('every event has words, and is a line of the log under its own stage', () => {
  const d = data(stream());
  for (const e of stream().events) assert.ok(!/undefined|NaN/.test(liveText(e)), liveText(e));
  assert.equal(liveLines(d).length, 6);
  const found = bgLines(d, { stages: ['live'], traces: true });
  assert.equal(found.length, 6);
  assert.ok(found.every((l) => l.stage === 'live' && l.data.vodId === '2972581237'));
});

test('the choice, judged: followed for nothing, and lost without being followed', () => {
  const quiet = stream(20e3, { vodId: '5', channel: 'quiet' });
  quiet.events = quiet.events.slice(0, 4);
  const d = data(quiet, stream());
  d.autoState.vods = { 8: { channel: 'other', endedAt: T0 + 5, lastRun: 1, muted: 10, restorable: 4 } };
  const j = judgeChoice(d);
  assert.deepEqual(
    j.forNothing.map((c) => c.channel),
    ['quiet'],
  );
  assert.deepEqual(j.missed, [{ channel: 'other', vods: 1, lost: 6 }]);
});

test('export: a file per stream, a table, a summary; opened again it is the same, once', () => {
  const d = data(stream());
  const files = new Map(filesOfExport(d, null).map((f) => [f.name.replace(/^[^/]+\//, ''), f.data]));
  const own = [...files.keys()].filter((n) => n.startsWith('live/'));
  assert.deepEqual(own, ['live/somechannel_2026-12-30_2972581237.json']);
  assert.equal(JSON.parse(files.get(own[0])).events.length, 6);
  assert.equal(files.get('tables/live.csv').trim().split('\n').length, 2);
  assert.match(files.get('ai-summary.md'), /## Sound saved during streams/);
  const again = fromParts(readExport(files, 'x'));
  assert.deepEqual(again.liveSaves, d.liveSaves);
  assert.equal(bgLines(again, { stages: ['live'], traces: true }).length, 6);
  assert.deepEqual(liveStreams(again)[0].margin, { least: 96e3, most: 156e3 });
});

test('cut to a time, and with made-up names', () => {
  const d = data(stream());
  const early = sliceOf(d, [], { to: T0 + 5 * MIN });
  assert.equal(early.liveSaves[2972581237].events.length, 2);
  assert.deepEqual(sliceOf(d, [], { from: T0 + 50 * MIN }).liveSaves, {});
  const text = JSON.stringify(anonymize({ liveSaves: d.liveSaves }).data);
  assert.ok(!/somechannel|secret|2972581237/.test(text), text.slice(0, 300));
});

test('the same catch-up put off again and again is one event', () => {
  const all = {};
  for (let i = 0; i < 5; i++)
    addLiveEvent(all, { vodId: '1', channel: 'c', type: 'skip', why: 'no Twitch tab', at: T0 + i });
  addLiveEvent(all, { vodId: '1', channel: 'c', type: 'skip', why: 'other', at: T0 + 9 });
  assert.deepEqual(
    all[1].events.map((e) => [e.why, e.times]),
    [
      ['no Twitch tab', 5],
      ['other', undefined],
    ],
  );
});

test("Twitch's own fetch wrapper is known by its form, whatever its names", () => {
  const code = (p) =>
    `function(){var d=t();d.${p}[3]=arguments;for(var s=0;s<arguments.length;s++)d.${p}[s+4]=arguments[s]`;
  assert.equal(twitchsOwn({ what: 'fetch', code: code('$') }), true);
  assert.equal(twitchsOwn({ what: 'fetch', code: code('P') }), true);
  assert.equal(twitchsOwn({ what: 'fetch', code: 'function(...a){return old.apply(this,a)}' }), false);
});
