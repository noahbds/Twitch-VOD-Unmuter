// Menu, Saved tab: a saved VOD's row, its actions, and its details.
import { h as el } from '../../../common/dom.js';
import { avatar } from '../../page-parts/avatar.js';
import { menuButton } from '../../page-parts/row-menu.js';
import { faceOf } from './channel-faces.js';
import { dateLocale, t, tn } from '../../../common/translate.js';
import { devLines } from './dev-lines.js';
import {
  coverage,
  deletedOn,
  heardDeletedOn,
  isEndReached,
  isGone,
  size,
  watchedDeletedOn,
  watchedPercent,
} from './saved-model.js';
import { heardCount } from '../../../common/heard-parts.js';

/** "Dec 12", with the year when it isn't this one. */
const day = (time) =>
  time
    ? new Date(time).toLocaleDateString(dateLocale(), {
        month: 'short',
        day: 'numeric',
        year: new Date(time).getFullYear() === new Date().getFullYear() ? undefined : 'numeric',
      })
    : '?';
/** The VOD's address, or null when Twitch deleted it. */
const urlOf = (v, about) =>
  v.vodId && !isGone(v, about) ? `https://www.twitch.tv/videos/${encodeURIComponent(v.vodId)}` : null;
/** "Watched, deleted Dec 12", or "… soon" when that is past: it waits, e.g. while the VOD is open in a tab. */
const watchedText = (time) =>
  time > Date.now() ? t('Watched, deleted {date}', { date: day(time) }) : t('Watched, deleted soon');
/** "12 of 54 parts heard", and when they are deleted if they are. Or null: none heard, or nothing is deleted for it. */
function heardText(v, about) {
  const n = heardCount(v);
  if (!n || v.pinned || !['parts', 'all'].includes(about.deleteHeard)) return null;
  const time = heardDeletedOn(v, about);
  if (!time) return tn(v.segments, '{heard} of {n} part heard', '{heard} of {n} parts heard', { heard: n });
  return time > Date.now()
    ? tn(n, '{n} part heard, deleted {date}', '{n} parts heard, deleted from {date}', { date: day(time) })
    : tn(n, '{n} part heard, deleted soon', '{n} parts heard, deleted soon');
}
/** What a VOD is called. */
const nameOf = (v) => v.title || `${v.channel || t('Unknown channel')}, ${day(v.streamedAt)}`;

/**
 * What a row shows, as plain data (keyed-list.js). `ticked`: its
 * box in the list; `grouped`: under its channel's heading, which says whose
 * it is. A VOD saved whole says so among the facts; the bar is only for one
 * with parts that can still be saved.
 */
export function vodItem(v, about, { ticked, grouped }) {
  const c = coverage(v);
  const whole = c.saved === c.total;
  const face = faceOf(v.channel, about.faces);
  const watched = watchedDeletedOn(v, about);
  return {
    key: v.vod,
    name: nameOf(v),
    url: urlOf(v, about),
    face: grouped ? null : face,
    facts: [
      !grouped && face.name,
      day(v.streamedAt),
      size(v.bytes),
      whole && (v.muted ? t('All saved') : c.text),
      v.pinned && t('Pinned'),
      watched ? watchedText(watched) : heardText(v, about),
      isGone(v, about) && t('Deleted on Twitch'),
    ]
      .filter(Boolean)
      .join(' · '),
    text: whole ? '' : c.text,
    dev: about.dev ? devLines(v) : null,
    bar: c.left ? shares(c) : null,
    ticked,
  };
}

/** Coverage in percent: [saved, not saved yet, lost]. */
const shares = (c) => [c.saved, c.left, c.lost].map((n) => (c.total ? Math.round((n / c.total) * 1000) / 10 : 0));

/** The bar of a VOD's muted parts: saved, not saved yet, lost. */
const coverageBar = ([saved, left, lost]) =>
  el(
    'div',
    { class: 'cover', 'aria-hidden': 'true' },
    el('i', { class: 'saved', style: `width:${saved}%` }),
    el('i', { class: 'left', style: `width:${left}%` }),
    el('i', { class: 'lost', style: `width:${lost}%` }),
  );

/** What can be done with a VOD. `on`: the tab's actions. */
function vodActions(v, about, on) {
  const url = urlOf(v, about);
  const c = coverage(v);
  return [
    url && c.left ? { label: t('Save the rest'), run: () => on.saveRest(v) } : null,
    url ? { label: t('Open on Twitch'), href: url } : null,
    { label: v.pinned ? t('Unpin') : t('Pin'), run: () => on.pin([v], !v.pinned) },
    { label: t('Export…'), run: () => on.exportVods([v]) },
    { label: t('Delete'), danger: true, run: () => on.remove([v]) },
  ].filter(Boolean);
}

/** A saved VOD's row (`item`: vodItem). `on.vod(key)` gives the VOD, `on.about()` what is known besides. */
export function vodRow(item, on) {
  return el(
    'div',
    { class: 'item' },
    el('input', {
      type: 'checkbox',
      class: 'tick',
      'data-act': 'tick',
      checked: item.ticked ? '' : null,
      'aria-label': t('Select {name}', { name: item.name }),
      onchange: (e) => on.tick(item.key, e.target.checked),
    }),
    item.face ? avatar(item.face) : null,
    el(
      'div',
      { class: 'grow' },
      item.url
        ? el('a', { class: 'title', href: item.url, target: '_blank', rel: 'noopener', 'data-act': 'open' }, item.name)
        : el('div', { class: 'title' }, item.name),
      el('small', null, item.facts),
      item.bar ? coverageBar(item.bar) : null,
      item.text ? el('small', null, item.text) : null,
      item.dev ? el('small', { class: 'dev', title: item.dev.detail }, item.dev.text) : null,
    ),
    menuButton(t('Actions for {name}', { name: item.name }), () => [
      { label: t('Details…'), run: () => on.details(item.key) },
      ...vodActions(on.vod(item.key), on.about(), on),
    ]),
  );
}

/** A channel's heading in the list by channel; a click opens or closes it. */
export const groupRow = (item, on) =>
  el(
    'button',
    {
      type: 'button',
      class: 'group',
      'data-act': 'group',
      'aria-expanded': String(item.open),
      onclick: () => on.group(item.channel),
    },
    avatar(item.face),
    el('b', null, item.face.name),
    el('small', null, item.facts),
  );

/** A VOD's details. */
export function vodDetails(v, about, on) {
  const c = coverage(v);
  const watched = watchedPercent(v, about);
  const heard = heardCount(v);
  const gone = deletedOn(v, about),
    seen = watchedDeletedOn(v, about);
  const facts = [
    [t('Channel'), faceOf(v.channel, about.faces).name],
    [t('Streamed'), day(v.streamedAt)],
    [t('Saved'), day(v.savedAt)],
    [t('Size'), size(v.bytes)],
    [
      t('Deleted'),
      v.pinned
        ? t('Never: pinned')
        : seen && seen === gone
          ? gone > Date.now()
            ? t('On {date}: you watched it', { date: day(gone) })
            : t('Soon: you watched it')
          : gone
            ? t('On {date}, or when storage is full', { date: day(gone) })
            : t('Only when storage is full'),
    ],
    heard || ['parts', 'all'].includes(about.deleteHeard)
      ? [
          t('Heard'),
          heardText(v, about) || tn(v.segments, '{heard} of {n} part heard', '{heard} of {n} parts heard', { heard }),
        ]
      : null,
    watched === null
      ? null
      : [
          t('Watched'),
          `${watched}%` +
            (about.deleteHeard === 'end' && !isEndReached(v, about) ? `, ${t('end not reached yet')}` : ''),
        ],
    isGone(v, about) ? [t('On Twitch'), t('Deleted')] : null,
  ].filter(Boolean);
  return [
    el('h3', null, nameOf(v)),
    coverageBar(shares(c)),
    el('p', { class: 'muted' }, c.text),
    el(
      'dl',
      null,
      facts.map(([k, x]) => [el('dt', null, k), el('dd', null, x)]),
    ),
    el(
      'div',
      { class: 'detail-actions' },
      vodActions(v, about, on).map((a) =>
        a.href
          ? el('a', { class: 'button', href: a.href, target: '_blank', rel: 'noopener' }, a.label)
          : el('button', { type: 'button', class: a.danger ? 'danger' : null, onclick: a.run }, a.label),
      ),
    ),
  ];
}
