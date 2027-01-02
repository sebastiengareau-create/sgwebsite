# kontrolshop tv

Lecteur pour abonnement IPTV, dans le genre de TiviMate : guide horaire,
direct, reprises, films et séries, avec une connexion **Xtream Codes**. Produit
à part de l'appli de gestion : rien ici ne dépend de Next.js, de la base de
données ni des profils de `lib/client.js`.

L'appli est un **lecteur** : elle ne fournit ni chaîne ni abonnement, n'en
suggère aucun, et le dit à la connexion et dans les Réglages. C'est ce que les
boutiques d'applications demandent ; à garder ainsi. Les accès du client restent
sur sa télé (`src/stockage.js`) : aucun serveur de kontrolshop n'est appelé.

## Une appli, un lecteur vidéo par télé

Tout l'écran est une page web sans bibliothèque (`src/`), la même partout. Seule
la vidéo change (`src/moteurs.js`), et joue **derrière** la page :

| Télé | Lecteur | Ce qui s'installe | État |
|---|---|---|---|
| Fire TV (Fire OS), Android TV, Google TV | ExoPlayer (`android/`) | `.apk` | essayé sur une Android TV 9 virtuelle, à essayer sur une vraie clé |
| LG webOS 4 et plus (2018) | balise `<video>` | `.ipk` (`dist/lg`) | emballé, à essayer sur une télé |
| Samsung Tizen 4 et plus (2018) | AVPlay | `.wgt` (`dist/samsung`) | à signer et à essayer sur une télé |
| Fire TV Stick sous **Vega OS** (4K Select, HD 2026) | à faire | paquet Vega | ces clés ne prennent pas d'`.apk` |

## Commandes

```
npm install
npm run construire       # dist/web, dist/essai, dist/samsung, dist/lg et android/…/assets
npm run essayer          # faux fournisseur + appli : http://localhost:8099/appli/
                         # (-- --ts --journal : direct en TS continu et demandes reçues)
npm test                 # calculs (aussi : npm run test:tv à la racine)
npm run test:parcours    # l'appli conduite à la télécommande dans un navigateur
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

Sans la clé de publication, l'`.apk` est signé d'une clé jetable : pour passer à
une version bâtie ailleurs, désinstaller l'ancienne. Pour publier, `gradle assembleRelease`
avec `KT_CLE_FICHIER`, `KT_CLE_NOM` et `KT_CLE_MOT_DE_PASSE` — une seule clé
pour toujours, gardée hors du dépôt.

## Télécommande

Flèches et OK partout ; **OK tenu** (ou Menu) ouvre les options de la chaîne.

- **Guide** : gauche → catégories → menu ; chaîne +/− saute une page ; avance et
  recul changent de jour ; un numéro ouvre la chaîne ; OK sur une émission à
  venir note un rappel.
- **Plein écran** : haut et bas changent de chaîne, droite revient à la chaîne
  d'avant, gauche ouvre la liste, OK ouvre la barre (depuis le début, revoir,
  favoris, langue, sous-titres, image).
- **Film** : gauche −10 s, droite +30 s (les appuis s'additionnent), OK pause.

## À savoir dans le code

- **Horaire** (`src/guide.js`) : demandé chaîne par chaîne
  (`get_simple_data_table`, sinon `get_short_epg`), pour celles à l'écran
  seulement, trois à la fois. Pas de fichier XMLTV à télécharger.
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
- **Vieilles télés** : Chromium 53 à 56. Pas de `grid`, de `gap`, d'`inset`, de
  `fetch` ni de `padStart` ; le JavaScript est traduit par esbuild, pas le CSS.
- **Démonstration** (`src/demo.js`) : chaînes, émissions et films inventés — ne
  jamais y mettre de vraies chaînes. Paysages : Poly Haven, CC0 (`alps_field`,
  `lakeside`, `snowy_field`, `rainforest_trail`). `dist/essai` est la même
  démonstration avec une télécommande à l'écran.
- Polices Barlow (OFL) et hls.js (Apache 2.0).

## Pas encore là

Listes M3U et horaire XMLTV, enregistrement, plusieurs chaînes à l'écran,
contrôle parental, entrée des accès par téléphone (code QR), anglais, Vega OS.
