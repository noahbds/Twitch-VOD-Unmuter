// Retakes the store screenshots (1280×800) from the built extension
// (dist/chrome), in each language: assets/art/screenshots/screenshot-1…5.png in
// English, the same names in es/, fr/ and ru/.
//   node store-screenshots.cjs [VOD id]    everything (any VOD with muted parts)
//   node store-screenshots.cjs --menu      only the menu ones (4 and 5)
//   node store-screenshots.cjs --compose   only the final images, from the last raw shots
//   --langs=fr,ru                          only these languages (default: all)
// 1 to 3 show a 24-hour VOD, its picture blurred (to show how much can be
// unmuted): shots kept in fixtures/*-1818.png, in English. 1 has no text in it.
// For the other languages, the real tooltip (2) and panel (3) are given that
// VOD's numbers, on the page of any VOD; the tooltip is put over the English
// one. 4 and 5: the real menu, with made-up channels. The raw shots stay in
// .cache/shots/.
// The captions' fonts come from Google Fonts: Chakra Petch (Tektur in Russian:
// Chakra Petch has no Cyrillic) and Inter.
const fs = require('fs');
const path = require('path');
const B = require('./lib/browser.cjs');
const { findVods } = require('./lib/twitch.cjs');

const RAW = path.join(__dirname, '.cache', 'shots');
const ART = path.join(B.ROOT, 'assets', 'art', 'screenshots');
const W = 1128; // the player's width
const KEPT = { controls: 'controls-1818', 'tooltip-en': 'tooltip-1818', 'panel-en': 'panel-1818' };
const raw = (name) =>
  KEPT[name] ? path.join(__dirname, 'fixtures', KEPT[name] + '.png') : path.join(RAW, name + '.png');
const menuOnly = process.argv.includes('--menu'),
  composeOnly = process.argv.includes('--compose');
const ALL = ['en', 'es', 'fr', 'ru'];
const asked = process.argv.find((a) => a.startsWith('--langs='));
const LANGS = asked ? asked.slice('--langs='.length).split(',') : ALL;
if (LANGS.some((l) => !ALL.includes(l))) throw new Error(`--langs: only ${ALL.join(', ')}`);

/** What the UI was told about the VOD of fixtures/*-1818.png: the parts its shots show. */
const range = (start) => ({
  start,
  end: start + 180,
  segments: 18,
  restored: true,
  kind: 'ok',
  sources: [{ kind: 'original', quality: '1080p60', segments: 18 }],
  reasons: {},
  saved: 0,
  heard: [],
});
const TIP_AT = 14 * 3600 + 18 * 60;
const VOD_1818 = {
  type: 'result',
  quality: 'Source',
  total: 86318,
  muted: 1818,
  restored: 1818,
  fromOther: 0,
  fromSaved: 374,
  unknown: 0,
  mutedSeconds: 18180,
  restoredSeconds: 18180,
  ranges: [...[0, 360, 720].map(range), Object.assign(range(TIP_AT), { saved: 18 })],
};
/** Where the tooltip is in tooltip-1818.png, in the player's pixels: its middle, its bottom, its size. */
const TIP = { x: 671, bottom: 228.6, width: 320, height: 157 };

// Only the player, over the whole page: no cookie banner, chat or side bar.
const PLAYER_CSS = `
  [data-a-target="video-player"] { position: fixed !important; inset: 0 auto auto 0 !important; width: ${W}px !important; height: ${Math.round((W * 9) / 16)}px !important; z-index: 99999 !important; background: #000; }
  .persistent-player, .video-player, .video-player__container { transform: none !important; }
  body *:not([data-a-target="video-player"], [data-a-target="video-player"] *) { visibility: hidden !important; }
  [data-a-target="video-player"] { visibility: visible !important; }
  [data-a-target="video-player"] video, [data-test-selector="vod-seekbar-preview-overlay-preview-image"] { filter: blur(26px) brightness(.55) !important; }
  [data-test-selector^="muted-segments-alert"] { display: none !important; }`;

/** The player's texts in `lang`: what bridge.js sends when the browser is in it. */
async function speak(p, lang) {
  await p.evaluate(
    (l) => window.postMessage({ source: 'vod-unmuter-bridge', languages: [l] }, window.location.origin),
    lang,
  );
  await B.sleep(500);
}

/** Waits until the player has saved what it can: until then it keeps sending its own numbers. */
const untilQuiet = (p) =>
  p.evaluate(
    () =>
      new Promise((resolve) => {
        const ch = new BroadcastChannel('vod-unmuter');
        let timer = setTimeout(resolve, 20000);
        ch.addEventListener('message', (ev) => {
          if (!ev.data || !['result', 'checking'].includes(ev.data.type)) return;
          clearTimeout(timer);
          timer = setTimeout(resolve, 20000);
        });
      }),
  );

/** Gives the UI VOD_1818's numbers, in the name of the player that answers it. */
const show1818 = (p) =>
  p.evaluate(async (state) => {
    const ch = new BroadcastChannel('vod-unmuter');
    const own = await new Promise((resolve, reject) => {
      setTimeout(() => reject(new Error('no word from the player')), 10000);
      ch.addEventListener('message', (ev) => ev.data && ev.data.type === 'result' && resolve(ev.data));
      ch.postMessage({ type: 'hello', tab: window.__vodUnmuterTab });
    });
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const save = Object.assign({}, own.save, { saved: 447, savable: 1818, active: true, paused: false });
    ch.postMessage(Object.assign({}, own, state, { save }));
    ch.close();
    await new Promise((resolve) => setTimeout(resolve, 600));
  }, VOD_1818);

/** 2: the tooltip alone, as large as the English one it will cover. */
async function tooltip(p, lang) {
  await show1818(p);
  const at = await p.evaluate(
    (share) => {
      const r = document.querySelector('.seekbar-bar').getBoundingClientRect();
      return { x: r.x + r.width * share, y: r.y + r.height / 2 };
    },
    (TIP_AT + 90) / VOD_1818.total,
  );
  await p.mouse.move(at.x, at.y - 40);
  await p.mouse.move(at.x - 1, at.y, { steps: 5 });
  await p.mouse.move(at.x, at.y);
  await B.sleep(900);
  await p.mouse.move(at.x + 0.4, at.y);
  await B.sleep(600);
  const text = await p.innerText('.vu-tip');
  if (!text.includes('14:18:00')) throw new Error('the tooltip shows something else: ' + text);
  await p.locator('.vu-tip').screenshot({ path: raw('tip-' + lang) });
  console.log('  tooltip', lang, text.replace(/\s+/g, ' '));
}

/** 3: the panel, from its numbers to its third part. */
async function panel(p, lang) {
  if (!(await p.evaluate(() => !!document.querySelector('.vu-ctrl.vu-open')))) await p.click('.vu-btn');
  await show1818(p);
  const clip = await p.evaluate(() => {
    const inner = document.querySelector('.vu-panel-inner').getBoundingClientRect();
    const rows = document.querySelectorAll('.vu-panel .vu-row');
    return { x: inner.x, y: inner.y, width: inner.width, height: rows[2].getBoundingClientRect().bottom + 2 - inner.y };
  });
  const text = await p.innerText('.vu-panel-inner');
  if (!text.includes('1818') || !text.includes('447')) throw new Error('the panel shows something else: ' + text);
  await p.screenshot({ path: raw('panel-' + lang), clip });
  await p.keyboard.press('Escape');
  console.log('  panel', lang);
}

async function player(vodId) {
  const b = await B.launch({ context: { deviceScaleFactor: 3, viewport: { width: W, height: 800 }, locale: 'en-US' } });
  const p = b.page;
  try {
    console.log('VOD', vodId, await B.openVod(p, vodId, 150));
    await p.addStyleTag({
      content: `${PLAYER_CSS}
        .vu-panel-inner { max-height: none !important; }
        .vu-verdict { display: none !important; } .vu-row-current { background: none !important; }
        .vu-tip { background: #0f1012 !important; box-shadow: none !important; box-sizing: border-box;
          width: ${TIP.width}px !important; min-height: ${TIP.height}px; }`,
    });
    await untilQuiet(p);
    for (const lang of LANGS.filter((l) => l !== 'en')) {
      await speak(p, lang);
      await p.mouse.move(300, 150);
      await p.mouse.move(340, 170);
      await B.sleep(500);
      await tooltip(p, lang);
      await panel(p, lang);
    }
  } finally {
    await b.close();
  }
}

async function menu(lang) {
  const b = await B.launch({
    context: {
      deviceScaleFactor: 3,
      viewport: { width: 400, height: 900 },
      locale: LOCALE[lang],
      colorScheme: 'light',
    },
  });
  try {
    const p = await b.ctx.newPage();
    await p.goto(b.popupUrl);
    // Example channels only. The background looks at new channels at once: it is
    // left to finish first, then its results are replaced by the examples'.
    const channels = {
      pixel_harbor: 'Pixel_Harbor',
      nightowl_plays: 'NightOwl_Plays',
      cozycornertv: 'CozyCornerTV',
      retro_rocket: 'Retro_Rocket',
      lunar_lofi: 'Lunar_Lofi',
    };
    await p.evaluate((logins) => chrome.storage.sync.set({ autoChannels: logins }), Object.keys(channels));
    await B.sleep(4000);
    const seed = () =>
      p.evaluate(async (names) => {
        const now = Date.now(),
          H = 36e5;
        const vod = (channel, hoursAgo, muted, restorable, saved, live) => ({
          channel,
          title: 'Stream',
          createdAt: new Date(now - hoursAgo * H).toISOString(),
          live: !!live,
          muted,
          restorable,
          saved,
          lastRun: now - 4 * 6e4,
          done: !live,
        });
        await chrome.storage.local.set({
          autoState: {
            note: '',
            lastRun: now - 4 * 6e4,
            channels: Object.fromEntries(
              Object.entries(names).map(([login, name]) => [login, { name, lastCheck: now - 4 * 6e4 }]),
            ),
            vods: {
              1: vod('nightowl_plays', 2, 0, 0, 0, true),
              2: vod('pixel_harbor', 9, 182, 182, 182),
              3: vod('cozycornertv', 14, 96, 90, 90),
              4: vod('retro_rocket', 20, 54, 54, 54),
              5: vod('lunar_lofi', 27, 232, 232, 232),
            },
          },
        });
      }, channels);
    const shown = await p.evaluate(() => document.documentElement.lang || 'en');
    if (shown !== lang) throw new Error(`the menu is in "${shown}", not "${lang}"`);
    for (const tab of ['settings', 'auto']) {
      await seed();
      await p.reload();
      await p.click(`[data-tab="${tab}"]`);
      await B.sleep(1500);
      await p
        .evaluate(() => {
          const d = document.getElementById('statusDot');
          if (document.activeElement) document.activeElement.blur();
          return d.className;
        })
        .then((c) => console.log('  menu', lang, tab, c));
      await p.mouse.move(0, 890);
      if (tab === 'auto') {
        const text = await p.innerText('body');
        const missing = Object.values(channels).filter((name) => !text.includes(name));
        // Their numbers too: they aren't there while a channel is "Not checked yet".
        if (missing.length || !['182', '90', '54', '232'].every((n) => text.includes(n)))
          throw new Error(`example channels not shown: ${missing}`);
      }
      await (await p.$('body')).screenshot({ path: raw(`menu-${tab}-${lang}`) });
    }
  } finally {
    await b.close();
  }
}

const LOCALE = { en: 'en-US', es: 'es-ES', fr: 'fr-FR', ru: 'ru-RU' };
const img = (name) => 'data:image/png;base64,' + fs.readFileSync(raw(name)).toString('base64');
const CSS = `@import url('https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@700&family=Tektur:wght@700&family=Inter:wght@500&display=block');
  * { box-sizing: border-box; } body { margin: 0; width: 1280px; height: 800px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: linear-gradient(160deg, #f6f2ff, #ebe1ff); font: 500 22px/1.2 Inter; color: #4b4365; }
  h1 { font: 700 52px/1 'Chakra Petch', Tektur; color: #7c3aed; margin: 0 0 14px; }
  p { margin: 0; } img { display: block; border-radius: 14px; box-shadow: 0 20px 50px rgba(88, 28, 135, .28); }
  .col { text-align: center; } .col img { margin: 32px auto 0; }
  .over { position: relative; width: max-content; margin: 0 auto; } .over .tip { position: absolute; margin: 0; transform: translate(-50%, -100%); border-radius: 8px; box-shadow: 0 4px 16px rgba(0, 0, 0, .45); }
  .side { display: flex; align-items: center; gap: 90px; } .side div { width: 480px; } .side p { font-size: 23px; line-height: 1.2; }`;
const column = (shot, width, title, text) =>
  `<div class="col"><h1>${title}</h1><p>${text}</p><img width="${width}" src="${img(shot)}"></div>`;
/** The tooltip's shot; other languages' own tooltip over the English one. */
const tooltipShot = (lang, width, title, text) =>
  lang === 'en'
    ? column('tooltip-en', width, title, text)
    : column('tooltip-en', width, title, text).replace(
        /<img .*>(?=<\/div>$)/,
        (shot) =>
          `<div class="over">${shot}<img class="tip" src="${img('tip-' + lang)}" style="width:${TIP.width}px;left:${TIP.x}px;top:${TIP.bottom}px"></div>`,
      );
const side = (shot, height, title, text) =>
  `<div class="side"><div><h1>${title}</h1><p>${text}</p></div><img height="${height}" src="${img(shot)}"></div>`;

/** The captions: [title, text] for each image, with the words of docs/STORE_LISTING*.md. */
const CAPTIONS = {
  en: [
    [
      'Muted parts play with sound again',
      'Green on the seek bar = sound restored. The counter shows how many muted parts were unmuted.',
    ],
    [
      'See where the sound comes from',
      'Hover a part of the seek bar for its time, its length and the source of its sound.',
    ],
    [
      'Hours of sound brought back',
      "All 1,818 muted segments of this 24-hour VOD are unmuted: 5 hours of sound. It's also saved on your computer, before Twitch deletes it.",
    ],
    [
      'Simple settings',
      'Turn each feature on or off, and choose the saved quality, the storage limit and how long saved audio is kept.',
    ],
    [
      'Auto-save your favorite channels',
      'New VODs are saved in the background right after the stream, even the ones you never open.',
    ],
  ],
  es: [
    [
      'Las partes silenciadas vuelven a sonar',
      'Verde en la barra de progreso = sonido recuperado. El contador muestra cuántas partes lo han recuperado.',
    ],
    [
      'Mira de dónde viene el sonido',
      'Pasa el cursor sobre una parte de la barra de progreso para ver su tiempo, su duración y el origen del sonido.',
    ],
    [
      'Horas de sonido recuperadas',
      'Los 1818 segmentos silenciados de este VOD de 24 horas han recuperado el sonido: 5 horas en total. También se guarda en tu ordenador, antes de que Twitch lo elimine.',
    ],
    [
      'Ajustes sencillos',
      'Activa o desactiva cada función y elige la calidad guardada, el límite de almacenamiento y cuánto tiempo se conserva el audio.',
    ],
    [
      'Autoguarda tus canales favoritos',
      'Los nuevos VOD se guardan en segundo plano justo después del directo, incluso los que nunca abres.',
    ],
  ],
  fr: [
    [
      'Les parties muettes retrouvent leur son',
      'Vert sur la barre de lecture = son rétabli. Le compteur indique combien de parties ont retrouvé leur son.',
    ],
    [
      "Voyez d'où vient le son",
      "Survolez une partie de la barre de lecture pour voir son moment, sa durée et d'où vient le son.",
    ],
    [
      'Des heures de son retrouvées',
      'Les 1\u202f818 segments muets de cette VOD de 24 heures ont retrouvé leur son\u00a0: 5 heures au total. Il est aussi sauvegardé sur votre ordinateur, avant que Twitch ne le supprime.',
    ],
    [
      'Des réglages simples',
      "Activez ou désactivez chaque fonction, et choisissez la qualité sauvegardée, la limite de stockage et la durée de conservation de l'audio.",
    ],
    [
      'Sauvegarde auto de vos chaînes préférées',
      "Les nouvelles VOD sont sauvegardées en arrière-plan juste après le stream, même celles que vous n'ouvrez jamais.",
    ],
  ],
  ru: [
    [
      'Заглушённые части снова со звуком',
      'Зелёный на полосе перемотки = звук возвращён. Счётчик показывает, скольким частям возвращён звук.',
    ],
    [
      'Видно, откуда взят звук',
      'Наведите курсор на часть полосы перемотки, чтобы узнать её время, длительность и источник звука.',
    ],
    [
      'Возвращены часы звука',
      'Всем 1818 заглушённым фрагментам этой 24-часовой записи возвращён звук: всего 5 часов. Он также сохраняется на вашем компьютере, пока Twitch его не удалил.',
    ],
    [
      'Простые настройки',
      'Включайте и выключайте каждую функцию, выбирайте качество сохранения, лимит хранилища и срок хранения звука.',
    ],
    [
      'Автосохранение любимых каналов',
      'Новые записи сохраняются в фоне сразу после стрима, даже те, которые вы не открываете.',
    ],
  ],
};

async function compose() {
  const b = await B.launch({
    extensions: [],
    context: { deviceScaleFactor: 1, viewport: { width: 1280, height: 800 } },
  });
  try {
    for (const lang of LANGS) {
      const dir = lang === 'en' ? ART : path.join(ART, lang);
      fs.mkdirSync(dir, { recursive: true });
      const make = async (n, name, layout, shot, size) => {
        const html = layout(shot, size, ...CAPTIONS[lang][n - 1]);
        await b.page.setContent(`<!doctype html><html lang="${lang}"><style>${CSS}</style>${html}`, {
          waitUntil: 'networkidle',
        });
        await b.page.evaluate(() => document.fonts.ready);
        const file = path.join(dir, `screenshot-${n}-${name}.png`);
        await b.page.screenshot({ path: file });
        console.log('  ' + path.relative(B.ROOT, file));
      };
      if (!menuOnly) {
        await make(1, 'seekbar', column, 'controls', W);
        await make(2, 'tooltip', tooltipShot, lang, W);
        await make(3, 'saved', side, 'panel-' + lang, 580);
      }
      await make(4, 'settings', side, 'menu-settings-' + lang, 640);
      await make(5, 'autosave', side, 'menu-auto-' + lang, 640);
    }
  } finally {
    await b.close();
  }
}

(async () => {
  fs.mkdirSync(RAW, { recursive: true });
  if (!menuOnly && !composeOnly && LANGS.some((l) => l !== 'en'))
    await player(process.argv.slice(2).find((a) => /^\d+$/.test(a)) || (await findVods()).recent.id);
  if (!composeOnly) await Promise.all(LANGS.map(menu));
  await compose();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
