// Firefox: the storage worker really dies (a script closes it) while a VOD is
// being saved: another one starts and the saving ends.
//   node firefox/store-crash.cjs <vod id>
const path = require('path');
const fs = require('fs');
const { Builder } = require('selenium-webdriver');
const firefox = require('selenium-webdriver/firefox');
const { ROOT } = require('../lib/browser.cjs');
const { findVods } = require('../lib/twitch.cjs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run(vodId) {
  const zip = fs.readdirSync(path.join(ROOT, 'dist')).find((f) => /firefox-\d.*\.zip$/.test(f));
  const bin = process.env.FIREFOX_BIN || '/Applications/Firefox.app/Contents/MacOS/firefox';
  const opts = new firefox.Options()
    .addArguments('-headless')
    .enableBidi()
    .setPreference('media.autoplay.default', 0)
    .setPreference('media.volume_scale', '0.0');
  if (fs.existsSync(bin)) opts.setBinary(bin);
  const driver = await new Builder()
    .forBrowser('firefox')
    .setFirefoxOptions(opts)
    .setFirefoxService(new firefox.ServiceBuilder(path.join(__dirname, '..', 'node_modules', '.bin', 'geckodriver')))
    .build();
  const checks = [];
  const ok = (pass, msg) => {
    checks.push({ pass: !!pass, msg });
    console.log(`    ${pass ? '✓' : '✗'} ${msg}`);
  };
  try {
    await driver.installAddon(path.join(ROOT, 'dist', zip), true);
    await sleep(1500);
    await driver.switchTo().window((await driver.getAllWindowHandles())[0]);
    // Before the page's own scripts: keeps the storage workers it starts, and
    // makes each of them close itself when asked.
    const script = `() => {
      window.__stores = [];
      const Real = window.Worker;
      const post = Real.prototype.postMessage;
      Real.prototype.postMessage = function (m, ...rest) {
        if (m && m.type === 'vod-unmuter-store') window.__stores.push(this);
        return post.call(this, m, ...rest);
      };
    }`;
    const bidi = await driver.getBidi();
    await bidi.send({ method: 'script.addPreloadScript', params: { functionDeclaration: script } });
    await driver.get('https://www.twitch.tv/videos/' + vodId);
    const js = (code) => driver.executeScript(code).catch(() => null);
    const saved = () =>
      driver
        .executeAsyncScript(
          `const done = arguments[arguments.length - 1];
           const w = window.wrappedJSObject || window;
           w.__vodUnmuterStore ? w.__vodUnmuterStore.list().then((v) => done((v[0] || {}).segments || 0), () => done(-1)) : done(-1);`,
        )
        .catch(() => -1);
    let n = 0;
    for (let i = 0; i < 60 && n < 3; i++) {
      await sleep(1000);
      if (i % 5 === 4)
        await js(
          `const b = [...document.querySelectorAll('button')].find((x) => /Start Watching/i.test(x.textContent)); b && b.click();`,
        );
      n = await saved();
    }
    ok(n >= 3, `saving started (${n} parts)`);
    ok((await js('return window.__stores.length')) === 1, 'one storage worker');
    const t0 = Date.now();
    await js('window.__stores[0].terminate()');
    let again = 0;
    for (let i = 0; i < 50 && again < 2; i++) {
      await sleep(100);
      again = await js('return window.__stores.length');
    }
    ok(again === 2, `another one started ${Date.now() - t0} ms after it was killed`);
    let after = n;
    for (let i = 0; i < 40 && after <= n; i++) {
      await sleep(500);
      after = await saved();
    }
    ok(after > n, `saving went on (${n} → ${after} parts) ${((Date.now() - t0) / 1000).toFixed(1)} s after`);
  } finally {
    await driver.quit().catch(() => {});
  }
  return { checks };
}
module.exports = { run };
if (require.main === module)
  (async () => {
    const id = process.argv[2] || (await findVods()).recent.id;
    const { checks } = await run(id);
    process.exit(checks.every((c) => c.pass) ? 0 : 1);
  })().catch((e) => {
    console.error(e);
    process.exit(1);
  });
