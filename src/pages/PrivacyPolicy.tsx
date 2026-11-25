import Elephant from '../components/Elephant';
import { useI18n } from '../i18n';

/**
 * Política de privacidad pública (/privacidad).
 *
 * URL que exige Google Play en la ficha de la tienda y que enlazamos desde el
 * modal de cuenta. Página standalone (sin onboarding ni navegación del juego),
 * traducida a los 9 idiomas de los 9 mercados de lanzamiento.
 *
 * CONTACT_EMAIL: correo real de soporte del estudio (el de la cuenta de Play Console).
 */
export const CONTACT_EMAIL = 'riomataapp@gmail.com';

const UPDATED: Record<string, string> = {
  es: 'Última actualización: 25 de noviembre de 2026',
  en: 'Last updated: November 25, 2026',
  it: 'Ultimo aggiornamento: 25 novembre 2026',
  pt: 'Última atualização: 25 de novembro de 2026',
  fr: 'Dernière mise à jour : 25 novembre 2026',
  de: 'Zuletzt aktualisiert: 25. November 2026',
  ru: 'Последнее обновление: 25 ноября 2026 г.',
  ar: 'آخر تحديث: 25 نوفمبر 2026',
  zh: '最后更新：2026年11月25日',
};

type Section = { h: string; p: string[] };

const CONTENT: Record<string, { title: string; intro: string; sections: Section[] }> = {
  es: {
    title: 'Política de Privacidad',
    intro:
      'MEITIAN (每天) es un juego educativo para aprender idiomas. Esta política explica qué datos recopilamos, para qué los usamos y cómo puedes eliminarlos.',
    sections: [
      {
        h: '1. Datos que recopilamos',
        p: [
          'Cuenta (opcional): correo electrónico, nombre y contraseña almacenada solo como hash cifrado. Nunca guardamos tu contraseña en texto plano.',
          'Progreso del juego: si creas una cuenta, tu progreso (niveles, monedas, palabras) se guarda en la nube para sincronizarlo entre tus dispositivos. Sin cuenta, el progreso vive solo en tu dispositivo.',
          'Analítica anónima: un identificador de instalación aleatorio y eventos de uso (por ejemplo, duración de niveles o funciones usadas) para mejorar el juego. No incluye datos personales.',
        ],
      },
      {
        h: '2. Datos que NO recopilamos',
        p: [
          'No accedemos a tu ubicación, contactos, cámara, micrófono ni archivos.',
          'No vendemos tu cuenta ni tu progreso del juego. Google AdMob puede tratar el identificador publicitario y datos técnicos del dispositivo para mostrar anuncios, como explica la sección de publicidad.',
        ],
      },
      {
        h: '3. Inicio de sesión social',
        p: [
          'Si entras con Google o Facebook, recibimos de ellos únicamente tu nombre y tu correo verificado para crear tu cuenta. No publicamos nada en tu nombre ni accedemos a tus contactos.',
        ],
      },
      {
        h: '4. Para qué usamos los datos',
        p: [
          'Prestar el servicio: sincronizar tu progreso entre dispositivos y habilitar funciones online (duelos y retos).',
          'Mejorar el juego mediante estadísticas agregadas y anónimas de uso.',
        ],
      },
      {
        h: '5. Conservación y eliminación',
        p: [
          'Conservamos tus datos mientras mantengas la cuenta.',
          'Puedes eliminar tu cuenta en cualquier momento desde la propia app: Cuenta → Eliminar cuenta. Se borran de forma permanente tu cuenta, tus sesiones y tu progreso en la nube; los eventos de analítica se desvinculan de tu usuario (anonimización).',
          'También puedes solicitar la eliminación escribiendo a ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. Menores',
        p: [
          'El juego no está dirigido a menores de 13 años y no recopilamos conscientemente datos de ellos. Si crees que un menor nos ha facilitado datos, escríbenos y los eliminaremos.',
        ],
      },
      {
        h: '7. Seguridad',
        p: [
          'Toda la comunicación usa HTTPS. Las contraseñas se guardan con hash y las sesiones usan tokens opacos.',
        ],
      },
      {
        h: '8. Alojamiento internacional',
        p: [
          'Los datos se alojan en proveedores de nube (Railway) cuyos servidores pueden estar fuera de tu país. Al usar la app aceptas esta transferencia.',
        ],
      },
      {
        h: '9. Cambios en esta política',
        p: [
          'Si la política cambia, publicaremos la nueva versión en esta misma página con su fecha de actualización.',
        ],
      },
      {
        h: '10. Contacto',
        p: ['Para cualquier duda sobre privacidad: ' + CONTACT_EMAIL + '.'],
      },
      {
        h: '11. Publicidad (Google AdMob)',
        p: [
          'Si no tienes Premium, MEITIAN muestra anuncios de Google AdMob: un banner en el lobby y la tienda, un intersticial ocasional al terminar un nivel y videos recompensados que solo se reproducen si tú los eliges (por ejemplo, para recuperar vidas). Premium elimina todos los anuncios.',
          'Antes de pedir anuncios, en el Espacio Económico Europeo y donde la ley lo exige, pedimos tu consentimiento con la plataforma de mensajes de Google (UMP). Si hace falta, en Ajustes aparece «Opciones de privacidad de anuncios» para cambiar esa elección.',
          'AdMob puede tratar el identificador de publicidad, la dirección IP y datos técnicos del dispositivo para entregar y medir anuncios, personalizados si lo autorizas y no personalizados en caso contrario. Ese tratamiento lo hace Google según sus políticas: https://policies.google.com/privacy y https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    intro:
      'MEITIAN (每天) is an educational language-learning game. This policy explains what data we collect, what we use it for, and how you can delete it.',
    sections: [
      {
        h: '1. Data we collect',
        p: [
          'Account (optional): email address, name, and password stored only as a cryptographic hash. We never store your password in plain text.',
          'Game progress: if you create an account, your progress (levels, coins, words) is stored in the cloud to sync across your devices. Without an account, progress lives only on your device.',
          'Anonymous analytics: a random installation identifier and usage events (e.g., level duration or features used) to improve the game. It contains no personal data.',
        ],
      },
      {
        h: '2. Data we do NOT collect',
        p: [
          'We do not access your location, contacts, camera, microphone, or files.',
          'We do not sell your account or game progress. Google AdMob may process the advertising identifier and technical device data to show ads, as described in the advertising section.',
        ],
      },
      {
        h: '3. Social sign-in',
        p: [
          'If you sign in with Google or Facebook, we receive only your name and verified email from them to create your account. We never post on your behalf or access your contacts.',
        ],
      },
      {
        h: '4. How we use data',
        p: [
          'To provide the service: syncing your progress across devices and enabling online features (duels and challenges).',
          'To improve the game through aggregated, anonymous usage statistics.',
        ],
      },
      {
        h: '5. Retention and deletion',
        p: [
          'We keep your data for as long as you keep your account.',
          'You can delete your account at any time inside the app: Account → Delete account. Your account, sessions, and cloud progress are permanently deleted; analytics events are unlinked from your user (anonymized).',
          'You can also request deletion by writing to ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. Children',
        p: [
          'The game is not directed at children under 13, and we do not knowingly collect data from them. If you believe a child has provided us data, contact us and we will delete it.',
        ],
      },
      {
        h: '7. Security',
        p: [
          'All communication uses HTTPS. Passwords are stored hashed and sessions use opaque tokens.',
        ],
      },
      {
        h: '8. International hosting',
        p: [
          'Data is hosted on cloud providers (Railway) whose servers may be located outside your country. By using the app you consent to this transfer.',
        ],
      },
      {
        h: '9. Changes to this policy',
        p: [
          'If the policy changes, we will publish the new version on this same page with its update date.',
        ],
      },
      {
        h: '10. Contact',
        p: ['For any privacy questions: ' + CONTACT_EMAIL + '.'],
      },
      {
        h: '11. Advertising (Google AdMob)',
        p: [
          'Without Premium, MEITIAN shows ads through Google AdMob: a banner on the lobby and the shop, an occasional interstitial after you finish a level, and rewarded videos that play only if you choose them (for example, to refill lives). Premium removes all ads.',
          'Before ads are requested, in the European Economic Area and wherever the law requires it, we ask for your consent with Google’s User Messaging Platform (UMP). When needed, Settings shows “Ad privacy options” so you can change that choice.',
          'AdMob may process the advertising identifier, IP address, and technical device data to deliver and measure ads — personalized if you allow it, and non-personalized otherwise. Google performs this processing under its own policies: https://policies.google.com/privacy and https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  it: {
    title: 'Informativa sulla Privacy',
    intro:
      'MEITIAN (每天) è un gioco educativo per imparare le lingue. Questa informativa spiega quali dati raccogliamo, per cosa li usiamo e come puoi eliminarli.',
    sections: [
      {
        h: '1. Dati che raccogliamo',
        p: [
          'Account (facoltativo): email, nome e password conservata solo come hash crittografico. Non salviamo mai la password in chiaro.',
          'Progressi di gioco: con un account, i progressi (livelli, monete, parole) vengono salvati nel cloud per sincronizzarli tra i tuoi dispositivi. Senza account restano solo sul dispositivo.',
          'Analitica anonima: un identificativo di installazione casuale ed eventi di utilizzo (ad esempio durata dei livelli o funzioni usate) per migliorare il gioco. Senza dati personali.',
        ],
      },
      {
        h: '2. Dati che NON raccogliamo',
        p: [
          'Non accediamo a posizione, contatti, fotocamera, microfono o file.',
          'Non vendiamo il tuo account né i progressi di gioco. Google AdMob può trattare l’identificativo pubblicitario e i dati tecnici del dispositivo per mostrare annunci, come descritto nella sezione pubblicità.',
        ],
      },
      {
        h: '3. Accesso social',
        p: [
          'Se accedi con Google o Facebook riceviamo solo nome ed email verificata per creare il tuo account. Non pubblichiamo nulla a tuo nome.',
        ],
      },
      {
        h: '4. Uso dei dati',
        p: [
          'Fornire il servizio: sincronizzare i progressi tra dispositivi e abilitare le funzioni online (duelli e sfide).',
          'Migliorare il gioco con statistiche d\'uso aggregate e anonime.',
        ],
      },
      {
        h: '5. Conservazione ed eliminazione',
        p: [
          'Conserviamo i dati finché mantieni l\'account.',
          'Puoi eliminare l\'account in qualsiasi momento dall\'app: Account → Elimina account. Account, sessioni e progressi cloud vengono eliminati definitivamente; gli eventi di analitica vengono anonimizzati.',
          'Puoi anche richiedere l\'eliminazione scrivendo a ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. Minori',
        p: [
          'Il gioco non è rivolto ai minori di 13 anni e non raccogliamo consapevolmente i loro dati. Se ritieni che un minore ci abbia fornito dati, scrivici e li elimineremo.',
        ],
      },
      { h: '7. Sicurezza', p: ['Tutte le comunicazioni usano HTTPS. Le password sono salvate con hash e le sessioni usano token opachi.'] },
      {
        h: '8. Hosting internazionale',
        p: ['I dati sono ospitati su provider cloud (Railway) i cui server possono trovarsi fuori dal tuo paese. Usando l\'app accetti questo trasferimento.'],
      },
      { h: '9. Modifiche', p: ['In caso di modifiche pubblicheremo la nuova versione su questa pagina con la data di aggiornamento.'] },
      { h: '10. Contatto', p: ['Per qualsiasi dubbio sulla privacy: ' + CONTACT_EMAIL + '.'] },
      {
        h: '11. Pubblicità (Google AdMob)',
        p: [
          'Senza Premium, MEITIAN mostra annunci tramite Google AdMob: un banner nella lobby e nel negozio, un interstitial occasionale al termine di un livello e video con premio che partono solo se li scegli tu (per esempio per recuperare le vite). Premium rimuove tutti gli annunci.',
          'Prima di richiedere annunci, nello Spazio economico europeo e dove la legge lo richiede, chiediamo il consenso con la piattaforma messaggi di Google (UMP). Se serve, in Impostazioni compare «Opzioni privacy annunci» per modificare la scelta.',
          'AdMob può trattare l’identificativo pubblicitario, l’indirizzo IP e dati tecnici del dispositivo per erogare e misurare gli annunci, personalizzati se lo consenti e non personalizzati in caso contrario. Il trattamento è svolto da Google secondo le sue policy: https://policies.google.com/privacy e https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  pt: {
    title: 'Política de Privacidade',
    intro:
      'MEITIAN (每天) é um jogo educativo para aprender idiomas. Esta política explica quais dados recolhemos, para que os usamos e como pode eliminá-los.',
    sections: [
      {
        h: '1. Dados que recolhemos',
        p: [
          'Conta (opcional): e-mail, nome e palavra-passe guardada apenas como hash criptográfico. Nunca guardamos a sua palavra-passe em texto simples.',
          'Progresso do jogo: com uma conta, o seu progresso (níveis, moedas, palavras) é guardado na nuvem para sincronizar entre dispositivos. Sem conta, fica apenas no dispositivo.',
          'Analítica anónima: um identificador de instalação aleatório e eventos de utilização (por exemplo, duração dos níveis ou funções usadas) para melhorar o jogo. Sem dados pessoais.',
        ],
      },
      {
        h: '2. Dados que NÃO recolhemos',
        p: [
          'Não acedemos à sua localização, contactos, câmara, microfone ou ficheiros.',
          'Não vendemos a sua conta nem o progresso do jogo. O Google AdMob pode tratar o identificador de publicidade e dados técnicos do dispositivo para mostrar anúncios, como explica a secção de publicidade.',
        ],
      },
      {
        h: '3. Início de sessão social',
        p: [
          'Ao entrar com Google ou Facebook, recebemos apenas o seu nome e e-mail verificado para criar a conta. Não publicamos nada em seu nome.',
        ],
      },
      {
        h: '4. Como usamos os dados',
        p: [
          'Prestar o serviço: sincronizar o progresso entre dispositivos e ativar funções online (duelos e desafios).',
          'Melhorar o jogo com estatísticas de utilização agregadas e anónimas.',
        ],
      },
      {
        h: '5. Conservação e eliminação',
        p: [
          'Conservamos os seus dados enquanto mantiver a conta.',
          'Pode eliminar a conta a qualquer momento na app: Conta → Eliminar conta. A conta, as sessões e o progresso na nuvem são eliminados permanentemente; os eventos de analítica são anonimizados.',
          'Também pode pedir a eliminação escrevendo para ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. Menores',
        p: [
          'O jogo não é dirigido a menores de 13 anos e não recolhemos conscientemente os seus dados. Se acredita que um menor nos forneceu dados, contacte-nos e eliminá-los-emos.',
        ],
      },
      { h: '7. Segurança', p: ['Toda a comunicação usa HTTPS. As palavras-passe são guardadas com hash e as sessões usam tokens opacos.'] },
      {
        h: '8. Alojamento internacional',
        p: ['Os dados estão alojados em fornecedores de nuvem (Railway) cujos servidores podem estar fora do seu país. Ao usar a app aceita esta transferência.'],
      },
      { h: '9. Alterações', p: ['Se a política mudar, publicaremos a nova versão nesta página com a respetiva data.'] },
      { h: '10. Contacto', p: ['Para qualquer dúvida sobre privacidade: ' + CONTACT_EMAIL + '.'] },
      {
        h: '11. Publicidade (Google AdMob)',
        p: [
          'Sem Premium, o MEITIAN mostra anúncios através do Google AdMob: um banner no lobby e na loja, um intersticial ocasional ao terminar um nível e vídeos recompensados que só são reproduzidos se os escolher (por exemplo, para recuperar vidas). O Premium remove todos os anúncios.',
          'Antes de pedir anúncios, no Espaço Económico Europeu e onde a lei o exige, pedimos o seu consentimento com a plataforma de mensagens da Google (UMP). Quando for necessário, as Configurações mostram «Opções de privacidade dos anúncios» para alterar essa escolha.',
          'O AdMob pode tratar o identificador de publicidade, o endereço IP e dados técnicos do dispositivo para apresentar e medir anúncios, personalizados se autorizar e não personalizados caso contrário. Esse tratamento é feito pela Google segundo as suas políticas: https://policies.google.com/privacy e https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  fr: {
    title: 'Politique de Confidentialité',
    intro:
      'MEITIAN (每天) est un jeu éducatif pour apprendre les langues. Cette politique explique quelles données nous collectons, pour quoi faire, et comment vous pouvez les supprimer.',
    sections: [
      {
        h: '1. Données collectées',
        p: [
          'Compte (optionnel) : e-mail, nom et mot de passe stocké uniquement sous forme de haché. Nous ne conservons jamais votre mot de passe en clair.',
          'Progression : avec un compte, votre progression (niveaux, pièces, mots) est stockée dans le cloud pour la synchroniser entre vos appareils. Sans compte, elle reste sur votre appareil.',
          'Analytique anonyme : un identifiant d\'installation aléatoire et des événements d\'utilisation (durée des niveaux, fonctions utilisées) pour améliorer le jeu. Aucune donnée personnelle.',
        ],
      },
      {
        h: '2. Données NON collectées',
        p: [
          'Nous n\'accédons ni à votre localisation, ni à vos contacts, caméra, micro ou fichiers.',
          'Nous ne vendons ni votre compte ni votre progression. Google AdMob peut traiter l\'identifiant publicitaire et des données techniques de l\'appareil pour afficher des annonces, comme l\'explique la section publicité.',
        ],
      },
      {
        h: '3. Connexion sociale',
        p: [
          'Avec Google ou Facebook, nous recevons uniquement votre nom et votre e-mail vérifié pour créer votre compte. Nous ne publions rien en votre nom.',
        ],
      },
      {
        h: '4. Utilisation des données',
        p: [
          'Fournir le service : synchroniser votre progression et activer les fonctions en ligne (duels et défis).',
          'Améliorer le jeu grâce à des statistiques d\'usage agrégées et anonymes.',
        ],
      },
      {
        h: '5. Conservation et suppression',
        p: [
          'Nous conservons vos données tant que vous gardez votre compte.',
          'Vous pouvez supprimer votre compte à tout moment dans l\'app : Compte → Supprimer le compte. Compte, sessions et progression cloud sont définitivement supprimés ; les événements analytiques sont anonymisés.',
          'Vous pouvez aussi demander la suppression en écrivant à ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. Mineurs',
        p: [
          'Le jeu ne s\'adresse pas aux moins de 13 ans et nous ne collectons pas sciemment leurs données. Si vous pensez qu\'un mineur nous a fourni des données, écrivez-nous et nous les supprimerons.',
        ],
      },
      { h: '7. Sécurité', p: ['Toutes les communications utilisent HTTPS. Les mots de passe sont hachés et les sessions utilisent des jetons opaques.'] },
      {
        h: '8. Hébergement international',
        p: ['Les données sont hébergées chez des fournisseurs cloud (Railway) dont les serveurs peuvent se situer hors de votre pays. En utilisant l\'app, vous acceptez ce transfert.'],
      },
      { h: '9. Modifications', p: ['Toute modification sera publiée sur cette page avec sa date de mise à jour.'] },
      { h: '10. Contact', p: ['Pour toute question sur la confidentialité : ' + CONTACT_EMAIL + '.'] },
      {
        h: '11. Publicité (Google AdMob)',
        p: [
          'Sans Premium, MEITIAN affiche des annonces via Google AdMob : une bannière dans le lobby et la boutique, un interstitiel occasionnel à la fin d’un niveau, et des vidéos récompensées qui ne se lancent que si vous les choisissez (par exemple pour récupérer des vies). Premium supprime toutes les annonces.',
          'Avant toute demande d’annonce, dans l’Espace économique européen et là où la loi l’exige, nous demandons votre consentement via la plateforme de messages Google (UMP). Si nécessaire, Paramètres affiche « Options de confidentialité des annonces » pour modifier ce choix.',
          'AdMob peut traiter l’identifiant publicitaire, l’adresse IP et des données techniques de l’appareil pour diffuser et mesurer les annonces, personnalisées si vous l’autorisez et non personnalisées sinon. Ce traitement est effectué par Google selon ses règles : https://policies.google.com/privacy et https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  de: {
    title: 'Datenschutzerklärung',
    intro:
      'MEITIAN (每天) ist ein Lernspiel für Sprachen. Diese Erklärung beschreibt, welche Daten wir erheben, wofür wir sie nutzen und wie du sie löschen kannst.',
    sections: [
      {
        h: '1. Daten, die wir erheben',
        p: [
          'Konto (optional): E-Mail, Name und Passwort, das nur als Hash gespeichert wird. Wir speichern dein Passwort nie im Klartext.',
          'Spielfortschritt: Mit einem Konto wird dein Fortschritt (Level, Münzen, Wörter) in der Cloud gespeichert, um ihn zwischen Geräten zu synchronisieren. Ohne Konto bleibt er nur auf deinem Gerät.',
          'Anonyme Analytik: eine zufällige Installations-ID und Nutzungsereignisse (z. B. Leveldauer, genutzte Funktionen) zur Verbesserung des Spiels. Ohne personenbezogene Daten.',
        ],
      },
      {
        h: '2. Daten, die wir NICHT erheben',
        p: [
          'Kein Zugriff auf Standort, Kontakte, Kamera, Mikrofon oder Dateien.',
          'Wir verkaufen dein Konto und deinen Spielfortschritt nicht. Google AdMob kann die Werbe-ID und technische Gerätedaten verarbeiten, um Anzeigen zu zeigen, wie im Abschnitt Werbung beschrieben.',
        ],
      },
      {
        h: '3. Social Login',
        p: [
          'Bei Anmeldung mit Google oder Facebook erhalten wir nur deinen Namen und deine verifizierte E-Mail zur Kontoerstellung. Wir posten nichts in deinem Namen.',
        ],
      },
      {
        h: '4. Verwendung der Daten',
        p: [
          'Bereitstellung des Dienstes: Synchronisation des Fortschritts und Online-Funktionen (Duelle und Herausforderungen).',
          'Verbesserung des Spiels durch aggregierte, anonyme Nutzungsstatistiken.',
        ],
      },
      {
        h: '5. Speicherung und Löschung',
        p: [
          'Wir speichern deine Daten, solange du dein Konto behältst.',
          'Du kannst dein Konto jederzeit in der App löschen: Konto → Konto löschen. Konto, Sitzungen und Cloud-Fortschritt werden endgültig gelöscht; Analyseereignisse werden anonymisiert.',
          'Du kannst die Löschung auch per E-Mail an ' + CONTACT_EMAIL + ' anfordern.',
        ],
      },
      {
        h: '6. Minderjährige',
        p: [
          'Das Spiel richtet sich nicht an Kinder unter 13 Jahren; wir erheben wissentlich keine Daten von ihnen. Falls du glaubst, ein Kind habe uns Daten übermittelt, schreibe uns — wir löschen sie.',
        ],
      },
      { h: '7. Sicherheit', p: ['Alle Verbindungen nutzen HTTPS. Passwörter werden gehasht gespeichert, Sitzungen verwenden opake Tokens.'] },
      {
        h: '8. Internationales Hosting',
        p: ['Die Daten liegen bei Cloud-Anbietern (Railway), deren Server außerhalb deines Landes stehen können. Mit der Nutzung stimmst du dieser Übertragung zu.'],
      },
      { h: '9. Änderungen', p: ['Änderungen veröffentlichen wir auf dieser Seite mit dem Aktualisierungsdatum.'] },
      { h: '10. Kontakt', p: ['Bei Fragen zum Datenschutz: ' + CONTACT_EMAIL + '.'] },
      {
        h: '11. Werbung (Google AdMob)',
        p: [
          'Ohne Premium zeigt MEITIAN Werbung über Google AdMob: ein Banner in der Lobby und im Shop, gelegentlich ein Interstitial nach einem abgeschlossenen Level und belohnte Videos, die nur starten, wenn du sie auswählst (zum Beispiel, um Leben aufzufüllen). Premium entfernt alle Anzeigen.',
          'Bevor Anzeigen angefordert werden, bitten wir im Europäischen Wirtschaftsraum und wo das Gesetz es verlangt mit Googles User Messaging Platform (UMP) um deine Einwilligung. Wenn nötig, zeigt Einstellungen „Datenschutzoptionen für Werbung“, damit du die Wahl ändern kannst.',
          'AdMob kann die Werbe-ID, die IP-Adresse und technische Gerätedaten verarbeiten, um Anzeigen auszuliefern und zu messen — personalisiert, wenn du zustimmst, sonst nicht personalisiert. Diese Verarbeitung erfolgt durch Google nach seinen Richtlinien: https://policies.google.com/privacy und https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    intro:
      'MEITIAN (每天) — обучающая игра для изучения языков. Здесь объясняется, какие данные мы собираем, зачем используем и как их удалить.',
    sections: [
      {
        h: '1. Какие данные мы собираем',
        p: [
          'Аккаунт (необязательно): email, имя и пароль, хранящийся только в виде хэша. Мы никогда не храним пароль в открытом виде.',
          'Игровой прогресс: с аккаунтом прогресс (уровни, монеты, слова) хранится в облаке для синхронизации между устройствами. Без аккаунта — только на устройстве.',
          'Анонимная аналитика: случайный идентификатор установки и события использования (например, длительность уровней) для улучшения игры. Без персональных данных.',
        ],
      },
      {
        h: '2. Данные, которые мы НЕ собираем',
        p: [
          'Нет доступа к геолокации, контактам, камере, микрофону и файлам.',
          'Мы не продаём ваш аккаунт и игровой прогресс. Google AdMob может обрабатывать рекламный идентификатор и технические данные устройства для показа рекламы, как описано в разделе о рекламе.',
        ],
      },
      {
        h: '3. Вход через соцсети',
        p: [
          'При входе через Google или Facebook мы получаем только имя и подтверждённый email для создания аккаунта. Мы ничего не публикуем от вашего имени.',
        ],
      },
      {
        h: '4. Как мы используем данные',
        p: [
          'Для работы сервиса: синхронизация прогресса и онлайн-функции (дуэли и вызовы).',
          'Для улучшения игры по агрегированной анонимной статистике.',
        ],
      },
      {
        h: '5. Хранение и удаление',
        p: [
          'Мы храним данные, пока существует аккаунт.',
          'Удалить аккаунт можно в любой момент в приложении: Аккаунт → Удалить аккаунт. Аккаунт, сессии и облачный прогресс удаляются навсегда; события аналитики обезличиваются.',
          'Также можно запросить удаление письмом на ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. Дети',
        p: [
          'Игра не предназначена для детей младше 13 лет, и мы сознательно не собираем их данные. Если вы считаете, что ребёнок передал нам данные, напишите нам — мы их удалим.',
        ],
      },
      { h: '7. Безопасность', p: ['Все соединения используют HTTPS. Пароли хранятся в виде хэша, сессии — непрозрачные токены.'] },
      {
        h: '8. Международное размещение',
        p: ['Данные размещены у облачных провайдеров (Railway), чьи серверы могут находиться за пределами вашей страны. Используя приложение, вы соглашаетесь с такой передачей.'],
      },
      { h: '9. Изменения', p: ['Об изменениях мы сообщим на этой странице с указанием даты обновления.'] },
      { h: '10. Контакт', p: ['По вопросам конфиденциальности: ' + CONTACT_EMAIL + '.'] },
      {
        h: '11. Реклама (Google AdMob)',
        p: [
          'Без Premium MEITIAN показывает рекламу через Google AdMob: баннер в лобби и магазине, иногда межстраничное объявление после уровня и видео с наградой, которые запускаются только если вы сами их выбираете (например, чтобы восстановить жизни). Premium убирает всю рекламу.',
          'Перед запросом рекламы в Европейской экономической зоне и там, где этого требует закон, мы запрашиваем согласие через платформу сообщений Google (UMP). При необходимости в Настройках появляется пункт «Параметры конфиденциальности рекламы», чтобы изменить выбор.',
          'AdMob может обрабатывать рекламный идентификатор, IP-адрес и технические данные устройства для показа и измерения рекламы — персонализированной, если вы разрешили, и неперсонализированной в противном случае. Обработку выполняет Google по своим правилам: https://policies.google.com/privacy и https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  ar: {
    title: 'سياسة الخصوصية',
    intro:
      'MEITIAN (每天) لعبة تعليمية لتعلّم اللغات. توضح هذه السياسة ما البيانات التي نجمعها ولماذا نستخدمها وكيف يمكنك حذفها.',
    sections: [
      {
        h: '1. البيانات التي نجمعها',
        p: [
          'الحساب (اختياري): البريد الإلكتروني والاسم وكلمة المرور مخزّنة كقيمة مشفّرة (hash) فقط. لا نخزّن كلمة المرور كنص صريح أبدًا.',
          'تقدّم اللعبة: مع حساب، يُحفظ تقدمك (المستويات والعملات والكلمات) في السحابة لمزامنته بين أجهزتك. بدون حساب يبقى على جهازك فقط.',
          'تحليلات مجهولة: معرّف تثبيت عشوائي وأحداث استخدام (مثل مدة المستويات أو الميزات المستخدمة) لتحسين اللعبة، دون بيانات شخصية.',
        ],
      },
      {
        h: '2. بيانات لا نجمعها',
        p: [
          'لا نصل إلى موقعك أو جهات اتصالك أو الكاميرا أو الميكروفون أو الملفات.',
          'لا نبيع حسابك ولا تقدّم اللعبة. قد يعالج Google AdMob معرّف الإعلان وبيانات الجهاز التقنية لعرض الإعلانات، كما هو موضح في قسم الإعلانات.',
        ],
      },
      {
        h: '3. تسجيل الدخول الاجتماعي',
        p: [
          'عند الدخول عبر Google أو Facebook نتلقى فقط اسمك وبريدك الموثّق لإنشاء حسابك. لا ننشر شيئًا باسمك.',
        ],
      },
      {
        h: '4. كيف نستخدم البيانات',
        p: [
          'لتقديم الخدمة: مزامنة تقدمك بين الأجهزة وتفعيل الميزات المتصلة (المبارزات والتحديات).',
          'لتحسين اللعبة عبر إحصاءات استخدام مجمّعة ومجهولة.',
        ],
      },
      {
        h: '5. الاحتفاظ والحذف',
        p: [
          'نحتفظ ببياناتك ما دمت محتفظًا بحسابك.',
          'يمكنك حذف حسابك في أي وقت من داخل التطبيق: الحساب ← حذف الحساب. يُحذف حسابك وجلساتك وتقدمك السحابي نهائيًا، وتُجهَّل أحداث التحليلات.',
          'كما يمكنك طلب الحذف بالكتابة إلى ' + CONTACT_EMAIL + '.',
        ],
      },
      {
        h: '6. القاصرون',
        p: [
          'اللعبة غير موجهة لمن هم دون 13 عامًا ولا نجمع بياناتهم عن علم. إذا كنت تعتقد أن قاصرًا زوّدنا ببيانات، راسلنا وسنحذفها.',
        ],
      },
      { h: '7. الأمان', p: ['كل الاتصالات تستخدم HTTPS. كلمات المرور مخزّنة مشفّرة والجلسات تستخدم رموزًا مبهمة.'] },
      {
        h: '8. الاستضافة الدولية',
        p: ['تُستضاف البيانات لدى مزوّدي سحابة (Railway) وقد تقع خوادمهم خارج بلدك. باستخدام التطبيق فأنت توافق على هذا النقل.'],
      },
      { h: '9. التغييرات', p: ['عند تغيير السياسة سننشر النسخة الجديدة في هذه الصفحة مع تاريخ التحديث.'] },
      { h: '10. التواصل', p: ['لأي استفسار حول الخصوصية: ' + CONTACT_EMAIL + '.'] },
      {
        h: '11. الإعلانات (Google AdMob)',
        p: [
          'بدون Premium يعرض MEITIAN إعلانات عبر Google AdMob: بانر في الردهة والمتجر، وإعلان بيني أحيانًا بعد إنهاء مستوى، وفيديوهات بمكافأة لا تُشغَّل إلا إذا اخترتها أنت (مثل استعادة الأرواح). يزيل Premium كل الإعلانات.',
          'قبل طلب الإعلانات، في المنطقة الاقتصادية الأوروبية وحيث يفرض القانون ذلك، نطلب موافقتك عبر منصة رسائل Google (UMP). عند الحاجة يظهر في الإعدادات «خيارات خصوصية الإعلانات» لتغيير هذا الاختيار.',
          'قد يعالج AdMob معرّف الإعلان وعنوان IP وبيانات الجهاز التقنية لعرض الإعلانات وقياسها، مخصّصة إذا سمحت وغير مخصّصة خلاف ذلك. تتولى Google هذه المعالجة وفق سياساتها: https://policies.google.com/privacy و https://policies.google.com/technologies/ads.',
        ],
      },
    ],
  },
  zh: {
    title: '隐私政策',
    intro: 'MEITIAN（每天）是一款语言学习益智游戏。本政策说明我们收集哪些数据、用于什么目的，以及您如何删除这些数据。',
    sections: [
      {
        h: '1. 我们收集的数据',
        p: [
          '账户（可选）：电子邮箱、用户名，以及仅以加密哈希形式存储的密码。我们从不以明文存储您的密码。',
          '游戏进度：注册账户后，您的进度（关卡、金币、单词）会保存在云端，以便在多台设备间同步。未注册时进度仅保存在本设备上。',
          '匿名分析：随机安装标识符和使用事件（如关卡时长、使用的功能），用于改进游戏，不含个人数据。',
        ],
      },
      {
        h: '2. 我们不收集的数据',
        p: [
          '不访问您的位置、通讯录、相机、麦克风或文件。',
          '我们不出售您的账户或游戏进度。Google AdMob 可能会处理广告标识符和设备技术数据以展示广告，详见广告一节。',
        ],
      },
      {
        h: '3. 社交登录',
        p: ['使用 Google 或 Facebook 登录时，我们仅接收您的姓名和已验证邮箱用于创建账户，不会以您的名义发布任何内容。'],
      },
      {
        h: '4. 数据用途',
        p: [
          '提供服务：在设备间同步进度并启用在线功能（对战与挑战）。',
          '通过汇总的匿名使用统计改进游戏。',
        ],
      },
      {
        h: '5. 保留与删除',
        p: [
          '只要您保留账户，我们就会保留您的数据。',
          '您可以随时在应用内删除账户：账户 → 删除账户。您的账户、会话和云端进度将被永久删除；分析事件将与您的账户解除关联（匿名化）。',
          '您也可以发送邮件至 ' + CONTACT_EMAIL + ' 请求删除。',
        ],
      },
      {
        h: '6. 未成年人',
        p: ['本游戏不面向13岁以下儿童，我们不会有意收集其数据。如您认为有儿童向我们提供了数据，请联系我们删除。'],
      },
      { h: '7. 安全', p: ['所有通信均使用 HTTPS。密码以哈希形式存储，会话使用不透明令牌。'] },
      {
        h: '8. 国际托管',
        p: ['数据托管于云服务商（Railway），其服务器可能位于您所在国家/地区之外。使用本应用即表示您同意该等传输。'],
      },
      { h: '9. 政策变更', p: ['如有变更，我们将在本页面发布新版本并注明更新日期。'] },
      { h: '10. 联系我们', p: ['如有任何隐私问题：' + CONTACT_EMAIL + '。'] },
      {
        h: '11. 广告（Google AdMob）',
        p: [
          '未开通 Premium 时，MEITIAN 通过 Google AdMob 展示广告：大厅和商店中的横幅、完成关卡后偶尔出现的插页广告，以及仅在您主动选择时播放的激励视频（例如用于恢复生命）。Premium 会移除全部广告。',
          '在请求广告之前，在欧洲经济区以及法律要求的地区，我们会通过 Google 用户消息平台（UMP）征求您的同意。需要时，设置中会显示「广告隐私选项」，供您更改该选择。',
          'AdMob 可能会处理广告标识符、IP 地址和设备技术数据，以便投放和衡量广告；若您同意则为个性化广告，否则为非个性化广告。该处理由 Google 根据其政策进行：https://policies.google.com/privacy 与 https://policies.google.com/technologies/ads。',
        ],
      },
    ],
  },
};

/** Ruta pública de la política: /privacidad (o ?privacidad=1 en previews). */
export function isPrivacyPath(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    // /eliminar-cuenta y /delete-account sirven la misma página: la política
    // incluye la sección de borrado de cuenta que exige Google Play
    /^\/(privacidad|eliminar-cuenta|delete-account)\/?$/.test(window.location.pathname) ||
    new URLSearchParams(window.location.search).has('privacidad')
  );
}

export default function PrivacyPolicy() {
  const { lang } = useI18n();
  const c = CONTENT[lang] ?? CONTENT.en;
  return (
    <div className="min-h-dvh overflow-y-auto bg-gradient-to-b from-sky-50 to-white">
      <div className="mx-auto max-w-2xl px-5 py-10">
        <div className="flex items-center gap-3">
          <Elephant size={48} />
          <div>
            <h1 className="font-display font-extrabold text-2xl text-candy-choco">{c.title}</h1>
            <p className="text-xs font-semibold text-candy-choco/50">{UPDATED[lang] ?? UPDATED.en}</p>
          </div>
        </div>
        <p className="mt-5 text-sm font-semibold leading-relaxed text-candy-choco/75">{c.intro}</p>
        {c.sections.map((s) => (
          <section key={s.h} className="mt-7">
            <h2 className="font-display font-bold text-lg text-candy-choco">{s.h}</h2>
            <ul className="mt-2 space-y-2">
              {s.p.map((par, i) => (
                <li key={i} className="text-sm font-medium leading-relaxed text-candy-choco/70">
                  {par}
                </li>
              ))}
            </ul>
          </section>
        ))}
        <footer className="mt-10 border-t border-sky-100 pt-5 pb-8">
          <a href="/" className="font-display font-bold text-sm text-candy-blueberry">
            MEITIAN 每天
          </a>
        </footer>
      </div>
    </div>
  );
}
