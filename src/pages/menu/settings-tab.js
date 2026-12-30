// Popup: the Settings tab.
import { DEFAULTS, SETTING_KEYS } from '../../common/settings-defaults.js';
import { canEncodeAac } from '../../common/aac-config.js';
import { t } from '../../common/translate.js';
import { $, api, askBackground } from '../page-parts/background-request.js';
import { reloadSaved } from './saved-audio-tab.js';

const NUMBERS = ['keepDays', 'maxStorageMB', 'deleteHeardAfter'];
const QUALITY_HELP = {
  original: t('Lossless, 1.1–2.4 MB per muted minute'),
  high: t('96 kbps, ≈ 0.75 MB per muted minute'),
  small: t('64 kbps, ≈ 0.5 MB per muted minute'),
};
const MODE_HELP = {
  whole: t('Every muted part, in the background'),
  unplayed: t('Parts behind you are deleted at once, even those you skipped: rewinding may be muted'),
};
const DOWNLOADS_HELP = {
  all: t('Every part Twitch still has, up to 10 MB each'),
  small: t('Uses much less data, but misses sound that only big video files still have: often nearly half'),
};
const HEARD_HELP = {
  never: t('Only the time and storage limits above delete it'),
  parts: t('Parts you skipped stay'),
  all: t("All of a VOD's audio, once you've played 90% of its saved parts"),
  end: t("All of a VOD's audio, even the parts you skipped"),
};

let settingsReady;
const settingsLoaded = new Promise((resolve) => {
  settingsReady = resolve;
});
/**
 * Shows the saved settings and saves each change. A changed number reloads
 * the saved list (old saves may be removed). A setting without a control here
 * (liveSave: auto-save/live-save-dev.js) is left alone.
 */
export async function loadSettings() {
  const settings = await api.storage.sync.get(DEFAULTS);
  for (const key of SETTING_KEYS) {
    const el = $(key);
    if (!el) continue;
    if (el.type === 'checkbox') el.checked = !!settings[key];
    else el.value = String(settings[key]);
    el.addEventListener('change', async () => {
      const value = el.type === 'checkbox' ? el.checked : NUMBERS.includes(key) ? Number(el.value) : el.value;
      await api.storage.sync.set({ [key]: value });
      if (el.hasAttribute('data-reload')) $('note').hidden = false;
      refreshDependents();
      if (NUMBERS.includes(key)) setTimeout(reloadSaved, 300);
      if (key === 'saveQuality' && value !== 'original')
        askBackground('compress', { quality: value }).then(reloadSaved);
    });
  }
  refreshDependents();
  settingsReady();
}

/**
 * No AAC encoder at all (neither WebCodecs nor the WebAssembly one, which
 * needs WebCodecs to decode AAC): High and Small can't be made there.
 */
let aac = true;
// High and Small can't be made here: use Original, and say why.
(async () => {
  aac = await canEncodeAac();
  await settingsLoaded;
  if (!aac) {
    for (const o of $('saveQuality').options) {
      if (o.value === 'original') continue;
      o.textContent += ' ' + t('(not in this browser)');
      o.disabled = true;
    }
    if ($('saveQuality').value !== 'original') {
      $('saveQuality').value = 'original';
      await api.storage.sync.set({ saveQuality: 'original' });
    }
  }
  refreshDependents();
})();

/** Greys out the settings that need "Save audio" when it's off. */
function refreshDependents() {
  const on = $('saveAudio').checked;
  document.querySelectorAll('[data-needs="saveAudio"]').forEach((row) => {
    row.classList.toggle('off', !on);
    row.querySelectorAll('select, input, button').forEach((s) => {
      s.disabled = !on;
    });
  });
  document.querySelectorAll('[data-off="saveAudio"]').forEach((x) => {
    x.hidden = on;
  });
  document.querySelectorAll('[data-only="saveAudio"]').forEach((x) => {
    x.hidden = !on;
  });
  $('autoDownloadsHelp').textContent = DOWNLOADS_HELP[$('autoDownloads').value];
  $('deleteHeardHelp').textContent = HEARD_HELP[$('deleteHeard').value];
  $('deleteHeardWait').hidden = $('deleteHeard').value === 'never';
  $('saveModeHelp').textContent = MODE_HELP[$('saveMode').value];
  $('saveQualityHelp').textContent = !aac
    ? t("Lossless (this browser can't compress), 1.1–2.4 MB per muted minute")
    : QUALITY_HELP[$('saveQuality').value];
}
