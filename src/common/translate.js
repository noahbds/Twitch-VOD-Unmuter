// Library (every bundle may use it): the texts in the viewer's language. The
// code holds the English text, which is also its name in the lists of
// translations (player-texts.js, page-texts.js, shared-texts.js…); a text
// without one is shown in English. Logs and the diagnostic report stay English.

/** The languages with translations. */
export const LANGUAGES = ['es', 'fr', 'ru'];
/** Which form of a list's plural goes with Intl.PluralRules' answer; any other: the last one. */
const FORM = { one: 0, few: 1 };

let texts = {};
/** The language in use: one of LANGUAGES, or null for English. */
let language = null;
/** The viewer's own variant of it ("es-MX"), for dates and numbers; undefined: the browser's. */
let variant;

/**
 * The viewer's languages, first the browser's own (its menus'), then those it
 * gives to sites: often only English, whatever the browser's. The page's code
 * can't read the first one: bridge.js sends it (ui/ui-language.js).
 */
export function viewerLanguages() {
  const nav = typeof navigator === 'undefined' ? {} : navigator;
  const i18n = (globalThis.browser || globalThis.chrome)?.i18n;
  return [i18n?.getUILanguage?.(), ...(nav.languages || [nav.language])].filter(Boolean);
}

/** Shows the texts in the first of these languages that there is, English included. */
export function useLanguages(languages) {
  const asked = languages.filter((tag) => typeof tag === 'string');
  const base = (tag) => tag.toLowerCase().split('-')[0];
  variant = asked.find((tag) => base(tag) === 'en' || LANGUAGES.includes(base(tag)));
  language = variant && base(variant) !== 'en' ? base(variant) : null;
  if (!language) variant = undefined;
}

/**
 * Starts showing the texts of these lists. Each entry (ui.js, menu.js…)
 * imports the module that calls this before all others, so texts read while
 * modules load are translated too. `languages`: others than the viewer's.
 */
export function startTexts(lists, languages = viewerLanguages()) {
  texts = Object.assign({}, ...lists);
  useLanguages(languages);
}

/** The language in use, for `<html lang>`: "en", "fr"… */
export const languageUsed = () => language || 'en';
/** What dates are written with (toLocaleDateString's first argument). */
export const dateLocale = () => variant;

/** Runs `write` with every text in English: for what is copied into a report. */
export function inEnglish(write) {
  const was = [language, variant];
  language = null;
  variant = undefined;
  try {
    return write();
  } finally {
    [language, variant] = was;
  }
}

/** The translation of an English text, or undefined. */
const translationOf = (english) => (language && Object.hasOwn(texts, english) ? texts[english][language] : undefined);
/** Puts the values in a text: "{name}" becomes values.name. */
const fill = (text, values) =>
  values ? text.replace(/\{(\w+)\}/g, (all, name) => (name in values ? String(values[name]) : all)) : text;

/** A text in the viewer's language. `english` is written out in the call: tools/build/texts.mjs looks for it. */
export function t(english, values) {
  const own = translationOf(english);
  return fill(typeof own === 'string' ? own : english, values);
}

/**
 * A text with a count: tn(3, '{n} part', '{n} parts'). Its translations are
 * lists, under the second English text: [one, other], in Russian
 * [one (1, 21), few (2-4), many (5-20)].
 */
export function tn(n, one, other, values) {
  const all = Object.assign({ n }, values);
  const forms = translationOf(other);
  if (!Array.isArray(forms)) return fill(n === 1 ? one : other, all);
  const at = FORM[new Intl.PluralRules(language).select(n)] ?? forms.length - 1;
  return fill(forms[Math.min(at, forms.length - 1)], all);
}

/** Whether an English text that came from elsewhere (a stored error) has a translation here. */
export const isTranslated = (english) => typeof translationOf(english) === 'string';
/** Its translation. For a text written in the code, use t. */
export const translated = (english) => translationOf(english);

/** A number with `digits` decimals, with the language's own decimal sign. */
export const decimals = (n, digits) =>
  language
    ? n.toLocaleString(variant, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false })
    : n.toFixed(digits);
