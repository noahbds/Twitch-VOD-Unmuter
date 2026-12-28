// UI (page MAIN world, in ui.js): the control bar's counter button, its
// dropdown panel, click-to-seek and keyboard access.

import { ui } from './ui-state.js';
import { keepControlsShown } from './keep-controls.js';
import { PAGE_DELETED, PAGE_OPEN_MENU, postToBridge } from '../common/messages.js';
import { diagButton } from './diagnostics.js';
import {
  checkingText,
  deletionText,
  mainReason,
  qualityLabel,
  reasonShort,
  REPO,
  unreachableMessage,
  verdictBox,
  viaText,
} from './explanations.js';
import { clock, mb, span } from '../common/format.js';
import { h } from '../common/dom.js';
import { t, tn } from '../common/translate.js';
import { speakerIcon } from './speaker-icon.js';

/** Moves the player to `sec`; the next few seconds of position reports are ignored. */
export function seekToTime(sec) {
  const v = typeof document !== 'undefined' && document.querySelector('video');
  if (!v) return;
  ui.manualSeekUntil = Date.now() + 3000;
  v.currentTime = Math.max(0, sec);
  ui.currentTime = v.currentTime;
  highlightCurrentRange();
}

/** Jumps to the next (`delta` > 0) or previous muted part, going round at the ends. */
function stepRange(delta) {
  const ranges = ui.state && ui.state.ranges;
  if (!Array.isArray(ranges) || !ranges.length) return;
  const at = ui.currentTime || 0;
  let target = null;
  if (delta > 0) target = ranges.find((r) => r.start > at + 1) || ranges[0];
  else {
    for (let i = ranges.length - 1; i >= 0; i--) {
      if (ranges[i].start < at - 2) {
        target = ranges[i];
        break;
      }
    }
    if (!target) target = ranges[ranges.length - 1];
  }
  if (target) seekToTime(target.start);
}

/** Marks the panel's row of the part being played. */
export function highlightCurrentRange() {
  if (!ui.badge || !ui.badge.querySelectorAll) return;
  const at = ui.currentTime;
  for (const row of ui.badge.querySelectorAll('.vu-row')) {
    const start = Number(row.getAttribute && row.getAttribute('data-start'));
    const end = Number(row.getAttribute && row.getAttribute('data-end'));
    const active = Number.isFinite(start) && Number.isFinite(end) && at >= start && at < end;
    if (row.classList) row.classList.toggle('vu-row-current', active);
  }
}

/**
 * Opens the panel, brought up to date, or closes it (giving focus back to the
 * button if `returnFocus`). While open, the player's controls stay shown.
 */
export function setPanelPinned(open, returnFocus) {
  ui.pinned = !!open;
  if (!ui.badge) return;
  ui.badge.classList.toggle('vu-open', ui.pinned);
  keepControlsShown(ui.pinned);
  if (ui.pinned && ui.panelStale) {
    ui.badgeVersion = -1;
    renderBadge();
  }
  const btn = ui.badge.querySelector('.vu-btn');
  if (btn) {
    btn.setAttribute('aria-expanded', String(ui.pinned));
    if (!ui.pinned && returnFocus) btn.focus();
  }
}

/**
 * A muted part is saved on this computer: every one of its segments is (or
 * plays from its saved copy), so it stays unmuted once Twitch deletes the
 * original.
 */
const isSaved = (r) =>
  r.restored && (r.saved >= r.segments || (!!(r.sources || []).length && r.sources.every((x) => x.kind === 'saved')));

/**
 * The dot of a part in the list: gray not checked yet, yellow checked again
 * soon, red still muted, purple saved here, green unmuted but not (all) saved.
 */
export function dotColor(r) {
  if (r.kind === 'pending') return '#8a8a93';
  if (r.kind === 'wait') return '#facc15';
  if (!r.restored) return '#e84848';
  return isSaved(r) ? '#a970ff' : '#22c55e';
}

/**
 * Draws the counter button and its panel, when the state changed. The
 * existing button and .vu-spin stay mounted in the DOM so the CSS rotation
 * never resets every 250 ms as progress ticks. When the panel is closed,
 * its contents (one row per muted part) aren't rebuilt on every progress tick:
 * it's marked stale and rebuilt when it opens (setPanelPinned).
 */
export function renderBadge() {
  if (ui.badgeVersion === ui.version || !ui.badge) return;
  ui.badgeVersion = ui.version;
  const state = ui.state;
  const prevBtn = ui.badge.querySelector && ui.badge.querySelector('.vu-btn');
  const prevSpin = prevBtn && prevBtn.querySelector && prevBtn.querySelector('.vu-spin');
  const prevInner = ui.badge.querySelector && ui.badge.querySelector('.vu-panel-inner');
  const prevScroll = prevInner ? prevInner.scrollTop : 0;

  const toggle = (e) => {
    e.stopPropagation();
    setPanelPinned(!ui.pinned, false);
  };

  if (state.type === 'unreachable') {
    const playerResponding = ui.playerHellos > 0;
    ui.badge.replaceChildren(
      h(
        'button',
        {
          class: 'vu-btn',
          'aria-haspopup': 'true',
          'aria-expanded': String(ui.pinned),
          onclick: toggle,
          'aria-label': playerResponding
            ? t('VOD Unmuter reached this player but found no muted playlist segments')
            : t('VOD Unmuter is not active on this player'),
        },
        h('span', { class: 'vu-part-c' }, '⚠'),
        h('span', null, playerResponding ? t('Check playlist') : t('Not active')),
      ),
      h(
        'div',
        {
          class: 'vu-panel',
          role: 'region',
          'aria-label': t('VOD Unmuter details'),
          onclick: (e) => e.stopPropagation(),
        },
        h(
          'div',
          { class: 'vu-panel-inner' },
          h('div', { class: 'vu-verdict-line vu-warn' }, unreachableMessage(playerResponding)),
          h(
            'div',
            { style: 'display:flex;gap:14px;margin-top:8px' },
            playerResponding
              ? null
              : h('button', { class: 'vu-link', onclick: () => location.reload() }, t('Reload the page')),
            diagButton(),
            settingsButton(),
            h(
              'a',
              { class: 'vu-link', href: REPO + '/issues', target: '_blank', rel: 'noopener' },
              t('Open an issue ↗'),
            ),
          ),
        ),
      ),
    );
    return;
  }

  if (state.type === 'restricted') {
    const open = () => {
      const v = document.querySelector('video');
      const s = v && v.currentTime > 1 ? Math.floor(v.currentTime) : 0;
      const at = s ? `?t=${Math.floor(s / 3600)}h${Math.floor((s % 3600) / 60)}m${s % 60}s` : '';
      window.open(`https://www.twitch.tv/videos/${ui.vodId}${at}`, '_blank', 'noopener');
    };
    const mobile = /\/\/m\./.test(state.origin || '');
    ui.badge.replaceChildren(
      h(
        'button',
        {
          class: 'vu-btn',
          'aria-haspopup': 'true',
          'aria-expanded': String(ui.pinned),
          onclick: toggle,
          'aria-label': tn(
            state.muted,
            '{n} muted segment: open on twitch.tv to unmute it',
            '{n} muted segments: open on twitch.tv to unmute them',
          ),
        },
        h('span', { class: 'vu-part-c' }, speakerIcon(false)),
        h('span', null, tn(state.muted, '{n} muted', '{n} muted')),
      ),
      h(
        'div',
        {
          class: 'vu-panel',
          role: 'region',
          'aria-label': t('VOD Unmuter details'),
          onclick: (e) => e.stopPropagation(),
        },
        h(
          'div',
          { class: 'vu-panel-inner' },
          h(
            'div',
            { class: 'vu-note', style: 'margin-top:0' },
            mobile
              ? t(
                  'Twitch only gives the original sound of muted parts to www.twitch.tv, not to the mobile site. Open this VOD on twitch.tv (same moment) to hear them. On a phone, use "Request desktop site".',
                )
              : t(
                  'Twitch only gives the original sound of muted parts to www.twitch.tv, not to embedded players. Open this VOD on twitch.tv (same moment) to hear them.',
                ),
          ),
          h('button', { class: 'vu-link', onclick: open }, t('Open on twitch.tv ↗')),
        ),
      ),
    );
    return;
  }

  const checking = state.type === 'checking';
  const { restored, muted } = state;
  const cls = restored === muted ? 'vu-ok-c' : restored ? 'vu-part-c' : 'vu-no-c';
  const pct = state.mutedSeconds ? Math.round((state.restoredSeconds / state.mutedSeconds) * 100) : 0;

  let button;
  if (checking) {
    const done = Math.round(((state.done || 0) / state.muted) * 100);
    const sample = state.sample && state.sample.size && state.sample.done >= state.sample.size ? state.sample : null;
    const looksGone = !!sample && !sample.found;
    const title = checkingText(state, sample);
    if (!looksGone && prevBtn && prevSpin) {
      prevBtn.className = 'vu-btn';
      prevBtn.setAttribute('title', title);
      prevBtn.setAttribute('aria-expanded', String(ui.pinned));
      let label = prevBtn.querySelector && prevBtn.querySelector('.vu-pct');
      if (label) label.textContent = `${done}%`;
      else prevBtn.replaceChildren(prevSpin, h('span', { class: 'vu-pct' }, `${done}%`));
      button = prevBtn;
    } else {
      const spin = h('div', { class: 'vu-spin', style: `animation-delay:-${Date.now() % 800}ms` });
      button = h(
        'button',
        {
          class: 'vu-btn' + (looksGone ? ' vu-gone' : ''),
          title,
          'aria-haspopup': 'true',
          'aria-expanded': String(ui.pinned),
          onclick: toggle,
        },
        looksGone ? h('span', { class: 'vu-no-c' }, speakerIcon(false)) : spin,
        h('span', { class: 'vu-pct' }, `${done}%`),
      );
    }
  } else {
    button = h(
      'button',
      {
        class: 'vu-btn',
        'aria-haspopup': 'true',
        'aria-expanded': String(ui.pinned),
        title: t('Unmuted {restored} of {muted} muted segments', { restored, muted }),
        onclick: toggle,
      },
      h('span', { class: cls }, speakerIcon(restored > 0)),
      h('span', null, restored, h('span', { class: 'vu-of' }, ` / ${muted}`)),
    );
  }
  if (!state.ranges) {
    if (button !== prevBtn) ui.badge.replaceChildren(button);
    return;
  }
  const prevPanel = ui.badge.querySelector && ui.badge.querySelector('.vu-panel');
  ui.panelStale = button === prevBtn && !!prevPanel && !ui.pinned;
  if (ui.panelStale) return;

  const inner = h(
    'div',
    { class: 'vu-panel-inner' },
    checking
      ? h(
          'div',
          { class: 'vu-verdict' },
          h(
            'div',
            { class: 'vu-verdict-line vu-wait' },
            checkingText(state, state.sample && state.sample.done >= state.sample.size ? state.sample : null)
              .split('\n\n')
              .join(' '),
          ),
        )
      : verdictBox(state),
    h(
      'div',
      { class: 'vu-stats' },
      state.quality ? [h('span', null, t('Quality')), h('span', null, state.quality)] : null,
      h('span', null, t('Muted segments')),
      h('span', null, muted),
      h('span', null, t('Unmuted')),
      h('span', { class: 'vu-ok-c' }, restored),
      state.fromOther ? [h('span', null, t('…using other qualities')), h('span', null, state.fromOther)] : null,
      state.fromSaved ? [h('span', null, t('…using your saved copy')), h('span', null, state.fromSaved)] : null,
      checking ? [h('span', null, t('Checked so far')), h('span', null, `${state.done || 0} / ${muted}`)] : null,
      h('span', null, checking ? t('Muted so far') : t('Still muted')),
      h(
        'span',
        { class: muted - restored ? 'vu-no-c' : '' },
        checking ? (state.done || 0) - restored : muted - restored,
      ),
      state.unknown
        ? [h('span', null, t('…not checked yet (network problem, retrying)')), h('span', null, state.unknown)]
        : null,
      h('span', null, t('Audio restored')),
      h('span', null, `${span(state.restoredSeconds)} / ${span(state.mutedSeconds)}`),
    ),
    h(
      'div',
      { class: 'vu-meter', title: t('{percent}% of the muted time restored', { percent: pct }) },
      h('div', { style: `width:${pct}%` }),
    ),
    savedSection(),
    state.ranges.length > 1
      ? h(
          'div',
          { class: 'vu-list-head' },
          h('div', { class: 'vu-list-title' }, t('Muted parts of this VOD')),
          h(
            'span',
            { class: 'vu-step-btns' },
            h(
              'button',
              {
                class: 'vu-link',
                title: t('Jump to previous muted part'),
                onclick: (e) => {
                  e.stopPropagation();
                  stepRange(-1);
                },
              },
              t('‹ Prev'),
            ),
            h(
              'button',
              {
                class: 'vu-link',
                title: t('Jump to next muted part'),
                onclick: (e) => {
                  e.stopPropagation();
                  stepRange(1);
                },
              },
              t('Next ›'),
            ),
          ),
        )
      : h('div', { class: 'vu-list-title' }, t('Muted parts of this VOD')),
    state.ranges.map((r) => {
      const label = r.restored ? span(r.end - r.start) : reasonShort(mainReason(r)) || t('still muted');
      const active = ui.currentTime >= r.start && ui.currentTime < r.end;
      return h(
        'div',
        {
          class: 'vu-row' + (active ? ' vu-row-current' : ''),
          role: 'button',
          tabindex: '0',
          'data-start': String(r.start),
          'data-end': String(r.end),
          title:
            t('Jump to {time}', { time: clock(r.start) }) + (isSaved(r) ? ' · ' + t('saved on this computer') : ''),
          'aria-label': [
            t('Jump to {time}', { time: `${clock(r.start)} – ${clock(r.end)}` }),
            r.restored && (isSaved(r) ? t('unmuted and saved') : t('unmuted')),
            label,
          ]
            .filter(Boolean)
            .join(', '),
          onclick: () => seekToTime(r.start),
          onkeydown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              seekToTime(r.start);
            }
          },
        },
        h('span', { class: 'vu-dot', style: `background:${dotColor(r)}` }),
        h('span', null, `${clock(r.start)} – ${clock(r.end)}`),
        h('span', { class: 'vu-len' }, label, viaText(r)),
      );
    }),
    restored < muted
      ? h(
          'div',
          { class: 'vu-sub', style: 'margin-top:8px' },
          t('Hover a red part of the seek bar to see why it is still muted.'),
        )
      : null,
    h('div', { style: 'display:flex;gap:14px;margin-top:8px' }, diagButton(), settingsButton()),
  );

  if (button === prevBtn && prevPanel) {
    prevPanel.replaceChildren(inner);
  } else {
    const panel = h(
      'div',
      {
        class: 'vu-panel',
        role: 'region',
        'aria-label': t('VOD Unmuter details'),
        onclick: (e) => e.stopPropagation(),
      },
      inner,
    );
    ui.badge.replaceChildren(button, panel);
  }
  if (prevScroll) inner.scrollTop = prevScroll;
}

/** Opens the extension's menu on its Settings tab (background/open-menu.js). */
function settingsButton() {
  return h(
    'button',
    {
      class: 'vu-link',
      title: t("Open VOD Unmuter's settings"),
      onclick: (e) => {
        e.stopPropagation();
        postToBridge(window, PAGE_OPEN_MENU, { tab: 'settings' });
      },
    },
    '⚙ ' + t('Settings'),
  );
}

/** "Saved on this computer" part of the panel. */
function savedSection() {
  const state = ui.state;
  const sv = state && state.save;
  if (!sv) return null;
  /** - Auto-save leaves it alone once deleted, until you ask for it again. */
  const send = (type, extra) => (e) => {
    e.stopPropagation();
    if (ui.channel) ui.channel.postMessage(Object.assign({ type, vodKey: state.vodKey }, extra || {}));
    if (ui.vodId && (type === 'deleteSaved' || type === 'saveNow'))
      postToBridge(window, PAGE_DELETED, { vodId: ui.vodId, undo: type === 'saveNow' });
  };
  const link = (label, type, extra) => h('button', { class: 'vu-link', onclick: send(type, extra) }, label);
  let body;
  if (!sv.enabled && !sv.forced) {
    body = [
      h(
        'div',
        { class: 'vu-sub' },
        t(
          'Saving is off. Turn on "Save audio for later" in the extension menu to keep VODs unmuted after Twitch deletes the originals (from minutes to several weeks after the stream, depending on the channel).',
        ),
      ),
    ];
    if (sv.saved)
      body.push(
        h(
          'div',
          { class: 'vu-sub' },
          tn(
            sv.saved,
            'Still saved from before: {n} segment · {size}',
            'Still saved from before: {n} segments · {size}',
            { size: mb(sv.bytes) },
          ),
        ),
      );
    if (sv.savable > sv.saved) body.push(link(t('Save this VOD'), 'saveNow', { forceWhole: true }));
  } else if (sv.paused && !sv.saved) {
    body = [
      h('div', { class: 'vu-sub' }, t('Deleted. Nothing is saved for this VOD.')),
      sv.savable ? link(t('Save it again'), 'saveNow') : null,
    ];
  } else if (sv.active) {
    const p = sv.savable ? Math.round((sv.saved / sv.savable) * 100) : 0;
    body = [
      h(
        'div',
        null,
        tn(sv.savable, 'Saving… {saved} / {n} segment', 'Saving… {saved} / {n} segments', { saved: sv.saved }),
      ),
      h('div', { class: 'vu-meter vu-meter-save' }, h('div', { style: `width:${p}%` })),
    ];
  } else if (sv.limitReached && sv.saved < sv.savable) {
    body = [
      h(
        'div',
        null,
        tn(sv.savable, '{saved} / {n} segment saved', '{saved} / {n} segments saved', { saved: sv.saved }),
        sv.bytes ? h('span', { class: 'vu-sub' }, ` · ${mb(sv.bytes)}`) : null,
      ),
      h(
        'div',
        { class: 'vu-no-c', style: 'font-size:12px' },
        sv.storageFull
          ? t(
              "Your browser's storage for twitch.tv is full (the disk is nearly full, or the browser's own limit). Free some disk space or delete saved VODs in the extension menu.",
            )
          : t('Storage limit reached ({limit}). Raise it or pick a smaller saved quality in the extension menu.', {
              limit: sv.maxMB >= 1000 ? t('{n} GB', { n: sv.maxMB / 1000 }) : t('{n} MB', { n: sv.maxMB }),
            }),
      ),
      sv.saved ? link(t('Delete saved audio for this VOD'), 'deleteSaved') : null,
    ];
  } else if (!sv.saved && !sv.savable) {
    body = [h('div', { class: 'vu-sub' }, t('Nothing to save: Twitch already deleted the originals.'))];
  } else {
    const all = sv.saved >= sv.savable;
    const aheadOnly = sv.mode !== 'whole' && !sv.forced;
    const deletion = deletionText(sv);
    body = [
      h(
        'div',
        { style: 'display:flex;justify-content:space-between;align-items:baseline;gap:8px' },
        h(
          'span',
          null,
          h('span', { class: all ? 'vu-save-c' : '' }, `${sv.saved} / ${sv.savable}`),
          ' ' + tn(sv.savable, 'segment saved', 'segments saved'),
          sv.bytes ? h('span', { class: 'vu-sub' }, ` · ${mb(sv.bytes)}`) : null,
        ),
        sv.saved
          ? h(
              'button',
              {
                class: 'vu-link',
                style: 'margin-top:0;white-space:nowrap',
                title: sv.pinned
                  ? t('Unpin: allow automatic deletion again')
                  : t('Pin: never delete this VOD automatically'),
                'aria-pressed': String(!!sv.pinned),
                onclick: send('pinSaved', { pinned: !sv.pinned }),
              },
              sv.pinned ? '📌 ' + t('Pinned') : '📍 ' + t('Pin'),
            )
          : null,
      ),
      sv.compressing
        ? h('div', { class: 'vu-sub' }, t('Compressing… {done} / {total}', sv.compressing))
        : h(
            'div',
            { class: 'vu-sub' },
            sv.aac === false && sv.quality !== 'original'
              ? t("Saved in original quality (lossless): this browser can't compress audio")
              : qualityLabel(sv.quality) || '',
          ),
      h(
        'div',
        { class: 'vu-sub' },
        all
          ? sv.pinned
            ? t('Pinned: kept on this computer forever.')
            : deletion || t('This VOD stays unmuted after Twitch deletes the originals.')
          : aheadOnly
            ? t(
                'Only parts ahead of where you are are kept (after 20 s of playback there). Rewinding to an earlier part plays muted once Twitch deletes the original.',
              )
            : t('The rest will be saved while you watch.'),
      ),
      deletion && !all ? h('div', { class: 'vu-sub' }, deletion) : null,
      !all && aheadOnly && sv.savable > sv.saved ? link(t('Save whole VOD'), 'saveNow', { forceWhole: true }) : null,
      sv.saved
        ? h(
            'div',
            { class: 'vu-save-actions' },
            link(t('Delete saved audio for this VOD'), 'deleteSaved'),
            h(
              'button',
              {
                class: 'vu-link',
                onclick: (e) => {
                  e.stopPropagation();
                  window.open(
                    `https://www.twitch.tv/robots.txt#vod-unmuter-backup&vod=${encodeURIComponent(state.vodKey)}`,
                    '_blank',
                    'noopener',
                  );
                },
              },
              t('Export to a file'),
            ),
          )
        : null,
    ];
  }
  return h('div', { class: 'vu-save' }, h('div', { class: 'vu-list-title' }, t('Saved on this computer')), body);
}

/**
 * Next to the settings gear in the control bar; floating in the top-left
 * corner if the player has no gear (some embeds).
 */
export function placeBadge(player) {
  const gear = player.querySelector('[data-a-target="player-settings-button"]');
  const row = gear && gear.closest('.player-controls__right-control-group');
  let slot = gear;
  while (slot && row && slot.parentElement !== row) slot = slot.parentElement;
  if (slot && row) {
    ui.badge.classList.remove('vu-floating');
    if (ui.badge.nextSibling !== slot) slot.parentElement.insertBefore(ui.badge, slot);
  } else {
    ui.badge.classList.add('vu-floating');
    if (ui.badge.parentNode !== player) player.append(ui.badge);
  }
}
