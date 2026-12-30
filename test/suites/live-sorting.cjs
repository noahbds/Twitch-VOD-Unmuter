// Dev version: sound stored during a stream gives a muted VOD its sound back
// (docs/IDEAS.md, 21). On a real muted VOD whose originals are still on Twitch:
// they are stored as during the stream (an audio-only file already deleted is
// answered with the sound of another quality), its muted parts are moved to the real
// saves, and the VOD is played with every original refused: only what was
// moved can be heard. Then the rest is deleted. The tab is asked directly:
// auto-save, which would save these parts itself, is off.
const path = require('path');
const { ROOT } = require('../lib/browser.cjs');
const DEV = path.join(ROOT, 'dist', 'chrome-dev');
const PARTS = 110;

module.exports = {
  name: 'live-sorting',
  needs: ['recent'],
  async run(t) {
    const b = await t.launch({ extensions: [DEV], mainExtension: DEV });
    const id = String(t.vods.recent.id);
    let cut = true,
      refuse = null;
    await b.ctx.route(/\/audio_only\/index-[^/]*\.m3u8/, async (route) => {
      const res = await route.fetch();
      let text = await res.text();
      if (cut) {
        const lines = text.split('\n');
        const parts = lines.map((l, i) => (l && l[0] !== '#' ? i : -1)).filter((i) => i >= 0);
        const first = parts.findIndex((i) => /-(un)?muted/.test(lines[i]));
        const keep = new Set(parts.slice(Math.max(0, first - 5), first + PARTS));
        text = lines.filter((l, i) => !(l && l[0] !== '#') || keep.has(i)).join('\n');
      }
      route.fulfill({ response: res, body: text });
    });
    await b.ctx.route(/\/\d+(-unmuted)?\.(ts|mp4)/, async (route) => {
      const m = /\/(\d+)(-unmuted)?\.(ts|mp4)/.exec(route.request().url());
      if (refuse && refuse.has(Number(m[1]))) return route.fulfill({ status: 403, body: '' });
      if (!cut || m[2]) return route.continue();
      const res = await route.fetch();
      if (res.ok()) return route.fulfill({ response: res });
      for (const dir of ['160p30', '360p30', '480p30', '720p60', 'chunked'])
        for (const name of [`${m[1]}.ts`, `${m[1]}-unmuted.ts`]) {
          const other = await route.fetch({
            url: route
              .request()
              .url()
              .replace(/[^/]+\/[^/]+$/, `${dir}/${name}`),
          });
          if (other.ok()) return route.fulfill({ response: other });
        }
      return route.fulfill({ response: res });
    });
    const twitch = b.page;
    await twitch.goto('https://www.twitch.tv/robots.txt');
    const pop = await b.ctx.newPage();
    await pop.goto(b.popupUrl);
    await t.sleep(1500);
    const task = (more) =>
      pop.evaluate(
        async (x) => {
          const [tab] = await chrome.tabs.query({ url: 'https://www.twitch.tv/robots.txt*' });
          const done = new Promise((resolve) => {
            chrome.runtime.onMessage.addListener(function on(m) {
              if (m.vu !== 'liveDone' || m.result.act !== x.act) return;
              chrome.runtime.onMessage.removeListener(on);
              resolve(m.result);
            });
          });
          await chrome.tabs.sendMessage(tab.id, { vu: 'live', task: x });
          return done;
        },
        Object.assign({ vodId: id, channel: 'chan', title: 'Sorted', streamedAt: Date.now() - 36e5 }, more),
      );
    const saves = () => twitch.evaluate(() => window.__vodUnmuterStore.list());

    const up = await task({ act: 'catchUp', why: 'end' });
    t.ok(up.added > 50 && !up.error, `${up.added} of ${up.there} parts stored, as during a stream ${up.error || ''}`);
    t.ok(up.space.before === 0 && up.space.bytes > 0, 'the stream is over: nothing counts against the 4 GB');
    t.ok((await saves()).length === 0, 'nothing in the real saves yet');
    const sorted = await task({ act: 'compare', why: 'muted' });
    t.ok(
      sorted.moved > 10 && sorted.moved === sorted.stored && sorted.unmoved === 0,
      `${sorted.moved} muted parts of ${sorted.muted} moved in ${sorted.ms} ms ${sorted.error || ''}`,
    );
    const [saved] = await saves();
    t.ok(
      saved && saved.segments === sorted.moved && String(saved.vodId) === id && saved.title === 'Sorted',
      `in the real saves: ${saved && saved.segments} parts, ${saved && (saved.bytes / 1e6).toFixed(1)} MB`,
    );
    let small = null;
    for (let i = 0; i < 40 && !small; i++) {
      await t.sleep(1000);
      small = (await saves()).find((v) => !v.toCompress);
    }
    t.ok(small, `then made smaller, like other saves: ${small && (small.bytes / 1e6).toFixed(1)} MB`);
    t.ok(sorted.space.parts === up.added - sorted.moved, 'and no longer in the waiting sound');
    const again = await task({ act: 'compare', why: 'later' });
    t.ok(again.moved === 0 && again.stored === sorted.stored, 'sorted again: nothing changes');

    cut = false;
    const nums = await twitch.evaluate(
      (key) =>
        new Promise((resolve, reject) => {
          const open = indexedDB.open('vod-unmuter');
          open.onerror = () => reject(open.error);
          open.onsuccess = () => {
            const r = open.result.transaction('parts').objectStore('parts').getAllKeys();
            r.onsuccess = () => {
              open.result.close();
              resolve(r.result.filter((k) => k.startsWith(`${key}|`)).map((k) => Number(k.split('|').pop())));
            };
          };
        }),
      saved.vod,
    );
    refuse = new Set(nums);
    const page = await b.ctx.newPage();
    const counted = await t.openVod(page, id);
    t.ok(counted && Number(counted.split(' / ')[0]) >= nums.length, `the VOD's counter: ${counted}`);
    let from = nums[0],
      best = [nums[0], 1];
    for (let i = 1; i <= nums.length; i++)
      if (nums[i] !== nums[i - 1] + 1) {
        if (nums[i - 1] - from + 1 > best[1]) best = [from, nums[i - 1] - from + 1];
        from = nums[i];
      }
    const at = (best[0] + best[1] / 2) * 10;
    const heard = await page.evaluate(async (sec) => {
      const v = document.querySelector('video');
      v.muted = false;
      v.volume = 0.01;
      v.currentTime = sec;
      await v.play().catch(() => {});
      await new Promise((r) => setTimeout(r, 6000));
      const ctx = new AudioContext();
      const look = ctx.createAnalyser();
      ctx.createMediaStreamSource(new MediaStream(v.captureStream().getAudioTracks())).connect(look);
      const data = new Float32Array(look.fftSize);
      let most = 0;
      for (let i = 0; i < 60; i++) {
        await new Promise((r) => setTimeout(r, 100));
        look.getFloatTimeDomainData(data);
        most = Math.max(most, ...data.map(Math.abs));
      }
      return { most, at: v.currentTime, state: ctx.state };
    }, at);
    t.ok(heard.most > 0.0005, `a moved part is heard, its originals refused: ${JSON.stringify(heard)}`);

    const cleaned = await task({ act: 'clean', why: 'waited' });
    t.ok(cleaned.cleaned > 0 && cleaned.space.parts === 0, `the rest is deleted: ${cleaned.cleaned} parts`);
    t.ok((await saves())[0].segments >= nums.length, 'the real saves keep theirs');
  },
};
