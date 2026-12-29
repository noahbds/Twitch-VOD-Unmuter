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
      t.ok(
        q.get('template') === '1-problem.yml' && url.length <= 5500,
        `${from}: opens the form (${url.length} characters)`,
      );
      t.ok(
        /^\d+\.\d+\.\d+/.test(q.get('version')) && /Chrome \d+/.test(q.get('browser')),
        `${from}: ${q.get('version')}, ${q.get('browser')}`,
      );
      t.ok((q.get('link') || '').endsWith('/' + t.vods.recent.id), `${from}: the VOD's link`);
      t.ok(
        /Self-check: OK/.test(q.get('report')) && /- Video: .*ready \d/.test(q.get('report')),
        `${from}: ${(/- Video: .*/.exec(q.get('report')) || [])[0]}`,
      );
      t.ok(!/auth-token|sig=|token=/.test(q.get('report')), `${from}: no token`);
    };
    await b.page.mouse.move(600, 400);
    await b.page.click('.vu-ctrl');
    await t.sleep(700);
    if (shots) await b.page.screenshot({ path: path.join(shots, 'panel.png') });
    const seen = await b.page.evaluate(() => {
      const box = document.querySelector('.vu-panel-inner');
      const at = (el) => el.getBoundingClientRect();
      const btn = [...box.querySelectorAll('.vu-foot .vu-link')].find((x) => /Report a problem/.test(x.textContent));
      const inView = () => {
        const q = at(btn);
        return (
          q.bottom <= at(box).bottom &&
          q.top >= at(box).top &&
          btn.contains(document.elementFromPoint(q.x + 5, q.y + 5))
        );
      };
      const top = inView();
      box.scrollTop = 1e6;
      const end = inView();
      const rows = [...box.querySelectorAll('.vu-row')];
      const clear = !rows.length || at(rows.at(-1)).bottom <= at(box.querySelector('.vu-foot')).top + 1;
      box.scrollTop = 0;
      return { top, end, clear, sideways: box.scrollWidth > box.clientWidth };
    });
    t.ok(
      seen.top && seen.end && seen.clear && !seen.sideways,
      `panel: button in view without scrolling ${JSON.stringify(seen)}`,
    );
    const [fromPanel] = await Promise.all([
      b.ctx.waitForEvent('page', { timeout: 15000 }),
      b.page.click('.vu-link:has-text("Report a problem")'),
    ]);
    await fromPanel.waitForURL(/github/);
    check(fromPanel.url(), 'panel');
    await fromPanel.close();
    // The browser refuses the tab: the report is copied, and the button still says so once the panel is redrawn.
    const said = await b.page.evaluate(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const label = () => document.querySelector('.vu-foot .vu-link:not([title*="settings"])').textContent;
      const open = window.open;
      window.open = () => null;
      Object.defineProperty(navigator.clipboard, 'writeText', {
        value: async (x) => void (window.__copied = x),
        configurable: true,
      });
      const first = document.querySelector('.vu-foot .vu-link');
      first.click();
      await wait(1500);
      const badge = document.querySelector('.vu-ctrl .vu-btn');
      const before = label();
      window.postMessage({ source: 'vod-unmuter-bridge', languages: ['fr'] }, location.origin);
      await wait(1500);
      const redrawn = document.querySelector('.vu-foot .vu-link') !== first;
      const after = label();
      await wait(7000);
      window.open = open;
      return {
        before,
        redrawn,
        after,
        end: label(),
        copied: /diagnostic report/.test(window.__copied || ''),
        badge: !!badge,
      };
    });
    t.ok(
      /Copied/.test(said.before) &&
        said.redrawn &&
        /Copied/.test(said.after) &&
        said.copied &&
        !/Copied/.test(said.end),
      `tab refused: copied, and says so ${JSON.stringify(said)}`,
    );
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
