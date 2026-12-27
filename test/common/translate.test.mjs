// src/common/translate.js, stored-errors.js and the build's check of the
// translations (tools/build/texts.mjs).
import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { TEXTS as SHARED } from '../../src/common/shared-texts.js';
import { dateLocale, inEnglish, languageUsed, startTexts, t, tn, viewerLanguages } from '../../src/common/translate.js';
import { shownError } from '../../src/common/stored-errors.js';
import { mb, span, timeAgo } from '../../src/common/format.js';
import { checkTexts, textsInPage, textsInScript } from '../../tools/build/texts.mjs';

afterEach(() => startTexts([], ['en']));

test('the language is the first of the browser’s that there is, English included', () => {
  const used = (...languages) => {
    startTexts([SHARED], languages);
    return [languageUsed(), dateLocale()];
  };
  assert.deepEqual(used('fr-CA', 'en'), ['fr', 'fr-CA']);
  assert.deepEqual(used('de', 'ru', 'en'), ['ru', 'ru']);
  assert.deepEqual(used('en-GB', 'fr'), ['en', undefined]);
  assert.deepEqual(used('ja'), ['en', undefined]);
  assert.deepEqual(used(), ['en', undefined]);
});

test('the browser’s own language comes before those it gives to sites', () => {
  const was = globalThis.chrome;
  globalThis.chrome = { i18n: { getUILanguage: () => 'fr' } };
  try {
    assert.equal(viewerLanguages()[0], 'fr');
    startTexts([SHARED]);
    assert.equal(languageUsed(), 'fr');
  } finally {
    globalThis.chrome = was;
  }
});

test('Russian has three plurals, French counts 0 as one', () => {
  const parts = (n) => tn(n, '{n} part saved', '{n} parts saved');
  assert.equal(parts(1), '1 part saved');
  startTexts([SHARED], ['ru']);
  assert.deepEqual([1, 3, 11, 21, 25].map(parts), [
    'сохранена 1 часть',
    'сохранено 3 части',
    'сохранено 11 частей',
    'сохранена 21 часть',
    'сохранено 25 частей',
  ]);
  startTexts([SHARED], ['fr']);
  assert.deepEqual([0, 1, 2].map(parts), ['0 partie sauvegardée', '1 partie sauvegardée', '2 parties sauvegardées']);
});

test('sizes, lengths and ages follow the language; a text without translation stays English', () => {
  startTexts([SHARED], ['fr-FR']);
  assert.equal(mb(3.4e6), '3,4 Mo');
  assert.equal(span(125), '2 min 05 s');
  assert.equal(timeAgo(Date.now() - 72 * 36e5), 'il y a 3 jours');
  assert.equal(t('No such {what}', { what: 'text' }), 'No such text');
  assert.equal(
    inEnglish(() => timeAgo(Date.now() - 72 * 36e5)),
    '3 days ago',
  );
  assert.equal(languageUsed(), 'fr');
});

test('errors kept in English are translated when shown, with their details', () => {
  assert.equal(shownError('channel not found'), 'channel not found');
  startTexts([SHARED], ['es']);
  assert.equal(shownError('channel not found'), 'canal no encontrado');
  assert.equal(
    shownError('Twitch answered 503 (playlist, usher.ttvnw.net)'),
    'Twitch respondió 503 (playlist, usher.ttvnw.net)',
  );
  assert.equal(
    shownError('no video in this VOD (playlist, usher.ttvnw.net)'),
    'este VOD no tiene vídeo (playlist, usher.ttvnw.net)',
  );
  assert.equal(shownError('Failed to fetch'), 'Failed to fetch');
  assert.equal(shownError(undefined), '');
});

test('every text shown has its translations, and none is left over', () => checkTexts());

test('the check finds the texts of scripts and pages', () => {
  assert.deepEqual(textsInScript(`t('a'); x.t('no'); /** t('no') */ tn(n > 1, 'b', "c's", { n })`), [
    { text: 'a' },
    { text: "c's", one: 'b' },
  ]);
  assert.throws(() => textsInScript('t(name)'), /written out/);
  assert.deepEqual(
    textsInPage('<p title="Tip">Open <b>Settings</b>\n first</p><h1 translate="no">Name</h1><li><i>Alone</i></li>'),
    [{ text: 'Tip' }, { text: 'Open <1>Settings</1> first' }, { text: 'Alone' }],
  );
});
