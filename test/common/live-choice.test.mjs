// src/common/live-choice.js: which channels are saved while live, and why.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseLive, lossesOf } from '../../src/common/live-choice.js';
import { cleanRules, cleanSettings } from '../../src/common/settings-defaults.js';

const over = (channel, muted, restorable, more) =>
  Object.assign({ channel, endedAt: 1, lastRun: 2, muted, restorable }, more);
const state = {
  vods: {
    1: over('loses', 40, 10),
    2: over('loses', 20, 0),
    3: over('keeps', 30, 30),
    4: over('never', 0, 0),
    5: { channel: 'loses', live: true, muted: 9 },
    6: over('lasts', 10, 4),
    7: over('less', 5, 1),
    8: over('broken', 8, undefined, { error: 'no answer' }),
  },
  channels: { lasts: { lasting: [[100, 1]] } },
};
const all = ['never', 'less', 'keeps', 'loses', 'new', 'lasts', 'off'];

test('what a channel lost: only finished VODs, whose check worked', () => {
  assert.deepEqual(lossesOf(state, 'loses'), { vods: 2, muted: 60, lost: 50 });
  assert.equal(lossesOf(state, 'broken').lost, 0);
});

test('automatic: lost sound, most first, then muted before, then new; the others say why not', () => {
  const list = chooseLive({ liveSave: 'auto', channelRules: { off: { paused: true } } }, state, all);
  assert.deepEqual(
    list.filter((c) => c.chosen).map((c) => [c.login, c.reason]),
    [
      ['loses', 'lost'],
      ['less', 'lost'],
      ['keeps', 'muted'],
      ['new', 'unknown'],
    ],
  );
  const why = Object.fromEntries(list.map((c) => [c.login, c.reason]));
  assert.equal(why.never, 'unmuted');
  assert.equal(why.lasts, 'lasts');
  assert.equal(why.off, 'paused');
  assert.equal(list.find((c) => c.login === 'lasts').look, true, 'its next stream can be of the other kind');
});

test('by hand: only the ticked ones, a paused one never', () => {
  const rules = { new: { live: true }, off: { live: true, paused: true } };
  const list = chooseLive({ liveSave: 'manual', channelRules: rules }, state, all);
  assert.deepEqual(
    list.filter((c) => c.chosen).map((c) => c.login),
    ['new'],
  );
  assert.equal(list.find((c) => c.login === 'loses').reason, 'unticked');
  assert.equal(list.find((c) => c.login === 'off').reason, 'paused');
});

test('the setting and the tick survive a backup, wrong values do not', () => {
  assert.deepEqual(cleanRules({ a_b: { live: true }, c_d: { live: 'yes' } }), { a_b: { live: true } });
  assert.equal(cleanSettings({ liveSave: 'manual' }).liveSave, 'manual');
  assert.equal('liveSave' in cleanSettings({ liveSave: 'always' }), false);
});

test('what only live saving kept still counts as lost', () => {
  const kept = { vods: { 1: over('loses', 40, 40, { rescued: 38 }) } };
  assert.equal(lossesOf(kept, 'loses').lost, 38);
});

test('the kind of the last recording says whether Twitch keeps the sound', () => {
  const of = (...mp4) => ({
    vods: Object.fromEntries(mp4.map((x, i) => [i, over('both', 9, 9, { endedAt: i + 1, mp4: x })])),
    channels: { both: { lasting: [[100, 1]] } },
  });
  const first = (st) => chooseLive({ liveSave: 'auto' }, st, ['both'])[0];
  assert.equal(first(of(true, false)).reason, 'muted', 'sound that lasted on MP4 says nothing of the .ts ones');
  const kept = first(of(false, true));
  assert.deepEqual([kept.chosen, kept.reason, kept.look, kept.wanted], [false, 'lasts', true, 'muted']);
});
