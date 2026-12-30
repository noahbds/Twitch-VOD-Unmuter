// Menu, Auto-save tab, dev version only (dev-debugging): turns the prototype of
// saving during the stream on (docs/IDEAS.md, 21). Not translated: the real
// switch comes with step 5.
import { h as el } from '../../../common/dom.js';
import { LIVE_REASONS } from '../../../common/live-choice.js';
import { cleanRules } from '../../../common/settings-defaults.js';
import { $, api } from '../../page-parts/background-request.js';
import { confirmBox } from '../../page-parts/confirm-box.js';

const MODES = [
  ['off', 'Off'],
  ['auto', 'Automatic'],
  ['manual', 'I choose'],
];
const WARNING = [
  'Twitch often deletes the sound as soon as it mutes a VOD. With this on, the sound is saved while the stream is still live, for channels that often lose it.',
  'Downloads: about 100 MB per hour of stream. Avoid it on a limited connection.',
  'Space: up to 4 GB. This prototype deletes nothing by itself.',
  'Your computer must be on, with the browser open, during the stream.',
];

/** The channel rules with `live` set as `ticks` ({ login: boolean }) say. */
export function withTicks(rules, ticks) {
  const out = Object.assign({}, rules);
  for (const [login, on] of Object.entries(ticks))
    out[login] = Object.assign({}, out[login], { live: on ? true : undefined });
  return cleanRules(out);
}

/** Changes the mode. The first time channels are chosen by hand, those automatic chose are ticked. */
async function setMode(mode, was) {
  if (
    was === 'off' &&
    !(await confirmBox({
      title: 'Save during the stream?',
      text: WARNING.flatMap((line, i) => (i ? [el('br'), el('br'), line] : [line])),
      button: 'Turn on',
    }))
  )
    return;
  const change = { liveSave: mode };
  if (mode === 'manual') {
    const { channelRules } = await api.storage.sync.get({ channelRules: {} });
    const { liveState } = await api.storage.local.get({ liveState: null });
    const chosen = ((liveState && liveState.choices) || []).filter((c) => c.chosen);
    if (!Object.values(channelRules).some((r) => r.live))
      change.channelRules = withTicks(channelRules, Object.fromEntries(chosen.map((c) => [c.login, true])));
  }
  await api.storage.sync.set(change);
}

/** Ticks a channel, or not. */
async function tick(login, on) {
  const { channelRules } = await api.storage.sync.get({ channelRules: {} });
  await api.storage.sync.set({ channelRules: withTicks(channelRules, { [login]: on }) });
}

/** What was drawn last: the same isn't drawn again (an open list would close). */
let drawn = '';
/** Draws the choice, and with "I choose", a tick per channel. `rows`: the tab's channels. */
export async function drawLiveSave(rows) {
  const box = $('liveSaveDev');
  const { devInstall, liveState } = await api.storage.local.get({ devInstall: false, liveState: null });
  box.hidden = !devInstall;
  if (!devInstall) return;
  const { liveSave, channelRules } = await api.storage.sync.get({ liveSave: 'off', channelRules: {} });
  const why = new Map(((liveState && liveState.choices) || []).map((c) => [c.login, c]));
  const now = JSON.stringify([liveSave, channelRules, [...why.values()], rows.map((r) => [r.login, r.kind])]);
  if (now === drawn) return;
  drawn = now;
  const mode = el(
    'select',
    {
      id: 'liveSaveMode',
      onchange: async () => {
        await setMode(mode.value, liveSave);
        drawn = '';
        await drawLiveSave(rows);
      },
    },
    MODES.map(([value, text]) => el('option', { value }, text)),
  );
  mode.value = liveSave;
  const known = rows.filter((r) => r.kind !== 'leftOut');
  box.replaceChildren(
    el(
      'div',
      { class: 'row' },
      el(
        'label',
        { for: 'liveSaveMode' },
        el('strong', null, 'dev · Save during the stream'),
        el(
          'small',
          null,
          liveSave === 'auto'
            ? `Saved live: ${
                [...why.values()]
                  .filter((c) => c.chosen)
                  .map((c) => c.login)
                  .join(', ') || 'no channel lost sound yet'
              }`
            : 'Prototype: see the Dev page, Live saving tab',
        ),
      ),
      mode,
    ),
    ...(liveSave === 'manual'
      ? known.map((r) =>
          el(
            'label',
            { class: 'row' },
            el('span', null, r.name, el('small', null, why.get(r.login) ? losses(why.get(r.login)) : '')),
            el('input', {
              type: 'checkbox',
              'data-live': r.login,
              checked: (channelRules[r.login] || {}).live ? '' : null,
              onchange: (e) => tick(r.login, e.target.checked),
            }),
          ),
        )
      : []),
  );
}
/** What is known of a channel's losses, next to its tick. */
const losses = (c) =>
  c.lost ? `lost ${c.lost} parts lately` : c.muted ? LIVE_REASONS.whole : LIVE_REASONS[c.vods ? 'unmuted' : 'unknown'];
