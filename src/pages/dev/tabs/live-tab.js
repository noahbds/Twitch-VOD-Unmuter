// Dev page: the Live saving tab (docs/IDEAS.md, 21): what is followed now and
// why, each stream in order, the totals, and the problems. It shows and
// measures; it starts nothing. The numbers: src/dev/analysis/live.js.
import { LIVE_AT_ONCE, LIVE_EVERY_MINUTES, LIVE_REASONS } from '../../../common/live-choice.js';
import { findings } from '../../../dev/analysis/findings/rules.js';
import {
  dueAt,
  judgeChoice,
  liveStreams,
  liveText,
  liveTotals,
  marginText,
  nextAt,
  stretchText,
} from '../../../dev/analysis/live.js';
import { askBackground } from '../data/data.js';
import { lanes } from '../kit/charts.js';
import { badge, card, el, fold, legend, link, muted, num, plural, size, span, table, when } from '../kit/dev-ui.js';
import { lineChart, timeAxis } from '../kit/graphs.js';

/** The streams whose details are open. */
const open = new Set();
const STATES = {
  live: ['Live', 'good'],
  ending: ['Over, last catch-up to do', 'warn'],
  done: ['Over', ''],
  stopped: ['Left', 'warn'],
};
const MODES = { off: 'Off', auto: 'Automatic', manual: 'Channels chosen by hand' };
const STEPS = {
  list: 'the list of parts',
  download: 'downloading',
  unpack: 'taking the sound out',
  store: 'storing',
};

/** The connection for Twitch's messages of the end (background/stream-end-signal.js). */
function signalCard(signal, followed) {
  const s = signal || {};
  if (s.open)
    return card(
      "Twitch's end messages",
      'Connected',
      `since ${when(s.since)}, last message ${when(s.lastAt)}, ${plural(s.ends, 'end')}, connected again ${plural(s.reconnects, 'time')}`,
    );
  return card(
    "Twitch's end messages",
    'Not connected',
    s.error ||
      (followed ? "the end is seen by a look at Twitch's API every 30 seconds" : 'only while a stream is followed'),
    followed ? 'warn' : '',
  );
}

/** What is followed now: mode, streams, the connection for Twitch's messages, the waiting space. */
function nowPart(app, streams, task) {
  const { d } = app,
    now = d.live ? Date.now() : d.now,
    state = d.liveSaving || {},
    space = state.space,
    held = new Set(
      Object.values(state.streams || {})
        .filter((s) => !s.stopped && !s.final)
        .map((s) => s.vodId),
    ),
    on = streams.filter((s) => held.has(s.vodId));
  return [
    el(
      'section',
      { class: 'cards' },
      card('Mode', MODES[state.mode || 'off'], 'set in the menu, Live tab'),
      card(
        'Streams followed',
        state.mode === 'manual' ? num(on.length) : `${on.length} of ${LIVE_AT_ONCE}`,
        `a catch-up every ${LIVE_EVERY_MINUTES} minutes`,
      ),
      card(
        'Doing now',
        task
          ? { compare: 'Sorting, comparing with Twitch', clean: 'Cleaning up' }[task.act] || 'Catching up'
          : 'Nothing',
        task ? `${task.channel}, for ${span(now - task.at)}` : state.tickAt ? `last look ${when(state.tickAt)}` : '',
      ),
      card(
        'Waiting sound',
        space ? size(space.bytes) : 'Not known yet',
        space
          ? `${size(space.before ?? space.bytes)} of ${size(space.limit)} before the end${space.free === null ? '' : `, the browser has ${size(space.free)} left`}`
          : '',
        space && space.room < 5e6 ? 'warn' : '',
      ),
      signalCard(state.signal, on.length),
    ),
    on.length
      ? table(
          [
            ['Channel', (s) => s.channel],
            ['Recording', (s) => (s.container ? `.${s.container}` : '?')],
            ['State', (s) => badge(...STATES[s.state])],
            ['Live for', (s) => (s.streamedAt ? span((s.endedAt || now) - s.streamedAt) : ''), 'num'],
            ['Stored', (s) => `${num(s.stored)} of ${num(s.there)}`, 'num'],
            [
              'Behind',
              (s) => (s.catchUps.length ? span(now - s.catchUps[s.catchUps.length - 1].startedAt) : ''),
              'num',
            ],
            ['Next catch-up', (s) => (s.state === 'live' ? when(nextAt(s)) : 'now'), 'num'],
          ],
          on,
        )
      : muted('No stream is followed now.'),
  ];
}

/** Every auto-save channel, and why it is saved live or not. */
function choicePart(app, streams) {
  const choices = (app.d.liveSaving && app.d.liveSaving.choices) || [];
  if (!choices.length)
    return [muted('Nothing to say while it is off: channels are judged at each look, every 2 minutes.')];
  return [
    table(
      [
        ['Channel', (c) => link(c.login, () => app.go('channel', c.login))],
        ['Saved live', (c) => badge(c.chosen ? 'Yes' : 'No', c.chosen ? 'good' : '')],
        ['Why', (c) => LIVE_REASONS[c.reason] || c.reason],
        ['VODs known', (c) => num(c.vods), 'num'],
        ['Muted parts', (c) => num(c.muted), 'num'],
        ['Lost', (c) => num(c.lost), 'num'],
        ['Streams followed', (c) => num(streams.filter((s) => s.channel === c.login).length), 'num'],
      ],
      choices,
    ),
  ];
}

/** What waits in storage, per stream, and until when it should. */
function spacePart(app, streams) {
  const space = app.d.liveSaving && app.d.liveSaving.space;
  if (!space || !space.vods.length) return [muted('Nothing is stored.')];
  const by = new Map(streams.map((s) => [String(s.vodId), s]));
  return [
    table(
      [
        ['Channel', (v) => v.channel],
        ['VOD', (v) => v.vodId],
        ['Parts', (v) => num(v.parts), 'num'],
        ['Counted in the limit', (v) => (v.over ? 'no: over' : 'yes')],
        ['Muted, not moved', (v) => num(v.muted || 0), 'num'],
        ['Room', (v) => size(v.bytes), 'num'],
        ['First stored', (v) => when(v.firstAt)],
        ['Last stored', (v) => when(v.lastAt)],
        [
          'Should go',
          (v) => {
            const s = by.get(String(v.vodId));
            return s && dueAt(s) ? when(dueAt(s)) : s ? '3 h after the end' : 'not known';
          },
        ],
      ],
      space.vods,
    ),
    muted(
      'Muted parts go to the real saves as soon as the muting is seen. The rest is deleted 3 hours after the end. "Clear everything" empties it.',
    ),
  ];
}

/** A stream's bars and marks over its time. */
function streamLanes(s, now) {
  const from = s.followedAt,
    to = Math.max(s.lastAt, s.state === 'live' ? now : 0) + 6e4,
    dot = (e, cls) => ({ cls, from: e.at, to: e.at + (to - from) / 250, tip: `${when(e.at)}: ${liveText(e)}` });
  const catchUps = s.catchUps.map((e) => ({
    cls: e.error || e.failed ? 'badbar' : 'save',
    from: e.startedAt,
    to: Math.max(e.startedAt + e.ms, e.startedAt + (to - from) / 250),
    tip: `${when(e.startedAt)}: ${liveText(e)}`,
  }));
  return lanes(
    [
      { label: 'Catch-ups', bars: catchUps },
      {
        label: 'Not done',
        bars: s.skips
          .map((e) => ({
            cls: 'stuck',
            from: e.at,
            to: Math.max(e.until || 0, e.at + (to - from) / 250),
            tip: `${when(e.at)}: ${liveText(e)}`,
          }))
          .concat(
            s.holes.map((e) => ({ cls: 'sleep', from: Math.max(from, e.at - e.ms), to: e.at, tip: liveText(e) })),
          ),
      },
      {
        label: 'End',
        bars: s.events.filter((e) => ['ended', 'message'].includes(e.type)).map((e) => dot(e, 'instant')),
      },
      { label: 'Muting', bars: s.events.filter((e) => e.type === 'muted').map((e) => dot(e, 'badbar')) },
      { label: 'Comparison', bars: s.events.filter((e) => e.type === 'compare').map((e) => dot(e, 'check')) },
      { label: 'Cleaning', bars: s.events.filter((e) => e.type === 'clean').map((e) => dot(e, 'instant')) },
    ].filter((r) => r.bars.length),
    { from, to, clock: true },
  );
}

/** One stream: its numbers, its bars, and every step with its exact time. */
function streamPart(app, s) {
  const { d } = app,
    now = d.live ? Date.now() : d.now,
    c = s.compare;
  const facts = [
    ['Recording', `${s.container ? `.${s.container}` : 'not known'}, ${s.hours.toFixed(1)} h read`],
    [
      'Stored',
      `${num(s.stored)} of ${plural(s.there, 'part')}${s.absent ? `, missing: ${stretchText(s.absentParts)}` : ''}`,
    ],
    ['Downloaded', `${size(s.bytes)}, stored as ${size(s.storedBytes)}, in ${span(s.ms)}`],
    [
      'Ended',
      s.endedAt
        ? `${when(s.endedAt)} (Twitch's API), seen ${when(s.endSeenAt)}`
        : s.endSeenAt
          ? when(s.endSeenAt)
          : 'not yet',
    ],
    [
      "Twitch's message",
      s.messageAt
        ? `${when(s.messageAt)}${s.endSeenAt ? `, ${span(Math.abs(s.endSeenAt - s.messageAt))} ${s.messageAt <= s.endSeenAt ? 'before' : 'after'} the API` : ''}`
        : s.noMessage
          ? `never came (${s.connected ? 'connected' : 'not connected'})`
          : 'not yet',
    ],
    ['Last part stored', s.safeAt ? when(s.safeAt) : 'not yet'],
    [
      'Muting',
      s.mutedAt
        ? `seen ${when(s.mutedAt)}, ${span(s.mutedSec * 1000)} in all${s.mutings > 1 ? `, in ${s.mutings} times` : ''}`
        : 'none seen',
    ],
    s.margin && ['Margin', `last part stored ${marginText(s.margin)} the muting`],
    c && [
      'Muted parts',
      `${num(c.stored)} of ${num(c.muted)} stored${c.missing ? `, missing: ${stretchText(c.missingParts)}` : ''}`,
    ],
    s.moved + s.unmoved > 0 && [
      'Moved to the real saves',
      `${plural(s.moved, 'part')}${s.unmoved ? `, ${num(s.unmoved)} waiting for room` : ''}`,
    ],
    s.cleaned && ['The rest', `deleted ${when(s.cleaned.at)}: ${plural(s.cleaned.cleaned, 'part')}`],
    c && [
      'Would have been lost',
      `${c.rescued} of ${c.asked} asked: stored here, and in no file of Twitch's${c.lost ? `. In neither place: ${c.lost}` : ''}`,
    ],
    c && [
      'Still at Twitch',
      Object.entries(c.left)
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => `${k} ${n}`)
        .join(', ') || 'no file of the parts asked',
    ],
    s.samples.same + s.samples.differ.length > 0 && [
      'Compared with Twitch',
      `${s.samples.same} the same, ${s.samples.differ.length} different`,
    ],
    s.stopped && ['Left', s.stopped],
  ].filter(Boolean);
  return fold(
    open,
    s.vodId,
    [
      `${s.channel} · ${when(s.streamedAt || s.followedAt)} · `,
      badge(...STATES[s.state]),
      s.margin && s.margin.most < 0 ? badge('Too late', 'bad') : null,
      c && c.rescued ? badge(`${num(c.rescuedAll)} rescued`, 'good') : null,
      s.title ? ` ${s.title}` : '',
    ],
    table(
      [
        ['', ([k]) => k],
        ['', ([, v]) => v],
      ],
      facts,
    ),
    streamLanes(s, now),
    table(
      [
        ['When', (e) => when(e.at)],
        ['What', (e) => liveText(e)],
        ['Took', (e) => (e.ms && e.type !== 'hole' ? span(e.ms) : ''), 'num'],
        ['Slowed down', (e) => (e.gentle === undefined ? '' : e.gentle ? 'yes (your tab)' : 'no')],
      ],
      s.events.slice().reverse(),
    ),
    link('In the Trace tab', () => app.go('trace', { stages: ['live'], words: s.vodId })),
  );
}

/** Every stream's margin, downloads per stream, and the choice judged. */
function totalsPart(app, streams) {
  const t = liveTotals(streams),
    judged = judgeChoice(app.d, streams),
    parts = Object.entries(t.perPart),
    old = streams.slice().reverse();
  const out = [
    el(
      'section',
      { class: 'cards' },
      card('Rescued', num(t.rescued), `muted parts stored here and gone at Twitch, of ${num(t.mutedParts)} muted`),
      card('In neither place', num(t.lost), 'muted parts lost all the same', t.lost ? 'bad' : ''),
      card(
        'Muting came first',
        t.margins ? `${t.late} of ${t.margins}` : 'Not known yet',
        t.maybeLate ? `not sure for ${t.maybeLate}` : 'streams',
        t.late ? 'warn' : '',
      ),
      card(
        "Twitch's message came",
        t.asked ? `${t.messages} of ${t.asked}` : 'Not known yet',
        t.ahead ? `usually ${span(t.ahead)} before the API` : 'ends',
        t.messages < t.asked ? 'warn' : '',
      ),
      card('Downloaded', size(t.bytes), `${size(t.storedBytes)} stored, ${size(t.thrown)} of it for nothing so far`),
      card(
        'Per hour of stream',
        t.perHour ? size(t.perHour.bytes) : 'Not known yet',
        t.perHour ? `${size(t.perHour.stored)} stored, ${t.hours.toFixed(1)} h in all` : '',
      ),
      card(
        'Most room taken',
        size(t.peak),
        t.memoryMb ? `page memory: up to ${t.memoryMb} MB` : 'page memory: only Chrome says',
      ),
      card(
        'Compared with Twitch',
        plural(t.samples.same, 'part'),
        `the same, ${t.samples.differ} different`,
        t.samples.differ ? 'bad' : '',
      ),
    ),
    parts.length
      ? table(
          [
            ['Step', ([k]) => STEPS[k] || k],
            ['Per part', ([, ms]) => `${ms.toFixed(1)} ms`, 'num'],
            ['Per hour of stream', ([k]) => (t.hours ? span(t.steps[k] / t.hours) : ''), 'num'],
          ],
          parts,
        )
      : null,
    parts.length
      ? muted(
          'Time passed in each step, added up over downloads made at the same time: a browser does not tell an extension its processor time.',
        )
      : null,
  ];
  const withMargin = old.filter((s) => s.margin);
  if (withMargin.length)
    out.push(
      el('h3', null, 'Last part stored, against the muting'),
      table(
        [
          ['Stream', (s) => `${s.channel} ${when(s.endedAt || s.mutedAt)}`],
          ['Margin', (s) => marginText(s.margin)],
          [
            '',
            (s) =>
              s.margin.most < 0
                ? badge('Too late', 'bad')
                : s.margin.least > 0
                  ? badge('In time', 'good')
                  : badge('Not sure', 'warn'),
          ],
        ],
        withMargin,
      ),
    );
  const all = old
    .flatMap((s) => s.catchUps.filter((c) => c.waiting !== undefined && c.waiting !== null))
    .sort((a, b) => a.at - b.at);
  if (all.length > 1) {
    let sum = 0;
    const down = all.map((c) => ({
        x: c.at,
        y: (sum += c.bytes || 0),
        tip: `${when(c.at)}: ${size(sum)} downloaded in all`,
      })),
      room = all.map((c) => ({ x: c.at, y: c.waiting, tip: `${when(c.at)}: ${size(c.waiting)} waiting` }));
    out.push(
      el('h3', null, 'Downloads and room over time'),
      legend([
        ['check', 'Downloaded, in all'],
        ['save', 'Waiting in storage'],
      ]),
      lineChart(
        [
          { cls: 'check', name: 'Downloaded', step: true, points: down },
          { cls: 'save', name: 'Waiting', step: true, points: room },
        ],
        {
          x: timeAxis(all[0].at, all[all.length - 1].at),
          y: { most: Math.max(sum, ...room.map((p) => p.y)) * 1.1, fmt: size },
          label: 'Downloads and waiting sound of live saving',
        },
      ),
    );
  }
  out.push(el('h3', null, 'The choice, judged afterwards'));
  if (judged.forNothing.length)
    out.push(
      table(
        [
          ['Followed for nothing', (c) => c.channel],
          ['Streams', (c) => num(c.streams), 'num'],
          ['Downloaded', (c) => size(c.bytes), 'num'],
        ],
        judged.forNothing,
      ),
    );
  if (judged.missed.length)
    out.push(
      table(
        [
          ['Lost sound without being followed', (c) => c.channel],
          ['VODs', (c) => num(c.vods), 'num'],
          ['Parts lost', (c) => num(c.lost), 'num'],
        ],
        judged.missed,
      ),
    );
  if (!judged.forNothing.length && !judged.missed.length)
    out.push(muted('Nothing to say yet: no followed stream ended without muting, and no other one lost sound.'));
  return out.filter(Boolean);
}

/** The problems found by the rules of live saving. */
function problemsPart(app) {
  const list = findings(app.d).filter((f) => f.rule.startsWith('live-'));
  if (!list.length) return [muted('None found.')];
  return [
    table(
      [
        ['', (f) => badge({ 3: 'Serious', 2: 'Look', 1: 'Note' }[f.level], { 3: 'bad', 2: 'warn' }[f.level])],
        ['Problem', (f) => el('span', { title: f.about }, f.title)],
        ['What', (f) => f.text],
        ['Last', (f) => when(f.at)],
        ['', (f) => link('Show', () => app.go('trace', f.filter))],
      ],
      list,
    ),
  ];
}

/** The tab. Drawn again as the background's record changes. */
export function liveTab(app) {
  const box = el('div', { id: 'liveSaving' });
  let task = null;
  const draw = () => {
    const streams = liveStreams(app.d);
    box.replaceChildren(
      el('h2', null, 'Now'),
      ...nowPart(app, streams, task),
      el('h2', null, 'Which channels, and why'),
      ...choicePart(app, streams),
      el('h2', null, 'Waiting in storage'),
      ...spacePart(app, streams),
      el('h2', null, `Each stream (${num(streams.length)})`),
      ...(streams.length ? streams.map((s) => streamPart(app, s)) : [muted('None followed yet.')]),
      el('h2', null, 'Totals'),
      ...(streams.length ? totalsPart(app, streams) : [muted('Nothing to add up yet.')]),
      el('h2', null, 'Problems'),
      ...problemsPart(app),
    );
  };
  const refresh = () => {
    draw();
    if (!app.d.live) return;
    askBackground({ vu: 'devLiveTask' }).then((r) => {
      const now = (r && r.task) || null;
      if (JSON.stringify(now) === JSON.stringify(task)) return;
      task = now;
      draw();
    });
  };
  refresh();
  return { el: box, refresh, liveSaving: true };
}
