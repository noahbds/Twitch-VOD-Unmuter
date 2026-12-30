// The storage worker really dies while a VOD is being saved: another one starts
// at once, saving ends, and each part counts once. Then it dies again and again:
// storage is given up, and the page still works.
module.exports = {
  name: 'store-crash',
  needs: ['recent'],
  allow: [/saved-audio worker (stopped|keeps stopping)/],
  async run(t) {
    const b = await t.launch();
    await b.page.addInitScript(() => {
      window.__stores = [];
      const post = Worker.prototype.postMessage;
      Worker.prototype.postMessage = function (m, ...rest) {
        if (m && m.type === 'vod-unmuter-store') window.__stores.push(this);
        return post.call(this, m, ...rest);
      };
    });
    const saved = () =>
      b.page.evaluate(() => window.__vodUnmuterStore.list().then((v) => (v[0] || {}).segments || 0)).catch(() => 0);
    const stores = () => b.page.evaluate(() => window.__stores.length);
    /** Kills the newest storage worker; how long until another one starts. */
    const kill = async (how) => {
      const before = await stores();
      const t0 = Date.now();
      await how();
      for (let i = 0; i < 100 && (await stores()) === before; i++) await t.sleep(50);
      return (await stores()) > before ? Date.now() - t0 : null;
    };
    const last = () => b.page.evaluate(() => window.__stores[window.__stores.length - 1].terminate());
    await b.page.goto('https://www.twitch.tv/videos/' + t.vods.recent.id, { waitUntil: 'domcontentloaded' });
    let n = 0;
    for (let i = 0; i < 120 && n < 3; i++) {
      await t.sleep(500);
      if (i % 10 === 9) await t.passGate(b.page);
      n = await saved();
    }
    t.ok(n >= 3, `saving started (${n} parts)`);
    const ms = await kill(last);
    t.ok(ms !== null && ms < 3000, `another storage worker started ${ms} ms after the first was killed`);
    const total = await t.waitSaved(b.page);
    const panel = await b.page.evaluate(() => (document.querySelector('.vu-save') || {}).textContent || '');
    t.ok(total > n, `saving went on after it: ${n} → ${total} parts`);
    t.ok(!/full|limit/i.test(panel), `the panel is right: ${panel.slice(0, 80)}`);
    const stored = await b.page.evaluate(
      () =>
        new Promise((resolve) => {
          const r = indexedDB.open('vod-unmuter');
          r.onsuccess = () => {
            const tx = r.result.transaction(['audio', 'parts']);
            const a = tx.objectStore('audio').count(),
              p = tx.objectStore('parts').count();
            tx.oncomplete = () => resolve([a.result, p.result]);
          };
        }),
    );
    t.ok(stored[0] === total && stored[1] === total, `each part once: ${stored.join(' sounds, ')} entries`);
    // It closes itself, from the inside.
    const inside = await kill(async () => {
      for (const w of b.page.workers())
        await w
          .evaluate(() => {
            if (!self.document && navigator.locks && typeof installUnmuteHook === 'undefined' && !self.Module)
              self.close();
          })
          .catch(() => {});
    });
    t.ok(inside !== null, `closed from the inside: another one after ${inside} ms`);
    await t.sleep(500);
    await kill(last);
    await t.sleep(500);
    await last();
    await t.sleep(1000);
    const t0 = Date.now();
    await saved();
    t.ok(Date.now() - t0 < 2000, 'it keeps dying: storage answers "unavailable" at once instead of waiting');
    t.ok(b.consoleLines.filter((l) => /keeps stopping/.test(l.text)).length === 1, 'and the console says so, once');
  },
};
