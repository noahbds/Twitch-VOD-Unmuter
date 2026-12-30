// Storage worker: the sound saved while a stream is live, waiting to know what
// Twitch mutes (docs/IDEAS.md, 21). A database of its own, so the real saves
// keep theirs as it is, and a bug here can't touch them.
import { scope } from '../common/global-scope.js';
import { LIVE_KEEP_FREE_BYTES, LIVE_LIMIT_BYTES } from '../common/live-choice.js';
import { recBytes } from '../common/saved-format.js';
import { audioRange } from './database.js';
import { log } from './store-log.js';

/**
 * IndexedDB "vod-unmuter-live" (twitch.tv's), version 1:
 *   audio: "<vod folder>|<part number>" -> record (common/saved-format.js), as
 *          in the real saves: a part can be copied there as it is
 *   parts: "<vod folder>|<part number>" -> { bytes, at }
 *   vods:  { vod, vodId, channel, title, streamedAt, list, at }: `list` is the
 *          address of its list of parts, asked again at each catch-up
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

/** Bytes that may still be stored, from the last look (liveSpace), less what was stored since. */
let room = 0;

/**
 * What waits: { bytes, parts, limit, room, free, vods: [{ vod, vodId, channel,
 * title, parts, bytes, firstAt, lastAt }] }, or null. `limit` is lower than
 * LIVE_LIMIT_BYTES when the browser has little room left: the real saves come
 * first. `free`: what the browser says is left (null: it doesn't say).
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
  const by = new Map(got.vods.map(({ list, ...v }) => [v.vod, Object.assign(v, { parts: 0, bytes: 0 })]));
  let bytes = 0;
  got.keys.forEach((k, i) => {
    const p = got.sizes[i],
      v = by.get(k.slice(0, k.lastIndexOf('|')));
    bytes += p.bytes;
    if (!v) return;
    v.parts++;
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
    free === null ? LIVE_LIMIT_BYTES : Math.min(LIVE_LIMIT_BYTES, bytes + Math.max(0, free - LIVE_KEEP_FREE_BYTES));
  room = Math.max(0, limit - bytes);
  return { bytes, parts: got.keys.length, limit, room, free, vods: [...by.values()] };
}

/**
 * What is stored of a VOD: { vod, list, nums, space }. `vod` is null when
 * nothing is yet; null without the database.
 */
export async function liveNums(vodId) {
  const space = await liveSpace();
  if (!space) return null;
  const known = space.vods.find((v) => v.vodId === String(vodId));
  if (!known) return { vod: null, list: null, nums: [], space };
  return run(['parts', 'vods'], 'readonly', (parts, vods, out) => {
    const keys = parts.getAllKeys(audioRange(known.vod)),
      v = vods.get(known.vod);
    v.onsuccess = () => {
      out.value = {
        vod: known.vod,
        list: v.result.list || null,
        nums: keys.result.map((k) => Number(k.slice(k.lastIndexOf('|') + 1))),
        space,
      };
    };
  });
}

/**
 * Stores parts of a VOD, all or none: `items` is [[number, record]], `about`
 * its entry in `vods`. Done twice, it gives the same result (the storage
 * worker may be started again in between). { stored, bytes }, or { full: true }
 * when they don't fit: nothing is pushed out for them.
 */
export async function liveAdd(about, items) {
  const bytes = items.reduce((n, [, rec]) => n + recBytes(rec), 0);
  if (bytes > room) await liveSpace();
  if (bytes > room) return { full: true };
  const at = Date.now();
  try {
    const ok = await run(['audio', 'parts', 'vods'], 'readwrite', (audio, parts, vods, out) => {
      for (const [num, rec] of items) {
        audio.put(rec, `${about.vod}|${num}`);
        parts.put({ bytes: recBytes(rec), at }, `${about.vod}|${num}`);
      }
      vods.put(Object.assign({}, about, { vodId: String(about.vodId), at }));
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
