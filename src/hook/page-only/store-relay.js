// Starts the storage worker (store-worker/store-worker.js, carried as the string
// __VU_STORE_WORKER__) on the page's own origin, connects the hook to it, and
// answers the player workers' storage requests (saved-audio/store-client.js) on
// this tab's own BroadcastChannel. On www.twitch.tv it also keeps the
// extension's copy of the saved list up to date (startSavedListCopy).
// When the storage worker dies, it starts another one.
import {
  callStore,
  connectStore,
  loseStore,
  onSavedChange,
  onStoreDirect,
  reconnectStore,
  STORE_CHANNEL,
} from '../saved-audio/store-client.js';
import { log } from '../base/hook-log.js';
import { channel, RESTRICTED } from '../base/hook-state.js';
import { PAGE_SAVED_LIST, postToBridge } from '../../common/messages.js';

/** Restarts allowed within RESTART_WINDOW_MS: past them, storage is given up until a reload. */
const MAX_RESTARTS = 3;
const RESTART_WINDOW_MS = 10 * 60e3;
/** When the storage worker was started again. */
let restartedAt = [];

/** The storage worker died: starts another one, unless it keeps dying. */
function restartStoreWorker(why) {
  const now = Date.now();
  restartedAt = restartedAt.filter((t) => now - t < RESTART_WINDOW_MS);
  if (restartedAt.length < MAX_RESTARTS) {
    restartedAt.push(now);
    log('warn', `the saved-audio worker stopped (${why}): started again, nothing already saved is lost`);
    startStoreWorker(true);
    return;
  }
  log('warn', `the saved-audio worker keeps stopping (${why}): saving is off in this tab until it is reloaded`);
  loseStore();
  try {
    const ch = new BroadcastChannel(STORE_CHANNEL);
    ch.postMessage({ lost: true });
    ch.close();
  } catch (e) {}
}

/**
 * - "__vodUnmuterHooked": hook/page-only/worker-injection.js leaves it alone
 *   (it isn't Twitch's player, it must not get the hook).
 * - The browser says nothing when a worker dies (out of memory, closed). So it
 *   holds a lock all its life (store-worker.js) that the page waits for: the
 *   page gets it at once when the worker is gone, even in a background tab.
 * - An error before it held the lock: it couldn't start.
 */
function startStoreWorker(again = false) {
  const lock = STORE_CHANNEL;
  let alive = false,
    over = false;
  try {
    const code = '/* __vodUnmuterHooked */\n' + __VU_STORE_WORKER__;
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const died = (why) => {
      if (over) return;
      over = true;
      worker.terminate();
      restartStoreWorker(why);
    };
    worker.addEventListener('error', (e) => {
      if (alive) log('warn', 'error in the saved-audio worker', e.message || '');
      else died(`it failed to start: ${e.message || 'no reason given'}`);
    });
    const ch = new MessageChannel();
    worker.postMessage({ type: 'vod-unmuter-store', channel: STORE_CHANNEL, lock, again }, [ch.port1]);
    if (again) reconnectStore(ch.port2);
    else connectStore(ch.port2);
    ch.port2.addEventListener('message', (ev) => {
      if (!ev.data || !ev.data.alive || alive) return;
      alive = true;
      navigator.locks.request(lock, () => died('it crashed or was closed')).catch(() => {});
    });
  } catch (e) {
    log('info', "saved audio is unavailable here: the page can't start a worker", e);
    if (again) loseStore();
    else connectStore(null);
  }
}

/** How long the saved list must stay unchanged before it is sent. */
const SETTLE_MS = 3000;
/** The longest a change waits to be sent. */
const MAX_WAIT_MS = 15000;
/**
 * Sends the saved list (details only, no audio) to bridge.js, which keeps it
 * in the extension's storage ("savedCache"; the menu shows it without a
 * Twitch tab): a few seconds after the page opens, and after saved audio
 * changes. Changes come in bursts while saving: sent once things settle
 * (SETTLE_MS), at least every MAX_WAIT_MS.
 */
function startSavedListCopy() {
  if (location.hostname !== 'www.twitch.tv' || window !== window.top) return;
  let timer = null,
    initTimer = null,
    firstChange = 0,
    persistAsked = false;
  /** Asks the browser to keep twitch.tv's storage (once, while the page is seen; it may decline). */
  async function ensurePersistentStorage() {
    if (persistAsked || location.pathname === '/robots.txt') return;
    if (document.visibilityState !== 'visible') {
      document.addEventListener(
        'visibilitychange',
        () => {
          if (document.visibilityState === 'visible') ensurePersistentStorage();
        },
        { once: true },
      );
      return;
    }
    persistAsked = true;
    try {
      const st = navigator.storage;
      if (!st || typeof st.persist !== 'function') return;
      if (typeof st.persisted === 'function' && (await st.persisted())) return;
      await st.persist();
    } catch (e) {}
  }
  /** Sends the list now (nothing when saved audio can't be read here). */
  async function sendList() {
    timer = null;
    initTimer = null;
    firstChange = 0;
    const vods = await callStore('listSaved').catch(() => undefined);
    if (!Array.isArray(vods)) return;
    if (vods.length) ensurePersistentStorage();
    let quota = null;
    try {
      quota = (await navigator.storage.estimate()).quota;
    } catch (e) {}
    postToBridge(window, PAGE_SAVED_LIST, { vods, quota });
  }
  const scheduleSend = () => {
    const now = Date.now();
    if (!firstChange) firstChange = now;
    clearTimeout(timer);
    timer = setTimeout(sendList, Math.max(0, Math.min(SETTLE_MS, firstChange + MAX_WAIT_MS - now)));
  };
  onSavedChange(scheduleSend);
  try {
    const totalCh = new BroadcastChannel('vod-unmuter-saved-total');
    totalCh.addEventListener('message', scheduleSend);
  } catch (e) {}
  if (channel) {
    channel.addEventListener('message', (ev) => {
      if (ev.data && ev.data.type === 'devClear' && ev.data.all) {
        clearTimeout(timer);
        clearTimeout(initTimer);
        timer = null;
        initTimer = null;
        firstChange = 0;
      }
    });
  }
  initTimer = setTimeout(sendList, 4000);
}

/**
 * - The embedded player and the mobile site never save or play saved audio
 *   (Twitch gives the originals only to www.twitch.tv, and saves live in
 *   www.twitch.tv's storage): no storage worker there.
 */
export function startStoreRelay() {
  if (RESTRICTED) {
    connectStore(null);
    return;
  }
  let direct = false,
    ch = null;
  onStoreDirect(() => {
    direct = true;
    if (ch) {
      try {
        ch.close();
      } catch (e) {}
      ch = null;
    }
  });
  startStoreWorker();
  startSavedListCopy();
  if (direct) return;
  try {
    ch = new BroadcastChannel(STORE_CHANNEL);
  } catch (e) {
    return;
  }
  ch.addEventListener('message', async (ev) => {
    if (direct) return;
    const d = ev.data;
    if (!d || !d.from || typeof d.id !== 'number' || typeof d.fn !== 'string') return;
    let reply;
    const progress = (done, total) => {
      try {
        ch && ch.postMessage({ to: d.from, id: d.id, progress: [done, total] });
      } catch (e) {}
    };
    try {
      reply = { to: d.from, id: d.id, result: await callStore(d.fn, d.args, progress) };
    } catch (e) {
      reply = { to: d.from, id: d.id, error: String((e && e.message) || e), name: e && e.name };
    }
    try {
      ch && ch.postMessage(reply);
    } catch (e) {
      try {
        ch && ch.postMessage({ to: d.from, id: d.id, error: 'could not send the answer' });
      } catch (x) {}
    }
  });
}
