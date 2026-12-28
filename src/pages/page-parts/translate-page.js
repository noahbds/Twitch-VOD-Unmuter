// The menu and the welcome page: puts the page's own text (its HTML, in
// English) in the viewer's language. tools/build/texts.mjs reads the same
// texts from the HTML, the same way: change both together.
import { languageUsed, t } from '../../common/translate.js';

/** The attributes with text. */
const ATTRIBUTES = ['title', 'placeholder', 'aria-label'];

/** Whether an element has text of its own, besides its children's. */
const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());

/**
 * An element's content as one text, its children as numbered tags, so a
 * translation can move them: "Open <1>Settings</1> first". `inside` gets them.
 */
function textOf(el, inside) {
  return [...el.childNodes]
    .map((n) => {
      if (n.nodeType === 3) return n.data;
      if (n.nodeType !== 1) return '';
      const at = inside.push(n);
      return `<${at}>${textOf(n, inside)}</${at}>`;
    })
    .join('')
    .replace(/\s+/g, ' ');
}

/** Puts a translation in an element, with the same children in their new places. */
function putText(el, text, inside) {
  const open = [el];
  for (const child of [el, ...inside]) child.replaceChildren();
  for (const part of text.split(/(<\/?\d+>)/)) {
    const tag = /^<(\/?)(\d+)>$/.exec(part);
    if (!tag) open.at(-1).append(part);
    else if (tag[1]) open.pop();
    else {
      const child = inside[tag[2] - 1];
      open.at(-1).append(child);
      open.push(child);
    }
  }
}

/** Translates `el` and what is in it, except what is marked translate="no". */
export function translatePage(el = document.documentElement) {
  if (el === document.documentElement) {
    if (languageUsed() === 'en') return;
    el.lang = languageUsed();
  }
  if (el.getAttribute('translate') === 'no' || ['SCRIPT', 'STYLE'].includes(el.tagName)) return;
  for (const name of ATTRIBUTES) if (el.getAttribute(name)) el.setAttribute(name, t(el.getAttribute(name)));
  if (!hasText(el)) {
    for (const child of [...el.children]) translatePage(child);
    return;
  }
  const inside = [];
  const english = textOf(el, inside).trim();
  const text = t(english);
  if (text !== english) putText(el, text, inside);
}
