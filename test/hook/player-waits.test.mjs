// What the extension does while the player waits (the ad-free playlist, a muted
// part's sound) ends in time, even when nobody answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setupHookEnv, src } from '../helpers/env.mjs';

// The checks' own retries (30 s and more) must not keep the test process alive.
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms, ...args) => {
  const t = realSetTimeout(fn, ms, ...args);
  return ms > 5000 ? t.unref() : t;
};

let answer; // (url, init) => Response or promise
const asked = [];
const { scope } = setupHookEnv({
  page: true,
  fetch: async (url, init) => {
    asked.push({ url: String(url), init });
    return answer(String(url), init);
  },
});
const { bypassLimit } = await import(src('hook/player/ssai-unwrap.js'));
const { partLimits } = await import(src('hook/player/segments.js'));
const { segments } = await import(src('hook/base/hook-state.js'));
const { timeLimit } = await import(src('hook/base/timed-fetch.js'));
const { segment } = await import('../helpers/ts.mjs');
bypassLimit.ms = 80;
Object.assign(partLimits, { original: 80, saved: 80, others: 80, all: 250 });

const never = () => new Promise(() => {}); // ignores the abort too
const MASTER = 'https://usher.ttvnw.net/vod/v2/555.m3u8?sig=x&token=y';
const WEAVER = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nhttps://x.example/v1/vod/abc.m3u8\n';
const DIRECT = '#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1\nhttps://cdn.example/k_chan_1_2/chunked/index-dvr.m3u8\n';
const token = (enabled) =>
  JSON.stringify({
    data: {
      videoPlaybackAccessToken: {
        value: JSON.stringify({ vod_id: 555, vod_ssai_options: { enabled } }),
        signature: 's',
      },
    },
  });
const GQL = 'https://gql.twitch.tv/gql';
const askToken = (signal) =>
  scope.fetch(GQL, {
    method: 'POST',
    signal,
    body: JSON.stringify({ operationName: 'PlaybackAccessToken', variables: { isVod: true, platform: 'web' } }),
  });
/** Fails, rather than hangs, when there is no answer. */
const soon = (promise, ms = 2000) => {
  let t;
  const late = new Promise((_, no) => (t = setTimeout(() => no(new Error('the player still waits')), ms)));
  return Promise.race([promise, late]).finally(() => clearTimeout(t));
};
/** The nth usher or GQL request. */
const nth = (host) => asked.filter((a) => a.url.includes(host)).length;

test('ad-free playlist: no answer for the token, the playlist or its body gives Twitch’s own', async () => {
  const stuckBody = () => new Response(new ReadableStream({ start() {} }));
  for (const [gql, second] of [
    [never, never],
    [() => new Response(token(false)), never],
    [() => new Response(token(false)), stuckBody],
  ]) {
    asked.length = 0;
    answer = (url) => (url.startsWith(GQL) ? gql() : nth('usher') === 1 ? new Response(WEAVER) : second());
    const r = await soon(scope.fetch(MASTER));
    assert.equal(await r.text(), WEAVER);
    assert.ok(
      asked.slice(1).every((a) => a.init.signal.aborted),
      'its requests are stopped',
    );
  }
});

test('ad-free playlist: an answer in time is used, and not aborted later', async () => {
  asked.length = 0;
  answer = (url) =>
    url.startsWith(GQL) ? new Response(token(false)) : new Response(nth('usher') === 1 ? WEAVER : DIRECT);
  const r = await soon(scope.fetch(MASTER));
  await new Promise((ok) => setTimeout(ok, 150));
  assert.equal(asked.at(-1).init.signal.aborted, false);
  assert.equal(await r.text(), DIRECT);
});

test('access token in the page: no second answer gives the first one', async () => {
  asked.length = 0;
  answer = () => (nth('gql') === 1 ? new Response(token(true)) : never());
  assert.equal(await (await soon(askToken())).text(), token(true));
  asked.length = 0;
  answer = () => new Response(token(nth('gql') === 1));
  assert.equal(await (await soon(askToken())).text(), token(false));
});

const base = 'https://cdn.example/';
let n = 0;
/** A VOD with one muted part, its playlist read. Returns what the player asks for. */
async function mutedVod() {
  const vod = `${base}k${++n}_chan_${n}_1700000000/`;
  const list = '#EXTM3U\n#EXTINF:10.000,\n0.ts\n#EXTINF:10.000,\n1-muted.ts\n#EXT-X-ENDLIST\n';
  const master = ['chunked', '720p60'].map((q) => `#EXT-X-STREAM-INF:BANDWIDTH=1\n${vod}${q}/index-dvr.m3u8`);
  answer = (url) => {
    if (url.includes('usher')) return new Response('#EXTM3U\n' + master.join('\n') + '\n');
    if (url.endsWith('.m3u8')) return new Response(list);
    return new Response('', { status: 503 });
  };
  await scope.fetch(`https://usher.ttvnw.net/vod/${n}.m3u8`);
  await scope.fetch(vod + 'chunked/index-dvr.m3u8');
  const url = vod + 'chunked/1.ts';
  assert.ok(segments.get(url), 'the part is known as muted');
  return { url, vod, seg: segments.get(url) };
}
const MUTED = segment({ pts: 900000, fill: 0 }).bytes;

test('muted part: nobody answers for its sound, the muted file plays in time', async () => {
  const { url } = await mutedVod();
  answer = (u) => (u.includes('-muted') ? new Response(MUTED) : never());
  const t0 = Date.now();
  const r = await soon(scope.fetch(url));
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), new Uint8Array(MUTED));
  assert.ok(Date.now() - t0 < 1000);
});

test('muted part: a stuck saved copy is not waited for, nor counted as deleted', async () => {
  const { url, seg } = await mutedVod();
  seg.job.saved.add(1);
  seg.source = undefined;
  const { callStore } = await import(src('hook/saved-audio/store-client.js'));
  assert.ok(callStore);
  const post = MessagePort.prototype.postMessage;
  MessagePort.prototype.postMessage = () => {};
  try {
    answer = (u) => (u.includes('-muted') ? new Response(MUTED) : new Response('', { status: 403 }));
    const r = await soon(scope.fetch(url));
    assert.equal((await r.arrayBuffer()).byteLength, MUTED.length);
  } finally {
    MessagePort.prototype.postMessage = post;
  }
  assert.notEqual(seg.source, null, 'not settled as deleted');
});

test('muted part: another quality that stops half way is given up on', async () => {
  const { url } = await mutedVod();
  answer = (u) => {
    if (u.includes('-muted')) return new Response(MUTED);
    if (u.endsWith('720p60/1.ts')) return new Response(new ReadableStream({ start() {} }));
    return new Response('', { status: 403 });
  };
  const r = await soon(scope.fetch(url));
  assert.equal((await r.arrayBuffer()).byteLength, MUTED.length);
});

test('muted part: an original that started to arrive is never cut by the limit', async () => {
  const { url } = await mutedVod();
  let signal;
  answer = (u, init) => {
    signal = init && init.signal;
    return new Response(
      new ReadableStream({
        async start(c) {
          await new Promise((ok) => setTimeout(ok, 400));
          c.enqueue(new Uint8Array([7]));
          c.close();
        },
      }),
    );
  };
  const player = new AbortController();
  const asking = scope.fetch(url, { signal: player.signal });
  // (asked at once; the background check asks for the same file later)
  const playSignal = signal;
  const r = await soon(asking);
  assert.equal((await r.arrayBuffer()).byteLength, 1);
  assert.equal(playSignal.aborted, false);
  player.abort();
  assert.equal(playSignal.aborted, true, 'the player can still call it off');
});

test('muted part: the player calling off its request gets an abort, not the muted file', async () => {
  const { url } = await mutedVod();
  answer = (_u, init) =>
    new Promise((_, no) => init.signal.addEventListener('abort', () => no(init.signal.reason), { once: true }));
  const player = new AbortController();
  const p = scope.fetch(url, { signal: player.signal });
  setTimeout(() => player.abort(), 10);
  await assert.rejects(soon(p), { name: 'AbortError' });
});

test('timeLimit: a player signal already aborted', () => {
  const limit = timeLimit(1000, AbortSignal.abort());
  limit.done();
  assert.equal(limit.signal.aborted, true);
});
