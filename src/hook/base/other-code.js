// Which browser functions the extension changes were also changed by other
// code (an ad blocker, another Twitch extension, Twitch itself), for the
// diagnostic report. Loads before the extension changes any.

import { scope } from '../../common/global-scope.js';

const NAMES = ['fetch', 'Worker', 'Blob'];

/** Whether `f` is the browser's own. */
const isNative = (f) => {
  try {
    return /\[native code\]\s*\}\s*$/.test(Function.prototype.toString.call(f));
  } catch (e) {
    return true;
  }
};
/** Those already changed when the extension started. */
const before = NAMES.filter((n) => scope[n] && !isNative(scope[n]));
/** The extension's own versions. */
const ours = {};

/** The extension just put its own version of these in place. */
export function noteOurs(...names) {
  for (const n of names) ours[n] = scope[n];
}

/** Changed by other code: { before: names, after: names }. */
export const changedByOthers = () => ({
  before,
  after: Object.keys(ours).filter((n) => scope[n] !== ours[n]),
});
