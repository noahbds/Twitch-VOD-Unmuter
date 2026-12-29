// "Report a problem", in the counter's panel and in the menu: opens the GitHub
// issue form filled in. GitHub is answered here: nothing is sent to it.
const path = require('path');
module.exports = {
  name: 'report',
  needs: ['recent'],
  quick: true,
  async run(t) {
    const b = await t.launch();
    await b.ctx.route('https://github.com/**', (r) => r.fulfill({ body: 'github', contentType: 'text/plain' }));
    await t.openVod(b.page, t.vods.recent.id);
    const shots = process.env.SHOTS;
    const check = (url, from) => {
      const q = new URL(url).searchParams;
      t.ok(q.get('template') === '1-problem.yml' && url.length <= 5500, `${from}: opens the form (${url.length} characters)`);
      t.ok(/^\d+\.\d+\.\d+/.test(q.get('version')) && /Chrome \d+/.test(q.get('browser')), `${from}: ${q.get('version')}, ${q.get('browser')}`);
      t.ok((q.get('link') || '').endsWith('/' + t.vods.recent.id), `${from}: the VOD's link`);
      t.ok(/Self-check: OK/.test(q.get('report')) && /- Video: .*ready \d/.test(q.get('report')), `${from}: ${(/- Video: .*/.exec(q.get('report')) || [])[0]}`);
      t.ok(!/auth-token|sig=|token=/.test(q.get('report')), `${from}: no token`);
    };
    await b.page.mouse.move(600, 400);
    await b.page.click('.vu-ctrl');
    await t.sleep(700);
    if (shots) await b.page.screenshot({ path: path.join(shots, 'panel.png') });
    const [fromPanel] = await Promise.all([
      b.ctx.waitForEvent('page', { timeout: 15000 }),
      b.page.click('.vu-link:has-text("Report a problem")'),
    ]);
    await fromPanel.waitForURL(/github/);
    check(fromPanel.url(), 'panel');
    await fromPanel.close();
    const pop = await b.ctx.newPage();
    await pop.setViewportSize({ width: 380, height: 560 });
    await pop.goto(b.popupUrl);
    await pop.click('[data-tab="help"]');
    await t.sleep(1500);
    if (shots) await pop.screenshot({ path: path.join(shots, 'menu.png') });
    // Tabs opened by the extension itself aren't routed: its address is caught before.
    await pop.evaluate(() => {
      window.close = () => {};
      chrome.tabs.create = async (o) => void (window.__opened = o.url);
    });
    await pop.click('#reportProblem');
    await pop.waitForFunction(() => window.__opened, null, { timeout: 15000 });
    check(await pop.evaluate(() => window.__opened), 'menu');
  },
};
