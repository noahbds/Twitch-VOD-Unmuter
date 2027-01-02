// Library: the page UI (src/ui/) and the menu. Pure: the GitHub issue a problem
// is reported in, filled in from the diagnostic report. The form it fills is
// .github/ISSUE_TEMPLATE/1-problem.yml: its field ids are the names used here.

export const REPO = 'https://github.com/noahbds/Twitch-VOD-Unmuter';

/**
 * Longest address opened. Measured 2026-12-29: signed out, GitHub answers 6000
 * characters (it repeats the address in its sign-in page's), 7500 is an error.
 */
export const MAX_URL = 5500;
/** Longest log line kept: some hold a token-like file name of 1000+ characters. */
const MAX_LINE = 220;

/** "Firefox 140 (macOS)": the browser, its major version and the system. */
export function browserName(uaString) {
  const ua = uaString || (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const m = ua.match(/Firefox\/([\d.]+)/) || ua.match(/Edg\/([\d.]+)/) || ua.match(/Chrome\/([\d.]+)/);
  const name = /Firefox/.test(ua) ? 'Firefox' : /Edg\//.test(ua) ? 'Edge' : 'Chrome';
  const os = /Mac OS X/.test(ua)
    ? 'macOS'
    : /Windows/.test(ua)
      ? 'Windows'
      : /Android/.test(ua)
        ? 'Android'
        : /Linux/.test(ua)
          ? 'Linux'
          : 'other';
  return `${name} ${m ? m[1].split('.')[0] : '?'} (${os})`;
}

/** Longest line kept before the log: the self-check can list several problems. */
const MAX_HEAD_LINE = 900;

/** `line`, shortened when it is longer than `max`. */
const cut = (line, max) => (line.length > max ? line.slice(0, max) + '…' : line);

/** The channel of the VOD being watched, from the report's "(playing)" line; '' if unknown. */
const watchedChannel = (head) =>
  (/^ {2}- \w+ job (\S+)(?: \d{4}-\d\d-\d\d)? · .*\(playing\)/m.exec(head.join('\n')) || [])[1] || '';

/**
 * Takes the other VODs and channels out of a line about running saves or of the
 * log (how they are named: hook/base/log-names.js, twitch-files.js parseVodKey).
 * `own`: the watched VOD's number and channel, which stay.
 * 1. "channel 2026-11-22", "channel · Source", and what a full storage deleted;
 * 2. a VOD's folder name, "<hash>_<channel>_<id>_<time>";
 * 3. "VOD 123";
 * 4. the lists of channels in a line about settings.
 */
export function withoutOthers(line, own) {
  const other = (channel, whole, instead) => (channel === own.channel ? whole : instead);
  const clean = line
    .replace(/([\w-]+) \d{4}-\d\d-\d\d\b/g, (all, channel) => other(channel, all, 'another VOD'))
    .replace(/( job |: )([\w-]+)(?= · )/g, (all, before, channel) => other(channel, all, before + 'another VOD'))
    .replace(/(to make room: )([\w-]+)$/, (all, before, channel) => other(channel, all, before + 'another VOD'))
    .replace(/\b[0-9a-f]{6,}_(\w+)_\d+_\d+/g, (all, channel) => other(channel, all, 'another-VOD'))
    .replace(/\bVOD (\d+)/g, (all, id) => (id === own.vod ? all : 'another VOD'));
  if (!/settings (changed|loaded): /.test(clean)) return clean;
  return clean.replace(/\[[^\]]*\]/g, '[…]').replace(/\{(?:[^{}]|\{[^{}]*\})*\}/g, '{…}');
}

/** Makes the head shorter by a line: the details ("  - …") first, from the last one. */
function dropLine(head) {
  const i = head.findLastIndex((l) => l.startsWith('  - '));
  head.splice(i < 0 ? head.length - 1 : i, 1);
}

/** The report's two parts: what it says first, and its log. */
function partsOf(text) {
  const [head, log = ''] = text.split(/\n+```\n/);
  return {
    head: head.split('\n'),
    log: log
      .replace(/\n?```\s*$/, '')
      .split('\n')
      .filter(Boolean),
  };
}

/** The report as it goes in the issue, with the log lines at `kept`. */
function shortReport(head, log, kept) {
  if (!log.length) return head.join('\n');
  const left = log.length - kept.size;
  const note = left ? ` (${left} of ${log.length} lines left out: "Copy report" in the extension's menu has them)` : '';
  const lines = log.filter((_, i) => kept.has(i));
  return `${head.join('\n')}\n\n<details><summary>Log${note}</summary>\n\n\`\`\`\n${lines.join('\n')}\n\`\`\`\n\n</details>`;
}

/**
 * The address of a new issue, its form filled in from the diagnostic report
 * (`text`). Issues are public, and the address has a limited length:
 * - auto-save's lines about VODs (their channels) are left out, except failures;
 * - other VODs and channels aren't named (withoutOthers);
 * - the log is shortened: warnings and errors first, then the newest lines.
 */
export function issueUrl(text) {
  const parts = partsOf(text);
  const [, version = '', browser = ''] = /^- Version: (\S+) · (.+?)(?: · |$)/m.exec(text) || [];
  const vod = (/^- Page: .*VOD (\d+)/m.exec(text) || [])[1];
  const own = { vod, channel: watchedChannel(parts.head) };
  const head = parts.head
    .filter((l) => !/^ {2}- VOD \d+ \(/.test(l) || /, error: /.test(l))
    .map((l) => cut(/^ {2}- \w+ (job|step) /.test(l) ? withoutOthers(l, own) : l, MAX_HEAD_LINE));
  const log = parts.log.map((l) => cut(withoutOthers(l, own), MAX_LINE));
  const urlWith = (report) =>
    `${REPO}/issues/new?` +
    new URLSearchParams({
      template: '1-problem.yml',
      ...(version && version !== '?' ? { version } : {}),
      ...(browser ? { browser } : {}),
      ...(vod ? { link: `https://www.twitch.tv/videos/${vod}` } : {}),
      report,
    });
  while (head.length > 1 && urlWith(shortReport(head, log, new Set())).length > MAX_URL) dropLine(head);
  const kept = new Set();
  const newest = log.map((_, i) => i).reverse();
  const bad = (i) => /^\S+ (warn|error)/.test(log[i]);
  for (const i of [...newest.filter(bad), ...newest.filter((x) => !bad(x))]) {
    kept.add(i);
    if (urlWith(shortReport(head, log, kept)).length > MAX_URL) {
      kept.delete(i);
      break;
    }
  }
  return urlWith(shortReport(head, log, kept));
}
