// Storage worker: the sound saved while a stream is live, waiting to know what
// Twitch mutes (docs/IDEAS.md, 21). A database of its own, so the real saves
// keep theirs as it is, and a bug here can't touch them. Once Twitch has muted
// the VOD, its muted parts go to the real saves (liveSort); the rest is deleted
// later (liveClean).
import { scope } from '../common/global-scope.js';
import { concat } from '../media/adts-muxer.js';
import { LIVE_KEEP_FREE_BYTES, LIVE_LIMIT_BYTES } from '../common/live-choice.js';
import { recBytes } from '../common/saved-format.js';
import { framesOf } from './compress-db.js';
import { audioRange } from './database.js';
import { saveRecords } from './saved-db.js';
import { log } from './store-log.js';

/**
 * IndexedDB "vod-unmuter-live" (twitch.tv's), version 1:
 *   audio: "<vod folder>|<part number>" -> record (common/saved-format.js), as
 *          in the real saves: a part can be copied there as it is
 *   parts: "<vod folder>|<part number>" -> { bytes, at, muted }: `muted` once
 *          Twitch muted it, until it is in the real saves
 *   vods:  { vod, vodId, channel, title, streamedAt, list, at, over, sorted,
 *          moved }: `list` is the address of its list of parts, asked again at
 *          each catch-up; `over`: when the stream was seen over; `sorted`: when
 *          its muted parts had all been moved; `moved`: their numbers
 */
const LIVE_DB = 'vod-unmuter-live';
const STORES = { audio: undefined, parts: undefined, vods: { keyPath: 'vod' } };

/** The open database, once asked for. */
let dbPromise = null;
/** Opens it, once (null when it can't: tried again the next time). */
function openLiveDb() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const req = scope.indexedDB.open(LIVE_DB, 1);
      req.onupgradeneeded = () => {
        for (const [name, options] of Object.entries(STORES))
          if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name, options);
      };
      req.onsuccess = () => {
        req.result.onversionchange = () => {
          req.result.close();
          dbPromise = null;
        };
        resolve(req.result);
      };
      req.onerror = () => reject(req.error);
    }).catch((e) => {
      dbPromise = null;
      log('info', 'saving during the stream is unavailable: its database does not open', e);
      return null;
    });
  return dbPromise;
}

/** One transaction, as database.js idb: `out.value` once it is committed, null without the database. */
async function run(stores, mode, work) {
  const db = await openLiveDb();
  if (!db) return null;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    const out = {};
    work(...stores.map((s) => tx.objectStore(s)), out);
    tx.oncomplete = () => resolve(out.value);
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}

/** The number of a part, from its key. */
const numOf = (key) => Number(key.slice(key.lastIndexOf('|') + 1));

/** Bytes that may still be stored, from the last look (liveSpace), less what was stored since. */
let room = 0;

/**
 * What waits: { bytes, before, parts, limit, room, free, vods: [{ vod, vodId,
 * channel, title, over, sorted, parts, muted, bytes, firstAt, lastAt }] }, or
 * null. Only `before`, the sound of streams not over yet, counts against
 * `limit`: the rest is deleted within hours. `limit` is lower than
 * LIVE_LIMIT_BYTES when the browser has little room left: the real saves come
 * first. `free`: what the browser says is left (null: it doesn't say). A VOD's
 * `muted`: its parts that couldn't be moved to the real saves yet.
 */
export async function liveSpace() {
  const got = await run(['parts', 'vods'], 'readonly', (parts, vods, out) => {
    const keys = parts.getAllKeys(),
      sizes = parts.getAll(),
      list = vods.getAll();
    list.onsuccess = () => {
      out.value = { keys: keys.result, sizes: sizes.result, vods: list.result };
    };
  });
  if (!got) return null;
  const by = new Map(
    got.vods.map(({ list, moved, ...v }) => [v.vod, Object.assign(v, { parts: 0, muted: 0, bytes: 0 })]),
  );
  let bytes = 0,
    before = 0;
  got.keys.forEach((k, i) => {
    const p = got.sizes[i],
      v = by.get(k.slice(0, k.lastIndexOf('|')));
    bytes += p.bytes;
    if (!v || !v.over) before += p.bytes;
    if (!v) return;
    v.parts++;
    if (p.muted) v.muted++;
    v.bytes += p.bytes;
    v.firstAt = Math.min(v.firstAt || Infinity, p.at);
    v.lastAt = Math.max(v.lastAt || 0, p.at);
  });
  let free = null;
  try {
    const e = await navigator.storage.estimate();
    free = Math.max(0, e.quota - e.usage);
  } catch (e) {}
  const limit =
    free === null ? LIVE_LIMIT_BYTES : Math.min(LIVE_LIMIT_BYTES, before + Math.max(0, free - LIVE_KEEP_FREE_BYTES));
  room = Math.max(0, limit - before);
  return { bytes, before, parts: got.keys.length, limit, room, free, vods: [...by.values()] };
}

/**
 * What is stored of a VOD: { vod, list, nums, moved, space }. `moved`: the
 * parts already in the real saves. `vod` is null when nothing is stored yet;
 * null without the database.
 */
export async function liveNums(vodId) {
  const space = await liveSpace();
  if (!space) return null;
  const known = space.vods.find((v) => v.vodId === String(vodId));
  if (!known) return { vod: null, list: null, nums: [], moved: [], space };
  return run(['parts', 'vods'], 'readonly', (parts, vods, out) => {
    const keys = parts.getAllKeys(audioRange(known.vod)),
      v = vods.get(known.vod);
    v.onsuccess = () => {
      out.value = {
        vod: known.vod,
        list: v.result.list || null,
        nums: keys.result.map(numOf),
        moved: v.result.moved || [],
        space,
      };
    };
  });
}

/**
 * Stores parts of a VOD, all or none: `items` is [[number, record]], `about`
 * its entry in `vods`. Done twice, it gives the same result (the storage
 * worker may be started again in between). { stored, bytes }, or { full: true }
 * when they don't fit: only what is left of sorted streams is deleted for them.
 */
export async function liveAdd(about, items) {
  const bytes = items.reduce((n, [, rec]) => n + recBytes(rec), 0);
  if (bytes > room) await liveSpace();
  if (bytes > room) await dropSorted();
  if (bytes > room) return { full: true };
  const at = Date.now();
  try {
    const ok = await run(['audio', 'parts', 'vods'], 'readwrite', (audio, parts, vods, out) => {
      for (const [num, rec] of items) {
        audio.put(rec, `${about.vod}|${num}`);
        parts.put({ bytes: recBytes(rec), at }, `${about.vod}|${num}`);
      }
      const known = vods.get(about.vod);
      known.onsuccess = () => vods.put(Object.assign({}, known.result, about, { vodId: String(about.vodId), at }));
      out.value = true;
    });
    if (!ok) return null;
  } catch (e) {
    if (e && e.name === 'QuotaExceededError') return { full: true };
    throw e;
  }
  room -= bytes;
  return { stored: items.length, bytes };
}

/** A stored part's record, or undefined. */
export const liveGet = (vod, num) =>
  run(['audio'], 'readonly', (audio, out) => {
    const r = audio.get(`${vod}|${num}`);
    r.onsuccess = () => {
      out.value = r.result;
    };
  });

/** The entry of a VOD in `vods`, or undefined (null without the database). */
const entryOf = (vodId) =>
  run(['vods'], 'readonly', (vods, out) => {
    const r = vods.getAll();
    r.onsuccess = () => {
      out.value = r.result.find((v) => v.vodId === String(vodId));
    };
  });
/** Changes the entry of a VOD (`change(entry)`), if it still has one. */
const changeEntry = (vods, vod, change) => {
  const r = vods.get(vod);
  r.onsuccess = () => {
    if (!r.result) return;
    change(r.result);
    vods.put(r.result);
  };
};

/** The stream is over: its sound no longer counts against the limit. */
export async function liveOver(vodId) {
  const v = await entryOf(vodId);
  if (!v || v.over) return !!v;
  return run(['vods'], 'readwrite', (vods, out) => {
    changeEntry(vods, v.vod, (x) => {
      x.over = Date.now();
    });
    out.value = true;
  });
}

/** Parts moved in one step: what a crash leaves in both places. */
const MOVE_AT_ONCE = 10;
/** Frames of the parts around a muted stretch saved with it (hook/recovery/neighbour-frames.js). */
const LEAD_FRAMES = 8,
  TRAIL_FRAMES = 3;

/**
 * Marks these parts of a VOD as muted (`muted`: their numbers, or null: those
 * marked before), then moves MOVE_AT_ONCE of the marked ones to the real
 * saves, within their limit (`maxMB`). Asked again until nothing is `left`.
 * - They are copied first, and deleted here once the copy is written: stopped
 *   in between, a part is in both places, and the next call deletes it here.
 * - The first and last part of a muted stretch get the frames next to it, as
 *   any save does, so that compressing them joins without a gap.
 * Returns { vod, moved, left }, with `limitReached` or `full` when they don't fit
 * (they stay here, marked: liveClean leaves them); null without the database.
 */
export async function liveSort(vodId, muted, maxMB) {
  const v = await entryOf(vodId);
  if (v === null) return null;
  if (!v) return { vod: null, moved: 0, left: 0 };
  const { vod } = v;
  const wanted = new Set(muted || []);
  const got = await run(['audio', 'parts'], 'readwrite', (audio, parts, out) => {
    const keys = parts.getAllKeys(audioRange(vod)),
      all = parts.getAll(audioRange(vod));
    all.onsuccess = () => {
      const entries = new Map(keys.result.map((k, i) => [numOf(k), all.result[i]]));
      for (const [num, p] of entries)
        if (wanted.has(num) && !p.muted) parts.put(Object.assign(p, { muted: true }), `${vod}|${num}`);
      const marked = [...entries.keys()].filter((num) => entries.get(num).muted).sort((a, b) => a - b);
      const nums = marked.slice(0, MOVE_AT_ONCE);
      const recs = new Map();
      for (const num of nums)
        for (const n of [num - 1, num, num + 1]) {
          if (recs.has(n) || !entries.has(n) || (n !== num && entries.get(n).muted)) continue;
          const r = audio.get(`${vod}|${n}`);
          recs.set(n, null);
          r.onsuccess = () => recs.set(n, r.result);
        }
      out.value = { nums, recs, marked: marked.length };
    };
  });
  const { nums, recs } = got;
  const items = [];
  for (const num of nums) {
    if (!recs.get(num)) continue;
    const rec = Object.assign({}, recs.get(num));
    const lead = nums.includes(num - 1) ? [] : await framesOf(recs.get(num - 1));
    const trail = nums.includes(num + 1) ? [] : await framesOf(recs.get(num + 1));
    if (lead.length) rec.lead = concat(lead.slice(-LEAD_FRAMES));
    if (trail.length) rec.trail = concat(trail.slice(0, TRAIL_FRAMES));
    items.push([num, rec]);
  }
  if (items.length) {
    const about = { vodId: v.vodId, channel: v.channel, title: v.title, streamedAt: v.streamedAt };
    const saved = await saveRecords(vod, items, about, maxMB);
    if (!saved.ok)
      return { vod, moved: 0, left: got.marked, limitReached: !!saved.limitReached, full: !!saved.quotaExceeded };
  }
  const left = got.marked - nums.length;
  await run(['audio', 'parts', 'vods'], 'readwrite', (audio, parts, vods) => {
    for (const num of nums) {
      audio.delete(`${vod}|${num}`);
      parts.delete(`${vod}|${num}`);
    }
    changeEntry(vods, vod, (x) => {
      x.over = x.over || Date.now();
      x.moved = [...new Set([...(x.moved || []), ...nums])];
      if (!left) x.sorted = Date.now();
    });
  });
  return { vod, moved: nums.length, left };
}

/**
 * Deletes what is left of a VOD, except its muted parts that aren't in the
 * real saves yet. Returns { parts, bytes, left } (`left`: those), or null.
 */
export async function liveClean(vodId) {
  const v = await entryOf(vodId);
  if (!v) return v === null ? null : { parts: 0, bytes: 0, left: 0 };
  return run(['audio', 'parts', 'vods'], 'readwrite', (audio, parts, vods, out) => {
    out.value = { parts: 0, bytes: 0, left: 0 };
    const keys = parts.getAllKeys(audioRange(v.vod)),
      all = parts.getAll(audioRange(v.vod));
    all.onsuccess = () => {
      keys.result.forEach((key, i) => {
        if (all.result[i].muted) {
          out.value.left++;
          return;
        }
        out.value.parts++;
        out.value.bytes += all.result[i].bytes;
        audio.delete(key);
        parts.delete(key);
      });
      if (!out.value.left) vods.delete(v.vod);
    };
  });
}

/** The browser has little room left: what is left of streams already sorted goes, the oldest first, until there is some. */
async function dropSorted() {
  const { before, vods, free } = await liveSpace();
  if (before >= LIVE_LIMIT_BYTES || free === null) return;
  for (const v of vods.filter((x) => x.sorted && x.parts > x.muted).sort((a, b) => a.sorted - b.sorted)) {
    await liveClean(v.vodId);
    log('info', `live saving: little room left: deleted the unmuted sound of ${v.channel}'s stream (VOD ${v.vodId})`);
    if ((await liveSpace()).room > 0) return;
  }
}

/** Deletes all the sound of these VODs. Done twice, it gives the same result. */
export async function liveRemove(vodIds) {
  const ids = vodIds.map(String);
  const all = await run(['vods'], 'readonly', (vods, out) => {
    const r = vods.getAll();
    r.onsuccess = () => {
      out.value = r.result;
    };
  });
  if (!all) return null;
  const gone = all.filter((v) => ids.includes(v.vodId));
  return run(['audio', 'parts', 'vods'], 'readwrite', (audio, parts, vods, out) => {
    for (const { vod } of gone) {
      audio.delete(audioRange(vod));
      parts.delete(audioRange(vod));
      vods.delete(vod);
    }
    out.value = gone.length;
  });
}

/** Empties the database (the Dev page's "clear everything"). */
export const liveClear = () =>
  run(['audio', 'parts', 'vods'], 'readwrite', (audio, parts, vods, out) => {
    audio.clear();
    parts.clear();
    vods.clear();
    out.value = true;
  });
