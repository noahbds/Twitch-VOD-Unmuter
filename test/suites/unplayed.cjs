// "Parts ahead of me": a part watched through loses its saved copy; jumping
// far ahead (and playing 20 s there) drops every part behind, and that
// position is remembered after a reload.
module.exports = {
  name: 'parts-ahead',
  needs: ['recent'],
  async run(t) {
    const b = await t.launch();
    const pop = await b.ctx.newPage();
    await pop.goto(b.popupUrl);
    await t.sleep(800);
    await pop.selectOption('#saveMode', 'unplayed');
    await pop.close();
    const c = await t.openVod(b.page, t.vods.recent.id);
    t.ok(c, `counter ${c}`);
    // Stop autoplay (a VOD may start inside a muted part) until measured, and
    // keep the newest result: which stretches are saved.
    await b.page.evaluate(() => {
      const v = document.querySelector('video');
      v.muted = true;
      window.hold = setInterval(() => v.pause(), 200);
      const ch = new BroadcastChannel('vod-unmuter');
      ch.onmessage = ({ data }) => {
        if (data.type === 'result') window.lastResult = data;
      };
      ch.postMessage({ type: 'hello', tab: window.__vodUnmuterTab });
    });
    const saved = () => b.page.evaluate(() => window.__vodUnmuterStore.list().then((v) => (v[0] || {}).segments || 0));
    const before = await t.waitSaved(b.page);
    t.ok(before > 0, `${before} parts saved before watching`);
    const { ranges, total } = await b.page.evaluate(() => window.lastResult);
    // Stretches saved whole: where each of their parts is, is then known.
    const whole = ranges.filter((r) => r.saved === r.segments);
    const long = whole.reduce((a, r) => (r.segments > a.segments ? r : a));
    const ends = whole.flatMap((r) =>
      Array.from({ length: r.segments }, (_, i) => r.start + ((i + 1) * (r.end - r.start)) / r.segments),
    );
    // Watch the longest one, from 3 s before it.
    const from = long.start - 3;
    await b.page.evaluate((s) => {
      clearInterval(window.hold);
      const v = document.querySelector('video');
      v.currentTime = s;
      return v.play().catch(() => {});
    }, from);
    await t.sleep(38000);
    const to = await b.page.evaluate(() => {
      const v = document.querySelector('video');
      v.pause();
      return v.currentTime;
    });
    await t.sleep(3000);
    const after = await saved();
    t.ok(
      to - from > 25,
      `watched ${(to - from).toFixed(0)} s from ${from.toFixed(0)} s (${long.segments} saved parts)`,
    );
    // Gone: those watched, and those behind (after 20 s of playback). The one
    // ending as it was paused may count or not.
    const [least, most] = [to - 2, to + 1].map((at) => ends.filter((end) => end <= at).length);
    t.ok(
      least > 0 && before - after >= least && before - after <= most,
      `the copies watched or behind removed, no other: ${before} → ${after} (${least} to ${most} expected)`,
    );
    // The seek bar tooltip of that part says so.
    let tip = '';
    for (let i = 0; i < 8 && !/Saved copy/.test(tip); i++) {
      await b.page.mouse.move(640 + i, 300);
      await t.sleep(400);
      const box = await b.page.evaluate(
        (share) => {
          const r = document.querySelector('.seekbar-bar').getBoundingClientRect();
          return r.width ? { x: r.left + r.width * share, y: r.top + r.height / 2 } : null;
        },
        (long.start + long.end) / 2 / total,
      );
      if (!box) continue;
      await b.page.mouse.move(box.x, box.y);
      await t.sleep(500);
      tip = await b.page.evaluate(() => (document.querySelector('.vu-tip') || {}).textContent || '');
    }
    t.ok(/Saved copy: .*removed/.test(tip), `tooltip: "${(tip.match(/Saved copy:.*/) || [tip])[0]}"`);

    // Jump to just before the last saved part (like resuming yesterday's
    // stream) and play 30 s: everything before is behind, the last part ahead.
    const last = whole[whole.length - 1].start;
    await b.page.evaluate((s) => {
      const v = document.querySelector('video');
      v.currentTime = s - 60;
      v.play();
    }, last);
    await t.sleep(30000);
    const left = await saved();
    const pos = await b.page.evaluate(() => document.querySelector('video').currentTime);
    t.ok(
      pos - (last - 60) > 20,
      `played ${(pos - (last - 60)).toFixed(0)} s after jumping to ${((last - 60) / 3600).toFixed(2)} h`,
    );
    t.ok(left > 0 && left < after, `copies behind the new position removed, the part ahead kept: ${after} → ${left}`);
    // Reload: the position is remembered, nothing behind it is saved again.
    await b.page.reload();
    await t.openVod(b.page, t.vods.recent.id);
    await t.sleep(20000);
    const reloaded = await saved();
    t.ok(reloaded <= left + 3, `after a reload: ${reloaded} saved (nothing behind re-saved)`);
  },
};
