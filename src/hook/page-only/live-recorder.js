// Page only: catches up with a stream while it is live (docs/IDEAS.md, 21):
// the parts of its recording not stored yet, from the audio-only file. When
// Twitch has muted the VOD, the muted parts go to the real saves, and it says
// what was kept and what Twitch still has. Hours later, the rest is deleted.
// The background asks (background/live-save.js); store-worker/live-db.js stores.
import { scope } from '../../common/global-scope.js';
import { LIVE_KEPT, LIVE_PARTS_AT_ONCE } from '../../common/live-choice.js';
import { inParallel, sleep } from '../../common/timing.js';
import { isMiss } from '../../common/twitch-files.js';
import { inflate } from '../../media/deflate.js';
import { mp4AudioToAdts } from '../../media/mp4-adts.js';
import { extractMp4Audio } from '../../media/mp4-read.js';
import { extractAudio } from '../../media/transport-stream.js';
import { readBody, timedFetch } from '../base/timed-fetch.js';
import { packAdts, packLossless } from '../recovery/part-packing.js';
import { backOff, isBusy, saveLimited, setGentle } from '../recovery/request-limits.js';
import { post, settings } from '../base/hook-state.js';
import { onSavedChanged } from '../player/worker-messages.js';
import { markVodToCompress } from '../recovery/compress-requests.js';
import { loadRecord } from '../saved-audio/saved-parts.js';
import { callStore } from '../saved-audio/store-client.js';
import { openVod } from './auto-save-runner.js';

/** The task going on, for the menu: { vodId, act, done, todo } (parts), or null. */
let going = null;

/** Parts stored in one write: what a crash can lose. */
const STORE_AT_ONCE = 8;
/** Parts asked for one after the other without a single answer: the network is down, the rest waits. */
const GIVE_UP_AFTER = 24;
/** Stored parts downloaded again after the stream, to compare them. */
const SAMPLES = 3;
/** Muted parts whose files are asked for, spread over the VOD, and requests at once. */
const ASKED_PARTS = 40;
const ASK_AT_ONCE = 12;

/** Whether some seconds of the VOD are in a stretch of `ranges` ([[start, duration]]). */
const inRanges = (ranges, start, sec) => (ranges || []).some(([from, len]) => start < from + len && start + sec > from);

/**
 * A list of parts: { parts: [{ num, ext, muted, start, sec }], init (an MP4
 * recording's), ended }. `ranges`: what Twitch's API says is muted, which its
 * list can show later.
 */
export function readParts(text, ranges) {
  const out = { parts: [], init: null, ended: /^#EXT-X-ENDLIST/m.test(text) };
  let sec = 0,
    start = 0;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF:')) sec = parseFloat(line.slice(8)) || 0;
    const map = /^#EXT-X-MAP:.*URI="([^"]+)"/.exec(line);
    if (map) out.init = map[1];
    if (!line || line[0] === '#') continue;
    const m = /(\d+)(-muted|-unmuted)?\.(ts|mp4)(?:\?.*)?$/.exec(line);
    if (m)
      out.parts.push({
        num: Number(m[1]),
        ext: '.' + m[3],
        muted: !!m[2] || inRanges(ranges, start, sec),
        start,
        sec,
      });
    start += sec;
  }
  return out;
}

/** The qualities of a list of qualities: [{ dir, url, ext }] (AV1 and HEVC ones are MP4 files). */
export function readQualities(master, masterUrl) {
  const out = [];
  let mp4 = false;
  for (const raw of master.split('\n')) {
    const line = raw.trim();
    if (line.startsWith('#EXT-X-STREAM-INF:')) mp4 = /CODECS="[^"]*(?:hev1|hvc1|av01)/i.test(line);
    if (!line || line[0] === '#') continue;
    const url = new URL(line, masterUrl).href;
    const dir = url.split('?')[0].split('/').slice(-2)[0];
    out.push({ dir, url, ext: mp4 ? '.mp4' : '.ts' });
  }
  return out;
}

/** A file's bytes; null when Twitch doesn't have it. Throws when it gave no answer (3 tries). */
async function download(url) {
  const [file] = url.split('#');
  let why = 'no answer';
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await timedFetch(file);
      if (r.ok) {
        const bytes = await readBody(r);
        saveLimited.calm();
        return bytes;
      }
      if (isMiss(r.status)) return null;
      why = `HTTP ${r.status}`;
      if (isBusy(r.status)) await backOff(saveLimited, r, attempt);
    } catch (e) {
      why = String((e && e.message) || e);
      await sleep(300 * (attempt + 1));
    }
  }
  throw new Error(why);
}

/** Whether a file exists: true, false, or null (no answer). Its body isn't downloaded. */
async function exists(url) {
  const ctrl = new AbortController();
  try {
    const r = await timedFetch(url, { cache: 'no-store' }, ctrl);
    ctrl.abort();
    return r.ok ? true : isMiss(r.status) ? false : null;
  } catch (e) {
    return null;
  }
}

/** The sound of a downloaded part, as it is stored (common/saved-format.js), or null. */
async function soundOf(bytes, init) {
  if (!init) {
    const audio = extractAudio(bytes);
    return audio && packLossless(audio);
  }
  const audio = extractMp4Audio(bytes, init);
  const frames = audio && mp4AudioToAdts(audio);
  return frames && packAdts(frames, Math.round((audio.start * 90000) / audio.timescale));
}

/** The two names of a part's audio-only file. */
const namesOf = (p) => [`${p.num}${p.ext}`, `${p.num}-unmuted${p.ext}`];

/** Whether a stored part is, frame for frame, the sound of these bytes: true, false, or null (can't tell). */
async function sameAsStored(vod, num, bytes, init) {
  const rec = (await callStore('liveGet', [vod, num])) || (await loadRecord(vod, num));
  const now = await soundOf(bytes, init);
  if (!rec || !now || rec.fmt !== now.fmt) return null;
  const [a, b] = await Promise.all([rec, now].map(async (x) => (x.packed ? inflate(x.data) : x.data)));
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** `most` items of a list, spread over it. */
export const spread = (list, most) =>
  list.length <= most
    ? list
    : Array.from({ length: most }, (_, i) => list[Math.round((i * (list.length - 1)) / (most - 1))]);

/** Numbers as stretches: [1, 2, 3, 7] -> [[1, 3], [7, 7]]. */
export function stretches(nums) {
  const out = [];
  for (const n of [...nums].sort((a, b) => a - b)) {
    const last = out[out.length - 1];
    if (last && n === last[1] + 1) last[1] = n;
    else out.push([n, n]);
  }
  return out;
}

/** The page's memory in MB, where the browser says (Chrome). */
const memoryMb = () => {
  const m = scope.performance && scope.performance.memory;
  return m ? Math.round(m.usedJSHeapSize / 1e6) : null;
};

/** At the end of a video quality's list: its parts are read in the audio-only folder (unlistedAudio). */
const IN_AUDIO = '#audio_only';
/**
 * The audio-only files of a recording whose list of qualities leaves them out:
 * Twitch often has them anyway (seen 2027-01: kamet0, samueletienne). Their
 * own list may be missing too, so the smallest video quality's is read: the
 * parts have the same numbers. { url, text, ext }, or null without such files.
 */
async function unlistedAudio(qualities) {
  const video = qualities[qualities.length - 1];
  if (!video) return null;
  const bytes = await download(video.url);
  if (!bytes) throw new Error("the recording's list is gone");
  const text = new TextDecoder().decode(bytes);
  const { parts } = readParts(text);
  if (!parts.length) throw new Error('the recording has no part yet');
  const url = video.url + IN_AUDIO;
  const { base } = foldersOf(url);
  let silent = false;
  for (const p of spread(parts, SAMPLES))
    for (const name of namesOf(p)) {
      const there = await exists(base + name);
      if (there) return { url, text, ext: p.ext };
      if (there === null) silent = true;
    }
  if (silent) throw new Error('no answer about the audio-only files');
  return null;
}

/**
 * The list of a VOD's audio-only parts: { url, base, text, qualities }.
 * Its address goes on working for the whole stream, so the one kept from the
 * last catch-up (`kept`) is tried first; otherwise, access is asked for.
 */
async function audioList(vodId, kept) {
  if (kept) {
    const bytes = await download(kept).catch(() => null);
    if (bytes) return { url: kept, text: new TextDecoder().decode(bytes), qualities: null };
  }
  const { master, masterUrl } = await openVod(vodId, () => {});
  const qualities = readQualities(master, masterUrl);
  const audio = qualities.find((q) => q.dir === 'audio_only');
  if (!audio) {
    const found = await unlistedAudio(qualities);
    if (!found) return { left: 'no audio-only file' };
    return { ...found, qualities: [...qualities, { dir: 'audio_only', url: found.url, ext: found.ext }] };
  }
  const bytes = await download(audio.url);
  if (!bytes) throw new Error("the audio-only file's list is gone");
  return { url: audio.url, text: new TextDecoder().decode(bytes), qualities };
}
/** The folder of a list of parts, and the VOD's (its key in storage). */
function foldersOf(url) {
  const own = url.split(/[?#]/)[0].replace(/[^/]+$/, '');
  const base = url.endsWith(IN_AUDIO) ? own.replace(/[^/]+\/$/, 'audio_only/') : own;
  const [vod] = base.split('/').slice(-3);
  return { base, vod };
}

/**
 * Downloads and stores the parts not stored yet, oldest first: at most
 * LIVE_PARTS_AT_ONCE of them, the `rest` being asked for right after (`task.
 * after`: the `last` part tried).
 * - A part Twitch no longer has under either name is `gone`; one it gave no
 *   answer for is `failed`: both are asked for again at the next catch-up.
 * - The other saves share the queue of downloads: only a few of ours wait in
 *   it, so a first catch-up of hours of stream doesn't hold them up.
 * - In automatic (`task.auto`), an MP4 recording is `left` to auto-save.
 * - `steps`: milliseconds in each step, added up over the parts.
 */
async function catchUp(task, out) {
  const t0 = Date.now();
  const steps = (out.steps = { list: 0, download: 0, unpack: 0, store: 0 });
  const stored = await callStore('liveNums', [task.vodId]);
  if (!stored) throw new Error('saved audio is unavailable in this tab');
  const list = await audioList(task.vodId, stored.list);
  steps.list = Date.now() - t0;
  if (list.left) return Object.assign(out, { left: list.left });
  if (task.why === 'end') await callStore('liveOver', [task.vodId]);
  const { base, vod } = foldersOf(list.url);
  const { parts, init: initName, ended } = readParts(list.text, task.ranges);
  if (initName && task.auto && task.why === 'first') return Object.assign(out, { left: LIVE_KEPT });
  const init = initName ? await download(new URL(initName, base).href) : null;
  if (initName && !init) throw new Error("the recording's MP4 header is gone");
  const have = new Set([...stored.nums, ...stored.moved]);
  const absent = parts.filter((p) => !have.has(p.num));
  const next = absent.filter((p) => p.num > (task.after ?? -1));
  const todo = next.slice(0, LIVE_PARTS_AT_ONCE);
  const about = {
    vod,
    vodId: String(task.vodId),
    channel: task.channel || '',
    title: task.title || '',
    streamedAt: task.streamedAt || null,
    list: list.url,
  };
  if (task.why !== 'end') about.over = null;
  Object.assign(out, {
    vod,
    container: initName ? 'mp4' : 'ts',
    there: parts.length,
    had: parts.length - absent.length,
    rest: next.length - todo.length,
    last: todo.length ? todo[todo.length - 1].num : null,
    length: Math.round(parts.reduce((n, p) => n + p.sec, 0)),
    ended,
    added: 0,
    bytes: 0,
    storedBytes: 0,
    gone: [],
    failed: [],
    fallback: 0,
  });

  let ready = [],
    writing = Promise.resolve(),
    silent = 0;
  const write = () => {
    const items = ready;
    ready = [];
    if (!items.length) return writing;
    writing = writing.then(async () => {
      if (out.full) return;
      const at = Date.now();
      const r = await callStore('liveAdd', [about, items]);
      steps.store += Date.now() - at;
      if (!r) throw new Error('the storage did not answer');
      if (r.full) out.full = true;
      else {
        out.added += r.stored;
        out.storedBytes += r.bytes;
        out.lastStoredAt = Date.now();
      }
    });
    writing.catch(() => {});
    return writing;
  };
  const one = async (p) => {
    if (out.full || silent >= GIVE_UP_AFTER) {
      out.failed.push(p.num);
      return;
    }
    const at = Date.now();
    let bytes = null;
    try {
      for (const name of namesOf(p)) {
        bytes = await download(base + name);
        if (bytes) {
          if (/unmuted/.test(name)) out.fallback++;
          break;
        }
      }
      silent = 0;
    } catch (e) {
      silent++;
      out.why = e.message;
      out.failed.push(p.num);
      return;
    } finally {
      steps.download += Date.now() - at;
    }
    if (!bytes) {
      out.gone.push(p.num);
      return;
    }
    out.bytes += bytes.length;
    const from = Date.now();
    const rec = await soundOf(bytes, init);
    steps.unpack += Date.now() - from;
    if (!rec) {
      out.failed.push(p.num);
      out.why = 'no sound found in the part';
      return;
    }
    ready.push([p.num, rec]);
    if (ready.length >= STORE_AT_ONCE) await write();
  };
  Object.assign(going, { done: out.had, todo: parts.length });
  await inParallel(todo, saveLimited.limit(), (p) =>
    saveLimited(() => one(p)).finally(() => {
      if (going) going.done++;
    }),
  );
  await write();
  if (out.failed.length >= todo.length) out.rest = 0;
  if (task.why === 'end' && !out.rest) {
    await callStore('liveOver', [task.vodId]);
    const kept = parts.filter((p) => !p.muted && !out.gone.includes(p.num) && !out.failed.includes(p.num));
    out.samples = await compareSounds(vod, base, init, spread(kept, SAMPLES));
  }
  return out;
}

/** Downloads parts again and compares them with what is stored: [[number, same]]. */
async function compareSounds(vod, base, init, parts) {
  const out = [];
  await inParallel(parts, SAMPLES, async (p) => {
    for (const name of namesOf(p)) {
      const bytes = await download(base + name).catch(() => null);
      if (!bytes) continue;
      out.push([p.num, await sameAsStored(vod, p.num, bytes, init)]);
      return;
    }
  });
  return out;
}

/**
 * Moves the muted parts of a VOD (`muted`: their numbers, or null: those known
 * from before) from the waiting sound to the real saves, where they give the
 * VOD its sound back like any other: open VODs are told, and they are made
 * smaller later. `out`: `moved` parts, those `unmoved` (no room), and why.
 */
async function sortMuted(task, muted, out) {
  const maxMB = Number(settings.maxStorageMB) || 0;
  let nums = muted,
    r;
  out.moved = 0;
  do {
    r = await callStore('liveSort', [task.vodId, nums, maxMB]);
    if (!r) throw new Error('the storage did not answer');
    nums = null;
    out.moved += r.moved;
    if (going) Object.assign(going, { done: out.moved, todo: out.moved + r.left });
  } while (r.moved && r.left);
  Object.assign(out, { unmoved: r.left, limitReached: r.limitReached || undefined, full: r.full || undefined });
  if (!out.moved) return;
  await markVodToCompress(r.vod);
  post({ type: 'savedChanged', vodKey: r.vod });
  await onSavedChanged({ vodKey: r.vod });
}

/**
 * Twitch muted parts of the VOD: the stored ones are moved to the real saves
 * (unless `task.leave`: you deleted or watched this VOD's sound), before
 * anything is asked. Then which were stored, and which files Twitch
 * still has of them (every quality, both names), asked once.
 * `parts`: [[number, stored (1 or 0), the first file still there or null]] of
 * the ones asked; `left`: how many of them each file is still there for.
 */
async function compare(task, out) {
  const t0 = Date.now();
  const stored = await callStore('liveNums', [task.vodId]);
  if (!stored) throw new Error('saved audio is unavailable in this tab');
  const list = await audioList(task.vodId, null);
  if (list.left) return Object.assign(out, { left: list.left });
  const { base, vod } = foldersOf(list.url);
  const { parts, init: initName } = readParts(list.text, task.ranges);
  const have = new Set(stored.vod === vod ? [...stored.nums, ...stored.moved] : []);
  const muted = parts.filter((p) => p.muted);
  if (stored.vod === vod && !task.leave)
    await sortMuted(
      task,
      muted.map((p) => p.num),
      out,
    );
  const asked = spread(muted, ASKED_PARTS);
  const vodBase = base.replace(/[^/]+\/$/, '');
  const qualities = [...list.qualities].sort((a, b) => (b.dir === 'audio_only') - (a.dir === 'audio_only'));
  const files = asked.flatMap((p) =>
    qualities.flatMap(({ dir, ext }) =>
      ['', '-unmuted'].map((suffix) => ({
        p,
        name: `${dir}/N${suffix}`,
        url: `${vodBase}${dir}/${p.num}${suffix}${ext}`,
      })),
    ),
  );
  const left = {},
    first = new Map();
  let silent = 0;
  await inParallel(files, ASK_AT_ONCE, async (f) => {
    f.there = await exists(f.url);
    if (f.there === null) silent++;
  });
  for (const f of files.filter((x) => x.there)) {
    left[f.name] = (left[f.name] || 0) + 1;
    if (!first.has(f.p.num)) first.set(f.p.num, f.name);
  }
  const askedMs = Date.now() - t0;
  const init = initName ? await download(new URL(initName, base).href).catch(() => null) : null;
  const backed = asked.filter((p) => have.has(p.num) && /^audio_only/.test(first.get(p.num) || ''));
  Object.assign(out, {
    vod,
    muted: muted.length,
    stored: muted.filter((p) => have.has(p.num)).length,
    missing: muted.filter((p) => !have.has(p.num)).map((p) => p.num),
    parts: asked.map((p) => [p.num, have.has(p.num) ? 1 : 0, first.get(p.num) || null]),
    left,
    silent,
    askedMs,
    samples: initName && !init ? [] : await compareSounds(vod, base, init, spread(backed, SAMPLES)),
  });
}

/** Twitch answered, and won't give this VOD: deleted, or for subscribers only. */
const REFUSED = /did not give access|^Twitch answered 4|subscriber-only/;

/**
 * The muted parts of a VOD, as its list says now: their numbers. Its address
 * from the stream (`kept`) is read when access isn't given any more.
 */
async function mutedNow(task, kept) {
  let list = null,
    why = null;
  try {
    list = await audioList(task.vodId, null);
  } catch (e) {
    why = e;
  }
  if (!list || list.left) {
    const bytes = kept && (await download(kept).catch(() => null));
    if (!bytes) throw why || new Error(list.left);
    list = { text: new TextDecoder().decode(bytes) };
  }
  return readParts(list.text, task.ranges)
    .parts.filter((p) => p.muted)
    .map((p) => p.num);
}

/**
 * The stream ended hours ago: what is left of its sound is deleted, after a
 * last look at what is muted, so that no muted part goes with it.
 * - Without that look, nothing is deleted, unless `task.sure`: Twitch refused
 *   the VOD several times. Muted parts already known stay even then.
 * - Muted parts the real saves have no room for stay here (`unmoved`).
 */
async function clean(task, out) {
  const stored = await callStore('liveNums', [task.vodId]);
  if (!stored) throw new Error('saved audio is unavailable in this tab');
  if (task.leave) {
    await callStore('liveRemove', [[task.vodId]]);
    return Object.assign(out, { cleaned: stored.nums.length, unmoved: 0 });
  }
  let muted = null;
  if (stored.vod)
    try {
      muted = await mutedNow(task, stored.list);
    } catch (e) {
      out.refused = REFUSED.test(String(e && e.message));
      if (!out.refused || !task.sure) throw e;
    }
  await sortMuted(task, muted, out);
  const r = await callStore('liveClean', [task.vodId]);
  if (!r) throw new Error('the storage did not answer');
  Object.assign(out, { cleaned: r.parts, freed: r.bytes, unmoved: r.left });
  return out;
}

/**
 * The menu's requests (background/live-save.js liveAsk): { act: 'progress' }
 * gives { going }; 'space' what is stored; 'remove' deletes the sound of
 * `vodIds`, then gives what is left: { space } or { error }.
 */
export async function answerLive({ act, vodIds }) {
  if (act === 'progress') return { going };
  try {
    if (act === 'remove' && (await callStore('liveRemove', [vodIds])) === null)
      return { error: 'the storage did not answer' };
    const space = await callStore('liveSpace');
    return space ? { space } : { error: 'the storage did not answer' };
  } catch (e) {
    return { error: String((e && e.message) || e) };
  }
}

let awake = false;
/**
 * In our own tab: a lock held for good, and asked for a second time. Chrome
 * freezes pages nobody looks at, except those holding a lock others wait for.
 */
function stayAwake() {
  const locks = scope.navigator && scope.navigator.locks;
  if (awake || !locks) return;
  awake = true;
  for (let i = 0; i < 2; i++) locks.request('vod-unmuter-live', () => new Promise(() => {})).catch(() => {});
}

/**
 * Does a task of the background: { act: 'catchUp' | 'compare' | 'clean', vodId,
 * channel, title, streamedAt, why, after, ranges, leave, sure }. Always answers;
 * `error` says what stopped it, `space` what the waiting sound takes afterwards. Lists of parts are sent
 * as stretches: after a network cut they can be thousands.
 */
export async function runLiveTask(task) {
  const out = { act: task.act, vodId: String(task.vodId), startedAt: Date.now() };
  const gentle = scope.location.pathname !== '/robots.txt';
  setGentle(gentle);
  if (!gentle) stayAwake();
  going = { vodId: out.vodId, act: task.act, done: 0, todo: 0 };
  try {
    await { catchUp, compare, clean }[task.act](task, out);
  } catch (e) {
    out.error = String((e && e.message) || e);
  }
  going = null;
  for (const k of ['gone', 'failed', 'missing'])
    if (out[k]) Object.assign(out, { [k]: out[k].length, [`${k}Parts`]: stretches(out[k]).slice(0, 50) });
  out.space = (await callStore('liveSpace').catch(() => null)) || null;
  return Object.assign(out, { ms: Date.now() - out.startedAt, gentle, memoryMb: memoryMb() });
}
