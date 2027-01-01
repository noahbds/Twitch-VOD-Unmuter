// Shared by the background and the extension's pages. The user can refuse the
// extension's sites, all or some: Firefox treats a Manifest V3 extension's host
// permissions as optional, Chrome has "Site access" in the extension's details.
// Without www.twitch.tv the extension doesn't run on Twitch at all, and
// can't even see its own Twitch tabs. So: check first, and ask.

/** The site it can't do without. */
const MAIN_ORIGIN = 'https://www.twitch.tv/*';
/** The Twitch sites it asks for. */
const TWITCH_ORIGINS = [MAIN_ORIGIN, 'https://m.twitch.tv/*', 'https://player.twitch.tv/*', 'https://gql.twitch.tv/*'];

/**
 * Whether the extension may run on Twitch. Only www.twitch.tv counts: Chrome can
 * allow that site alone, and the extension runs there then (issue 27: it was
 * called "not allowed"). A browser without the permissions API granted it at
 * install.
 */
export async function hasTwitchAccess(api) {
  try {
    return await api.permissions.contains({ origins: [MAIN_ORIGIN] });
  } catch (e) {
    return true;
  }
}

/** Asks for Twitch access. Only from a click: browsers require one. */
export async function askTwitchAccess(api) {
  try {
    return await api.permissions.request({ origins: TWITCH_ORIGINS });
  } catch (e) {
    return false;
  }
}
