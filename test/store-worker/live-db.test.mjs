// src/store-worker/live-db.js: the sound saved during streams, in a database of
// its own: the same write twice counts once, and it stops at its limit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setupHookEnv, src } from '../helpers/env.mjs';

const { indexedDB } = setupHookEnv();
let quota = 100e9;
Object.defineProperty(navigator, 'storage', {
  value: { estimate: async () => ({ quota, usage: 0 }) },
  configurable: true,
});
const db = await import(src('store-worker/live-db.js'));
const rec = (n, fill = 1) => ({ fmt: 'adts', data: new Uint8Array(n).fill(fill) });
const about = { vod: 'abc_chan_1_2', vodId: 77, channel: 'chan', title: 'T', list: 'https://x/index.m3u8' };

test('nothing stored yet', async () => {
  const r = await db.liveNums('77');
  assert.equal(r.vod, null);
  assert.deepEqual(r.nums, []);
});

test('parts are stored, and the same ones again change nothing', async () => {
  const items = [
    [0, rec(100)],
    [1, rec(200)],
  ];
  assert.deepEqual(await db.liveAdd(about, items), { stored: 2, bytes: 300 });
  await db.liveAdd(about, items);
  await db.liveAdd(Object.assign({}, about, { vod: 'other', vodId: 78 }), [[5, rec(50)]]);
  const space = await db.liveSpace();
  assert.equal(space.bytes, 350);
  assert.equal(space.parts, 3);
  assert.equal(space.vods.find((v) => v.vodId === '77').bytes, 300);
  assert.equal('list' in space.vods[0], false, 'no address leaves the database');
  const mine = await db.liveNums(77);
  assert.deepEqual(mine.nums, [0, 1]);
  assert.equal(mine.list, about.list);
  assert.equal((await db.liveGet(about.vod, 1)).data.length, 200);
  assert.equal(await db.liveGet(about.vod, 9), undefined);
});

test('the real saves are in another database', async () => {
  assert.ok(await indexedDB.open('vod-unmuter-live', 1));
  const { audioRange } = await import(src('store-worker/database.js'));
  assert.ok(audioRange('x'));
});

test('it leaves 2 GB free for the real saves: nothing is pushed out, it stops', async () => {
  quota = 2e9 + 100;
  await db.liveSpace();
  assert.deepEqual(await db.liveAdd(about, [[2, rec(101)]]), { full: true });
  assert.equal((await db.liveSpace()).parts, 3);
  assert.deepEqual(await db.liveAdd(about, [[2, rec(80)]]), { stored: 1, bytes: 80 });
});

test('emptied by the Dev page only', async () => {
  await db.liveClear();
  const s = await db.liveSpace();
  assert.equal(s.parts, 0);
  assert.deepEqual(s.vods, []);
});

test('one VOD deleted: the others stay, and twice is the same', async () => {
  await db.liveClear();
  await db.liveAdd(about, [[0, rec(10)]]);
  await db.liveAdd(Object.assign({}, about, { vod: 'abc_chan_1_23', vodId: 79 }), [[0, rec(20)]]);
  assert.equal(await db.liveRemove([77]), 1);
  assert.equal(await db.liveRemove(['77']), 0);
  const space = await db.liveSpace();
  assert.equal(space.bytes, 20);
  assert.deepEqual(
    space.vods.map((v) => v.vodId),
    ['79'],
  );
  assert.equal(await db.liveGet(about.vod, 0), undefined);
});
