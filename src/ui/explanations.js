// UI (page MAIN world, in ui.js): the words shown: verdicts, reasons, where
// the sound comes from, and the seek bar's tooltip lines.

import { settings, ui } from './ui-state.js';
import { PAGE_ADD_AUTO_CHANNEL, postToBridge } from '../common/messages.js';
import { agoText } from '../common/format.js';
import { dateLocale, t, tn } from '../common/translate.js';
import { h } from '../common/dom.js';

export const REPO = 'https://github.com/noahbds/vod-unmuter-extension';
const WHY_URL = REPO + '#how-long-twitch-keeps-the-original-audio';

/** What to say when the hook can't tell about this VOD (`playerResponding`: the player answers). */
export function unreachableMessage(playerResponding) {
  return playerResponding
    ? t(
        "VOD Unmuter reached Twitch's player, but it has not identified muted parts in this VOD's playlist. They stay muted. The playlist format may have changed: copy the diagnostic report and open an issue on GitHub.",
      )
    : t(
        "VOD Unmuter couldn't reach Twitch's player on this page, so muted parts stay muted. Reload the page. If it keeps happening, another extension may be starting the player first: copy the diagnostic report and open an issue on GitHub.",
      );
}

/** Short label of why a part is still muted (panel list). */
export const reasonShort = (reason) =>
  ({
    gone: t('deleted by Twitch'),
    skipped: t('deleted by Twitch'),
    network: t('not checked yet'),
    splice: t("sound didn't fit"),
    damaged: t('saved copy unusable'),
    checking: t('checking…'),
  })[reason];

/** How saved audio was kept, by its quality setting. */
export const qualityLabel = (quality) =>
  ({
    original: t('Saved in original quality (lossless)'),
    high: t('Saved in high quality (96 kbps)'),
    small: t('Saved in small size (64 kbps)'),
  })[quality];

/** "3 hours ago": when the stream ended, or null. */
const endedAgo = (st) => (st && st.endedAt ? agoText(Date.now() - st.endedAt) : null);

/**
 * How long Twitch keeps the sound of muted parts (README "How long Twitch
 * keeps the original audio").
 */
const kept = () =>
  t('how long Twitch keeps the sound depends on the channel, from minutes to several weeks after a stream');

/** Full explanation (seek bar tooltip). */
export function reasonText(reason, st) {
  const ago = endedAgo(st);
  switch (reason) {
    case 'gone':
      return (
        t('Twitch deleted the original sound here in every quality (checked: {qualities}).', {
          qualities: ((st && st.checkedQualities) || []).join(', ') || t('all'),
        }) +
        (ago
          ? ' ' +
            t("The stream ended {ago}; {kept}, and this part wasn't saved before Twitch deleted it.", {
              ago,
              kept: kept(),
            })
          : '')
      );
    case 'skipped':
      return t(
        'Not checked one by one: the stream ended {ago}, and none of {n} parts spread over the VOD still had its sound. It is still checked if you play it ({kept}).',
        { ago: ago || t('long ago'), n: (st && st.sampleSize) || 24, kept: kept() },
      );
    case 'network':
      return t("Twitch's video servers didn't answer when this part was checked. It is checked again automatically.");
    case 'splice':
      return t(
        "The original sound was found, but its timing didn't match the video, so it is kept muted to avoid a glitch.",
      );
    case 'damaged':
      return t("Your saved copy of this part couldn't be used, so it is kept muted.");
    default:
      return t('Still being checked.');
  }
}

/** Why most of a range's parts are still muted ('gone' if not said). */
export const mainReason = (r) =>
  Object.entries((r && r.reasons) || {})
    .sort((a, b) => b[1] - a[1])
    .map((x) => x[0])[0] || 'gone';

/** One or two lines on why the VOD isn't fully unmuted, most useful first. */
export function verdictLines(st) {
  const r = (st && st.reasons) || {};
  const lines = [];
  const ago = endedAgo(st);
  const hours = st && st.endedAt ? (Date.now() - st.endedAt) / 36e5 : null;
  const gone = (r.gone || 0) + (r.skipped || 0);
  if (r.network)
    lines.push({
      tone: 'wait',
      text: tn(
        r.network,
        "{n} part couldn't be checked: Twitch's video servers didn't answer. It is checked again automatically.",
        "{n} parts couldn't be checked: Twitch's video servers didn't answer. They are checked again automatically.",
      ),
    });
  if (gone) {
    let text;
    if (hours !== null && hours > 32) {
      text = tn(
        gone,
        'Twitch deleted the original sound of {n} part: the stream ended {ago}, and {kept}. Only audio saved before that can bring it back.',
        'Twitch deleted the original sound of {n} parts: the stream ended {ago}, and {kept}. Only audio saved before that can bring it back.',
        { ago, kept: kept() },
      );
    } else if (hours !== null) {
      text =
        tn(
          gone,
          "Twitch has started deleting this VOD's original sound (the stream ended {ago}): {n} part is already gone in every quality.",
          "Twitch has started deleting this VOD's original sound (the stream ended {ago}): {n} parts are already gone in every quality.",
          { ago },
        ) + (st.save && st.save.enabled ? ' ' + t('The rest is being saved on this computer.') : '');
    } else {
      text = tn(
        gone,
        'Twitch deleted the original sound of {n} part in every quality.',
        'Twitch deleted the original sound of {n} parts in every quality.',
      );
    }
    if (st.save && !st.save.enabled)
      text += ' ' + t('Saving is off in the extension menu, so nothing is kept for later.');
    const channelName = st.channel;
    const followed =
      channelName &&
      ((settings.autoChannels || []).includes(channelName) ||
        (settings.autoFollowed && (settings.followedLogins || []).includes(channelName)));
    if (followed && settings.saveAudio)
      text += ' ' + t('Auto-save is on for {channel}: its next VODs are saved in time.', { channel: channelName });
    const canSuggest = channelName && settings.saveAudio && !followed;
    lines.push({ tone: 'bad', text, why: true, suggest: canSuggest ? channelName : null });
  }
  if (r.splice || r.damaged)
    lines.push({
      tone: 'bad',
      text: tn(
        (r.splice || 0) + (r.damaged || 0),
        "{n} part had sound that couldn't be used (see the list).",
        "{n} parts had sound that couldn't be used (see the list).",
      ),
    });
  return lines;
}

/** The panel's verdict box (verdictLines), or null when there's nothing to say. */
export function verdictBox(st) {
  const lines = verdictLines(st);
  if (!lines.length) return null;
  return h(
    'div',
    { class: 'vu-verdict' },
    lines.map((l) =>
      h(
        'div',
        { class: 'vu-verdict-line vu-' + l.tone },
        l.text,
        l.why ? [' ', h('a', { class: 'vu-link', href: WHY_URL, target: '_blank', rel: 'noopener' }, t('Why?'))] : null,
        l.suggest
          ? h(
              'div',
              null,
              h(
                'button',
                {
                  class: 'vu-link',
                  onclick: (e) => {
                    e.stopPropagation();
                    postToBridge(window, PAGE_ADD_AUTO_CHANNEL, { login: l.suggest });
                    e.target.replaceWith(
                      h(
                        'span',
                        { class: 'vu-ok-c' },
                        t('✓ New VODs from {channel} will be saved in time (auto-save).', { channel: l.suggest }),
                      ),
                    );
                  },
                },
                t("Auto-save {channel}'s next VODs", { channel: l.suggest }),
              ),
            )
          : null,
      ),
    ),
  );
}

/** "Dec 12": when the VOD's audio was saved, or ''. */
const savedDate = (st) => {
  const s = st || ui.state;
  const time = s && s.save && s.save.savedAt;
  return time ? new Date(time).toLocaleDateString(dateLocale(), { month: 'short', day: 'numeric' }) : '';
};

/** Plain-language description of where a part's sound comes from. */
export function explainSource(src, st) {
  const s = st || ui.state;
  const watching = (s && s.quality) || t('this quality');
  const quality = src.quality;
  const date = savedDate(s);
  switch (src.kind) {
    case 'original':
      return {
        color: '#22c55e',
        name: t('Original {quality} file', { quality }),
        why: t('The unmuted file for the quality you are watching still exists.'),
      };
    case 'backup':
      return {
        color: '#22c55e',
        name: t("Twitch's unmuted backup ({quality})", { quality }),
        why: t('A spare unmuted copy Twitch kept next to the muted file.'),
      };
    case 'saved':
      return {
        color: '#a970ff',
        name: t('Saved copy on this computer'),
        why: date
          ? t('Saved by the extension on {date} while Twitch still had the original.', { date })
          : t('Saved by the extension while Twitch still had the original.'),
      };
    case 'other':
      return {
        color: '#38bdf8',
        name:
          src.quality === 'audio_only'
            ? t('Sound from the audio-only version')
            : t('Sound from the {quality} version', { quality }) +
              (/^(160|360)p/.test(quality) ? ' ' + t('(lower sound quality)') : ''),
        why: t(
          'Deleted in {quality}, still there in other qualities. Only the sound is borrowed; the picture stays {quality}.',
          { quality: watching },
        ),
      };
    default:
      return {
        color: '#38bdf8',
        name: t('Sound from the {quality} unmuted backup', { quality }),
        why: t('Only the sound is borrowed; the picture stays {quality}.', { quality: watching }),
      };
  }
}

/**
 * Hover text of the counter while checking: progress, then an early
 * verdict from the spread-out sample and from how old the stream is.
 */
export function checkingText(st, sample) {
  const lines = [
    st.found
      ? t('Checking muted segments: {done} of {muted} done, {found} can be unmuted so far.', {
          done: st.done || 0,
          muted: st.muted,
          found: st.found,
        })
      : t('Checking muted segments: {done} of {muted} done.', { done: st.done || 0, muted: st.muted }),
  ];
  if (sample) {
    if (!sample.found) {
      lines.push(
        t(
          'None of {n} segments spread over the whole VOD can be unmuted: the original sound looks deleted in every quality. Checking the rest to be sure…',
          { n: sample.size },
        ),
      );
    } else {
      lines.push(
        t('Early estimate: about {percent}% can be unmuted ({found} of {size} segments spread over the VOD).', {
          percent: Math.round((sample.found / sample.size) * 100),
          found: sample.found,
          size: sample.size,
        }),
      );
    }
  }
  if (st.endedAt) {
    const since = Date.now() - st.endedAt;
    if (since > (st.allGoneAfterH || 32) * 36e5) {
      lines.push(
        t('The stream ended {ago}. Twitch may have deleted the original sound already: {kept}.', {
          ago: agoText(since),
          kept: kept(),
        }),
      );
    }
  }
  return lines.join('\n\n');
}

/**
 * "Saved copy: …" line of the seek bar tooltip: is this part kept on this
 * computer, for when Twitch deletes the original?
 */
export function savedCopyText(r, st) {
  if (!r || r.kind === 'pending' || typeof r.saved !== 'number') return null;
  const s = st || ui.state || {};
  const sv = s.save || {};
  const n = r.segments;
  let text;
  if (r.saved >= n) text = t('yes');
  else if (r.saved > 0) text = tn(n, '{saved} of {n} segment', '{saved} of {n} segments', { saved: r.saved });
  else if ((r.removedWatched || 0) + (r.removedBehind || 0) >= n)
    text = r.removedBehind ? t("removed (you're past this part)") : t('removed after you watched it');
  else if (!sv.enabled) text = t('none (saving is off)');
  else if (!r.restored) text = t('none');
  else text = sv.mode === 'whole' ? t('not yet') : t('none');
  const removed = (r.removedWatched || 0) + (r.removedBehind || 0);
  if (r.saved > 0 && r.saved < n && removed) text += ', ' + t('{n} removed (behind where you are)', { n: removed });
  return text;
}

/** "Dec 29, 2:30 PM". */
const dayAndTime = (time) =>
  new Date(time).toLocaleString(dateLocale(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/**
 * What "Delete saved audio" does with a VOD's saved audio (`sv`: the state's
 * `save`), or with that of one muted part (`r`), once you heard it, or null.
 * It waits for the VOD to be closed.
 */
export function deletionText(sv, r, now = Date.now()) {
  const planned = sv && sv.deleted;
  if (planned && planned.whole) {
    if (r && !r.saved) return null;
    return planned.at > now
      ? t("You've heard this VOD: its saved audio is deleted on {date}, unless you play it again.", {
          date: dayAndTime(planned.at),
        })
      : t("You've heard this VOD: its saved audio is deleted once you close it.");
  }
  const heard = r ? (r.heard || []).length : (sv && sv.heard) || 0;
  const total = r ? r.segments : (sv && sv.saved) || 0;
  if (!heard) return null;
  if (planned) {
    const at = r ? planned.at + r.heard[0] - sv.heardFirst : planned.at;
    return at > now
      ? tn(
          heard,
          '{n} of {total} segments heard: deleted from {date}, unless you play it again.',
          '{n} of {total} segments heard: deleted from {date}, unless you play them again.',
          { total, date: dayAndTime(at) },
        )
      : tn(
          heard,
          '{n} of {total} segments heard: deleted once you close this VOD.',
          '{n} of {total} segments heard: deleted once you close this VOD.',
          { total },
        );
  }
  return !r && sv.deleteHeard === 'all' && !sv.pinned
    ? tn(
        heard,
        "{n} of {total} saved segments heard: all are deleted once you've heard 90% of them.",
        "{n} of {total} saved segments heard: all are deleted once you've heard 90% of them.",
        { total },
      )
    : null;
}

/** The "Saved copy:" line for a range (savedCopyText), and when it is deleted; or null. */
export function savedCopyLine(r, st) {
  const text = savedCopyText(r, st);
  if (!text) return null;
  const deletion = deletionText((st || ui.state || {}).save, r);
  return h(
    'div',
    { class: 'vu-src-why vu-saved-line' },
    h('b', null, t('Saved copy:') + ' '),
    text,
    deletion ? h('div', null, deletion) : null,
  );
}

/** "· via 720p60" when part of a range's sound comes from another quality. */
export function viaText(r) {
  const others = [
    ...new Set((r.sources || []).filter((s) => s.kind === 'other' || s.kind === 'other-backup').map((s) => s.quality)),
  ];
  return others.length
    ? h('span', { class: 'vu-via' }, ' · ' + t('via {qualities}', { qualities: others.join(', ') }))
    : null;
}
