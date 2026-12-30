// Twitch helpers for the tests: public API (GQL), playlists, and picking
// suitable VODs. VODs age (Twitch deletes the originals within a day), so the
// tests don't hard-code them: they are found at run time and cached 1 hour
// in test/.cache/vods.json. Override with env VU_RECENT / VU_OLD / VU_CLEAN.
const fs = require('fs');
const path = require('path');

const CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko'; // Twitch's public web client id
const CACHE = path.join(__dirname, '..', '.cache', 'vods.json');
const CHANNELS = (
  'zackrawrr caseoh_ kaicenat hasanabi jynxzi xqc squeezie lirik summit1g sodapoppin tarik ludwig ' +
  'mizkif esfandtv jasontheween stableronaldo lacy plaqueboymax extraemily emiru shroud kamet0 zerator'
).split(' ');

async function gql(query, variables) {
  const r = await fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-ID': CLIENT_ID },
    body: JSON.stringify({ query, variables }),
  });
  if (!r.ok) throw new Error('GQL answered ' + r.status);
  return r.json();
}

async function playlist(vodId) {
  const tok = (
    await gql(
      'query($id: ID!) { videoPlaybackAccessToken(id: $id, params: {platform: "web", playerBackend: "mediaplayer", playerType: "site"}) { value signature } }',
      { id: vodId },
    )
  ).data.videoPlaybackAccessToken;
  const qs = `?sig=${tok.signature}&token=${encodeURIComponent(tok.value)}&allow_source=true&allow_audio_only=true`;
  let mr = await fetch(`https://usher.ttvnw.net/vod/v2/${vodId}.m3u8${qs}&supported_codecs=av1,h265,h264`);
  if (!mr.ok && mr.status !== 403) mr = await fetch(`https://usher.ttvnw.net/vod/${vodId}.m3u8${qs}`);
  if (!mr.ok) return { status: mr.status };
  const master = await mr.text();
  const media = master
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.startsWith('http') && !l.includes('/audio_only/'));
  const text = await fetch(media).then((r) => r.text());
  return { status: 200, master, media, text, muted: (text.match(/-muted\.(ts|mp4)/g) || []).length };
}

const endedHours = (v) => (Date.now() - new Date(v.createdAt) - v.lengthSeconds * 1000) / 36e5;

/** Does Twitch still have the sound of most of this VOD's muted parts? (6 of them asked.) */
async function stillThere(p) {
  const nums = [...p.text.matchAll(/^(\d+)-muted\.(ts|mp4)/gm)].map((m) => [m[1], m[2]]);
  const base = p.media.split('?')[0].replace(/[^/]+\/[^/]+$/, '');
  const dir = p.media.split('?')[0].split('/').slice(-2)[0];
  const some = Array.from({ length: 6 }, (_, i) => nums[Math.floor(((i + 0.5) * nums.length) / 6)]);
  const has = (url) =>
    fetch(url, { method: 'HEAD' })
      .then((r) => r.ok)
      .catch(() => false);
  const found = await Promise.all(
    some.map(async ([n, ext]) =>
      (
        await Promise.all(
          [`${dir}/${n}.${ext}`, `audio_only/${n}.ts`, `audio_only/${n}-unmuted.ts`].map((f) => has(base + f)),
        )
      ).some(Boolean),
    ),
  );
  return found.filter(Boolean).length >= 4;
}

// recent: ended < 10 h ago, ≥ 30 muted, the sound still on Twitch
// old:    ended > 3 days ago, ≥ 100 muted (originals gone)
// clean:  finished, nothing muted
async function findVods() {
  try {
    const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    if (Date.now() - c.at < 36e5 && c.vods && c.vods.recent) return applyEnv(c.vods);
  } catch (e) {
    /* no cache */
  }
  const vods = {};
  let fallbackRecent = null;
  for (const login of CHANNELS) {
    if (vods.recent && vods.old && vods.clean) break;
    const u = (
      await gql(
        'query($l: String!) { user(login: $l) { videos(first: 8, type: ARCHIVE) { edges { node { id createdAt lengthSeconds status } } } } }',
        { l: login },
      )
    ).data.user;
    for (const { node: v } of (u && u.videos.edges) || []) {
      if (v.status !== 'RECORDED') continue;
      const h = endedHours(v);
      const want = (!vods.recent && h < 14) || (!vods.old && h > 72) || !vods.clean;
      if (!want) continue;
      const p = await playlist(v.id);
      if (p.status !== 200) continue;
      if (!vods.recent && h < 10 && p.muted >= 30 && (await stillThere(p)))
        vods.recent = { id: v.id, channel: login, muted: p.muted, endedHours: +h.toFixed(1) };
      else if (!fallbackRecent && h < 14 && p.muted >= 8)
        fallbackRecent = { id: v.id, channel: login, muted: p.muted, endedHours: +h.toFixed(1) };
      else if (!vods.old && h > 72 && p.muted >= 100)
        vods.old = { id: v.id, channel: login, muted: p.muted, endedHours: +h.toFixed(1) };
      else if (!vods.clean && p.muted === 0)
        vods.clean = { id: v.id, channel: login, muted: 0, endedHours: +h.toFixed(1) };
    }
  }
  // None of these channels: any that is live now and has streamed today.
  for (const cursor of vods.recent ? [] : [null, 1, 2, 3]) {
    if (vods.recent) break;
    findVods.after = cursor ? findVods.after : null;
    const page = (
      await gql(
        'query($a: Cursor) { streams(first: 30, after: $a) { edges { cursor node { broadcaster { login videos(first: 3, type: ARCHIVE) { edges { node { id createdAt lengthSeconds status } } } } } } } }',
        { a: findVods.after },
      )
    ).data.streams?.edges;
    // Twitch sometimes answers with no list at all: asked again at the next turn.
    if (!page) continue;
    if (!page.length) break;
    findVods.after = page[page.length - 1].cursor;
    const list = page.flatMap(({ node }) =>
      node.broadcaster.videos.edges.map((e) => ({ v: e.node, login: node.broadcaster.login })),
    );
    for (const { v, login } of list) {
      if (vods.recent || v.status !== 'RECORDED' || endedHours(v) > 14) continue;
      const p = await playlist(v.id);
      if (p.status === 200 && p.muted >= 30 && (await stillThere(p)))
        vods.recent = { id: v.id, channel: login, muted: p.muted, endedHours: +endedHours(v).toFixed(1) };
    }
  }
  if (!vods.recent && fallbackRecent) vods.recent = fallbackRecent;
  fs.mkdirSync(path.dirname(CACHE), { recursive: true });
  fs.writeFileSync(CACHE, JSON.stringify({ at: Date.now(), vods }, null, 1));
  return applyEnv(vods);
}
/**
 * Channels live now, for live saving: [{ login, vodId, hours, container }],
 * whose recording can be read without an account and has an audio-only file.
 * `hours`: [least, most] since the stream began. The most watched first, as
 * far as Twitch lets the list be read without an account.
 */
async function findLive(want, { hours = [0.3, 2], container, pages = 8 } = {}) {
  const out = [];
  let after = null;
  for (let i = 0; i < pages && out.length < want; i++) {
    const list = (
      await gql(
        'query($a: Cursor) { streams(first: 30, after: $a) { edges { cursor node { createdAt broadcaster { login videos(first: 1, type: ARCHIVE) { edges { node { id status createdAt } } } } } } } }',
        { a: after },
      )
    ).data?.streams?.edges;
    if (!list || !list.length) break;
    after = list[list.length - 1].cursor;
    const found = await Promise.all(
      list.map(async ({ node }) => {
        const v = (node.broadcaster.videos.edges[0] || {}).node;
        const h = v && (Date.now() - new Date(v.createdAt)) / 36e5;
        if (!v || v.status !== 'RECORDING' || h < hours[0] || h > hours[1]) return null;
        const p = await playlist(v.id).catch(() => ({}));
        if (p.status !== 200 || !/\/audio_only\//.test(p.master)) return null;
        const audio = p.master.split('\n').find((l) => l.includes('/audio_only/'));
        const text = await fetch(audio.trim()).then((r) => r.text());
        return {
          login: node.broadcaster.login,
          vodId: v.id,
          hours: +h.toFixed(1),
          container: /\.mp4/.test(text) ? 'mp4' : 'ts',
        };
      }),
    );
    out.push(...found.filter((x) => x && (!container || x.container === container)));
  }
  return out.slice(0, want);
}
function applyEnv(v) {
  if (process.env.VU_RECENT) v.recent = { id: process.env.VU_RECENT };
  if (process.env.VU_OLD) v.old = { id: process.env.VU_OLD };
  if (process.env.VU_CLEAN) v.clean = { id: process.env.VU_CLEAN };
  return v;
}

module.exports = { CLIENT_ID, gql, playlist, findVods, findLive, endedHours };
