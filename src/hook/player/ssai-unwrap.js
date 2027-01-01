// The VOD's direct playlist instead of Twitch's SSAI one (playlists.js
// calls these from its fetch hook).

import { scope } from '../../common/global-scope.js';
import { realFetch } from '../base/hook-state.js';
import { timeLimit } from '../base/timed-fetch.js';
import { log } from '../base/hook-log.js';
import { askPlaybackToken } from '../../common/twitch-vod-access.js';
import { bestToken, ssaiOn, viewerAuth } from './ssai-token.js';

/**
 * Twitch's VOD SSAI experiment ("vod_ssai_options.enabled") routes the player
 * through elastic-weaver (/v1/vod/<token>.m3u8) with opaque /v1/segment/*.mp4
 * URLs that hide "-muted" filenames and serve only a 3-segment sliding window.
 * Requesting the token without Device-ID and with platform "_" returns the
 * direct CloudFront VOD playlist instead, preserving login/sub access.
 */
export const GQL_RE = /^https:\/\/gql\.twitch\.tv\/gql(\?|$)/;
/**
 * Longest the player waits for a playlist without ads, each time one is asked
 * for. Then it gets Twitch's own answer: the VOD starts, its muted parts may
 * stay muted. Without a limit, a request nobody answered left the player on a
 * black screen. An object: the tests shorten it.
 */
export const bypassLimit = { ms: 4000 };
/** A VOD's master playlist address, with its id. */
const VOD_MASTER_RE = /\/vod\/(?:v\d+\/)?(\d+)\.m3u8/;

/** Whether a GQL answer gives a VOD token that asks for SSAI. */
function hasVodSsai(bodyText) {
  if (!bodyText || !bodyText.includes('vod_ssai_options')) return false;
  try {
    const parsed = JSON.parse(bodyText);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    return items.some((item) => {
      const val = item && item.data && item.data.videoPlaybackAccessToken && item.data.videoPlaybackAccessToken.value;
      return typeof val === 'string' && ssaiOn(val);
    });
  } catch (e) {
    return false;
  }
}

/** A GQL request's body with its VOD token requests asking for platform "_" (no SSAI); unchanged if it has none. */
function stripSsaiFromGqlBody(rawReqBody) {
  const parsed = JSON.parse(rawReqBody);
  const items = Array.isArray(parsed) ? parsed : [parsed];
  let touched = false;
  for (const op of items) {
    if (!op || typeof op !== 'object') continue;
    const isVodOp =
      (op.variables && (op.variables.isVod || op.variables.vodID)) ||
      (typeof op.operationName === 'string' && op.operationName.includes('PlaybackAccessToken')) ||
      (typeof op.query === 'string' && op.query.includes('videoPlaybackAccessToken'));
    if (!isVodOp) continue;
    if (op.variables && typeof op.variables === 'object' && 'platform' in op.variables) {
      op.variables.platform = '_';
      touched = true;
    }
    if (typeof op.query === 'string' && /platform\s*:\s*"web"/.test(op.query)) {
      op.query = op.query.replace(/platform\s*:\s*"web"/g, 'platform: "_"');
      touched = true;
    }
  }
  return touched ? JSON.stringify(parsed) : rawReqBody;
}

/** The answer with a VOD's token: when it has ads put in by Twitch's servers, asks for one without. Else, or if that fails, as it was. `note`: told how it went, for the diagnostic report. */
export async function maybeStripVodSsai(input, init, url, res, rawReqBody, note = () => {}) {
  if (!res.ok || !rawReqBody || !/(?:videoPlaybackAccessToken|PlaybackAccessToken)/.test(rawReqBody)) return res;
  let limit = null;
  try {
    const text = await res.clone().text();
    if (!hasVodSsai(text)) return res;
    const headers = new Headers((init && init.headers) || (input && input.headers) || undefined);
    headers.delete('device-id');
    headers.delete('x-device-id');
    const nextInit = {
      method: 'POST',
      headers,
      body: stripSsaiFromGqlBody(rawReqBody),
    };
    const credentials = (init && init.credentials) || (input && input.credentials);
    if (credentials) nextInit.credentials = credentials;
    limit = timeLimit(bypassLimit.ms, (init && init.signal) || (input && input.signal));
    nextInit.signal = limit.signal;
    const r2 = await limit.race(realFetch.call(scope, url, nextInit));
    if (r2.ok) {
      const t2 = await limit.race(r2.clone().text());
      if (t2.includes('videoPlaybackAccessToken') && !hasVodSsai(t2)) {
        log('info', 'VOD access token: switched from Twitch SSAI to the direct VOD playlist');
        note('with ads, replaced by one without');
        return r2;
      }
    }
    note(`with ads, kept: asked for one without, ${r2.ok ? 'not given' : `refused (${r2.status})`}`);
  } catch (e) {
    note(`with ads, kept: asked for one without, ${(e && e.message) || e}`);
  } finally {
    if (limit) limit.done();
  }
  return res;
}

/**
 * The direct playlist for an SSAI master playlist, or null (then Twitch's
 * answer is used). The token is asked with the viewer's login when there is
 * one: anonymous tokens stop at 1080p (ssai-token.js). `note`: as above.
 */
export async function maybeUnwrapWeaverMaster(playlistUrl, text, init, note = () => {}) {
  const idMatch = String(playlistUrl || '').match(VOD_MASTER_RE);
  if (!idMatch || !/\/v\d+\/vod\//.test(text)) return null;
  const limit = timeLimit(bypassLimit.ms, init && init.signal);
  try {
    const askToken = async (auth) => {
      const r = await askPlaybackToken(idMatch[1], '_', {
        token: auth || undefined,
        fetchImpl: (u, o) => realFetch.call(scope, u, Object.assign({}, o, { signal: limit.signal })),
      });
      if (!r.ok) return { status: r.status, tok: null };
      const j = await r.json().catch(() => null);
      return { status: r.status, tok: (j && j.data && j.data.videoPlaybackAccessToken) || null };
    };
    const got = await limit.race(bestToken(askToken, viewerAuth()));
    const tok = got.tok;
    if ((got.status && got.status !== 200) || !tok || !tok.value || !tok.signature) {
      note(`with ads, kept: no token for one without (${got.status || 'no status'})`);
      return null;
    }
    const u2 = new URL(playlistUrl);
    u2.searchParams.set('sig', tok.signature);
    u2.searchParams.set('token', tok.value);
    const r2 = await limit.race(realFetch.call(scope, u2.href, { signal: limit.signal }));
    if (!r2.ok) {
      note(`with ads, kept: the one without was refused (${r2.status})`);
      return null;
    }
    const t2 = await limit.race(r2.clone().text());
    if (t2.includes('#EXT-X-STREAM-INF') && !/\/v\d+\/vod\//.test(t2)) {
      log('info', `VOD ${idMatch[1]}: switched master playlist from Twitch SSAI to the direct VOD playlist`);
      note('with ads, replaced by the one without');
      return { res: r2, text: t2, url: r2.url || u2.href };
    }
    note('with ads, kept: the other one had ads too');
  } catch (e) {
    note(`with ads, kept: ${(e && e.message) || e}`);
  } finally {
    limit.done();
  }
  return null;
}
