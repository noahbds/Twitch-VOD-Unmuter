// UI (page MAIN world, in ui.js): the browser's own language. The page only
// knows the languages the browser gives to sites, often another one, so
// bridge.js sends it with the settings.
import { useLanguages } from '../common/translate.js';
import { fromBridge } from '../common/messages.js';
import { ui } from './ui-state.js';

/** Follows the language bridge.js sends. Resolved once it is known, or after a second without word. */
export const followLanguage = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 1000);
    window.addEventListener('message', (ev) => {
      if (!fromBridge(ev, window) || !Array.isArray(ev.data.languages)) return;
      useLanguages(ev.data.languages);
      ui.version++;
      resolve();
    });
  });
