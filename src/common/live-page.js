// Pure: the Twitch pages whose player plays live streams, never a VOD.

/** Sections whose pages only show live streams (or none). */
const LIVE_SECTIONS = /^\/(directory|popout|embed|moderator)(\/|$)/;

/**
 * Whether the page at `href` can only play a live stream: a channel's page,
 * the home page, the directory, an embedded channel. There the extension has
 * nothing to do in the player, and leaves it alone (issue 27: streams stuck on
 * a black screen). False when unsure: a VOD's player needs the extension.
 */
export function isLivePage(href) {
  try {
    const { hostname, pathname, searchParams } = new URL(href);
    if (!/(^|\.)twitch\.tv$/.test(hostname)) return false;
    if (['video', 'vodID', 'collection'].some((k) => searchParams.get(k))) return false;
    if (/\/(videos?|v)\/v?\d+/.test(pathname)) return false;
    if (hostname === 'player.twitch.tv') return !!searchParams.get('channel');
    return LIVE_SECTIONS.test(pathname) || /^\/\w*\/?$/.test(pathname);
  } catch (e) {
    return false;
  }
}
