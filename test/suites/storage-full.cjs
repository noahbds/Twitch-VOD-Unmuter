// Browser storage for twitch.tv is full: saving stops once, with a clear message,
// instead of failing on every part.
module.exports = {
  name: 'storage-full',
  needs: ['recent'],
  allow: [/storage for twitch\.tv is full/],
  async run(t) {
    const b = await t.launch();
    const cdp = await b.ctx.newCDPSession(b.page);
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: 'https://www.twitch.tv', quotaSize: 3e6 });
    await t.openVod(b.page, t.vods.recent.id);
    let msg = '';
    for (let i = 0; i < 40 && !/full/.test(msg); i++) {
      await t.sleep(1000);
      msg = await b.page.evaluate(() => (document.querySelector('.vu-save') || {}).textContent || '');
    }
    t.ok(/storage for twitch\.tv is full/.test(msg), 'panel explains that browser storage is full');
    const warns = b.consoleLines.filter((l) => /storage for twitch\.tv is full/.test(l.text));
    for (const w of warns) console.log('      ', w.where, w.text.slice(0, 160));
    t.ok(warns.length === 1, `one console warning, not one per part (${warns.length})`);
    // Room again: saving goes on by itself within a minute or so, without a reload.
    const saved = () =>
      b.page.evaluate(() => window.__vodUnmuterStore.list().then((v) => (v[0] || {}).segments || 0)).catch(() => 0);
    const before = await saved();
    await cdp.send('Storage.overrideQuotaForOrigin', { origin: 'https://www.twitch.tv', quotaSize: 5e9 });
    let after = before;
    for (let i = 0; i < 90 && after < before + 5; i++) {
      await t.sleep(1000);
      after = await saved();
    }
    t.ok(after >= before + 5, `room again: saving goes on by itself (${before} → ${after} parts)`);
    await t.sleep(1500);
    msg = await b.page.evaluate(() => (document.querySelector('.vu-save') || {}).textContent || '');
    t.ok(!/is full/.test(msg), `and the panel no longer says it is full: ${msg.slice(0, 60)}`);
    const diag = await b.page.evaluate(() => window.__vodUnmuterDiag().then((d) => d.text));
    t.ok(!/is full: saving stopped/.test(diag.split('```')[0]), 'nor does the report');
  },
};
