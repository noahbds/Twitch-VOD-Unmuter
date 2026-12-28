// "Delete saved audio": hearing parts (src/hook/recovery/heard-parts.js), what
// storage remembers of it and deletes (src/store-worker/saved-db.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setupHookEnv, src } from '../helpers/env.mjs';

setupHookEnv({ page: true });
const saved = await import(src('hook/saved-audio/saved-parts.js'));
const { forgetHeard, hearParts, isHeardOut, notePlayed, plannedDeletion, storeHeard } = await import(
  src('hook/recovery/heard-parts.js')
);
const { updateSettings } = await import(src('hook/base/hook-state.js'));

const VOD = 'a1b2c3d4e5_some_channel_42424242_1700000000';
const record = { fmt: 'aac', type: 0x0f, pts: 0, kbps: 96, data: new Uint8Array(100) };
const D = 864e5;
const now = Date.now();
const save = async (...nums) => {
  for (const n of nums) await saved.putRecord(VOD, n, record, false);
};
const info = async () => (await saved.listSaved(true)).find((v) => v.vod === VOD);
const nums = async () => [...(await saved.loadSavedNums(VOD))].sort();
const settle = () => new Promise((r) => setTimeout(r, 30));
/** A job of 10 s parts from 100 s on. */
const jobOf = (...sources) => ({
  vodKey: VOD,
  heard: new Map(),
  segs: sources.map((source, i) => ({ num: i + 1, start: 100 + i * 10, duration: 10, source })),
});
test.beforeEach(async () => {
  updateSettings({ enabled: true, deleteHeard: 'parts', deleteHeardAfter: 1 });
  await saved.deleteSavedVod(VOD);
});

test('a part played through with its sound back was heard; skipped or silent ones were not', async () => {
  await save(1, 2, 3);
  const job = jobOf('saved', 'saved', '', '/.ts');
  hearParts(job, 95, 105, now);
  assert.deepEqual([...job.heard.keys()], [], 'half of it');
  for (let s = 105; s < 133; s++) hearParts(job, s, s + 1, now);
  assert.deepEqual([...job.heard.keys()], [1, 2], 'part 3 stayed muted, part 4 only began');
  await settle();
  assert.deepEqual([...(await saved.loadHeard(VOD)).keys()], [1, 2], 'stored');
  hearParts(job, 104, 105, now + 5 * 60e3);
  assert.equal(job.heard.get(1), now + 5 * 60e3, 'a second of it again: counted from then');
  updateSettings({ enabled: false });
  hearParts(job, 130, 141, now);
  assert.equal(job.heard.has(4), false, 'the extension is off: it was silent');
});

test('heard before anything was saved: stored with the first saved part', async () => {
  const job = jobOf('/.ts');
  hearParts(job, 100, 110, now);
  await settle();
  assert.equal(job.heardToStore.size, 1, 'waits');
  await save(5);
  await storeHeard(job);
  assert.deepEqual([...(await saved.loadHeard(VOD))], [[1, now]]);
});

test('not saved again once the wait is over, only with "each part I\'ve heard"', () => {
  const job = jobOf('/.ts', '/.ts', '/.ts');
  job.heard = new Map([
    [1, now - 2 * D],
    [2, now - D / 2],
  ]);
  assert.deepEqual(
    job.segs.map((s) => isHeardOut(job, s)),
    [true, false, false],
  );
  assert.equal(isHeardOut(Object.assign({ forceSave: true }, job), job.segs[0]), false, 'the whole VOD was asked for');
  updateSettings({ deleteHeard: 'all' });
  assert.equal(isHeardOut(job, job.segs[0]), false);
});

test('storage deletes the parts heard before a time, and remembers them', async () => {
  await save(1, 2, 3);
  await saved.noteHeard(
    VOD,
    new Map([
      [1, now - 2 * D],
      [2, now],
    ]),
  );
  let v = await info();
  assert.deepEqual([v.heard.map(([, n]) => n), v.heardGone], [[1, 1], undefined]);
  assert.ok(v.heard[0][0] <= now - 2 * D && v.heard[0][0] > now - 2 * D - 6e4, 'to the minute, never later');
  assert.equal(await saved.dropHeard(VOD, now - D), 1);
  assert.deepEqual(await nums(), [2, 3], 'part 3 was never heard, part 2 not long enough ago');
  v = await info();
  assert.deepEqual([v.segments, v.bytes, v.heardGone, v.heard.length], [2, 200, 1, 1]);
  assert.equal(await saved.dropHeard(VOD, now - D), 0, 'nothing left to delete');
});

test('storage deletes all of a VOD, unless it was pinned or heard since', async () => {
  await save(1, 2, 3);
  await saved.noteHeard(VOD, new Map([[1, now]]));
  assert.equal(await saved.dropHeard(VOD, now - D, true), 0, 'heard since');
  await saved.updateVodInfo(VOD, { pinned: true });
  assert.equal(await saved.dropHeard(VOD, now + 1, true), 0, 'pinned');
  assert.equal(await saved.dropHeard(VOD, now + 1), 0, 'pinned');
  await saved.updateVodInfo(VOD, { pinned: false });
  assert.equal(await saved.dropHeard(VOD, now + 1, true), 3);
  assert.deepEqual(await nums(), []);
  assert.equal((await saved.listSaved()).length, 0, 'not listed any more');
  assert.equal((await saved.loadHeard(VOD)).size, 1, 'but what was heard is remembered');
  assert.equal(await saved.dropHeard('unknown', now, true), 0);
});

test('asked for again: what was heard no longer counts', async () => {
  await save(1);
  const job = jobOf('saved');
  hearParts(job, 100, 110, now);
  await settle();
  await forgetHeard(job);
  assert.deepEqual([job.heard.size, (await saved.loadHeard(VOD)).size], [0, 0]);
});

test('what the player is told: when it is deleted', () => {
  const job = Object.assign(jobOf('saved', 'saved', 'saved'), { saved: new Set([1, 2]), total: 7200 });
  assert.equal(plannedDeletion(job), null, 'nothing heard');
  hearParts(job, 100, 110, now);
  assert.deepEqual(plannedDeletion(job), { at: now + D, whole: false });
  updateSettings({ deleteHeard: 'all' });
  assert.equal(plannedDeletion(job), null, '1 of 2');
  hearParts(job, 110, 120, now + 1);
  assert.deepEqual(plannedDeletion(job), { at: now + 1 + D, whole: true }, 'part 3 has no saved copy');
  assert.equal(plannedDeletion(Object.assign({}, job, { live: true })), null, 'its stream goes on');
  assert.equal(plannedDeletion(Object.assign({}, job, { pinned: true })), null);
  updateSettings({ deleteHeard: 'end' });
  notePlayed(job, 0, 1000, now);
  assert.equal(plannedDeletion(job), null);
  notePlayed(job, 7100, 7170, now);
  assert.deepEqual(plannedDeletion(job), { at: now + D, whole: true });
});
