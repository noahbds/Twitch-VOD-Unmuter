# Store listings in Russian, Spanish and French

Translations of the English texts in [STORE_LISTING.md](STORE_LISTING.md). When
one of those changes, change it here too. Names of buttons and settings are the
ones the extension shows in that language.

Paste them once a version with `_locales/` (3.3.0 or later) is uploaded: before
that, the extension itself is only in English.

- **Chrome Web Store:** in *Store listing*, choose the language, then paste the
  description. The short summary is not typed there: it comes from the package
  (`src/_locales/<language>/messages.json`).
  Then, under *Screenshots*, add that language's own: `assets/art/store/store-1280x800.png`
  first, then four of the five in `assets/art/screenshots/fr/`, `es/` or `ru/`
  (same names and order as the English ones). The logo and the promotional
  images only show the name: they stay the same.
- **Firefox Add-ons:** in *Edit Product Page*, choose the language, then paste
  the summary and the description. Keep the name "Twitch VOD Unmuter".
  Its screenshots are the same for every language: keep the English ones.

The rest (links, privacy answers, notes to reviewers) stays as it is in
STORE_LISTING.md.

---

# Russian

## Russian: Chrome Web Store description

```
Twitch VOD Unmuter возвращает звук в заглушённые части записей Twitch.

Когда Twitch заглушает часть записи (обычно из-за музыки), оригинальный звук ещё какое-то время хранится на его серверах: от нескольких минут до нескольких недель после стрима, в зависимости от канала. Twitch VOD Unmuter находит этот звук и воспроизводит его прямо в обычном плеере Twitch. Расширение может также сохранить его на вашем компьютере, и запись останется со звуком даже после того, как Twitch удалит оригинал.

ВОЗМОЖНОСТИ

• Автоматически: откройте запись, и заглушённые части воспроизводятся со звуком. Ничего нажимать не нужно.
• Любое качество как запасное: Twitch хранит отдельную копию для каждого качества и удаляет их по отдельности. Если в вашем качестве звук части уже удалён, он берётся из другого, а картинка остаётся в вашем.
• Счётчик в плеере, рядом с кнопкой настроек: скольким заглушённым частям возвращён звук. Нажмите на него, чтобы увидеть подробности и список всех заглушённых частей.
• Зелёная полоса перемотки: части с возвращённым звуком зелёные, всё ещё заглушённые красные. Наведите курсор на часть, чтобы узнать её время, откуда взят звук, сохранена ли она и почему она всё ещё без звука.
• Понятные объяснения: панель счётчика сообщает, почему звук возвращён не везде (например, Twitch удалил оригинальный звук, потому что стрим закончился 3 дня назад), и предлагает автоматически сохранять следующие записи этого канала.
• Быстро: оценка за несколько секунд, затем проверяется каждая заглушённая часть. Записи, звук которых Twitch давно удалил, распознаются за секунды, а повторное открытие записи происходит почти мгновенно.
• Сохранение звука на потом: звук заглушённых частей хранится на вашем компьютере в сжатом виде, около 0,75 МБ на минуту, с лимитом хранилища и автоматическим удалением через выбранный вами срок. Можно сохранять всю запись или только части впереди текущего места (удобно, если вы досматриваете стрим, который начали смотреть в прямом эфире).
• Сохранённый звук в меню: поиск, сортировка и фильтры, закрепление записей, которые нужно хранить всегда, экспорт и удаление сразу нескольких, отмена удаления в течение 30 секунд.
• Автосохранение каналов: добавьте любимые каналы или включите «Отслеживаемые каналы», и их новые записи (и идущие стримы) будут сохраняться, даже если вы их не открываете. Ненужные каналы можно исключить или приостановить, а чтобы сохранить любую запись, достаточно вставить ссылку на неё. По желанию расширение пришлёт уведомление, когда всё готово.
• Сохранение во время стрима (по умолчанию выключено): у некоторых каналов звук пропадает через считаные минуты после конца. Если включить, звук сохраняется ещё во время стрима — для каналов, которые часто его теряют, или для выбранных вами. Заглушённые части остаются, остальное удаляется через 3 часа. Около 100 МБ загрузки за час стрима.
• Резервные копии: экспортируйте сохранённый звук в файл и импортируйте его в том же или другом браузере.

ПОЛЕЗНО ЗНАТЬ

• Вернуть звук можно, только пока оригинал ещё есть у Twitch (от нескольких минут до нескольких недель после стрима, в зависимости от канала) или если расширение сохранило его раньше. Для этого и нужно автосохранение.
• Работает и с записями стримов, которые ещё идут.
• Записи только для подписчиков работают, если вы вошли в Twitch с аккаунтом, у которого есть подписка.
• Twitch VOD Unmuter не связан с Twitch и не одобрен им.

ВОПРОСЫ И ОТВЕТЫ

Почему эта старая запись всё ещё без звука?
Twitch удаляет оригинальный звук заглушённых частей через несколько минут или недель после стрима, в зависимости от канала. После этого помочь может только звук, который расширение сохранило заранее. Добавьте каналы, которые смотрите, в автосохранение, чтобы следующие записи сохранялись вовремя. Наведите курсор на красную часть полосы перемотки, чтобы узнать, почему она всё ещё без звука.

Работает ли расширение с записями только для подписчиков?
Да, если вы вошли в Twitch с аккаунтом, у которого есть подписка.

Почему расширение не работает во встроенных плеерах и на мобильном сайте?
Twitch отдаёт оригинальный звук только сайту www.twitch.tv. Счётчик предложит открыть запись там.

Что-то не так?
Нажмите «Сообщить о проблеме» в панели счётчика или на вкладке «Справка» в меню расширения. Откроется issue на GitHub с уже заполненными техническими данными: проверьте его и отправьте. На вкладке «Справка» есть и строка состояния.

КОНФИДЕНЦИАЛЬНОСТЬ

Всё остаётся в вашем браузере. Без аккаунта, без сервера, без аналитики, без слежки. Расширение обращается только к Twitch. «Сообщить о проблеме» открывает GitHub, только когда вы нажимаете эту кнопку. Политика конфиденциальности (на английском): https://github.com/noahbds/Twitch-VOD-Unmuter/blob/main/PRIVACY.md
```

## Russian: Firefox summary (250 characters max)

```
Возвращает звук в заглушённые части записей Twitch, пока у Twitch есть оригинал. Сохраняет его на вашем компьютере, чтобы записи остались со звуком и после удаления оригинала. Может автоматически сохранять любимые каналы.
```

## Russian: Firefox description

```
**Возвращает звук в заглушённые части записей Twitch.** После стрима Twitch ещё какое-то время хранит оригинальный звук: VOD Unmuter воспроизводит его прямо в обычном плеере Twitch и может сохранить, чтобы запись осталась со звуком и после удаления оригинала.

**Как это работает**

* **Автоматически:** откройте запись, и заглушённые части воспроизводятся со звуком. Ничего нажимать не нужно.
* **Любое качество как запасное:** Twitch хранит отдельную копию для каждого качества и удаляет их по отдельности. Если в вашем качестве звук части уже удалён, он берётся из другого, а картинка остаётся в вашем.
* **Счётчик в плеере**, рядом с кнопкой настроек: скольким заглушённым частям возвращён звук, с подробностями и списком всех заглушённых частей.
* **Зелёная полоса перемотки:** части с возвращённым звуком зелёные, всё ещё заглушённые красные. Наведите курсор на часть, чтобы узнать, откуда взят звук, сохранена ли она и почему она всё ещё без звука.
* **Понятные объяснения:** панель сообщает, почему звук возвращён не везде (например, Twitch удалил оригинальный звук 12 частей, потому что стрим закончился 3 дня назад).

**Сохраните звук на потом**

* **Сохранение звука:** вся запись или только части впереди текущего места (удобно, если вы досматриваете стрим, который начали смотреть в прямом эфире). Лимит хранилища и автоматическая очистка.
* **Автосохранение каналов:** новые записи выбранных каналов (или всех, которые вы отслеживаете) сохраняются в фоне, даже если вы их не открываете. Канал можно приостановить, а чтобы сохранить любую запись, достаточно вставить ссылку на неё. Уведомления по желанию.
* **Сохранение во время стрима** (по умолчанию выключено): звук сохраняется ещё во время стрима — для каналов, которые часто его теряют, или для выбранных вами. Заглушённые части остаются, остальное удаляется через 3 часа. Около 100 МБ загрузки за час стрима.
* **Список сохранённого звука:** поиск, сортировка и фильтры, закрепление нужных записей, отмена удаления в течение 30 секунд, экспорт в файл и импорт в другом браузере.

**Полезно знать**

* Вернуть звук можно, только пока оригинал ещё есть у Twitch (от нескольких минут до нескольких недель после стрима, в зависимости от канала) или если он был сохранён раньше. Для этого и нужно автосохранение.
* Записи только для подписчиков работают, если вы вошли в аккаунт с подпиской.
* Во встроенных плеерах и на мобильном сайте вернуть звук нельзя: Twitch отдаёт оригинальный звук только сайту www.twitch.tv.
* Расширение не связано с Twitch и не одобрено им.

**Конфиденциальность:** всё остаётся в вашем браузере. Без аккаунта, без сервера, без аналитики, без слежки. Расширение обращается только к Twitch. «Сообщить о проблеме» открывает GitHub, только когда вы нажимаете эту кнопку.
```

## Russian: release notes for version 3.3.1

```
Исправлено:
• Некоторые записи могли зависать на чёрном экране с загрузкой, если Twitch не отвечал на один из запросов расширения. Теперь видео запускается через несколько секунд.
• Поиск звука заглушённой части больше не задерживает видео надолго: не позже чем через 15 секунд часть воспроизводится без звука.
```

## Russian: release notes for version 3.3.0

```
Новое:
• Расширение теперь доступно и на русском, испанском и французском языках. Язык выбирается по языку вашего браузера.
• Выбирайте, когда удалять сохранённый звук: каждую прослушанную часть, всю запись, когда вы прослушали всё, или когда дошли до конца. И сколько ждать перед удалением: от «Сразу» до 7 дней. Это заменяет функцию «Удалять после просмотра», которая часто ничего не удаляла. Закреплённые записи всегда остаются.

Исправлено:
• Панель счётчика открывается по нажатию и больше не закрывается, пока вы её читаете.

Изменено:
• Меню больше не открывается на отдельной странице.
```

---

# Spanish

## Spanish: Chrome Web Store description

```
Twitch VOD Unmuter recupera el sonido de las partes silenciadas de los VOD de Twitch.

Cuando Twitch silencia parte de un VOD (normalmente por la música), conserva el audio original en sus servidores durante un tiempo: entre unos minutos y varias semanas después del directo, según el canal. Twitch VOD Unmuter encuentra ese audio y lo reproduce en el reproductor normal de Twitch. También puede guardarlo en tu ordenador, para que el VOD conserve el sonido cuando Twitch elimine el original.

FUNCIONES

• Automático: abre un VOD y las partes silenciadas se reproducen con sonido. No hay que pulsar nada.
• Todas las calidades como respaldo: Twitch conserva una copia por calidad y las elimina por separado. Si la calidad que ves ha perdido una parte, el sonido se toma de otra y la imagen sigue en la tuya.
• Contador en el reproductor, junto al botón de ajustes: cuántas partes silenciadas han recuperado el sonido. Haz clic en él para ver los detalles y la lista de todas las partes silenciadas.
• Barra de progreso verde: las partes recuperadas en verde y las que siguen silenciadas en rojo. Pasa el cursor sobre una para ver su tiempo, de dónde viene el sonido, si está guardada y, si sigue silenciada, por qué.
• Explicaciones claras: el panel del contador dice por qué un VOD no se ha recuperado del todo (por ejemplo, que Twitch eliminó el sonido original porque el directo terminó hace 3 días) y ofrece autoguardar los próximos VOD de ese canal.
• Rápido: una estimación en segundos y después se comprueba cada parte silenciada. Los VOD cuyo sonido Twitch eliminó hace tiempo se reconocen en segundos, y volver a abrir un VOD es casi instantáneo.
• Guardar el audio para después: conserva el sonido de las partes silenciadas en tu ordenador, comprimido a unos 0,75 MB por minuto silenciado, con un límite de almacenamiento y eliminación automática tras el plazo que elijas. Guarda todo el VOD o solo las partes que te quedan por ver (práctico si retomas un directo que empezaste a ver en vivo).
• Audio guardado en el menú: búscalo, ordénalo y fíltralo, fija los VOD que quieras conservar para siempre, exporta o elimina varios a la vez y deshaz una eliminación durante 30 segundos.
• Autoguardado de canales: añade tus canales favoritos o activa «Canales que sigo», y sus nuevos VOD (y los directos en curso) se guardan sin que los abras. Excluye o pausa los canales que no quieras, o pega el enlace de cualquier VOD para guardarlo. Notificaciones opcionales al terminar.
• Guardar durante el directo (desactivado por defecto): algunos canales pierden el audio a los pocos minutos de terminar. Si lo activas, el audio se guarda durante el directo, para los canales que suelen perderlo o los que elijas. Las partes silenciadas se conservan y el resto se elimina 3 horas después. Unos 100 MB de descarga por hora de directo.
• Copias de seguridad: exporta el audio guardado a un archivo e impórtalo en el mismo navegador o en otro.

CONVIENE SABER

• Solo se puede recuperar el sonido mientras Twitch conserve el audio original (entre unos minutos y varias semanas después de un directo, según el canal) o si la extensión lo guardó antes. Para eso está el autoguardado.
• Funciona con los VOD de directos que aún no han terminado.
• Los VOD solo para suscriptores funcionan si has iniciado sesión en Twitch con una cuenta suscrita.
• Twitch VOD Unmuter no está afiliado a Twitch ni cuenta con su respaldo.

PREGUNTAS FRECUENTES

¿Por qué este VOD antiguo sigue en silencio?
Twitch elimina el sonido original de las partes silenciadas entre unos minutos y varias semanas después de un directo, según el canal. A partir de ahí, solo puede recuperarlo el audio que la extensión guardó antes. Añade los canales que ves al autoguardado para que sus próximos VOD se guarden a tiempo. Pasa el cursor sobre una parte roja de la barra de progreso para ver por qué sigue en silencio.

¿Funciona con los VOD solo para suscriptores?
Sí, si has iniciado sesión en Twitch con una cuenta suscrita.

¿Por qué no funciona en los reproductores insertados ni en el sitio móvil?
Twitch solo da el sonido original a www.twitch.tv. El contador te ofrece abrir el VOD allí.

¿Algo va mal?
Haz clic en «Informar de un problema», en el panel del contador o en la pestaña Ayuda del menú de la extensión. Abre una incidencia de GitHub con los datos técnicos ya rellenados: la revisas y la envías. La pestaña Ayuda también muestra una línea de estado.

PRIVACIDAD

Todo se queda en tu navegador. Sin cuenta, sin servidor, sin analíticas, sin rastreo. La extensión solo se comunica con Twitch. «Informar de un problema» abre GitHub, solo cuando haces clic. Política de privacidad (en inglés): https://github.com/noahbds/Twitch-VOD-Unmuter/blob/main/PRIVACY.md
```

## Spanish: Firefox summary (250 characters max)

```
Recupera el sonido de las partes silenciadas de los VOD de Twitch mientras exista el audio original. Lo guarda en tu ordenador para que no se pierda cuando Twitch lo elimine, y puede autoguardar tus canales favoritos.
```

## Spanish: Firefox description

```
**Recupera el sonido de las partes silenciadas de los VOD de Twitch.** Twitch conserva el audio original durante un tiempo después del directo: VOD Unmuter lo reproduce en el reproductor normal de Twitch y puede guardarlo para que el VOD conserve el sonido cuando Twitch lo elimine.

**Cómo funciona**

* **Automático:** abre un VOD y las partes silenciadas se reproducen con sonido. No hay que pulsar nada.
* **Todas las calidades como respaldo:** Twitch conserva una copia por calidad y las elimina por separado. Si la tuya ha perdido una parte, el sonido viene de otra y la imagen sigue en la tuya.
* **Contador en el reproductor**, junto al botón de ajustes: cuántas partes silenciadas han recuperado el sonido, con los detalles y la lista de todas ellas.
* **Barra de progreso verde:** las partes recuperadas en verde y las que siguen silenciadas en rojo. Pasa el cursor sobre una para ver de dónde viene el sonido, si está guardada y, si sigue silenciada, por qué.
* **Explicaciones claras:** el panel dice por qué un VOD no se ha recuperado del todo (por ejemplo, que Twitch eliminó el sonido original de 12 partes porque el directo terminó hace 3 días).

**Conserva el sonido para después**

* **Guardar el audio:** todo el VOD o solo las partes que te quedan por ver (práctico si retomas un directo que empezaste a ver en vivo). Límite de almacenamiento y limpieza automática.
* **Autoguardado de canales:** los nuevos VOD de los canales que elijas (o de todos los que sigues) se guardan en segundo plano, aunque no los abras. Pausa un canal o pega el enlace de cualquier VOD para guardarlo. Notificaciones opcionales.
* **Guardar durante el directo** (desactivado por defecto): guarda el audio durante el directo, para los canales que suelen perderlo o los que elijas. Las partes silenciadas se conservan y el resto se elimina 3 horas después. Unos 100 MB de descarga por hora de directo.
* **Lista del audio guardado:** búscalo, ordénalo y fíltralo, fija los VOD que quieras conservar, deshaz una eliminación durante 30 segundos, expórtalo a un archivo e impórtalo en otro navegador.

**Conviene saber**

* Solo se puede recuperar el sonido mientras Twitch conserve el audio original (entre unos minutos y varias semanas después de un directo, según el canal) o si se guardó antes. Para eso está el autoguardado.
* Los VOD solo para suscriptores funcionan si has iniciado sesión con una cuenta suscrita.
* En los reproductores insertados y en el sitio móvil no se puede recuperar el sonido: Twitch solo da el audio original a www.twitch.tv.
* No está afiliada a Twitch ni cuenta con su respaldo.

**Privacidad:** todo se queda en tu navegador. Sin cuenta, sin servidor, sin analíticas, sin rastreo. La extensión solo se comunica con Twitch. «Informar de un problema» abre GitHub, solo cuando haces clic.
```

## Spanish: release notes for version 3.3.1

```
Corregido:
• Algunos VOD podían quedarse en una pantalla negra, cargando, cuando Twitch no respondía a una de las solicitudes de la extensión. Ahora el vídeo empieza al cabo de unos segundos.
• La búsqueda del sonido de una parte silenciada ya no puede retener el vídeo mucho tiempo: tras 15 segundos como máximo, la parte se reproduce en silencio.
```

## Spanish: release notes for version 3.3.0

```
Novedades:
• La extensión ahora también está en español, francés y ruso. Usa el idioma de tu navegador.
• Elige cuándo se elimina el audio guardado: cada parte que escuches, un VOD cuando lo hayas escuchado todo o cuando llegues al final. Y cuánto esperar antes: desde nada hasta 7 días. Sustituye a «Eliminar después de verlo», que a menudo no eliminaba nada. Los VOD fijados siempre se conservan.

Corregido:
• El panel del contador se abre al hacer clic y ya no se cierra mientras lo lees.

Cambios:
• El menú ya no se abre a página completa.
```

---

# French

## French: Chrome Web Store description

```
Twitch VOD Unmuter rétablit le son des parties muettes des VOD Twitch.

Quand Twitch coupe le son d'une partie d'une VOD (en général à cause de la musique), il garde l'audio d'origine sur ses serveurs pendant un temps : de quelques minutes à plusieurs semaines après le stream, selon la chaîne. Twitch VOD Unmuter retrouve cet audio et le lit directement dans le lecteur Twitch habituel. Il peut aussi le sauvegarder sur votre ordinateur, pour que la VOD garde son son une fois l'original supprimé par Twitch.

FONCTIONNALITÉS

• Automatique : ouvrez une VOD et les parties muettes sont lues avec le son. Aucun clic nécessaire.
• Toutes les qualités en secours : Twitch garde une copie par qualité et les supprime séparément. Si la qualité que vous regardez a perdu une partie, le son est pris dans une autre et l'image reste dans la vôtre.
• Compteur dans le lecteur, à côté du bouton des paramètres : combien de parties muettes ont retrouvé leur son. Cliquez dessus pour voir les détails et la liste de toutes les parties muettes.
• Barre de lecture verte : les parties rétablies en vert, celles qui restent muettes en rouge. Survolez une partie pour voir son moment, d'où vient le son, si elle est sauvegardée et, si elle est encore muette, pourquoi.
• Explications claires : le panneau du compteur dit pourquoi une VOD n'est pas entièrement rétablie (par exemple, Twitch a supprimé le son d'origine car le stream s'est terminé il y a 3 jours) et propose de sauvegarder automatiquement les prochaines VOD de la chaîne.
• Rapide : une estimation en quelques secondes, puis chaque partie muette est vérifiée. Les VOD dont Twitch a supprimé le son depuis longtemps sont reconnues en quelques secondes, et rouvrir une VOD est presque instantané.
• Sauvegarder l'audio pour plus tard : garde le son des parties muettes sur votre ordinateur, compressé à environ 0,75 Mo par minute muette, avec une limite de stockage et une suppression automatique après le délai de votre choix. Sauvegardez toute la VOD, ou seulement les parties qu'il vous reste à voir (pratique pour reprendre un stream commencé en direct).
• Audio sauvegardé dans le menu : cherchez, triez et filtrez, épinglez les VOD à garder pour toujours, exportez ou supprimez-en plusieurs à la fois, et annulez une suppression pendant 30 secondes.
• Sauvegarde automatique des chaînes : ajoutez vos chaînes préférées, ou activez « Chaînes suivies », et leurs nouvelles VOD (et les streams en cours) sont sauvegardées sans que vous les ouvriez. Excluez ou mettez en pause les chaînes dont vous ne voulez pas, ou collez le lien de n'importe quelle VOD pour la sauvegarder. Notifications en option une fois terminé.
• Sauvegarde pendant le direct (désactivée par défaut) : certaines chaînes perdent leur son quelques minutes après la fin. Une fois activée, le son est sauvegardé pendant le direct, pour les chaînes qui le perdent souvent ou celles que vous choisissez. Les parties coupées sont gardées, le reste est supprimé 3 heures plus tard. Environ 100 Mo de téléchargement par heure de direct.
• Export et import : exportez l'audio sauvegardé dans un fichier et importez-le dans le même navigateur ou dans un autre.

BON À SAVOIR

• Le son ne peut être rétabli que tant que Twitch a encore l'audio d'origine (de quelques minutes à plusieurs semaines après un stream, selon la chaîne), ou si l'extension l'a sauvegardé avant. C'est à cela que sert la sauvegarde automatique.
• Fonctionne avec les VOD des streams encore en direct.
• Les VOD réservées aux abonnés fonctionnent si vous êtes connecté à Twitch avec un compte abonné.
• Twitch VOD Unmuter n'est ni affilié à Twitch ni approuvé par Twitch.

QUESTIONS FRÉQUENTES

Pourquoi cette ancienne VOD est-elle encore muette ?
Twitch supprime le son d'origine des parties muettes de quelques minutes à plusieurs semaines après un stream, selon la chaîne. Ensuite, seul l'audio que l'extension a sauvegardé avant peut le rétablir. Ajoutez les chaînes que vous regardez à la sauvegarde automatique pour que leurs prochaines VOD soient sauvegardées à temps. Survolez une partie rouge de la barre de lecture pour voir pourquoi elle est encore muette.

L'extension fonctionne-t-elle avec les VOD réservées aux abonnés ?
Oui, si vous êtes connecté à Twitch avec un compte abonné.

Pourquoi ne fonctionne-t-elle pas dans les lecteurs intégrés ou sur le site mobile ?
Twitch ne donne le son d'origine qu'à www.twitch.tv. Le compteur propose d'y ouvrir la VOD.

Un souci ?
Cliquez sur « Signaler un problème », dans le panneau du compteur ou dans l'onglet Aide du menu de l'extension. Un ticket GitHub s'ouvre avec les détails techniques déjà remplis : relisez-le, puis envoyez-le. L'onglet Aide affiche aussi une ligne d'état.

CONFIDENTIALITÉ

Tout reste dans votre navigateur. Pas de compte, pas de serveur, pas de statistiques, pas de pistage. L'extension ne communique qu'avec Twitch. « Signaler un problème » ouvre GitHub, seulement quand vous cliquez dessus. Politique de confidentialité (en anglais) : https://github.com/noahbds/Twitch-VOD-Unmuter/blob/main/PRIVACY.md
```

## French: Firefox summary (250 characters max)

```
Rétablit le son des parties muettes des VOD Twitch tant que l'audio d'origine existe. Le sauvegarde sur votre ordinateur pour le garder une fois supprimé par Twitch, et peut sauvegarder automatiquement vos chaînes préférées.
```

## French: Firefox description

```
**Rétablit le son des parties muettes des VOD Twitch.** Twitch garde l'audio d'origine pendant un temps après le stream : VOD Unmuter le lit directement dans le lecteur Twitch habituel, et peut le sauvegarder pour que la VOD garde son son une fois l'original supprimé par Twitch.

**Comment ça marche**

* **Automatique :** ouvrez une VOD et les parties muettes sont lues avec le son. Aucun clic nécessaire.
* **Toutes les qualités en secours :** Twitch garde une copie par qualité et les supprime séparément. Si la vôtre a perdu une partie, le son vient d'une autre et l'image reste dans la vôtre.
* **Compteur dans le lecteur**, à côté du bouton des paramètres : combien de parties muettes ont retrouvé leur son, avec les détails et la liste de toutes les parties muettes.
* **Barre de lecture verte :** les parties rétablies en vert, celles qui restent muettes en rouge. Survolez une partie pour voir d'où vient le son, si elle est sauvegardée et, si elle est encore muette, pourquoi.
* **Explications claires :** le panneau dit pourquoi une VOD n'est pas entièrement rétablie (par exemple, Twitch a supprimé le son d'origine de 12 parties car le stream s'est terminé il y a 3 jours).

**Garder le son pour plus tard**

* **Sauvegarder l'audio :** toute la VOD, ou seulement les parties qu'il vous reste à voir (pratique pour reprendre un stream commencé en direct). Limite de stockage et nettoyage automatique.
* **Sauvegarde automatique des chaînes :** les nouvelles VOD des chaînes de votre choix (ou de toutes celles que vous suivez) sont sauvegardées en arrière-plan, même si vous ne les ouvrez pas. Mettez une chaîne en pause, ou collez le lien de n'importe quelle VOD pour la sauvegarder. Notifications en option.
* **Sauvegarde pendant le direct** (désactivée par défaut) : sauvegarde le son pendant le direct, pour les chaînes qui le perdent souvent ou celles que vous choisissez. Les parties coupées sont gardées, le reste est supprimé 3 heures plus tard. Environ 100 Mo de téléchargement par heure de direct.
* **Liste de l'audio sauvegardé :** cherchez, triez et filtrez, épinglez les VOD à garder, annulez une suppression pendant 30 secondes, exportez dans un fichier et importez-le dans un autre navigateur.

**Bon à savoir**

* Le son ne peut être rétabli que tant que Twitch a encore l'audio d'origine (de quelques minutes à plusieurs semaines après un stream, selon la chaîne), ou s'il a été sauvegardé avant. C'est à cela que sert la sauvegarde automatique.
* Les VOD réservées aux abonnés fonctionnent si vous êtes connecté avec un compte abonné.
* Le son ne peut pas être rétabli dans les lecteurs intégrés ni sur le site mobile : Twitch ne donne le son d'origine qu'à www.twitch.tv.
* Ni affiliée à Twitch ni approuvée par Twitch.

**Confidentialité :** tout reste dans votre navigateur. Pas de compte, pas de serveur, pas de statistiques, pas de pistage. L'extension ne communique qu'avec Twitch. « Signaler un problème » ouvre GitHub, seulement quand vous cliquez dessus.
```

## French: release notes for version 3.3.1

```
Corrigé :
• Certaines VOD pouvaient rester sur un écran noir, en chargement, quand Twitch ne répondait pas à une requête de l'extension. La vidéo démarre maintenant au bout de quelques secondes.
• La recherche du son d'une partie muette ne peut plus bloquer la vidéo longtemps : après 15 secondes au maximum, la partie est lue sans son.
```

## French: release notes for version 3.3.0

```
Nouveautés :
• L'extension est maintenant aussi en français, en espagnol et en russe. Elle suit la langue de votre navigateur.
• Choisissez quand l'audio sauvegardé est supprimé : chaque partie écoutée, une VOD une fois tout écouté, ou une fois la fin atteinte. Et combien de temps attendre avant : de « Sans attendre » à 7 jours. Cela remplace « Supprimer après l'avoir regardée », qui ne supprimait souvent rien. Les VOD épinglées sont toujours gardées.

Corrigé :
• Le panneau du compteur s'ouvre d'un clic et ne se ferme plus pendant que vous le lisez.

Changé :
• Le menu ne s'ouvre plus en pleine page.
```
