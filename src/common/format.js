// Library (every bundle may use it). Pure: numbers, sizes, durations and
// dates as text, the same everywhere they are shown. `plural`, `clock` and
// `minutes` are for the logs too: always the same, whatever the language.
import { dateLocale, decimals, t, tn } from './translate.js';

/** "1 part", "3 parts". */
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** "a and b": names in a row. */
export const listed = (names) => names.join(t(' and '));

/** Bytes as megabytes: "3.4 MB" under 10 MB, "42 MB" from there. */
export const mb = (bytes) => t('{n} MB', { n: decimals(bytes / 1e6, bytes < 1e7 ? 1 : 0) });

/** Two digits: "05". */
const pad = (n) => String(Math.floor(n)).padStart(2, '0');
/** A position or a length as a clock: "4:05", "1:02:03". */
export function clock(s) {
  s = Math.max(0, Math.round(s || 0));
  const hh = Math.floor(s / 3600),
    mm = Math.floor((s % 3600) / 60),
    ss = s % 60;
  return hh ? `${hh}:${pad(mm)}:${pad(ss)}` : `${mm}:${pad(ss)}`;
}
/** A length in words: "42s", "3m 05s", "2h 04m". */
export function span(s) {
  s = Math.round(s);
  if (s < 60) return t('{s}s', { s });
  if (s < 3600) return t('{m}m {s}s', { m: Math.floor(s / 60), s: pad(s % 60) });
  return t('{h}h {m}m', { h: Math.floor(s / 3600), m: pad((s % 3600) / 60) });
}
/** Milliseconds as whole minutes: "12 min". */
export const minutes = (ms) => `${Math.max(0, Math.round(ms / 6e4))} min`;

/** How long ago a time was: "just now", "5 min ago", "3 h ago", "2 days ago". */
export const timeAgo = (time) => {
  const m = Math.round((Date.now() - time) / 6e4);
  return m < 1
    ? t('just now')
    : m < 60
      ? t('{n} min ago', { n: m })
      : m < 48 * 60
        ? t('{n} h ago', { n: Math.round(m / 60) })
        : tn(Math.round(m / 1440), '{n} day ago', '{n} days ago');
};
/** An age given in milliseconds: "less than an hour ago", "5 hours ago", "3 days ago". */
export function agoText(ms) {
  const hours = ms / 36e5;
  if (hours < 1) return t('less than an hour ago');
  if (hours < 48) return tn(Math.round(hours), '{n} hour ago', '{n} hours ago');
  return tn(Math.round(hours / 24), '{n} day ago', '{n} days ago');
}
/** A date and time, short: "Dec 3, 09:41" (the browser's own format); '' for none. */
export const when = (time) =>
  time
    ? new Date(time).toLocaleString(dateLocale(), {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
