// Every word the app shows, in the languages it speaks. Read by both windows and by main.js (Windows' own language decides).
(() => {
  const WORDS = {
    en: {
      rateAsk: "Has YapCam helped you read your script? A rating in the Microsoft Store helps others find it.", rate: "Rate it", rateApp: "Rate YapCam in the Microsoft Store",
      newScript: "New script", openFile: "Open a file", about: "About YapCam", seePro: "See Web Pro", title: "Title", deleteScript: "Delete this script", scripts: "Your scripts", yourScript: "Your script",
      paste: "Paste or write your script here, or drop a Word, PowerPoint or text file on this window.",
      record: "Record with my webcam", openPrompter: "Open the prompter", drop: "Drop it here to open it as a script", sure: "Delete this script?", yes: "Delete", no: "Keep it",
      aboutStays: "Your scripts stay in this app on your computer. Follow voice listens on your computer too: no sound and no words are sent anywhere.",
      aboutSpeech: "Speech recognition: sherpa-onnx and the Kroko community models", contact: "Contact", privacy: "Privacy", terms: "Terms", close: "Close", version: "Version {n}",
      words: "{n} words, {time}", count: "{n} words, about {time} at {wpm} wpm", empty: "Empty", sec: "{s} sec", min: "{m} min {s} sec",
      readsLeft: "{n} free voice reads left this week. Web Pro makes them unlimited.", readLeft: "1 free voice read left this week. Web Pro makes them unlimited.", readsUsed: "Your free voice reads are used this week. Web Pro makes them unlimited.",
      long: "This file is very long: its first part is here.", unreadable: "This file could not be read. Copy its text and paste it here.",
      play: "Play", pause: "Pause", follow: "Follow voice", listening: "Listening", slower: "Slower", faster: "Faster", settings: "Settings", edit: "Edit the script", closePrompter: "Close the prompter", wpm: "{n} wpm",
      size: "Text size", ground: "Background", voiceLanguage: "Voice language", hide: "Hide this window when I share my screen", mirror: "Mirror the text, for a glass teleprompter",
      shortcuts: "From any app, with Alt+Shift: P play, V follow voice, ↑ ↓ speed, ← → paragraph, R start again, Y show or hide, C click through this window.",
      offerTitle: "Your three free voice reads this week are used", offerBody: "Web Pro lets the script follow your voice as often as you like, here and on yapcam.cc. Three new free reads are ready on Monday, and Play stays free.",
      steady: "Play at a steady speed", later: "Not now", waiting: "This window unlocks by itself once your Web Pro is on.",
      emptyScript: "This script is empty. Press the pencil to write it.", end: "The end. Press Play or Follow voice to start again.", fetching: "Getting {language} ready, once: {n}%",
      noMicrophone: "No microphone found. Play works without one.", closedMicrophone: "Windows keeps the microphone closed. Open it in Settings > Privacy > Microphone.",
      here: "Listening, on this computer only", paced: "Moving at your speed while you speak", pacedOffline: "No connection for this language: moving at your speed while you speak", preparing: "Getting ready to listen...",
      through: "Clicks go through this window. Alt+Shift+C turns that off.", proOn: "Web Pro is on: Follow voice as often as you like",
      scriptLanguage: "The script's language", otherLanguage: "Another language", once: "{language} ({n} MB, once)", languages: { en: "English", de: "German", es: "Spanish", fr: "French" },
      cut: "Cut", copy: "Copy", pasteHere: "Paste", all: "Select all", welcome: "Welcome",
      welcomeText: "Hi, and welcome to YapCam.\n\nThis window floats above everything else, so put it right under your webcam and look straight at the people you are talking to.\n\nPress Follow voice and start reading out loud. The text moves as you speak, and it waits for you when you pause.\n\nIf you skip a line, or say it in your own words, it finds you again.\n\nPrefer a steady scroll? Press Play, and choose the speed that suits you.\n\nWhen you share your screen, other people do not see this window. Only you do.\n\nNow paste your own script, or open a Word or PowerPoint file, and you are ready to record.",
    },
    de: {
      rateAsk: "Hat dir YapCam beim Vorlesen geholfen? Eine Bewertung im Microsoft Store hilft anderen, die App zu finden.", rate: "Bewerten", rateApp: "YapCam im Microsoft Store bewerten",
      newScript: "Neues Skript", openFile: "Datei öffnen", about: "Über YapCam", seePro: "Web Pro ansehen", title: "Titel", deleteScript: "Dieses Skript löschen", scripts: "Deine Skripte", yourScript: "Dein Skript",
      paste: "Füge dein Skript hier ein oder schreib es, oder zieh eine Word-, PowerPoint- oder Textdatei in dieses Fenster.",
      record: "Mit meiner Webcam aufnehmen", openPrompter: "Prompter öffnen", drop: "Hier ablegen, um es als Skript zu öffnen", sure: "Dieses Skript löschen?", yes: "Löschen", no: "Behalten",
      aboutStays: "Deine Skripte bleiben in dieser App auf deinem Computer. Auch „Stimme folgen“ hört nur auf deinem Computer zu: Kein Ton und kein Wort wird irgendwohin gesendet.",
      aboutSpeech: "Spracherkennung: sherpa-onnx und die Community-Modelle von Kroko", contact: "Kontakt", privacy: "Datenschutz", terms: "Bedingungen", close: "Schließen", version: "Version {n}",
      words: "{n} Wörter, {time}", count: "{n} Wörter, etwa {time} bei {wpm} W/min", empty: "Leer", sec: "{s} Sek.", min: "{m} Min. {s} Sek.",
      readsLeft: "Diese Woche noch {n} Mal kostenlos mit Stimme lesen. Mit Web Pro unbegrenzt.", readLeft: "Diese Woche noch 1 Mal kostenlos mit Stimme lesen. Mit Web Pro unbegrenzt.", readsUsed: "Das kostenlose Lesen mit Stimme ist für diese Woche aufgebraucht. Mit Web Pro ist es unbegrenzt.",
      long: "Diese Datei ist sehr lang: Hier steht ihr erster Teil.", unreadable: "Diese Datei ließ sich nicht lesen. Kopiere ihren Text und füge ihn hier ein.",
      play: "Start", pause: "Pause", follow: "Stimme folgen", listening: "Hört zu", slower: "Langsamer", faster: "Schneller", settings: "Einstellungen", edit: "Skript bearbeiten", closePrompter: "Prompter schließen", wpm: "{n} W/min",
      size: "Textgröße", ground: "Hintergrund", voiceLanguage: "Sprache der Stimme", hide: "Dieses Fenster beim Teilen des Bildschirms verbergen", mirror: "Text spiegeln, für einen Teleprompter mit Glas",
      shortcuts: "Aus jeder App, mit Alt+Umschalt: P Start, V Stimme folgen, ↑ ↓ Tempo, ← → Absatz, R von vorn, Y ein- oder ausblenden, C durch dieses Fenster klicken.",
      offerTitle: "Deine drei kostenlosen Male mit Stimme sind für diese Woche aufgebraucht", offerBody: "Mit Web Pro folgt das Skript deiner Stimme, so oft du willst, hier und auf yapcam.cc. Am Montag gibt es drei neue kostenlose Male, und Start bleibt kostenlos.",
      steady: "Mit festem Tempo starten", later: "Jetzt nicht", waiting: "Dieses Fenster schaltet sich von selbst frei, sobald dein Web Pro aktiv ist.",
      emptyScript: "Dieses Skript ist leer. Drück auf den Stift, um es zu schreiben.", end: "Ende. Drück Start oder Stimme folgen, um neu zu beginnen.", fetching: "{language} wird einmalig vorbereitet: {n} %",
      noMicrophone: "Kein Mikrofon gefunden. Start funktioniert auch ohne.", closedMicrophone: "Windows lässt das Mikrofon nicht zu. Öffne es unter Einstellungen > Datenschutz > Mikrofon.",
      here: "Hört zu, nur auf diesem Computer", paced: "Läuft in deinem Tempo, solange du sprichst", pacedOffline: "Keine Verbindung für diese Sprache: läuft in deinem Tempo, solange du sprichst", preparing: "Gleich geht es los...",
      through: "Klicks gehen durch dieses Fenster hindurch. Alt+Umschalt+C schaltet das aus.", proOn: "Web Pro ist aktiv: Stimme folgen, so oft du willst",
      scriptLanguage: "Sprache des Skripts", otherLanguage: "Andere Sprache", once: "{language} ({n} MB, einmalig)", languages: { en: "Englisch", de: "Deutsch", es: "Spanisch", fr: "Französisch" },
      cut: "Ausschneiden", copy: "Kopieren", pasteHere: "Einfügen", all: "Alles auswählen", welcome: "Willkommen",
      welcomeText: "Hallo und willkommen bei YapCam.\n\nDieses Fenster schwebt über allem anderen. Schieb es direkt unter deine Webcam und schau die Menschen an, mit denen du sprichst.\n\nDrück auf Stimme folgen und lies laut vor. Der Text läuft mit, während du sprichst, und wartet, wenn du eine Pause machst.\n\nWenn du eine Zeile überspringst oder es mit eigenen Worten sagst, findet er dich wieder.\n\nLieber ein gleichmäßiges Tempo? Drück auf Start und wähle die Geschwindigkeit, die zu dir passt.\n\nWenn du deinen Bildschirm teilst, sehen andere dieses Fenster nicht. Nur du siehst es.\n\nFüge jetzt dein eigenes Skript ein oder öffne eine Word- oder PowerPoint-Datei, und du kannst aufnehmen.",
    },
    es: {
      rateAsk: "¿Te ha ayudado YapCam a leer tu guion? Una valoración en Microsoft Store ayuda a otros a encontrarla.", rate: "Valorar", rateApp: "Valorar YapCam en Microsoft Store",
      newScript: "Guion nuevo", openFile: "Abrir un archivo", about: "Acerca de YapCam", seePro: "Ver Web Pro", title: "Título", deleteScript: "Eliminar este guion", scripts: "Tus guiones", yourScript: "Tu guion",
      paste: "Pega o escribe aquí tu guion, o suelta en esta ventana un archivo de Word, PowerPoint o texto.",
      record: "Grabar con mi webcam", openPrompter: "Abrir el prompter", drop: "Suéltalo aquí para abrirlo como guion", sure: "¿Eliminar este guion?", yes: "Eliminar", no: "Conservar",
      aboutStays: "Tus guiones se quedan en esta app, en tu ordenador. Seguir voz también escucha solo en tu ordenador: no se envía ningún sonido ni ninguna palabra.",
      aboutSpeech: "Reconocimiento de voz: sherpa-onnx y los modelos de la comunidad de Kroko", contact: "Contacto", privacy: "Privacidad", terms: "Condiciones", close: "Cerrar", version: "Versión {n}",
      words: "{n} palabras, {time}", count: "{n} palabras, unos {time} a {wpm} ppm", empty: "Vacío", sec: "{s} s", min: "{m} min {s} s",
      readsLeft: "Te quedan {n} lecturas con voz gratis esta semana. Con Web Pro son ilimitadas.", readLeft: "Te queda 1 lectura con voz gratis esta semana. Con Web Pro son ilimitadas.", readsUsed: "Ya usaste tus lecturas con voz gratis de esta semana. Con Web Pro son ilimitadas.",
      long: "Este archivo es muy largo: aquí está su primera parte.", unreadable: "No se pudo leer este archivo. Copia su texto y pégalo aquí.",
      play: "Iniciar", pause: "Pausa", follow: "Seguir voz", listening: "Escuchando", slower: "Más lento", faster: "Más rápido", settings: "Ajustes", edit: "Editar el guion", closePrompter: "Cerrar el prompter", wpm: "{n} ppm",
      size: "Tamaño del texto", ground: "Fondo", voiceLanguage: "Idioma de la voz", hide: "Ocultar esta ventana al compartir mi pantalla", mirror: "Texto en espejo, para un teleprompter de cristal",
      shortcuts: "Desde cualquier app, con Alt+Mayús: P iniciar, V seguir voz, ↑ ↓ velocidad, ← → párrafo, R volver al inicio, Y mostrar u ocultar, C hacer clic a través de esta ventana.",
      offerTitle: "Ya usaste tus tres lecturas con voz gratis de esta semana", offerBody: "Con Web Pro el guion sigue tu voz siempre que quieras, aquí y en yapcam.cc. El lunes tendrás tres lecturas gratis nuevas, e Iniciar sigue siendo gratis.",
      steady: "Leer a velocidad constante", later: "Ahora no", waiting: "Esta ventana se desbloquea sola en cuanto tu Web Pro esté activo.",
      emptyScript: "Este guion está vacío. Pulsa el lápiz para escribirlo.", end: "Fin. Pulsa Iniciar o Seguir voz para empezar de nuevo.", fetching: "Preparando {language}, solo una vez: {n} %",
      noMicrophone: "No se encontró ningún micrófono. Iniciar funciona sin él.", closedMicrophone: "Windows no permite usar el micrófono. Actívalo en Configuración > Privacidad > Micrófono.",
      here: "Escuchando, solo en este ordenador", paced: "Avanza a tu velocidad mientras hablas", pacedOffline: "Sin conexión para este idioma: avanza a tu velocidad mientras hablas", preparing: "Preparando la escucha...",
      through: "Los clics atraviesan esta ventana. Alt+Mayús+C lo desactiva.", proOn: "Web Pro está activo: Seguir voz siempre que quieras",
      scriptLanguage: "El idioma del guion", otherLanguage: "Otro idioma", once: "{language} ({n} MB, una vez)", languages: { en: "Inglés", de: "Alemán", es: "Español", fr: "Francés" },
      cut: "Cortar", copy: "Copiar", pasteHere: "Pegar", all: "Seleccionar todo", welcome: "Bienvenida",
      welcomeText: "Hola, te damos la bienvenida a YapCam.\n\nEsta ventana flota por encima de todo lo demás. Ponla justo debajo de tu webcam y mira directamente a las personas con las que hablas.\n\nPulsa Seguir voz y empieza a leer en voz alta. El texto avanza mientras hablas y te espera cuando haces una pausa.\n\nSi te saltas una línea, o la dices con tus propias palabras, vuelve a encontrarte.\n\n¿Prefieres un ritmo constante? Pulsa Iniciar y elige la velocidad que te vaya bien.\n\nCuando compartes tu pantalla, los demás no ven esta ventana. Solo la ves tú.\n\nAhora pega tu propio guion, o abre un archivo de Word o PowerPoint, y todo está listo para grabar.",
    },
    fr: {
      rateAsk: "YapCam vous a aidé à lire votre script ? Une note dans le Microsoft Store aide d'autres personnes à trouver l'app.", rate: "Noter", rateApp: "Noter YapCam dans le Microsoft Store",
      newScript: "Nouveau script", openFile: "Ouvrir un fichier", about: "À propos de YapCam", seePro: "Voir Web Pro", title: "Titre", deleteScript: "Supprimer ce script", scripts: "Vos scripts", yourScript: "Votre script",
      paste: "Collez ou écrivez votre script ici, ou déposez un fichier Word, PowerPoint ou texte dans cette fenêtre.",
      record: "Enregistrer avec ma webcam", openPrompter: "Ouvrir le prompteur", drop: "Déposez-le ici pour l'ouvrir comme script", sure: "Supprimer ce script ?", yes: "Supprimer", no: "Garder",
      aboutStays: "Vos scripts restent dans cette app, sur votre ordinateur. Suivre la voix écoute aussi uniquement sur votre ordinateur : aucun son ni aucun mot n'est envoyé.",
      aboutSpeech: "Reconnaissance vocale : sherpa-onnx et les modèles communautaires de Kroko", contact: "Contact", privacy: "Confidentialité", terms: "Conditions", close: "Fermer", version: "Version {n}",
      words: "{n} mots, {time}", count: "{n} mots, environ {time} à {wpm} mots/min", empty: "Vide", sec: "{s} s", min: "{m} min {s} s",
      readsLeft: "Encore {n} lectures avec la voix gratuites cette semaine. Avec Web Pro, elles sont illimitées.", readLeft: "Encore 1 lecture avec la voix gratuite cette semaine. Avec Web Pro, elles sont illimitées.", readsUsed: "Vos lectures avec la voix gratuites de la semaine sont utilisées. Avec Web Pro, elles sont illimitées.",
      long: "Ce fichier est très long : voici sa première partie.", unreadable: "Ce fichier n'a pas pu être lu. Copiez son texte et collez-le ici.",
      play: "Lancer", pause: "Pause", follow: "Suivre la voix", listening: "À l'écoute", slower: "Plus lent", faster: "Plus rapide", settings: "Réglages", edit: "Modifier le script", closePrompter: "Fermer le prompteur", wpm: "{n} mots/min",
      size: "Taille du texte", ground: "Arrière-plan", voiceLanguage: "Langue de la voix", hide: "Masquer cette fenêtre quand je partage mon écran", mirror: "Texte en miroir, pour un prompteur à vitre",
      shortcuts: "Depuis toute app, avec Alt+Maj : P lancer, V suivre la voix, ↑ ↓ vitesse, ← → paragraphe, R recommencer, Y afficher ou masquer, C cliquer à travers cette fenêtre.",
      offerTitle: "Vos trois lectures avec la voix gratuites de la semaine sont utilisées", offerBody: "Avec Web Pro, le script suit votre voix aussi souvent que vous voulez, ici et sur yapcam.cc. Trois nouvelles lectures gratuites vous attendent lundi, et Lancer reste gratuit.",
      steady: "Défiler à vitesse constante", later: "Pas maintenant", waiting: "Cette fenêtre se débloque toute seule dès que votre Web Pro est actif.",
      emptyScript: "Ce script est vide. Cliquez sur le crayon pour l'écrire.", end: "Fin. Cliquez sur Lancer ou Suivre la voix pour recommencer.", fetching: "Préparation de {language}, une seule fois : {n} %",
      noMicrophone: "Aucun micro trouvé. Lancer fonctionne sans micro.", closedMicrophone: "Windows bloque le micro. Autorisez-le dans Paramètres > Confidentialité > Microphone.",
      here: "À l'écoute, sur cet ordinateur uniquement", paced: "Avance à votre vitesse pendant que vous parlez", pacedOffline: "Pas de connexion pour cette langue : avance à votre vitesse pendant que vous parlez", preparing: "Préparation de l'écoute...",
      through: "Les clics traversent cette fenêtre. Alt+Maj+C désactive cela.", proOn: "Web Pro est actif : Suivre la voix aussi souvent que vous voulez",
      scriptLanguage: "La langue du script", otherLanguage: "Une autre langue", once: "{language} ({n} Mo, une fois)", languages: { en: "Anglais", de: "Allemand", es: "Espagnol", fr: "Français" },
      cut: "Couper", copy: "Copier", pasteHere: "Coller", all: "Tout sélectionner", welcome: "Bienvenue",
      welcomeText: "Bonjour et bienvenue dans YapCam.\n\nCette fenêtre flotte au-dessus de tout le reste. Placez-la juste sous votre webcam et regardez droit vers les personnes à qui vous parlez.\n\nCliquez sur Suivre la voix et commencez à lire à voix haute. Le texte avance pendant que vous parlez et vous attend quand vous faites une pause.\n\nSi vous sautez une ligne, ou si vous la dites avec vos propres mots, il vous retrouve.\n\nVous préférez un défilement régulier ? Cliquez sur Lancer et choisissez la vitesse qui vous convient.\n\nQuand vous partagez votre écran, les autres ne voient pas cette fenêtre. Vous seul la voyez.\n\nCollez maintenant votre propre script, ou ouvrez un fichier Word ou PowerPoint, et vous êtes prêt à enregistrer.",
    },
  };
  const pick = (tag) => WORDS[String(tag).slice(0, 2).toLowerCase()] ?? WORDS.en;
  const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (whole, name) => values[name] ?? whole);
  if (typeof module === "object" && module.exports) {
    module.exports = { WORDS, pick, fill };
    return;
  }
  const words = pick(globalThis.yapcam?.tongue ?? "en");
  globalThis.t = (name, values) => fill(words[name], values);
  globalThis.languageName = (code) => words.languages[code] ?? code;
  document.documentElement.lang = words === WORDS.en ? "en" : globalThis.yapcam.tongue.slice(0, 2);
  // data-t: the text; data-t-label: what a screen reader says; data-t-hint: a field's placeholder.
  for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
  for (const el of document.querySelectorAll("[data-t-label]")) {
    el.setAttribute("aria-label", t(el.dataset.tLabel));
  }
  for (const el of document.querySelectorAll("[data-t-hint]")) el.placeholder = t(el.dataset.tHint);
})();
