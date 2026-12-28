// Menu: a panel over the page, for the details that have no room in the popup.
import { h as el } from '../../common/dom.js';
import { t } from '../../common/translate.js';

/** Shows `content` (elements) under `title`. Returns the function that closes it. */
export function openSheet(title, content) {
  const box = el(
    'dialog',
    { class: 'confirm sheet', 'aria-label': title },
    el(
      'div',
      { class: 'confirm-body' },
      content,
      el('div', { class: 'confirm-actions' }, el('button', { type: 'button', onclick: () => box.close() }, t('Close'))),
    ),
  );
  box.addEventListener('click', (e) => {
    if (e.target === box) box.close();
  });
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
  return () => box.close();
}
