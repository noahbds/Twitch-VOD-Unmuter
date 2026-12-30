// Shared by every part of the extension. Pure: no state, no browser APIs.
import { isTwitchLogin } from './twitch-names.js';

/** The settings, as stored in the extension's storage.sync, and their defaults. */
export const DEFAULTS = Object.freeze({
  enabled: true,
  badge: true,
  recolor: true,
  saveAudio: true,
  saveMode: 'whole',
  keepDays: 60,
  saveQuality: 'high',
  maxStorageMB: 5000,
  autoOpenTab: true,
  autoFollowed: false,
  debug: false,
  notify: false,
  skipMuted: false,
  autoDownloads: 'all',
  deleteHeard: 'never',
  deleteHeardAfter: 1,
  liveSave: 'off',
  autoChannels: [],
  leftOut: [],
  channelRules: {},
});
/**
 * The ones about channels: the popup's Auto-save tab edits them.
 * `channelRules`: login -> { paused?: true, keepDays?, live?: true }, only for channels
 * with a rule (browsers keep at most 8 KB per synced setting).
 */
const CHANNEL_LISTS = ['autoChannels', 'leftOut', 'channelRules'];
/**
 * The ones the popup shows as controls, and a backup file may restore (the
 * ones about channels are handled on their own).
 */
export const SETTING_KEYS = Object.keys(DEFAULTS).filter((k) => !CHANNEL_LISTS.includes(k));
/** A fresh copy of the defaults (with lists of its own: never share those). */
export const defaultSettings = () => Object.assign({}, DEFAULTS, { autoChannels: [], leftOut: [], channelRules: {} });

/** Auto-save has something to do: saving is on, and channels are picked. */
export const autoSaveOn = (s) => !!s.saveAudio && (!!s.autoFollowed || (s.autoChannels || []).length > 0);

/** Of the channels you follow, those auto-save takes (`leftOut`: the ones you left out). */
export const followedTaken = (s, logins) => (logins || []).filter((c) => !(s.leftOut || []).includes(c));

/** The valid channel names of a list from outside the menu, each once, sorted. */
export const cleanLogins = (list) =>
  [
    ...new Set((Array.isArray(list) ? list : []).map((x) => String(x || '').toLowerCase()).filter(isTwitchLogin)),
  ].sort();

/**
 * The values the menu offers (src/pages/menu/menu.html) for the settings that are a
 * choice: anything else coming from outside the menu is dropped.
 */
const CHOICES = {
  saveMode: ['whole', 'unplayed'],
  saveQuality: ['original', 'high', 'small'],
  keepDays: [0, 7, 30, 60, 180],
  maxStorageMB: [0, 250, 500, 1000, 2000, 5000, 10000, 20000, 50000],
  autoDownloads: ['all', 'small'],
  deleteHeard: ['never', 'parts', 'all', 'end'],
  deleteHeardAfter: [0, 1, 3, 7],
  liveSave: ['off', 'auto', 'manual'],
};

/** Channel rules from outside the menu, or after a change: only valid ones that say something, sorted. */
export function cleanRules(rules) {
  const out = {};
  const given = rules && typeof rules === 'object' ? rules : {};
  for (const login of cleanLogins(Object.keys(given))) {
    const r = given[login] || {};
    const rule = {};
    if (r.paused === true) rule.paused = true;
    if (CHOICES.keepDays.includes(r.keepDays)) rule.keepDays = r.keepDays;
    if (r.live === true) rule.live = true;
    if (Object.keys(rule).length) out[login] = rule;
  }
  return out;
}
/** Whether auto-save is paused for a channel. */
export const isPaused = (s, login) => !!((s.channelRules || {})[login] || {}).paused;

/** What "Delete after I've watched it" (3.1.1 to 3.2.0, on or off) became. */
export const FROM_DELETE_WATCHED = 'all';

/**
 * Settings from outside the menu (a backup file, through the page): known
 * keys only, of the right type, with values the menu could have set.
 */
export function cleanSettings(incoming) {
  const out = {};
  if (!incoming || typeof incoming !== 'object') return out;
  for (const k of SETTING_KEYS) {
    if (!(k in incoming)) continue;
    const v = incoming[k];
    if (CHOICES[k]) {
      const value = typeof DEFAULTS[k] === 'number' ? Number(v) : v;
      if (CHOICES[k].includes(value)) out[k] = value;
    } else if (typeof v === typeof DEFAULTS[k]) out[k] = v;
  }
  if (incoming.deleteWatched === true && !('deleteHeard' in incoming)) out.deleteHeard = FROM_DELETE_WATCHED;
  if (Array.isArray(incoming.leftOut)) out.leftOut = cleanLogins(incoming.leftOut);
  if (incoming.channelRules && typeof incoming.channelRules === 'object')
    out.channelRules = cleanRules(incoming.channelRules);
  return out;
}
