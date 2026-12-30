// Dev version. Pure: what went wrong while saving sound during streams
// (docs/IDEAS.md, 21). Same form as the other rules (rules.js).
import { dueAt, liveStreams, marginText, stretchText } from '../live.js';
import { plural, span } from './words.js';

/** Where a stream's problem is in the Trace tab. */
const at = (s) => ({ stages: ['live'], words: String(s.vodId) });
/** One problem per stream for which `say` gives { level, at, text }. */
const each = (d, say) =>
  liveStreams(d)
    .map((s) => {
      const f = say(s);
      return f && Object.assign({ filter: at(s) }, f, { text: `${s.channel} (VOD ${s.vodId}): ${f.text}` });
    })
    .filter(Boolean);

export const LIVE_RULES = [
  {
    id: 'live-late',
    title: 'The muting came before the last catch-up',
    about: 'Saving during the stream: the end of the stream was not stored yet when Twitch muted the VOD.',
    find: (d) =>
      each(d, (s) =>
        s.margin && s.margin.most < 0
          ? { level: 2, at: s.mutedAt, text: `the last part was stored ${marginText(s.margin)}` }
          : s.mutedAt && !s.safeAt && s.stopped === null
            ? { level: 2, at: s.mutedAt, text: 'muted, and the last catch-up is not done yet' }
            : null,
      ),
  },
  {
    id: 'live-message',
    title: "Twitch's message of the end didn't come, or came late",
    about: "Saving during the stream: the end was then only seen by a look at Twitch's API, every 30 seconds.",
    find: (d) =>
      each(d, (s) =>
        s.noMessage && s.stopped === null
          ? {
              level: s.connected ? 2 : 1,
              at: s.endSeenAt,
              text: s.connected ? 'connected, but none came' : 'not connected',
            }
          : s.messageAt && s.endSeenAt && s.messageAt > s.endSeenAt
            ? { level: 1, at: s.messageAt, text: `${span(s.messageAt - s.endSeenAt)} after the API` }
            : null,
      ),
  },
  {
    id: 'live-lost',
    title: 'Muted parts are in neither place',
    about: 'Saving during the stream: not stored here, and Twitch has no file of them any more.',
    find: (d) =>
      each(d, (s) =>
        s.compare && s.compare.lost
          ? {
              level: 3,
              at: s.compare.at,
              text: `about ${s.compare.lostAll} of ${plural(s.compare.muted, 'muted part')} (missing here: ${stretchText(s.compare.missingParts)})`,
            }
          : null,
      ),
  },
  {
    id: 'live-gap',
    title: 'Parts of a followed stream are missing',
    about: "Saving during the stream: parts in Twitch's list that could not be stored by the last catch-up.",
    find: (d) =>
      each(d, (s) =>
        s.absent
          ? {
              level: s.final ? 2 : 1,
              at: s.lastAt,
              text: `${s.absent} of ${plural(s.there, 'part')}: ${stretchText(s.absentParts)}`,
            }
          : null,
      ),
  },
  {
    id: 'live-skipped',
    title: 'A catch-up could not be done',
    about:
      'Saving during the stream: no Twitch tab, a tab still busy, or the computer asleep. Lost only if the stream ends meanwhile.',
    find: (d) =>
      each(d, (s) => {
        const why = [...new Set(s.skips.map((e) => e.why))].concat(
          s.holes.length ? `no look for ${span(Math.max(...s.holes.map((h) => h.ms)))}` : [],
        );
        const times = s.skips.reduce((n, e) => n + (e.times || 1), 0) + s.holes.length;
        return why.length
          ? { level: 1, at: s.skips.concat(s.holes).pop().at, text: `${plural(times, 'time')}: ${why.join('; ')}` }
          : null;
      }),
  },
  {
    id: 'live-failed',
    title: 'Catch-ups failed',
    about: 'Saving during the stream: the reason of the last one.',
    find: (d) =>
      each(d, (s) => {
        const bad = s.failedCatchUps,
          last = bad[bad.length - 1];
        return last
          ? {
              level: s.stopped ? 2 : 1,
              at: last.at,
              text: `${bad.length} of ${plural(s.catchUps.length, 'catch-up')}: ${last.error || last.detail || `${last.failed} parts`}`,
            }
          : null;
      }),
  },
  {
    id: 'live-differs',
    title: "Sound saved during the stream differs from Twitch's",
    about: 'A few parts are downloaded again after the end and compared, frame for frame.',
    find: (d) =>
      each(d, (s) =>
        s.samples.differ.length
          ? { level: 3, at: s.lastAt, text: `parts ${s.samples.differ.map((x) => x[0]).join(', ')}` }
          : null,
      ),
  },
  {
    id: 'live-unmoved',
    title: 'Muted parts could not be moved to the real saves',
    about: 'Saving during the stream: no room there. They stay in the waiting sound, and are tried again every hour.',
    find: (d) =>
      each(d, (s) => (s.unmoved ? { level: 2, at: s.lastAt, text: `${plural(s.unmoved, 'part')} waiting` } : null)),
  },
  {
    id: 'live-space',
    title: 'Sound saved during streams takes too much room',
    about:
      'It is still there an hour after it should have been deleted, or no more fits. Only streams not over yet count against the limit.',
    find: (d) => {
      const space = d.liveSaving && d.liveSaving.space;
      if (!space || !space.bytes) return [];
      const by = new Map(liveStreams(d).map((s) => [String(s.vodId), s])),
        past = space.vods.filter((v) => {
          const s = by.get(String(v.vodId));
          return v.parts && s && dueAt(s) && dueAt(s) + 36e5 < d.now;
        });
      const out = [];
      if (past.length)
        out.push({
          level: 1,
          at: space.at,
          text: `${plural(past.length, 'stream')} still there over 4 hours after the end: ${(past.reduce((n, v) => n + v.bytes, 0) / 1e6).toFixed(0)} MB`,
          filter: { stages: ['live'] },
        });
      if (space.room < 5e6)
        out.push({
          level: 2,
          at: space.at,
          text: `no room left: ${((space.before ?? space.bytes) / 1e9).toFixed(1)} GB of ${(space.limit / 1e9).toFixed(1)} GB used`,
          filter: { stages: ['live'] },
        });
      return out;
    },
  },
];
