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

/** `n` AAC frames of 20 bytes, each filled with its number from `from`. */
const frames = (from, n) => {
  const out = new Uint8Array(n * 20);
  for (let i = 0; i < n; i++) {
    out.set([0xff, 0xf1, 0x50, 0x80, 20 >> 3, ((20 & 7) << 5) | 0x1f, 0xfc], i * 20);
    out.fill(from + i, i * 20 + 7, (i + 1) * 20);
  }
  return out;
};
const sound = (n) => ({ fmt: 'adts', type: 15, pts: n * 900000, data: frames(n * 10, 10) });
const saves = await import(src('store-worker/saved-db.js'));
const nums = async (vod) => [...(await saves.loadSavedNums(vod))].sort((a, b) => a - b);
/** Asks until nothing more moves. */
const sortAll = async (id, muted, max = 0) => {
  let r = await db.liveSort(id, muted, max);
  let moved = r.moved;
  while (r.moved && r.left) {
    r = await db.liveSort(id, null, max);
    moved += r.moved;
  }
  return { moved, left: r.left, limitReached: r.limitReached };
};
const fresh = async (n = 30) => {
  quota = 100e9;
  await db.liveClear();
  await saves.deleteSavedVods([about.vod]);
  await db.liveSpace();
  await db.liveAdd(
    about,
    Array.from({ length: n }, (_, i) => [i, sound(i)]),
  );
};

test('muted parts move to the real saves, with the frames around each stretch; the rest stays', async () => {
  await fresh();
  const muted = Array.from({ length: 14 }, (_, i) => i + 5).concat(29, 40);
  assert.deepEqual(await sortAll(77, muted), { moved: 15, left: 0, limitReached: undefined });
  assert.deepEqual(await nums(about.vod), [...muted.slice(0, 14), 29]);
  const [vod] = await saves.listSaved();
  assert.deepEqual([vod.vodId, vod.channel, vod.title, vod.segments], ['77', 'chan', 'T', 15]);
  const first = await saves.loadRecord(about.vod, 5);
  assert.deepEqual([...first.lead], [...frames(42, 8)], 'the last 8 frames of part 4');
  assert.equal(first.trail, undefined);
  assert.deepEqual([...(await saves.loadRecord(about.vod, 18)).trail], [...frames(190, 3)]);
  const last = await saves.loadRecord(about.vod, 14);
  assert.deepEqual([last.lead, last.trail], [undefined, undefined], 'between two steps: not an edge');
  assert.deepEqual([...last.data], [...sound(14).data]);
  const mine = await db.liveNums(77);
  assert.equal(mine.nums.length, 15);
  assert.equal(mine.moved.length, 15);
});

test('stopped after the copy: the next call finishes, and a part saved by auto-save stays as it is', async () => {
  await fresh();
  await saves.putRecord(about.vod, 6, rec(50), false);
  await saves.putRecord(about.vod, 5, sound(5), false);
  assert.equal((await sortAll(77, [5, 6, 7])).moved, 3);
  assert.deepEqual(await nums(about.vod), [5, 6, 7]);
  assert.equal((await saves.loadRecord(about.vod, 6)).data.length, 50);
  assert.equal((await sortAll(77, [5, 6, 7])).moved, 0, 'done twice: the same');
});

test("no room under the saves' limit: muted parts stay, even when the rest is deleted, and move later", async () => {
  await fresh();
  const r = await sortAll(77, [1, 2, 3], 0.0001);
  assert.deepEqual(r, { moved: 0, left: 3, limitReached: true });
  assert.equal((await db.liveSpace()).vods[0].muted, 3);
  assert.deepEqual(await db.liveClean(77), { parts: 27, bytes: 27 * 200, left: 3 });
  assert.deepEqual((await db.liveNums(77)).nums, [1, 2, 3]);
  assert.equal((await sortAll(77, null)).moved, 3);
  assert.deepEqual(await db.liveClean(77), { parts: 0, bytes: 0, left: 0 });
  assert.equal((await db.liveSpace()).vods.length, 0);
  assert.deepEqual(await nums(about.vod), [1, 2, 3]);
});

test('only the sound of streams not over counts against the limit; sorted ones make room when little is left', async () => {
  await fresh();
  assert.equal((await db.liveSpace()).before, 6000);
  await db.liveOver(77);
  const space = await db.liveSpace();
  assert.deepEqual([space.before, space.bytes, space.limit], [0, 6000, 4e9]);
  const next = Object.assign({}, about, { vod: 'next', vodId: 80 });
  quota = 2e9 - 1;
  await db.liveSpace();
  assert.deepEqual(await db.liveAdd(next, [[0, rec(10)]]), { full: true });
  assert.equal((await db.liveSpace()).parts, 30, 'not sorted yet: nothing is deleted');
  await sortAll(77, [1]);
  await db.liveAdd(next, [[0, rec(10)]]);
  assert.equal((await db.liveSpace()).parts, 0, 'sorted: what is left goes first');
  assert.deepEqual(await nums(about.vod), [1]);
});
