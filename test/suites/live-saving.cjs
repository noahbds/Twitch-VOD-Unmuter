// Dev version: saving the sound during the stream (docs/IDEAS.md, 21), on a
// channel that is live now: turned on in the menu's Live tab, the first catch-up, the
// next one only for the new parts, what is stored against Twitch's files, and
// the Dev page's Live saving tab. (A stream's end can't be made to happen:
// VU_LIVE_END=1 tells the extension it is over, so that the last catch-up and
// its comparison run.) VU_SHOTS=<folder>: keeps screenshots there.
const path = require('path');
const { ROOT } = require('../lib/browser.cjs');
const { findLive } = require('../lib/twitch.cjs');
const DEV = path.join(ROOT, 'dist', 'chrome-dev');
const SHOTS = process.env.VU_SHOTS || '';

module.exports = {
  name: 'live-saving',
  async run(t) {
    const [live] = await findLive(1);
    t.ok(live, live && `${live.login} is live for ${live.hours} h (VOD ${live.vodId}, .${live.container})`);
    const b = await t.launch({ extensions: [DEV], mainExtension: DEV });
    const errors = [];
    const pop = b.page;
    pop.on('pageerror', (e) => errors.push(e.message));
    const local = (k) => pop.evaluate(async (key) => (await chrome.storage.local.get(key))[key], k);
    const stream = async () => ((await local('liveState')) || { streams: {} }).streams[live.vodId];
    const until = async (f, s) => {
      for (let i = 0; i < s; i++) {
        const v = await f().catch(() => null);
        if (v) return v;
        await t.sleep(1000);
      }
      return null;
    };
    const look = () => pop.evaluate(() => chrome.alarms.create('vu-end-watch', { delayInMinutes: 0 }));

    await pop.goto(b.popupUrl);
    await t.sleep(1000);
    await pop.click('[data-tab="auto"]');
    await pop.fill('#channelInput', live.login);
    await pop.click('#addChannel button[type=submit]');
    t.ok(
      await until(async () => (((await local('autoState')) || {}).vods || {})[live.vodId], 60),
      'auto-save knows the stream',
    );
    await pop.click('[data-tab="live"]');
    await t.sleep(500);
    t.ok((await pop.textContent('#liveTitle')) === 'Off', 'the Live tab, off');
    if (SHOTS) await pop.screenshot({ path: path.join(SHOTS, 'menu-off.png'), fullPage: true });
    t.ok((await pop.inputValue('#liveMode')) === 'off', 'off by default');
    await pop.selectOption('#liveMode', 'manual');
    const warning = await pop.textContent('dialog.confirm');
    t.ok(/Downloads/.test(warning) && /Your computer must be on/.test(warning), 'turning it on warns first');
    await pop.click('dialog.confirm button:not(.danger-fill)');
    await t.sleep(300);
    t.ok((await pop.inputValue('#liveMode')) === 'off', 'cancelled: still off');
    await pop.selectOption('#liveMode', 'manual');
    await pop.click('dialog.confirm .danger-fill');
    await t.sleep(500);
    if (SHOTS) await pop.screenshot({ path: path.join(SHOTS, 'menu-choose.png'), fullPage: true });
    await pop.click(`[data-live="${live.login}"]`);
    const busy = await until(async () => {
      const said = await pop.textContent('#liveDetail');
      return /^[\d,]+ of [\d,]+ parts$/.test(said) && said;
    }, 60);
    t.ok(busy, `the tab says how far the download is: ${busy}`);
    if (SHOTS) await pop.screenshot({ path: path.join(SHOTS, 'menu-busy.png'), fullPage: true });

    const first = await until(async () => {
      const s = await stream();
      return s && s.lastAt && s.restAfter == null && s;
    }, 150);
    t.ok(
      first && first.stored > 100 && first.stored === first.there,
      first && `first catch-up: ${first.stored} of ${first.there} parts stored`,
    );
    const events = async () => ((await local('devLive')) || {})[live.vodId].events;
    const pieces = (await events()).filter((e) => e.type === 'catchUp');
    const one = pieces[0];
    t.ok(
      pieces.every((e) => e.added <= 120),
      `in ${pieces.length} pieces of 20 minutes at most`,
    );
    const { signal } = await local('liveState');
    t.ok(signal.open && !signal.error, `connected for Twitch's message of the end (${JSON.stringify(signal)})`);
    console.log(
      `      ${(one.bytes / 1e6).toFixed(1)} MB in ${(one.ms / 1000).toFixed(1)} s, stored as ${(one.storedBytes / 1e6).toFixed(1)} MB, for ${(one.length / 3600).toFixed(2)} h; steps ${JSON.stringify(one.steps)}; memory ${one.memoryMb} MB`,
    );
    t.ok(!one.failed && !one.error, `nothing failed${one.why === 'first' ? '' : ` (${one.why})`}`);

    await t.sleep(1500);
    const row = await pop.textContent(`[data-vod="${live.vodId}"]`);
    t.ok(/of sound · [\d.]+ [MG]B/.test(row) && /Next download in/.test(row), `its row: ${row.slice(-90)}`);
    t.ok(/Stored up to/.test(await pop.textContent('#liveDetail')), 'and the card, up to when it is stored');
    if (SHOTS) await pop.screenshot({ path: path.join(SHOTS, 'menu-saving.png'), fullPage: true });
    await t.sleep(23000);
    await pop.evaluate(async (id) => {
      const { liveState } = await chrome.storage.local.get('liveState');
      liveState.streams[id].lastAt -= 6e5;
      await chrome.storage.local.set({ liveState });
    }, live.vodId);
    await look();
    const two = await until(async () => (await events()).filter((e) => e.type === 'catchUp')[pieces.length], 90);
    t.ok(
      two && two.had === first.stored && two.added > 0 && two.added < 30,
      two && `next catch-up: ${two.added} new parts only, ${two.ms} ms`,
    );

    if (process.env.VU_LIVE_END !== '0') {
      await pop.evaluate(async (id) => {
        const { liveState } = await chrome.storage.local.get('liveState');
        Object.assign(liveState.streams[id], { live: false, endedAt: Date.now(), endSeenAt: Date.now() });
        await chrome.storage.local.set({ liveState });
      }, live.vodId);
      await look();
      const end = await until(async () => (await events()).find((e) => e.type === 'catchUp' && e.why === 'end'), 60);
      t.ok(
        end && end.samples.length === 3 && end.samples.every((x) => x[1] === true),
        `told it is over: 3 parts downloaded again are the same as those stored (${JSON.stringify(end && end.samples)})`,
      );
      await pop.evaluate(async (id) => {
        const { liveState } = await chrome.storage.local.get('liveState');
        Object.assign(liveState.streams[id], { final: Date.now(), mutedSec: 180, ranges: [[60, 180]] });
        await chrome.storage.local.set({ liveState });
      }, live.vodId);
      await look();
      const moved = await until(async () => (await events()).find((e) => e.type === 'compare'), 90);
      t.ok(
        moved && moved.moved === moved.muted && moved.moved > 15,
        `told 3 minutes are muted: ${moved && moved.moved} parts of ${moved && moved.muted} moved to the real saves`,
      );
      await t.sleep(1000);
      const now = await pop.textContent(`[data-vod="${live.vodId}"]`);
      t.ok(/That sound is now in your saved audio. The rest is deleted in/.test(now), `its row: ${now.slice(-90)}`);
    }

    const dev = await b.ctx.newPage();
    dev.on('pageerror', (e) => errors.push(e.message));
    await dev.goto(`chrome-extension://${b.id}/pages/dev/dev.html#live`);
    await dev.waitForSelector('#liveSaving .cards', { timeout: 30000 });
    await t.sleep(1500);
    const text = await dev.textContent('#liveSaving');
    t.ok(text.includes('Channels chosen by hand') && text.includes('ticked by you'), 'the tab: mode, and why');
    t.ok(/Waiting sound[\d.]+ [MG]B/.test(text), 'the tab: room taken');
    await dev.click('#liveSaving details.fold summary');
    const open = await dev.textContent('#liveSaving details.fold');
    t.ok(
      /catch-up \(first\)/.test(open) && (await dev.$('#liveSaving .lanes .bar')),
      'the tab: each step, with its bars',
    );
    t.ok(!/undefined|NaN|could not run/.test(text + open), 'the tab: nothing undefined');
    if (SHOTS) await dev.screenshot({ path: path.join(SHOTS, 'live-tab.png'), fullPage: true });
    await dev.click('#liveSaving details.fold >> text=In the Trace tab');
    await t.sleep(2500);
    t.ok(/catch-up \(first\)/.test(await dev.textContent('#main')), 'its steps are in the Trace tab, under "live"');

    await pop.bringToFront();
    const total = (await local('liveState')).space.bytes;
    await pop.selectOption('#liveMode', 'off');
    const left = await until(async () => {
      const s = await stream();
      return (s.stopped || s.final) && ((await local('liveState')) || {}).mode === 'off' && s;
    }, 30);
    t.ok(left && left.stored >= first.stored, 'turned off: no longer followed, what is stored stays');
    await pop.click(`[data-vod="${live.vodId}"] [data-act="more"]`);
    await pop.click('.row-menu >> text=Details…');
    const details = await pop.textContent('dialog.sheet');
    t.ok(
      /First download: \d+ parts?/.test(details) && !/undefined|NaN/.test(details),
      'its details, with what happened',
    );
    if (SHOTS) await pop.screenshot({ path: path.join(SHOTS, 'menu-details.png') });
    await pop.click('dialog.sheet .detail-actions .danger');
    await pop.click('dialog.confirm:not(.sheet) .danger-fill');
    const emptied = await until(async () => (await local('liveState')).space.bytes === 0, 30);
    t.ok(emptied, `deleted from the menu: ${(total / 1e6).toFixed(0)} MB freed`);
    await t.sleep(500);
    t.ok(!(await pop.$(`[data-vod="${live.vodId}"]`)), 'and gone from the list');
    t.ok(!errors.length, `no error in the pages ${errors.join(' | ')}`);
  },
};
