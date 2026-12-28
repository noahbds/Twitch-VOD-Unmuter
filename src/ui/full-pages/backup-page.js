// UI (page MAIN world, in ui.js): the full-page backup and restore at https://www.twitch.tv/robots.txt#vod-unmuter-backup.

import { settings } from '../ui-state.js';
import { PAGE_APPLY_BACKUP_SETTINGS, postToBridge } from '../../common/messages.js';
import { mb } from '../../common/format.js';
import { h } from '../../common/dom.js';
import { dateLocale, languageUsed, t, tn } from '../../common/translate.js';
import { shownError } from '../../common/stored-errors.js';
import { isOwnPage } from './own-page.js';

/** Whether this is the backup page. */
export const isBackupPage = (loc) => isOwnPage('#vod-unmuter-backup', loc);

/**
 * Draws the page: an export box, then an import box. Restoring settings is
 * off until asked: a file from someone else would replace your settings (how
 *   long saves are kept, the storage limit…).
 */
export async function renderBackupPage() {
  const store = window.__vodUnmuterStore;
  const css = h(
    'style',
    null,
    `
    html, body { margin: 0; background: #0e0e10; color: #efeff1; font: 15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
    main { max-width: 640px; margin: 0 auto; padding: 32px 16px 64px; }
    h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 32px 0 8px; }
    p { margin: 6px 0; } .muted { color: #adadb8; } .bad { color: #f87171; } .ok { color: #22c55e; }
    .card { background: #18181b; border: 1px solid #2f2f35; border-radius: 8px; padding: 16px; }
    label.vod { display: flex; gap: 10px; align-items: flex-start; padding: 6px 0; border-bottom: 1px solid #26262c; }
    label.vod:last-of-type { border-bottom: 0; } label.vod small { display: block; color: #adadb8; }
    button { background: #9146ff; color: #fff; border: 0; border-radius: 6px; padding: 8px 14px; font: inherit; font-weight: 600; cursor: pointer; }
    button:disabled { opacity: .5; cursor: default; } button.quiet { background: #2f2f35; padding: 5px 10px; font-size: 13px; }
    .actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; align-items: center; }
    .pick-bar { display: flex; gap: 6px; margin-bottom: 8px; }
    input[type=file] { color: #adadb8; max-width: 100%; }
  `,
  );
  const dayText = (time) =>
    time ? new Date(time).toLocaleDateString(dateLocale(), { month: 'short', day: 'numeric', year: 'numeric' }) : '?';
  const main = h('main');
  document.documentElement.replaceChildren(
    h('head', null, h('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1' }), css),
    h('body', null, main),
  );
  document.documentElement.lang = languageUsed();
  document.title = t('Back up saved audio') + ' · Twitch VOD Unmuter';

  main.append(
    h('h1', null, t('Back up saved audio')),
    h(
      'p',
      { class: 'muted' },
      t(
        'Saved audio is kept only in this browser. Download a backup file to keep it safe, or to move it to another browser or computer and import it there.',
      ),
    ),
  );
  if (!store || !store.exportSaved) {
    main.append(h('p', { class: 'bad' }, t('The extension is not running on this page. Reload it and try again.')));
    return;
  }

  const exportBox = h('div', { class: 'card' });
  main.append(h('h2', null, t('Export')), exportBox);
  const exportStatus = h('span', { class: 'muted' });
  /** Draws the box. "&vod=<folder>" in the address, once or more: opened from the menu's Export, only those are ticked. */
  async function drawExport() {
    exportBox.replaceChildren();
    const vods = (await store.list()).sort((a, b) => b.savedAt - a.savedAt);
    const only = [...location.hash.matchAll(/[&?]vod=([^&]+)/g)].map((m) => decodeURIComponent(m[1]));
    let includeCfg = !only.length;
    const cfgBtn = h(
      'button',
      {
        type: 'button',
        class: 'quiet',
        'aria-pressed': String(includeCfg),
        onclick: () => {
          includeCfg = !includeCfg;
          cfgBtn.setAttribute('aria-pressed', String(includeCfg));
          cfgBtn.textContent = (includeCfg ? '✓ ' : '+ ') + t('Include settings & auto-save channels');
        },
      },
      (includeCfg ? '✓ ' : '+ ') + t('Include settings & auto-save channels'),
    );
    if (!vods.length) {
      exportBox.append(
        h(
          'p',
          { class: 'muted' },
          t('No saved VOD audio yet. You can still export your settings and auto-save channels.'),
        ),
      );
    }
    const boxes = [];
    if (vods.length > 1) {
      const setAll = (checked) => () => {
        for (const b of boxes) b.checked = checked;
      };
      exportBox.append(
        h(
          'div',
          { class: 'pick-bar' },
          h('button', { type: 'button', class: 'quiet', onclick: setAll(true) }, t('Select all')),
          h('button', { type: 'button', class: 'quiet', onclick: setAll(false) }, t('Select none')),
          cfgBtn,
        ),
      );
    }
    for (const v of vods) {
      const cb = h('input', { type: 'checkbox', 'data-vod': v.vod });
      cb.checked = !only.length || only.includes(v.vod);
      boxes.push(cb);
      exportBox.append(
        h(
          'label',
          { class: 'vod' },
          cb,
          h(
            'span',
            null,
            h('b', null, v.channel || t('Unknown channel')),
            ' · ' + t('streamed {date}', { date: dayText(v.streamedAt) }),
            v.pinned ? ' · 📌' : '',
            v.title ? ` · ${v.title}` : '',
            h('small', null, `${tn(v.segments, '{n} segment', '{n} segments')} · ${mb(v.bytes)}`),
          ),
        ),
      );
    }
    if (vods.length <= 1)
      exportBox.append(h('div', { class: 'pick-bar', style: 'margin-top:8px;margin-bottom:0' }, cfgBtn));
    const compressBtn =
      vods.length && store.compressSaved && typeof AudioEncoder === 'function'
        ? h(
            'button',
            {
              type: 'button',
              class: 'quiet',
              onclick: async () => {
                const picked = boxes.filter((b) => b.checked).map((b) => b.getAttribute('data-vod'));
                const targetQuality = settings.saveQuality === 'original' ? 'high' : settings.saveQuality;
                compressBtn.disabled = true;
                exportStatus.textContent = t('Compressing lossless saves…');
                try {
                  const res = await store.compressSaved(picked.length ? picked : null, targetQuality, (done, total) => {
                    exportStatus.textContent = t('Compressing… {done} / {total}', { done, total });
                  });
                  exportStatus.textContent = res.changed
                    ? tn(
                        res.changed,
                        'Compressed {n} segment, freed {size}.',
                        'Compressed {n} segments, freed {size}.',
                        { size: mb(res.freed) },
                      )
                    : t('Already compressed (nothing smaller to make).');
                  await drawExport();
                } catch (e) {
                  exportStatus.textContent = t('Compression failed: {why}', { why: (e && e.message) || e });
                }
                compressBtn.disabled = false;
              },
            },
            t('Compress lossless saves'),
          )
        : null;
    const button = h(
      'button',
      {
        onclick: async () => {
          const picked = boxes.filter((b) => b.checked).map((b) => b.getAttribute('data-vod'));
          if (!picked.length && !includeCfg) {
            exportStatus.textContent = t('Pick at least one VOD or include settings.');
            return;
          }
          button.disabled = true;
          exportStatus.textContent = t('Preparing the file…');
          try {
            let extra = null;
            if (includeCfg) {
              const copy = Object.assign({}, settings);
              const autoChannels = Array.isArray(copy.autoChannels) ? copy.autoChannels : [];
              delete copy.autoChannels;
              delete copy.version;
              extra = { settings: copy, autoChannels };
            }
            const out = await store.exportSaved(picked, extra);
            const a = h('a', {
              href: URL.createObjectURL(out.blob),
              download: `vod-unmuter-backup-${new Date().toISOString().slice(0, 10)}.vodunmuter`,
            });
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 60000);
            exportStatus.textContent =
              t('Downloaded: {what}', {
                what: [
                  tn(out.vods, '{n} VOD', '{n} VODs'),
                  tn(out.segments, '{n} segment', '{n} segments'),
                  mb(out.bytes),
                ].join(', '),
              }) + (extra ? ` (+ ${t('settings')}).` : '.');
          } catch (e) {
            exportStatus.textContent = t('Export failed: {why}', { why: shownError((e && e.message) || e) });
          }
          button.disabled = false;
        },
      },
      t('Download backup'),
    );
    exportBox.append(h('div', { class: 'actions' }, button, compressBtn, exportStatus));
  }

  const file = h('input', { type: 'file', accept: '.vodunmuter' });
  const importInfo = h('p', { class: 'muted' }, t('Pick a .vodunmuter file made by Export.'));
  let restoreCfg = false;
  let restoreCfgLabel = t('Also restore settings');
  const restoreConfigBtn = h(
    'button',
    {
      type: 'button',
      class: 'quiet',
      hidden: '',
      'aria-pressed': 'false',
      onclick: () => {
        restoreCfg = !restoreCfg;
        restoreConfigBtn.setAttribute('aria-pressed', String(restoreCfg));
        restoreConfigBtn.textContent = (restoreCfg ? '✓ ' : '+ ') + restoreCfgLabel;
      },
    },
    '',
  );
  let loadedHead = null;
  const importButton = h('button', { disabled: '' }, t('Import'));
  const importStatus = h('span', { class: 'muted' });
  main.append(
    h('h2', null, t('Import')),
    h(
      'div',
      { class: 'card' },
      file,
      importInfo,
      restoreConfigBtn,
      h(
        'p',
        { class: 'muted' },
        t(
          'Segments already saved in this browser are kept as they are. For the "Keep for" setting, imported VODs count as saved today.',
        ),
      ),
      h('div', { class: 'actions' }, importButton, importStatus),
    ),
  );
  file.addEventListener('change', async () => {
    importButton.disabled = true;
    importStatus.textContent = '';
    importInfo.className = 'muted';
    restoreConfigBtn.hidden = true;
    restoreCfg = false;
    loadedHead = null;
    const f = file.files && file.files[0];
    if (!f) return;
    try {
      const { head } = await store.readBackupHeader(f);
      loadedHead = head;
      const names = [...new Set(head.vods.map((v) => v.channel || t('unknown')))].join(', ');
      const hasCfg = !!(head.settings || (Array.isArray(head.autoChannels) && head.autoChannels.length));
      importInfo.textContent =
        [
          ...(head.vods.length
            ? [
                `${tn(head.vods.length, '{n} VOD', '{n} VODs')} (${names})`,
                tn(head.audio.length, '{n} segment', '{n} segments'),
              ]
            : [t('No VOD audio')]),
          mb(f.size),
        ].join(', ') +
        '. ' +
        t('Exported {date}.', { date: dayText(head.exported) });
      if (hasCfg) {
        const chCount = Array.isArray(head.autoChannels) ? head.autoChannels.length : 0;
        restoreCfgLabel = chCount
          ? tn(
              chCount,
              'Also restore settings and {n} auto-save channel',
              'Also restore settings and {n} auto-save channels',
            )
          : t('Also restore settings');
        restoreCfg = false;
        restoreConfigBtn.setAttribute('aria-pressed', 'false');
        restoreConfigBtn.textContent = '+ ' + restoreCfgLabel;
        restoreConfigBtn.hidden = false;
      }
      importButton.disabled = false;
    } catch (e) {
      importInfo.className = 'bad';
      importInfo.textContent = shownError((e && e.message) || e);
    }
  });
  importButton.addEventListener('click', async () => {
    const f = file.files && file.files[0];
    if (!f) return;
    importButton.disabled = true;
    file.disabled = true;
    try {
      const out = await store.importSaved(f, (done, total) => {
        importStatus.textContent = t('Importing… {done} / {total}', { done, total });
      });
      const appliedCfg = !!(loadedHead && !restoreConfigBtn.hidden && restoreCfg);
      if (appliedCfg) {
        postToBridge(window, PAGE_APPLY_BACKUP_SETTINGS, {
          settings: loadedHead.settings || null,
          autoChannels: loadedHead.autoChannels || null,
        });
      }
      importStatus.className = out.storageFull ? 'bad' : 'ok';
      importStatus.textContent =
        t('Imported: {what}.', {
          what: [
            tn(out.added, '{n} segment', '{n} segments') + ` (${mb(out.bytes)})`,
            tn(out.vods, '{n} VOD', '{n} VODs'),
            out.skipped && tn(out.skipped, '{n} segment was already here', '{n} segments were already here'),
          ]
            .filter(Boolean)
            .join(', '),
        }) +
        ' ' +
        (appliedCfg ? t('Settings restored.') + ' ' : '') +
        (out.storageFull
          ? t('Stopped early: browser storage for twitch.tv is full.')
          : t('Open VODs pick it up right away.'));
      drawExport();
    } catch (e) {
      importStatus.className = 'bad';
      importStatus.textContent = t('Import failed: {why}', { why: shownError((e && e.message) || e) });
    }
    file.disabled = false;
  });

  await drawExport();
}
