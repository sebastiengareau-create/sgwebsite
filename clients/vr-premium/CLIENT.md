# Client : VR Premium

Garage d'entretien et de réparation de **véhicules récréatifs** (motorisés
et roulottes). Profil `vr-premium` dans `lib/client.js` ; sur Railway,
`NEXT_PUBLIC_CLIENT=vr-premium`, et son projet déploie la branche
`client/vr-premium` (voir « Appliquer une modification à un client » dans
`clients/README.md`).

## Ce que son profil change

- `typeVehicules: "vr"` — **catalogue de VR** (`lib/catalogueVr.js`,
  `lib/catalogueVehiculesVr.json`) au lieu du catalogue automobile :
  année → marque de VR → modèle → type (Classe A, B, C, roulotte, trailer,
  sellette…). Les modèles ne sont pas filtrés par année. La 4e liste
  s'appelle « Type / version ». L'image en tête des Bons montre un
  motorisé au lieu d'une auto (`public/bandeaux/bons-vr-*.webp`).
- `vehiculeObligatoire: true` — chaque bon porte sur un véhicule (pas
  d'option « Non précisé », premier véhicule du client présélectionné). Un
  nouveau véhicule peut être incomplet : une seule information suffit
  (marque, année, NIV, plaque…), le reste se complète plus tard (bouton
  « Modifier » du nouveau bon, ou fiche du client).
- `margePrixVente: 40` — à la création d'une pièce d'inventaire, le
  prix de vente est proposé pour une **marge de 40 %** sur la vente :
  coûtant ÷ 0,60 (ex. 10,00 $ → 16,67 $).
  Le champ reste modifiable ; une fois modifié à la main, le coûtant ne
  l'écrase plus.
- `vehiculesAVendre: true` — section **Véhicules à vendre** dans
  l'Inventaire (`/secretaire/inventaire/vehicules`, `lib/vehiculesAVendre.js`)
  pour les VR qui appartiennent au garage : fiche (VAV-001) avec coûtant
  d'achat et prix demandé.
  - Les **bons reliés** au VR (bouton sur sa fiche) sont des bons normaux au
    nom du client interne « Véhicules à vendre (interne) ». Leur facture est
    **sans taxes** et **payée d'office en augmentant le coûtant du VR** : la
    facture tombe à zéro, le profit prévu sur la vente du VR baisse d'autant.
  - La **vente** émet une facture de vente à part (VTE-001, avec TPS/TVQ) au
    client acheteur ; le coûtant (achat + bons) y est figé pour le profit
    réel, et le dossier du VR passe au client. Tous les bons doivent être
    facturés avant. Le gérant peut annuler la vente (le VR revient en stock).
  - Comptabilité : actif 1250 « Véhicules à vendre », revenu 4500 « Vente de
    véhicules », coût 5010 « Coût des véhicules vendus ». L'achat d'un VR se
    saisit dans les comptes à payer sur le poste « Achat de véhicule à vendre
    (actif) » (débite 1250).
  - **Alignement avec le grand livre** (sous les cartes de Véhicules à vendre) :
    coûtant des véhicules en stock comparé au solde du 1250, avec un bouton
    qui passe l'écart contre 3010 « Soldes d'ouverture » (sans effet sur le
    bénéfice). Pour les VR déjà à l'entreprise avant la comptabilité dans le
    logiciel (leur coûtant de fiche n'avait jamais été porté au 1250).
- `partstech: false` — **pas de PartsTech** (agrégateur de pièces
  automobiles, propre au modèle de base) : ni bouton « Chercher dans
  PartsTech » dans les commandes, ni section Paramètres → PartsTech.
- `quickbooks: false` — **pas de QuickBooks** : ni section Paramètres →
  QuickBooks (bouton « Connecter QuickBooks »), ni connexion possible
  (`/api/quickbooks/connect` et `callback` refusés). Les variables
  `QUICKBOOKS_*` de Railway peuvent rester, elles ne servent pas.
- `actionRapideInventaire: true` — dans la Vue d'ensemble, le menu
  **« Nouveau »** offre « Pièce » (l'ajouter à l'inventaire) au lieu de
  « Paie » (la paie reste accessible par le menu).
- `rechercheFournisseursInventaire: true` — sur la page **Inventaire**, un
  bouton « Rechercher chez nos fournisseurs » au-dessus des pièces, avec
  « Véhicules à vendre » et « Commandes de pièces » (pas au bout de la liste),
  ouvre la recherche sur les sites des fournisseurs (ceux de Paramètres →
  « Rechercher des pièces ») sans passer par une commande en brouillon. On n'y
  colle pas de résultat : pour l'ajouter, passer par une commande.
- `photosArrivee: true` — à la création d'un bon, **5 photos du véhicule à
  l'arrivée** (Coin 1 à 4, Dash), compressées fort (800 px, JPEG 0,5) pour
  prendre le moins d'espace possible. Gardées en haut du bon : un clic sur
  la photo du bandeau les montre ; jamais imprimées. Facultatives. Chaque photo se
  prend avec la caméra ou se choisit dans la photothèque ou les fichiers.
- `arretChronoNiveau4: true` — sur la **fiche d'un bon**, le **niveau 4**
  (et le développeur) peut arrêter le chrono en cours d'un employé sur une
  tâche : « Arrêter » à côté de son chrono, dans « Temps » de la tâche,
  avec confirmation. La fin est l'heure du clic, comme si
  l'employé l'avait arrêté à l'horodateur ; le temps se corrige ensuite au
  besoin (le crayon). Pas sur un bon facturé (`/api/entrees-temps/<id>/arreter`).
- `photoPiece: true` (maintenant par défaut, partout) — dans l'aperçu de
  l'Inventaire et sur la **fiche d'une pièce d'inventaire** (onglet
  Résumé), une **photo de référence** facultative, une seule par pièce, pour
  les pièces où c'est utile : « 📷 Prendre une photo » (caméra, photothèque
  ou fichiers), puis « Reprendre » ou « Retirer ». Le même encadré est en
  haut du formulaire **« Nouvelle pièce »** : la photo prise avant
  « Ajouter la pièce » est créée avec la pièce (champ `photo` de
  `POST /api/inventaire`). La photo remplace l'icône
  en haut de la fiche ; un clic l'ouvre en grand. Compressée (1024 px, JPEG
  0,6) et gardée dans la base (table `PhotoPiece`, à part pour ne pas
  alourdir les listes de pièces) ; jamais imprimée. Ajout, remplacement et
  retrait notés dans l'onglet Historique ; à la fusion d'un doublon, sa photo
  passe à la fiche gardée si celle-ci n'en a pas. Comme les autres photos,
  hors de la sauvegarde quotidienne par courriel (`lib/photoPiece.js`,
  `/api/inventaire/[id]/photo`).
- `piecesEnHautDuBon: true` (maintenant la valeur de tous) — sur le bon, les **pièces** en haut des
  tâches, à côté du hors inventaire, au téléphone aussi ; la tâche ne se
  choisit pas. Les pièces ajoutées sont rattachées à la première tâche
  du bon ; sur la facture (page imprimée et PDF), elles sont dans une
  section « Pièces » à part, après les tâches.
  Même présentation dans les **soumissions** : une section « Pièces de la
  soumission » au-dessus des tâches (formulaire), et « Pièces » avant les
  travaux sur la soumission imprimée ; les pièces sont enregistrées sur la
  première tâche.
- `materielAtelierParHeure: 1.5` — au bas de la facture, une ligne (le montant seul, sans les heures ni le taux)
  **« Fournitures d'atelier »** : heures de main-d'œuvre facturées × 1,50 $.
  Taxable, ajoutée au sous-total avant l'escompte, figée sur la facture
  (`totalMaterielAtelier`) et créditée au compte 4060 Autres revenus ; dans
  le rapport des ventes, comptée avec les autres revenus.
- `photosTachesCreation: true` — à la création d'un bon, un bouton 📷 sur
  chaque ligne de problème (plusieurs photos possibles, compressées comme
  les photos à l'arrivée) ; elles deviennent les photos de la tâche, comme
  celles prises ensuite sur le bon ou dans l'horodateur.
- `rechercheSousVehicule: false` — pas de « Chercher des pièces pour ce
  véhicule » sous le véhicule du bon ; la recherche reste sous les pièces
  (« Chercher chez les fournisseurs »).
- `photosTachesImprimees: false` — les photos des tâches **ne sont pas
  imprimées** sur le bon ni sur la facture ; elles restent sur le bon à
  l'écran (et ne sont jamais dans le PDF de la facture).
- `envoiPhotosCourriel: true` — dans « Client et facturation » du bon,
  **« Envoyer les photos »**, à côté de « Aviser », envoie par courriel au client les photos des tâches, en pièces
  jointes (`POST /api/bons/[id]/envoyer-photos`). Courriel du dossier
  proposé, modifiable. Le même bouton est offert sur le **bon pas encore
  facturé** (sauf facture comptoir et
  bon interne).
- `avertirBonNonFacture: true` — créer un bon pour un client qui a déjà un
  bon non facturé (en attente, planifié ou en cours) affiche un
  avertissement avec les numéros des bons : « Créer quand même un nouveau
  bon ? ». Vérifié par le serveur pour chaque façon de créer un bon :
  nouveau bon (dès le choix du client, puis à la création), rendez-vous du
  calendrier transformé en bon, soumission acceptée (`lib/bonsNonFactures.js`,
  `trouverBonsNonFactures` dans `lib/bons.js`). Cherche aussi dans les
  **dossiers semblables** (même nom, téléphone ou courriel) : un rendez-vous
  transformé en bon sans client du dossier crée un nouveau dossier, et le bon
  y reste — le message dit alors « au dossier C-… ». Au nouveau bon,
  continuer garde un rappel ⚠️ avec lien vers ces bons.
- `noteInterneBon: true` — sur le bon, une section **« Note interne »**
  entre les pièces et les tâches (au bas du bon tant qu'elle est vide) :
  texte libre pour l'équipe
  (`noteInterne` du bon, enregistré avec le bouton « Enregistrer »), consulté
  à l'écran seulement — jamais imprimé, ni sur la facture ou son PDF.
- `coutantPiecesBon: true` — sur le bon, chaque **pièce d'inventaire**
  affiche son **coûtant** sur sa ligne (« à 16,67 $ · coûtant 10,00 $ »),
  à l'écran seulement et pour qui peut modifier le bon : jamais sur la
  facture ni le bon imprimé. Coûtant figé à la sortie du stock ; pour une
  pièce en B/O (pas encore sortie), celui de la fiche de la pièce. Les
  pièces hors inventaire montraient déjà le leur. Propre à VR Premium (pas
  dans la démo Premium).
- `cartesSansImage: true` — dans **Bons de commande** et **Soumissions**, les
  cartes du tableau n'ont **pas la petite image du travail** : le numéro sur
  une étiquette bleue, comme à l'horodateur (« Bon 2026-114 »), puis le nom du client et la description du travail en évidence.
  Propre à VR Premium (pas dans la démo Premium).
- `voyantPoinconsActifs: true` — Vue d'ensemble : dans le tableau de bord, le
  voyant « Pièces » (à commander) est remplacé par **« Poinçons actifs »**, le
  nombre d'employés au chrono. Un clic les montre dans l'aperçu à côté : nom,
  bon ou tâche interne, temps écoulé. Les pièces à commander restent dans la
  liste « À prévoir ». Propre à VR Premium.
- `stockNegatifBons: true` — sur le bon, une pièce (ou un kit) **s'ajoute
  même si l'inventaire est à 0 ou insuffisant** : pas de refus ni de
  proposition de commande en B/O, le stock de la pièce **tombe en négatif**
  (ex. −2), avec le mouvement au journal comme d'habitude. Toutes les pièces
  actives sont offertes dans la recherche, avec leur stock affiché. À la
  réception suivante, le stock remonte ; le coût moyen ne tient compte que
  des pièces reçues (les pièces manquantes sont déjà sorties).
- `soumissionFacturerDirect: true` — dans **Soumissions**, un bouton
  **« Facturer »** bien visible sur chaque soumission en attente, sans
  attendre que le client l'approuve en ligne, au lieu de « Accepter → créer le
  bon » : la facture
  reprend **exactement ce qui a été entré** — heures estimées × taux horaire,
  pièces estimées à leur prix, plus TPS/TVQ (même total que l'estimé de la
  liste), sans fournitures d'atelier ni escompte
  (`POST /api/soumissions/[id]/facturer`). Un bon déjà terminé porte la
  facture : une tâche par tâche de la soumission (ligne fixe main-d'œuvre,
  compte 4000) puis une par pièce (ligne fixe, compte 4010) — pas de poinçon
  ni de sortie d'inventaire. La soumission passe à « Facturée ».
  Sur le bon, la facture imprimée et le PDF, ces pièces sont regroupées dans
  une section « Pièces » **au début, avant les tâches**, comme sur la
  soumission (`lib/piecesSoumission.js`).
- `soumissionTransfererBon: true` — sous « Facturer », un bouton
  **« Transférer en bon de commande »** sur chaque soumission en attente :
  la soumission devient un vrai bon à suivre (comme « Accepter et créer le
  bon » du modèle de base, `POST /api/soumissions/[id]/accepter`) — les
  descriptions des tâches sont reprises, le temps se poinçonne sur le bon,
  les pièces de l'inventaire passent sur leur tâche au prix de la soumission
  et sortent du stock, les dépôts suivent le bon. La soumission passe
  « Transformée en bon de commande » ; « ↩ Remettre en attente » défait le
  transfert tant que le bon est vide.
- `soumissionCoutMainOeuvre: true` — une soumission facturée a un **coût de
  main-d'œuvre** : heures estimées × « Coûtant horaire des mécaniciens »
  (Paramètres, 95 $/h chez VR Premium), ex. 3 h → 285 $. Figé sur la tâche à
  la facturation (`Probleme.coutMainOeuvreFixe`) et compté dans la
  **Rentabilité de cette facture** (fiche du bon, gérant) — sans poinçon,
  ce coût serait à 0 $. Pas d'écriture au grand livre : les salaires y
  passent déjà par la paie.
  Les quantités sont reprises telles qu'entrées : une pièce à 0 (ou laissée
  vide) et une tâche à 0 h facturent 0.
  Une soumission acceptée avant ce réglage (ex. SOU-001) a un bouton
  **« ↩ Remettre en attente »** (pour tous les clients) : son bon est supprimé
  s'il est encore vide ; refusé s'il a déjà du temps, des pièces ou une
  facture en vigueur. Une soumission facturée dont la facture a été
  **annulée** revient aussi en attente : le bon et la facture annulée restent
  comme historique (seulement détachés), et la soumission peut être
  refacturée.
- `rentabiliteBonEtSoumission: true` — le tableau de rentabilité de la
  facture (gérant et niveau 4) s'affiche aussi sous le total estimé d'un bon
  pas encore facturé (**Rentabilité bon**) et sous le total d'une soumission
  (**Rentabilité soumission** : coûtant des pièces choisies dans
  l'inventaire + heures estimées × « Coûtant horaire des mécaniciens »).
  Une pièce estimée en texte libre n'a pas de coûtant : elle compte à 0 $,
  signalé par une note sous le tableau
  (`app/components/TableauRentabilite.js`).
- `signatureFacture: true` — au bas des factures (facture d'un bon,
  facture de vente d'un véhicule, PDF envoyé par courriel), une ligne
  **« Signature : ______ »** pour signer, au lieu de la mention « VR
  Premium — document généré le … » (`app/components/PiedFacture.js`).
  La même ligne est au bas du **bon de travail** imprimé
  (« 🖨️ Imprimer bon de travail »). C'est maintenant aussi le comportement
  du modèle de base.
- `numeroPieceFacture: true` — sur la facture du bon (page imprimée et PDF
  envoyé par courriel), chaque ligne de pièce montre le **numéro de la
  pièce** devant son nom : « ABC-123 — Filtre à huile »
  (`lib/numeroPieceFacture.js`). Vaut aussi pour les pièces d'une soumission
  facturée choisies dans l'inventaire ; une pièce entrée en texte libre
  (sans fiche) garde son nom seul.
- `depotsTravauxEnCours: true` — Vue d'ensemble : une carte **« Travaux en
  cours »** sous les quatre chiffres, dans les trois vues
  (`app/gerant/CarteTravaux.js`, `resumeTravaux` dans
  `lib/ensembleVisuel.js`). Elle montre les bons **en attente** et **en
  cours** (un clic les ouvre), leur valeur à ce jour (avant taxes, sans les
  bons internes) et le total des **dépôts reçus** sur ceux-ci (dépôts du bon
  ou de la soumission qui l'a créé, pas encore appliqués à une facture), avec
  les clients qui les ont faits. **Demandée par VR Premium : ne pas la réduire
  ni la déplacer plus bas dans la page.**
- `grillesInspection: ["sommaire-mecanique", "sommaire-maison"]` et
  `libellesEtatsInspection` — sa feuille papier **Inspection sommaire** en
  inspection numérique : « Aspect mécanique » (9 sections, 45 points) et
  « Aspect maison » (11 sections, 46 points, avec sa mention sur la
  thermographie infrarouge au bas du rapport), en tête des grilles offertes
  (`GRILLES_PROFIL`, `lib/grillesInspection.js` ; modifiables dans
  Paramètres → Grilles d'inspection). États nommés comme sur la feuille :
  **Bon, À prévoir, Majeur, N/A**. Pneus et freins en %, batteries en V.
  Sur le bon, « 📋 Inspection sommaire — … » sous « Ajouter une tâche… » en
  fait une tâche que le mécanicien ouvre de son horodateur, avec son chrono.
- `images` — logo et icônes dans `public/clients/vr-premium/`, et
  `connexion.jpg` : la photo de leur atelier derrière la page de connexion
  (cadrée par `positionConnexion`).

- `secteurMarque: "premium"` — la marque du logiciel en **déclinaison
  Premium** : logo kontrolshop métal or (`public/marque/kontrolshop-metal-premium.png`)
  dans Paramètres → À propos, aiguille et badge « PREMIUM » or dans la
  signature au bas de la page de connexion. Le logo de VR Premium reste en
  vedette partout ailleurs.

## Historique

- Novembre 2026 : la **sauvegarde automatique** par courriel ne partait plus
  après le premier jour : avec les photos des bons (gardées dans la base),
  le fichier dépassait probablement la limite de 40 Mo de Resend, et l'échec
  restait muet. Correction pour tous les clients : le courriel quotidien
  contient toutes les données **sauf les photos** (tables `Photo` et
  `PhotoArrivee`), compressé (`.json.gz`, que la restauration accepte tel
  quel) ; le téléchargement manuel garde les photos. Une restauration sans
  photos laisse les photos en place. Avertissement par courriel si le fichier
  reste trop gros ; résultat du dernier envoi et bouton « Envoyer la
  sauvegarde maintenant » sur la page Sauvegarde.

- Novembre 2026 : **pièces hors inventaire** sur le bon (demandées par VR
  Premium, offertes à tous les clients — pas un réglage) : bouton « + Pièce
  hors inventaire » dans la section « Pièces » du bon (description,
  quantité, coûtant, vendant ; vendant proposé à 40 % de marge). Ligne fixe
  au compte 4010, sans fiche ni mouvement de stock ; à la facture, le coûtant
  va au 5000 contre le 1200. L'achat se saisit dans les comptes à payer sur
  le poste « Pièces achetées pour un bon (actif) » (débite 1200), montant
  avant taxes = coûtant entré sur le bon (`lib/piecesSoumission.js`).

- Jusqu'en septembre 2026, VR Premium avait sa propre branche
  `client-vr-premium`. Ses différences sont devenues ce profil ; elle roule
  maintenant `main`.
- Sa base a été créée avant les migrations versionnées : elle a en plus la
  migration `0_init_vr_premium` (table `Vehicule` d'origine), et sa version
  de `20260926120000_dossier_vehicule` convertissait cette table au lieu de
  la créer. Ces deux migrations sont déjà appliquées sur sa base, et
  `prisma migrate deploy` ne revient jamais dessus : le schéma est
  identique à celui de `main`, rien de spécial à faire.
