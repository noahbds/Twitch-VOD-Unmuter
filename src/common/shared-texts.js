// Library: the translations of the texts that several parts show, and of the
// messages kept in English (stored-errors.js). By English text; a list has the
// plural forms (translate.js tn). tools/build/texts.mjs says what is missing.

export const TEXTS = {
  '{n} MB': { es: '{n} MB', fr: '{n} Mo', ru: '{n} МБ' },
  '{n} GB': { es: '{n} GB', fr: '{n} Go', ru: '{n} ГБ' },
  '{s}s': { es: '{s} s', fr: '{s} s', ru: '{s} с' },
  '{m}m {s}s': { es: '{m} min {s} s', fr: '{m} min {s} s', ru: '{m} мин {s} с' },
  '{h}h {m}m': { es: '{h} h {m} min', fr: '{h} h {m} min', ru: '{h} ч {m} мин' },
  'just now': { es: 'ahora mismo', fr: "à l'instant", ru: 'только что' },
  '{n} min ago': { es: 'hace {n} min', fr: 'il y a {n} min', ru: '{n} мин назад' },
  '{n} h ago': { es: 'hace {n} h', fr: 'il y a {n} h', ru: '{n} ч назад' },
  '{n} days ago': {
    es: ['hace {n} día', 'hace {n} días'],
    fr: ['il y a {n} jour', 'il y a {n} jours'],
    ru: ['{n} день назад', '{n} дня назад', '{n} дней назад'],
  },
  'less than an hour ago': { es: 'hace menos de una hora', fr: "il y a moins d'une heure", ru: 'меньше часа назад' },
  '{n} hours ago': {
    es: ['hace {n} hora', 'hace {n} horas'],
    fr: ['il y a {n} heure', 'il y a {n} heures'],
    ru: ['{n} час назад', '{n} часа назад', '{n} часов назад'],
  },
  ' and ': { es: ' y ', fr: ' et ', ru: ' и ' },
  'subscriber-only: TwitchNoSub is installed but could not open this VOD': {
    es: 'solo para suscriptores: TwitchNoSub está instalado, pero no pudo abrir este VOD',
    fr: "réservée aux abonnés\u00a0: TwitchNoSub est installé mais n'a pas pu ouvrir cette VOD",
    ru: 'только для подписчиков: TwitchNoSub установлен, но не смог открыть эту запись',
  },
  "subscriber-only: TwitchNoSub is installed, but its version for Chrome loads its code from the web, which auto-save won't run: its newer code (github.com/besuper/TwitchNoSub) works":
    {
      es: 'solo para suscriptores: TwitchNoSub está instalado, pero su versión para Chrome carga su código desde la web y el autoguardado no lo ejecuta: su código más reciente (github.com/besuper/TwitchNoSub) sí funciona',
      fr: "réservée aux abonnés\u00a0: TwitchNoSub est installé, mais sa version pour Chrome charge son code depuis le web, ce que la sauvegarde auto n'exécute pas\u00a0: son code plus récent (github.com/besuper/TwitchNoSub) fonctionne",
      ru: 'только для подписчиков: TwitchNoSub установлен, но его версия для Chrome загружает код из интернета, а автосохранение такой код не запускает: более новая версия (github.com/besuper/TwitchNoSub) подходит',
    },
  'subscriber-only: log in to Twitch with an account subscribed to this channel, or install TwitchNoSub': {
    es: 'solo para suscriptores: inicia sesión en Twitch con una cuenta suscrita a este canal o instala TwitchNoSub',
    fr: 'réservée aux abonnés\u00a0: connectez-vous à Twitch avec un compte abonné à cette chaîne, ou installez TwitchNoSub',
    ru: 'только для подписчиков: войдите в Twitch с аккаунтом, подписанным на этот канал, или установите TwitchNoSub',
  },
  'Twitch did not give access to this VOD': {
    es: 'Twitch no dio acceso a este VOD',
    fr: "Twitch n'a pas donné accès à cette VOD",
    ru: 'Twitch не дал доступ к этой записи',
  },
  'no video in this VOD': {
    es: 'este VOD no tiene vídeo',
    fr: 'pas de vidéo dans cette VOD',
    ru: 'в этой записи нет видео',
  },
  'channel not found': { es: 'canal no encontrado', fr: 'chaîne introuvable', ru: 'канал не найден' },
  'the Twitch tab did not answer': {
    es: 'la pestaña de Twitch no respondió',
    fr: "l'onglet Twitch n'a pas répondu",
    ru: 'вкладка Twitch не ответила',
  },
  "Twitch asked for a check this page can't give: open any twitch.tv page, then try again": {
    es: 'Twitch pidió una comprobación que esta página no puede dar: abre cualquier página de twitch.tv y vuelve a intentarlo',
    fr: "Twitch a demandé une vérification que cette page ne peut pas fournir\u00a0: ouvrez n'importe quelle page twitch.tv, puis réessayez",
    ru: 'Twitch запросил проверку, которую эта страница пройти не может: откройте любую страницу twitch.tv и попробуйте снова',
  },
  'not logged in to Twitch': {
    es: 'no has iniciado sesión en Twitch',
    fr: "vous n'êtes pas connecté à Twitch",
    ru: 'вы не вошли в Twitch',
  },
  "The extension isn't allowed on twitch.tv: click Allow at the top of this menu": {
    es: 'La extensión no tiene permiso en twitch.tv: haz clic en Permitir en la parte superior de este menú',
    fr: "L'extension n'est pas autorisée sur twitch.tv\u00a0: cliquez sur Autoriser en haut de ce menu",
    ru: 'Расширению не разрешён доступ к twitch.tv: нажмите «Разрешить» вверху этого меню',
  },
  'Reload your Twitch tab: it was open before the extension was updated': {
    es: 'Recarga tu pestaña de Twitch: ya estaba abierta antes de que se actualizara la extensión',
    fr: "Rechargez votre onglet Twitch\u00a0: il était ouvert avant la mise à jour de l'extension",
    ru: 'Перезагрузите вкладку Twitch: она была открыта до обновления расширения',
  },
  'Waiting for a Twitch tab to be open': {
    es: 'Esperando a que haya una pestaña de Twitch abierta',
    fr: "En attente d'un onglet Twitch ouvert",
    ru: 'Ожидание открытой вкладки Twitch',
  },
  'Could not reach the Twitch tab': {
    es: 'No se pudo contactar con la pestaña de Twitch',
    fr: "Impossible de joindre l'onglet Twitch",
    ru: 'Не удалось связаться с вкладкой Twitch',
  },
  'No VOD to save.': {
    es: 'No hay ningún VOD que guardar.',
    fr: 'Aucune VOD à sauvegarder.',
    ru: 'Нет записей для сохранения.',
  },
  'Turn on "Save audio for later" in Settings first.': {
    es: 'Primero activa «Guardar el audio para después» en Ajustes.',
    fr: "Activez d'abord «\u00a0Sauvegarder l'audio pour plus tard\u00a0» dans Réglages.",
    ru: 'Сначала включите «Сохранять звук на потом» в настройках.',
  },
  'Twitch has no such VOD: it may be deleted.': {
    es: 'Twitch no tiene ese VOD: puede que se haya eliminado.',
    fr: "Twitch n'a pas cette VOD\u00a0: elle a peut-être été supprimée.",
    ru: 'На Twitch нет такой записи: возможно, она удалена.',
  },
  'This is not a VOD Unmuter backup file.': {
    es: 'Este archivo no es una copia de seguridad de VOD Unmuter.',
    fr: "Ce fichier n'est pas une sauvegarde de VOD Unmuter.",
    ru: 'Это не файл резервной копии VOD Unmuter.',
  },
  'This backup file is damaged or incomplete.': {
    es: 'Este archivo de copia de seguridad está dañado o incompleto.',
    fr: 'Ce fichier de sauvegarde est abîmé ou incomplet.',
    ru: 'Этот файл резервной копии повреждён или неполон.',
  },
  'This backup was made by a newer version of the extension, or is damaged.': {
    es: 'Esta copia de seguridad se hizo con una versión más reciente de la extensión o está dañada.',
    fr: "Cette sauvegarde vient d'une version plus récente de l'extension, ou elle est abîmée.",
    ru: 'Эта резервная копия создана более новой версией расширения или повреждена.',
  },
  'The backup file is damaged.': {
    es: 'El archivo de copia de seguridad está dañado.',
    fr: 'Le fichier de sauvegarde est abîmé.',
    ru: 'Файл резервной копии повреждён.',
  },
  'The backup file is incomplete.': {
    es: 'El archivo de copia de seguridad está incompleto.',
    fr: 'Le fichier de sauvegarde est incomplet.',
    ru: 'Файл резервной копии неполон.',
  },
  'Saved audio is not available on this page.': {
    es: 'El audio guardado no está disponible en esta página.',
    fr: "L'audio sauvegardé n'est pas disponible sur cette page.",
    ru: 'Сохранённый звук недоступен на этой странице.',
  },
  '"Restore muted audio" is turned off': {
    es: '«Recuperar el audio silenciado» está desactivado',
    fr: '«\u00a0Rétablir le son coupé\u00a0» est désactivé',
    ru: 'Настройка «Возвращать заглушённый звук» выключена',
  },
  'browser storage (IndexedDB) is blocked here, e.g. a private window: nothing can be saved': {
    es: 'el almacenamiento del navegador (IndexedDB) está bloqueado aquí, p. ej. en una ventana privada: no se puede guardar nada',
    fr: 'le stockage du navigateur (IndexedDB) est bloqué ici, par exemple dans une fenêtre privée\u00a0: rien ne peut être sauvegardé',
    ru: 'хранилище браузера (IndexedDB) здесь заблокировано, например в приватном окне: ничего нельзя сохранить',
  },
  'browser storage for twitch.tv is full: saving stopped': {
    es: 'el almacenamiento del navegador para twitch.tv está lleno: se dejó de guardar',
    fr: "le stockage du navigateur pour twitch.tv est plein\u00a0: la sauvegarde s'est arrêtée",
    ru: 'хранилище браузера для twitch.tv заполнено: сохранение остановлено',
  },
  "the extension isn't running inside Twitch's player on this page": {
    es: 'la extensión no está funcionando dentro del reproductor de Twitch en esta página',
    fr: "l'extension ne fonctionne pas dans le lecteur de Twitch sur cette page",
    ru: 'расширение не работает внутри плеера Twitch на этой странице',
  },
  'embedded player or mobile site: Twitch only gives the original sound to www.twitch.tv': {
    es: 'reproductor insertado o sitio móvil: Twitch solo da el sonido original a www.twitch.tv',
    fr: "lecteur intégré ou site mobile\u00a0: Twitch ne donne le son d'origine qu'à www.twitch.tv",
    ru: 'встроенный плеер или мобильный сайт: Twitch отдаёт оригинальный звук только на www.twitch.tv',
  },
  "this browser can't compress saved audio (no AAC encoder): saves stay lossless": {
    es: 'este navegador no puede comprimir el audio guardado (no tiene codificador AAC): se guarda sin pérdida',
    fr: "ce navigateur ne peut pas compresser l'audio sauvegardé (pas d'encodeur AAC)\u00a0: il reste sans perte",
    ru: 'этот браузер не может сжимать сохранённый звук (нет кодировщика AAC): он хранится без потерь',
  },
  "VOD Unmuter reached Twitch's player, but it has not identified muted parts in this VOD's playlist. They stay muted. The playlist format may have changed: copy the diagnostic report and open an issue on GitHub.":
    {
      es: 'VOD Unmuter llegó al reproductor de Twitch, pero no identificó partes silenciadas en la lista de reproducción de este VOD. Siguen silenciadas. Puede que el formato de la lista haya cambiado: copia el informe de diagnóstico y abre una incidencia en GitHub.',
      fr: "VOD Unmuter a atteint le lecteur de Twitch, mais n'a pas trouvé de parties muettes dans la playlist de cette VOD. Elles restent muettes. Le format de la playlist a peut-être changé\u00a0: copiez le rapport de diagnostic et ouvrez un ticket sur GitHub.",
      ru: 'VOD Unmuter подключился к плееру Twitch, но не нашёл заглушённых частей в плейлисте этой записи. Они остаются без звука. Возможно, формат плейлиста изменился: скопируйте диагностический отчёт и создайте issue на GitHub.',
    },
  "VOD Unmuter couldn't reach Twitch's player on this page, so muted parts stay muted. Reload the page. If it keeps happening, another extension may be starting the player first: copy the diagnostic report and open an issue on GitHub.":
    {
      es: 'VOD Unmuter no pudo llegar al reproductor de Twitch en esta página, así que las partes silenciadas siguen sin sonido. Recarga la página. Si sigue pasando, puede que otra extensión inicie el reproductor antes: copia el informe de diagnóstico y abre una incidencia en GitHub.',
      fr: "VOD Unmuter n'a pas pu atteindre le lecteur de Twitch sur cette page, les parties muettes restent donc muettes. Rechargez la page. Si cela continue, une autre extension démarre peut-être le lecteur avant\u00a0: copiez le rapport de diagnostic et ouvrez un ticket sur GitHub.",
      ru: 'VOD Unmuter не смог подключиться к плееру Twitch на этой странице, поэтому заглушённые части остаются без звука. Перезагрузите страницу. Если это повторяется, возможно, другое расширение запускает плеер раньше: скопируйте диагностический отчёт и создайте issue на GitHub.',
    },
  'Twitch answered {code}': {
    es: 'Twitch respondió {code}',
    fr: 'Twitch a répondu {code}',
    ru: 'Twitch ответил {code}',
  },
  "Twitch didn't answer ({why}). Try again in a moment.": {
    es: 'Twitch no respondió ({why}). Vuelve a intentarlo en un momento.',
    fr: "Twitch n'a pas répondu ({why}). Réessayez dans un instant.",
    ru: 'Twitch не ответил ({why}). Попробуйте ещё раз чуть позже.',
  },
  Quality: { es: 'Calidad', fr: 'Qualité', ru: 'Качество' },
  Settings: { es: 'Ajustes', fr: 'Réglages', ru: 'Настройки' },
  Pinned: { es: 'Fijado', fr: 'Épinglée', ru: 'Закреплено' },
  Pin: { es: 'Fijar', fr: 'Épingler', ru: 'Закрепить' },
  'Preparing…': { es: 'Preparando…', fr: 'Préparation…', ru: 'Подготовка…' },
  "Auto-save {channel}'s next VODs": {
    es: 'Autoguardar los próximos VOD de {channel}',
    fr: 'Sauvegarder les prochaines VOD de {channel}',
    ru: 'Автосохранять следующие записи {channel}',
  },
  'Unknown channel': { es: 'Canal desconocido', fr: 'Chaîne inconnue', ru: 'Неизвестный канал' },
  '{n} VODs': {
    es: ['{n} VOD', '{n} VOD'],
    fr: ['{n} VOD', '{n} VOD'],
    ru: ['{n} запись', '{n} записи', '{n} записей'],
  },
  '{saved} of {n} parts saved': {
    es: ['{saved} de {n} parte guardada', '{saved} de {n} partes guardadas'],
    fr: ['{saved} partie sur {n} sauvegardée', '{saved} parties sur {n} sauvegardées'],
    ru: ['сохранено {saved} из {n} части', 'сохранено {saved} из {n} частей', 'сохранено {saved} из {n} частей'],
  },
  '{n} parts saved': {
    es: ['{n} parte guardada', '{n} partes guardadas'],
    fr: ['{n} partie sauvegardée', '{n} parties sauvegardées'],
    ru: ['сохранена {n} часть', 'сохранено {n} части', 'сохранено {n} частей'],
  },
  '{n} already deleted by Twitch': {
    es: ['{n} ya eliminada por Twitch', '{n} ya eliminadas por Twitch'],
    fr: ['{n} déjà supprimée par Twitch', '{n} déjà supprimées par Twitch'],
    ru: ['{n} уже удалена Twitch', '{n} уже удалены Twitch', '{n} уже удалено Twitch'],
  },
  'Making saved audio smaller': {
    es: 'Reduciendo el audio guardado',
    fr: "Réduction de l'audio sauvegardé",
    ru: 'Сжатие сохранённого звука',
  },
  '{done} of {n} VODs done': {
    es: ['{done} de {n} VOD', '{done} de {n} VOD'],
    fr: ['{done} VOD sur {n}', '{done} VOD sur {n}'],
    ru: ['готово {done} из {n} записи', 'готово {done} из {n} записей', 'готово {done} из {n} записей'],
  },
  Undo: { es: 'Deshacer', fr: 'Annuler', ru: 'Отменить' },
  '{n} only in big files': {
    es: ['{n} solo en archivos grandes', '{n} solo en archivos grandes'],
    fr: ['{n} seulement dans de gros fichiers', '{n} seulement dans de gros fichiers'],
    ru: ['{n} только в больших файлах', '{n} только в больших файлах', '{n} только в больших файлах'],
  },
};
