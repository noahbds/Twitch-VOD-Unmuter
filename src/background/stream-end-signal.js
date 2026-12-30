// Background: Twitch's own message that a stream is over, for the streams saved
// live (live-save.js). Twitch deletes the sound of muted parts from about 45
// seconds after the end; this message comes 1 to 6 seconds after it, the API's
// answer up to 30 seconds later. One connection for all the channels, without
// an account. Twitch doesn't document it: when it fails, the API's looks go on
// (stream-end-watch.js), so nothing depends on it.
import { CLIENT_ID } from '../common/twitch-names.js';
import { log } from './background-state.js';

const ADDRESS = `wss://hermes.twitch.tv/v1?clientId=${CLIENT_ID}`;
/** Twitch says something at least this often, unless its welcome says otherwise. */
const KEEPALIVE_MS = 15e3;
/** Silent for this many times as long, the connection is taken for dead. */
const SILENT = 2.5;
/** The wait before connecting again: doubled at each failure in a row, up to the second. */
const AGAIN_MS = 2e3,
  AGAIN_MOST_MS = 5 * 6e4;

/** Told of each end: (channelId, time). */
export const endListeners = [];
/**
 * For the Dev page: { open, since, lastAt (last message of any kind), ends,
 * reconnects, error }. Lost with the background's worker, like the connection.
 */
export const signal = { open: false, since: null, lastAt: null, ends: 0, reconnects: 0, error: null };

let socket = null,
  wanted = new Set(),
  topics = new Map(),
  keepalive = KEEPALIVE_MS,
  silence = null,
  again = null,
  failures = 0;

/** A message to Twitch, in its form. */
const send = (type, data) =>
  socket.send(JSON.stringify({ type, id: crypto.randomUUID(), [type]: data, timestamp: new Date().toISOString() }));

/** Asks for the messages of the wanted channels, and no longer for the others. */
function subscribe() {
  if (!signal.open) return;
  for (const [topic, channel] of topics)
    if (!wanted.has(channel)) {
      send('unsubscribe', { id: topic });
      topics.delete(topic);
    }
  const known = new Set(topics.values());
  for (const channel of wanted) {
    if (known.has(channel)) continue;
    const topic = crypto.randomUUID();
    topics.set(topic, channel);
    send('subscribe', { id: topic, type: 'pubsub', pubsub: { topic: `video-playback-by-id.${channel}` } });
  }
}

/** Closes the connection. `why`: it is to be opened again. */
function drop(why) {
  const was = socket;
  socket = null;
  clearTimeout(silence);
  topics = new Map();
  Object.assign(signal, { open: false, since: null });
  if (was) {
    was.onmessage = was.onclose = was.onerror = null;
    try {
      was.close();
    } catch (e) {}
  }
  if (!why || !wanted.size) return;
  signal.error = why;
  signal.reconnects++;
  clearTimeout(again);
  again = setTimeout(connect, Math.min(AGAIN_MS * 2 ** failures++, AGAIN_MOST_MS));
  log('info', `live saving: the connection for Twitch's end-of-stream messages was lost (${why}): opened again soon`);
}

/** Starts counting the silence again. */
function countSilence() {
  clearTimeout(silence);
  silence = setTimeout(() => drop('no message any more'), keepalive * SILENT);
}

/** A message from Twitch. Anything not understood is ignored. */
function read(text) {
  signal.lastAt = Date.now();
  countSilence();
  let m, said;
  try {
    m = JSON.parse(text);
    said = m.type === 'notification' ? JSON.parse(m.notification.pubsub) : null;
  } catch (e) {
    return;
  }
  if (m.type === 'welcome') {
    keepalive = (m.welcome && m.welcome.keepaliveSec * 1000) || KEEPALIVE_MS;
    failures = 0;
    Object.assign(signal, { open: true, since: Date.now(), error: null });
    subscribe();
  } else if (m.type === 'reconnect') drop('Twitch asked for a new one');
  else if (m.type === 'subscribeResponse' && m.subscribeResponse.result !== 'ok') {
    signal.error = `refused: ${m.subscribeResponse.error || m.subscribeResponse.result}`;
  } else if (said && said.type === 'stream-down') {
    const channel = topics.get(m.notification.subscription.id);
    if (!channel) return;
    signal.ends++;
    for (const fn of endListeners) fn(channel, Date.now());
  }
}

/** Opens the connection, if it isn't. */
function connect() {
  clearTimeout(again);
  if (socket || !wanted.size) return;
  try {
    socket = new WebSocket(ADDRESS);
  } catch (e) {
    drop(String((e && e.message) || e));
    return;
  }
  socket.onmessage = (e) => read(e.data);
  socket.onclose = (e) => drop(`closed, code ${e.code}`);
  socket.onerror = () => {};
  countSilence();
}

/**
 * The channels (Twitch's numbers) whose end is waited for; none: the connection
 * is closed. Called at every look: the browser may have stopped the background,
 * and the connection with it.
 */
export function waitForEnds(channels) {
  wanted = new Set(channels.map(String));
  if (!wanted.size) {
    clearTimeout(again);
    failures = 0;
    drop();
    return;
  }
  if (signal.open) subscribe();
  else if (!socket && !failures) connect();
}
