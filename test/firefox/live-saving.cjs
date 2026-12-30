// Saving during the stream in Firefox (dist/firefox-dev), on a channel that is
// live now:  node firefox/live-saving.cjs
// Turned on through the settings (the menu is tested in Chrome), then: the
// first catch-up, the last one (it is told the stream is over), the Dev tab.
// VU_IDLE=<seconds>: left alone that long, is it still connected to Twitch?
const path = require('path');
const fs = require('fs');
const { Builder } = require('selenium-webdriver');
const firefox = require('selenium-webdriver/firefox');
const { ROOT } = require('../lib/browser.cjs');
const { findLive } = require('../lib/twitch.cjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UUID = '5f0c2d1e-7b7a-4c55-9d3e-0a1b2c3d4e5f';

async function run() {
  const [live] = await findLive(1);
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'dist/firefox-dev/manifest.json'), 'utf8'));
  const zip = fs.readdirSync(path.join(ROOT, 'dist')).find((f) => /firefox-.*-dev\.zip$/.test(f));
  const opts = new firefox.Options()
    .addArguments('-headless')
    .setPreference(
      'extensions.webextensions.uuids',
      JSON.stringify({ [manifest.browser_specific_settings.gecko.id]: UUID }),
    );
  opts.setBinary(process.env.FIREFOX_BIN || '/Applications/Firefox.app/Contents/MacOS/firefox');
  const driver = await new Builder()
    .forBrowser('firefox')
    .setFirefoxOptions(opts)
    .setFirefoxService(
      new firefox.ServiceBuilder(path.join(__dirname, '..', 'node_modules', '.bin', 'geckodriver')).addArguments(
        '--allow-system-access',
      ),
    )
    .build();
  let bad = 0;
  const ok = (x, msg) => {
    if (!x) bad++;
    console.log(`    ${x ? '✓' : '✗'} ${msg}`);
  };
  try {
    await driver.installAddon(path.join(ROOT, 'dist', zip), true);
    await sleep(2000);
    await driver.manage().setTimeouts({ script: 60000 });
    const before = await driver.getAllWindowHandles();
    await driver.setContext(firefox.Context.CHROME);
    await driver.executeScript(
      `const w = Services.wm.getMostRecentWindow('navigator:browser'); w.gBrowser.selectedTab = w.gBrowser.addTrustedTab('moz-extension://${UUID}/pages/dev/dev.html#live');`,
    );
    await driver.setContext(firefox.Context.CONTENT);
    await sleep(2000);
    const page = (await driver.getAllWindowHandles()).find((h) => !before.includes(h));
    await driver.switchTo().window(page);
    // The page's own objects only: values go in and out as JSON.
    const call = (what, arg) =>
      driver
        .executeAsyncScript(
          `const done = arguments[arguments.length - 1], w = window.wrappedJSObject || window, [what, arg] = arguments;
           const path = what.split('.'), name = path.pop();
           const at = path.reduce((o, k) => o[k], w.browser), a = JSON.parse(arg).map((x) => w.JSON.parse(JSON.stringify(x)));
           Promise.resolve(at[name](...a)).then((x) => done(w.JSON.stringify(x === undefined ? null : x)), (e) => done(JSON.stringify({ error: String(e) })));`,
          what,
          JSON.stringify(arg),
        )
        .then((x) => JSON.parse(x));
    const local = async (key) => (await call('storage.local.get', [key]))[key];
    const until = async (f, s) => {
      for (let i = 0; i < s; i++) {
        const v = await f();
        if (v) return v;
        await sleep(1000);
      }
      return null;
    };
    const events = async (type) => {
      const all = (await local('devLive')) || {};
      return ((all[live.vodId] || {}).events || []).filter((e) => e.type === type);
    };
    const look = () => call('alarms.create', ['vu-end-watch', { delayInMinutes: 0 }]);
    await call('storage.sync.set', [
      { autoChannels: [live.login], channelRules: { [live.login]: { live: true } }, liveSave: 'manual' },
    ]);
    call('runtime.sendMessage', [{ vu: 'autoCheckNow' }]).catch(() => {});
    console.log(`    ${live.login}, live for ${live.hours} h (.${live.container})`);
    const known = await until(async () => !!(((await local('autoState')) || {}).vods || {})[live.vodId], 60);
    ok(known, 'auto-save knows the stream');
    await look();
    const first = await until(async () => (await events('catchUp'))[0], 150);
    ok(
      first && !first.error && first.added > 50 && !first.failed,
      first
        ? `first catch-up: ${first.added} of ${first.there} parts, ${(first.bytes / 1e6).toFixed(0)} MB in ${(first.ms / 1000).toFixed(1)} s, for ${(first.length / 3600).toFixed(2)} h; steps ${JSON.stringify(first.steps)} ${first.error || ''}`
        : `no catch-up: ${JSON.stringify(await events('skip'))}`,
    );
    const whole = await until(async () => {
      const s = (await local('liveState')).streams[live.vodId];
      return s.restAfter == null && s;
    }, 90);
    ok(whole && whole.stored === whole.there, `all of it: ${whole && whole.stored} of ${whole && whole.there} parts`);
    const was = (await local('liveState')).signal;
    ok(was.open, `connected for Twitch's message of the end: ${JSON.stringify(was)}`);
    if (process.env.VU_IDLE) {
      await call('alarms.create', ['vu-end-watch', { delayInMinutes: 0.1, periodInMinutes: 2 }]);
      await sleep(Number(process.env.VU_IDLE) * 1000);
      const is = (await local('liveState')).signal;
      ok(
        is.open && is.since === was.since && is.lastAt > was.lastAt + 3e4,
        `still the same connection later: ${JSON.stringify(is)}`,
      );
    }
    const state = await local('liveState');
    Object.assign(state.streams[live.vodId], { live: false, endedAt: Date.now(), endSeenAt: Date.now() });
    await call('storage.local.set', [{ liveState: state }]);
    await look();
    const end = await until(async () => (await events('catchUp')).find((e) => e.why === 'end'), 90);
    ok(
      end && end.samples.length === 3 && end.samples.every((x) => x[1] === true),
      `last catch-up: ${end && end.added} parts, compared ${JSON.stringify(end && end.samples)}`,
    );
    const over = await local('liveState');
    Object.assign(over.streams[live.vodId], { final: Date.now(), mutedSec: 180, ranges: [[60, 180]] });
    await call('storage.local.set', [{ liveState: over }]);
    await look();
    const moved = await until(async () => (await events('compare'))[0], 90);
    ok(
      moved && moved.moved === moved.muted && moved.moved > 15,
      `told 3 minutes are muted: ${moved && moved.moved} parts moved to the real saves ${(moved && moved.error) || ''}`,
    );
    await sleep(1500);
    const text = await driver.executeScript('return document.querySelector("#liveSaving").textContent');
    ok(
      /ticked by you/.test(text) && !/undefined|NaN|could not run/.test(text),
      'the Live saving tab, up to date by itself',
    );
    ok(/catch-up \(end\)/.test(text), 'with each step');
    await driver.executeScript("location.href = '/pages/menu/menu.html?tab=live'");
    await sleep(3000);
    const menu = await driver.executeScript('return document.querySelector("#panel-live").innerText');
    ok(
      /(of sound|de son|de audio) · [\d.,]+ [MG][Bo]/.test(menu) && !/undefined|NaN/.test(menu),
      `the menu's Live tab lists the recording: ${menu.replace(/\s+/g, ' ').slice(0, 300)}`,
    );
  } finally {
    await driver.quit();
  }
  return bad;
}

run().then(
  (bad) => process.exit(bad ? 1 : 0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
