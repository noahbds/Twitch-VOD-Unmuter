// The counter's panel opens on a click and stays until it's closed, though
// Twitch hides the player's controls (and the panel in them) once the mouse
// stops. They still hide once it's closed.
module.exports = {
  name: 'panel-stays',
  needs: ['recent'],
  async run(t) {
    const b = await t.launch();
    await t.openVod(b.page, String(t.vods.recent.id));
    const { page } = b;
    await page.evaluate(() => {
      const v = document.querySelector('video');
      v.muted = true;
      return v.play().catch(() => {});
    });
    /** Whether an element shows: every parent too. */
    const shown = (sel) =>
      page.evaluate((s) => {
        let el = document.querySelector(s);
        if (!el || !el.getClientRects().length) return false;
        for (; el; el = el.parentElement) {
          const c = getComputedStyle(el);
          if (c.visibility === 'hidden' || Number(c.opacity) < 0.1) return false;
        }
        return true;
      }, sel);
    const box = await page.locator('[data-a-target="video-player"]').first().boundingBox();
    const middle = [box.x + box.width / 2, box.y + box.height / 3];
    await page.mouse.move(...middle);
    await page.mouse.move(middle[0] + 5, middle[1]);
    await t.sleep(500);
    const btn = await page.locator('.vu-btn').boundingBox();
    await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2, { steps: 5 });
    await t.sleep(500);
    t.ok(!(await shown('.vu-panel-inner')), 'closed with the mouse on the counter');
    await page.mouse.down();
    await page.mouse.up();
    await t.sleep(300);
    t.ok(await shown('.vu-panel-inner'), 'a click opens it');
    const panel = await page.locator('.vu-panel-inner').boundingBox();
    /** Whether it shows at each of `n` half seconds. */
    const stays = async (n, what) => {
      const seen = [];
      for (let i = 0; i < n; i++) {
        await t.sleep(500);
        seen.push(await shown('.vu-panel-inner'));
      }
      t.ok(seen.every(Boolean), `${what} (${seen.map((x) => (x ? 'yes' : 'no')).join(' ')})`);
    };
    await page.mouse.move(panel.x + panel.width / 2, panel.y + panel.height - 40, { steps: 8 });
    await stays(24, 'still shown over 12 s, the mouse still on it');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height + 60, { steps: 5 });
    await stays(14, 'and over 7 s with the mouse out of the player');
    // The counter is redrawn while its button has the focus: Twitch hides the controls on that.
    const least = await page.evaluate(async () => {
      document.querySelector('.vu-btn').focus();
      const fade = document.querySelector('.vu-btn').closest('.tw-transition');
      document.querySelector('.vu-btn').blur();
      let low = 1;
      for (const end = Date.now() + 1500; Date.now() < end;) {
        await new Promise(requestAnimationFrame);
        low = Math.min(low, Number(getComputedStyle(fade).opacity));
      }
      return low;
    });
    t.ok(least > 0.9, `no flicker when the button loses the focus (opacity at least ${least})`);
    await page.keyboard.press('Escape');
    await t.sleep(300);
    t.ok(!(await shown('.vu-panel-inner')), 'Esc closes it');
    await page.mouse.move(...middle, { steps: 5 });
    await t.sleep(7000);
    t.ok(!(await shown('.vu-btn')), 'and the controls hide again');
  },
};
