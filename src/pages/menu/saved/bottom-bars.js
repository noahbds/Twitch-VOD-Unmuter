// Menu, Saved tab: the bars at the bottom, for the ticked VODs and to undo a
// deletion.
import { h as el } from '../../../common/dom.js';
import { t, tn } from '../../../common/translate.js';
import { size, bytesOf } from './saved-model.js';

/**
 * The ticked VODs' actions (`on`: the tab's; `listed`: how many VODs the list
 * has; `smaller`: whether this browser can compress).
 */
export function selectionBar(vods, on, { listed, smaller }) {
  const allPinned = vods.every((v) => v.pinned);
  const button = (label, run, cls) => el('button', { type: 'button', class: cls || null, onclick: run }, label);
  return [
    el(
      'span',
      { class: 'line' },
      el('b', null, `${tn(vods.length, '{n} selected', '{n} selected')} · ${size(bytesOf(vods))}`),
      vods.length < listed ? button(tn(listed, 'Select all {n}', 'Select all {n}'), () => on.tickAll(), 'link') : null,
      button(t('Clear'), () => on.clear(), 'link'),
    ),
    el(
      'span',
      { class: 'buttons' },
      button(allPinned ? t('Unpin') : t('Pin'), () => on.pin(vods, !allPinned)),
      button(t('Export…'), () => on.exportVods(vods)),
      smaller ? button(t('Make smaller'), () => on.compress(vods)) : null,
      button(t('Delete'), () => on.remove(vods), 'danger'),
    ),
  ];
}

/** "2 VODs deleted", with Undo. `last`: the latest deletion waiting (background/delete-later.js). */
export const undoBar = (last, undo) => [
  el('span', null, tn(last.vodKeys.length, 'Audio deleted.', 'Audio of {n} VODs deleted.')),
  el('button', { type: 'button', onclick: () => undo(last.id) }, t('Undo')),
];
