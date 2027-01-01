// Page only. A VOD opened from a live page, without a page load: if Twitch plays
// it with the player it started for the stream, which the extension left alone
// (common/live-page.js), the VOD's muted parts can't be unmuted. The page is then
// loaded again, once: that player starts with the extension in it.

import { CHANNEL } from '../../common/messages.js';
import { isLivePage } from '../../common/live-page.js';
import { sleep } from '../../common/timing.js';
import { settings, TAB } from '../base/hook-state.js';
import { log } from '../base/hook-log.js';

/** How often the address is looked at. */
const LOOK_MS = 1000;
/** How long a player has to answer. */
const ANSWER_MS = 1500;
/** sessionStorage: the VOD the page was last loaded again for. Never twice in a row for one. */
const DONE_KEY = 'vod-unmuter-loaded-again';

/** Whether the extension answers from inside a player of this tab. */
async function playerAnswers() {
  const ch = new BroadcastChannel(CHANNEL);
  const id = Math.random().toString(36).slice(2);
  let yes = false;
  ch.addEventListener('message', ({ data: d }) => {
    if (d && d.type === 'diag-reply' && d.id === id && d.where === 'player' && d.tab === TAB) yes = true;
  });
  ch.postMessage({ type: 'diag-request', id });
  await sleep(ANSWER_MS);
  ch.close();
  return yes;
}

/** Looks at the address from now on. */
export function watchVodAfterLive() {
  if (location.hostname !== 'www.twitch.tv' || window !== window.top) return;
  let wasLive = isLivePage(location.href),
    asking = false;
  setInterval(async () => {
    if (isLivePage(location.href)) {
      wasLive = true;
      return;
    }
    const vod = /^\/videos\/(\d+)/.exec(location.pathname);
    const video = document.querySelector('video');
    if (!wasLive || asking || !vod || !settings.enabled || !video || video.readyState < 2) return;
    asking = true;
    const answered = await playerAnswers();
    asking = false;
    if (!location.pathname.startsWith(vod[0])) return;
    wasLive = false;
    if (answered || sessionStorage.getItem(DONE_KEY) === vod[1]) return;
    sessionStorage.setItem(DONE_KEY, vod[1]);
    log('info', `VOD ${vod[1]}: played by the player of the live page before it: page loaded again to unmute it`);
    location.reload();
  }, LOOK_MS);
}
