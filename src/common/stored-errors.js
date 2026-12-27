// Library: what auto-save and the page say went wrong, in the viewer's
// language. These messages are kept and logged in English, and other code
// looks for words in them: they are only translated when shown.
import { isTranslated, translated, t } from './translate.js';

/** Marks an English text that is written elsewhere (tools/build/texts.mjs checks that it still is). */
const stored = (english) => english;
/** Every message there is a translation for. Any other (a browser's own error) is shown as it is. */
export const STORED = [
  stored('subscriber-only: TwitchNoSub is installed but could not open this VOD'),
  stored(
    "subscriber-only: TwitchNoSub is installed, but its version for Chrome loads its code from the web, which auto-save won't run: its newer code (github.com/besuper/TwitchNoSub) works",
  ),
  stored('subscriber-only: log in to Twitch with an account subscribed to this channel, or install TwitchNoSub'),
  stored('Twitch did not give access to this VOD'),
  stored('no video in this VOD'),
  stored('channel not found'),
  stored('the Twitch tab did not answer'),
  stored("Twitch asked for a check this page can't give: open any twitch.tv page, then try again"),
  stored('not logged in to Twitch'),
  stored("The extension isn't allowed on twitch.tv: click Allow at the top of this menu"),
  stored('Reload your Twitch tab: it was open before the extension was updated'),
  stored('Waiting for a Twitch tab to be open'),
  stored('Could not reach the Twitch tab'),
  stored('No VOD to save.'),
  stored('Turn on "Save audio for later" in Settings first.'),
  stored('Twitch has no such VOD: it may be deleted.'),
  stored('This is not a VOD Unmuter backup file.'),
  stored('This backup file is damaged or incomplete.'),
  stored('This backup was made by a newer version of the extension, or is damaged.'),
  stored('The backup file is damaged.'),
  stored('The backup file is incomplete.'),
  stored('Saved audio is not available on this page.'),
  stored('"Restore muted audio" is turned off'),
  stored('browser storage (IndexedDB) is blocked here, e.g. a private window: nothing can be saved'),
  stored('browser storage for twitch.tv is full: saving stopped'),
  stored("the extension isn't running inside Twitch's player on this page"),
  stored('embedded player or mobile site: Twitch only gives the original sound to www.twitch.tv'),
  stored("this browser can't compress saved audio (no AAC encoder): saves stay lossless"),
];

/** An English message in the viewer's language, when there is a translation. */
export function shownError(message) {
  const text = String(message || '');
  if (isTranslated(text)) return translated(text);
  const code = /^Twitch answered (\d+)(.*)$/.exec(text);
  if (code) return t('Twitch answered {code}', { code: code[1] }) + code[2];
  const late = /^Twitch didn't answer \((.*)\)\. Try again in a moment\.$/.exec(text);
  if (late) return t("Twitch didn't answer ({why}). Try again in a moment.", { why: shownError(late[1]) });
  const where = /^(.+) (\([^()]*\))$/.exec(text);
  return where && isTranslated(where[1]) ? `${translated(where[1])} ${where[2]}` : text;
}
