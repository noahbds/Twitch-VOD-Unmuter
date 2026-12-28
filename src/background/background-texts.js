// Background: the translations of the notifications and of the toolbar icon's
// title, by English text (translate.js). Imported first: it starts them.
import { TEXTS as SHARED } from '../common/shared-texts.js';
import { startTexts } from '../common/translate.js';

export const TEXTS = {
  'auto-save needs attention (open the menu)': {
    es: 'el autoguardado necesita atención (abre el menú)',
    fr: 'la sauvegarde auto demande votre attention (ouvrez le menu)',
    ru: 'автосохранение требует внимания (откройте меню)',
  },
  'auto-saving…': { es: 'autoguardando…', fr: 'sauvegarde auto en cours…', ru: 'идёт автосохранение…' },
  'a channel': { es: 'un canal', fr: 'une chaîne', ru: 'канал' },
  'Auto-save failed for {channel}': {
    es: 'Falló el autoguardado de {channel}',
    fr: 'Échec de la sauvegarde auto pour {channel}',
    ru: 'Не удалось автосохранение: {channel}',
  },
  'Unknown error. Open the extension menu for details.': {
    es: 'Error desconocido. Abre el menú de la extensión para ver los detalles.',
    fr: "Erreur inconnue. Ouvrez le menu de l'extension pour plus de détails.",
    ru: 'Неизвестная ошибка. Подробности в меню расширения.',
  },
  'Storage limit reached ({channel})': {
    es: 'Límite de almacenamiento alcanzado ({channel})',
    fr: 'Limite de stockage atteinte ({channel})',
    ru: 'Достигнут лимит хранилища ({channel})',
  },
  '{saved} of {n} muted parts saved. Raise the limit in the extension menu.': {
    es: [
      '{saved} de {n} parte silenciada guardada. Aumenta el límite en el menú de la extensión.',
      '{saved} de {n} partes silenciadas guardadas. Aumenta el límite en el menú de la extensión.',
    ],
    fr: [
      "{saved} partie muette sur {n} sauvegardée. Augmentez la limite dans le menu de l'extension.",
      "{saved} parties muettes sur {n} sauvegardées. Augmentez la limite dans le menu de l'extension.",
    ],
    ru: [
      'Сохранено {saved} из {n} заглушённой части. Увеличьте лимит в меню расширения.',
      'Сохранено {saved} из {n} заглушённых частей. Увеличьте лимит в меню расширения.',
      'Сохранено {saved} из {n} заглушённых частей. Увеличьте лимит в меню расширения.',
    ],
  },
  "Saved {channel}'s VOD": {
    es: 'VOD de {channel} guardado',
    fr: 'VOD de {channel} sauvegardée',
    ru: 'Запись {channel} сохранена',
  },
  '{n} muted parts saved': {
    es: ['{n} parte silenciada guardada', '{n} partes silenciadas guardadas'],
    fr: ['{n} partie muette sauvegardée', '{n} parties muettes sauvegardées'],
    ru: ['Сохранена {n} заглушённая часть', 'Сохранено {n} заглушённые части', 'Сохранено {n} заглушённых частей'],
  },
};

startTexts([SHARED, TEXTS]);
