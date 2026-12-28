// src/ui/watch-log.js and src/common/watched-ranges.js: what was really played.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addPlayed, playedSeconds, reachedEnd, watchedWhole } from '../../src/common/watched-ranges.js';

test('played stretches: joined, in order, and what counts as watched', () => {
  let p = [];
  for (const [a, b] of [
    [100, 130],
    [0, 50],
    [129, 160],
    [49, 99],
  ])
    p = addPlayed(p, a, b);
  assert.deepEqual(p, [[0, 160]]);
  assert.equal(
    playedSeconds(
      [
        [0, 50],
        [90, 200],
      ],
      100,
    ),
    60,
    'nothing past the end counts',
  );
  assert.deepEqual(
    [
      watchedWhole([[0, 90]], 100),
      watchedWhole([[0, 89]], 100),
      watchedWhole([[0, 5]], 0),
      watchedWhole(undefined, 100),
    ],
    [true, false, false, false],
  );
  const H = 3600;
  assert.equal(
    watchedWhole(
      [
        [0, H],
        [2 * H, 3 * H],
      ],
      3 * H,
    ),
    true,
    'skipped an hour, reached the end',
  );
  assert.equal(watchedWhole([[0, 2 * H]], 3 * H), false, 'stopped before the end');
  assert.equal(
    watchedWhole(
      [
        [0, 600],
        [2.9 * H, 3 * H],
      ],
      3 * H,
    ),
    false,
    'jumped to the end',
  );
  assert.equal(watchedWhole([[3.5 * H, 8 * H - 590]], 8 * H), true, 'left during the goodbyes');
  assert.equal(watchedWhole([[3.5 * H, 8 * H - 660]], 8 * H), false, 'the end is 10 minutes at most');
});

test('the player: playing on counts, jumping does not', async () => {
  const told = [];
  const video = { paused: false, seeking: false, currentTime: 0, playbackRate: 2 };
  globalThis.location = { pathname: '/videos/123', origin: 'x' };
  globalThis.window = { postMessage: (m) => told.push([m.vodId, m.from, m.to]), location: globalThis.location };
  globalThis.document = { querySelector: () => video };
  const { lookAtPlayer, skippedOver } = await import('../../src/ui/watch-log.js');
  let now = 1e6;
  const play = (looks, every = 1000) => {
    for (let i = 0; i < looks; i++) {
      now += every;
      video.currentTime += (every / 1000) * video.playbackRate;
      lookAtPlayer(now);
    }
  };
  lookAtPlayer(now);
  play(10);
  video.currentTime = 500; // jumped
  lookAtPlayer((now += 1000));
  play(2, 60000); // a background tab, looked at once a minute
  skippedOver(740, 800);
  video.currentTime = 800;
  lookAtPlayer((now += 1000));
  play(3);
  video.paused = true;
  lookAtPlayer((now += 1000));
  location.pathname = '/videos/456'; // another VOD
  video.paused = false;
  video.currentTime = 10;
  lookAtPlayer((now += 1000));
  play(5);
  video.paused = true;
  lookAtPlayer((now += 1000));
  assert.deepEqual(
    told.filter(([id]) => id === '123').reduce((p, [, a, b]) => addPlayed(p, a, b), []),
    [
      [0, 20],
      [500, 806],
    ],
  );
  assert.deepEqual(
    told.filter(([id]) => id === '456'),
    [['456', 10, 20]],
  );
});

test('the end reached: a minute of it, whatever was skipped', () => {
  const H = 3600;
  assert.equal(reachedEnd([[3 * H - 180, 3 * H]], 3 * H), true, 'only the last 3 minutes');
  assert.equal(reachedEnd([[3 * H - 30, 3 * H]], 3 * H), false, 'half a minute');
  assert.equal(reachedEnd([[0, 2 * H]], 3 * H), false, 'stopped before it');
  assert.equal(reachedEnd([[0, 2.75 * H]], 3 * H), true, 'nearly all of it');
  assert.equal(reachedEnd([[570, 590]], 600), true, 'a short VOD: half of its end');
  assert.equal(reachedEnd([[0, 100]], 0), false, 'length not known');
});
