// "Delete saved audio: each part I've heard": the parts played are noted, and
// deleted once the VOD's tab is closed (no wait here); the others stay. Then
// "once I reach the end": jumping there deletes the rest.
module.exports = {
  name: 'heard',
  needs: ['recent'],
  async run(t) {
    const b = await t.launch();
    const id = String(t.vods.recent.id);
    const pop = await b.ctx.newPage();
    await pop.goto(b.popupUrl);
    await t.sleep(800);
    t.ok(!(await pop.isVisible('#deleteHeardWait')), 'the wait is hidden while off');
    await pop.selectOption('#deleteHeard', 'parts');
    await pop.selectOption('#deleteHeardAfter', '0');
    t.ok(await pop.isVisible('#deleteHeardWait'), 'and shown once on');
    await b.page.bringToFront();
    await t.openVod(b.page, id);
    const before = await t.waitSaved(b.page);
    const list = () => b.page.evaluate(() => window.__vodUnmuterStore.list().then((v) => v[0] || {}));
    // The start of a stretch whose sound came back (others are silent: not heard).
    const [first, parts] = await b.page.evaluate(
      () =>
        new Promise((resolve) => {
          const ch = new BroadcastChannel('vod-unmuter');
          ch.onmessage = ({ data }) => {
            const r = data.type === 'result' && data.ranges.find((x) => x.restored);
            if (r) resolve([r.start, r.segments]);
          };
          ch.postMessage({ type: 'hello', tab: window.__vodUnmuterTab });
          setTimeout(() => resolve([null, 0]), 8000);
        }),
    );
    t.ok(first !== null, `a restored stretch at ${first} s, ${parts} part(s)`);
    await b.page.evaluate((s) => {
      const v = document.querySelector('video');
      v.muted = true;
      v.currentTime = s;
      return v.play().catch(() => {});
    }, first);
    await t.sleep(28000);
    const to = await b.page.evaluate(() => {
      const v = document.querySelector('video');
      v.pause();
      return v.currentTime;
    });
    t.ok(to - first > 15, `played ${(to - first).toFixed(0)} s of it`);
    await t.sleep(4000);
    const heardOf = (v) => (v.heard || []).reduce((n, [, parts]) => n + parts, 0);
    const v = await list();
    t.ok(
      heardOf(v) >= Math.min(2, parts) && heardOf(v) <= 4,
      `${heardOf(v)} of ${v.segments} parts heard (${before} saved at first)`,
    );

    const look = () => pop.evaluate(() => chrome.alarms.create('vu-autosave', { when: Date.now() + 300 }));
    const cached = () =>
      pop.evaluate(async () => ((await chrome.storage.local.get('savedCache')).savedCache || {}).vods || []);
    /** Waits until the list is as expected (at most 20 s). */
    const until = async (test) => {
      for (let i = 0; i < 40; i++) {
        if (test(await cached())) return true;
        await t.sleep(500);
      }
      return false;
    };
    await look();
    await t.sleep(3000);
    t.ok((await list()).segments >= v.segments, 'open in a tab: nothing is deleted');
    t.ok(heardOf((await cached())[0]) >= 1, 'the menu knows what was heard');
    const told = await b.page.evaluate(() => (document.querySelector('.vu-save') || {}).textContent || '');
    t.ok(
      /(heard: deleted once you close|écouté : supprimé quand vous fermerez) (this|cette) VOD/.test(
        told.replace(/\s/g, ' '),
      ),
      `the player's panel says so: "${told}"`,
    );
    await b.page.reload();
    await t.sleep(6000);
    t.ok((await list()).segments >= v.segments, 'reloaded: nothing is deleted');
    // Closed for good, and nothing else done: no check asked for.
    const closedAt = Date.now();
    await b.page.close();
    t.ok(
      await until((l) => l[0] && l[0].heardGone >= 1),
      `closed: the parts heard are deleted, ${Math.round((Date.now() - closedAt) / 1000)} s later`,
    );
    const after = (await cached())[0];
    t.ok(
      after.segments + after.heardGone >= v.segments && after.segments > 0,
      `${after.segments} left, ${after.heardGone} heard and deleted`,
    );

    // "Once I reach the end": the VOD left for another page of Twitch, in the same tab.
    await pop.selectOption('#deleteHeard', 'end');
    const page = await b.ctx.newPage();
    await t.openVod(page, id);
    await pop.evaluate(
      async (x) =>
        chrome.storage.local.set({
          watchedVods: { [x]: { at: Date.now() - 1000, length: 172800, played: [[0, 172800]] } },
        }),
      id,
    );
    await page.evaluate(() => {
      window.sameLoad = true;
      document.querySelector('a[data-a-target="home-link"]').click();
    });
    t.ok(await until((l) => !l.length), 'its end reached, then another page of Twitch: the rest is deleted');
    t.ok(await page.evaluate(() => window.sameLoad && location.pathname === '/'), 'without Twitch loading again');
    const { autoState } = await pop.evaluate(() => chrome.storage.local.get('autoState'));
    t.ok(autoState.finished && autoState.finished[id], 'and auto-save leaves it alone');
  },
};
