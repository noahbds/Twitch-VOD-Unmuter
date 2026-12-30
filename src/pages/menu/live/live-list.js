// Menu, Live tab: a recording's row and its details, and a channel's row.
import { h as el } from '../../../common/dom.js';
import { when } from '../../../common/format.js';
import { t } from '../../../common/translate.js';
import { avatar } from '../../page-parts/avatar.js';
import { menuButton } from '../../page-parts/row-menu.js';

/** The VOD's address. */
const urlOf = (r) => `https://www.twitch.tv/videos/${encodeURIComponent(r.vodId)}`;
/** The LIVE mark. */
const liveMark = () => el('span', { class: 'live' }, t('LIVE'));

/** A recording's row (`r`: live-model.js liveRows, with its `face`). `on`: the tab's actions. */
export const recordingRow = (r, on) =>
  el(
    'div',
    { class: 'item', 'data-vod': r.vodId },
    avatar(r.face),
    el(
      'div',
      { class: 'grow' },
      el('a', { class: 'title', href: urlOf(r), target: '_blank', rel: 'noopener', 'data-act': 'open' }, r.title),
      el('small', null, [r.face.name, ...r.facts].filter(Boolean).join(' · '), r.live ? liveMark() : null),
      el('small', { class: r.tone ? `status-${r.tone}` : null }, r.text),
    ),
    menuButton(t('Actions for {name}', { name: r.title }), () => [
      { label: t('Details…'), run: () => on.details(r.vodId) },
      { label: t('Open on Twitch'), href: urlOf(r) },
      r.bytes ? { label: t('Delete'), danger: true, run: () => on.remove(r) } : null,
    ]),
  );

/** A recording's details (`d`: live-model.js liveDetails). */
export const recordingDetails = (r, d, on) => [
  el('h3', null, r.title),
  el('p', { class: r.tone ? `status-${r.tone}` : 'muted' }, r.text),
  el(
    'dl',
    null,
    [[t('Channel'), r.face.name], ...d.facts].map(([k, v]) => [el('dt', null, k), el('dd', null, v)]),
  ),
  d.steps.length ? el('b', null, t('What happened')) : null,
  d.steps.length
    ? el(
        'ol',
        { class: 'steps' },
        d.steps.map((s) =>
          el('li', { class: s.bad ? 'status-bad' : null }, el('small', null, when(s.at)), el('span', null, s.text)),
        ),
      )
    : null,
  el(
    'div',
    { class: 'detail-actions' },
    el('a', { class: 'button', href: urlOf(r), target: '_blank', rel: 'noopener' }, t('Open on Twitch')),
    r.bytes ? el('button', { type: 'button', class: 'danger', onclick: () => on.remove(r) }, t('Delete')) : null,
  ),
];

/** A channel's row (live-model.js choiceRows): with a switch when the user chooses. */
export const choiceRow = (c, on) =>
  el(
    c.manual ? 'label' : 'div',
    { class: 'item' },
    avatar(c),
    el(
      'span',
      { class: 'grow' },
      el('b', null, c.name),
      c.live ? liveMark() : null,
      el(
        'small',
        { class: c.chosen && !c.manual ? 'status-ok' : null },
        c.chosen && !c.manual ? t('Chosen: {why}', { why: c.text }) : c.text,
      ),
    ),
    c.manual
      ? el('input', {
          type: 'checkbox',
          'data-live': c.login,
          'data-act': 'tick',
          'aria-label': t('Save {channel} live', { channel: c.name }),
          checked: c.chosen ? '' : null,
          onchange: (e) => on.tick(c.login, e.target.checked),
        })
      : null,
  );
