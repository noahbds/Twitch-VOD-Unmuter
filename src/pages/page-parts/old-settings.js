// The menu and the welcome page: offers the settings of an earlier install,
// found on twitch.tv (common/settings-copy.js), back.
import { cleanCopy, hadAutoSave } from '../../common/settings-copy.js';
import { VU_AUTO_CHECK_NOW } from '../../common/messages.js';
import { listed } from '../../common/format.js';
import { t, tn } from '../../common/translate.js';

/** What the offer says: the settings, and what auto-save had. */
function describe(old) {
  const n = old.autoChannels.length;
  const auto = [
    n ? tn(n, '{n} channel', '{n} channels') : '',
    old.settings.autoFollowed ? t('the channels you follow') : '',
  ].filter(Boolean);
  return (
    ' ' +
    (hadAutoSave(old)
      ? t('Auto-save was on for {what}.', { what: listed(auto) })
      : t('They are different from the ones in use now.'))
  );
}

/**
 * Shows the offer in `box` (its text in `text`) while there is one.
 * Restoring keeps the channels added since. `onRestored`: they are in use.
 */
export function offerOldSettings({ api, box, text, restore, dismiss, onRestored }) {
  const show = async () => {
    const { oldSettings } = await api.storage.local.get({ oldSettings: null });
    box.hidden = !oldSettings;
    if (oldSettings) text.textContent = describe(cleanCopy(oldSettings));
  };
  restore.addEventListener('click', async () => {
    const { oldSettings } = await api.storage.local.get({ oldSettings: null });
    if (!oldSettings) return;
    const old = cleanCopy(oldSettings);
    const { autoChannels } = await api.storage.sync.get({ autoChannels: [] });
    await api.storage.sync.set(
      Object.assign({}, old.settings, { autoChannels: [...new Set(autoChannels.concat(old.autoChannels))] }),
    );
    await api.storage.local.set({ oldSettings: false });
    api.runtime.sendMessage({ vu: VU_AUTO_CHECK_NOW }).catch(() => {});
    if (onRestored) onRestored();
  });
  dismiss.addEventListener('click', () => api.storage.local.set({ oldSettings: false }));
  api.storage.onChanged.addListener((changes) => {
    if (changes.oldSettings) show();
  });
  show();
}
