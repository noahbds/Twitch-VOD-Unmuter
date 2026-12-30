// Dev version. Pure: saving the sound while the stream is live (docs/IDEAS.md,
// 21), in numbers: what each stream's events (dev/collect/background/
// live-watch.js) say of its catch-ups, its end, the muting, and what was saved
// that Twitch deleted. For the Live saving tab, the problems and the export.
import { LIVE_EVERY_MINUTES, LIVE_REASONS, LIVE_WAIT_HOURS, lossesOf } from '../../common/live-choice.js';
import { plural, span } from './findings/words.js';

/** The sum of a field over a list. */
const sum = (list, k) => list.reduce((n, x) => n + (x[k] || 0), 0);
/** The middle value of a list, or null. */
const middle = (list) => (list.length ? [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] : null);
/** A size in MB, as the texts write it. */
const mb = (b) => `${(b / 1e6).toFixed(b < 1e7 ? 1 : 0)} MB`;
/** Stretches of parts as text: "12, 15 to 18". */
export const stretchText = (list, most = 6) =>
  (list || [])
    .slice(0, most)
    .map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`))
    .join(', ') + ((list || []).length > most ? '…' : '');

/** The time Twitch took to mute, known only between two looks: { from, to }. */
const windowOf = (e) => e && { from: e.before || null, to: e.at };

/**
 * What the comparison after the muting found: { muted, stored, missing, asked,
 * rescued (stored, and in no file of Twitch's any more), lost (neither stored
 * nor at Twitch), backed (stored, still at Twitch) }. At most 40 parts are
 * asked: `rescuedAll` and `lostAll` scale that to every muted part.
 */
export function compareOf(e) {
  if (!e || e.error || e.left === 'no audio-only file' || !e.parts) return null;
  const has = (stored, there) => e.parts.filter((p) => !!p[1] === stored && !!p[2] === there).length;
  const stored = e.parts.filter((p) => p[1]).length,
    rescued = has(true, false),
    lost = has(false, false),
    not = e.parts.length - stored;
  return {
    at: e.at,
    muted: e.muted,
    stored: e.stored,
    missing: e.missing,
    missingParts: e.missingParts || [],
    asked: e.parts.length,
    rescued,
    lost,
    backed: has(true, true),
    rescuedAll: stored ? Math.round((e.stored * rescued) / stored) : 0,
    lostAll: not ? Math.round((e.missing * lost) / not) : 0,
    left: e.left || {},
    silent: e.silent || 0,
  };
}

/**
 * A stream's numbers. `safeAt`: when the last part was stored, once the last
 * catch-up is done. `margin`: { least, most } ms from then to the muting,
 * which happened between two looks; below 0, the muting came first.
 */
export function liveStream(s) {
  const events = s.events || [],
    of = (type) => events.filter((e) => e.type === type),
    first = (type) => of(type)[0] || null;
  const catchUps = of('catchUp'),
    good = catchUps.filter((c) => !c.error && !c.left),
    last = good[good.length - 1] || null,
    ends = good.filter((c) => c.why === 'end'),
    final = ends[ends.length - 1] || null,
    ended = first('ended'),
    message = of('message').pop() || null,
    muted = of('muted'),
    stop = of('stop').pop() || null,
    lastFollow = of('follow').pop() || null;
  const added = good.filter((c) => c.added && c.lastStoredAt),
    lastAdded = added[added.length - 1];
  const safeAt = !ends.length ? null : lastAdded ? Math.max(lastAdded.lastStoredAt, ends[0].startedAt) : ends[0].at;
  const seen = windowOf(muted[0]);
  const compares = of('compare').map(compareOf).filter(Boolean),
    compare = compares[compares.length - 1] || null;
  const steps = {};
  for (const c of good) for (const [k, ms] of Object.entries(c.steps || {})) steps[k] = (steps[k] || 0) + ms;
  const samples = of('catchUp')
    .concat(of('compare'))
    .flatMap((c) => c.samples || []);
  const hours = last ? last.length / 3600 : 0,
    bytes = sum(catchUps, 'bytes'),
    storedBytes = sum(catchUps, 'storedBytes');
  const stopped = stop && (!lastFollow || stop.at >= lastFollow.at) ? stop.why : null;
  return {
    vodId: s.vodId,
    channel: s.channel,
    title: s.title || '',
    streamedAt: s.streamedAt || null,
    events,
    followedAt: (first('follow') || events[0] || {}).at || null,
    lastAt: (events[events.length - 1] || {}).at || null,
    container: last ? last.container : null,
    catchUps,
    failedCatchUps: catchUps.filter((c) => c.error || c.failed),
    skips: of('skip'),
    holes: of('hole'),
    stopped,
    endedAt: ended ? ended.endedAt || null : null,
    endSeenAt: ended ? ended.at : null,
    messageAt: message ? message.at : null,
    noMessage: !!ended && ended.messageAt === null && !message,
    connected: ended ? ended.connected : null,
    resumed: of('resumed').length,
    final,
    state: stopped ? 'stopped' : final ? 'done' : ended || message ? 'ending' : 'live',
    there: last ? last.there : 0,
    stored: last ? last.had + last.added : 0,
    absent: last ? last.gone + last.failed : 0,
    absentParts: last ? [...(last.goneParts || []), ...(last.failedParts || [])] : [],
    safeAt,
    mutedAt: seen ? seen.to : null,
    mutedSec: muted.length ? muted[muted.length - 1].mutedSec : 0,
    mutings: muted.length,
    margin: safeAt && seen ? { least: seen.from ? seen.from - safeAt : null, most: seen.to - safeAt } : null,
    compare,
    moved: sum(events, 'moved'),
    unmoved: (events.filter((e) => e.unmoved !== undefined).pop() || {}).unmoved || 0,
    cleaned:
      of('clean')
        .filter((e) => !e.error && !e.unmoved)
        .pop() || null,
    hours,
    bytes,
    storedBytes,
    thrown: compare && last && last.there ? Math.round(storedBytes * (1 - compare.stored / last.there)) : null,
    parts: sum(catchUps, 'added'),
    fallback: sum(catchUps, 'fallback'),
    ms: sum(catchUps, 'ms'),
    steps,
    samples: { same: samples.filter((x) => x[1] === true).length, differ: samples.filter((x) => x[1] === false) },
    peak: Math.max(0, ...events.map((e) => e.waiting || 0)),
    memoryMb: Math.max(0, ...events.map((e) => e.memoryMb || 0)) || null,
  };
}

/** Every stream's numbers, the newest first. */
export const liveStreams = (d) =>
  Object.values(d.liveSaves || {})
    .map(liveStream)
    .sort((a, b) => b.followedAt - a.followedAt);

/** The totals over streams (liveStreams): what was rescued, for how much. */
export function liveTotals(streams) {
  const over = streams.filter((s) => s.margin),
    compared = streams.filter((s) => s.compare),
    hours = sum(streams, 'hours'),
    parts = sum(streams, 'parts'),
    steps = {};
  for (const s of streams) for (const [k, ms] of Object.entries(s.steps)) steps[k] = (steps[k] || 0) + ms;
  return {
    streams: streams.length,
    muted: streams.filter((s) => s.mutedAt).length,
    ended: streams.filter((s) => s.endSeenAt).length,
    messages: streams.filter((s) => s.endSeenAt && s.messageAt).length,
    asked: streams.filter((s) => s.endSeenAt && (s.messageAt || s.noMessage)).length,
    ahead: middle(
      streams
        .filter((s) => s.endSeenAt && s.messageAt && s.messageAt < s.endSeenAt)
        .map((s) => s.endSeenAt - s.messageAt),
    ),
    late: over.filter((s) => s.margin.most < 0).length,
    maybeLate: over.filter((s) => s.margin.most >= 0 && (s.margin.least === null || s.margin.least < 0)).length,
    margins: over.length,
    rescued: compared.reduce((n, s) => n + s.compare.rescuedAll, 0),
    lost: compared.reduce((n, s) => n + s.compare.lostAll, 0),
    mutedParts: compared.reduce((n, s) => n + s.compare.muted, 0),
    storedMuted: compared.reduce((n, s) => n + s.compare.stored, 0),
    bytes: sum(streams, 'bytes'),
    storedBytes: sum(streams, 'storedBytes'),
    thrown: sum(streams, 'thrown'),
    hours,
    parts,
    perHour: hours ? { bytes: sum(streams, 'bytes') / hours, stored: sum(streams, 'storedBytes') / hours } : null,
    steps,
    perPart: parts ? Object.fromEntries(Object.entries(steps).map(([k, ms]) => [k, ms / parts])) : {},
    peak: Math.max(0, ...streams.map((s) => s.peak)),
    memoryMb: Math.max(0, ...streams.map((s) => s.memoryMb || 0)) || null,
    samples: {
      same: streams.reduce((n, s) => n + s.samples.same, 0),
      differ: streams.reduce((n, s) => n + s.samples.differ.length, 0),
    },
  };
}

/**
 * The choice of channels, judged by what came of it: { forNothing: [{ channel,
 * streams, bytes }] (followed to the end, nothing muted), missed: [{ channel,
 * vods, lost }] (sound lost since the first stream followed, on VODs that
 * weren't) }.
 */
export function judgeChoice(d, streams = liveStreams(d)) {
  const since = Math.min(...streams.map((s) => s.followedAt)),
    by = new Map(),
    missed = new Map();
  for (const s of streams.filter((x) => x.final)) {
    const c = by.get(s.channel) || { channel: s.channel, streams: 0, muted: 0, bytes: 0 };
    c.streams++;
    c.bytes += s.bytes;
    if (s.mutedAt) c.muted++;
    by.set(s.channel, c);
  }
  const vods = (d.autoState && d.autoState.vods) || {};
  for (const [id, v] of Object.entries(vods)) {
    if (!(v.endedAt > since) || (d.liveSaves || {})[id]) continue;
    const { lost } = lossesOf({ vods: { [id]: v } }, v.channel);
    if (!lost) continue;
    const c = missed.get(v.channel) || { channel: v.channel, vods: 0, lost: 0 };
    c.vods++;
    c.lost += lost;
    missed.set(v.channel, c);
  }
  return {
    forNothing: [...by.values()].filter((c) => !c.muted).sort((a, b) => b.bytes - a.bytes),
    missed: [...missed.values()].sort((a, b) => b.lost - a.lost),
  };
}

/** A margin as text: "between 40 s and 2.6 min before", "1.2 min too late". */
export function marginText(m) {
  if (!m) return '';
  if (m.most < 0) return `${span(-m.most)} or more too late`;
  if (m.least === null) return `up to ${span(m.most)} before`;
  if (m.least < 0) return `not sure: up to ${span(m.most)} before, or ${span(-m.least)} too late`;
  return `${span(m.least)} to ${span(m.most)} before`;
}

/** What an event says, in one line. */
export function liveText(e) {
  if (e.type === 'follow') return `followed: ${LIVE_REASONS[e.why] || e.why}`;
  if (e.type === 'hole') return `no look for ${span(e.ms)} (computer asleep, or browser closed)`;
  if (e.type === 'message') return "Twitch's message: the stream is over";
  if (e.type === 'resumed') return 'still live after that message: the stream was only cut for a moment';
  if (e.type === 'ended')
    return `Twitch's API says the stream is over${e.endedAt ? `, ${span(Math.max(0, e.at - e.endedAt))} after its end` : ''}`;
  if (e.type === 'muted')
    return `Twitch muted ${span(e.mutedSec * 1000)} of the VOD (${plural(e.ranges, 'stretch', 'stretches')})`;
  if (e.type === 'stop') return `no longer followed: ${e.why}`;
  if (e.type === 'skip')
    return `${{ compare: 'sorting', clean: 'cleaning' }[e.act] || 'catch-up'} not done: ${e.why}${e.times ? ` (${e.times} times, until ${new Date(e.until).toISOString().slice(11, 19)} UTC)` : ''}`;
  const moved = [
    e.moved ? `, ${plural(e.moved, 'part')} moved to the real saves` : '',
    e.unmoved ? `, ${e.unmoved} not moved: ${e.limitReached ? "the saves' limit is reached" : 'storage is full'}` : '',
  ].join('');
  if (e.type === 'clean' && !e.error)
    return `cleaned: ${plural(e.cleaned, 'part')} left deleted${e.freed ? ` (${mb(e.freed)})` : ''}${moved}`;
  if (e.error)
    return `${e.type === 'compare' ? 'sorting' : e.type === 'clean' ? 'cleaning' : `catch-up (${e.why})`} failed: ${e.error}`;
  if (typeof e.left === 'string') return `left to auto-save: ${e.left}`;
  if (e.type === 'compare') {
    const c = compareOf(e);
    return `${e.why === 'later' ? 'asked again later: ' : ''}${c.stored} of ${plural(c.muted, 'muted part')} stored; of ${c.asked} asked, ${c.rescued} stored here and gone at Twitch, ${c.lost} in neither place${moved}`;
  }
  return [
    `catch-up (${e.why}): ${plural(e.added, 'part')} added, ${e.had + e.added} of ${e.there} stored, ${mb(e.bytes)} in ${span(e.ms)}`,
    e.gone ? `${e.gone} gone (${stretchText(e.goneParts)})` : '',
    e.failed ? `${e.failed} failed (${stretchText(e.failedParts)})${e.detail ? `: ${e.detail}` : ''}` : '',
    e.full ? 'no space left' : '',
    e.why === 'end' && !e.ended ? "Twitch's list isn't closed yet" : '',
  ]
    .filter(Boolean)
    .join(', ');
}

/** The events as lines of the log, under the stage "live": the Trace tab finds them with the rest. */
export const liveLines = (d) =>
  Object.values(d.liveSaves || {}).flatMap((s) =>
    s.events.map((e) => ({
      t: e.at,
      where: 'background',
      tab: '',
      level: 'trace',
      stage: 'live',
      text: `${s.channel}: ${liveText(e)}`,
      data: Object.assign({ vodId: s.vodId, channel: s.channel }, e),
    })),
  );

/** When a stream's waiting sound should go, by the design: 3 hours after the end. Null while it is live. */
export const dueAt = (s) => (s.endedAt || s.endSeenAt ? (s.endedAt || s.endSeenAt) + LIVE_WAIT_HOURS * 36e5 : null);
/** When the next catch-up of a stream still live is due. */
export const nextAt = (s) => {
  const last = s.catchUps[s.catchUps.length - 1];
  return last ? last.startedAt + LIVE_EVERY_MINUTES * 6e4 : Date.now();
};
