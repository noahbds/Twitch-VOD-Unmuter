// Bundle entry: the storage worker, a string the page's hook carries
// (__VU_STORE_WORKER__) and starts as a Worker of the page
// (hook/page-only/store-relay.js). On www.twitch.tv's origin, so saved audio
// stays when the extension is removed (not when twitch.tv's site data is
// cleared: backups are for that); compressing never slows the player.

// The page hands it one end of a MessageChannel; port-server.js answers on it.
// It holds a lock for as long as it lives: the browser gives it to the page
// when this worker dies, whatever the cause (hook/page-only/store-relay.js).
import { serve, serveChannel } from './port-server.js';
// Dev version only: empty in the release build (build.mjs).
import '../dev/collect/store-worker/store-tools.js';

self.addEventListener('message', (ev) => {
  if (!ev.data || ev.data.type !== 'vod-unmuter-store' || !ev.ports || !ev.ports[0]) return;
  const port = ev.ports[0];
  serve(port);
  if (ev.data.channel && serveChannel(ev.data.channel, undefined, ev.data.again)) {
    port.postMessage({ directChannel: true });
  }
  if (ev.data.lock && navigator.locks)
    navigator.locks
      .request(ev.data.lock, () => {
        port.postMessage({ alive: true });
        return new Promise(() => {});
      })
      .catch(() => {});
});
