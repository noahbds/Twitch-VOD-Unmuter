// The GitHub issue filled in from the diagnostic report.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { issueUrl, MAX_URL } from '../../src/common/problem-report.js';
import { videoLine } from '../../src/ui/diagnostics.js';

const HEAD = [
  '### VOD Unmuter diagnostic report',
  '- Version: 3.3.2 · Chrome 143 (Windows) · 2026-12-29T10:00:00.000Z',
  '- Page: www.twitch.tv · VOD 123456789',
  '- Self-check: OK',
  '- Auto-save: 2 channel(s), never run',
  '  - VOD 11 (secretchannel): 3/3 saved of 3 muted',
  '  - VOD 22 (failingchannel): 0/3 saved of 3 muted, error: no answer',
];
const report = (log) => [...HEAD, '', '```', ...log, '```'].join('\n');
const fields = (url) => Object.fromEntries(new URL(url).searchParams);
const form = fs.readFileSync(new URL('../../.github/ISSUE_TEMPLATE/1-problem.yml', import.meta.url), 'utf8');

test('fills in the version, browser, VOD and report', () => {
  const f = fields(issueUrl(report(['10:00:00 info  page: hello'])));
  assert.equal(f.template, '1-problem.yml');
  assert.equal(f.version, '3.3.2');
  assert.equal(f.browser, 'Chrome 143 (Windows)');
  assert.equal(f.link, 'https://www.twitch.tv/videos/123456789');
  assert.match(f.report, /10:00:00 info {2}page: hello/);
  assert.doesNotMatch(f.report, /left out/);
});

test('every field filled in is in the form', () => {
  for (const id of Object.keys(fields(issueUrl(report(['x']))))) {
    if (id !== 'template') assert.match(form, new RegExp(`id: ${id}\\n`), id);
  }
});

test('auto-saved channels are left out, except failures', () => {
  const { report: r } = fields(issueUrl(report([])));
  assert.doesNotMatch(r, /secretchannel/);
  assert.match(r, /failingchannel/);
});

test('a long log fits: errors first, then the newest, in order, and says what is missing', () => {
  const log = Array.from(
    { length: 80 },
    (_, i) => `10:00:${String(i).padStart(2, '0')} info  player: line ${i} ${'é·'.repeat(300)}`,
  );
  log[3] = '10:00:03 error player: the old error';
  const url = issueUrl(report(log));
  assert.ok(url.length <= MAX_URL, String(url.length));
  const { report: r } = fields(url);
  assert.match(r, /the old error/);
  assert.match(r, /line 79/);
  assert.ok(r.indexOf('the old error') < r.indexOf('line 79'));
  assert.match(r, /\d+ of 80 lines left out/);
});

test('no Twitch tab, or a huge head: still a valid address', () => {
  const none = fields(
    issueUrl('### VOD Unmuter diagnostic report\n- Version: 3.3.2 · Firefox 146 (Linux) · now\n- No Twitch tab open'),
  );
  assert.equal(none.browser, 'Firefox 146 (Linux)');
  assert.equal('link' in none, false);
  assert.ok(issueUrl(HEAD.concat(Array(200).fill('- é'.repeat(80))).join('\n')).length <= MAX_URL);
});

test('the video line tells a black screen', () => {
  const v = { readyState: 0, currentTime: 0, videoWidth: 0, paused: false };
  assert.equal(videoLine(v), 'playing at 0 s, nothing to play yet (ready 0 of 4), no picture');
  assert.equal(videoLine(null), 'none on this page');
});
