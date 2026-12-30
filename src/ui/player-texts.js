// UI (page MAIN world, in ui.js): the translations of what the player, the
// backup page and the work tab show, by English text (translate.js). Imported
// first: it starts them.
import { TEXTS as SHARED } from '../common/shared-texts.js';
import { startTexts } from '../common/translate.js';

export const TEXTS = {
  'VOD Unmuter reached this player but found no muted playlist segments': {
    es: 'VOD Unmuter llegó a este reproductor, pero no encontró segmentos silenciados en la lista',
    fr: "VOD Unmuter a atteint ce lecteur mais n'a trouvé aucun segment muet dans la playlist",
    ru: 'VOD Unmuter подключился к плееру, но не нашёл заглушённых фрагментов в плейлисте',
  },
  'VOD Unmuter is not active on this player': {
    es: 'VOD Unmuter no está activo en este reproductor',
    fr: "VOD Unmuter n'est pas actif sur ce lecteur",
    ru: 'VOD Unmuter не работает в этом плеере',
  },
  'Check playlist': { es: 'Revisar lista', fr: 'Vérifier la playlist', ru: 'Проверьте плейлист' },
  'Not active': { es: 'Inactivo', fr: 'Inactif', ru: 'Не активно' },
  'VOD Unmuter details': { es: 'Detalles de VOD Unmuter', fr: 'Détails de VOD Unmuter', ru: 'Подробности VOD Unmuter' },
  'Reload the page': { es: 'Recargar la página', fr: 'Recharger la page', ru: 'Перезагрузить страницу' },
  'Report a problem ↗': {
    es: 'Informar de un problema ↗',
    fr: 'Signaler un problème ↗',
    ru: 'Сообщить о проблеме ↗',
  },
  '{n} muted segments: open on twitch.tv to unmute them': {
    es: [
      '{n} segmento silenciado: ábrelo en twitch.tv para recuperar el sonido',
      '{n} segmentos silenciados: ábrelos en twitch.tv para recuperar el sonido',
    ],
    fr: [
      '{n} segment muet\u00a0: ouvrez-le sur twitch.tv pour rétablir le son',
      '{n} segments muets\u00a0: ouvrez-les sur twitch.tv pour rétablir le son',
    ],
    ru: [
      '{n} заглушённый фрагмент: откройте на twitch.tv, чтобы вернуть звук',
      '{n} заглушённых фрагмента: откройте на twitch.tv, чтобы вернуть звук',
      '{n} заглушённых фрагментов: откройте на twitch.tv, чтобы вернуть звук',
    ],
  },
  '{n} muted': {
    es: ['{n} silenciado', '{n} silenciados'],
    fr: ['{n} muet', '{n} muets'],
    ru: ['{n} без звука', '{n} без звука', '{n} без звука'],
  },
  'Twitch only gives the original sound of muted parts to www.twitch.tv, not to the mobile site. Open this VOD on twitch.tv (same moment) to hear them. On a phone, use "Request desktop site".':
    {
      es: 'Twitch solo da el sonido original de las partes silenciadas a www.twitch.tv, no al sitio móvil. Abre este VOD en twitch.tv (en el mismo momento) para oírlas. En el teléfono, usa «Ver como ordenador».',
      fr: "Twitch ne donne le son d'origine des parties muettes qu'à www.twitch.tv, pas au site mobile. Ouvrez cette VOD sur twitch.tv (au même moment) pour les entendre. Sur téléphone, utilisez «\u00a0Version pour ordinateur\u00a0».",
      ru: 'Twitch отдаёт оригинальный звук заглушённых частей только на www.twitch.tv, а не на мобильном сайте. Откройте эту запись на twitch.tv (с того же места), чтобы их услышать. На телефоне включите «Версия для ПК».',
    },
  'Twitch only gives the original sound of muted parts to www.twitch.tv, not to embedded players. Open this VOD on twitch.tv (same moment) to hear them.':
    {
      es: 'Twitch solo da el sonido original de las partes silenciadas a www.twitch.tv, no a los reproductores insertados. Abre este VOD en twitch.tv (en el mismo momento) para oírlas.',
      fr: "Twitch ne donne le son d'origine des parties muettes qu'à www.twitch.tv, pas aux lecteurs intégrés. Ouvrez cette VOD sur twitch.tv (au même moment) pour les entendre.",
      ru: 'Twitch отдаёт оригинальный звук заглушённых частей только на www.twitch.tv, а не во встроенных плеерах. Откройте эту запись на twitch.tv (с того же места), чтобы их услышать.',
    },
  'Open on twitch.tv ↗': { es: 'Abrir en twitch.tv ↗', fr: 'Ouvrir sur twitch.tv ↗', ru: 'Открыть на twitch.tv ↗' },
  'Unmuted {restored} of {muted} muted segments': {
    es: 'Sonido recuperado en {restored} de {muted} segmentos silenciados',
    fr: 'Son rétabli pour {restored} segments muets sur {muted}',
    ru: 'Звук возвращён: {restored} из {muted} заглушённых фрагментов',
  },
  'Muted segments': { es: 'Segmentos silenciados', fr: 'Segments muets', ru: 'Заглушённые фрагменты' },
  Unmuted: { es: 'Con sonido recuperado', fr: 'Son rétabli', ru: 'Звук возвращён' },
  '…using other qualities': { es: '…con otras calidades', fr: "…avec d'autres qualités", ru: '…из других качеств' },
  '…using your saved copy': {
    es: '…con tu copia guardada',
    fr: '…avec votre copie sauvegardée',
    ru: '…из вашей сохранённой копии',
  },
  'Checked so far': { es: 'Comprobados hasta ahora', fr: "Vérifiés jusqu'ici", ru: 'Проверено на данный момент' },
  'Muted so far': { es: 'Silenciados hasta ahora', fr: "Muets jusqu'ici", ru: 'Без звука на данный момент' },
  'Still muted': { es: 'Siguen silenciados', fr: 'Encore muets', ru: 'Всё ещё без звука' },
  '…not checked yet (network problem, retrying)': {
    es: '…sin comprobar aún (problema de red, reintentando)',
    fr: '…pas encore vérifiés (problème réseau, nouvel essai en cours)',
    ru: '…ещё не проверено (проблема с сетью, повторяем)',
  },
  'Audio restored': { es: 'Audio recuperado', fr: 'Audio rétabli', ru: 'Восстановлено звука' },
  '{percent}% of the muted time restored': {
    es: '{percent} % del tiempo silenciado recuperado',
    fr: '{percent}\u00a0% du temps muet rétabli',
    ru: 'Восстановлено {percent}% времени без звука',
  },
  'Muted parts of this VOD': {
    es: 'Partes silenciadas de este VOD',
    fr: 'Parties muettes de cette VOD',
    ru: 'Заглушённые части этой записи',
  },
  'Jump to previous muted part': {
    es: 'Ir a la parte silenciada anterior',
    fr: 'Aller à la partie muette précédente',
    ru: 'К предыдущей заглушённой части',
  },
  '‹ Prev': { es: '‹ Anterior', fr: '‹ Précédente', ru: '‹ Назад' },
  'Jump to next muted part': {
    es: 'Ir a la siguiente parte silenciada',
    fr: 'Aller à la partie muette suivante',
    ru: 'К следующей заглушённой части',
  },
  'Next ›': { es: 'Siguiente ›', fr: 'Suivante ›', ru: 'Далее ›' },
  'still muted': { es: 'sigue silenciada', fr: 'encore muette', ru: 'всё ещё без звука' },
  'Jump to {time}': { es: 'Ir a {time}', fr: 'Aller à {time}', ru: 'Перейти к {time}' },
  'saved on this computer': {
    es: 'guardada en este ordenador',
    fr: 'sauvegardée sur cet ordinateur',
    ru: 'сохранено на этом компьютере',
  },
  'unmuted and saved': {
    es: 'sonido recuperado y guardado',
    fr: 'son rétabli et sauvegardé',
    ru: 'звук возвращён и сохранён',
  },
  unmuted: { es: 'sonido recuperado', fr: 'son rétabli', ru: 'звук возвращён' },
  'Hover a red part of the seek bar to see why it is still muted.': {
    es: 'Pasa el cursor sobre una parte roja de la barra de progreso para ver por qué sigue silenciada.',
    fr: 'Survolez une partie rouge de la barre de lecture pour voir pourquoi elle est encore muette.',
    ru: 'Наведите курсор на красную часть полосы перемотки, чтобы узнать, почему она всё ещё без звука.',
  },
  "Open VOD Unmuter's settings": {
    es: 'Abrir los ajustes de VOD Unmuter',
    fr: 'Ouvrir les réglages de VOD Unmuter',
    ru: 'Открыть настройки VOD Unmuter',
  },
  'Saving is off. Turn on "Save audio for later" in the extension menu to keep VODs unmuted after Twitch deletes the originals (from minutes to several weeks after the stream, depending on the channel).':
    {
      es: 'El guardado está desactivado. Activa «Guardar el audio para después» en el menú de la extensión para que los VOD conserven el sonido después de que Twitch elimine los originales (entre unos minutos y varias semanas después del directo, según el canal).',
      fr: "La sauvegarde est désactivée. Activez «\u00a0Sauvegarder l'audio pour plus tard\u00a0» dans le menu de l'extension pour que les VOD gardent leur son après la suppression des originaux par Twitch (de quelques minutes à plusieurs semaines après le stream, selon la chaîne).",
      ru: 'Сохранение выключено. Включите «Сохранять звук на потом» в меню расширения, чтобы записи оставались со звуком и после того, как Twitch удалит оригиналы (от нескольких минут до нескольких недель после стрима, в зависимости от канала).',
    },
  'Still saved from before: {n} segments · {size}': {
    es: ['Guardado de antes: {n} segmento · {size}', 'Guardado de antes: {n} segmentos · {size}'],
    fr: ['Déjà sauvegardé avant\u00a0: {n} segment · {size}', 'Déjà sauvegardé avant\u00a0: {n} segments · {size}'],
    ru: [
      'Сохранено ранее: {n} фрагмент · {size}',
      'Сохранено ранее: {n} фрагмента · {size}',
      'Сохранено ранее: {n} фрагментов · {size}',
    ],
  },
  'Save this VOD': { es: 'Guardar este VOD', fr: 'Sauvegarder cette VOD', ru: 'Сохранить эту запись' },
  'Deleted. Nothing is saved for this VOD.': {
    es: 'Eliminado. No hay nada guardado de este VOD.',
    fr: "Supprimé. Rien n'est sauvegardé pour cette VOD.",
    ru: 'Удалено. Для этой записи ничего не сохранено.',
  },
  'Save it again': { es: 'Guardarlo de nuevo', fr: 'La sauvegarder à nouveau', ru: 'Сохранить снова' },
  'Saving… {saved} / {n} segments': {
    es: ['Guardando… {saved} / {n} segmento', 'Guardando… {saved} / {n} segmentos'],
    fr: ['Sauvegarde… {saved} / {n} segment', 'Sauvegarde… {saved} / {n} segments'],
    ru: [
      'Сохранение… {saved} / {n} фрагмент',
      'Сохранение… {saved} / {n} фрагмента',
      'Сохранение… {saved} / {n} фрагментов',
    ],
  },
  '{saved} / {n} segments saved': {
    es: ['{saved} / {n} segmento guardado', '{saved} / {n} segmentos guardados'],
    fr: ['{saved} / {n} segment sauvegardé', '{saved} / {n} segments sauvegardés'],
    ru: [
      'Сохранено фрагментов: {saved} / {n}',
      'Сохранено фрагментов: {saved} / {n}',
      'Сохранено фрагментов: {saved} / {n}',
    ],
  },
  "Your browser's storage for twitch.tv is full (the disk is nearly full, or the browser's own limit). Free some disk space or delete saved VODs in the extension menu.":
    {
      es: 'El almacenamiento del navegador para twitch.tv está lleno (el disco está casi lleno o se alcanzó el límite del navegador). Libera espacio en el disco o elimina VOD guardados en el menú de la extensión.',
      fr: "Le stockage du navigateur pour twitch.tv est plein (disque presque plein, ou limite du navigateur). Libérez de l'espace disque ou supprimez des VOD sauvegardées dans le menu de l'extension.",
      ru: 'Хранилище браузера для twitch.tv заполнено (диск почти полон или достигнут лимит браузера). Освободите место на диске или удалите сохранённые записи в меню расширения.',
    },
  'Storage limit reached ({limit}). Raise it or pick a smaller saved quality in the extension menu.': {
    es: 'Límite de almacenamiento alcanzado ({limit}). Auméntalo o elige una calidad de guardado menor en el menú de la extensión.',
    fr: "Limite de stockage atteinte ({limit}). Augmentez-la ou choisissez une qualité de sauvegarde plus légère dans le menu de l'extension.",
    ru: 'Достигнут лимит хранилища ({limit}). Увеличьте его или выберите более низкое качество сохранения в меню расширения.',
  },
  'Delete saved audio for this VOD': {
    es: 'Eliminar el audio guardado de este VOD',
    fr: "Supprimer l'audio sauvegardé de cette VOD",
    ru: 'Удалить сохранённый звук этой записи',
  },
  'Nothing to save: Twitch already deleted the originals.': {
    es: 'Nada que guardar: Twitch ya eliminó los originales.',
    fr: 'Rien à sauvegarder\u00a0: Twitch a déjà supprimé les originaux.',
    ru: 'Сохранять нечего: Twitch уже удалил оригиналы.',
  },
  'segments saved': {
    es: ['segmento guardado', 'segmentos guardados'],
    fr: ['segment sauvegardé', 'segments sauvegardés'],
    ru: ['фрагмент сохранён', 'фрагмента сохранено', 'фрагментов сохранено'],
  },
  'Unpin: allow automatic deletion again': {
    es: 'Dejar de fijar: volver a permitir la eliminación automática',
    fr: 'Désépingler\u00a0: autoriser à nouveau la suppression automatique',
    ru: 'Открепить: снова разрешить автоматическое удаление',
  },
  'Pin: never delete this VOD automatically': {
    es: 'Fijar: no eliminar nunca este VOD automáticamente',
    fr: 'Épingler\u00a0: ne jamais supprimer cette VOD automatiquement',
    ru: 'Закрепить: никогда не удалять эту запись автоматически',
  },
  'Compressing… {done} / {total}': {
    es: 'Comprimiendo… {done} / {total}',
    fr: 'Compression… {done} / {total}',
    ru: 'Сжатие… {done} / {total}',
  },
  "Saved in original quality (lossless): this browser can't compress audio": {
    es: 'Guardado en calidad original (sin pérdida): este navegador no puede comprimir audio',
    fr: "Sauvegardé en qualité d'origine (sans perte)\u00a0: ce navigateur ne peut pas compresser l'audio",
    ru: 'Сохранено в исходном качестве (без потерь): этот браузер не умеет сжимать звук',
  },
  'Pinned: kept on this computer forever.': {
    es: 'Fijado: se conserva en este ordenador para siempre.',
    fr: 'Épinglée\u00a0: gardée sur cet ordinateur pour toujours.',
    ru: 'Закреплено: хранится на этом компьютере всегда.',
  },
  'This VOD stays unmuted after Twitch deletes the originals.': {
    es: 'Este VOD conservará el sonido después de que Twitch elimine los originales.',
    fr: 'Cette VOD gardera son son après la suppression des originaux par Twitch.',
    ru: 'Эта запись останется со звуком и после того, как Twitch удалит оригиналы.',
  },
  'Only parts ahead of where you are are kept (after 20 s of playback there). Rewinding to an earlier part plays muted once Twitch deletes the original.':
    {
      es: 'Solo se conservan las partes que tienes por delante (tras 20 s de reproducción allí). Si retrocedes a una parte anterior, sonará en silencio cuando Twitch elimine el original.',
      fr: "Seules les parties après l'endroit où vous êtes sont gardées (après 20 s de lecture à cet endroit). Si vous revenez en arrière, elles seront muettes une fois l'original supprimé par Twitch.",
      ru: 'Хранятся только части впереди текущего места (после 20 с воспроизведения там). Если перемотать назад, звука не будет, когда Twitch удалит оригинал.',
    },
  'The rest will be saved while you watch.': {
    es: 'El resto se guardará mientras lo ves.',
    fr: 'Le reste sera sauvegardé pendant que vous regardez.',
    ru: 'Остальное сохранится во время просмотра.',
  },
  'Save whole VOD': { es: 'Guardar el VOD completo', fr: 'Sauvegarder toute la VOD', ru: 'Сохранить всю запись' },
  'Export to a file': { es: 'Exportar a un archivo', fr: 'Exporter vers un fichier', ru: 'Экспортировать в файл' },
  'Saved on this computer': {
    es: 'Guardado en este ordenador',
    fr: 'Sauvegardé sur cet ordinateur',
    ru: 'Сохранено на этом компьютере',
  },
  'Copied ✓ paste it in a GitHub issue': {
    es: 'Copiado ✓ pégalo en una incidencia de GitHub',
    fr: 'Copié ✓ collez-le dans un ticket GitHub',
    ru: 'Скопировано ✓ вставьте в issue на GitHub',
  },
  "Couldn't copy (see console)": {
    es: 'No se pudo copiar (mira la consola)',
    fr: 'Copie impossible (voir la console)',
    ru: 'Не удалось скопировать (см. консоль)',
  },
  'Opens a public GitHub issue with the technical details filled in. Nothing is published until you submit it.': {
    es: 'Abre una incidencia pública de GitHub con los datos técnicos ya rellenados. No se publica nada hasta que la envíes.',
    fr: "Ouvre un ticket GitHub public avec les détails techniques déjà remplis. Rien n'est publié tant que vous ne l'envoyez pas.",
    ru: 'Открывает публичный issue на GitHub с уже заполненными техническими данными. Ничего не публикуется, пока вы его не отправите.',
  },
  'deleted by Twitch': { es: 'eliminada por Twitch', fr: 'supprimée par Twitch', ru: 'удалено Twitch' },
  'not checked yet': { es: 'aún sin comprobar', fr: 'pas encore vérifiée', ru: 'ещё не проверено' },
  "sound didn't fit": { es: 'el sonido no encajaba', fr: 'le son ne collait pas', ru: 'звук не совпал' },
  'saved copy unusable': {
    es: 'copia guardada inservible',
    fr: 'copie sauvegardée inutilisable',
    ru: 'сохранённая копия непригодна',
  },
  'checking…': { es: 'comprobando…', fr: 'vérification…', ru: 'проверка…' },
  'Saved in original quality (lossless)': {
    es: 'Guardado en calidad original (sin pérdida)',
    fr: "Sauvegardé en qualité d'origine (sans perte)",
    ru: 'Сохранено в исходном качестве (без потерь)',
  },
  'Saved in high quality (96 kbps)': {
    es: 'Guardado en calidad alta (96 kbps)',
    fr: 'Sauvegardé en haute qualité (96 kbit/s)',
    ru: 'Сохранено в высоком качестве (96 кбит/с)',
  },
  'Saved in small size (64 kbps)': {
    es: 'Guardado en tamaño reducido (64 kbps)',
    fr: 'Sauvegardé en petite taille (64 kbit/s)',
    ru: 'Сохранено в малом размере (64 кбит/с)',
  },
  'how long Twitch keeps the sound depends on the channel, from minutes to several weeks after a stream': {
    es: 'el tiempo que Twitch conserva el sonido depende del canal, entre unos minutos y varias semanas después de un directo',
    fr: 'la durée pendant laquelle Twitch garde le son dépend de la chaîne, de quelques minutes à plusieurs semaines après un stream',
    ru: 'срок, в течение которого Twitch хранит звук, зависит от канала: от нескольких минут до нескольких недель после стрима',
  },
  'Twitch deleted the original sound here in every quality (checked: {qualities}).': {
    es: 'Twitch eliminó aquí el sonido original en todas las calidades (comprobadas: {qualities}).',
    fr: "Twitch a supprimé le son d'origine ici dans toutes les qualités (vérifiées\u00a0: {qualities}).",
    ru: 'Twitch удалил здесь оригинальный звук во всех качествах (проверено: {qualities}).',
  },
  all: { es: 'todas', fr: 'toutes', ru: 'все' },
  "The stream ended {ago}; {kept}, and this part wasn't saved before Twitch deleted it.": {
    es: 'El directo terminó {ago}; {kept}, y esta parte no se guardó antes de que Twitch la eliminara.',
    fr: "Le stream s'est terminé {ago}\u00a0; {kept}, et cette partie n'a pas été sauvegardée avant que Twitch la supprime.",
    ru: 'Стрим закончился {ago}; {kept}. Эта часть не была сохранена до удаления.',
  },
  'Not checked one by one: the stream ended {ago}, and none of {n} parts spread over the VOD still had its sound. It is still checked if you play it ({kept}).':
    {
      es: 'No se comprobó una por una: el directo terminó {ago} y ninguna de {n} partes repartidas por el VOD conservaba su sonido. Se comprobará igualmente si la reproduces ({kept}).',
      fr: "Non vérifiée une par une\u00a0: le stream s'est terminé {ago}, et aucune des {n} parties réparties sur la VOD n'avait encore son son. Elle sera quand même vérifiée si vous la lisez ({kept}).",
      ru: 'Не проверялось по отдельности: стрим закончился {ago}, и ни у одной из {n} частей, взятых по всей записи, звука уже не было. При воспроизведении часть всё равно проверяется ({kept}).',
    },
  'long ago': { es: 'hace mucho', fr: 'il y a longtemps', ru: 'давно' },
  "Twitch's video servers didn't answer when this part was checked. It is checked again automatically.": {
    es: 'Los servidores de vídeo de Twitch no respondieron al comprobar esta parte. Se vuelve a comprobar automáticamente.',
    fr: "Les serveurs vidéo de Twitch n'ont pas répondu lors de la vérification de cette partie. Elle est revérifiée automatiquement.",
    ru: 'Видеосерверы Twitch не ответили при проверке этой части. Она будет проверена снова автоматически.',
  },
  "The original sound was found, but its timing didn't match the video, so it is kept muted to avoid a glitch.": {
    es: 'Se encontró el sonido original, pero no estaba sincronizado con el vídeo, así que se deja en silencio para evitar un fallo.',
    fr: "Le son d'origine a été trouvé, mais il n'était pas synchronisé avec la vidéo\u00a0: la partie reste muette pour éviter un défaut.",
    ru: 'Оригинальный звук найден, но не совпадает с видео по времени, поэтому часть оставлена без звука, чтобы не было сбоев.',
  },
  "Your saved copy of this part couldn't be used, so it is kept muted.": {
    es: 'No se pudo usar tu copia guardada de esta parte, así que sigue en silencio.',
    fr: "Votre copie sauvegardée de cette partie n'a pas pu être utilisée, elle reste donc muette.",
    ru: 'Вашу сохранённую копию этой части не удалось использовать, поэтому она остаётся без звука.',
  },
  'Still being checked.': { es: 'Aún se está comprobando.', fr: 'Vérification en cours.', ru: 'Ещё проверяется.' },
  "{n} parts couldn't be checked: Twitch's video servers didn't answer. They are checked again automatically.": {
    es: [
      'No se pudo comprobar {n} parte: los servidores de vídeo de Twitch no respondieron. Se vuelve a comprobar automáticamente.',
      'No se pudieron comprobar {n} partes: los servidores de vídeo de Twitch no respondieron. Se vuelven a comprobar automáticamente.',
    ],
    fr: [
      "{n} partie n'a pas pu être vérifiée\u00a0: les serveurs vidéo de Twitch n'ont pas répondu. Elle est revérifiée automatiquement.",
      "{n} parties n'ont pas pu être vérifiées\u00a0: les serveurs vidéo de Twitch n'ont pas répondu. Elles sont revérifiées automatiquement.",
    ],
    ru: [
      'Не удалось проверить {n} часть: видеосерверы Twitch не ответили. Проверка повторится автоматически.',
      'Не удалось проверить {n} части: видеосерверы Twitch не ответили. Проверка повторится автоматически.',
      'Не удалось проверить {n} частей: видеосерверы Twitch не ответили. Проверка повторится автоматически.',
    ],
  },
  'Twitch deleted the original sound of {n} parts: the stream ended {ago}, and {kept}. Only audio saved before that can bring it back.':
    {
      es: [
        'Twitch eliminó el sonido original de {n} parte: el directo terminó {ago}, y {kept}. Solo el audio guardado antes puede recuperarlo.',
        'Twitch eliminó el sonido original de {n} partes: el directo terminó {ago}, y {kept}. Solo el audio guardado antes puede recuperarlo.',
      ],
      fr: [
        "Twitch a supprimé le son d'origine de {n} partie\u00a0: le stream s'est terminé {ago}, et {kept}. Seul un audio sauvegardé avant peut le rétablir.",
        "Twitch a supprimé le son d'origine de {n} parties\u00a0: le stream s'est terminé {ago}, et {kept}. Seul un audio sauvegardé avant peut le rétablir.",
      ],
      ru: [
        'Twitch удалил оригинальный звук {n} части: стрим закончился {ago}, а {kept}. Вернуть его может только звук, сохранённый до этого.',
        'Twitch удалил оригинальный звук {n} частей: стрим закончился {ago}, а {kept}. Вернуть его может только звук, сохранённый до этого.',
        'Twitch удалил оригинальный звук {n} частей: стрим закончился {ago}, а {kept}. Вернуть его может только звук, сохранённый до этого.',
      ],
    },
  "Twitch has started deleting this VOD's original sound (the stream ended {ago}): {n} parts are already gone in every quality.":
    {
      es: [
        'Twitch ha empezado a eliminar el sonido original de este VOD (el directo terminó {ago}): {n} parte ya no existe en ninguna calidad.',
        'Twitch ha empezado a eliminar el sonido original de este VOD (el directo terminó {ago}): {n} partes ya no existen en ninguna calidad.',
      ],
      fr: [
        "Twitch a commencé à supprimer le son d'origine de cette VOD (le stream s'est terminé {ago})\u00a0: {n} partie a déjà disparu dans toutes les qualités.",
        "Twitch a commencé à supprimer le son d'origine de cette VOD (le stream s'est terminé {ago})\u00a0: {n} parties ont déjà disparu dans toutes les qualités.",
      ],
      ru: [
        'Twitch начал удалять оригинальный звук этой записи (стрим закончился {ago}): {n} часть уже удалена во всех качествах.',
        'Twitch начал удалять оригинальный звук этой записи (стрим закончился {ago}): {n} части уже удалены во всех качествах.',
        'Twitch начал удалять оригинальный звук этой записи (стрим закончился {ago}): {n} частей уже удалено во всех качествах.',
      ],
    },
  'The rest is being saved on this computer.': {
    es: 'El resto se está guardando en este ordenador.',
    fr: 'Le reste est en cours de sauvegarde sur cet ordinateur.',
    ru: 'Остальное сохраняется на этом компьютере.',
  },
  'Twitch deleted the original sound of {n} parts in every quality.': {
    es: [
      'Twitch eliminó el sonido original de {n} parte en todas las calidades.',
      'Twitch eliminó el sonido original de {n} partes en todas las calidades.',
    ],
    fr: [
      "Twitch a supprimé le son d'origine de {n} partie dans toutes les qualités.",
      "Twitch a supprimé le son d'origine de {n} parties dans toutes les qualités.",
    ],
    ru: [
      'Twitch удалил оригинальный звук {n} части во всех качествах.',
      'Twitch удалил оригинальный звук {n} частей во всех качествах.',
      'Twitch удалил оригинальный звук {n} частей во всех качествах.',
    ],
  },
  'Saving is off in the extension menu, so nothing is kept for later.': {
    es: 'El guardado está desactivado en el menú de la extensión, así que no se conserva nada para después.',
    fr: "La sauvegarde est désactivée dans le menu de l'extension, rien n'est donc gardé pour plus tard.",
    ru: 'Сохранение выключено в меню расширения, поэтому на потом ничего не хранится.',
  },
  'Auto-save is on for {channel}: its next VODs are saved in time.': {
    es: 'El autoguardado está activado para {channel}: sus próximos VOD se guardarán a tiempo.',
    fr: 'La sauvegarde auto est activée pour {channel}\u00a0: ses prochaines VOD seront sauvegardées à temps.',
    ru: 'Автосохранение включено для {channel}: следующие записи сохранятся вовремя.',
  },
  "{n} parts had sound that couldn't be used (see the list).": {
    es: [
      '{n} parte tenía un sonido que no se pudo usar (mira la lista).',
      '{n} partes tenían un sonido que no se pudo usar (mira la lista).',
    ],
    fr: [
      '{n} partie avait un son inutilisable (voir la liste).',
      '{n} parties avaient un son inutilisable (voir la liste).',
    ],
    ru: [
      'У {n} части звук не удалось использовать (см. список).',
      'У {n} частей звук не удалось использовать (см. список).',
      'У {n} частей звук не удалось использовать (см. список).',
    ],
  },
  'Why?': { es: '¿Por qué?', fr: 'Pourquoi\u00a0?', ru: 'Почему?' },
  '✓ New VODs from {channel} will be saved in time (auto-save).': {
    es: '✓ Los nuevos VOD de {channel} se guardarán a tiempo (autoguardado).',
    fr: '✓ Les nouvelles VOD de {channel} seront sauvegardées à temps (sauvegarde auto).',
    ru: '✓ Новые записи {channel} будут сохраняться вовремя (автосохранение).',
  },
  'this quality': { es: 'esta calidad', fr: 'cette qualité', ru: 'этом качестве' },
  'Original {quality} file': {
    es: 'Archivo original {quality}',
    fr: "Fichier d'origine {quality}",
    ru: 'Оригинальный файл {quality}',
  },
  'The unmuted file for the quality you are watching still exists.': {
    es: 'El archivo con sonido de la calidad que estás viendo aún existe.',
    fr: 'Le fichier avec le son existe encore pour la qualité que vous regardez.',
    ru: 'Файл со звуком для просматриваемого качества ещё существует.',
  },
  "Twitch's unmuted backup ({quality})": {
    es: 'Copia con sonido de Twitch ({quality})',
    fr: 'Copie de Twitch avec le son ({quality})',
    ru: 'Резервная копия Twitch со звуком ({quality})',
  },
  'A spare unmuted copy Twitch kept next to the muted file.': {
    es: 'Una copia con sonido que Twitch conservó junto al archivo silenciado.',
    fr: 'Une copie avec le son que Twitch a gardée à côté du fichier muet.',
    ru: 'Запасная копия со звуком, которую Twitch хранит рядом с заглушённым файлом.',
  },
  'Saved copy on this computer': {
    es: 'Copia guardada en este ordenador',
    fr: 'Copie sauvegardée sur cet ordinateur',
    ru: 'Сохранённая копия на этом компьютере',
  },
  'Saved by the extension on {date} while Twitch still had the original.': {
    es: 'Guardada por la extensión el {date}, cuando Twitch aún tenía el original.',
    fr: "Sauvegardée par l'extension le {date}, quand Twitch avait encore l'original.",
    ru: 'Сохранена расширением {date}, пока у Twitch ещё был оригинал.',
  },
  'Saved by the extension while Twitch still had the original.': {
    es: 'Guardada por la extensión cuando Twitch aún tenía el original.',
    fr: "Sauvegardée par l'extension quand Twitch avait encore l'original.",
    ru: 'Сохранена расширением, пока у Twitch ещё был оригинал.',
  },
  'Sound from the audio-only version': {
    es: 'Sonido de la versión solo audio',
    fr: 'Son de la version audio seul',
    ru: 'Звук из версии «только аудио»',
  },
  'Sound from the {quality} version': {
    es: 'Sonido de la versión {quality}',
    fr: 'Son de la version {quality}',
    ru: 'Звук из версии {quality}',
  },
  '(lower sound quality)': {
    es: '(menor calidad de sonido)',
    fr: '(qualité sonore inférieure)',
    ru: '(качество звука ниже)',
  },
  'Deleted in {quality}, still there in other qualities. Only the sound is borrowed; the picture stays {quality}.': {
    es: 'Eliminado en {quality}, pero aún existe en otras calidades. Solo se toma prestado el sonido; la imagen sigue en {quality}.',
    fr: "Supprimé en {quality}, mais encore présent dans d'autres qualités. Seul le son est emprunté\u00a0; l'image reste en {quality}.",
    ru: 'Удалено в {quality}, но ещё есть в других качествах. Берётся только звук; картинка остаётся в {quality}.',
  },
  'Sound from the {quality} unmuted backup': {
    es: 'Sonido de la copia con sonido {quality}',
    fr: 'Son de la copie {quality} avec le son',
    ru: 'Звук из резервной копии {quality}',
  },
  'Only the sound is borrowed; the picture stays {quality}.': {
    es: 'Solo se toma prestado el sonido; la imagen sigue en {quality}.',
    fr: "Seul le son est emprunté\u00a0; l'image reste en {quality}.",
    ru: 'Берётся только звук; картинка остаётся в {quality}.',
  },
  'Checking muted segments: {done} of {muted} done, {found} can be unmuted so far.': {
    es: 'Comprobando segmentos silenciados: {done} de {muted}; por ahora {found} se pueden recuperar.',
    fr: "Vérification des segments muets\u00a0: {done} sur {muted}, dont {found} récupérables pour l'instant.",
    ru: 'Проверка заглушённых фрагментов: {done} из {muted}, пока можно вернуть звук в {found}.',
  },
  'Checking muted segments: {done} of {muted} done.': {
    es: 'Comprobando segmentos silenciados: {done} de {muted}.',
    fr: 'Vérification des segments muets\u00a0: {done} sur {muted}.',
    ru: 'Проверка заглушённых фрагментов: {done} из {muted}.',
  },
  'None of {n} segments spread over the whole VOD can be unmuted: the original sound looks deleted in every quality. Checking the rest to be sure…':
    {
      es: 'Ninguno de {n} segmentos repartidos por todo el VOD se puede recuperar: parece que el sonido original se eliminó en todas las calidades. Comprobando el resto para estar seguros…',
      fr: "Aucun des {n} segments répartis sur toute la VOD n'est récupérable\u00a0: le son d'origine semble supprimé dans toutes les qualités. Vérification du reste pour en être sûr…",
      ru: 'Ни в одном из {n} фрагментов, взятых по всей записи, звук вернуть нельзя: похоже, оригинал удалён во всех качествах. Проверяем остальное, чтобы убедиться…',
    },
  'Early estimate: about {percent}% can be unmuted ({found} of {size} segments spread over the VOD).': {
    es: 'Primera estimación: se puede recuperar cerca del {percent} % ({found} de {size} segmentos repartidos por el VOD).',
    fr: 'Première estimation\u00a0: environ {percent}\u00a0% récupérable ({found} segments sur {size} répartis sur la VOD).',
    ru: 'Предварительная оценка: звук можно вернуть примерно в {percent}% ({found} из {size} фрагментов по всей записи).',
  },
  'The stream ended {ago}. Twitch may have deleted the original sound already: {kept}.': {
    es: 'El directo terminó {ago}. Puede que Twitch ya haya eliminado el sonido original: {kept}.',
    fr: "Le stream s'est terminé {ago}. Twitch a peut-être déjà supprimé le son d'origine\u00a0: {kept}.",
    ru: 'Стрим закончился {ago}. Возможно, Twitch уже удалил оригинальный звук: {kept}.',
  },
  yes: { es: 'sí', fr: 'oui', ru: 'да' },
  '{saved} of {n} segments': {
    es: ['{saved} de {n} segmento', '{saved} de {n} segmentos'],
    fr: ['{saved} sur {n} segment', '{saved} sur {n} segments'],
    ru: ['{saved} из {n} фрагмента', '{saved} из {n} фрагментов', '{saved} из {n} фрагментов'],
  },
  "removed (you're past this part)": {
    es: 'eliminada (ya pasaste esta parte)',
    fr: 'supprimée (vous avez dépassé cette partie)',
    ru: 'удалено (вы уже прошли эту часть)',
  },
  "You've heard this VOD: its saved audio is deleted on {date}, unless you play it again.": {
    es: 'Ya escuchaste este VOD: su audio guardado se elimina el {date}, salvo que lo vuelvas a reproducir.',
    fr: 'Vous avez écouté cette VOD\u00a0: son audio sauvegardé sera supprimé le {date}, sauf si vous la relisez.',
    ru: 'Вы прослушали эту запись: её сохранённый звук удалится {date}, если не включить её снова.',
  },
  "You've heard this VOD: its saved audio is deleted once you close it.": {
    es: 'Ya escuchaste este VOD: su audio guardado se elimina cuando lo cierres.',
    fr: 'Vous avez écouté cette VOD\u00a0: son audio sauvegardé sera supprimé quand vous la fermerez.',
    ru: 'Вы прослушали эту запись: её сохранённый звук удалится, когда вы её закроете.',
  },
  '{n} of {total} segments heard: deleted from {date}, unless you play them again.': {
    es: [
      '{n} de {total} segmentos escuchado: se elimina el {date}, salvo que lo vuelvas a reproducir.',
      '{n} de {total} segmentos escuchados: se eliminan desde el {date}, salvo que los vuelvas a reproducir.',
    ],
    fr: [
      '{n} segment sur {total} écouté\u00a0: supprimé le {date}, sauf si vous le relisez.',
      '{n} segments sur {total} écoutés\u00a0: supprimés à partir du {date}, sauf si vous les relisez.',
    ],
    ru: [
      'Прослушан {n} из {total} фрагментов: удаление с {date}, если не включить снова.',
      'Прослушано {n} из {total} фрагментов: удаление с {date}, если не включить снова.',
      'Прослушано {n} из {total} фрагментов: удаление с {date}, если не включить снова.',
    ],
  },
  '{n} of {total} segments heard: deleted once you close this VOD.': {
    es: [
      '{n} de {total} segmentos escuchado: se elimina cuando cierres este VOD.',
      '{n} de {total} segmentos escuchados: se eliminan cuando cierres este VOD.',
    ],
    fr: [
      '{n} segment sur {total} écouté\u00a0: supprimé quand vous fermerez cette VOD.',
      '{n} segments sur {total} écoutés\u00a0: supprimés quand vous fermerez cette VOD.',
    ],
    ru: [
      'Прослушан {n} из {total} фрагментов: удалится, когда вы закроете эту запись.',
      'Прослушано {n} из {total} фрагментов: удалятся, когда вы закроете эту запись.',
      'Прослушано {n} из {total} фрагментов: удалятся, когда вы закроете эту запись.',
    ],
  },
  "{n} of {total} saved segments heard: all are deleted once you've heard 90% of them.": {
    es: [
      '{n} de {total} segmentos guardados escuchado: se eliminan todos cuando hayas escuchado el 90\u00a0%.',
      '{n} de {total} segmentos guardados escuchados: se eliminan todos cuando hayas escuchado el 90\u00a0%.',
    ],
    fr: [
      '{n} segment sauvegardé sur {total} écouté\u00a0: tous seront supprimés une fois 90\u00a0% écoutés.',
      '{n} segments sauvegardés sur {total} écoutés\u00a0: tous seront supprimés une fois 90\u00a0% écoutés.',
    ],
    ru: [
      'Прослушано {n} из {total} сохранённых фрагментов: все удалятся, когда вы прослушаете 90\u00a0%.',
      'Прослушано {n} из {total} сохранённых фрагментов: все удалятся, когда вы прослушаете 90\u00a0%.',
      'Прослушано {n} из {total} сохранённых фрагментов: все удалятся, когда вы прослушаете 90\u00a0%.',
    ],
  },
  'removed after you watched it': {
    es: 'eliminada después de verla',
    fr: "supprimée après que vous l'avez regardée",
    ru: 'удалено после просмотра',
  },
  'none (saving is off)': {
    es: 'ninguna (el guardado está desactivado)',
    fr: 'aucune (la sauvegarde est désactivée)',
    ru: 'нет (сохранение выключено)',
  },
  none: { es: 'ninguna', fr: 'aucune', ru: 'нет' },
  'not yet': { es: 'todavía no', fr: 'pas encore', ru: 'ещё нет' },
  '{n} removed (behind where you are)': {
    es: '{n} eliminados (ya los pasaste)',
    fr: '{n} supprimés (derrière vous)',
    ru: 'удалено: {n} (позади текущего места)',
  },
  'Saved copy:': { es: 'Copia guardada:', fr: 'Copie sauvegardée\u00a0:', ru: 'Сохранённая копия:' },
  'via {qualities}': { es: 'vía {qualities}', fr: 'via {qualities}', ru: 'через {qualities}' },
  'Back up saved audio': {
    es: 'Copia de seguridad del audio guardado',
    fr: "Exporter l'audio sauvegardé",
    ru: 'Резервная копия сохранённого звука',
  },
  'Saved audio is kept only in this browser. Download a backup file to keep it safe, or to move it to another browser or computer and import it there.':
    {
      es: 'El audio guardado solo está en este navegador. Descarga un archivo de copia de seguridad para protegerlo o para llevarlo a otro navegador u ordenador e importarlo allí.',
      fr: "L'audio sauvegardé n'existe que dans ce navigateur. Téléchargez un fichier de sauvegarde pour le mettre à l'abri, ou pour le déplacer vers un autre navigateur ou ordinateur et l'importer là-bas.",
      ru: 'Сохранённый звук хранится только в этом браузере. Скачайте файл резервной копии, чтобы не потерять его или перенести в другой браузер или на другой компьютер и импортировать там.',
    },
  'The extension is not running on this page. Reload it and try again.': {
    es: 'La extensión no está funcionando en esta página. Recárgala y vuelve a intentarlo.',
    fr: "L'extension ne fonctionne pas sur cette page. Rechargez-la et réessayez.",
    ru: 'Расширение не работает на этой странице. Перезагрузите её и попробуйте снова.',
  },
  Export: { es: 'Exportar', fr: 'Exporter', ru: 'Экспорт' },
  'Include settings & auto-save channels': {
    es: 'Incluir los ajustes y los canales de autoguardado',
    fr: 'Inclure les réglages et les chaînes sauvegardées',
    ru: 'Включить настройки и каналы автосохранения',
  },
  'No saved VOD audio yet. You can still export your settings and auto-save channels.': {
    es: 'Aún no hay audio de VOD guardado. De todos modos puedes exportar tus ajustes y tus canales de autoguardado.',
    fr: "Aucun audio de VOD sauvegardé pour l'instant. Vous pouvez quand même exporter vos réglages et vos chaînes sauvegardées.",
    ru: 'Сохранённого звука записей пока нет. Но можно экспортировать настройки и каналы автосохранения.',
  },
  'Select all': { es: 'Seleccionar todo', fr: 'Tout sélectionner', ru: 'Выбрать все' },
  'Select none': { es: 'No seleccionar nada', fr: 'Ne rien sélectionner', ru: 'Снять выбор' },
  'streamed {date}': { es: 'emitido el {date}', fr: 'diffusée le {date}', ru: 'стрим {date}' },
  '{n} segments': {
    es: ['{n} segmento', '{n} segmentos'],
    fr: ['{n} segment', '{n} segments'],
    ru: ['{n} фрагмент', '{n} фрагмента', '{n} фрагментов'],
  },
  'Compressing lossless saves…': {
    es: 'Comprimiendo lo guardado sin pérdida…',
    fr: 'Compression des sauvegardes sans perte…',
    ru: 'Сжатие сохранений без потерь…',
  },
  'Compressed {n} segments, freed {size}.': {
    es: ['{n} segmento comprimido, {size} liberados.', '{n} segmentos comprimidos, {size} liberados.'],
    fr: ['{n} segment compressé, {size} libérés.', '{n} segments compressés, {size} libérés.'],
    ru: [
      'Сжат {n} фрагмент, освобождено {size}.',
      'Сжато {n} фрагмента, освобождено {size}.',
      'Сжато {n} фрагментов, освобождено {size}.',
    ],
  },
  'Already compressed (nothing smaller to make).': {
    es: 'Ya está comprimido (no se puede reducir más).',
    fr: 'Déjà compressé (impossible de réduire davantage).',
    ru: 'Уже сжато (меньше не сделать).',
  },
  'Compression failed: {why}': {
    es: 'Falló la compresión: {why}',
    fr: 'Échec de la compression\u00a0: {why}',
    ru: 'Не удалось сжать: {why}',
  },
  'Compress lossless saves': {
    es: 'Comprimir lo guardado sin pérdida',
    fr: 'Compresser les sauvegardes sans perte',
    ru: 'Сжать сохранения без потерь',
  },
  'Pick at least one VOD or include settings.': {
    es: 'Elige al menos un VOD o incluye los ajustes.',
    fr: 'Choisissez au moins une VOD ou incluez les réglages.',
    ru: 'Выберите хотя бы одну запись или включите настройки.',
  },
  'Preparing the file…': { es: 'Preparando el archivo…', fr: 'Préparation du fichier…', ru: 'Подготовка файла…' },
  'Downloaded: {what}': { es: 'Descargado: {what}', fr: 'Téléchargé\u00a0: {what}', ru: 'Скачано: {what}' },
  settings: { es: 'ajustes', fr: 'réglages', ru: 'настройки' },
  'Export failed: {why}': {
    es: 'Falló la exportación: {why}',
    fr: "Échec de l'export\u00a0: {why}",
    ru: 'Не удалось экспортировать: {why}',
  },
  'Download backup': {
    es: 'Descargar copia de seguridad',
    fr: 'Télécharger la sauvegarde',
    ru: 'Скачать резервную копию',
  },
  'Pick a .vodunmuter file made by Export.': {
    es: 'Elige un archivo .vodunmuter creado con Exportar.',
    fr: 'Choisissez un fichier .vodunmuter créé avec Exporter.',
    ru: 'Выберите файл .vodunmuter, созданный через «Экспорт».',
  },
  'Also restore settings': {
    es: 'Restaurar también los ajustes',
    fr: 'Restaurer aussi les réglages',
    ru: 'Восстановить и настройки',
  },
  Import: { es: 'Importar', fr: 'Importer', ru: 'Импорт' },
  'Segments already saved in this browser are kept as they are. For the "Keep for" setting, imported VODs count as saved today.':
    {
      es: 'Los segmentos ya guardados en este navegador se quedan como están. Para el ajuste «Conservar durante», los VOD importados cuentan como guardados hoy.',
      fr: "Les segments déjà sauvegardés dans ce navigateur ne changent pas. Pour le réglage «\u00a0Garder pendant\u00a0», les VOD importées comptent comme sauvegardées aujourd'hui.",
      ru: 'Фрагменты, уже сохранённые в этом браузере, не меняются. Для настройки «Хранить» импортированные записи считаются сохранёнными сегодня.',
    },
  unknown: { es: 'desconocido', fr: 'inconnue', ru: 'неизвестно' },
  'No VOD audio': { es: 'Sin audio de VOD', fr: 'Aucun audio de VOD', ru: 'Без звука записей' },
  'Exported {date}.': { es: 'Exportado el {date}.', fr: 'Exporté le {date}.', ru: 'Экспортировано {date}.' },
  'Also restore settings and {n} auto-save channels': {
    es: [
      'Restaurar también los ajustes y {n} canal de autoguardado',
      'Restaurar también los ajustes y {n} canales de autoguardado',
    ],
    fr: [
      'Restaurer aussi les réglages et {n} chaîne sauvegardée',
      'Restaurer aussi les réglages et {n} chaînes sauvegardées',
    ],
    ru: [
      'Восстановить и настройки, и {n} канал автосохранения',
      'Восстановить и настройки, и {n} канала автосохранения',
      'Восстановить и настройки, и {n} каналов автосохранения',
    ],
  },
  'Importing… {done} / {total}': {
    es: 'Importando… {done} / {total}',
    fr: 'Import… {done} / {total}',
    ru: 'Импорт… {done} / {total}',
  },
  'Imported: {what}.': { es: 'Importado: {what}.', fr: 'Importé\u00a0: {what}.', ru: 'Импортировано: {what}.' },
  '{n} segments were already here': {
    es: ['{n} segmento ya estaba aquí', '{n} segmentos ya estaban aquí'],
    fr: ['{n} segment était déjà là', '{n} segments étaient déjà là'],
    ru: ['{n} фрагмент уже был здесь', '{n} фрагмента уже были здесь', '{n} фрагментов уже было здесь'],
  },
  'Settings restored.': { es: 'Ajustes restaurados.', fr: 'Réglages restaurés.', ru: 'Настройки восстановлены.' },
  'Stopped early: browser storage for twitch.tv is full.': {
    es: 'Se detuvo antes de terminar: el almacenamiento del navegador para twitch.tv está lleno.',
    fr: 'Arrêté avant la fin\u00a0: le stockage du navigateur pour twitch.tv est plein.',
    ru: 'Остановлено раньше: хранилище браузера для twitch.tv заполнено.',
  },
  'Open VODs pick it up right away.': {
    es: 'Los VOD abiertos lo usan de inmediato.',
    fr: "Les VOD ouvertes l'utilisent tout de suite.",
    ru: 'Открытые записи сразу его используют.',
  },
  'Import failed: {why}': {
    es: 'Falló la importación: {why}',
    fr: "Échec de l'import\u00a0: {why}",
    ru: 'Не удалось импортировать: {why}',
  },
  'starting…': { es: 'empezando…', fr: 'démarrage…', ru: 'запуск…' },
  'making room first, {done} / {n} parts': {
    es: ['primero se libera espacio, {done} / {n} parte', 'primero se libera espacio, {done} / {n} partes'],
    fr: ["libération d'espace d'abord, {done} / {n} partie", "libération d'espace d'abord, {done} / {n} parties"],
    ru: [
      'сначала освобождаем место, частей: {done} / {n}',
      'сначала освобождаем место, частей: {done} / {n}',
      'сначала освобождаем место, частей: {done} / {n}',
    ],
  },
  'making room first…': {
    es: 'primero se libera espacio…',
    fr: "libération d'espace d'abord…",
    ru: 'сначала освобождаем место…',
  },
  '{saved} / {n} parts': {
    es: ['{saved} / {n} parte', '{saved} / {n} partes'],
    fr: ['{saved} / {n} partie', '{saved} / {n} parties'],
    ru: ['частей: {saved} / {n}', 'частей: {saved} / {n}', 'частей: {saved} / {n}'],
  },
  'checking parts…': { es: 'comprobando partes…', fr: 'vérification des parties…', ru: 'проверка частей…' },
  'subscriber-only': { es: 'solo para suscriptores', fr: 'réservée aux abonnés', ru: 'только для подписчиков' },
  "couldn't save": { es: 'no se pudo guardar', fr: 'sauvegarde impossible', ru: 'не удалось сохранить' },
  'nothing muted': { es: 'nada silenciado', fr: 'rien de muet', ru: 'без заглушённых частей' },
  'already deleted by Twitch': {
    es: 'ya eliminado por Twitch',
    fr: 'déjà supprimé par Twitch',
    ru: 'уже удалено Twitch',
  },
  'storage limit reached': {
    es: 'límite de almacenamiento alcanzado',
    fr: 'limite de stockage atteinte',
    ru: 'достигнут лимит хранилища',
  },
  'VOD Unmuter is working…': {
    es: 'VOD Unmuter está trabajando…',
    fr: 'VOD Unmuter travaille…',
    ru: 'VOD Unmuter работает…',
  },
  'Getting ready…': { es: 'Preparando…', fr: 'Préparation…', ru: 'Подготовка…' },
  "VOD Unmuter opened this tab in the background. It closes by itself when it's done: you can ignore it.": {
    es: 'VOD Unmuter abrió esta pestaña en segundo plano. Se cierra sola cuando termina: puedes ignorarla.',
    fr: "VOD Unmuter a ouvert cet onglet en arrière-plan. Il se ferme tout seul à la fin\u00a0: vous pouvez l'ignorer.",
    ru: 'VOD Unmuter открыл эту вкладку в фоне. Она закроется сама, когда всё будет готово: можно не обращать внимания.',
  },
  'All VODs': { es: 'Todos los VOD', fr: 'Toutes les VOD', ru: 'Все записи' },
  'Parts made smaller': { es: 'Partes reducidas', fr: 'Parties réduites', ru: 'Сжатые части' },
  Finished: { es: 'Terminados', fr: 'Terminées', ru: 'Готово' },
  'Why is this tab open?': {
    es: '¿Por qué está abierta esta pestaña?',
    fr: 'Pourquoi cet onglet est-il ouvert\u00a0?',
    ru: 'Почему открыта эта вкладка?',
  },
  'Twitch deletes the original sound of muted parts, from minutes to several weeks after a stream, depending on the channel. VOD Unmuter saves it on this computer before that, for the channels you chose, so those VODs stay unmuted.':
    {
      es: 'Twitch elimina el sonido original de las partes silenciadas entre unos minutos y varias semanas después de un directo, según el canal. VOD Unmuter lo guarda antes en este ordenador, para los canales que elegiste, y así esos VOD conservan el sonido.',
      fr: "Twitch supprime le son d'origine des parties muettes, de quelques minutes à plusieurs semaines après un stream, selon la chaîne. VOD Unmuter le sauvegarde avant sur cet ordinateur, pour les chaînes que vous avez choisies\u00a0: ces VOD gardent leur son.",
      ru: 'Twitch удаляет оригинальный звук заглушённых частей через несколько минут или несколько недель после стрима, в зависимости от канала. VOD Unmuter успевает сохранить его на этом компьютере для выбранных вами каналов, и эти записи остаются со звуком.',
    },
  "The saved sound is kept in twitch.tv's storage in this browser, so the extension needs a twitch.tv page to reach it. This one is the smallest page Twitch has. Nothing here is sent anywhere.":
    {
      es: 'El sonido guardado está en el almacenamiento de twitch.tv en este navegador, así que la extensión necesita una página de twitch.tv para acceder a él. Esta es la página más pequeña que tiene Twitch. Nada de esto se envía a ningún sitio.',
      fr: "Le son sauvegardé est dans le stockage de twitch.tv dans ce navigateur\u00a0: l'extension a donc besoin d'une page twitch.tv pour y accéder. Celle-ci est la plus petite page de Twitch. Rien n'est envoyé où que ce soit.",
      ru: 'Сохранённый звук лежит в хранилище twitch.tv в этом браузере, поэтому расширению нужна страница twitch.tv, чтобы до него добраться. Это самая маленькая страница Twitch. Отсюда ничего никуда не отправляется.',
    },
  'Prefer it never opens? Turn off "Open a Twitch tab if needed" in the extension\'s menu: it will then only use Twitch tabs you already have open.':
    {
      es: '¿Prefieres que no se abra nunca? Desactiva «Abrir una pestaña de Twitch si hace falta» en el menú de la extensión: entonces solo usará las pestañas de Twitch que ya tengas abiertas.',
      fr: "Vous préférez qu'il ne s'ouvre jamais\u00a0? Désactivez «\u00a0Ouvrir un onglet Twitch si besoin\u00a0» dans le menu de l'extension\u00a0: elle n'utilisera alors que les onglets Twitch déjà ouverts.",
      ru: 'Не хотите, чтобы она открывалась? Выключите «Открывать вкладку Twitch при необходимости» в меню расширения: тогда будут использоваться только уже открытые вкладки Twitch.',
    },
  'Taking longer than usual': {
    es: 'Está tardando más de lo habitual',
    fr: "C'est plus long que d'habitude",
    ru: 'Дольше обычного',
  },
  'You can close this tab: auto-save tries again by itself.': {
    es: 'Puedes cerrar esta pestaña: el autoguardado lo vuelve a intentar solo.',
    fr: 'Vous pouvez fermer cet onglet\u00a0: la sauvegarde auto réessaiera toute seule.',
    ru: 'Эту вкладку можно закрыть: автосохранение само повторит попытку.',
  },
  '{done} of {n} parts done': {
    es: ['{done} de {n} parte lista', '{done} de {n} partes listas'],
    fr: ['{done} partie sur {n} terminée', '{done} parties sur {n} terminées'],
    ru: ['готово {done} из {n} части', 'готово {done} из {n} частей', 'готово {done} из {n} частей'],
  },
  '{n} more VODs after this one': {
    es: ['{n} VOD más después de este', '{n} VOD más después de este'],
    fr: ['encore {n} VOD après celle-ci', 'encore {n} VOD après celle-ci'],
    ru: ['ещё {n} запись после этой', 'ещё {n} записи после этой', 'ещё {n} записей после этой'],
  },
  '{n} more VODs after these': {
    es: ['{n} VOD más después de estos', '{n} VOD más después de estos'],
    fr: ['encore {n} VOD après celles-ci', 'encore {n} VOD après celles-ci'],
    ru: ['ещё {n} запись после этих', 'ещё {n} записи после этих', 'ещё {n} записей после этих'],
  },
  'Saving muted audio': {
    es: 'Guardando el audio silenciado',
    fr: 'Sauvegarde du son coupé',
    ru: 'Сохранение заглушённого звука',
  },
  "You can keep using your other tabs. This one closes by itself when it's done.": {
    es: 'Puedes seguir usando tus otras pestañas. Esta se cierra sola cuando termina.',
    fr: 'Vous pouvez continuer à utiliser vos autres onglets. Celui-ci se ferme tout seul à la fin.',
    ru: 'Можно продолжать пользоваться другими вкладками. Эта закроется сама, когда всё будет готово.',
  },
  'Making the saved audio smaller': {
    es: 'Reduciendo el audio guardado',
    fr: "Réduction de l'audio sauvegardé",
    ru: 'Сжатие сохранённого звука',
  },
  'Everything is saved. This tab closes by itself after this step.': {
    es: 'Todo está guardado. Esta pestaña se cierra sola después de este paso.',
    fr: 'Tout est sauvegardé. Cet onglet se ferme tout seul après cette étape.',
    ru: 'Всё сохранено. Эта вкладка закроется сама после этого шага.',
  },
  'Reading the channels you follow': {
    es: 'Leyendo los canales que sigues',
    fr: 'Lecture des chaînes que vous suivez',
    ru: 'Чтение отслеживаемых каналов',
  },
  "To know which channels to auto-save. This tab closes by itself when it's done.": {
    es: 'Para saber qué canales autoguardar. Esta pestaña se cierra sola cuando termina.',
    fr: 'Pour savoir quelles chaînes sauvegarder. Cet onglet se ferme tout seul à la fin.',
    ru: 'Чтобы знать, какие каналы автосохранять. Эта вкладка закроется сама, когда всё будет готово.',
  },
  'Reading your saved audio': {
    es: 'Leyendo tu audio guardado',
    fr: 'Lecture de votre audio sauvegardé',
    ru: 'Чтение сохранённого звука',
  },
  "For the extension's menu. This tab closes by itself a minute after you're done.": {
    es: 'Para el menú de la extensión. Esta pestaña se cierra sola un minuto después de que termines.',
    fr: "Pour le menu de l'extension. Cet onglet se ferme tout seul une minute après que vous avez fini.",
    ru: 'Для меню расширения. Эта вкладка закроется сама через минуту после того, как вы закончите.',
  },
  'Saving sound from live streams': {
    es: 'Guardando el audio de los directos',
    fr: 'Sauvegarde du son des directs',
    ru: 'Сохранение звука идущих стримов',
  },
  'New sound is downloaded every few minutes. This tab stays open until the streams end, then closes by itself.': {
    es: 'El audio nuevo se descarga cada pocos minutos. Esta pestaña queda abierta hasta que terminen los directos y luego se cierra sola.',
    fr: "Le nouveau son est téléchargé toutes les quelques minutes. Cet onglet reste ouvert jusqu'à la fin des directs, puis se ferme tout seul.",
    ru: 'Новый звук загружается каждые несколько минут. Эта вкладка остаётся открытой до конца стримов, а потом закроется сама.',
  },
  'Everything is saved.': { es: 'Todo está guardado.', fr: 'Tout est sauvegardé.', ru: 'Всё сохранено.' },
  'All done': { es: 'Todo listo', fr: 'Terminé', ru: 'Всё готово' },
  '{n} muted parts saved ({what}).': {
    es: ['{n} parte silenciada guardada ({what}).', '{n} partes silenciadas guardadas ({what}).'],
    fr: ['{n} partie muette sauvegardée ({what}).', '{n} parties muettes sauvegardées ({what}).'],
    ru: [
      'Сохранена {n} заглушённая часть ({what}).',
      'Сохранено {n} заглушённые части ({what}).',
      'Сохранено {n} заглушённых частей ({what}).',
    ],
  },
  'Nothing new to save this time.': {
    es: 'Esta vez no había nada nuevo que guardar.',
    fr: 'Rien de nouveau à sauvegarder cette fois.',
    ru: 'В этот раз нечего сохранять.',
  },
  'This tab closes in a moment.': {
    es: 'Esta pestaña se cerrará en un momento.',
    fr: 'Cet onglet va se fermer dans un instant.',
    ru: 'Эта вкладка сейчас закроется.',
  },
  Done: { es: 'Listo', fr: 'Terminé', ru: 'Готово' },
  '✓ Audio unmuted': { es: '✓ Sonido recuperado', fr: '✓ Son rétabli', ru: '✓ Звук возвращён' },
  '… Not checked yet': { es: '… Aún sin comprobar', fr: '… Pas encore vérifié', ru: '… Ещё не проверено' },
  '… Checked again soon': {
    es: '… Se volverá a comprobar pronto',
    fr: '… Bientôt revérifié',
    ru: '… Скоро проверим снова',
  },
  '✕ Still muted': { es: '✕ Sigue en silencio', fr: '✕ Encore muet', ru: '✕ Всё ещё без звука' },
  'Where the sound comes from': { es: 'De dónde viene el sonido', fr: "D'où vient le son", ru: 'Откуда берётся звук' },
  'Skipped {from} – {to} (still muted)': {
    es: 'Se saltó {from} – {to} (sigue en silencio)',
    fr: 'Passé\u00a0: {from} – {to} (encore muet)',
    ru: 'Пропущено {from} – {to} (без звука)',
  },
};

startTexts([SHARED, TEXTS]);
