// src/hook/page-only/live-recorder.js: catching up with a live stream from the
// audio-only file, and comparing with what Twitch has left after the muting.
import test from 'node:test';
import assert from 'node:assert/strict';
import { segment } from '../helpers/ts.mjs';
import { setupHookEnv, src } from '../helpers/env.mjs';

const BASE = 'https://cdn.example/abc_chan_1_2';
/** Twitch as it is now: which files exist, the list, and every request. */
const T = { files: new Map(), list: '', asked: [], status: {} };
const part = (n, fill = n + 1) => segment({ pts: 900000 + n * 900000, fill }).bytes;
const list = (names, end) =>
  [
    '#EXTM3U',
    '#EXT-X-PLAYLIST-TYPE:EVENT',
    ...names.flatMap((n) => ['#EXTINF:10.000,', n]),
    end ? '#EXT-X-ENDLIST' : '',
  ].join('\n');
const MASTER = ['chunked', '480p30', 'audio_only']
  .flatMap((q) => [
    `#EXT-X-STREAM-INF:BANDWIDTH=1,CODECS="${q === 'audio_only' ? 'mp4a.40.2' : 'avc1.4D401F,mp4a.40.2'}"`,
    `${BASE}/${q}/index-dvr.m3u8`,
  ])
  .join('\n');
T.master = MASTER;
const fetch = async (url) => {
  url = String(url && url.url ? url.url : url);
  T.asked.push(url);
  if (url.includes('gql.twitch.tv'))
    return new Response(JSON.stringify({ data: { videoPlaybackAccessToken: { value: '{}', signature: 's' } } }));
  if (url.includes('usher')) return new Response(`#EXTM3U\n${T.master}`);
  if (T.status[url]) return new Response('', { status: T.status[url] });
  if (url.endsWith('/index-dvr.m3u8')) return new Response(T.list);
  const f = T.files.get(url.slice(BASE.length + 1));
  return f ? new Response(f) : new Response('', { status: 403 });
};
const { scope } = setupHookEnv({ fetch });
globalThis.fetch = fetch;
scope.location.pathname = '/robots.txt';
Object.defineProperty(navigator, 'storage', {
  value: { estimate: async () => ({ quota: 100e9, usage: 0 }) },
  configurable: true,
});
const { readParts, readQualities, runLiveTask, spread, stretches } = await import(
  src('hook/page-only/live-recorder.js')
);
await (
  await import('../helpers/env.mjs')
).storeReady;
const task = (more) =>
  Object.assign({ act: 'catchUp', why: 'first', vodId: '9', channel: 'chan', title: 'T', streamedAt: 5 }, more);
const live = (n) => {
  for (let i = 0; i < n; i++) if (!T.files.has(`audio_only/${i}.ts`)) T.files.set(`audio_only/${i}.ts`, part(i));
  T.list = list(Array.from({ length: n }, (_, i) => `${i}.ts`));
};

test('a list of parts: numbers, muted ones by name or by the API, MP4 header, end', () => {
  const r = readParts(list(['0.ts', '1-muted.ts', '2.ts', '3-unmuted.ts'], true), [[20, 5]]);
  assert.deepEqual(
    r.parts.map((p) => [p.num, p.muted, p.start]),
    [
      [0, false, 0],
      [1, true, 10],
      [2, true, 20],
      [3, true, 30],
    ],
  );
  assert.equal(r.ended, true);
  assert.equal(readParts('#EXT-X-MAP:URI="init-0.mp4"\n#EXTINF:10,\n0.mp4').init, 'init-0.mp4');
  assert.deepEqual(
    readQualities(MASTER, 'https://usher/x').map((q) => [q.dir, q.ext]),
    [
      ['chunked', '.ts'],
      ['480p30', '.ts'],
      ['audio_only', '.ts'],
    ],
  );
  assert.deepEqual(stretches([5, 1, 2, 3]), [
    [1, 3],
    [5, 5],
  ]);
  assert.deepEqual(spread([1, 2, 3, 4, 5], 3), [1, 3, 5]);
});

test('the first catch-up stores every part, the next only the new ones, with one request before them', async () => {
  live(20);
  const a = await runLiveTask(task());
  assert.equal(a.error, undefined);
  assert.deepEqual([a.there, a.had, a.added, a.gone, a.failed, a.ended], [20, 0, 20, 0, 0, false]);
  assert.equal(a.length, 200);
  assert.equal(a.container, 'ts');
  assert.ok(a.bytes > a.storedBytes, 'the wrapping is removed');
  assert.equal(a.space.parts, 20);
  live(26);
  T.asked = [];
  const b = await runLiveTask(task({ why: '10 minutes' }));
  assert.deepEqual([b.there, b.had, b.added], [26, 20, 6]);
  assert.equal(T.asked.length, 7, 'the list, then 6 parts');
  assert.ok(!T.asked.some((u) => /chunked|480p|gql|usher/.test(u)), 'never a video file, no new access');
});

test('a part gone is said, and asked for again; one under its other name is found', async () => {
  live(29);
  T.files.delete('audio_only/26.ts');
  T.files.set('audio_only/27-unmuted.ts', T.files.get('audio_only/27.ts'));
  T.files.delete('audio_only/27.ts');
  const r = await runLiveTask(task());
  assert.deepEqual([r.added, r.gone, r.goneParts, r.fallback], [2, 1, [[26, 26]], 1]);
  T.files.set('audio_only/26.ts', part(26));
  const again = await runLiveTask(task());
  assert.deepEqual([again.had, again.added, again.gone], [28, 1, 0]);
});

test('the last catch-up compares a few stored parts with the files', async () => {
  T.list = list(
    Array.from({ length: 29 }, (_, i) => `${i}.ts`),
    true,
  );
  const same = await runLiveTask(task({ why: 'end' }));
  assert.equal(same.ended, true);
  assert.equal(same.samples.length, 3);
  assert.ok(same.samples.every(([, ok]) => ok === true));
  const was = T.files.get('audio_only/28.ts');
  T.files.set('audio_only/28.ts', part(28, 99));
  const other = await runLiveTask(task({ why: 'end' }));
  assert.equal(other.samples.find(([n]) => n === 28)[1], false);
  T.files.set('audio_only/28.ts', was);
});

test('after the muting: what is stored and gone at Twitch, and which files are left', async () => {
  const muted = [3, 4, 5, 30];
  T.list = list(
    Array.from({ length: 31 }, (_, i) => (muted.includes(i) ? `${i}-unmuted.ts` : `${i}.ts`)),
    true,
  );
  for (const n of muted) T.files.delete(`audio_only/${n}.ts`);
  T.files.set('chunked/5-unmuted.ts', part(5));
  T.files.set('audio_only/4-unmuted.ts', part(4));
  const r = await runLiveTask(task({ act: 'compare', why: 'muted' }));
  assert.equal(r.error, undefined);
  assert.deepEqual([r.muted, r.stored, r.missing, r.missingParts], [4, 3, 1, [[30, 30]]]);
  assert.deepEqual(
    r.parts.sort((a, b) => a[0] - b[0]),
    [
      [3, 1, null],
      [4, 1, 'audio_only/N-unmuted'],
      [5, 1, 'chunked/N-unmuted'],
      [30, 0, null],
    ],
  );
  assert.deepEqual(r.left, { 'audio_only/N-unmuted': 1, 'chunked/N-unmuted': 1 });
  assert.deepEqual(r.samples, [[4, true]]);
});

test('no audio-only file: left to auto-save, nothing downloaded', async () => {
  T.master = MASTER.split('\n').slice(0, 4).join('\n');
  const was = T.files;
  T.files = new Map();
  const r = await runLiveTask(task({ vodId: '10' }));
  T.files = was;
  assert.equal(r.left, 'no audio-only file');
  assert.equal(r.added, undefined);
});

test('audio-only files the list of qualities leaves out: found in their folder, and followed', async () => {
  const other = `${BASE.replace('abc_chan_1_2', 'def_chan_3_4')}`;
  const was = [T.master, T.files, T.list];
  T.master = MASTER.split('\n').slice(0, 4).join('\n').replaceAll(BASE, other);
  T.files = new Map();
  live(6);
  const files = T.files;
  T.files = { get: (k) => files.get(k) };
  T.asked = [];
  const first = await runLiveTask(task({ vodId: '11' }));
  assert.deepEqual([first.left, first.error, first.there, first.added], [undefined, undefined, 6, 6]);
  assert.ok(!T.asked.some((u) => /(chunked|480p30)\/\d/.test(u)), 'the sound never comes from a video file');
  T.files = files;
  live(8);
  T.asked = [];
  const next = await runLiveTask(task({ vodId: '11', why: '10 minutes' }));
  assert.deepEqual([next.had, next.added], [6, 2]);
  assert.equal(T.asked.length, 3, 'the same list, then 2 parts: no new access');
  T.status = Object.fromEntries(
    [0, 1, 2, 3, 4, 5, 6, 7].flatMap((n) => ['', '-unmuted'].map((x) => [`${other}/audio_only/${n}${x}.ts`, 500])),
  );
  const silent = await runLiveTask(task({ vodId: '12' }));
  assert.match(silent.error, /no answer/, 'no answer is not "not there": tried again');
  T.status = {};
  [T.master, T.files, T.list] = was;
  await runLiveTask(task({ act: 'clean', vodId: '11', leave: true }));
});

test('the muted parts were moved to the real saves, and are not downloaded again', async () => {
  T.master = MASTER;
  const { loadSavedNums, listSaved } = await import(src('hook/saved-audio/saved-parts.js'));
  assert.deepEqual([...(await loadSavedNums('abc_chan_1_2'))].sort(), [3, 4, 5]);
  assert.equal((await listSaved())[0].title, 'T');
  const again = await runLiveTask(task({ act: 'compare', why: 'later' }));
  assert.deepEqual([again.moved, again.unmoved, again.stored], [0, 0, 3]);
  const up = await runLiveTask(task());
  assert.equal(up.had, 29);
});

test('cleaning: parts muted meanwhile are moved first; without the list, nothing is deleted until Twitch refused often', async () => {
  const { loadSavedNums } = await import(src('hook/saved-audio/saved-parts.js'));
  const usher = `${BASE}/audio_only/index-dvr.m3u8`;
  T.status[usher] = 500;
  assert.ok((await runLiveTask(task({ act: 'clean', sure: true }))).error, 'no answer: never deleted');
  T.status[usher] = 404;
  const no = await runLiveTask(task({ act: 'clean' }));
  assert.ok(no.error);
  assert.ok(no.space.parts > 20);
  delete T.status[usher];
  T.list = T.list.replace('\n7.ts', '\n7-muted.ts');
  const r = await runLiveTask(task({ act: 'clean' }));
  assert.equal(r.error, undefined);
  assert.deepEqual([r.moved, r.unmoved, r.space.parts], [1, 0, 0]);
  assert.ok(r.cleaned > 20);
  assert.ok((await loadSavedNums('abc_chan_1_2')).has(7));
});

test('a VOD you deleted or watched: nothing goes to the saves', async () => {
  live(31);
  await runLiveTask(task({ vodId: '9' }));
  const r = await runLiveTask(task({ act: 'compare', ranges: [[100, 50]], leave: true }));
  assert.equal(r.moved, undefined);
  const c = await runLiveTask(task({ act: 'clean', ranges: [[100, 50]], leave: true }));
  assert.deepEqual([c.moved, c.space.parts], [undefined, 0]);
});
