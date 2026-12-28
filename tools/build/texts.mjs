// The build's check of the translations: every text shown has one in every
// language, and none is left over. Texts are found in the sources by their
// calls (t, tn, stored) and in the pages' HTML (translate-page.js).
import { readText, sourceFiles } from './sources.mjs';

/** The lists of translations, and which sources' texts each holds. The shared one is in every bundle that has another. */
const SHARED = { file: 'src/common/shared-texts.js', sources: /^src\/common\// };
const LISTS = [
  { file: 'src/ui/player-texts.js', sources: /^src\/ui\// },
  { file: 'src/pages/page-parts/page-texts.js', sources: /^src\/pages\/(menu|welcome|page-parts)\// },
  { file: 'src/background/background-texts.js', sources: /^src\/background\// },
];
/** How many plural forms each language has. */
const FORMS = { es: 2, fr: 2, ru: 3 };
/** Where the functions themselves are written, and where a variable is given to one. */
const NOT_CALLS = ['src/common/translate.js', 'src/pages/page-parts/translate-page.js'];

const STRING = String.raw`('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")`;
/** The value of a string as written in a source. */
const valueOf = (literal) => new Function(`return ${literal}`)();

/** The texts in a script: [{ text, one }], `one` being the singular of a text with a count. */
export function textsInScript(code, file = '') {
  const found = [];
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  for (const call of bare.matchAll(/(?<![\w.$])(t|tn|stored)\((?!english\b)/g)) {
    const rest = bare.slice(call.index + call[0].length);
    const args =
      call[1] === 'tn'
        ? new RegExp(String.raw`^[^'"]*?,\s*${STRING},\s*${STRING}\s*[,)]`).exec(rest)
        : new RegExp(String.raw`^\s*${STRING}\s*[,)]`).exec(rest);
    if (!args) throw new Error(`${file}: a text must be written out in the call: ${call[0]}${rest.slice(0, 60)}`);
    found.push(call[1] === 'tn' ? { text: valueOf(args[2]), one: valueOf(args[1]) } : { text: valueOf(args[1]) });
  }
  return found;
}

/** The texts in a page's HTML, as translate-page.js reads them. */
export function textsInPage(html) {
  const root = { name: '', attrs: '', children: [] };
  const open = [root];
  const parts = html.replace(/<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  for (const [part, end, name, attrs] of parts.matchAll(/<(\/?)([a-z][a-z0-9]*)((?:[^>"]|"[^"]*")*)>|[^<]+/gi)) {
    if (!name) open.at(-1).children.push(part.replace(/&amp;/g, '&'));
    else if (end) open.pop();
    else {
      const el = { name, attrs, children: [] };
      open.at(-1).children.push(el);
      if (!/^(meta|link|img|input|br|hr)$/i.test(name) && !attrs.endsWith('/')) open.push(el);
    }
  }
  const found = [];
  /** An element's content, its children as numbered tags. */
  const textOf = (el, count) =>
    el.children
      .map((c) => {
        if (typeof c === 'string') return c;
        const at = ++count.n;
        return `<${at}>${textOf(c, count)}</${at}>`;
      })
      .join('')
      .replace(/\s+/g, ' ');
  /** Reads an element, and what is in it. */
  const read = (el) => {
    if (/\stranslate="no"/.test(el.attrs)) return;
    for (const [, text] of el.attrs.matchAll(/\s(?:title|placeholder|aria-label)="([^"]+)"/g)) found.push({ text });
    if (el.children.some((c) => typeof c === 'string' && c.trim())) found.push({ text: textOf(el, { n: 0 }).trim() });
    else el.children.filter((c) => typeof c !== 'string').forEach(read);
  };
  read(root);
  return found;
}

/** Every text of the sources a list is for: text -> { one, files }. */
export function textsFor(sources) {
  const found = new Map();
  for (const file of sourceFiles()) {
    if (!sources.test(file) || NOT_CALLS.includes(file) || file.endsWith('-texts.js')) continue;
    const texts = file.endsWith('.js')
      ? textsInScript(readText(file), file)
      : file.endsWith('.html')
        ? textsInPage(readText(file))
        : [];
    for (const { text, one } of texts) {
      const known = found.get(text);
      if (known && known.one !== one) throw new Error(`"${text}" is written with and without a count: ${file}`);
      if (known) known.files.push(file);
      else found.set(text, { one, files: [file] });
    }
  }
  return found;
}

/** The translations in a list's file, read without running it (it would start them). */
const translationsIn = (file) => valueOf(/export const TEXTS = (\{[\s\S]*?\n\});/.exec(readText(file))[1]);

/** The values and tags in a text: "{n} <1>". */
const slots = (text) => [...new Set(text.match(/\{\w+\}|<\/?\d+>/g) || [])].sort().join(' ');

/** What is wrong with the translations of one text. */
function wrongWith(text, one, entry) {
  const wrong = [];
  for (const [language, forms] of Object.entries(FORMS)) {
    const own = entry[language];
    const list = one === undefined ? [own] : own;
    if (one !== undefined && (!Array.isArray(own) || own.length !== forms))
      wrong.push(`${language} needs ${forms} forms`);
    else if (list.some((x) => typeof x !== 'string' || !x)) wrong.push(`no ${language}`);
    else if (list.some((x) => slots(x) !== slots(text) && slots(x) !== slots(one || text)))
      wrong.push(`${language} has other {values} or <tags>`);
  }
  return wrong.map((w) => `"${text}": ${w}`);
}

/** The messages of stored-errors.js that no other source writes any more: their translation would never show. */
function staleMessages() {
  const file = 'src/common/stored-errors.js';
  const others = sourceFiles()
    .filter((f) => f.endsWith('.js') && f !== file && !f.endsWith('-texts.js'))
    .map(readText)
    .join('\n');
  return textsInScript(readText(file).split('export function')[0], file)
    .filter(({ text }) => !others.includes(text))
    .map(({ text }) => `"${text}" of ${file} is written nowhere else`);
}

/** Throws when a text has no translation, or a translation no text. */
export function checkTexts() {
  const shared = translationsIn(SHARED.file);
  const used = new Set();
  const problems = staleMessages();
  for (const list of [{ ...SHARED, texts: {} }, ...LISTS]) {
    const own = list.texts || translationsIn(list.file);
    const found = textsFor(list.sources);
    for (const [text, { one, files }] of found) {
      used.add(text);
      const entry = own[text] || shared[text];
      if (!entry) problems.push(`"${text}" (${files[0]}) is not in ${list.file}`);
      else problems.push(...wrongWith(text, one, entry));
    }
    for (const text of Object.keys(own)) {
      if (!found.has(text)) problems.push(`"${text}" of ${list.file} is no longer used there`);
      if (text in shared) problems.push(`"${text}" is in ${list.file} and in ${SHARED.file}`);
    }
  }
  for (const text of Object.keys(shared)) if (!used.has(text)) problems.push(`"${text}" of ${SHARED.file} is not used`);
  if (problems.length) throw new Error(`translations:\n  ${[...new Set(problems)].join('\n  ')}`);
}
