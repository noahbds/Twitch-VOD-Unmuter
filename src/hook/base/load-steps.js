// What the player asked for to start and go on playing, for the diagnostic
// report: a black screen shows here as a step nobody answered, or one the
// extension answered late. Always noted (the log's debug lines need a switch),
// never in the console. No address is kept: they hold tokens.

/** How many playlist steps, and how many video files, are kept. */
const KEEP = { start: 14, file: 8 };
/** The last steps, oldest first. */
const steps = { start: [], file: [] };

/** Does nothing: for requests that aren't noted. */
const NO_STEP = { answered() {}, note() {}, given() {}, failed() {} };

/** What a request is for: { kind, what }, or null when it isn't about playing. `body`: a GQL request's. */
export function requestName(url, body) {
  const path = String(url || '').split(/[?#]/)[0];
  if (/^https:\/\/gql\.twitch\.tv\/gql$/.test(path))
    return /PlaybackAccessToken/i.test(body || '') ? { kind: 'start', what: 'access token' } : null;
  const file = path.slice(path.lastIndexOf('/') + 1);
  if (/\.m3u8$/.test(file)) {
    const vod = /\/vod\/(?:v\d+\/)?(\d+)\.m3u8$/.exec(path);
    if (vod) return { kind: 'start', what: `list of qualities of VOD ${vod[1]}` };
    if (/\/channel\/hls\//.test(path)) return { kind: 'start', what: 'list of qualities of a live stream' };
    const dir = path.split('/').slice(-2)[0];
    return { kind: 'start', what: `playlist${/^(chunked|audio_only|\d{3,4}p\d*)$/.test(dir) ? ' ' + dir : ''}` };
  }
  if (/\.(ts|mp4|m4s)$/.test(file))
    return { kind: 'file', what: /^[\w-]{1,20}\.\w+$/.test(file) ? `file ${file}` : 'a video file' };
  return null;
}

/**
 * Notes that the player asks for something (requestName's answer). Asked again
 * (a live playlist, every 2 s), it takes the earlier one's place.
 * - `answered(status)`: the server answered.
 * - `note(text)`: what the extension did with it.
 * - `given()`: the player got its answer. `failed(error)`: or none.
 */
export function startStep(name) {
  if (!name) return NO_STEP;
  const list = steps[name.kind];
  const before = list.findIndex((s) => s.what === name.what && s.givenAt);
  const times = before < 0 ? 1 : list.splice(before, 1)[0].times + 1;
  const step = { what: name.what, times, at: Date.now(), status: 0, answeredAt: 0, notes: [], givenAt: 0, error: '' };
  list.push(step);
  if (list.length > KEEP[name.kind]) list.shift();
  return {
    answered(status) {
      step.status = status;
      step.answeredAt = Date.now();
    },
    note(text) {
      step.notes.push(text);
    },
    given() {
      step.givenAt = Date.now();
    },
    failed(e) {
      step.error = e && e.name === 'AbortError' ? 'called off by the player' : `failed: ${(e && e.message) || e}`;
      step.givenAt = Date.now();
    },
  };
}

/** "5.8 s". */
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
/** One step, in words: "12:03:04 access token: 200 after 0.3 s; …; player answered after 0.4 s". */
function stepText(s, now) {
  const said = [];
  if (s.answeredAt) said.push(`${s.status} after ${seconds(s.answeredAt - s.at)}`);
  said.push(...s.notes);
  if (s.error) said.push(`${s.error} after ${seconds(s.givenAt - s.at)}`);
  else if (s.givenAt) said.push(`player answered after ${seconds(s.givenAt - s.at)}`);
  else said.push(`STILL WAITING after ${seconds(now - s.at)}${s.answeredAt ? ' (in the extension)' : ''}`);
  const again = s.times > 1 ? ` (asked ${s.times} times)` : '';
  return `${new Date(s.at).toISOString().slice(11, 19)} ${s.what}${again}: ${said.join('; ')}`;
}

/** The steps, as lines of the report, in the order they were asked. */
export function stepLines(now = Date.now()) {
  return [...steps.start, ...steps.file].sort((a, b) => a.at - b.at).map((s) => stepText(s, now));
}
