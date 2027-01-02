# kontrolshop tv

Lecteur pour abonnement IPTV, dans le genre de TiviMate : guide horaire,
direct, reprises, films et séries, avec une connexion **Xtream Codes**. Produit
à part de l'appli de gestion : rien ici ne dépend de Next.js, de la base de
données ni des profils de `lib/client.js`.

L'appli est un **lecteur** : elle ne fournit ni chaîne ni abonnement, n'en
suggère aucun, et le dit à la connexion et dans les Réglages. C'est ce que les
boutiques d'applications demandent ; à garder ainsi. Les accès du client restent
sur sa télé (`src/stockage.js`). Deux appels à kontrolshop.com seulement : lire
`tv.json` (y a-t-il une nouvelle version ?) et, à l'écran de connexion, relever les
accès entrés au téléphone, chiffrés de façon que le site ne puisse pas les lire.

## Une appli, un lecteur vidéo par télé

Tout l'écran est une page web sans bibliothèque (`src/`), la même partout. Seule
la vidéo change (`src/moteurs.js`), et joue **derrière** la page :

| Télé | Lecteur | Ce qui s'installe | État |
|---|---|---|---|
| Fire TV (Fire OS), Android TV, Google TV | ExoPlayer (`android/`) | `.apk` | essayé sur un Fire TV Stick 4K Max avec un vrai abonnement (janv. 2027) |
| LG webOS 4 et plus (2018) | balise `<video>` | `.ipk` (`dist/lg`) | emballé, à essayer sur une télé |
| Samsung Tizen 4 et plus (2018) | AVPlay | `.wgt` (`dist/samsung`) | à signer et à essayer sur une télé |
| Fire TV Stick sous **Vega OS** (4K Select, HD 2026) | à faire | paquet Vega | ces clés ne prennent pas d'`.apk` |

## Commandes

```
npm install
npm run construire       # dist/web, dist/essai, dist/samsung, dist/lg, dist/site et android/…/assets
npm run essayer          # faux fournisseur + appli : http://localhost:8099/appli/
                         # (-- --ts --journal : direct en TS continu et demandes reçues)
npm test                 # calculs (aussi : npm run test:tv à la racine)
npm run test:parcours    # l'appli conduite à la télécommande dans un navigateur (PHP requis ;
                         # -- --seul telephone : un seul parcours)
cd android && gradle assembleRelease   # app/build/outputs/apk/release/app-release.apk
npx -p @webos-tools/cli ares-package dist/lg -o dist     # .ipk pour LG
```

`.github/workflows/tv.yml` fait tout ça à chaque modification de `tv/` ; l'`.apk`
et l'`.ipk` se téléchargent au bas de la page de l'exécution (onglet Actions).

## Installer

- **Fire TV** : Paramètres → Ma Fire TV → À propos → 7 clics sur le nom de
  l'appareil, puis Options pour les développeurs → applis de sources inconnues
  permises pour *Downloader*. Ouvrir dans Downloader l'adresse de l'`.apk`.
- **Android TV / Google TV** : pareil, ou `adb install app-release.apk`.
- **LG** : appli « Developer Mode » sur la télé, puis `ares-install`.
- **Samsung** : mode développeur, puis Tizen Studio avec un certificat Samsung.

## Clé permanente et nouvelle version

Une télé n'accepte une mise à jour que si elle est signée de **la même clé**. Une
seule clé pour toujours, `kontrolshop-tv.p12`, gardée par le propriétaire hors du
dépôt (public) ; perdue, chacun devrait désinstaller l'appli et rentrer ses accès.
`android/empreinte.txt` est son empreinte, publique. GitHub signe avec deux secrets
du dépôt (Settings → Secrets and variables → Actions) : `KT_CLE_BASE64` (la clé en
base64) et `KT_CLE_MOT_DE_PASSE`. Sans eux, ou sur un ordinateur sans
`KT_CLE_FICHIER`, `KT_CLE_NOM` (`kontrolshop-tv`) et `KT_CLE_MOT_DE_PASSE`,
l'`.apk` est signé d'une clé jetable : pour un essai seulement.

Sortir une version :

1. augmenter `version` dans `package.json` (et `npm install`), écrire ses
   nouveautés dans `nouveautes.json` (lues par le client, à l'écran) ;
2. bâtir l'`.apk` signé (GitHub, ou `gradle assembleRelease` avec la clé) ;
3. `npm run publier -- app-release.apk ../../kontrolshop.com` : vérifie la version,
   la clé et l'adresse, puis pose `tv.apk`, `tv.json` et `tv/` (page du téléphone) dans le dépôt du site ;
4. publier le site (pousser sur `main` de kontrolshop.com).

Sur Fire TV et Android TV, l'appli lit `tv.json` à l'ouverture, puis une fois par
jour (`src/maj.js`) : offerte une seule fois par version et jamais par-dessus une
émission, ensuite un point rouge sur Réglages → Installer la version. Le fichier
est téléchargé, son empreinte SHA-256 comparée à celle de `tv.json`, puis ouvert
dans l'installateur de la télé (`MiseAJour.java`), après une permission donnée une
fois. Essai : bâtir avec `KT_SITE=http://10.0.2.2:8098/` et y servir les deux
fichiers. LG et Samsung n'ont pas cette mise à jour. Pour une boutique d'applis
(Amazon, Google), retirer `REQUEST_INSTALL_PACKAGES` et cette mise à jour.

## Télécommande

Flèches et OK partout ; **OK tenu** (ou Menu) ouvre les options de la chaîne ;
**Retour tenu** ramène en plein écran, de n'importe où, ce qui joue (ou ce qui
jouait en dernier, un film là où on l'a laissé).

- **Guide** : la chaîne qui joue a un trait à gauche et un triangle sous son
  numéro ; gauche → catégories → menu ; chaîne +/− saute une page ; avance et
  recul changent de jour ; un numéro ouvre la chaîne ; OK sur une émission à
  venir note un rappel. Options d'une chaîne : favori, déplacer (elle suit les
  flèches, OK la dépose, Retour annule), masquer, classer. Options d'une
  catégorie : classer, choisir les chaînes à montrer, déplacer, masquer. Le reste
  dans Réglages → Guide : catégories, chaînes masquées, classement de départ.
- **Films et séries** : mêmes options, sur une affiche ou une catégorie, et mêmes
  Réglages pour chacun. Classement : fournisseur, nom, date de sortie, date d'ajout
  (série : dernier épisode ajouté) ou « Mon ordre » ; la date paraît sous le titre.
  « Tous les films » ne se charge que si on appuie sur OK.
- **Suivi des séries** : le nombre d'épisodes pas encore vus paraît sur la pochette
  (en couleur pour une série suivie, un crochet quand tout est vu). Écouter un
  épisode, ou « Suivre », met la série dans **À suivre** : son prochain épisode, et
  la série disparaît quand on est à jour, pour revenir (« nouveau ») dès qu'un
  épisode s'ajoute. OK tenu sur un épisode, une saison, la fiche
  ou la pochette : vu, non vu, vu jusqu'ici ; sur « À suivre » : toutes les séries suivies.
- **Plein écran** : haut et bas changent de chaîne, droite revient à la chaîne
  d'avant, gauche ouvre la liste, OK ouvre la barre (pause, depuis le début,
  revoir, favoris, langue, sous-titres, image), avec l'heure en haut à droite et la
  résolution exacte de l'image au-dessus des boutons, le temps qu'elle est là.
- **Pause et recul en direct** : OK deux fois met en pause. De la barre, haut choisit
  la barre de temps ; gauche recule (2 minutes, puis 1 de plus par appui), droite
  avance jusqu'au direct. Les touches ⏯, ⏪ et ⏩ font la même chose. Reculer demande
  une chaîne avec rattrapage (↺ dans le guide). Ouvrir le guide ramène au direct.
- **Film, épisode et reprise** : gauche −10 s, droite +30 s (1 minute dans une
  reprise ; les appuis s'additionnent et vont de plus en plus loin), OK pause, haut
  choisit la barre, bas les boutons.

## À savoir dans le code

- **Horaire** (`src/guide.js`) : demandé chaîne par chaîne
  (`get_simple_data_table`, sinon `get_short_epg`), pour celles à l'écran
  seulement, trois à la fois. Pas de fichier XMLTV à télécharger.
- **Films et séries** (`src/rayon.js`) : listes gardées une heure, sans ce qui est
  masqué. Dates du fournisseur : `added` (film), `last_modified` (série, bouge quand
  un épisode s'ajoute), `releaseDate` ou `year`, sinon l'année entre parenthèses
  dans le titre. Un titre sans date va à la fin.
- **Reprise** (`src/lecteur.js`) : le fournisseur l'envoie en TS continu, sans durée ;
  ExoPlayer ne peut pas y sauter et repart au début. Chaque saut redemande donc
  l'émission à partir d'une autre minute (`/timeshift/…/<minutes>/<début>/`), et une
  coupure la reprend à la minute où elle était.
- **Pause et recul en direct** (`A.allerA`, `src/app.js`) : rien n'est enregistré sur
  l'appareil ; reculer, c'est passer au rattrapage du fournisseur (`media.differe`),
  où les émissions s'enchaînent (`finReprise`, `src/ecrans/lecture.js`) jusqu'à
  rejoindre le direct. Une pause de moins de 2 minutes continue le même flux ;
  au-delà, ou si le fournisseur a coupé, on reprend au rattrapage 30 s avant l'arrêt
  (sans rattrapage : retour au direct, et l'appli le dit).
- **Suivi** (`src/suivi.js`) : `get_series` ne donne pas le nombre d'épisodes, il
  faut `get_series_info` série par série. Demandé seulement pour les affiches à
  l'écran, deux à la fois, puis gardé (IndexedDB, 800 séries et celles suivies) ;
  redemandé quand `last_modified` avance, sinon après 7 jours (12 heures si le
  fournisseur ne donne pas de date). Séries suivies : aux 3 heures, et en ouvrant
  Séries après 30 minutes. Après quatre refus de suite, pause de 5 minutes. Le
  prochain épisode est celui **après le dernier écouté**, pas le premier oublié.
- **Connexion par téléphone** (`src/jumelage.js`) : le code QR de l'écran de
  connexion ouvre `kontrolshop.com/tv/#<clé publique de la télé>` ; la partie après
  le « # » n'est jamais envoyée au site. La page (`src/telephone/`) chiffre les accès
  (tweetnacl, `nacl.box`) et les dépose dans une boîte (`relais.php`) que la télé
  relève aux 2,5 s, 10 minutes par code. La télé essaie les accès et répond : le
  téléphone dit « C'est connecté » ou ce qui ne va pas. Le message est effacé dès la
  réponse, sinon périmé après 10 minutes. Le relais garde ses fichiers dans le
  dossier temporaire du serveur, hors du site ; aucune adresse IP, aucun témoin.
- **Classement** (`src/classement.js`) : fournisseur, numéro, nom ou « Mon ordre »,
  par catégorie. Guide, zapping et liste du plein écran passent tous par
  `A.chainesDe`. Déplacer ne change que la catégorie ouverte ; une chaîne ajoutée
  ensuite par le fournisseur va à la fin, une masquée garde sa place.
- **Une seule connexion** : beaucoup d'abonnements n'en permettent qu'une.
  `lecteur.js` ferme toujours un flux avant d'en ouvrir un autre, et le libère
  quand on quitte l'appli. La vidéo du coin du guide est la même que celle du
  plein écran.
- **Flux qui tombe** : relancé quatre fois, en alternant TS et HLS.
- **Android** : la page passe par `/relais` (`Fichiers.java`) pour les réponses
  du fournisseur, souvent en http et sans CORS. Dans un navigateur ordinaire, un
  vrai fournisseur est donc en général bloqué : essayer sur la télé.
- **Essayer l'`.apk` sans télé** : émulateur Android TV (image
  `system-images;android-28;android-tv;x86`), `npm run essayer -- --ts`, puis
  dans l'appli le serveur `http://10.0.2.2:8099`, `essai`, `1234`. Une version
  `assembleDebug` s'inspecte dans `chrome://inspect`.
- **Émulateur sans accélération** (`-accel off`) : son processeur x86 simulé se trompe
  dans `(2147483647 + 5) | 0`, donc dans tout chiffrement. Un vrai téléphone ne peut
  pas y connecter l'appli ; une vraie télé, oui.
- **Vieilles télés** : Chromium 53 à 56. Pas de `grid`, de `gap`, d'`inset`, de
  `fetch` ni de `padStart` ; le JavaScript est traduit par esbuild, pas le CSS.
- **Démonstration** (`src/demo.js`) : chaînes, émissions et films inventés — ne
  jamais y mettre de vraies chaînes. Paysages : Poly Haven, CC0 (`alps_field`,
  `lakeside`, `snowy_field`, `rainforest_trail`). `dist/essai` est la même
  démonstration avec une télécommande à l'écran.
- Polices Barlow (OFL), hls.js (Apache 2.0), uqr (MIT) et tweetnacl
  (domaine public).

## Pas encore là

Listes M3U et horaire XMLTV, enregistrement, plusieurs chaînes à l'écran,
contrôle parental, anglais, Vega OS.
