// The storage worker dies (store-relay.js starts another one): what the hook
// does with the requests that had no answer (store-client.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setupHookEnv, src, storeReady } from '../helpers/env.mjs';

setupHookEnv({ page: true });
await storeReady;
const client = await import(src('hook/saved-audio/store-client.js'));

/** A storage worker's end: what it is asked, and its answers when `alive`. */
function worker(alive = true) {
  const { port1, port2 } = new MessageChannel();
  const asked = [];
  port1.onmessage = ({ data }) => {
    asked.push(data);
    if (alive) port1.postMessage({ id: data.id, result: `done ${data.fn}` });
  };
  port1.unref();
  return { port: port2, asked };
}
const settle = () => new Promise((r) => setTimeout(r, 20));
const connect = (w) => {
  client.reconnectStore(w.port);
  w.port.unref();
};

test('requests without an answer are sent again to the new worker, set up like the one before', async () => {
  const dead = worker(false);
  connect(dead);
  client.callStore('setAacEncoder', ['chrome-extension://x/aac-encoder.js']);
  const save = client.callStore('saveRecord', ['v', 1, { data: new Uint8Array(3) }, 0]);
  const read = client.callStore('loadRecord', ['v', 1]);
  const compress = client.callStore('compressVod', ['v', 96, 1]);
  const failed = assert.rejects(compress, /stopped/, 'not compressing again: it may be what stopped it');
  await settle();
  const next = worker();
  connect(next);
  assert.deepEqual(await Promise.all([save, read]), ['done saveRecord', 'done loadRecord']);
  await failed;
  await settle();
  assert.equal(next.asked[0].fn, 'setAacEncoder', 'set up first');
  assert.equal(next.asked.filter((d) => d.fn === 'saveRecord').length, 1);
  assert.ok(!next.asked.some((d) => d.fn === 'compressVod'));
  assert.deepEqual([...next.asked.find((d) => d.fn === 'saveRecord').args[2].data], [0, 0, 0]);
  assert.ok(client.storeStatus().restarts >= 2);
});

test('a request there for two crashes is not sent a third time', async () => {
  connect(worker(false));
  const asked = client.callStore('loadRecord', ['v', 2]);
  connect(worker(false));
  const last = worker();
  connect(last);
  assert.equal(await asked, undefined);
  await settle();
  assert.ok(!last.asked.some((d) => d.fn === 'loadRecord'));
});

test('a worker that keeps dying: every request answers "unavailable" at once', async () => {
  connect(worker(false));
  const asked = client.callStore('loadRecord', ['v', 3]);
  client.loseStore();
  assert.equal(await asked, undefined);
  assert.equal(await client.callStore('loadRecord', ['v', 4]), undefined);
  assert.equal(client.storeStatus().unavailable, true);
});
