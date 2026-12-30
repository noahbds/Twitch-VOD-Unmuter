// The browser's storage is full, then has room again: saving goes on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { posted, setupHookEnv, src, storeReady } from '../helpers/env.mjs';
import { createFakeIndexedDB } from '../helpers/fake-idb.mjs';
import { segment } from '../helpers/ts.mjs';

// The minute between two tries runs when the test says so.
const realSetTimeout = globalThis.setTimeout;
const minutes = [];
globalThis.setTimeout = (fn, ms, ...a) => {
  if (ms === 60e3) return minutes.push(fn);
  const t = realSetTimeout(fn, ms, ...a);
  return ms > 5000 ? t.unref() : t;
};
const aMinute = async () => {
  for (const fn of minutes.splice(0)) await fn();
  await new Promise((r) => realSetTimeout(r, 50));
};

const idb = createFakeIndexedDB({ quotaBytes: 10 });
const asked = [];
setupHookEnv({
  page: false, // the player worker
  idb,
  fetch: async (url) => {
    asked.push(url);
    return new Response(segment({ pts: 900000, fill: 0x55, frames: 4 }).bytes);
  },
});
await storeReady;
const { jobs, setCurrentJob } = await import(src('hook/recovery/recovery-state.js'));
const saving = await import(src('hook/recovery/save-parts.js'));
const saved = await import(src('hook/saved-audio/saved-parts.js'));
const { updateSettings } = await import(src('hook/base/hook-state.js'));
updateSettings({ saveAudio: true, saveMode: 'whole', saveQuality: 'original' });

function makeJob() {
  const vodBase = 'https://d1m7jfoe9zdc1j.cloudfront.net/room_chan_1_1700000000/';
  const job = {
    vodKey: 'room_chan_1_1700000000',
    vodBase,
    base: vodBase + 'chunked/',
    dir: 'chunked',
    segs: [],
    saved: new Set(),
    heard: new Map(),
    total: 100,
    finished: true,
  };
  for (const num of [3, 4, 5])
    job.segs.push({
      job,
      num,
      query: '',
      start: num * 10,
      duration: 10,
      source: '.ts',
      urls: { '.ts': `${job.base}${num}.ts`, '-unmuted.ts': `${job.base}${num}-unmuted.ts` },
    });
  jobs.push(job);
  if (setCurrentJob) setCurrentJob(job);
  return job;
}

test('full storage: tried again every minute with no request, then the rest is saved', async () => {
  const job = makeJob();
  await saving.maybeSaveAll(job);
  assert.deepEqual([job.storageFull, job.limitReached, saved.storageFull, job.saved.size], [true, true, true, 0]);
  const before = asked.length;
  await aMinute();
  assert.deepEqual([job.storageFull, job.saved.size], [true, 0], 'still full');
  assert.equal(asked.length, before, 'nothing downloaded to find out');
  idb.quotaBytes = Infinity;
  await aMinute();
  for (let i = 0; i < 40 && job.saved.size < 3; i++) await new Promise((r) => realSetTimeout(r, 25));
  assert.deepEqual([...job.saved].sort(), [3, 4, 5]);
  assert.deepEqual([job.storageFull, job.limitReached, saved.storageFull], [false, false, false]);
  assert.ok(
    posted.some((m) => m.type === 'storageRoom'),
    'the other parts of the extension are told',
  );
  assert.equal(minutes.length, 0, 'no more tries');
  jobs.length = 0;
});
