# Clients

Un seul code, sur la branche **`main`** — le modèle de base, neutre. Chaque
client est une **installation séparée** (son projet Railway, sa base de
données, ses secrets) qui roule ce même code, avec son **profil** choisi par
la variable Railway `NEXT_PUBLIC_CLIENT`.

| Client | `NEXT_PUBLIC_CLIENT` | Branche déployée | Fiche |
|---|---|---|---|
| Modèle de base (démo, nouvelles ventes) | *(vide)* ou `template` | `client/template` | — |
| VR Premium | `vr-premium` | `client/vr-premium` | [vr-premium/CLIENT.md](vr-premium/CLIENT.md) |
| kontrolshop (notre propre gestion) | `kontrolshop` | `client/kontrolshop` | [kontrolshop/CLIENT.md](kontrolshop/CLIENT.md) |
| Peter Geneus (Immobilier) | `peter-geneus` | `client/peter-geneus` | [peter-geneus/CLIENT.md](peter-geneus/CLIENT.md) |
| Démo Premium | `demo-premium` | `client/template` | — |
| Démo Ferme | `demo-ferme` | `client/template` | — |
| Démo Copropriété | `demo-copropriete` | `client/template` | — |
| Démo Immobilier | `demo-immobilier` | `client/template` | — |

**kontrolshop tv** (lecteur IPTV pour Fire TV et télés intelligentes) n'est pas
une déclinaison de ce code : c'est une appli à part, dans `tv/`
([tv/README.md](../tv/README.md)).

## Démos des 5 déclinaisons (vente)

Les démos vivent toutes dans le **projet Railway du modèle de base** : un
service par déclinaison, tous sur la branche `client/template` (appliquer à
`template` met donc les 5 à jour d'un coup), chacun avec **sa propre base**
(un seul service Postgres avec une base par démo suffit).

| Service | `NEXT_PUBLIC_CLIENT` | Au premier démarrage |
|---|---|---|
| Garage | `template` | atelier de démonstration dans Administrateur |
| Premium | `demo-premium` | réglages de VR Premium (`PREMIUM`, `lib/client.js`), atelier de démonstration en VR (roulottes et motorisés, travaux, pièces et fournisseurs de VR) |
| Ferme | `demo-ferme` | module Élevage actif avec l'option « Relié à la comptabilité », sections du garage retirées pour tous (`sectionsRetirees`), arrivée sur `/elevage` |
| Copropriété | `demo-copropriete` | module Copropriété actif avec l'option « Reliée à la comptabilité », sections du garage retirées pour tous (`sectionsRetirees`), arrivée sur `/copropriete` |
| Immobilier | `demo-immobilier` | module Immobilier actif avec l'option « Relié à la comptabilité », sections du garage retirées pour tous (`sectionsRetirees`), arrivée sur `/immobilier` |

- **Ajouter un service** : Railway → projet du modèle de base → *New* →
  *GitHub Repo* (même dépôt), branche `client/template`, variables
  `NEXT_PUBLIC_CLIENT`, `DATABASE_URL` (sa base à lui), `SESSION_SECRET`,
  et une adresse (domaine). `APP_URL`, si on la met, doit être l'adresse
  de **ce** service (jamais copiée d'un autre) : elle sert aux liens des
  courriels automatiques ; sans elle, le domaine public que Railway donne au
  service (`RAILWAY_PUBLIC_DOMAIN`). Les liens des portails (locataire,
  copropriétaire, client) affichés, copiés ou envoyés depuis l'appli
  suivent l'adresse par laquelle on l'utilise (`adresseDeLaRequete`,
  `lib/adressePublique.js`).
- **Courriels d'une démo** : variables `RESEND_API_KEY` (clé du compte
  Resend où kontrolshop.com est vérifié — la même que kontrolshop, ou une
  clé à part, accès d'envoi seulement pour ce domaine, à retirer d'un coup)
  et `RESEND_FROM_EMAIL`, une adresse en `@kontrolshop.com` (ex.
  `demo-ferme@kontrolshop.com` ; le domaine vérifié couvre toutes ses
  adresses, sans boîte à créer). Sans elle, l'envoi part de
  `onboarding@resend.dev`, qui n'écrit qu'au titulaire du compte Resend. Le
  nom affiché est celui de l'entreprise de la démo ; la réponse aux
  documents (factures, soumissions…) va au courriel de ses informations de
  l'entreprise. Un vrai client garde plutôt son propre domaine, vérifié
  chez Resend.
- **Adresse web en kontrolshop.com** (facultatif) : *Settings* → *Public
  Networking* → *Custom Domain* (ex. `demo-ferme.kontrolshop.com`),
  l'enregistrement DNS que Railway indique ajouté chez l'hébergeur DNS de
  kontrolshop.com — sans toucher à ceux de Resend (`send`,
  `resend._domainkey`…) —, puis `APP_URL` réglée sur cette adresse une fois
  le domaine vérifié. L'adresse Railway reste valide en parallèle.
- **Modules de départ** : réglage `reglagesDemarrage` du profil, inscrit dans
  la base au démarrage seulement s'il n'y est pas encore
  (`lib/reglagesDemarrage.js`) — ce que l'Administrateur change ensuite
  reste. Les données de démonstration se chargent ensuite dans
  Administrateur (atelier, troupeau, copropriété, parc locatif).
- **Mise en veille** (*Serverless* dans les réglages du service) : une démo
  inactive ne coûte presque rien ; le premier chargement prend quelques
  secondes.
- Logos : `public/clients/demo-<déclinaison>/logo.png`, le logo métal de la
  déclinaison (`public/marque/`).

## Appliquer une modification à un client

Fusionner dans `main` **n'applique rien aux clients**. Chaque projet Railway
déploie sa propre branche `client/<id>`, qui suit `main` avec du retard :
on décide quand et à qui une modification s'applique.

- **Voir ce qui attend** pour un client : comparer sa branche à `main` sur
  GitHub — `…/compare/client/vr-premium...main`.
- **Appliquer** : GitHub → Actions → « Appliquer aux clients » → Run
  workflow, avec le ou les clients (`vr-premium`, `template`, `tous`). Ou
  demander à Claude : « applique à VR Premium ».
- **Vérifiée d'abord** : l'action fait rouler les tests (ci-dessous) sur la
  version demandée ; si un seul échoue, rien n'est appliqué. Une version
  déjà vérifiée ne l'est pas deux fois.
- **Version** : vide = tout ce qui est dans `main`. Pour n'appliquer que
  jusqu'à une modification précise, donner son numéro de commit — les
  modifications s'appliquent dans l'ordre, on ne peut pas en sauter une.
- **Revenir en arrière** sur un client : bouton *Redeploy* d'un déploiement
  précédent dans Railway. La branche `client/<id>` ne recule jamais.
- Les migrations de base de données s'appliquent au client quand sa branche
  avance (au démarrage de son déploiement).

## Tests automatiques

À chaque modification envoyée sur GitHub (`.github/workflows/tests.yml`,
onglet Actions → « Tests ») :

- **Calculs** : toutes les séries `test:*` de `package.json` (une nouvelle
  série y est prise toute seule).
- **Appli**, pour chaque profil de `lib/client.js` : construction, base de
  données neuve (migrations et `prisma/seed.js`), puis les pages ouvertes
  pour vrai comme le gérant, la secrétaire, le mécanicien et le développeur
  (`scripts/tester-parcours.mjs`) — réglages de départ, aucune section
  permise, modules inactifs, puis tous les modules actifs en suivant les
  liens. Une page qui plante, introuvable, qui tourne en rond ou qui renvoie
  à la connexion fait échouer le test.

Sur un ordinateur : `npm run test:parcours`, l'appli en marche (`next
start`), avec une base locale seulement. Nouveau profil : l'ajouter à
`profils` dans `tests.yml`.

## Où vit ce qui distingue un client

- **Comportement** (type de véhicules, règles…) : son profil dans
  `lib/client.js`. Le code lit le profil ; il n'y a jamais de copie du code
  propre à un client.
- **Logos et icônes** : `public/clients/<id>/` (listés dans `images` du
  profil). Les images absentes viennent de `public/`. `logo-sombre.png`
  (facultatif) : logo transparent pour le thème sombre ; `logo.png` sert
  au thème clair et aux documents.
- **Nom, adresse, téléphone…** : dans l'appli (Administrateur →
  Informations de l'entreprise), donc dans la base du client.
- **Modules** (Administrateur → Modules) : sections entières activées ou non
  dans l'appli de chaque installation, sans changer le profil — ex. Paie
  (paie de démonstration à charger ou retirer dans Administrateur : employés
  fictifs, heures, lots comptabilisés et un lot en brouillon, `lib/paieDemo.js` ;
  **page Paie** (`app/gerant/paie`, données : `lib/tableauPaie.js`, règles :
  `lib/paieVisuel.js`, vérifiées par `npm run test:comptabilite`) : en tête,
  le coffre ouvert et une enveloppe par employé (`BandeauPaie.js` ; la photo
  d'un motorisé dans le coffre pour la déclinaison VR), étampe « À calculer »,
  « À vérifier », « Prête » ou « Payée », et le bouton du moment : calculer,
  vérifier, traiter, imprimer les talons. Trois vues : **cette paie** (à
  vérifier d'abord, où va le salaire : net, impôts, cotisations, REER et
  assurance), **toutes les paies** (mois par mois, coût total avec la part
  d'employeur), **l'année** de chacun (T4 et RL-1, « Imprimer son année » :
  `cumulatifs?par=versement&employe=`). La **prochaine paie** se propose
  seule (même rythme que la dernière, ou la période de feuilles de temps
  approuvée : `lib/preparationPaie.js`) et reprend les primes des feuilles de
  temps de ces dates ; des vacances se paient à part. À côté, la paie de
  quelqu'un (`ApercuPaie.js`) : ce qui est à régler d'un clic (taux absent de
  la fiche, heures changées depuis le calcul, vacances dépassées), ses gains
  modifiables tant qu'elle n'est pas traitée, ses retenues, ce que tu paies
  en plus, ses vacances ; ensuite son mode de paiement, son talon et sa
  correction (annulée, puis refaite pour les mêmes dates). **Traiter la
  paie** (`BoitesPaie.js`) montre ce qui est à savoir et note virement ou
  chèque pour tout le monde d'un coup. **Journal**, **T4 et RL-1** et
  **Relevés d'emploi** ont les mêmes tuiles (`PagePaie.js`). **À revoir** : une paie versée dont
  la feuille de temps a changé depuis (voir « Le signe de la paie » aux
  feuilles de temps). **L'œil** cache tous les montants à
  l'écran, et l'appareil s'en souvient. Adresses : `?lot=`, `?lot=&paie=`,
  `?nouveau=1&debut=&fin=`, `?vue=toutes`, `?vue=annee&annee=` (les anciennes,
  `/gerant/paie/nouveau` et `/gerant/paie/lots/ID`, y mènent) ;
  **talon de paie** (`app/gerant/paie/TalonPaie.js`, un par paie ou tous
  ceux d'un lot, un par page) : en-tête de l'entreprise et période,
  l'employé avec son **taux horaire** ou son **salaire fixe** (par paie, et
  par année s'il correspond encore à la fiche), brut, retenues et net en
  chiffres, gains détaillés — heures × taux, heures supplémentaires à taux
  et demi, fériés, boni —, retenues de la paie et de l'année, cumulatifs ;
  taux et salaire fixe retrouvés des montants de la paie
  (`remunerationPaie`, `lib/talonPaie.js`, vérifié par `npm run test:paie`),
  donc exacts pour toute paie, même ancienne ;
  fin d'année dans Paie → T4 et RL-1 (`/gerant/paie/fin-annee`) : déclaration T4
  en XML pour le Transfert de fichiers par Internet de l'ARC, validée selon le
  schéma 1-27-1 (`lib/finAnnee.js`), copies T4 des employés en PDF
  (`lib/pdfT4.js`) ; le RL-1 XML attend la certification de kontrolshop par
  Revenu Québec (`lib/rl1.js`) — d'ici là, sommaire à recopier dans Mon
  dossier ; vacances selon l'ancienneté : 6 % dès l'année de référence (1er
  mai au 30 avril) où l'employé atteint 3 ans, d'après sa date d'embauche, le
  taux de la fiche restant un minimum (`lib/vacances.js`, signalé dans la
  vérification du lot) ; relevés d'emploi préparés à partir des paies, fichier .BLK pour
  RE Web (`lib/releveEmploi.js`, `/gerant/paie/releves-emploi`) et copie de
  travail en PDF pour les dossiers (`lib/pdfReleveEmploi.js`)),
  **Jobs en déplacement** (`/gerant/jobs-deplacement`,
  `lib/deplacementsVisuel.js`, vérifié par `npm run test:garage`) : en tête, un
  panneau de route par bon en cours (le client, la ville, qui y va) ; quatre
  cartes (pas encore partis, en déplacement, terminés, joignables par
  notification) ; les envois en cours ou fermés, ou la **carte** des positions ;
  à côté, l'envoi choisi et ses étapes — aviser, voir le trajet, annuler — ou
  « Envoyer un bon » (le bon, puis à qui). L'employé les reçoit dans **Mes
  tâches** (`/mes-taches`), faite pour le téléphone : une carte par job, avec
  Itinéraire, Appeler et Le bon, et un seul gros bouton selon où il en est (Je
  pars, Je suis arrivé, C'est terminé),
  **Productivité par employés** (la journée de
  l'équipe et la rentabilité de chacun, actif par défaut,
  `lib/productivite.js` ; `/gerant/rapports`, données
  `lib/tableauProductivite.js`, règles et textes
  `lib/productiviteVisuel.js`, vérifiés par `npm run test:garage`) : en
  tête, un coffret de feutre où pendent les **chronomètres** de l'équipe
  (`BandeauProductivite.js` : cinq au plus, trois quand la place manque,
  pas d'image au téléphone), le nom de chacun sur sa plaque ; le cadran se
  remplit de ce qu'il a poinçonné (vert : sur les bons, gris : à
  l'interne), la trotteuse tourne tant qu'il travaille, un clic ouvre sa
  journée ; grand bouton du moment (corriger les poinçons oubliés, sinon
  en ajouter un à l'interne). Quatre chiffres et leur semaine (revenu,
  coût, marge, présence : bons et tâches internes ÷ heures du jour, verte
  dès 90 %, ambre dès 75 %, rouge en dessous), un clic range la liste.
  Le jour d'avant, d'après, un calendrier, et l'œil qui cache les montants
  (l'appareil s'en souvient). Trois vues : **Journée** (chacun heure par
  heure, à vérifier, au travail, a travaillé, sans poinçon — **une
  couleur par bon**, la même chez tout le monde, une nuance par tâche du
  même bon, une couleur rayée par tâche interne : `colorerJour`,
  `COULEURS_TRAVAUX`), **Par bon**
  (qui a travaillé sur quoi, puis les tâches internes) et **Rentabilité**
  (gérant). À côté, l'aperçu (`ApercuJour.js`) : la part poinçonnée de ses
  heures, revenu, coût et marge, chaque poinçon avec son bon ; on y ajoute
  ou ajuste un poinçon interne (`BoitesProductivite.js`, le plus long
  moment sans poinçon est proposé) et on y change ses heures du jour.
  La journée en cours ne compte que jusqu'à maintenant, et un poinçon
  resté ouvert un autre jour compte jusqu'à la fermeture en attendant
  d'être corrigé. **Poinçons oubliés** (plus de 10 h, ou sur deux jours,
  des 7 derniers jours — et tous ceux encore ouverts ;
  `lib/poinconsOublies.js`, vérifié par `npm run test:garage`) : l'heure
  de fermeture, une autre heure, ou « C'est correct » pour le garder tel
  quel (longue job, soirée de travail ; un poinçon encore ouvert,
  jusqu'au soir) — dans tous les cas il est accepté (`accepteDebut`,
  `accepteFin`, qui et quand ; « Vérifié » sous le poinçon) et ne revient
  plus, sauf s'il est allongé ensuite. Seuls l'identifiant, le nom, le
  rôle et la photo des employés vont à la page — jamais leur salaire ni
  leur date de naissance. **Rentabilité par employé**
  `/gerant/rapports/rentabilite` (gérant ; `lib/rentabiliteVisuel.js`,
  vérifié par `npm run test:garage`) : le même coffret, où chaque cadran
  montre ce qu'il reste du revenu une fois le temps payé (l'aiguille
  recule, en rouge, à perte) ; quatre chiffres au fil de la période
  (revenu, coût, marge, rentabilité : rentable dès 20 %, juste de 0 à
  20 %, à perte sous 0 %) ; périodes courantes (cette semaine, ce
  mois-ci, le mois passé, ce trimestre, cette année — `periodesRapides`),
  du … au …, ou la même sorte avant et après (`periodeVoisine`), en
  journées du Québec ; chacun avec son revenu et son coût en barres, la
  meilleure marge d'abord, et à côté (`ApercuRentabilite.js`) ses heures
  (sur les bons, à l'interne, pas poinçonnées), celles au taux client d'un
  bon pas encore facturé, et le détail jour par jour, semaine par semaine
  ou mois par mois (`tranchesPeriode`) ; un jour mène à sa journée), **Élevage** (troupeau de bœuf wagyu, découpe et vente
  de viande, registre de soins avec délai de retrait, saillies, vêlages et lignée
  avec alerte de consanguinité, courbe de poids et gain visé, date d'abattage prévue selon le poids visé, boucle ATQ validée, déplacements et
  registre à déclarer à Attestra, anciennement Agri-Traçabilité Québec (`lib/registreElevage.js`),
  étiquettes à code QR
  des paquets et page publique de traçabilité `/tracabilite/<lot>`,
  `lib/elevage.js` ; Troupeau avec la **ferme illustrée** en tête
  (`app/components/FermeIllustree.js`, `lib/elevageVisuel.js` : grange
  rouge à comble brisé, silo, clôture, collines et balles rondes selon la
  saison, chaque bête au troupeau dessinée selon sa catégorie — veau à côté
  de sa mère, boucle jaune ATQ —, pastille si elle est en délai de retrait,
  au poids d'abattage ou gestante, un clic ouvre sa fiche ; ciel selon
  l'heure, salutation, prochain vêlage, paquets en stock et ventes du mois,
  conseil du mois de l'éleveur, vérifié par `npm run test:elevage`), tuiles
  vives et couleurs vertes de la marque Ferme (`BandeauFerme.js`) ;
  **lien avec la comptabilité** (`/elevage/comptabilite`,
  `lib/elevageCompta.js`, moteur commun `lib/lienCompta.js`) : option du
  forfait comme celle de l'Immobilier (`module_elevage_comptabilite`, active
  dans la démo Ferme, réglage `elevage_comptabilite`) — achats de bêtes
  (facture du vendeur, la provenance), frais des bêtes (facture du
  fournisseur inscrit aux frais, au poste de sa catégorie, « déjà payée » au
  besoin) et frais d'abattage (facture de l'abattoir) aux comptes à payer
  (`Depense.origine` `ELEVAGE_ACHAT` / `ELEVAGE_FRAIS` / `ELEVAGE_ABATTAGE`,
  modifiées seulement dans l'Élevage), postes « Élevage — … » ; ventes de
  viande et ventes sur pied au compte de banque choisi, aux comptes « Ventes
  de viande » et « Ventes d'animaux » ; montants avant taxes (viande, animaux
  et aliments du bétail détaxés) ;
  troupeau de démonstration à charger ou retirer dans
  Administrateur, `lib/elevageDemo.js`), qui cohabite avec l'Inventaire ou le remplace
  (décocher « Inventaire » dans Paramètres → Rôles et accès).
  **Pointage de quart et feuilles de temps** (inactif par défaut,
  `lib/quarts.js`) : l'employé pointe arrivée, dîner, pause et départ à
  l'horodateur — le temps de présence, distinct du temps par tâche ; feuilles
  de temps par période (`/gerant/feuilles-temps`, accès « Employés ») avec
  heures supplémentaires à la semaine, efficacité (présence comparée au temps
  sur les bons), anomalies, corrections consignées, verrouillage et export
  CSV / Excel, et **rapport de temps pour la paie en PDF** (« PDF sommaire »
  et « PDF détaillé » du menu « Rapport », `/api/feuilles-temps/pdf`, `lib/pdfFeuillesTemps.js`) :
  période, approuvée ou non, règles de calcul, sommaire de l'équipe — heures
  à payer (fériés compris, comme à l'écran), dont les régulières,
  supplémentaires et fériés, et prime de chaque employé, et
  le total de l'équipe —, puis le détail de chaque employé (jours, quarts
  payés, présence, dîner, pauses, anomalies, semaines) avec son total, et
  les lignes de signature — le sommaire s'arrête au total de l'équipe
  (`?vue=sommaire`), et la feuille d'une seule personne, qu'elle peut signer
  (« Sa feuille en PDF », `?employe=<id>`) ; à imprimer ou enregistrer, ou « Envoyer » :
  envoyé en pièce jointe au courriel entré (cinq au plus, sommaire ou
  détaillé, message facultatif, dernier courriel retenu sur l'appareil ;
  POST `/api/feuilles-temps/pdf`, exige l'envoi de courriel configuré). **Règles de calcul** (arrondi, arrivée avant l'ouverture,
  dîner payé) : dîner non payé, la **durée du dîner** réglée (30 min par
  défaut, réglage `quart_diner_minutes` ; « seulement le dîner pointé » = 0)
  est retranchée chaque jour de plus de 5 heures des employés à l'heure,
  même s'ils ne pointent que l'arrivée et le départ — un dîner pointé plus
  long est déduit en entier, et le temps entre deux quarts du même jour
  compte comme dîner pris (`dinerDeduit`, `lib/quartsCalculs.js`, vérifié
  par `npm run test:quarts`). Pointage **ajouté à la main** (« Pointage » de la
  barre de la période — employé, date, type, début et fin — ou « Ajouter »
  sous un jour), corrigé ou supprimé dans la fenêtre de l'appli, la raison
  toujours demandée (« Supprimer » dans la fenêtre de correction).
  **Employé à 0 h retiré du calcul** (« Retirer du calcul » dans sa feuille,
  sans heure ni prime, période ouverte ; `PeriodeTemps.retires`,
  `feuilleVide` et `estRetiree`, `lib/quartsCalculs.js`, vérifié par
  `npm run test:quarts`) : il ne paraît plus dans la période, son
  approbation, les PDF ni les exports ; ses pointages restent. Il revient
  tout seul dès qu'il a des heures, une prime ou un autre poinçon, ou avec
  « Remettre » au bas de la liste — tout au journal.
  **Temps payé ajusté** (« Ajuster le temps payé » sur un quart terminé) :
  payé de … à …, à la minute près, sans toucher au pointage
  (`Quart.payeDebut`, `payeFin`, `payeAjustePar` ; PATCH `/api/quarts/<id>`
  avec `paye`) — ni arrondi ni calage sur l'ouverture, le dîner déduit comme
  d'habitude, raison obligatoire au journal, « Revenir au calcul » ;
  « Dernier travail fini à 15 h 30, payé 0 h 30 après » avec « Payer
  jusqu'à 15 h 30 » dès 10 minutes d'écart (`payeApresTaches`,
  `lib/quartsCalculs.js`, vérifié par `npm run test:quarts`) ; corriger le
  pointage annule l'ajustement ; repris par la paie, les exports et le PDF
  (« ajusté »). La page (`app/gerant/feuilles-temps`, `lib/quartsVisuel.js`,
  vérifié par `npm run test:garage`) : en tête, les feuilles de l'équipe sur
  un bureau (`BandeauFeuilles.js` ; un motorisé miniature pour la déclinaison
  VR) — nom, heures à payer, ses jours en petits carrés, étampe « À corriger »,
  « À vérifier », « Prête » ou « Approuvée » —, un clic ouvre la sienne ; un
  grand bouton selon la situation : corriger, puis approuver, puis « Faire la
  paie » (`/gerant/paie?nouveau=1&debut=&fin=`, avec l'accès « Paie »).
  **Le signe de la paie** (`lib/paieDesFeuilles.js`, `SignePaie.js`, module
  Paie actif) : « Paie faite le 15 janvier, PAIE-0007 » en vert, « Paie en
  préparation » en bleu ; « Faire la paie » devient « Voir la paie », les
  feuilles approuvées sont étampées « Payée », et rouvrir la période prévient
  que sa paie est déjà faite. En orange, sur les deux pages : quelqu'un qui
  n'est pas dans la paie, une paie annulée à refaire, et des heures ou une
  prime corrigées **après** la paie (« 1 h 30 de plus que sa paie ») — changer
  les règles de calcul ne signale rien. « Corriger sa paie » (annulée puis
  refaite) ou « C'est réglé » (POST `/api/paie/<id>/ecart`, au journal : ne
  revient que si les heures changent encore). Avis dans la cloche (type
  `PAIE_A_REVOIR`), un seul par paie, jamais à qui a fait la correction. Sans
  l'accès « Paie », le signe se voit sans montant ni lien. Limite : une
  journée sans pointage, payée par les tâches et modifiée depuis un bon,
  n'est pas signalée. Trois
  vues : **par jour**, à l'ouverture (un tableau, totaux par semaine et pour
  l'équipe), **par personne** (à corriger d'abord, la raison en rouge),
  **corrections**
  (qui a changé quoi, et pourquoi). À côté, la feuille choisie
  (`ApercuFeuille.js`) : une sortie ou un dîner sans fin réglé d'un clic (mêmes
  heures proposées qu'aux Employés), **« C'est correct »** pour une journée à
  vérifier sans rien changer (POST `/api/feuilles-temps/accepter`, consigné au
  journal ; l'avis revient si la journée change ensuite), heures régulières, en
  plus et de congé férié — le **congé férié compte dans les heures à payer**
  montrées, le calcul de la paie reste le même —, prime, puis chaque jour en
  **chronologie** (travail vert, dîner ambre, pause bleue, sortie oubliée en
  rouge). Au téléphone : pas d'image, les feuilles à corriger d'abord, le
  reste derrière « … ». Actif, la paie et
  la productivité prennent les heures de présence au lieu de l'horaire
  d'ouverture — pour tout employé payé à l'heure, quel que soit son rôle
  (secrétaire, gérant et niveau 4 compris) : sans quart pointé, pas
  d'heures — sauf un **jour sans quart avec des poinçons de tâche** (bons
  et tâches internes, faits à l'horodateur ou ajoutés à la main sur le bon) :
  payé selon ces poinçons réunis, sans arrondi, le temps entre deux
  poinçons non payé et le dîner déduit comme pour un quart (`selonTaches`,
  `tranchesTaches`, anomalie non bloquante « Quart non pointé », vérifié par
  `npm run test:quarts`) ; un jour avec un quart reste payé selon le quart. Pointage de démonstration à
  charger ou retirer dans Administrateur (employés fictifs, période
  verrouillée, anomalies à régler, `lib/quartsDemo.js`).
  **Copropriété** (syndicat de copropriété : bâtiments (année et
  entrepreneur, adresse, photo ou vue de la rue ; fiche du bâtiment
  `/copropriete/batiments/<id>` avec son **plan par étages** comme
  l'Immobilier — une case par unité colorée selon son état, propriétaires,
  locataire, quote-part et solde —, ses stationnements et rangements, ses
  demandes et bons de travail ouverts), unités et quotes-parts — numéro
  unique dans son bâtiment (une unité 101 dans chaque bâtiment,
  `verifierNumeroUnite`, `lib/copropriete.js`), listées par bâtiment et
  nommées avec leur bâtiment dès qu'il y en a plusieurs (« Unité 101 · Le
  Pavillon du Canal » : `libelleUnite`, `plusieursBatiments`) —,
  quotes-parts à 100 % **dans chaque bâtiment** et **un budget par
  bâtiment** (`BudgetCopro.batimentId`, Charges → Budget, un onglet par
  bâtiment), réparti en cotisations entre les unités du bâtiment
  (`groupesRepartition`, `budgetDuGroupe`, `lib/coproprieteCalculs.js`,
  vérifié par `npm run test:copropriete`) — un immeuble seul garde le
  budget de la copropriété entière, copropriétaires et historique des
  propriétaires (liste : actuels par défaut, anciens à part ; quote-part
  détenue donnée bâtiment par bâtiment, jamais additionnée d'un bâtiment à
  l'autre — `quotePartParBatiment`, vérifié par `npm run test:copropriete`),
  contact d'urgence, clés magnétiques, mobilité réduite
  (aide pour évacuer, ♿ sur l'unité) et autres personnes sous leur toit —
  jamais sur le portail, charges communes,
  **comptes à recevoir** (Charges → Comptes à recevoir,
  `ComptesARecevoir.js`, `etatCompteUnite` et `comptesDesUnites`, vérifié
  par `npm run test:copropriete`) comme les loyers de l'Immobilier — une
  cotisation est « à recevoir » jusqu'au 1er de son mois, en retard dès le
  lendemain (rouge passé 30 jours) ; filtres À encaisser, En retard, Payé
  d'avance, Toutes, recherche ; « 💵 Payé » du solde en un clic avec le
  mode, ou **paiement partiel** (montant, date, mode, référence, note,
  solde avant et après, le reste demeurant au compte) ; paiements reçus
  des 12 derniers mois groupés par mois ; **reçu en PDF** de chaque
  paiement (`/api/copropriete/paiements/<id>/recu`, `recuCotisation`,
  `lib/pdfCopro.js` — solde du compte après le paiement), envoyé par
  courriel aux propriétaires de l'unité (`envoyerRecuPaiement`,
  `lib/coproprieteDocuments.js`), aussi au compte de l'unité et dans le
  relevé du portail du copropriétaire (`/api/portail-copro/<jeton>/recus/<id>`,
  ses unités actuelles seulement), **paiement en ligne** du solde de
  l'unité au portail, par carte (Stripe, module Paiement en ligne — voir
  plus bas ; `/api/portail-copro/<jeton>/payer`), inscrit tout seul au
  compte de l'unité avec son reçu,
  **relevé de compte** et **avis de retard** de chaque unité, en PDF ou
  envoyés par courriel aux propriétaires en un clic, depuis les comptes à
  recevoir et la fiche de l'unité (`releveComptePdf`, `avisRetardPdf`,
  `lib/pdfCopro.js` ; `envoyerReleveCompte`, `envoyerAvisRetard`,
  `lib/coproprieteDocuments.js` ; `/api/copropriete/unites/<id>/releve`
  et `/avis-retard`) — relevé des 12 derniers mois avec le solde reporté,
  avis des charges échues impayées (`chargesEnRetard`, les plus anciennes
  payées d'abord, vérifié par `npm run test:copropriete`), délai de
  paiement et mention réglés dans Automatisations ; l'avis envoyé est rangé
  dans les documents de l'unité (visible au portail), « avis envoyé le … »
  sur la ligne du compte, et « En retard » propose d'envoyer l'avis d'un
  coup à toutes les unités en retard qui ne l'ont pas encore eu,
  **automatisations** (`/copropriete/automatisations`,
  `lib/coproprieteAuto.js`, réglage `copro_automatisations`, une
  vérification par jour de 8 h à 18 h, « Vérifier maintenant »), chacune à
  activer : cotisations du mois générées toutes seules le 1er (une fois
  par mois ; un bâtiment sans budget est repris le jour où son budget est
  adopté), avis de retard par courriel N jours après l'échéance (un seul
  par retard, un avis envoyé à la main compte), et avis aux gestionnaires
  dans la cloche (type `COPRO_A_SURVEILLER`, actif par défaut : unité en
  retard de plus de 30 jours, budget à adopter, entretien en retard ou
  dans 14 jours, avis de convocation d'une assemblée à envoyer ou en
  retard, procès-verbal à ranger — chaque situation une seule fois),
  **assemblées des copropriétaires** (`/copropriete/assemblees`,
  `lib/assemblees.js`, calculs dans `lib/assembleesCalculs.js` vérifiés par
  `npm run test:copropriete`, tables `AssembleeCopro` et
  `PointAssembleeCopro`) : annuelle ou extraordinaire, de toute la
  copropriété ou d'un bâtiment ; liste des prochaines puis des passées
  (feuillet de la date, statut, compte à rebours, « À faire ») ; la fiche
  va en quatre étapes qui servent d'onglets — **ordre du jour** (celui
  d'une assemblée annuelle ou extraordinaire préparé d'office, points à
  ajouter, modifier, monter ou descendre ; point soumis au vote avec sa
  majorité, `MAJORITES` : majorité simple des présents ou représentés —
  art. 1096 —, trois quarts des présents ou représentés — art. 1097 —,
  trois quarts des copropriétaires et 90 % des voix de tous — art. 1098 —,
  majorité des voix de tous), **avis de convocation** en PDF avec l'ordre
  du jour et une page de procuration (`convocationAssembleePdf`,
  `lib/pdfCopro.js`), fenêtre d'envoi au délai usuel de 10 à 30 jours
  (`fenetreConvocation`, à vérifier dans la déclaration), envoyé par
  courriel une fois à chaque copropriétaire convoqué ou noté « remis en
  main propre ou par la poste », rangé dans les documents (Avis et
  communications, visible au portail) ; documents à joindre à l'assemblée
  annuelle rappelés ; **présences et votes** le jour venu — registre
  (présent, procuration et son mandataire, absent), voix selon les
  quotes-parts rapportées aux unités convoquées (`voixDesUnites` : deux
  bâtiments à 100 % pèsent chacun selon leurs quotes-parts sur le total),
  jauge du quorum (majorité des voix présentes ou représentées), retard de
  plus de trois mois qui retire le droit de vote (art. 1094, `electeurs`,
  à rétablir d'un clic s'il a payé), votes par unité ou « Tous pour »,
  résultat en direct selon la majorité du point (`resultatVote`, un
  copropriétaire de plusieurs unités compté une fois en nombre), résolution
  au procès-verbal ; **procès-verbal** (président, secrétaire, ouverture,
  levée, notes) en PDF avec délibérations, résultats et registre des
  présences (`procesVerbalAssembleePdf`), rangé dans les documents
  (Procès-verbaux des assemblées, visible au portail) — l'assemblée est
  alors « Tenue » et le retard de chacun figé au jour de l'assemblée
  (`presences[uniteId].compte`) ; prochaine assemblée et « À faire » au
  tableau de bord (`assembleesOuvertes`) ; **participation et vote à
  distance** (art. 1090 C.c.Q. ; case « Participation et vote à distance »
  et lien de la visioconférence dans Renseignements,
  `AssembleeCopro.voteDistance` et `lienVisio`) : l'avis de convocation
  le dit et donne à chacun le lien de son portail ; le jour de l'assemblée,
  onglet Assemblées du portail (`AssembleesPortail.js`,
  `/api/portail-copro/<jeton>/assemblees`) — « ✋ Je participe à
  distance » inscrit ses unités « Présent à distance » au registre
  (`ParticipationDistanceCopro`, compte au quorum), puis Pour, Contre ou
  Abstention point par point, seulement quand le gestionnaire ouvre le vote
  du point (`PointAssembleeCopro.voteOuvert`), changeable jusqu'à la
  fermeture (`VoteDistanceCopro`, un par point et par unité, IP notée) ;
  pas pour une unité représentée par procuration, présente en salle ou
  privée de vote (art. 1094) ; à la séance, panneau « À distance »
  rafraîchi toutes les 8 s, votes à distance marqués 🌐 et lus avec ceux
  de la salle (`presencesEffectives`, `votesEffectifs`, `etatDistance`,
  `peutVoterADistance`, `lib/assembleesCalculs.js`, vérifiés par
  `npm run test:copropriete`) ; le procès-verbal donne les présents à
  distance et les votes exprimés à distance de chaque point,
  **dépenses du syndicat** (Charges → Dépenses, `DepensesCopro.js`,
  `DepenseCopro`, `/api/copropriete/depenses`) : assurances, électricité,
  déneigement, ménage, gestion… au poste (`POSTES_COPRO`) et au bâtiment
  (ou toute la copropriété), avec les factures des bons de travail —
  terminés ou inscrits en acompte, datés de la facture
  (`filtreCoutsTravaux`, comme les comptes à payer) ; par exercice,
  **budget et réel** (`bilanExercice`, `usageBudget`,
  `lib/coproprieteCalculs.js`, vérifié par `npm run test:copropriete`) —
  charges courantes contre le budget (ambre dès 90 %, rouge au-delà de
  100 %), dépenses du fonds de prévoyance et du fonds d'autoassurance
  contre leur contribution —, par
  poste en **prévu et réel** (un clic filtre la liste), liste et CSV ;
  **budget par poste** (Charges → Budget, « Budget par poste — prévu et
  réel » : `BudgetCopro.postes`, `POSTES_BUDGET_COPRO`, `previsionReel`,
  `app/copropriete/finances/PrevisionReel.js`, vérifié par
  `npm run test:copropriete`) — prévision annuelle de chaque poste des
  charges courantes (assurances, électricité, ménage, déneigement,
  gestion…), qui deviennent la somme des postes ; « partir du réel de
  l'exercice précédent » ; par poste : prévu, prévu à ce jour (au prorata
  des jours de l'exercice), réel, écart et jauge (ambre au-delà du rythme,
  rouge au-delà du prévu ou hors budget), part non répartie, sous-total des
  charges courantes, et les deux fonds — contribution contre ce qu'ils ont
  payé ; un nouveau budget reprend les postes du précédent ; budgets par
  poste dans la copropriété de démonstration ; reliée à la comptabilité,
  chaque dépense va aux comptes à payer (`Depense.origine`
  `COPRO_DEPENSE`, « déjà payée » à la saisie au besoin, modifiée
  seulement dans la Copropriété) ; dépenses de l'exercice dans la
  copropriété de démonstration,
  **solde des deux fonds du syndicat** — prévoyance et autoassurance
  (`FONDS_COPRO`) — (Charges → Fonds, `FondsCopro.js`, `soldeFonds`,
  vérifié par `npm run test:copropriete`) : une carte par fonds, un clic
  le choisit ; un fonds par bâtiment qui a son budget, ou toute la
  copropriété ; chacun part de son dernier **solde de départ** inscrit
  (états financiers audités, étude du fonds — `MouvementFondsCopro`,
  colonne `fonds`, `/api/copropriete/fonds`), + sa part des cotisations
  facturées selon le budget de l'exercice (`partsCotisation`, comme les
  livres), + intérêts, cotisation spéciale versée au fonds et ajustements
  inscrits, − dépenses et bons à son poste (« Travaux du fonds de
  prévoyance » et bons « payé par le fonds de prévoyance » ; « Payé par le
  fonds d'autoassurance (franchises) ») ; solde du mois en courbe (en
  tableau au besoin) et journal avec le solde après chaque ligne ; suivi
  seulement, rien de plus aux livres ; les deux fonds ont aussi leur jauge
  dans Dépenses ; soldes de départ, intérêts et une franchise dans la
  démonstration,
  **carnet d'entretien de la Loi 16** (art. 1070.2 C.c.Q. ; Entretien →
  📘 Carnet, `/copropriete/carnet`, `lib/carnetEntretien.js`, calculs
  `lib/carnetCalculs.js` vérifiés par `npm run test:copropriete`, tables
  `CarnetCopro` et `ComposanteCopro`) : un carnet par bâtiment — le
  professionnel qui l'a préparé (ordre, n° de membre, firme), sa date et
  le PDF du professionnel rangé dans Documents (« Carnet d'entretien ») ;
  prochaine mise à jour 5 ans après, premier carnet au plus tard le 15 août
  2028 (`echeanceCarnet`) ; composantes des parties communes (catégorie,
  emplacement, état, installation, durée de vie, remplacement prévu, coût,
  entretien requis, dernière inspection), 23 composantes courantes
  proposées d'un coup ; plan des remplacements sur 10 ans
  (`planRemplacements`) ; travaux faits — les bons terminés du bâtiment,
  rattachés à leur composante (`TravailCopro.composanteId`) ; PDF du
  registre (`carnetEntretienPdf`, `lib/pdfCopro.js`,
  `/api/copropriete/carnet/pdf`) ; mise à jour en retard ou dans 180 jours,
  composantes à remplacer ou en mauvais état dans « À faire » du tableau de
  bord (`aFaireCarnet`) ; l'appli tient le registre, elle ne remplace pas
  le professionnel,
  demandes de réparation et bons de travail (cochés au besoin « payé par le
  fonds de prévoyance » ; fournisseur choisi ou créé sur place — « ➕ Nouveau
  fournisseur… » du choix, nom, téléphone et courriel, aussi pour les
  réparations et dépenses de l'Immobilier et la facture du fournisseur,
  `app/components/ChoixFournisseur.js`), entretien préventif, documents
  et portail sécurisé des copropriétaires, `lib/copropriete.js` ; tableau de
  bord avec la **rue illustrée** des bâtiments en immeubles « condo » (une
  fenêtre par unité : cotisations à jour, en retard, demande en cours, sans
  propriétaire ; `lib/coproprieteVisuel.js` — le retard est celui des
  comptes à recevoir, `etatCompteUnite` par `comptesDesUnites`, partout :
  tableau de bord, Unités, fiche du bâtiment et de l'unité), cotisations du mois encaissées,
  conseil du mois du syndicat, liste **À faire** (`aFaireCopro`,
  `lib/coproprieteCalculs.js`, vérifié par `npm run test:copropriete` ;
  composant commun avec l'Immobilier, `app/components/ListeAFaire.js` :
  rappels des mémos, quotes-parts à corriger, budget à adopter, cotisations
  du mois à générer, unités en retard — urgentes passé 30 jours —, unités
  sans propriétaire, demandes urgentes ou nouvelles, entretiens en retard
  ou dans 14 jours, ordre du jour, avis de convocation et procès-verbal
  des assemblées), puis les panneaux en **deux colonnes au bureau**
  (`.colonnes-tableau`) : comptes à recevoir, demandes, travaux, entretiens,
  bâtiments en lignes compactes (une case par unité), budget, prochaine
  assemblée, documents, automatisations ; cartes des bâtiments (photo, vue de la rue ou façade
  illustrée) dans la page **Bâtiments** (`/copropriete/batiments`) ; **menu** de la Copropriété en
  icônes sur tuile, libellé dessous (`LIENS_COPRO`, `app/copropriete/ui.js` :
  Accueil, Bâtiments, Unités — avec les stationnements et rangements —,
  Copropriétaires, Charges, Entretien, Assemblées, Documents, Mémos)
  et choix du troisième niveau en pastilles avec leur nombre
  (`ChoixPuces`) ; **Unités** en **plan par étages** par bâtiment (une case
  par unité colorée selon son état, `app/copropriete/PlanUnites.js`, commun
  avec la fiche du bâtiment) ou en tableau compact, vue retenue sur
  l'appareil ; **fiche d'une unité** avec son en-tête illustré (la façade
  de son bâtiment sous le ciel du moment, sa fenêtre marquée d'un 📍,
  propriétaires, état du compte, puces, « 💵 Encaisser » qui ouvre le
  paiement et « Nouvelle demande ») ; couleurs bleues de la
  marque Copropriété (`BandeauCopro.js`) — liens, boutons et choix aussi en
  bleu dans tous ses écrans et au portail du copropriétaire, au lieu de
  l'ambre (`app/copropriete/layout.js`, `.module-copro` et
  `.portail-copropriete` dans globals.css ; la bande du haut garde les
  couleurs de l'installation) ; **lien avec la comptabilité**
  (`/copropriete/comptabilite`, `lib/coproprieteCompta.js`, calculs vérifiés
  par `npm run test:copropriete`) : option du
  forfait comme celle de l'Immobilier (`module_copropriete_comptabilite`,
  active dans la démo Copropriété, réglage `copro_comptabilite`) —
  cotisations au compte « Cotisations à recevoir », réparties entre le fonds
  d'exploitation, le fonds de prévoyance et le fonds d'autoassurance dans la
  proportion du budget de l'exercice, cotisations spéciales et frais d'usage
  à leurs comptes, paiements au compte de banque choisi, bons de travail
  terminés, ou dont la facture est inscrite, en factures du fournisseur
  aux comptes à payer (`Depense.origine` `COPRO_TRAVAIL`) au poste du bon
  (`posteTravail`, `POSTES_COPRO`, `lib/coproprieteCalculs.js` : choisi,
  sinon fonds de prévoyance, sinon selon la catégorie) ; **fiche d'un bon
  de travail** : **bon de commande** au fournisseur, le contrat à signer
  (`bonCommandeTravail`, `lib/pdfCopro.js` — parties, travaux, endroit,
  date, montant autorisé taxes en sus, conditions générales
  `CONDITIONS_BON` et propres au bon `TravailCopro.conditions`,
  signatures), en PDF ou envoyé par courriel au fournisseur, envoi noté au
  bon et au suivi (`bonEnvoyeLe`, `bonEnvoyeA`,
  `/api/copropriete/travaux/<id>/bon-commande`) ; **facture du
  fournisseur** (`/api/copropriete/travaux/<id>/facture`,
  `inscrireFactureTravail`) : fournisseur, n°, date, montant taxes
  incluses et poste, « déjà payée » au besoin, écart avec le montant
  autorisé taxes comprises (sections communes avec les réparations de
  l'Immobilier : `app/components/BonCommandeFacture.js`), postes « Copropriété — … » pour les autres dépenses du syndicat ;
  copropriété de démonstration à charger ou retirer dans Administrateur,
  `lib/coproprieteDemo.js` — deux bâtiments, chacun à 100 % avec son budget :
  Les Jardins du Richelieu (13 fractions) et Le Pavillon du Canal (6
  logements, mêmes numéros 101, 102…)).
  **Immobilier** (inactif par défaut : propriétaire d'un ou de plusieurs
  immeubles locatifs — immeubles (année, entrepreneur ; photo prise depuis la
  fiche, sinon vue de la rue de Google Street View avec la clé Google —
  adresses, `lib/photoBatiment.js` ; plan par étage, une
  case par logement colorée selon son état : loyer en retard, vacant, bail à
  surveiller, en règle) et logements, locataires et baux avec les
  délais d'avis de modification du TAL et le renouvellement, loyers du mois,
  paiements et retards (paiement complet en un clic ou **paiement partiel**
  — montant, date, mode, référence, note — depuis Loyers du mois et Retards,
  avec le solde du compte avant et après, le reste demeurant au compte du
  bail ; « reçu » du mois sous chaque loyer ; reçu avec le solde du compte
  après le paiement, « ✉️ Envoyer le reçu » par courriel aux locataires
  dès le paiement inscrit et sous chaque paiement reçu (`envoyerRecu`,
  `lib/immobilierCourriel.js`) ; un loyer inscrit est « à recevoir » jusqu'à son
  échéance, en retard dès le lendemain, signalé passé trois semaines — seuil
  de résiliation au TAL ; `etatCompte`, `lib/immobilierCalculs.js`, vérifié
  par `npm run test:immobilier`), tableau de bord avec la liste « À faire »
  et les loyers facturés et reçus des 12 derniers mois, **rue illustrée**
  en tête (`app/components/RueIllustree.js`, `lib/immobilierVisuel.js` : chaque
  immeuble dessiné selon son type — plex à corniche, balcons et escalier
  extérieur, multilogement, mixte avec ses commerces, maison —, une fenêtre
  par logement de la couleur de son état, ciel selon l'heure et la saison au
  Québec, salutation, loyers du mois encaissés et conseil du mois du
  propriétaire) et cartes des immeubles (photo, vue de la rue ou façade
  illustrée, aussi dans la page Immeubles et la fiche sans photo), couleurs
  violettes de la marque Immobilier (`BandeauImmo.js` sur chaque écran ;
  dessins communs avec la Copropriété dans `app/components/` :
  `RueIllustree.js`, `HeroRue.js`, `BandeauBatiments.js`, `TuileVive.js`,
  aussi pour la Ferme), **calcul des hausses
  de loyer** selon la méthode du TAL en vigueur depuis 2026 (par immeuble,
  `/immobilier/immeubles/<id>/hausses`, `lib/immobilierHausses.js` :
  pourcentage de base, part de la hausse des taxes et des assurances au-delà
  de ce pourcentage, 5 % des travaux majeurs ; nouveau loyer inscrit aux baux
  choisis et détail du calcul en PDF dans leurs documents — le pourcentage
  publié chaque janvier par le TAL s'ajoute à `POURCENTAGES_BASE_TAL`,
  `lib/immobilierCalculs.js`, ou s'inscrit dans l'appli en attendant),
  dépenses et rendement par immeuble (factures des réparations comprises —
  terminées ou inscrites en acompte, datées de la facture, à la catégorie de
  leur poste : `filtreCoutsReparations`, `lib/immobilierCalculs.js`, comme
  les comptes à payer et l'impôt), **revenus de location pour l'impôt**
  (`/immobilier/depenses/impot`, `lib/immobilierImpot.js` : état annuel de
  chaque immeuble sur les lignes du T776 — mêmes renseignements au TP-128 —,
  PDF pour le comptable et détail en CSV ; les travaux majeurs, cochés
  « dépense d'immobilisation » sur la réparation ou en catégorie de dépense
  « Travaux majeurs », sont listés à part pour l'amortissement et préchoisis
  dans le calcul des hausses), **réparations confiées à un entrepreneur**
  comme les bons de travail de la Copropriété (`lib/immobilierBons.js`,
  `app/components/BonCommandeFacture.js`) : **bon de commande** (contrat
  à signer, `bonCommandePdf`, `lib/pdfCopro.js` — le propriétaire, les
  locataires avisés 24 h d'avance) en PDF ou par courriel
  (`/api/immobilier/reparations/<id>/bon-commande`, envoi noté :
  `bonEnvoyeLe`, `bonEnvoyeA`) ; **facture de l'entrepreneur**
  (`/api/immobilier/reparations/<id>/facture`) — fournisseur, n°, date,
  montant taxes incluses, poste (`POSTES_REPARATION`, `posteReparation`,
  `lib/immobilierCalculs.js`, vérifié par `npm run test:immobilier` : travaux
  majeurs si la réparation est une immobilisation — le poste « travaux
  majeurs » la coche —, sinon le poste choisi, sinon selon la catégorie),
  « déjà payée » au besoin — aux comptes à payer dès qu'elle est inscrite,
  même avant la fin des travaux, avec sa TPS et sa TVQ comprises (calculées
  du montant, à corriger, ou « fournisseur non inscrit ») ; **statut qui
  suit tout seul** (`statutAutomatique`, `statutApresFacture`,
  `lib/taxesTravaux.js`, vérifié par `npm run test:immobilier` — de même
  pour les bons de travail de la Copropriété) : planifiée dès qu'une date
  est prévue ou que le bon de commande est envoyé, en cours le jour prévu
  (planificateur, chaque heure : `avancerReparations`,
  `avancerTravauxCopro`), terminée quand la facture est inscrite — « Les
  travaux sont terminés » coché par défaut, sinon facture d'acompte : en
  cours ; un statut changé à la main reste ; le locataire ou le
  copropriétaire qui l'a demandée est avisé comme avant
  (`suiteReparation`, `suiteStatutTravail`), **état des lieux numérique** d'entrée et de
  sortie depuis la fiche du bail (`/immobilier/etats-lieux/<id>`,
  `lib/etatsLieux.js`, `lib/etatsLieuxCalculs.js` : rempli au téléphone pièce
  par pièce — grille selon le nombre de pièces —, état de chaque élément,
  remarque et photos, compteurs et clés ; la sortie reprend la grille de
  l'entrée du même bail et signale ce qui s'est dégradé ; terminé, un PDF
  avec photos en annexe, à faire signer en ligne par le locateur et les
  locataires, verrouillé dès qu'une signature est demandée), **entretien
  préventif** des immeubles (`/immobilier/entretien`, `lib/entretienImmo.js` :
  calendrier par immeuble — ramonage, avertisseurs de fumée, chauffe-eau,
  gouttières… proposés, les essentiels ajoutés d'un coup —, « Fait » inscrit
  l'intervention comme réparation terminée avec son coût et avance la
  prochaine date ; avis d'accès de 24 h préparés pour tous les baux de
  l'immeuble quand l'entretien se fait dans les logements ; en retard ou dans
  14 jours : dans « À faire » et les avis au propriétaire), réparations avec
  photos, documents avec date d'expiration, bail de logement en aide-mémoire
  (sections A à H du formulaire du TAL, mentions saisies dans la fiche du
  bail — pas le formulaire obligatoire), avis,
  rappels, état des lieux et reçus générés en PDF (`lib/pdfImmobilier.js`),
  **lettre de bienvenue** au nouveau locataire (« Générer un document » du
  bail, `BIENVENUE`, `lettreBienvenue` : une page à l'en-tête de
  l'entreprise — logement, loyer et mode de paiement, services compris et
  stationnement tirés du bail, personne-ressource de l'entreprise, remise des
  clés, urgence, déchets, espaces communs, rappels de bon voisinage, espace
  locataire en ligne s'il a son lien ; resserrée au besoin pour tenir sur
  une page ; urgence, déchets et espaces communs retenus par immeuble,
  réglage `immo_bienvenue`, `bienvenueImmeuble` ; visible au portail, à
  envoyer par courriel comme les avis),
  **modèles de lettres** (`/immobilier/modeles`, `lib/modelesImmo.js`,
  réglage `immo_modeles`, vérifié par `npm run test:immobilier`) : lettres
  types du propriétaire offertes sous « Mes modèles de lettres » de
  « Générer un document » du bail — champs {locataires}, {adresse_logement},
  {loyer}, {en_retard}… remplis avec le bail, texte relu et corrigé avant le
  PDF à l'en-tête de l'entreprise (`lettreModele`), rangé dans les documents
  du bail, à imprimer, envoyer ou faire signer en ligne selon le modèle (par
  le locateur seulement, les locataires, ou les deux parties) ; sept modèles
  de départ (entente de paiement, attestation de résidence et de loyer, avis
  de travaux, trouble de voisinage, réponse à une sous-location ou cession,
  accusé de réception du départ, remise des clés), modifiables, supprimables
  et rétablis au besoin ; **🖨 Imprimer** sur chaque document (PDF ou image,
  la version signée s'il est signé — `imprimerFichier`, un onglet au
  téléphone),
  **bail officiel** dans la fiche du bail : le formulaire obligatoire
  (formulaire de la Régie du logement, valide pour les baux conclus jusqu'au
  31 décembre 2026, gabarit vierge `lib/modeles/bail-logement.pdf`) rempli
  par l'appli aux endroits prévus des sections A à H
  (`lib/pdfBailFormulaire.js`, pdf-lib ; texte trop long en annexe) et signé
  en ligne par le locateur et les locataires — signatures dans la section H,
  certificat joint ; section A tirée de la **fiche du locateur**
  (`/immobilier/locateur`, `lib/locateurImmo.js`, réglage `immo_locateur` :
  un ou deux locateurs avec adresse, app., ville, province, code postal —
  le n° civique et la rue en sont tirés pour les cases du bail —,
  téléphones, courriel, et le représentant — reprise des informations de
  l'entreprise tant qu'elle est vide ; une fois enregistrée, son nom, son adresse,
  ses coordonnées et le représentant qui signe servent aussi à tout ce que
  l'Immobilier produit — lettres, avis, reçus, relevés, relevé 31,
  courriels, signatures, portail des locataires, annonces et affiches
  (`infosLocateur`, `entrepriseDuLocateur`) ; le logo reste celui de
  l'entreprise) ; adresse actuelle du locataire
  (adresse, app., ville, province, code postal, dans sa fiche) ; stationnement extérieur et
  intérieur du bail (places et emplacements) cochés à la section B
  (document `BAIL_FORMULAIRE`, offert pour tout bail de
  logement : section « Bail officiel » et « Générer un document », où il
  remplace l'ancien bail aide-mémoire) ; une autre version du
  formulaire demandera son gabarit et ses positions — c'est l'**autre
  choix**, replié sous le premier. **Premier choix** de la section « Bail
  officiel » : la plateforme du TAL (`lib/bailTal.js` : le bail
  se remplit et se signe sur la plateforme du TAL — formulaire obligatoire,
  toujours à jour, acheté par le propriétaire — ; fiche des données du bail
  dans l'ordre des sections A à H, un bouton « Copier » par case, loyer le
  plus bas des 12 mois précédents calculé pour la section G ; **mode côte à
  côte** (`/immobilier/baux/<id>/tal`, `CoteACote.js`) : notre menu et la
  fiche à gauche, la plateforme du TAL dans sa propre fenêtre posée sur la
  zone de droite (le site du TAL ne peut pas s'afficher dans un cadre), dépôt
  du bail signé au bas de la fiche — un onglet au téléphone ; la zone ouvre
  directement le formulaire du bail (`URL_FORMULAIRE_TAL`, ses 9 étapes
  restent dans la fenêtre), la page d'information du TAL l'ouvrant dans un
  onglet plein écran ; sinon « Ramener ici » reprend l'adresse de cet
  onglet dans la zone de droite et retient le formulaire sur cet ordinateur
  (`debutFormulaire`, vérifié par `npm run test:immobilier`) ; le PDF signé
  se dépose ensuite dans les documents du bail, catégorie `BAIL_TAL`,
  visible au locataire, ou se fait signer en ligne ici s'il ne l'est pas ;
  une reconduction ne demande pas de nouveau formulaire ; nouveau bail sans
  bail officiel signé : dans « À faire » jusqu'à 90 jours après son début,
  la plateforme ne le gardant que 90 jours ; l'ancien bail généré par l'appli
  devient un aide-mémoire) — **seul choix depuis le 1er janvier 2027** : le
  formulaire rempli par l'appli n'est plus valide pour un bail conclu après
  le 31 décembre 2026 (`FORMULAIRE_BAIL_VALIDE_JUSQUAU`,
  `formulaireBailValide`, `lib/bailTal.js`), il n'est donc plus offert et le
  serveur le refuse ; ceux déjà préparés ou signés s'ouvrent toujours. Le
  nouveau formulaire se vend au TAL : on ne le reproduit pas ;
  **avis de modification du bail** avec le **texte obligatoire** du
  règlement (annexe I, `lib/avisModificationTexte.js`, version du 1er
  janvier 2027), mot à mot sur la page « Vos droits et recours », et la part
  de la hausse pour des services à la personne au besoin ; un avis déjà
  envoyé garde son texte quand le locataire le signe
  (`valeurs.texteObligatoire`) — chaque décembre, vérifier sur
  tal.gouv.qc.ca si ce texte change,
  **signature électronique** du bail, de la réponse à l'avis de modification
  et de tout PDF déposé : lien personnel par courriel (`/signature/<jeton>`),
  signature au doigt avec consentement, IP et empreinte SHA-256 ; le
  locateur peut signer seul (lettre, avis) et **signer d'un clic avec sa
  signature enregistrée** — dessinée une fois dans Mon compte → Ma
  signature, ou retenue sur la page de signature, une par utilisateur (réglage
  `immo_signature:<id>`, `signerAvecMaSignature`, `lib/signatureImmo.js`) :
  « Signer tout de suite avec ma signature enregistrée » à la demande,
  « ✍️ Signer avec ma signature » sur la demande en attente ; version
  signée et certificat de signature envoyés aux locataires avec l'empreinte
  de la version signée (conservée, `empreinteSignee`) ; **le document avec
  ses signatures** à ouvrir partout où il paraît (`versionDocument`) : une
  fois toutes reçues, « ✅ document signé » — le document généré avec les
  signatures dans leurs cases et le certificat, ou le PDF déposé suivi de
  son certificat (« certificat seul » à côté) — et, pendant la signature,
  « 👁 signatures reçues (N sur M) », produit à la demande pour le
  gestionnaire seulement ; dans la fiche du locataire, chaque bail a
  « Ouvrir le bail » (le bail officiel, signé s'il l'est — celui du bail
  d'origine pour une reconduction —, sinon le dernier bail signé déposé)
  et « Fiche du bail » ; pour un bail qui
  mentionne la remise du règlement de l'immeuble, chaque locataire atteste
  en signant l'avoir reçu ; un document envoyé à la signature ne peut plus
  être supprimé (`lib/signatureImmo.js`), préparation et suivi des
  relevés 31 (`/immobilier/releve-31`) avec la copie de chaque locataire en
  PDF, mise en page comme le relevé (cases A, B, C1 à C5, locataire,
  propriétaire — une page par locataire, copie du propriétaire en option,
  `lib/pdfReleve31.js`, `lib/releve31.js`), portail sécurisé des locataires
  (`/portail-locataire/<jeton>` : bail, compte et reçus, documents partagés,
  relevé 31 de chaque année dès qu'il est coché « Produit »,
  demandes de réparation, réponse signée à l'avis de modification, documents
  à signer), envoi par
  courriel des avis, relevés de compte et reçus avec journal des envois
  (`lib/immobilierCourriel.js`, exige l'envoi de courriel configuré),
  **automatisations** (`/immobilier/automatisations`, `lib/immobilierAuto.js`,
  une vérification par jour de 8 h à 18 h, chacune à activer) : loyers
  inscrits tout seuls le 1er du mois, rappel par courriel aux locataires en
  retard N jours après l'échéance (un par loyer impayé, consigné au bail), et
  avis au propriétaire dans la cloche (avis de modification à envoyer, avis
  sans réponse ou refusé, bail à renouveler ou échu, retard de plus de trois
  semaines, assurance qui expire — type `IMMO_A_SURVEILLER`, actif par
  défaut), et **mes automatisations** « Quand … alors … » composées par le
  propriétaire (`lib/immobilierRegles.js`, définitions communes avec
  l'écran dans `lib/immobilierReglesDefs.js`, `MesAutomatisations.js`,
  `/api/immobilier/automatisations/regles`, réglages `immo_regles*`) —
  quand un bail signé est déposé ou que ses signatures en ligne sont
  complètes, qu'un bail est créé ou qu'un paiement est inscrit
  (`declencherImmo`, appelé au dépôt du document — sauf un bail déposé
  pour signature en ligne —, à la fin des signatures, à la création du bail
  et au paiement) : préparer la lettre de bienvenue (et l'envoyer par
  courriel, au choix ; rien si elle est déjà au dossier), ouvrir l'espace
  locataire et en envoyer le lien, envoyer le reçu de loyer, m'aviser dans
  la cloche ; tout de suite ou N jours avant le début du bail (file
  d'attente faite à la vérification du jour) ; une seule fois par bail ou
  par paiement, journal de ce qu'elles ont fait, suggestions d'un clic,
  pause et retrait, `lib/immobilier.js` ;
  **lien avec la comptabilité** (`/immobilier/comptabilite`,
  `lib/immobilierCompta.js`, moteur commun avec la Copropriété :
  `lib/lienCompta.js`) : **option du forfait**, activée seulement par
  le développeur ou le super-administrateur dans Administrateur → Modules,
  sous Immobilier (`module_immobilier_comptabilite`, inactive par défaut,
  active dans la démo Immobilier) ; exige le module Comptabilité. Le client
  règle ensuite, avec l'accès « Comptabilité », la date de départ et le
  compte de banque (réglage `immo_comptabilite`) : à partir de cette date, loyers et frais aux comptes « Loyers à recevoir » et
  « Revenus de location », paiements au compte de banque choisi, dépenses des
  immeubles et réparations terminées en factures du fournisseur aux comptes à
  payer (`Depense.origine` `IMMO_DEPENSE` / `IMMO_REPARATION`, payées là, ou
  « déjà payée » à la saisie ; modifiées seulement dans l'Immobilier), travaux
  majeurs à l'actif « Immeubles — améliorations » ; comptes et postes
  « Immeubles — … » créés à l'activation seulement ; TPS et TVQ laissées dans
  la dépense (loyer résidentiel exonéré) ; l'Immobilier reste la source et
  les livres suivent chaque correction, sauf en période verrouillée ou fermée
  et pour une écriture conciliée — l'écart est signalé ; **taxes payées
  aux fournisseurs** (`lib/taxesTravaux.js`, `partRecuperable`,
  `lib/lienCompta.js`) : la TPS et la TVQ comprises dans une réparation ou
  une dépense (« dont TPS / TVQ », facultatif) sont notées sur la facture
  des comptes à payer — non récupérables par défaut, dans le coût
  (`Depense.tpsNonRecuperable` / `tvqNonRecuperable`) ; une entreprise
  inscrite (locaux commerciaux) coche « inscrite à la TPS et à la TVQ » et
  règle la part récupérable de chaque immeuble (suggérée : part des loyers
  de ses locaux commerciaux, `partSuggeree`), qui va en TPS et TVQ payées
  et réduit les taxes à remettre — réglage `taxes` de `immo_comptabilite`,
  une part pour le syndicat dans `copro_comptabilite`), sinon relié ni aux
  clients ni aux autres modules ; parc de démonstration à charger ou
  retirer dans Administrateur, `lib/immobilierDemo.js` — le logement 201 y
  a un nouveau locataire, pour montrer le bail officiel à préparer, et le
  202 une annonce en ligne avec ses photos et quatre demandes).
  **Écrans de l'Immobilier** : violet de la marque partout au lieu de
  l'ambre — liens, boutons, onglets, filtres, tuiles des panneaux
  (`app/immobilier/layout.js`, `.module-immo` dans globals.css,
  `TEINTE_IMMO`, `app/immobilier/ui.js` ; la bande du haut garde les
  couleurs de l'installation) ; **menu** en icônes sur tuile, libellé
  dessous (`LIENS_IMMO`), avec Baux, À louer et Budget ; onglets et filtres en
  pastilles avec leur nombre ; aide de chaque écran repliée sous
  « Comment ça marche ? » ; tableau de bord en **deux colonnes au bureau**
  (`.colonnes-tableau`) ; **en-tête illustré des fiches** du logement, du
  bail et du locataire (`EnTeteFiche.js`, `facadeImmeubles`,
  `lib/immobilierFacade.js`) — la façade de l'immeuble sous le ciel du
  moment, la fenêtre de la fiche marquée d'un 📍, phrase, puces et
  boutons d'action (Encaisser, Appeler, Texto, Relouer…) ; avatars des
  locataires, pastille rouge s'ils sont en retard.
  **Loyers** (`/immobilier/loyers`) : onglets Loyers du mois, Retards et
  Paiements reçus ; loyers du mois en cartes avec les filtres À encaisser,
  En retard, À jour, Tous et la recherche ; **encaisser en lot** — cases à
  cocher, puis « 💵 Payés aujourd'hui » inscrit chaque loyer coché au mode
  habituel de son bail (`inscrirePaiementsLot`, `lib/immobilierLoyers.js`,
  `/api/immobilier/paiements/lot`) ; **retards en un clic** : « Relancer »
  sur chaque bail en retard — **rappel** par courriel ou en PDF, ou
  **mise en demeure** (`/api/immobilier/baux/<id>/rappel`, documents
  `RAPPEL_RETARD` et `MISE_EN_DEMEURE` rangés au bail) —, « ✉️ Rappel le … »
  sur la carte (`relancesDesBaux`, depuis le début du retard) et « Rappel
  aux N comptes sans relance » d'un coup (`envoyerRappelsSansRelance`,
  `/api/immobilier/releves-comptes` avec `{ rappel: true }`) ; mode
  « Carte de crédit (en ligne) » (`CARTE`, `MODES_PAIEMENT`).
  **Paiements réguliers inscrits tout seuls** (Automatisations,
  `paiementsAuto`, `lib/immobilierAuto.js`, inactif par défaut) : le jour de
  l'échéance, le loyer d'un bail en prélèvement préautorisé ou en chèques
  postdatés est inscrit payé (une fois par bail et par mois, note « à
  retirer si le paiement est refusé »).
  **Loyer payé en ligne** à l'espace locataire (module Paiement en ligne,
  Stripe) : « 💳 Payer … en ligne » du solde du bail (`payerBailImmo`, type
  `IMMO_BAIL`, `PaiementEnLigne.bailImmoId` / `paiementImmoId`,
  `/api/portail-locataire/<jeton>/payer`) ; le paiement s'inscrit tout
  seul au compte du bail (mode Carte, référence Stripe) avec son reçu, et
  aux livres si l'Immobilier est relié à la comptabilité.
  **Budget des immeubles** (`/immobilier/budget`, calculs
  `lib/immobilierBudgetCalculs.js` vérifiés par `npm run test:immobilier`,
  lecture `lib/immobilierBudget.js`, table `BudgetImmo`,
  `/api/immobilier/budgets`) : un budget par immeuble et par année civile —
  **loyers prévus d'après les baux**, mois par mois et logement par
  logement (`loyersPrevus`, le 15 de chaque mois : bail en vigueur ; à la
  fin d'un bail actif dont le locataire reste, reconduit au nouveau loyer
  accepté ou sans réponse, au loyer actuel s'il a refusé ; bail du
  prochain locataire ; sinon vacant), ou un montant annuel inscrit à la
  place (`BudgetImmo.loyers`) ; **inoccupation et mauvaises créances** en %
  des loyers ; autres revenus ; dépenses par poste (`POSTES_BUDGET_IMMO`,
  ceux des comptes à payer) ; **travaux majeurs** à part, à l'actif
  (`POSTE_INVESTISSEMENTS`), hors du résultat d'exploitation. Créer : vide,
  d'après le réel de l'an passé ou son budget, avec une hausse en %
  (`budgetImmoDepuisReel`) ; « ↺ partir du réel » dans l'éditeur. Écran :
  choix de l'année, pastilles « Tous les immeubles » ou un immeuble (✓ s'il
  a son budget) ; tuiles revenus, dépenses, résultat d'exploitation et
  travaux majeurs (prévu, réel sur prévu à date) ; **mois par mois** en
  colonnes — revenus en or, dépenses en grenat, prévu en pointillé, point
  du résultat du mois ; tous les immeubles en tableau (un clic ouvre le
  sien) ; pour un immeuble, **prévu et réel** poste par poste
  (`prevuReelImmo` : prévu de l'année, prévu à date, réel à date, écart en
  $ et en %, jauge et état de `etatEcart` — favorable, dans la cible, à
  surveiller, défavorable, hors budget, à venir), la **grille des loyers
  prévus** (une case par logement et par mois : bail, reconduit ↻,
  vacant) et l'éditeur (aperçu du résultat en direct, supprimer). Réel :
  loyers et frais inscrits (`ChargeImmo`), dépenses à leur catégorie,
  factures des réparations à leur poste (`posteReparation`). Relié à la
  comptabilité, chaque budget alimente le **budget comptable** (voir Budget
  et réel). Un budget par immeuble dans le parc de démonstration (dépenses
  de l'an passé + 3 %, 2 % d'inoccupation, une toiture aux Érables).
  **Baux et saison des renouvellements** (`/immobilier/baux`,
  `BauxClient.js` ; serveur `lib/immobilierRenouvellements.js`,
  `/api/immobilier/renouvellements` ; calculs `etapeRenouvellement`,
  `saisonRenouvellements`, `loyerSuggere`, `datesRenouvellement`,
  `limiteRefusTal`, `lib/immobilierCalculs.js`, vérifiés par
  `npm run test:immobilier`) : tous les baux dont la période d'avis s'ouvre
  d'ici 120 jours, par étape (`ETAPES_RENOUVELLEMENT` : période d'avis à
  venir, avis à envoyer, réponse attendue, sans réponse — réputé accepté
  après le délai d'un mois —, accepte, refuse — date limite pour demander
  au TAL de fixer le loyer —, quitte, reconduit) ; en lot : nouveaux loyers
  (suggérés au pourcentage de base du TAL), avis de modification préparés
  en PDF, envoyés par courriel ou à faire signer, réponses inscrites, puis
  baux suivants créés (même durée, au lendemain de la fin) ; un locataire
  qui quitte mène à À louer ; onglet « Tous les baux » en cours.
  **À louer** (relocation, `/immobilier/location`, serveur
  `lib/relocation.js`, calculs `lib/relocationCalculs.js` vérifiés par
  `npm run test:immobilier`, tables `AnnonceImmo`, `PhotoAnnonceImmo` et
  `CandidatImmo`) : les **logements à relouer** — vacants, ou dont le
  locataire quitte (réponse « Quitte » à l'avis) ou a un avis de
  terminaison, libres le lendemain de la fin du bail —, sauf ceux qui ont
  déjà une annonce ou un bail suivant (`logementsALouer`) ; « 📝 Créer
  l'annonce » la prépare d'après le logement et son dernier bail
  (`annonceParDefaut` : titre, loyer visé sinon nouveau loyer sinon loyer
  actuel, services, animaux, fumeur, stationnement) ; aussi « 📌 Relouer »
  sur la fiche du logement. **Fiche de l'annonce**
  (`/immobilier/location/<id>`) : texte, loyer, disponibilité, durée,
  services, visites, jusqu'à 8 photos (la première en vedette), aperçu,
  publier, retirer, remettre en ligne ; **partage** — lien secret, code QR,
  courriel, texto et **affiche « À LOUER » à imprimer** avec photo, faits,
  code QR et téléphone (`/immobilier/location/<id>/affiche`). **Page
  publique** `/annonce/<jeton>` (jamais indexée, fermée dès que l'annonce
  est louée ou retirée) aux couleurs de l'Immobilier : la rue avec le
  logement marqué d'un 📍, galerie de photos, loyer et ce qu'il comprend,
  visites, et **formulaire de demande** (coordonnées, adresse et locateur
  actuels, occupants, animaux, date d'emménagement, message ; vérification
  de crédit seulement avec le consentement du candidat, qui donne alors sa
  date de naissance — ni NAS ni dépôt demandés ; `validerDemande`, piège à
  robots, 5 demandes par heure par adresse IP, une par courriel et par
  annonce). Chaque demande arrive dans la cloche (type `IMMO_CANDIDAT`) et
  dans « À faire » du tableau de bord ; le candidat reçoit un accusé de
  réception. **Demandes** sur la fiche : à l'étude, retenu, écartés ;
  visite à une date et une heure, confirmée par courriel d'un clic ; note,
  refusé, désisté ; **Retenir** crée le locataire (repris s'il existe déjà
  par son courriel) et le bail — dates, loyer et jour de paiement à
  confirmer, services, animaux et fumeur de l'annonce, loyer le plus bas
  des 12 derniers mois pour la section G (`retenirCandidat`) — puis
  l'annonce passe « Louée » ; refusé si un bail en cours du logement finit
  après le début du nouveau. Une fois loué ou retiré, « Effacer » retire
  les demandes non retenues (Loi 25). **Bail suivant** : un logement peut
  avoir le bail en cours et celui du prochain locataire
  (`bailActuel`, `bailSuivant`, `lib/immobilierCalculs.js`) — fiche du
  logement « 🔑 X dès le … », Baux « reloué » ; l'ancien bail passe
  Terminé tout seul quand le suivant a commencé (`terminerBauxRemplaces`,
  vérification du jour des automatisations).
  **Mémos internes de l'Immobilier et de la Copropriété** (`lib/memos.js`,
  calculs dans `lib/memosCalculs.js`, vérifiés par `npm run test:memos`) :
  fil de notes datées des administrateurs (`MemoGestion`, `LienMemo`) —
  type (Note, Appel, Courriel, Texto, Visite, Plainte, Entente), auteur,
  texte, épinglé en haut du fil ; rattaché à un ou plusieurs locataires ou
  copropriétaires (et occupants), au logement ou à l'unité, à l'immeuble ou
  au bâtiment, au bail, à la réparation ou à la demande, et ses fiches
  parentes s'ajoutent toutes seules (`etendreLiens` : bail en cours,
  logement et immeuble d'un locataire ; unité et bâtiment d'un
  copropriétaire) ; le fil (`app/components/FilMemos.js`) paraît sur la
  fiche de chacun. **Toujours modifiable** (« modifié le … par … ») ;
  **Confidentiel** : gérants seulement ; jamais sur les portails. **Rappel**
  à une date pour un administrateur : dans la cloche le jour venu (type
  `MEMO_RAPPEL`, `verifierRappelsMemos` chaque heure de 7 h à 21 h, une
  seule fois — sinon à l'auteur, sinon aux gérants), dans « À faire » de
  l'Immobilier et « Rappels des mémos » de la Copropriété (`RappelsMemos.js`)
  jusqu'à « Fait ». **Appeler, Texto, Courriel** sur la fiche et sur chaque
  mémo : « Noter l'appel » en un clic après l'appel ; texto du numéro de
  l'entreprise si les textos automatiques envoient de l'appli, sinon de
  Messages ; courriel de l'appli si l'envoi est configuré, sinon du
  courriel du téléphone — chaque envoi noté dans le fil avec l'heure et le
  texte (`envoyerEtNoter`, `/api/memos/envoyer`). **Page Mémos**
  (`/immobilier/memos`, `/copropriete/memos`, `PageMemos.js`) : recherche,
  filtres par type, immeuble ou bâtiment, administrateur, « Mes rappels »,
  rappels à faire ou à venir, nouveau mémo et « Joindre quelqu'un » ;
  `?memo=<id>` (lien de la cloche) met ce mémo en tête. **Écrire à tous**
  (envoi groupé, `app/components/EnvoiGroupe.js`, `envoyerGroupe`,
  `/api/memos/groupe`) : depuis la fiche de l'immeuble ou du bâtiment, ou
  la page Mémos (un immeuble, un bâtiment ou tous) — aux locataires des baux
  en cours, ou aux copropriétaires actuels (locataires et occupants des
  unités à cocher à part) ; modèles (coupure d'eau, travaux, entrée dans les
  logements, assemblée, déneigement, avis général — `MODELES_AVIS`),
  `{prénom}` remplacé pour chacun, crochets [date] à remplir signalés ; par
  courriel de l'appli et texto des Textos automatiques, sinon le courriel du
  téléphone avec les adresses en copie cachée. Un seul mémo « Avis à tous »
  (type `AVIS`) le note dans le dossier de chacun — rattaché à l'immeuble ou
  au bâtiment et à chaque destinataire —, avec le résultat de chaque envoi
  (`MemoGestion.resultats` : envoyé, copie cachée, échec, sans coordonnées).
  **Pastilles** 🔔 sur la rue illustrée, les cartes et les façades : la
  fenêtre d'un logement ou d'une unité avec un rappel de mémo ouvert (rouge
  en retard, ambre aujourd'hui, bleu à venir — `rappelsFenetres`,
  `avecRappels`), aussi dans la légende et le plan par étages (« 🔔 Rappel
  aujourd'hui »). **📌 sur les cases du plan par étages** (fiche de
  l'immeuble et du bâtiment) : le logement ou l'unité a des mémos — leur
  nombre, le dernier en info-bulle, un clic ouvre le fil de sa fiche
  (`memosParFiche`, `lib/memos.js`, `app/components/PastilleMemos.js` ; sans
  les « Avis à tous » ni les confidentiels pour qui ne les voit pas), et
  « 📌 Mémos au dossier (N) » dans la légende. Mémos de démonstration (et un avis à tous) chargés et
  retirés avec le parc et la copropriété de démonstration.
  **Adresses de l'Immobilier et de la Copropriété** (immeubles, locataires,
  locateur, bâtiments, adresse postale des copropriétaires) : au format des
  fiches client et fournisseur — Adresse, App. au besoin, Ville, Province,
  Code postal — avec les suggestions de Google — adresses (un choix remplit
  tout le bloc ; sans clé, les villes du secteur postal) : `champsAdresse`,
  `app/copropriete/ui.js`. Code postal « J3B 6V5 » et province « QC » à
  l'enregistrement (`normaliserFicheAdresse`, `lib/adresse.js`) ; une
  ancienne adresse écrite d'un bloc est répartie dans ses cases à
  l'ouverture de la fiche. **Fiches par blocs** (immeuble, logement,
  locataire, bail, bâtiment, unité, copropriétaire) : `groupe` des champs
  de `ChampsFormulaire`, `TitreGroupe` pour le bail (durée et loyer, loyer
  comprend, locataires, mentions du bail complet repliées par section du TAL
  — B, D, E, F et G, caution — avec le nombre de mentions remplies, notes
  internes).
  **Inspection numérique** (active par défaut, `lib/inspections.js`) :
  inspection multipoint lancée depuis le bon, avec une grille complète, rapide
  ou VR selon le type de véhicules du profil (`lib/grillesInspection.js`),
  que chaque garage peut modifier dans Paramètres → Grilles d'inspection
  (gardées dans sa base, réglage `grilles_inspection`), avec les seuils qui
  proposent l'état d'un point selon sa mesure — plaquettes en mm, pneus en
  /32 po, batterie en V (réglage `seuils_inspection`). Le
  technicien note chaque point (OK, à surveiller, urgent, sans objet) avec
  mesure, constat, photos et travail recommandé ; le comptoir met les prix et
  envoie le rapport par courriel ou texto (`/inspection/<jeton>`), où le
  client voit les photos, coche les travaux, signe et approuve ; « 🖨 Imprimer
  le rapport » ouvre le rapport sur papier (`/bons/<id>/inspection/<id>/imprimer` :
  résumé, travaux recommandés et prix, chaque point avec mesure, constat et
  photos, réponse et signature du client, mention) ; les travaux
  approuvés s'ajoutent ensuite au bon en tâches. À la visite suivante du
  véhicule, la carte du bon montre les points restés à surveiller (à ajouter
  au bon ou à écarter), la nouvelle inspection montre ce qui avait été noté
  point par point, et le rappel d'entretien par courriel les mentionne
  (`lib/rappelsInspection.js`). Sa page : les
  sections à gauche, et à droite où elle en est, puis le rapport au client avec
  ses prix ; au téléphone, les points d'abord et « Terminer » au bas.
  **Inspection en tâche** : sous « Ajouter une
  tâche… » du bon, une puce par grille (« 📋 … ») ajoute une tâche au nom de
  la grille qui porte l'inspection (`Inspection.problemeId`,
  `creerInspection({ enTache })`) ; le mécanicien l'ouvre de l'horodateur
  (« Ouvrir l'inspection », N / M points), coche les points et poinçonne
  son temps sur cette tâche — chrono aussi en tête de l'inspection,
  retour à l'horodateur ; le premier qui note un point en devient le
  technicien. Grilles propres à un profil (`grillesInspection`,
  `GRILLES_PROFIL`, offertes en tête, ajoutées une fois aux grilles déjà
  modifiées — `completerAvecProfil`), noms des états selon le profil
  (`libellesEtatsInspection`), **mention** facultative d'une grille au bas
  du rapport (technicien et client, `Inspection.mention`, modifiable dans
  Paramètres → Grilles d'inspection) — vérifié par `npm run test:garage`.
  **Entreposage de pneus** (inactif par défaut, `lib/pneus.js`) : les jeux de
  pneus des clients gardés à l'atelier (`/pneus`, accès « Entreposage de
  pneus », offert par défaut à la secrétaire et au mécanicien) — numéro
  PN-001, saison, dimension, jantes, emplacement ; **pneu par pneu** (avant
  gauche, avant droit… : usure en /32 po, code DOT et âge, pneu endommagé
  avec remarque) d'où l'**état du jeu** — bon, à surveiller, à remplacer selon
  le pneu le plus usé et le plus vieux (seuils réglables, `pneus_seuils`) — et
  les conseils de pose (permutation, alignement à vérifier) ; **roues et
  équipement** (clé antivol, capteurs de pression, enjoliveurs, couple de
  serrage, pression) rappelés à la pose ; photos à l'entrée ; **reçu
  d'entreposage** en PDF à faire signer ou envoyé par courriel
  (`lib/pdfRecuPneus.js`, conditions réglables `pneus_conditions`) ;
  historique des entrées, sorties, déplacements et remises ; étiquettes à code
  QR qui ouvrent la fiche du jeu. **Plan de l'entrepôt** (rangées et nombre de
  places, `pneus_entrepot` : places A-01, A-02…) : une pile par place prise,
  places libres proposées dans les formulaires, place déjà prise refusée.
  En tête, une photo de l'entrepôt (un motorisé derrière en VR) et l'étiquette
  des jeux les plus pressants (`jeuxPressants`) ; quatre cartes (à l'entrepôt,
  à rappeler, à remplacer, oubliés) ; puis le plan, la liste, les rappels ou
  les jeux à remplacer, avec l'aperçu du jeu choisi à côté (`ApercuJeu.js`,
  `/api/pneus/<id>`). La couleur d'un jeu dit ce qu'il y a à faire
  (`etatPneus`, `lib/pneusVisuel.js`) : à remplacer, oublié (plus d'un an à
  l'entrepôt), rendez-vous pris, à rappeler, rappelé ou rangé. « Rendez-vous
  pris » : un rendez-vous à venir du client, pour ce véhicule, où l'on parle
  de pneus (`rendezVousDuJeu`) ; « Prendre le rendez-vous » et « Faire une
  soumission » ouvrent ces pages avec le client, le véhicule et le travail déjà
  écrits. « Scanner » ouvre le jeu d'une étiquette ; étiquettes d'un ou de
  plusieurs jeux ;
  liste en CSV. Sur le bon, « Changement de saison » pose le jeu
  entreposé et entrepose celui qui sort du véhicule à l'emplacement libéré,
  avec la tâche (clé antivol et serrage à revérifier) et le prix de
  l'entreposage (réglage `pneus_prix_saison`, poste 4040) ajoutés au bon.
  **Sortir un jeu** depuis sa fiche demande d'abord un bon de travail
  (`sortirAvecBon`, `/api/pneus/<id>/sortir`, accès « Opérations ») :
  nouveau bon pour son client et son véhicule, ou un bon ouvert du client
  (`bonsPourSortie`), avec la tâche de la pose — puis on arrive au bon,
  d'où le jeu qui sort du véhicule s'entrepose ; ou « Sortir sans bon ».
  **Sa fiche** (`/pneus/<id>`) : à droite, le même aperçu que dans la liste,
  avec Poser, Déplacer ou Entreposer ; à gauche, ses photos, son reçu, sa
  description et son historique. **Nouveau jeu** : le client cherché comme sur
  un nouveau bon, où sont les pneus, puis les pneus un par un.
  Rappels de changement de saison (pneus d'hiver avant le 1er décembre, d'été
  au printemps) par courriel ou texto, qui signalent un jeu à remplacer ; le
  portail client le signale aussi. Les courriels préparés d'un coup se lisent
  avant de partir. Calculs vérifiés par `npm run test:pneus`.
  Jeux de démonstration (et un plan, s'il n'y en a pas) avec l'atelier de
  démonstration.
  **Paiement par virement Interac** (Copropriété et Immobilier — et les
  factures des Abonnements, voir plus bas —, inactif par défaut, `lib/interac.js`, calculs `lib/interacCalculs.js` vérifiés par
  `npm run test:copropriete`, table `DeclarationInterac`) : activé dans les
  Automatisations du module (`ReglagesInterac.js`, réglages `copro_interac`
  et `immo_interac` : courriel où envoyer les virements, bénéficiaire,
  instructions) ; au portail du copropriétaire et à l'espace locataire, le
  courriel à copier, **« 💸 Faire le virement »** — courriel, nom, montant
  et message suggéré (« Cotisation — Unité 101 · … », « Loyer — … ») prêts à
  copier un à un ou d'un coup, puis « Ouvrir ma banque » : le site de la
  banque choisie (`BANQUES_INTERAC`, retenue sur l'appareil) dans un nouvel
  onglet, le courriel déjà copié (aucun lien ne prépare le virement
  lui-même d'une banque à l'autre) —, et « J'ai envoyé le virement »
  (montant, date, référence, message prérempli ; `PayerInterac.js`,
  `/api/portail-copro/<jeton>/interac`,
  `/api/portail-locataire/<jeton>/interac` ; doublons et plus de 5 à
  confirmer refusés) ; avis dans la cloche (type `PAIEMENT_INTERAC`) ; le
  gestionnaire confirme quand l'argent est déposé, dans Charges → Comptes à
  recevoir ou Loyers (`DeclarationsInterac.js`,
  `/api/interac/declarations/<id>`) — montant et date reçus corrigeables —
  et le paiement s'inscrit au compte (mode Virement / Interac), aux livres
  si le module est relié à la comptabilité, avec le reçu par courriel
  (et les automatisations « paiement inscrit » de l'Immobilier) ; ou « Pas
  reçu » avec un motif, vu au portail. Sans frais par paiement : l'appli ne
  lit pas les dépôts de la banque.
  **Prélèvement bancaire préautorisé** (Copropriété et Immobilier — et les
  factures des Abonnements, voir plus bas —, inactif
  par défaut, `lib/prelevements.js`, calculs `lib/prelevementCalculs.js`
  vérifiés par `npm run test:copropriete`, tables `PrelevementBancaire` et
  `DebitBancaire` ; exige le module Paiement en ligne — Stripe, débit
  préautorisé canadien `acss_debit` activé dans Stripe et les événements
  `setup_intent.succeeded`, `setup_intent.setup_failed`,
  `payment_intent.succeeded`, `payment_intent.payment_failed` ajoutés au
  webhook, voir GUIDE-NOUVEAU-CLIENT.md) : activé dans les Automatisations du
  module (`ReglagesPrelevement.js`, réglages `copro_prelevement` et
  `immo_prelevement`) ; au portail du copropriétaire (par unité) et à
  l'espace locataire (par bail en cours), « Adhérer » ouvre la page de
  Stripe — compte de banque relié ou vérifié par microdépôts, accord de DPA
  signé et confirmé par Stripe (`PrelevementPortail.js`,
  `/api/portail-copro/<jeton>/prelevement`,
  `/api/portail-locataire/<jeton>/prelevement`) ; une seule adhésion active
  par unité ou par bail, annulable au portail par celui qui l'a signée ou par
  le gestionnaire (`PrelevementsGestion.js`, Comptes à recevoir et Loyers,
  `/api/prelevements/<id>`). Chaque mois, de l'échéance à 5 jours après
  (`prelevementDu`), le planificateur débite les charges du mois moins ce qui
  est déjà payé — jamais les arrérages (`montantAPrelever`) —, un seul débit
  par mois (`DebitBancaire` réservé avant l'appel, clé d'idempotence) ;
  Stripe confirme quelques jours ouvrables plus tard et le paiement
  s'inscrit tout seul (mode Prélèvement préautorisé, référence Stripe, reçu,
  frais de Stripe en dépense, livres si le module est relié) ; un débit
  refusé reste dû et avise la cloche. Un bail en prélèvement n'est pas
  inscrit payé par « Paiements réguliers inscrits tout seuls ».
  **Paiement en ligne (Stripe)** (inactif par défaut, `lib/paiementEnLigne.js`,
  exige `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` — voir
  GUIDE-NOUVEAU-CLIENT.md) : le client paie le solde de sa facture par carte
  sur sa page `/payer/<jeton>` (lien dans le courriel de la facture, ou par
  texto depuis la facture du bon), ou verse un dépôt après avoir approuvé en
  ligne sa soumission ou les travaux de son inspection (pourcentage réglé dans
  Administrateur → Paiement en ligne, développeur seulement). Stripe confirme par un avis signé
  (`/api/stripe/webhook`) : le paiement s'inscrit tout seul sur la facture ou
  en dépôt (compte de trésorerie « Paiements en ligne (Stripe) », GL 1020),
  frais de Stripe en frais bancaires ; **code QR au comptoir** sur la facture
  impayée du bon (« 📱 Code QR au comptoir », `app/bons/QrComptoir.js`,
  `/api/factures/<id>/lien-paiement`) : la page de paiement en grand code QR
  à montrer au client, qui la scanne avec son téléphone, avec le solde, plein
  écran, et « ✅ Paiement reçu » dès que Stripe l'a inscrit (suivi toutes les
  4 s, 20 minutes au plus) ; un paiement qui ne peut pas s'inscrire
  tout seul reste « à traiter » dans Administrateur → Paiement en ligne (l'avis mène
  au bon ou à la soumission). **Filet de l'avis de
  Stripe** (`verifierPaiementsOuverts`, `verifierSessionStripe`) : une page
  de paiement encore ouverte (3 derniers jours) est vérifiée auprès de
  Stripe chaque heure et à l'ouverture de sa page de paiement ou de la fiche
  de la facture des Abonnements — payée, elle s'inscrit comme si l'avis
  était arrivé (une seule fois). Avec la Copropriété, le
  copropriétaire paie aussi le solde de son unité depuis son portail
  (« 💳 Payer … en ligne », `payerUniteCopro`, type `COPRO_UNITE`,
  `PaiementEnLigne.uniteCoproId`) : paiement inscrit au compte de l'unité
  (mode « Carte de crédit (en ligne) », référence Stripe), reçu envoyé par
  courriel, frais de Stripe en dépense du syndicat (poste « Gestion et
  administration », payée aux comptes à payer si la Copropriété est reliée
  à la comptabilité).
  **Textos automatiques (Twilio)** (inactif par défaut, option payante,
  `lib/textosAuto.js`, exige `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` et
  `TWILIO_NUMERO` — voir GUIDE-NOUVEAU-CLIENT.md) : chaque envoi s'active à
  part dans Administrateur → Textos (Twilio), développeur seulement — les boutons « 💬 Texto »
  envoient du numéro de l'atelier sans ouvrir Messages, texto « véhicule
  prêt » à la facturation du bon (avec le lien de paiement en ligne s'il
  reste un solde), rappel la veille du rendez-vous à l'heure choisie, et
  réponses des clients dans la page Textos (`/textos`, accès « Clients »,
  avis à l'atelier ; `lib/textosVisuel.js`, vérifié par
  `npm run test:garage`) : en tête, les téléphones des conversations les plus
  pressantes (à lire, puis non livrées) ; quatre cartes (à lire, reçus et
  envoyés en 7 jours, non livrés) ; une conversation par numéro, et à côté son
  fil avec la réponse, ou un nouveau texto à un client cherché par son nom. Un client qui répond ARRET
  (ou STOP) ne reçoit plus rien jusqu'à RETOUR (ou START). Réponses de
  Twilio signées (`/api/twilio/entrant`, `/api/twilio/statut`). Sans le
  module, le texto prérempli part du téléphone, gratuit (`lib/textos.js`).
  Avec les Abonnements, aussi les factures et rappels par texto (voir
  plus bas) ; la page Textos s'ouvre alors avec l'accès « Abonnements »
  même sans la section Clients du garage (`accesTextos`, kontrolshop), le
  dossier du client menant à sa fiche des Abonnements.
  **Portail client** (actif par défaut, `lib/portailClient.js`) : un lien
  secret par client (`/portail-client/<jeton>`), créé et envoyé (courriel ou
  texto) depuis sa fiche, révocable ; le client y voit son solde à payer
  (paiement en ligne si actif), ses travaux en cours, les soumissions et
  rapports d'inspection qui attendent sa réponse, ses rendez-vous, ses
  véhicules (points à surveiller, pneus entreposés), ses factures en PDF, et
  choisit s'il reçoit les promotions par courriel. Le lien est aussi ajouté
  au courriel de la facture. Chaque client de l'atelier de démonstration a
  son lien (« Voir comme le client »).
  **Double vérification à la connexion** (inactive par défaut : gérants et
  niveau 4 reçoivent un code par courriel après leur mot de passe,
  `lib/protectionConnexion.js` — exige l'envoi de courriel configuré).
- **Clés d'accès** (passkeys, pour tous, `lib/clesAcces.js`,
  `@simplewebauthn/server` et `/browser`, table `CleAcces`) : connexion
  sans mot de passe par Face ID, l'empreinte ou le NIP de l'appareil.
  Chacun crée les siennes dans **Mon compte** (`/mon-compte`, un clic sur
  son nom au bas du menu) — une par appareil, ou une seule synchronisée
  par le trousseau iCloud ou Google ; renommer, supprimer, dernière
  utilisation. **Ma signature** (aussi dans Mon compte, toutes les
  installations, `MaSignature.js`, `/api/moi/signature`) : signature
  dessinée une fois et nom qui l'accompagne, pour signer d'un clic les baux,
  lettres et avis de l'Immobilier et les ententes des Abonnements (réglage
  `immo_signature:<id>`, `lib/signatureImmo.js`). Page de connexion : « 🔑 Se connecter avec une clé
  d'accès », et la clé proposée par le clavier dans le champ courriel
  (`autoComplete="username webauthn"`) ; sur un appareil déjà entré avec
  sa clé (ou qui l'a créée), la fenêtre de l'appareil s'ouvre dès
  l'arrivée sur la page (`cle-acces-utilisee` dans le navigateur), sauf
  après « Déconnexion » (`/login?sortie=1`) — si le navigateur la refuse
  sans un toucher, le bouton reste. La vérification de l'appareil tient
  lieu de double vérification (pas de code par courriel) ; un compte
  désactivé ne se connecte plus ; limite d'essais par adresse IP. Une clé
  est liée au domaine où elle a été créée (adresse Railway ou domaine
  personnalisé) ; le mot de passe reste valide, et l'accès développeur
  n'a pas de clé.
- **Logo sur les PDF envoyés** (`lib/logoPdf.js`) : le logo du profil
  (`logo.png`, celui du thème clair) en tête des factures, soumissions,
  reçus (garage, pneus, loyers, cotisations, abonnements), bons de commande
  aux fournisseurs, et de tous les documents de l'Immobilier (avis, lettres,
  bail, état des lieux, relevés, lettre de bienvenue, certificat de
  signature…), de la Copropriété (relevés, avis de retard, convocation,
  procès-verbal, bon de commande des travaux, carnet d'entretien) et des
  Abonnements (entente, lettre de bienvenue) ; nom et coordonnées à sa
  droite. Toujours dans ses proportions (`dessinerLogo`, boîte de 130 × 50
  points au plus : un logo large ne devient plus un carré étiré), réduit une
  fois et posé sur blanc en JPEG (`chargerLogoPdf`, à attendre avant de
  dessiner) — un PDF d'une trentaine de Ko. Pas de logo sur les formulaires
  gouvernementaux (T4, RL-1, relevé d'emploi, relevé 31, bail officiel du
  TAL) ni sur les rapports internes.
- **Sauvegarde** (Paramètres → Sauvegarde, `lib/sauvegarde.js`) : les
  fichiers gardés dans la base (colonnes `Bytes` : documents de la
  Copropriété et de l'Immobilier, ententes et documents des Abonnements,
  imports bancaires…) s'écrivent en **base64** (`{ type: "Buffer", base64 }`,
  en-tête `octets: "base64"`, `lib/sauvegardeOctets.js`, vérifié par
  `npm run test:comptabilite`) plutôt qu'en liste de chiffres — un fichier
  environ trois fois plus petit ; la restauration lit les deux formats, donc
  aussi les anciennes sauvegardes.
- **Recherche rapide** (toutes les pages, bande du haut ;
  `app/components/RechercheRapide.js`) : « Rechercher… », **Ctrl+K** (⌘K sur
  Mac) ou la loupe au téléphone — un nom, un téléphone, une plaque, un NIV,
  un numéro de bon ou de facture, cherché partout à la fois
  (`/api/recherche`, `lib/rechercheRapide.js`) dans les seules sections que
  la personne peut ouvrir (mêmes règles que le menu ; à l'horodateur seul,
  les bons pas encore facturés) : clients, véhicules, bons, factures,
  soumissions, rendez-vous, pièces, commandes, fournisseurs, comptes à
  payer, pneus, employés ; locataires, immeubles, logements, réparations,
  demandes de location ; copropriétaires, occupants, bâtiments, unités,
  demandes et bons de travail ; troupeau ; abonnements et leurs factures.
  Accents, majuscules, tirets et espaces confondus ; un mot de type en tête
  le précise (« facture 4 », « unité 101 ») ; le plus pertinent d'abord, cinq
  par type, avec l'état de chacun. Aussi les **pages** et ce qu'on peut
  **créer** (bon, soumission, facture comptoir, client, pièce, pièce à
  scanner, rendez-vous…), par leur nom (`PAGES`,
  `lib/rechercheRapideCalculs.js` — y ajouter une nouvelle page) ; offert
  d'emblée à l'ouverture, ce qui remplace l'ancien bouton « + » flottant. Flèches et Entrée, Ctrl+Entrée dans un nouvel
  onglet ; vide, les six dernières fiches ouvertes d'ici, gardées sur
  l'appareil pour cette personne. Les mémos n'y sont pas cherchés. Vérifiée
  par `npm run test:recherche`, et par `npm run test:parcours` : chaque
  résultat offert à un rôle s'ouvre.
- **Page d'erreur** : une page qui plante est remplacée par une page au logo
  et à la couleur de l'installation (`app/error.js`,
  `app/components/PageProbleme.js`) — « Réessayer », « Retour à l'accueil »
  (pas sur les portails et documents envoyés, où l'on vouvoie :
  `PAGES_PUBLIQUES`) et une référence qui se retrouve dans le journal de
  Railway ; page introuvable pareille (`app/not-found.js`) ; toute l'appli
  en panne : `app/global-error.js`, avec ses propres styles. Page ouverte
  pendant une mise à jour de l'appli : rechargée toute seule
  (`useErreurPage.js`). Chaque **plantage est noté** (`lib/plantages.js`,
  réglage `journal_plantages`, calculs `lib/plantagesCalculs.js` vérifiés par
  `npm run test:abonnements`) : serveur (`onRequestError`,
  `instrumentation.js`) et navigateur (`/api/plantages`) — la page, la sorte
  d'erreur, le nombre de fois et quand, jamais un nom, un montant, un
  courriel, un identifiant ni un jeton ; lu par le parc des installations.
- **Notifications** (`/notifications`, `lib/notificationsVisuel.js`, vérifié
  par `npm run test:garage`) : sur le modèle des Bons de commande. En tête, le
  **bandeau photo** (`BandeauPhoto.js`) — un babillard de liège et la cloche
  du comptoir : un avis pas encore lu par feuille épinglée, les urgents
  d'abord, puis les plus récents (`avisPressants`) ; un clic l'ouvre ; tout
  lu, le babillard est vide —, la phrase et deux boutons, « Message à
  l'équipe » et « Tout marquer lu ». Dessous, une ligne dit si cet appareil
  reçoit les avis, avec « Activer » ou « Tester »
  (`ActivationNotifications`, réglage `bande`). **Quatre cartes** : pas
  encore lus, reçus en 7 jours, notifications activées dans l'équipe,
  prochain rappel (un employé : ses avis et ses appareils). Des **tuiles** :
  cédulées, qui les a activées, qui reçoit quoi — ou « Ce que je veux
  recevoir ». La **liste** des avis, jour par jour, avec une couleur par genre
  (clients, bons et pièces, logements, argent, équipe…), la recherche et les
  pas lus. À côté, l'**aperçu** (`ApercuAvis.js`, `?voir=`) : le texte au
  complet, pourquoi on le reçoit, le bouton qui mène au bon, à la facture ou
  au bail, et « Garder à lire ». Ouvrir un avis le marque lu. Au même endroit
  s'écrivent un message à l'équipe (`MessageEquipe.js`) et une notification
  cédulée, avec son prochain départ (`Cedulees.js`). **Qui reçoit quoi** : un
  rôle touché est enregistré tout de suite. N'y paraissent que les types
  d'avis qui ont un sens dans l'installation — sections présentes et modules
  actifs (`offertSi`, `typesOfferts`, `modulesDesTypes`,
  `lib/typesNotifications.js`) : l'Immobilier n'y voit ni bons, ni
  soumissions, ni pièces du garage, mais ses demandes de locataires, baux à
  surveiller et rappels de mémos.
- **Abonnements** (module, inactif par défaut, `/abonnements`, accès
  « Abonnements » ; calculs dans `lib/abonnementsCalculs.js`, vérifiés par
  `npm run test:abonnements` ; serveur `lib/abonnements.js`) : facturation
  récurrente d'un forfait propre à chaque client — **abonnement** (client
  de la fiche Client commune, personne-ressource et courriel de
  facturation, titre, **lignes** description × quantité × prix — forfait
  de base, options, utilisateurs supplémentaires —, mensuel au jour choisi
  du 1er au 28 ou annuel, début, délai de paiement, première période au
  prorata des jours au besoin, « client déjà en service » pour ne pas
  refacturer le passé, **nouveau contrat** — les N premiers mois (3 par
  défaut, 2 à 12, `Abonnement.moisAvance`) payés d'avance sur la première
  facture pour défrayer les coûts de création, la facturation reprenant au
  mois N + 1 (`periodeAvance`, `periodeAFacturer`, lignes « — 3 premiers
  mois, payés d'avance » ; mensuel seulement, fixé à la première facture) et
  mentionnés dans l'entente (`{avance}`, `texteAvance`, ajouté avant
  l'article 5 d'un texte type modifié qui ne l'a pas) ; actif, suspendu ou
  terminé) ; **installation du client** sur sa fiche (section « Installation », `InstallationClientAbo`, `enregistrerInstallation`, `/api/abonnements/clients/<id>/installation`) — le projet Railway (nom ou lien), deux adresses Railway (un clic les ouvre), le logiciel et la base de données, sans mot de passe (une adresse de base qui en contient un est refusée) ; **client supprimable** depuis sa fiche (`supprimerClientAbo`,
  `DELETE /api/abonnements/clients/<id>`) avec ses abonnements, ententes,
  factures et paiements — retirés des livres —, sa part des dépenses
  passant aux frais généraux ; ce qui part est dit avant de confirmer, et
  « SUPPRIMER » est à écrire s'il a payé quelque chose ; refusé s'il a un
  historique au garage ou une pièce en période verrouillée ; **factures**
  FA-001 (`FactureAbonnement`, à part des factures du garage) de chaque
  période ou ponctuelles (installation, formation…), émises une seule fois
  par période (garde sur `prochaineFacturation`), annulables sans paiement
  — la période se refacture si c'était la dernière ; **paiements** en
  virement, Interac, comptant, chèque… avec référence, paiement partiel et
  reçu en PDF ; PDF de la facture (`lib/pdfAbonnements.js`) avec les
  modes de paiement des Réglages. **Taxes** au choix (réglage
  `abo_reglages.taxes`, sans taxes par défaut — petit fournisseur sous
  30 000 $ : mention « Aucune taxe facturée » ; avec, TPS et TVQ aux taux et
  numéros des Paramètres). **Lettre d'entente** (`lib/ententeAbonnement.js`,
  texte type à 9 articles modifiable dans Réglages, rempli avec la fiche de
  l'abonnement, retouchable avant l'envoi) en PDF, **signée d'abord par
  le fournisseur** au besoin (« ✍️ Signer l'entente » sur l'entente en
  préparation : signature tracée ou la signature enregistrée de la personne
  connectée — Mon compte → Ma signature —, imprimée dans
  la case « Le fournisseur », PDF et empreinte refaits ; retirée si le texte
  change, `signerEntenteFournisseur`), puis **signée en ligne** par
  le client (`/entente/<jeton>`, lien personnel, signature au doigt,
  consentement, IP, empreinte SHA-256, certificat, copie signée par
  courriel ; une seule réponse). **Lettre de bienvenue** (section « Accès à
  l'appli » de la fiche de l'abonnement, `AccesAbonnement`,
  `envoyerBienvenue`, texte type `MODELE_BIENVENUE` modifiable dans
  Réglages, `lib/ententeAbonnement.js`, vérifié par
  `npm run test:abonnements`) : merci de nous faire confiance, avec
  l'adresse web de l'appli du client (Railway), son nom d'utilisateur et
  son mot de passe — envoyée par courriel quand l'entente revient signée si
  c'est coché (sinon un avis dans la cloche dit ce qui manque), ou sur
  demande ; aperçu avant l'envoi ; mot de passe chiffré
  (`lib/chiffrement.js`, clé tirée de `SESSION_SECRET`), jamais réaffiché,
  effacé dès que la lettre est partie. **Automatisations**
  (`lib/abonnementsAuto.js`, réglage `abo_automatisations`, une
  vérification par jour de 8 h à 18 h, « Vérifier maintenant ») : facture
  de chaque période émise toute seule, envoyée par courriel (seulement
  celles des 7 derniers jours : un rattrapage est signalé, pas envoyé),
  rappel unique N jours après l'échéance, avis dans la cloche (type
  `ABONNEMENTS`). **Note de facturation** sur la carte de chaque
  abonnement actif (tableau de bord, fiche du client) et sa fiche
  (`noteFacturation`, `lib/abonnementsCalculs.js`, vérifié par
  `npm run test:abonnements`) : 🔁 facturation automatique — prochaine
  facture émise le …, envoyée par courriel s'il y a lieu — ou ✋ manuelle ;
  pour un nouveau contrat, la facture des N mois d'avance puis « payé
  d'avance jusqu'au … » : la facture suivante n'est émise qu'au mois N + 1.
  Tableau de bord (`/abonnements`, `lib/abonnementsVisuel.js`, vérifié par
  `npm run test:abonnements`) : en tête, les factures à recevoir, la plus en
  retard d'abord ; quatre cartes (revenu par mois, à recevoir, en retard,
  encaissé ce mois-ci) ; des tuiles vers les autres pages ; puis **À faire**, du
  plus pressant au moins pressant (alertes du parc, factures en retard, périodes
  à facturer, factures jamais envoyées, ententes pas signées, réglages), les
  abonnements **actifs** ou **arrêtés**, et la recherche. À côté
  (`ApercuAbo.js`), la facture choisie — l'envoyer, la rappeler, son PDF — ou
  l'abonnement : son forfait, sa facturation, son entente, ses dernières
  factures, « Facturer la période ». **Les autres pages** suivent le même
  modèle (phrases et papiers du bandeau : `lib/abonnementsVisuel.js`) : bandeau
  photo, quatre cartes — un clic sur une carte filtre la liste quand il y a
  lieu —, les tuiles, puis la liste et, à côté, l'aperçu avec le bouton du
  moment. **Factures** (à recevoir, payées, toutes ; en retard, pas envoyées),
  **Clients** (abonnés, à recevoir, en retard, tous), **Dépenses** (toutes, à
  payer, frais généraux ; par genre et par client), **Rentabilité** (deux barres
  par client, facturé et dépensé, puis « Où va l'argent »), **Documents** (à qui
  chacun est parti), **Parc** (à voir, version en retard, à jour) et
  **Réglages**. Une **fiche** de client, d'abonnement ou de facture
  (`PageAbo.js`) a ses cartes à gauche — coordonnées, factures, entente, lettre
  de bienvenue, son appli… — et son résumé à droite ; « Modifier » ouvre ses
  champs au même endroit. Un nouvel abonnement et une facture ponctuelle se
  remplissent à gauche, leur total se calcule à droite. **Lien avec la
  comptabilité** (`/abonnements/comptabilite`, `lib/abonnementsCompta.js`,
  moteur commun `lib/lienCompta.js`) : option du forfait
  (`module_abonnements_comptabilite`, réglage `abo_comptabilite`) —
  factures au débit de « Comptes clients » (1100), au crédit de « Revenus
  d'abonnements » (4700) et de la TPS et TVQ à payer (2000, 2010, reprises
  au rapport de taxes) ; paiements au compte de banque choisi ; **dépenses**
  aux comptes à payer (ci-dessous).
  **Dépenses par client** (`/abonnements/depenses`, `DepenseAbonnement`,
  `PartDepenseAbonnement`, `lireDepense` dans `lib/abonnements.js`) : chaque
  facture d'un fournisseur (hébergement, services en ligne, nom de domaine,
  logiciels, sous-traitance, matériel, déplacements, autres —
  `CATEGORIES_DEPENSE_ABO`) avec son fournisseur — choisi, ou nommé et alors
  créé dans Fournisseurs —, n° de facture, total taxes incluses, TPS et TVQ
  payées (seulement si l'entreprise facture les taxes : elles sont alors
  récupérables), et **sa part pour chaque client** — montant à inscrire, ou
  laissé vide pour partager le reste en parts égales (`completerParts`,
  `repartirEgal`), « Tous les clients actifs » d'un clic ; ce qui n'est
  attribué à personne reste en **frais généraux**. Corriger, « Refaire le
  mois suivant », supprimer ; section Dépenses aussi sur la fiche du client
  (sa part). Avec le lien avec la comptabilité, chaque dépense devient une
  facture du fournisseur aux comptes à payer (`Depense.origine`
  `ABO_DEPENSE`, modifiée seulement dans les Abonnements, « déjà payée » à la
  saisie au besoin), au poste « Abonnements — … » de sa catégorie (5400 à
  5470, créés à la première synchronisation) avec la TPS et la TVQ payées
  (`lienCompta.js` reprend `tps` et `tvq` d'une facture voulue) : la fiche du
  fournisseur, le grand livre et l'état des résultats la reprennent.
  **Rentabilité par client** (`/abonnements/rentabilite`, `rentabilite`,
  `lib/abonnementsCalculs.js`, vérifié par `npm run test:abonnements`) :
  par période (ce mois-ci, le mois passé, 12 derniers mois, l'année, l'année
  passée, depuis le début, du … au …), le facturé de chaque client (avant
  taxes, factures annulées exclues) moins sa part des dépenses, sa marge et
  son taux — rentable dès 20 %, juste de 0 à 20 %, à perte sous 0 % ; frais
  généraux et « où va l'argent » par catégorie ; dépenses et marge de
  l'année aussi sur la fiche du client. Le portrait global (salaires, bureau,
  tout le reste) est à l'état des résultats et au bilan de la Comptabilité.
  **Documents envoyés** (`lib/abonnementsEnvois.js`, table `EnvoiAbo`) :
  chaque courriel des Abonnements — facture, rappel, entente à signer,
  copie signée, lettre de bienvenue, document de la bibliothèque — est
  noté (`envoyerEtJournaliser`) avec le destinataire, qui l'a envoyé,
  l'identifiant du courriel, la taille et l'empreinte SHA-256 du PDF joint
  et une copie du PDF ; un envoi refusé est noté « Non envoyé » avec la
  raison. Section **Documents** de la fiche du client
  (`documentsDuClient`, `lib/abonnementsCalculs.js`, vérifié par
  `npm run test:abonnements`) : tout ce qui lui a été envoyé, du plus
  récent au plus ancien, filtres par type, « ✅ PDF généré par le système
  et envoyé » avec nom, taille et empreinte, copie à ouvrir
  (`/api/abonnements/envois/<id>/pdf`) ; les envois faits avant le journal
  (factures, ententes, bienvenue) y paraissent aussi, d'après leurs dates.
  La **lettre de bienvenue** part aussi en PDF (`pdfLettre`,
  `lib/pdfAbonnements.js`), sans le mot de passe — il reste dans le
  courriel seulement. **Bibliothèque de documents** (menu 📁 Documents,
  `/abonnements/documents`, table `DocumentAbo`) : PDF explicatifs ajoutés
  par le fournisseur (titre, description, 15 Mo au plus), à remplacer,
  modifier ou supprimer ; « Envoyer à des clients » (un ou plusieurs PDF,
  clients cochés ou tous les actifs, message) — un courriel par client au
  courriel de facturation de son abonnement actif, sinon de sa fiche — ; à
  qui chacun a été envoyé ; aussi « 📎 Envoyer un document » sur la fiche
  du client.
  **Factures payables par carte** (module Paiement en ligne, Stripe ;
  `payerFactureAbo`, `lienPaiementAbo`, type `ABO_FACTURE`,
  `PaiementEnLigne.factureAboId` / `paiementAboId`,
  `FactureAbonnement.jetonPaiement`) : lien secret « payer par carte » dans
  le courriel et le PDF de chaque facture impayée, et « 💳 Copier le lien
  de paiement par carte » sur sa fiche ; page publique
  `/payer-facture/<jeton>` (solde, PDF, « Payer … par carte », jamais
  indexée) ; Stripe confirmé, le paiement s'inscrit tout seul sur la facture
  (mode Carte, référence Stripe, compte « Paiements en ligne (Stripe) »),
  reçu en PDF envoyé par courriel (type `RECU` des documents envoyés), avis
  dans la cloche, aux livres si les Abonnements sont reliés ; frais de
  Stripe en frais bancaires (5290) avec la Comptabilité.
  **Factures payables par virement Interac** (`lib/interac.js`, module
  `ABO`, réglage `abo_interac`, `DeclarationInterac.factureAboId`) :
  activé dans Réglages → Paiement par virement Interac (courriel où envoyer
  les virements, bénéficiaire, instructions) ; la page de paiement de la
  facture (`/payer-facture/<jeton>`, lien du courriel et du PDF — offert
  dès que la carte ou Interac l'est, `modesEnLigneAbo`,
  `libellePaiementEnLigne`) montre alors le bloc commun des portails
  (`PayerInterac.js` : « 💸 Faire le virement », message « Facture FA-… —
  client », « J'ai envoyé le virement »,
  `/api/paiement-en-ligne/abonnement/<jeton>/interac`) ; avis dans la cloche
  (type `PAIEMENT_INTERAC`) ; « ✓ Reçu » sur la fiche de la facture ou au
  tableau de bord inscrit le paiement (mode Virement Interac) avec son reçu
  par courriel, aux livres si les Abonnements sont reliés ; « Pas reçu »
  avec un motif, vu sur la page de paiement. Dans le PDF, le lien de
  paiement est sur sa propre ligne, cliquable, jamais coupé.
  **Factures prélevées automatiquement** (prélèvement bancaire préautorisé,
  module `ABO` de `lib/prelevements.js`, réglage `abo_prelevement` ; exige
  le Paiement en ligne et l'`acss_debit` de Stripe, comme la Copropriété) :
  activé dans Réglages → Prélèvement bancaire préautorisé, où se suivent
  aussi les adhésions et les derniers débits (`PrelevementsGestion`) ; le
  client adhère depuis la page de paiement d'une facture
  (`/payer-facture/<jeton>`, `/api/paiement-en-ligne/abonnement/<jeton>/prelevement`)
  ou par le **lien d'adhésion** de son abonnement
  (`/prelevement-abonnement/<jeton>`, `Abonnement.jetonPrelevement`,
  `/api/prelevement-abonnement/<jeton>`), copié ou envoyé par courriel
  depuis la section « 🏦 Prélèvement automatique » de la fiche de
  l'abonnement (`envoyerInvitationPrelevement`, type `PRELEVEMENT` des
  documents envoyés, `/api/abonnements/<id>/prelevement`) — accord de DPA
  « entreprise » (`typeTransaction`) signé sur la page de Stripe, une seule
  adhésion active par abonnement (`PrelevementBancaire.abonnementId`),
  annulable par le client sur ces pages ou par le gestionnaire. Ensuite,
  chaque facture de l'abonnement actif est prélevée à son échéance (de
  l'échéance à 5 jours après), son solde, une seule fois
  (`facturesAPrelever`, `lib/prelevementCalculs.js`, vérifié par
  `npm run test:abonnements` ; `DebitBancaire.factureAboId`, clé « FA-012 »,
  « FA-012 (2) » s'il est repris — `periodeDebit`) — pas une facture échue
  avant l'adhésion, ni une avec un virement Interac déclaré en attente ;
  le courriel et le PDF de la facture disent « sera prélevée le … » au lieu
  de « Pour payer », la page de paiement aussi, et la cache pendant un débit
  en cours (`etatPrelevementFacture` : prévu, en cours, reçu, refusé, hors) ;
  « Prélever maintenant » sur la fiche d'une facture échue avant
  l'adhésion ou dont le débit a été refusé (`preleverFactureAbo`,
  `/api/abonnements/factures/<id>/prelever`). Reçu : paiement inscrit sur
  la facture (mode `PREAUTORISE`, compte « Paiements en ligne (Stripe) »,
  `inscrireAbo`), reçu par courriel, livres si les Abonnements sont reliés,
  frais de Stripe en frais bancaires (`comptabiliserFraisStripe`) ; refusé :
  avis dans la cloche, la facture reste à recevoir. Pas de rappel de retard
  ni d'avis « en retard » pendant un débit en cours ; un client ne se
  supprime pas pendant un débit, et ses adhésions sont annulées chez Stripe
  à la suppression.
  **Factures et rappels par texto** (module Textos automatiques, Twilio ;
  `lib/abonnementsTextos.js`, texte `texteFactureSms` de
  `lib/abonnementsCalculs.js`, vérifié par `npm run test:abonnements`) : en
  plus du courriel, jamais à sa place — au **cellulaire de l'abonnement**
  (`Abonnement.contactTelephone`, « Cellulaire pour les textos »), sinon au
  téléphone de la fiche du client. Texte court : montant, période,
  échéance, lien de paiement en ligne s'il y en a un (« sera prélevée
  automatiquement le … » pendant un prélèvement prévu ; rappel : solde et
  date d'échéance), mention ARRET ajoutée. « 💬 Texter » et « 💬 Texter un
  rappel » sur la fiche d'une facture impayée
  (`/api/abonnements/factures/<id>/texto`) ; dans Réglages →
  Automatisations, « Envoyer la facture par texto » (avec la facturation
  automatique, factures de moins de 7 jours) et « Rappel par texto aux
  clients en retard » (même délai que le courriel) — `texteFacture`,
  `texteRappel` d'`abo_automatisations`, une seule tentative par facture
  et par sorte (`dejaTexte`). Chaque texto est gardé dans la table `Texto`
  (`factureAboId` : « · facture FA-… » dans la conversation, la réponse du
  client rattachée à sa facture), sur la fiche de la facture (Textos) et
  dans les documents envoyés du client (type `TEXTO`, échec compris).
  **Parc des installations** (réglage `parcInstallations` du profil, actif
  chez kontrolshop seulement ; Abonnements → 🛰️ Parc, `/abonnements/parc`,
  `lib/parcInstallations.js`, calculs `lib/parcCalculs.js` vérifiés par
  `npm run test:abonnements`) : l'appli de chaque client, d'après la section
  Installation de sa fiche — adresse Railway, **branche Git** (`client/<id>`),
  fréquence (chaque heure, une fois par jour pour une démo en veille, à la
  main) et **jeton de santé** (généré sur la fiche, gardé chiffré, copié dans
  la variable `JETON_SANTE` de son projet Railway). Chaque installation
  répond à **`/api/sante`** (`lib/sante.js`, commun à tous) : sans jeton,
  seulement « en ligne » et la base qui répond ; avec, la version qui roule
  (`RAILWAY_GIT_COMMIT_SHA`, branche, message, démarrée le), migrations
  appliquées et en attente, dernière sauvegarde automatique, utilisateurs
  actifs, modules actifs et plantages des 7 derniers jours — jamais de noms, de montants ni de courriels.
  GitHub (`GITHUB_TOKEN` en lecture seule et `GITHUB_DEPOT` chez kontrolshop)
  compare la version qui roule à `main` : à jour, ou N modifications en
  attente avec leur liste et « Comparer sur GitHub » ; « déploiement en
  cours » quand sa branche a avancé et que l'ancienne version roule encore
  (bloqué passé 50 minutes). Vérifié chaque heure par le planificateur ou
  d'un clic (une installation ou tout le parc) ; page en cartes avec filtres
  (À voir, Version en retard, À jour), carte « Son appli » sur la
  fiche du client. Alertes dans la cloche (type `PARC_INSTALLATIONS`, une fois
  par situation, et « de retour en ligne ») : hors ligne depuis 50 minutes,
  base qui ne répond pas, jeton refusé, migration échouée, sauvegarde en
  échec ou de plus de 48 h, déploiement bloqué, page qui plante (une fois par
  sorte de plantage et par version, `etatPlantages` ; les plantages de
  kontrolshop lui-même, tout de suite) — aussi dans « À faire » du
  tableau de bord. Colonnes `branche`, `surveillance`, `jetonSante`, `sante`,
  `horsLigneDepuis` et `alertes` d'`InstallationClientAbo`.
- **Documents** (module, `/gerant/documents`, `lib/documents.js` ; textes et
  calculs `lib/documentsVisuel.js`, vérifiés par `npm run test:documents`) :
  en tête, les lettres sur un bureau (image `lettres`), les plus envoyées
  devant. Quatre cartes : lettres prêtes, courriels du mois, pas rendus,
  lettres avec un mot à écrire. La liste (toutes, employés, clients, et la
  recherche) avec son usage de la dernière année (`usageModeles`, sans
  destinataires ni texte) ; à côté, l'aperçu : la lettre, ses champs en vert
  et ses passages [à compléter] en jaune, Rédiger, Modifier, et « À
  plusieurs » pour les clients. **Rédiger** (`rediger?modele=&pour=`) : à qui,
  le texte de cette lettre seulement, puis l'envoyer, l'imprimer ou
  l'enregistrer en PDF. **À plusieurs** (`envoi-groupe?modele=`) : les clients
  à cocher, ceux écartés (sans courriel, désabonnés), la lettre de chacun à
  relire. **Courriels envoyés** (`historique`) : tous, à plusieurs, pas rendus.
- **Atelier de démonstration** (Administrateur → Atelier de démonstration,
  `lib/atelierDemo.js`) : clients, véhicules, inventaire, fournisseurs, deux
  mécaniciens, bons à chaque étape, dix semaines de factures, soumissions,
  rendez-vous et inspections numériques (approuvée, envoyée avec un lien à
  essayer, en cours, et des points à revoir au rendez-vous de demain), des
  pneus entreposés (visibles avec le module Entreposage de pneus), à
  charger dans un atelier sans bon de travail puis à retirer
  d'un coup — pour présenter le modèle de base ou l'essayer. Offert seulement
  au modèle de base (réglage `atelierDemo` du profil, absent chez les
  clients). Les vrais dossiers ne sont pas touchés.
- **Paramètres et Administrateur** (`/gerant/parametres`,
  `/gerant/administrateur` ; phrases `lib/reglagesVisuel.js`, vérifiées par
  `npm run test:garage`) : même page partout — des écrans de réglage en tête
  (image `reglages`), quatre cartes, puis les **mêmes tuiles** d'une page à
  l'autre (`lib/menuReglages.js`, selon les accès et les sections présentes) :
  Paramètres, Accès, Inspections, Réservations, Tâches, Entreprise, Google,
  Sauvegarde, Administrateur. Les Paramètres sont en deux colonnes (taux,
  semaine, taxes et numéros ; tâches internes, grilles, calendrier,
  branchements) ; une barre au bas enregistre ce qui a changé. L'Administrateur
  montre les modules en liste, et à côté celui qu'on choisit : l'activer, le
  relier à la comptabilité, charger ou retirer sa démonstration. Ses pages :
  Entreprise, Google, Paiement en ligne, Textos, Sauvegarde, Réinitialisation
  (un mot à écrire avant d'effacer).
- **Signature et numéros d'employeur** (Paramètres, sous les taxes) : personne
  responsable qui signe les lettres de la section Documents, numéro d'employeur
  de l'ARC (T4, relevés d'emploi) et numéro de Revenu Québec (RL-1)
  (`entreprise_personne_responsable`, `entreprise_numero_arc`,
  `entreprise_numero_rq`, `lib/config.js`).
- **Rôles et accès** (Paramètres → Rôles et accès, `/gerant/parametres/acces`,
  développeur, niveau 4 et super-administrateur seulement — `peutGererRoles`,
  `lib/auth.js`, aussi pour les routes qui l'enregistrent — jamais un rôle
  plus élevé que le sien, grisé avec 🔒 ; l'ancienne adresse
  `/gerant/administrateur/acces` y mène) : ne montre que les sections de
  cette version — ni celles retirées du profil, ni celles d'un module
  inactif (`sectionsOffertes`, `lib/sectionsOffertes.js`, mêmes règles que
  le menu). Ce qui est coché pour une section cachée est gardé et revient
  si son module est réactivé. Un casier par rôle en tête (image `employes`),
  un tableau sections × rôles, et à côté qui a chaque rôle, et son nom à
  changer. Une case cochée compte tout de suite.
- **Page d'arrivée** (`pageAccueil`, `lib/accueil.js`) : après la connexion,
  ou quand une page est refusée, chacun arrive sur la page de son rôle
  (`accueilDuRole`, réglage `accueilGerant` du profil) s'il peut l'ouvrir,
  sinon sur sa première section permise, dans l'ordre du menu — puis
  Documents, Mes tâches, Notifications, et Mon compte en dernier recours.
  Mêmes règles que le menu (`lib/sectionsMenu.js`, liste commune), pour ne
  jamais l'envoyer vers une page qui la renverrait (l'appli se rechargeait
  en boucle) ; vérifié par `npm run test:garage`.
- **Sections retirées** (réglage `sectionsRetirees` du profil, vide au
  modèle de base) : sections absentes de l'installation pour tout le monde,
  développeur compris — menu, pages et Paramètres → Rôles et accès
  (`aAccesSection`, `lib/auth.js`). Les démos Ferme, Immobilier et
  Copropriété retirent celles du garage (`SECTIONS_GARAGE` : bons et factures, clients,
  calendrier, horodateur, inventaire, pneus, jobs, productivité, vue
  d'ensemble) ; à reprendre pour un vrai client éleveur, propriétaire ou
  syndicat. **Paramètres** n'y montre que ce qui les concerne, selon les
  sections présentes (`sectionRetiree`, `lib/client.js` ;
  `app/gerant/parametres/page.js`) : coût horaire des employés (taux de
  paie par défaut), horaire de travail attendu, taxes, sauvegarde et à
  propos ; avec l'horodateur (la Ferme), les heures d'ouverture (rappel des
  poinçons oubliés, feuilles de temps) et les tâches internes, aux textes de
  la Ferme ; avec les mémos (Immobilier, Copropriété), les Textos
  automatiques réduits à « Envoyer depuis l'appli » — sans le taux facturé
  au client, le coût réel et la marge par heure, la réservation en ligne,
  la synchronisation du calendrier, QuickBooks, les grilles d'inspection,
  le paiement en ligne, les sites de pièces ni PartsTech. La Ferme garde
  l'**horodateur** (`SECTIONS_GARAGE_FERME`) : les employés y pointent leurs
  quarts et leurs tâches internes (soins du troupeau, foins, entretien des
  bâtiments) ; sans atelier (section « operations » retirée), l'horodateur
  montre en tête la scène de la déclinaison (`SceneDeclinaison.js`, la
  ferme) et ni bons de travail ni bons à venir.
- **Vue d'ensemble** (`/gerant`, `lib/ensembleVisuel.js`, vérifié par
  `npm run test:garage`) : garage et VR. En tête, le **tableau de bord** d'une
  auto, ou d'un motorisé en VR (`BandeauEnsemble.js`, image `ensemble`) : le
  cadran des revenus du mois (zone verte après le seuil de rentabilité), six
  voyants qui s'allument quand il y a quelque chose à voir — un clic l'ouvre —,
  le cadran de l'argent en banque (rouge sous un mois de dépenses, vert dès
  trois : `echelleBanque`) et le petit cadran du bénéfice du mois, zéro en
  haut et la perte à gauche (`echelleBenefice`). Il montre toujours le mois en cours. À gauche, la
  phrase du jour et le menu « Nouveau ». Quatre chiffres : revenus, bénéfice,
  à recevoir, en banque ; sans comptabilité (module inactif et aucune
  écriture), à recevoir et à payer seulement. Dessous, avec
  `depotsTravauxEnCours`, la carte **« Travaux en cours »**
  (`CarteTravaux.js`) : les bons en attente et en cours, leur valeur à ce
  jour et les dépôts reçus sur ceux-ci, avec les clients qui les ont faits.
  Trois vues (`VuesEnsemble.js`) : **Aujourd'hui** (l'urgent, à prévoir, les
  travaux en cours avec le temps fait sur le temps prévu — un chrono de plus
  de 8 h ressort en orange, de 10 h en rouge —, les VR à vendre avec
  `vehiculesAVendre`, le conseil du mois), **Argent** (douze mois de revenus et de dépenses, et la
  santé financière avec ses cinq mesures) et **Rentabilité** (sur chaque
  100 $ facturés, d'où vient l'argent, où il va ; le mois ou l'année). La vue
  et le mois restent dans l'adresse (`?annee=&mois=&vue=&periode=annee`).
  À côté, l'**aperçu** (`ApercuEnsemble.js`) agit sur ce qui est choisi :
  appeler un client en retard ou lui écrire, corriger une sortie oubliée
  (`SortieOubliee.js`, commun aux Employés), voir ce qui restera en banque
  après les factures à payer… Liens et boutons ne mènent qu'où la personne a
  accès. Le **seuil de rentabilité du mois en cours est une estimation** : ses
  frais ne sont pas tous entrés, alors la moyenne des trois derniers mois
  actifs sert de repère (`seuilDuMois`) ; un mois fini prend ses vrais
  chiffres. **L'œil** du bandeau rend tous les montants flous, comme dans la
  Comptabilité (« ••• $ » dans les bulles), et l'appareil s'en souvient ; les textos au
  client gardent le vrai montant. Même œil aux Bons de commande, retenu à
  part (`app/components/Montants.js`, `lib/montantsCaches.js`).
- **Bandeau des sections communes** (`BandeauSection`) : la couleur et la
  silhouette de la déclinaison (`secteurMarque` : atelier orange du garage,
  VR dorés du Premium, grange de la Ferme, plex de l'Immobilier, tours de la
  Copropriété).
- **Atelier illustré** (`AtelierIllustre.js`, `lib/garageVisuel.js`, vérifié
  par `npm run test:garage`) : l'atelier dessiné, enseigne au nom de
  l'entreprise, à la connexion (`SceneDeclinaison.js`), en tête des documents
  et au portail du client ; autos, ou motorisés et roulottes pour un garage de
  VR (`typeVehicules`), avec sa cour de vente : fanions et enseigne
  « À VENDRE » ; pneus empilés en saison (bonbonnes de propane en VR), neige
  l'hiver, ciel selon l'heure.
- **Horodateur** (`/mecanicien`, `lib/horodateurVisuel.js`, vérifié par
  `npm run test:garage` ; données : `lib/tableauHorodateur.js`) : garage et
  VR. En tête, le **bandeau photo** (`BandeauHorodateur.js`) : l'horloge à
  pointer, à l'heure, avec sa carte (arrivée, temps travaillé), et le râtelier
  des cartes de temps, une par chrono en marche — les retards d'abord pour le
  gérant, la sienne d'abord pour un mécanicien ; une auto dans l'atelier, ou un
  motorisé en VR. Les boutons du bandeau pointent le quart (module Pointage de
  quart) : arrivée, pause, dîner, retour, départ — pause, dîner et départ
  arrêtent les chronos. **Quatre chiffres**. **Trois vues** (`?vue=`) :
  **L'équipe** (gérant) — qui dépasse le temps prévu, qui est sur un bon ou une
  tâche interne, qui n'a pas de chrono, le personnel au poste (bureau,
  comptoir : `tientUnChrono`), qui est attendu, qui a fini, puis les bons à
  continuer et à commencer ; **À faire** — les tâches internes d'abord (demandé
  par le propriétaire), son travail en cours, le dernier à
  reprendre, ce que le calendrier lui réserve, les bons commencés sans
  personne, ceux à commencer (les plus vieux d'abord), ceux des autres
  (« Aider »), les bons prêts et ceux à venir, avec
  Démarrer ou Arrêter sur chaque ligne ; **Ma journée** — la journée heure par
  heure et la semaine. À côté (`ApercuHorodateur.js`), le travail choisi : son
  chrono à la seconde, les travaux du bon, les pièces, Photo et Ouvrir le bon.
  **Au téléphone, la place va aux travaux** (demandé par le propriétaire) : ni
  image ni phrase, les boutons du quart sous une ligne (arrivée, temps
  travaillé), son chrono, les quatre chiffres du gérant serrés sur une rangée,
  la recherche derrière sa loupe ; la page s'ouvre sur À faire, pour le gérant
  aussi. **Les retards sont pour
  le gérant** : un mécanicien voit qui est sur quel bon et depuis quand, pas le
  temps prévu d'un autre qui l'a dépassé (`sansRetard`, appliqué au serveur) ;
  il voit le sien. Démarrer et Arrêter disent leur intention au serveur
  (`action`) : appuyer deux fois ne repart pas le chrono. Sans atelier (la
  Ferme), la page des quarts et des tâches internes (`SansAtelier.js`), sans son
  dessin au téléphone.
- **Nouveau bon de travail** (`/secretaire/nouveau`) : le bandeau des Bons, où
  le bon qu'on remplit s'écrit à mesure sur la première planchette
  (`BandeauNouveauBon.js`), devant les bons ouverts. À gauche, le client cherché
  par nom, téléphone ou plaque (`ClientDuBon.js`), son véhicule — au-delà de
  six, les autres se déplient — et les travaux, une image par ligne, Entrée
  passant à la suivante (`TravauxDuBon.js`) ; à côté, le bon à créer avec la
  photo ou le dessin du véhicule, sa dernière visite et sa date
  (`ApercuNouveauBon.js`, `/api/vehicules/fiche`). Au téléphone, le formulaire
  d'abord et le bouton à la fin. La **facture comptoir**
  (`/secretaire/comptoir`) a la même page, sans véhicule ni date, avec le
  bandeau des Factures.
- **Nouvelle soumission** (`…/soumissions/nouvelle`, et sa modification) et
  **nouveau rendez-vous** (`/secretaire/calendrier/nouveau`) : le modèle du
  nouveau bon, avec le bandeau de leur liste (`papierSoumission.js`,
  `panneauReserve.js`) et ses pièces (`ClientDuBon.js`, `Etape.js`). La
  soumission a ses travaux avec temps, barème et pièces (`TravauxEstimes.js`)
  et son total qui se calcule à côté (`ApercuEstime.js`) ; le rendez-vous, les
  cases libres du jour. **Nouvel employé** : un seul panneau en trois colonnes
  (`FormulaireEmploye.js`), vu d'un coup d'œil à l'ordinateur.
- **Bons de commande / Factures** (`/secretaire`) : tout sur une
  page, comme l'onglet Factures. En tête, le **bandeau photo**
  (`BandeauBons.js`) : les bons ouverts sur les planchettes devant l'atelier —
  une auto, ou un motorisé pour un profil VR (`typeVehicules: "vr"`) —, un de
  chaque étape d'abord (`choisirPlanchettes`) ; la phrase dit quoi facturer et
  qui attend depuis le plus longtemps, et « **Nouveau bon** » offre aussi la
  soumission et la facture comptoir. L'**œil**, à côté, rend flous les montants
  de la page (cartes, tableau, listes, aperçu), pas celui que demande la
  confirmation d'une facture ; l'appareil s'en souvient. **Quatre chiffres** (`ChiffresBons.js`,
  avec taxes) : soumissions en attente ou approuvées, travaux ouverts, bons
  prêts à facturer, facturé du jour et de la semaine — un clic sur les trois
  derniers filtre la liste, sur le premier ouvre les Soumissions. **Tableau**
  (`BonsClient.js`) : quatre colonnes — Planifié, En attente, En cours,
  Facturé —, une à la fois au téléphone. Une couleur franche par étape
  (violet, orange, bleu, vert ; vert lime pour un bon prêt), les mêmes au
  Calendrier (`ETATS_BON`, `ETATS_RDV`). Un bon prêt reste en tête de « En
  cours », en vert, marqué « Prêt à facturer », jusqu'à sa facture ; Facturé
  montre les bons des sept derniers jours (huit au plus), avec leur paiement,
  mais descend toujours au moins aussi bas que la plus longue des trois autres
  colonnes, avec des bons plus anciens au besoin (`useColonneFactures.js`) ;
  la suite est dans la vue Facturés. Chaque carte montre la pièce du travail
  (`public/pieces/`, choisie d'après ses mots par `lib/visuelBon.js`, avec
  auvent, climatiseur, propane… pour les VR), le client, le travail, le
  véhicule, le temps fait sur le temps prévu, « Pièce à recevoir » s'il y a un
  B/O, et le montant. Aussi en **Liste** (avec des pastilles par étape) et
  **Facturés** (ce mois-ci, puis un dossier par mois passé) ; la recherche
  trouve un numéro, un client ou un véhicule, dans tout l'historique.
  **Temps et montant prévus** (`lib/suiviBon.js`) : le temps de la soumission
  acceptée, sinon le temps habituel de l'atelier (`lib/baremeTemps.js`) ; tant
  qu'un des travaux est au temps inconnu, le montant est celui à ce jour. Un
  bon prêt montre toujours le montant exact de sa facture. **Un clic sur un
  bon ouvre son aperçu** (`ApercuBon.js`, `GET /api/bons/<id>`,
  `lib/tableauBons.js`), à droite du tableau dès 1280 px d'écran, en panneau à
  la tablette, plein écran au téléphone : client, véhicule, étapes, temps,
  travaux et pièces comme sur la facture, sous-total, taxes, total (prévu
  tant que les travaux ne sont pas finis, `compteBon`), dépôts en moins et
  reste à payer, dernière visite — avec
  Marquer prêt, Facturer (bloqué avec la raison si une pièce est à recevoir ou
  si un chrono tourne), Aviser, Imprimer et Ouvrir le bon. **Photo du
  véhicule**, jamais celle d'un autre sans le dire : 1. celle prise à
  l'arrivée, sinon à une visite précédente du même véhicule ; 2. sinon une
  photo libre du même modèle sur Wikimedia Commons (`lib/photoModele.js`),
  marquée « Photo du modèle », avec son auteur — cherchée par le navigateur
  avec la marque, le modèle et l'année seulement, gardée un mois sur
  l'appareil ; 3. sinon, au moindre doute, le dessin de son genre
  (`public/vehicules/`). « Ajouter une photo » dans toutes les versions ; les
  cinq cases de l'arrivée restent au profil `photosArrivee`, et paraissent sur
  la fiche d'un bon qui a déjà une photo. Calculs et textes
  (`lib/bonsVisuel.js`) vérifiés par `npm run test:garage`. Onglets, filtres
  et vue choisis dans la couleur de la déclinaison (`FOND_MARQUE`,
  `StyleSection.js`) ; les onglets sont sans leur bandeau
  (`OperationsTabs bandeau={false}`).
  **Fiche d'un bon** (`/bons/<id>`, `app/bons/BonDetailClient.js`, un fichier
  par morceau dans `app/bons/`) : tout tient en une page courte, une tâche
  ouverte à la fois. En tête, le **bandeau** (`BandeauBon.js`) : la photo du
  véhicule comme dans l'aperçu (prise à l'arrivée, à une autre visite, sinon
  du même modèle, sinon l'atelier), où en sont les travaux en une phrase
  (`phraseFicheBon`), Imprimer, Envoyer au client et « ••• » (travail en
  déplacement, supprimer) ; un clic sur la photo ouvre celles de l'arrivée.
  Puis, dans l'ordre : l'**inspection** sur une ligne, un bouton par grille
  (`CarteInspection.js`, `nomCourtGrille`) ; les **pièces**
  (`PiecesBon.js`) et le **hors inventaire** (`PiecesHorsInventaire.js`) côte
  à côte, chacun son total — les pièces sont celles du bon, sans tâche à
  choisir, et la facture les regroupe dans une section « Pièces » après les
  travaux (`piecesEnHautDuBon`, activé partout ; `AjoutPiece.js`,
  `RetourPiece.js`) ; les
  **travaux** (`TacheBon.js`) : une ligne par tâche (où elle en est, temps
  fait sur temps prévu), qui s'ouvre sur poinçon, photo, pièce, notes et
  temps, le reste dans « ••• » ; enfin, une rangée chacun (`RangeeBon.js`),
  les pièces à commander, les pneus entreposés et la note interne. Au
  téléphone aussi, les pièces sont en haut, avant les travaux. À droite, **Client et
  facturation** (`PanneauBon.js`, `SuiteFacture.js`) : les étapes, le client,
  le véhicule et la date (`FicheBon.js`, un crayon pour corriger), le compte
  (`detailTotalBon`, le même que la facture) — sous-total, taxes, total,
  puis dépôts ou paiements en moins jusqu'au reste à payer —, escompte, taux
  horaire, rentabilité (`coutsBon`), et la suite logique en un
  bouton : Marquer prêt, Facturer, Encaisser (`actionPrincipale`). Sous
  1280 px, ce panneau s'ouvre par-dessus la page, et une barre au bas garde
  le total et ce bouton en vue. **Prêt** avant la facturation
  (`BonTravail.pretLe`, `/api/bons/<id>/pret`) : « Marquer prêt », ou
  « Aviser » le client par courriel ou par texto, qui marque aussi le bon
  prêt (`BoutonsAvisPret`, `AvisPret.js`) ; l'état de l'avis reste sous les
  étapes (`etatAvisPret`), et « Remettre en cours » sous les boutons ; un
  chrono qui repart sur le bon le remet en cours ; prêt aussi au tableau des
  bons, à l'horodateur et chez le client. Le comptoir garde sa fiche sobre :
  pièces, puis services et main-d'œuvre (`LignesService.js`). **Ordre des
  tâches** : « Monter » et « Descendre d'un rang » dans « ••• » tant que le
  bon n'est pas facturé — le numéro est la place de la tâche, il se suit
  donc tout seul (1, 2, 3…), et l'ordre est le même à l'horodateur, à
  l'impression, sur la facture et au portail (`Probleme.ordre`,
  `ORDRE_TACHES`, `lib/ordreTaches.js`, vérifié par `npm run test:garage` ;
  une tâche ajoutée arrive à la fin).
  **Barème de temps appris de l'atelier** (`lib/baremeTemps.js`, données
  `lib/baremeTempsDonnees.js`, vérifié par `npm run test:garage`) : le temps
  réel des tâches des bons facturés des deux dernières années (somme des
  poinçons terminés, tous employés ; lignes de pièces, poinçons de moins de
  3 minutes et temps aberrants écartés, gardé 10 minutes en mémoire) ; deux
  travaux sont semblables quand leurs descriptions partagent assez de
  mots-clés (accents, pluriels et synonymes du métier confondus —
  « Chgt huile + filtre » = « Changement d'huile et filtre » ; verbes
  génériques et type de véhicule à demi-poids). Temps habituel = médiane des
  30 dernières fois (au moins 3), fourchette du quart le plus rapide au quart
  le plus lent, temps proposé au quart d'heure, et le même chiffre sur la
  marque du véhicule quand il y a assez d'exemples. **Soumission** : sous le
  temps estimé de chaque tâche (`IndiceBareme.js`, `GET /api/bareme-temps`),
  avec « Utiliser » et un mot si le temps saisi s'en écarte ; **fiche du
  bon** : dans « Temps » de chaque tâche (le bon lui-même écarté), « Déjà
  au-delà du temps habituel » au besoin ; **page Barème de l'atelier**
  (`/secretaire/bareme-temps`, accès « Opérations », lien depuis les
  Soumissions) : en tête, les travaux les plus fréquents épinglés au panneau
  d'outils (image `bareme`), et quatre cartes (travaux connus, tâches
  analysées, le plus long, ceux dont le temps varie) ; puis la liste des types
  de travail (`typesDeTravaux`, les plus fréquents ou les plus longs) et, à
  côté, celui qu'on choisit : temps habituel, fourchette, temps proposé,
  dernières fois ; **PDF du barème** (`/api/bareme-temps/pdf`,
  `lib/pdfBareme.js` : d'où viennent ces temps, puis un travail par ligne —
  fois, temps habituel, fourchette, proposé, dernière fois).
  **Accueil des Soumissions** (`/secretaire/operations/soumissions`) : sur le
  modèle des Bons de commande. En tête, le **bandeau photo**
  (`BandeauPhoto.js`) : les soumissions les plus pressantes à signer (un clic
  ouvre leur aperçu) et le taux d'acceptation sur l'écran du téléphone, avec
  la phrase (approuvées à mettre en bon, clients à relancer), Nouvelle
  soumission et le Barème de temps. **Quatre chiffres**
  (`ChiffresSoumissions.js`) : à envoyer, chez le client, approuvées et taux
  d'acceptation (soumissions créées depuis 90 jours, et mois par mois) — un
  clic filtre la liste ou ouvre les acceptées. **Le tableau**
  (`SoumissionsClient.js`), une colonne par étape : À envoyer, Envoyées, À
  relancer (sans réponse depuis plus de 7 jours, `RELANCE_JOURS`),
  Approuvées ; la plus récente d'abord, 12 cartes par colonne et le reste
  dans la liste ; une étape à la fois au téléphone. Au choix : la **liste**,
  avec ses pastilles (dont les refusées), et les **Acceptées** (bon créé,
  facturée, facture annulée ; `?vue=acceptees`), ce mois-ci puis un dossier
  par mois passé, chargé à l'ouverture. La recherche couvre tout
  l'historique (`GET /api/soumissions`). **L'aperçu**
  (`ApercuSoumission.js`, `GET /api/soumissions/<id>`, `?voir=<id>` — les
  avis de réponse d'un client y mènent) : le véhicule, comme sur un bon
  (`FicheVehicule.js`, `lib/apercuVehicule.js` : sa vraie photo, sinon une
  photo du même modèle signalée comme telle, sinon le dessin de son genre),
  l'étape, la signature et le message du client, les travaux (« non retenu »
  pour ceux qu'il a décochés), le total et les dépôts. On y envoie ou relance
  par courriel ou texto (`BoutonsEnvoi.js`), copie le lien, crée le bon — ou
  facture directement, profil `soumissionFacturerDirect` : ses boutons sont
  alors en tête sur chaque soumission en attente, approuvée ou non —, encaisse
  ou retire un dépôt, modifie, supprime, remet en attente. **Envoyée** : par
  courriel, par texto, ou lien copié puis « C'est envoyé »
  (`Soumission.envoyeeLe` et `envoyeeA`). États, textes et calculs :
  `lib/soumissionsVisuel.js`, vérifié par `npm run test:garage` ; données :
  `lib/tableauSoumissions.js`.
  **Onglet Factures** (`/secretaire/factures`) : tout sur une page. En tête,
  le **bandeau photo** (`BandeauFactures.js`) : les factures à encaisser, la
  plus ancienne d'abord, à côté du terminal qui affiche l'encaissé du mois ;
  la phrase dit qui relancer en premier, et « **Nouvelle facture** » offre la
  facture comptoir ou les bons prêts à facturer. **Quatre chiffres**
  (`ChiffresFactures.js`) : facturé ce mois et encaissé ce mois (avec les six
  derniers mois et l'écart avec le mois passé), à encaisser et en retard — un
  clic sur ces deux-là filtre la liste. Encaissé : sans le crédit client
  appliqué ni le coûtant d'un véhicule à vendre. **La liste**
  (`FacturesClient.js`) : le choix Impayées / Payées / Annulées / Toutes
  (gardé dans l'adresse `?vue=`), la recherche, qui signale ce qui est dans
  les autres vues, et pour les impayées des pastilles : âge depuis
  l'émission (0–30 jours, 31–60, 61–90, plus de 90), paiement partiel, à
  remettre. **Échéance** : 30 jours après l'émission (`RETARD_JOURS`,
  `lib/facturesVisuel.js`), en rouge une fois passée. Les impayées, la plus
  ancienne d'abord ; les autres vues, ce mois-ci puis un dossier par mois
  passé, chargé à l'ouverture. **Un clic sur une facture ouvre son aperçu**
  (`ApercuFacture.js`, `GET /api/factures/<id>`) : client, véhicule, lignes,
  totaux, paiements — les mêmes lignes et montants que la facture imprimée
  (`lib/apercuFacture.js`, à garder pareil à `lib/pdfFacture.js`) —, avec
  Encaisser, Envoyer, Imprimer et Ouvrir le bon. À droite de la liste dès
  1280 px d'écran, en panneau à la tablette, plein écran au téléphone. En
  bas, les **douze derniers mois** : facturé par mois, moyenne et délai de
  paiement (jours entre l'émission et le dernier paiement, factures payées
  depuis un an). Calculs vérifiés par `npm run test:garage`. Recherche
  commune aux Soumissions, Bons et Comptes à payer : `BarreListe.js`.
  **Rapport de ventes** (`/secretaire/factures/rapport-ventes`) : les ventes
  d'une période par jour, semaine ou mois, main-d'œuvre et pièces ; PDF et CSV.
  **Bandeau photo** (`BandeauPhoto.js`, Bons, Soumissions, Factures,
  Comptes à payer, Inventaire, Fournisseurs, Clients, Calendrier, Employés, Pneus, Notifications,
  Rappels d'entretien, Textos, Jobs en déplacement, Véhicules à vendre,
  Abonnements, Documents, Barème, Paramètres, Administrateur, Mon compte,
  et les pages de la Comptabilité et de la Paie) : une image réaliste
  de la situation, environ 220 pixels de haut, où les vraies données de l'installation sont imprimées sur les
  papiers ; un clic sur un papier ouvre sa fiche. Une image par nombre de
  papiers (`public/bandeaux/`, sources et façon de les refaire :
  `public/bandeaux/SOURCES.md`), une version étroite au téléphone et à la
  tablette ; position des papiers et des écrans dans `lib/decorsBandeaux.js`.
- **Une page au nouveau format** : en tête le bandeau photo, quatre cartes
  (`CarteBarres.js`), une rangée de tuiles vers les pages voisines, puis la
  liste et, à côté, l'aperçu de ce qu'on choisit avec le bouton du moment ; une
  fiche a ses cartes à gauche et son résumé à droite. Le cadre est commun :
  `app/components/CadrePage.js` (`Page`, `Fiche`, `Creation`, `Liste`, `Rang`,
  `Cote`), `PiecesPage.js` (`Section`, `Champ`, `Details`, `useAgir`…) et
  `TableauPage.js` ; par section : `PageCompta.js`, `PagePaie.js`, `PageAbo.js`.
  Les rapports à imprimer gardent leur mise en page de papier.
- **Sections communes** (Clients, Fournisseurs, Employés, Comptabilité,
  Paramètres… — `StyleSection.js`, partagé par tous les écrans) : tuiles
  d'icône pleines comme celles du menu (`styleTuile` : titres de panneaux,
  cartes-liens), tuiles de chiffres au fond teinté, bouton principal
  (`BoutonPlein`) et bouton contour dans la couleur de la déclinaison,
  avatars colorés selon le nom avec une pastille rouge s'il reste un solde
  ou une facture à payer (`Avatar` ; couleur du rôle pour les employés),
  cartes cliquables qui se soulèvent au survol ; **largeur des pages** :
  `.conteneur-page` (et `-large`) s'élargit jusqu'à 1400 px dès 1200 px
  d'écran, comme le Calendrier — formulaires et réglages gardent 820 px
  (`.conteneur-formulaire`, globals.css) ; choix actifs (onglets,
  filtres) sur `--fond-marque` (globals.css), au lieu de l'ambre.
- **NIV scanné au téléphone** (formulaire du véhicule, `ChampsVehicule.js`) :
  bouton « 📷 Scanner » à côté du NIV — ouvre d'abord la plaquette du
  pare-brise (bande à viser, plus bas), avec « Lire plutôt le code-barres de
  la porte » : la caméra lit alors le code-barres de l'étiquette du cadre de
  porte (code 39, préfixe « I » enlevé), le code du
  pare-brise ou du certificat (Data Matrix, QR, PDF417) ; le NIV en est tiré
  (`nivDepuisCode`, `lib/vehicules.js`, vérifié par `npm run test:garage`)
  puis décodé tout seul. Un autre code laisse la caméra ouverte avec un
  message (« Lire plutôt la plaquette du pare-brise » y ramène). La plaquette
  (`PhotoNiv.js`) : caméra en direct avec une **bande à viser**, seule la
  bande est lue (le reste du pare-brise donnait de faux NIV) — par Google
  Cloud Vision (`/api/vehicules/niv/photo`, clé de Google — adresses, API
  « Cloud Vision API » à activer), sinon par Tesseract.js dans le téléphone
  (bande agrandie, noir et blanc, à l'endroit et inversée) ; le NIV est tiré
  du texte (`nivDepuisTexte` : un mot de 17 caractères, ou des mots voisins
  seulement si le chiffre de contrôle concorde, jamais un bout de texte
  collé ; O et Q lus pour 0, I pour 1, positions 9 et 15 à 17 en chiffres)
  et confirmé avant d'être inscrit.
- **Clients** (`/secretaire/clients`, `lib/clientsVisuel.js`, vérifié par
  `npm run test:garage`) : sur le modèle des Fournisseurs. En tête, le
  **bandeau photo** (`BandeauPhoto.js`) — le tableau des clés : une clé par
  client dont le véhicule est chez nous, depuis le plus longtemps (nom,
  véhicule, nombre de jours), des clés de VR pour la déclinaison VR —, la
  phrase et deux boutons : « Nouveau client » et « Rendez-vous ». Puis
  **quatre cartes** (attendus d'ici deux semaines, à recevoir, à relancer,
  nouveaux de l'année ; un clic filtre la liste) et une rangée de **tuiles** :
  rappels d'entretien, comptes à recevoir, liste des clients. La page s'ouvre
  sur la **liste** : tous, de A à Z, avec leur situation et ce qu'ils ont payé cette
  année, 100 à la fois ; la recherche (nom, téléphone, plaque ou VR, NIV,
  numéro de bon ou de facture) y mène. À côté, le **tableau** : attendus (rendez-vous à venir, ou bon prévu un autre jour), chez nous (bon
  ouvert), à recevoir, à relancer. Le même client peut être dans plusieurs
  colonnes. Les quatre villes les plus
  nombreuses en boutons, les autres ensemble ; accents et majuscules
  confondus (`cleVille`). Le véhicule est un dessin de son genre, ou sa
  vraie photo quand il y en a une d'une arrivée.
  Un **rendez-vous pris en ligne** n'est relié à personne : le client est
  reconnu au même nom et au même téléphone ou courriel (`clientDuRendezVous`)
  — au moindre doute, il est compté à part, « sans dossier ».
  À droite, l'**aperçu** (`ApercuClient.js`, `?voir=`,
  `GET /api/clients/<id>`) : ses véhicules, puis selon la situation son
  rendez-vous, son bon travail par travail, ses factures impayées (à cocher,
  encaissées d'un coup : la plus ancienne d'abord, le surplus en crédit,
  `POST /api/clients/<id>/encaisser`) ou sa dernière visite ; ce qu'il a payé
  par année, le rythme de ses visites et son délai de paiement habituels (des
  médianes), sa garantie, son crédit. Un seul gros bouton : ouvrir son bon,
  voir le bon, encaisser ou préparer le rappel. **Le rappel d'entretien se
  lit au complet avant de partir** : rien n'est envoyé sans un dernier clic.
  **Rappels d'entretien** (`/secretaire/clients/rappels`,
  `lib/rappelsVisuel.js`, vérifié par `npm run test:garage`, données
  `lib/tableauRappels.js`) : en tête, les cartes de rappel des clients vus il y a
  le plus longtemps ; quatre cartes (à relancer, à appeler faute de courriel,
  rappelés en un an, revenus après un rappel) ; un seul courriel par client,
  tous ses véhicules ensemble. À cocher, puis « Relire et envoyer » les montre un
  à un avant l'envoi. « Déjà joint » sort quelqu'un de la liste sans rien
  envoyer, et s'annule. Le délai, le lien et l'envoi automatique se règlent à
  côté.
  Le nouveau bon et le nouveau rendez-vous s'ouvrent avec le client déjà
  choisi (`?client=<id>`).
- **Fournisseurs** (`/gerant/fournisseurs`, `lib/fournisseurVisuel.js`,
  vérifié par `npm run test:comptabilite`) : sur le modèle de
  l'Inventaire. En tête, le **bandeau photo** (`BandeauPhoto.js`) — les
  camions des trois livraisons attendues les plus pressées (fournisseur,
  commande, jour d'arrivée ou « En retard »), à côté de boîtes et de pneus,
  ou de propane pour la déclinaison VR —, la phrase et trois boutons :
  « Nouveau » (fournisseur), « Commander » (« Facture » sans l'Inventaire) et
  « Comptes à payer », toujours à côté. Puis **quatre cartes** (à
  commander, en route, à payer, achats de l'année à côté des mois d'avant ;
  un clic filtre la liste) et une rangée de **tuiles** : commandes de pièces,
  recherche d'une pièce chez tous, liste des fournisseurs, désactivés. La page
  s'ouvre sur la **liste** : tous, les plus gros achats de l'année d'abord ; la recherche (nom, téléphone, ville, pièce)
  y mène. À côté, le **tableau** : à commander, en route, à
  payer, à jour. Une carte est une chose à faire : le même fournisseur peut
  être dans plusieurs colonnes. Chacun a l'image de ce qu'il vend
  (`vignetteFournisseur`, `lib/visuelBon.js`) : d'après son nom, sinon la
  plupart de ses pièces, sinon ses factures. Pastilles par genre de marchandise.
  À droite, l'**aperçu** (`ApercuFournisseur.js`, `?voir=`) : ses trois
  montants, chacun ouvrant ses pièces à commander (à cocher ; ajoutées au
  brouillon ouvert chez lui, rien ne part sans être vérifié sur la
  commande), sa livraison ou ses factures à payer (à cocher, payées d'un
  coup) ; ses achats des douze derniers mois à côté de l'an dernier, son
  délai habituel, les hausses de sa liste de prix ; Appeler, Écrire,
  Corriger. Tout se charge avec la page (`lib/tableauFournisseurs.js`).
  **Jour d'arrivée** : une estimation, l'appli ne connaît pas la date
  promise. Délai habituel (`delaiHabituel`) : la médiane de ses douze
  dernières livraisons, en jours ouvrables (fériés du Québec exclus,
  `lib/joursFeries.js`), de l'envoi de la commande à sa première facture ;
  sous deux livraisons connues, le camion montre la date d'envoi, puis « À
  relancer » après 7 jours (`JOURS_RELANCE`).
  **Son logo** (`LogoFournisseur`, `lib/logoFournisseur.js`,
  `/api/fournisseurs/<id>/logo`) : facultatif, il remplace l'image
  générique ; rogné, réduit à 400 px, SVG refusé ; dans la sauvegarde.
  Sans l'Inventaire (immobilier, copropriété, ferme, ou une personne qui
  n'y a pas accès) : trois colonnes — en retard, à payer, à jour —, genres
  d'après les postes de dépenses, et sur les camions les fournisseurs à
  payer, puis ceux chez qui on achète le plus.
- **Listes de prix des fournisseurs** (`lib/catalogueFournisseur.js`,
  vérifié par `npm run test:comptabilite` ; tables `ArticleCatalogue` et
  `ImportCatalogue`) : sur la fiche d'un fournisseur, panneau **Liste de
  prix** (`ListePrix.js`, `/api/fournisseurs/<id>/catalogue`) — son fichier
  Excel ou CSV importé (colonnes reconnues comme l'import d'inventaire :
  numéro obligatoire, description, coûtant ou prix net / dealer, PDSF,
  code-barres, marque ; ligne de titre au-dessus des en-têtes acceptée), en
  deux temps : **aperçu** (articles, nouveaux, hausses et baisses avec leur
  écart en %, retirés, lignes ignorées, pièces de l'inventaire touchées)
  puis **Appliquer**, qui remplace sa liste et, coché par défaut, met à jour
  le **coûtant chez ce fournisseur** des pièces de l'inventaire qu'elle
  touche (par leur numéro chez lui, sinon leur numéro, un autre numéro ou
  leur code-barres — lien ajouté au besoin) ; le coût moyen du stock ne
  change qu'aux réceptions. Recherche dans la liste, « Vider la liste »,
  derniers imports. Sans être mis en inventaire, ses articles se cherchent
  dans **« Ajouter une pièce » d'une commande en brouillon** (« + Ajouter »
  crée la fiche d'inventaire au besoin, prix de vente : PDSF de la liste,
  sinon la marge du profil, sinon demandé) et dans les **pièces hors
  inventaire d'un bon** (toutes les listes, `GET /api/catalogue` : un choix
  remplit description et numéro, coûtant et prix de vente). Numéros
  comparés sans tirets ni espaces (`cleNumero` : « LF-3973 » = « lf3973 »).
- **Fiche d'un fournisseur** (`/gerant/fournisseurs/<id>`) : même mise en
  page que celle d'une pièce. En tête, le bandeau photo avec **ses camions**
  (une livraison en route chacun ; sinon le sien, avec ce qu'on lui doit ou
  les achats de l'année — `camionLivraison`, `camionCompte`,
  `phraseFournisseur`, `lib/fournisseurVisuel.js`, vérifiés par
  `npm run test:comptabilite`), « Modifier » et le retour à la liste. Quatre
  chiffres (`ChiffresFournisseur.js`) : à payer, en route (sans
  l'Inventaire : sa dernière facture), achats de l'année mois par mois,
  achats depuis le début ; puis Comptes à payer, Entrer une facture,
  Commander et « Ses pièces en stock » (PDF). À droite, ce qu'il y a à faire
  chez lui (`CoteFournisseur` : commander, recevoir, payer, son logo) ; à
  gauche, ses factures par année (totaux sur toutes ses factures,
  `achatsParAnnee`), ses coordonnées et sa **liste de prix**
  (`#liste-prix`). Au bas : retirer son logo, désactiver, supprimer.
- **Fiche d'un client** (`/secretaire/clients/<id>`) : même mise en page. En
  tête, le tableau des clés avec **une clé par véhicule**, celui dont il est
  question d'abord (chez nous, attendu, ou vu il y a tant de mois —
  `clesDuClient`), et la phrase (où il en est, ce qu'il doit, client depuis
  — `phraseClient`, `lib/clientsVisuel.js`, vérifiées par
  `npm run test:garage`). Quatre chiffres (`ChiffresClient.js`) : à
  recevoir, payé et bons de travail année par année, crédit (sinon, en
  combien de jours il paie) ; puis Nouveau bon, Rendez-vous, Soumission et
  Lettre, selon les accès. À droite, sa situation (`CoteClient`, le même
  aperçu que dans les Clients : encaisser, relancer, appeler, écrire) ; à
  gauche, ses véhicules, ses bons par année, ses coordonnées (garantie
  prolongée comprise), ses soumissions, son crédit (rembourser, geste
  commercial) et son portail. Un seul panneau « Modifier »
  (`components/ModifierCoordonnees.js`, commun aux deux fiches) ; les cartes
  sont dans `components/CarteDossier.js`.
- **Employés** (`/gerant/employes`, `lib/employesVisuel.js`, vérifié par
  `npm run test:garage`) : sur le modèle des Clients. En tête, le **bandeau
  photo** (`BandeauPhoto.js`) — un vrai vestiaire et une fiche par casier :
  ce que fait l'employé, ses heures du jour, sa place ; d'abord ce qui est à
  vérifier, en rouge —, la phrase (qui est au travail) et deux boutons,
  « Nouvel employé » et « Feuilles de temps ». Quatre chiffres
  (`ChiffresEmployes.js`) : au travail, heures de la semaine (dimanche au
  samedi, comme la paie), part de leur temps sur les bons, prochaine paie
  (déduite du rythme des dernières ; sans l'accès à la Paie, la semaine
  passée). Dessous, les **tuiles** : liste des employés, Productivité, qui voit
  quoi, comptes désactivés. Trois vues (`VuesEmployes.js`) : **Équipe** (ce que fait chacun),
  **Aujourd'hui** (heure par heure : bons, tâches internes, pauses, et ce que
  le calendrier lui réserve) et **Semaine** (ses heures jour par jour, à côté
  de la semaine passée, au-delà de 40 heures). Les heures sont celles des
  Feuilles de temps quand le module est actif, sinon ses poinçons réunis
  (`lib/tableauEmployes.js`). Sans Horodateur ni Feuilles de temps
  (immobilier, copropriété) : la liste et l'aperçu seulement.
  À côté, l'**aperçu** (`ApercuEmploye.js`, `?voir=`) : son badge, ce qu'il
  fait et le temps habituel de ce travail, sa journée, sa semaine, ses
  vacances accumulées et sa dernière paie (accès à la Paie seulement). Le
  gros bouton suit la situation : corriger une sortie, l'appeler s'il n'est
  pas au poste, sinon sa feuille de temps (`?employe=`).
  **Sa photo** (`lib/photoEmploye.js`, `/api/employes/<id>/photo`,
  `PhotoEmploye`) : facultative, ses initiales sinon ; carrée, 400 px, SVG
  refusé ; jamais celle de quelqu'un d'un niveau plus haut ; dans la
  sauvegarde. **Sortie oubliée** : un quart fermé tout seul ou resté ouvert
  se règle sans quitter la page — l'heure de fermeture ou celle déjà mise,
  d'un clic, ou une autre heure. Seule la sortie change : l'arrivée garde son
  calage sur l'ouverture ; le journal des Feuilles de temps note
  « Correction » ou « Sortie confirmée ». Un poinçon resté ouvert ou trop
  long (Productivité) se règle au même endroit.
  **Fiche d'un employé** (`/gerant/employes/[id]`) : le même vestiaire, son
  casier d'abord ; ses quatre chiffres ; à côté, son badge et ce qu'il fait en
  ce moment (`CoteFiche`, `ApercuEmploye.js`) ; son dossier en cartes
  (`CartesFiche.js`), où ce qui manque s'ajoute d'un clic. Modifier ouvre un
  seul panneau (`ModifierFiche.js`). Ses paies et ses retenues : avec l'accès
  à la Paie seulement.
- **Calendrier des rendez-vous** (`/secretaire/calendrier`,
  `lib/calendrierVisuel.js`, vérifié par `npm run test:garage`) : sur le
  modèle des Bons de commande. En tête, le **bandeau photo**
  (`BandeauPhoto.js`) — un vrai stationnement et un panneau « Réservé » par
  client attendu (heure, nom, véhicule), rouge quand il est en retard ; une
  auto, ou un motorisé pour la déclinaison VR —, la phrase du jour et deux
  boutons : « Rendez-vous » et « Bloquer des heures »
  (`HeuresBloquees.js`). Puis **quatre cartes** (`ChiffresCalendrier.js`) :
  les clients d'aujourd'hui, la part des heures prises cette semaine, la
  prochaine place libre (un clic y donne un rendez-vous) et les clients à
  rappeler pour la prochaine journée. Dessous, les **tuiles** : réservations
  en ligne, heures d'ouverture, heures bloquées, imprimer la journée. **Quatre vues**, la dernière retenue
  sur l'appareil : **Jour** (une colonne par mécanicien, et « À assigner » —
  `RendezVous.employeId`), **Semaine** (la première fois ; les prénoms en
  boutons n'en gardent qu'un), **Mois** (un clic ouvre la journée) et
  **Liste** (deux semaines) ; la recherche y mène. La couleur d'un
  rendez-vous dit où il en est, comme aux Bons (`etatRdv` : en retard,
  planifié, en attente, en cours, prêt, facturé). Jours fermés sans
  rendez-vous retirés, **dîner** hachuré (Paramètres → Heures d'ouverture,
  réglages `diner_debut` et `diner_fin`, `dinerDuJour`) : ces heures ne sont
  plus offertes, au calendrier ni sur le site de réservation
  (`raisonIndisponible`, `lib/disponibilites.js` ; « forcer » au calendrier
  reste possible).
  **Glisser-déposer** (`GrilleCalendrier.js`) vers une autre heure, un autre
  jour ou un autre mécanicien (au téléphone, le rendez-vous touché
  d'abord) : au quart d'heure (`heureDepot`), confirmation si le créneau
  sort des disponibilités, « Annuler » dans l'avis qui suit, le bon pas
  encore commencé suit la date ; pas pour un bon facturé
  (`rdvDeplacable`).
  À droite, l'**aperçu** (`ApercuRendezVous.js`, `?voir=`,
  `GET /api/rendezvous/<id>`) : le véhicule, les travaux demandés (ou ceux
  du bon), la remarque et les photos du client, le mécanicien avec ses
  heures déjà prises ce jour-là, trois places libres où le déplacer
  (`placesLibres`) et sa dernière visite. Un seul gros bouton : appeler un
  client en retard, sinon ouvrir son bon.
  **Rappels** (`RendezVous.rappelLe`) : notés quand le texto part, seul la
  veille ou à la main, ou quand on l'inscrit ; à refaire si la date change ;
  un client déjà rappelé ne reçoit pas le texto automatique.
  **Imprimer la journée** (`/secretaire/calendrier/imprimer?date=`) : la
  feuille du jour pour l'atelier.
- **Inventaire** (`/secretaire/inventaire`, `lib/inventaireVisuel.js`,
  vérifié par `npm run test:garage`) : sur le modèle des Bons de commande.
  En tête, le **bandeau photo** (`BandeauPhoto.js`) — une tablette du
  magasin, des boîtes à l'étiquette des trois pièces les plus pressées
  (numéro, emplacement, ce qui reste, minimum) ; celles d'un atelier de VR
  pour la déclinaison VR —, la phrase et deux boutons : « Nouvelle pièce »
  et « Scanner » (le scan ouvre l'aperçu de la pièce ; un code inconnu
  s'associe à une pièce). Puis **quatre cartes** (valeur du stock par
  catégorie, à commander, en commande, vendu ce mois-ci à côté des cinq
  mois d'avant ; un clic filtre la liste). La page s'ouvre sur la **liste**
  (tri retenu sur l'appareil, pièces désactivées, étiquettes en lot). À côté,
  le **tableau** : à commander, en commande, reçues (7 jours), dorment (6 mois sans vente) — une pièce
  dans une seule colonne, la plupart dans aucune. Chaque carte montre la
  photo de la pièce, sinon l'image de son genre (`vignettePiece`,
  `lib/visuelBon.js`), et la jauge de son stock : ce qui est en route en
  hachuré, le minimum au trait. À commander : la suggestion des Commandes
  (`lib/reapprovisionnement.js`), sauf pour une pièce sans minimum ni
  rythme de vente, à 0 parce qu'on ne la garde pas (`suggestionSuivie`).
  Troisième vue : **Kits** (sa fiche, `KitDetailClient.js` : ce qu'il contient,
  combien le stock permet d'en faire, sa marge, ses ventes). Pastilles par catégorie ; une recherche
  (description, numéros, code-barres, emplacement) passe toujours par la
  liste. À droite, l'**aperçu** (`ApercuPiece.js`, `?voir=`,
  `GET /api/inventaire/<id>`, `lib/tableauInventaire.js`) : stock, ventes
  des six derniers mois et combien de temps il en reste, prix, coûtant et
  marge, derniers mouvements, et les **autres pièces à commander chez le
  même fournisseur**, à cocher pour une seule commande. « Commander »
  ajoute au brouillon ouvert chez ce fournisseur, ou en commence un : rien
  ne part sans être vérifié sur la commande. Aussi : recevoir la commande,
  imprimer les étiquettes des pièces reçues, ajuster le stock, changer le
  prix, corriger la fiche, prendre ou reprendre la photo. Sous
  les cartes, une rangée de **tuiles** : la recherche chez les fournisseurs
  (`rechercheFournisseursInventaire`), les **véhicules à vendre**
  (`vehiculesAVendre`, `/secretaire/inventaire/vehicules`,
  `lib/vehiculesVenteVisuel.js`, vérifié par `npm run test:garage` : pancartes
  en tête avec le prix, coûtant et profit prévu, depuis quand chacun est là — en
  rouge passé six mois —, en stock ou vendus ; sur sa fiche, vendre, encaisser,
  nouveau bon et modifier), commandes, étiquettes, kit, rapports, catégories
  (gérant) ; au téléphone, deux rangées qui glissent de côté (`.gestion`,
  comme dans les autres pages). L'écart avec le grand livre ne s'affiche en haut que
  s'il y en a un (`AlignementInventaire.js`).
  **Photo d'une pièce** (`photoPiece`, activée partout, `lib/photoPiece.js`) :
  une par pièce, facultative, prise dans « Nouvelle pièce », dans l'aperçu
  ou sur la fiche ; elle remplace l'image générique. Les cartes et la liste
  reçoivent une petite version (`?mini=1`).
  **Fiche d'une pièce** (`/secretaire/inventaire/[id]`) : les mêmes
  tablettes, son étiquette d'abord, puis deux voisines (`voisinesPiece`) ; ses
  quatre chiffres (`ChiffresPiece.js`) ; à côté, le même aperçu (`CotePiece`,
  `ApercuPiece.js`) pour la commander ou ajuster son stock ; son dossier en
  cartes : fournisseurs du moins cher au plus cher (`FournisseursPiece.js`),
  description, bons, achats, entrées et sorties, changements, kits
  (`CartesPiece.js`). Modifier ouvre un seul panneau (`ModifierPiece.js`) et
  n'envoie que ce qui a changé. Fusionner un doublon, désactiver, supprimer :
  au bas (`GestionPiece.js`).
- **Pièces vendues en fraction** (`Piece.fraction`, `lib/quantites.js`,
  vérifié par `npm run test:garage`) : case « Se vend en fraction » sur la
  fiche d'une pièce — sa quantité se met au dixième (½ tube de graisse :
  0,5 ; 4,5 L d'huile) sur un bon, une soumission, dans un kit, un retour ou
  un ajustement de stock, et le stock suit (11,5) ; les autres pièces restent
  en nombres entiers. Les commandes au fournisseur restent en unités
  entières : une B/O de 0,3 en commande au moins 1, et les suggestions de
  réapprovisionnement arrondissent au-dessus. Quantités affichées à la
  française (« 0,5 ») à l'écran, sur la facture et la soumission en PDF.
  Chaque calcul de stock repasse par `arrondirQte` (pas de 11,799999).
  Chaque ligne (pièce, pièce hors inventaire, service) est arrondie au cent
  (`montantLigne` : 2,5 × 16,99 $ = 42,48 $) et la facture, ses taxes et son
  écriture comptable additionnent ces montants — les lignes et le total
  concordent toujours. Un
  stock à virgule importé d'un fichier coche la case tout seul. Atelier de
  démonstration : l'huile au litre et la graisse au tube (½ tube sur un bon).
- **Commandes de pièces** (`/secretaire/inventaire/commandes`, règles et
  textes dans `lib/commandesVisuel.js`, vérifiés par `npm run test:garage`,
  données dans `lib/tableauCommandes.js`) : sur le modèle des Fournisseurs.
  En tête, le **bandeau photo** — les camions des trois livraisons attendues
  les plus pressées ; un clic montre la commande —, la phrase et « Nouvelle
  commande ». Puis **quatre cartes** : à commander (une barre par
  fournisseur), à envoyer, en route (en rouge, à relancer), reçu ce mois-ci
  (taxes comprises, sur six mois) ; un clic filtre. La page s'ouvre sur le
  **tableau** des étapes : *À commander* (les pièces à leur minimum ou
  bientôt épuisées, par fournisseur, même règle que l'Inventaire), *À
  envoyer*, *En route* (la plus en retard d'abord), *Reçues* ; et sur la
  **liste** avec `?vue=` et `?etat=`, gardés dans l'adresse. La recherche
  passe par toutes les commandes : numéro, fournisseur, note, pièce, numéro
  de pièce, bon qui attend. « À relancer » suit le délai habituel du
  fournisseur, en jours ouvrables ; s'il n'est pas connu, 7 jours après la
  commande (`JOURS_RELANCE`). À côté, l'**aperçu** (`ApercuCommande.js`) :
  pour des pièces à commander, lesquelles, combien et chez qui (à son prix),
  puis « Commander », qui les met dans la commande à envoyer de ce
  fournisseur ; pour une commande, ses étapes, son arrivée prévue, ses
  pièces, les bons qui l'attendent, et un seul gros bouton selon où elle en
  est (passée, recevoir, payer sa facture, rouvrir).
  **PDF de la liste** (« Imprimer la liste », `/api/commandes-fournisseurs/pdf`,
  `lib/pdfListeCommandes.js`) : ce qui est affiché, groupé par état, avec
  sous-totaux, total et numéros de page.
  **Fiche d'une commande** (`/secretaire/inventaire/commandes/<id>`) : le
  camion et la phrase en tête, quatre cartes (commandé, reçu, facturé,
  arrivée prévue avec les délais de ses dernières livraisons), des tuiles
  (PDF, recherche chez les fournisseurs…), puis à droite où elle en est, le
  fournisseur (à changer tant qu'elle n'est pas envoyée : ses numéros et ses
  prix sont repris) et la suite à lui donner ; à gauche ses pièces —
  numéro, quantité, prix, prix ailleurs, ajout par recherche, scan ou liste
  de prix —, les bons qui l'attendent, ses réceptions et la note. Les
  changements s'enregistrent d'abord : le gros bouton devient
  « Enregistrer ». Annuler, supprimer : au bas. **Recevoir** (`?recevoir=1`)
  prend la place des pièces : ce qui est arrivé, puis la facture du
  fournisseur, qui crée la dépense à payer.
  **Paniers des sources de pièces** (« punchout »,
  `lib/paniersFournisseurs.js`, forme commune et calculs dans
  `lib/panierFournisseur.js`, vérifiés par `npm run test:comptabilite`) :
  sur une commande en brouillon, un bouton « Chercher dans <source> » par
  source offerte et prête (`CONNECTEURS` : PartsTech aujourd'hui, réglage
  `partstech` du profil ; NAPA PROLink, Nexpart… à ajouter quand leurs
  ententes seront signées — un connecteur : configuration, ouverture de
  session, lecture du retour) ; la source renvoie le panier à
  `/api/paniers/<source>/<jeton>` (jeton secret, session de 24 h ;
  l'ancienne `/api/partstech/panier/<jeton>` répond encore), il attend sur
  la commande (`?panier=<id>`) puis s'ajoute aux commandes : chaque
  fournisseur du panier associé à un fournisseur de l'appli — proposé
  d'après l'association retenue (`LienFournisseurExterne`, qui reprend
  `Fournisseur.partstechId`), sinon le fournisseur de la commande, sinon le
  même nom —, ses pièces dans cette commande ou le brouillon de leur
  fournisseur, fiche créée au besoin au prix de détail de la source ou à la
  marge du profil. Sessions : table `SessionPanier` (table d'origine
  `SessionPartsTech`, colonne `source`).
- **Accueil de la Comptabilité** (`/gerant/comptabilite`, données :
  `lib/tableauCompta.js`, règles : `lib/comptaVisuel.js`, vérifiées par
  `npm run test:comptabilite`) : en tête, le présentoir des six derniers mois
  (`BandeauCompta.js`) : ses piles de pièces d'or (revenus) et d'argent
  (dépenses) suivent les vrais montants, son carton dit le bénéfice ou la
  perte, un clic ouvre le mois ; à côté, des bougies d'allumage (garage), un
  motorisé miniature (VR) ou rien (sans Inventaire) ; ses deux boutons
  suivent ce qui presse. Quatre vues :
  - **À faire** (`listeAFaire`), de ce qui presse à plus tard : retenues sur
    la paie et TPS/TVQ avec leur **date limite** et leur montant
    (`remisesDues`, selon la fréquence choisie : paramètres
    `remise_retenues_frequence` et `remise_taxes_frequence` ; un samedi, un
    dimanche ou un férié reporte au jour ouvrable suivant), REER, assurance,
    normes du travail ; « Noter le paiement » l'écrit aux livres et n'envoie
    pas d'argent ; factures de fournisseurs échues, clients en retard de plus
    de 30 jours, conciliation, mois à fermer. Les **transactions bancaires**
    se classent sur place (`ApercuBanque.js`) : « C'est ça », « Autre
    poste », « Ignorer », annulable, ou « Accepter les reconnues » (déjà aux
    livres, ou classées comme la dernière fois) ; en bas, « Si tout ça se
    réglait » (prévision de trésorerie) et le conseil du mois
    (`CONSEILS_MOIS_COMPTA`).
  - **Résultats** : les mois d'une année, où va chaque dollar, et leur état :
    en cours, **à fermer** (étapes qui restent, avec le bouton de chacune),
    fermé, verrouillé.
  - **Comptes** : le plan comptable et ses soldes à la fin d'un mois, sa
    courbe, ses dernières écritures, dépense fixe ou variable.
  - **Écritures** d'un mois ; celles entrées à la main se corrigent et se
    copient (`ecriture-manuelle?corriger=`, `?copier=`).

  « Ajouter », « Fin de mois » et « Rapports » mènent à tout le reste ;
  **l'œil** cache les montants. Adresses : `?voir=retenues|taxes|reer|autres|
  normes|echues|clients|fermeture|banque-<id>|concilier-<id>`,
  `?vue=mois&mois=2026-12`, `?vue=comptes&compte=1000`,
  `?vue=ecritures&mois=&ecriture=` (`departCompta`, `adresseCompta`).
- **Les autres pages de la Comptabilité** (`PageCompta.js`, image `rapports`,
  `releves` pour la banque ; mêmes tuiles partout : À faire, Banque, Concilier,
  Remises, Fermer, Résultats, Bilan, Budget, Prévisions, Journal, Rapports) :
  **Banque** (`transactions-bancaires` : à classer, reconnues, classées,
  ignorées ; importer un relevé ; ce que l'appli a retenu), **Concilier**
  (`rapprochement-bancaire` : on coche ce qui est au relevé jusqu'à un écart de
  zéro), **Fermer** (`fermeture` : les mois d'une année, puis un mois, ses
  étapes et le bouton pour le verrouiller, le fermer ou le rouvrir avec une
  raison ; journal des fermetures ; marche à suivre), **Résultats**, **Bilan**,
  **Prévisions**, **Journal**, le grand livre d'un compte, **Équipements**
  (achat, amortissement du mois, retrait), **Nouvelle écriture** et **Soldes
  d'ouverture** (le total s'équilibre à côté), **Rapports** à imprimer et
  journal complet pour le comptable.
- **Budget et réel** (Comptabilité → Rapports → Budget et réel,
  `/gerant/comptabilite/budget`, calculs `lib/budgetCalculs.js` vérifiés par
  `npm run test:comptabilite`, lecture `lib/budget.js`, table
  `BudgetComptable`, `/api/comptabilite/budgets`) : selon l'usage
  comptable, **un budget par exercice**, fait **compte par compte du grand
  livre** (revenus et dépenses) et **mois par mois** — exercice civil ou
  décalé (`moisDebut`, « 2027-2028 »), le réel venant des écritures du
  journal (heure du Québec). **Créer** : vide, d'après le réel de l'an
  passé (mois par mois, la saisonnalité gardée) ou d'après le budget de
  l'an passé, avec une hausse en % (`budgetDepart`). **Modifier** (brouillon
  seulement) : grille compte × 12 mois, total annuel tapé puis réparti
  également ou comme le réel de l'an passé (`repartirEgal`,
  `repartirSelonProfil`), « ↺ an passé » et « = égal » par ligne, hausse en
  % sur tout le budget, totaux et résultat net prévu par mois. **Adopter**
  le verrouille comme référence (`adopteLe`, `adoptePar` ; « Remettre en
  brouillon » pour le changer ; supprimer seulement en brouillon) ;
  hypothèses et notes. **Suivi** : en tête, les
  revenus et les dépenses de l'année sur papier, quatre cartes (revenus,
  dépenses, résultat, fin de l'année) ; puis les comptes et, à côté, celui
  qu'on choisit ; les 12 mois en colonnes (`GraphiquesBudget.js`) ; phrase (`phraseBudget`) et puces (budget
  annuel, projection, comptes à surveiller, an passé à date). Vue **Le
  mois**, **Cumul à date** ou **Exercice complet** ; tuiles revenus,
  dépenses, résultat net et **projection de fin d'exercice** (réel jusqu'au
  mois d'aujourd'hui + budget des mois qui restent) ; **écart** en $ et en %,
  **favorable ou défavorable selon le sens du compte** (`etatEcart` :
  favorable, dans la cible à ± 2 %, à surveiller jusqu'à 10 %, défavorable,
  hors budget) ; **course du résultat net** cumulé (budget, réel,
  projection, `courbesCumulees`) ; **plus grands écarts** défavorables et
  favorables en dollars (`plusGrandsEcarts`) ; tableau compte par compte
  avec l'an passé à la même date, jauge et état, filtres À surveiller et
  Mieux que prévu, un clic montre ses 12 mois à côté et mène à ses écritures ; export
  CSV (`csvBudget`) et impression. Un mois pas encore commencé est « À
  venir », jamais comparé à un réel inconnu ; un exercice à venir s'ouvre
  sur la vue Exercice complet. **Relié au budget de la Copropriété**
  (Copropriété reliée à la comptabilité ; `BudgetComptable.relieCopro`,
  coché par défaut à la création, « Relier » ou « Délier » ensuite —
  `lignesDepuisCopro`, `fusionnerCopro`, vérifiés par
  `npm run test:comptabilite` ; `synchroniserBudgetCopro`, `lib/budget.js`) :
  le budget de chaque bâtiment (Charges → Budget) alimente les comptes du
  syndicat — charges courantes, fonds de prévoyance et fonds
  d'autoassurance aux comptes de cotisations (4700, 4710, 4720), chaque
  poste au compte de son poste « Copropriété — … », la part non répartie
  par poste à « Autres dépenses » ; chaque montant annuel réparti sur les
  12 mois de son exercice, placé au bon mois même si l'exercice du syndicat
  est décalé ; les dépenses payées par les fonds ne sont pas budgétées (la
  contribution s'accumule dans le fonds). Ces comptes, marqués 🏢, se
  modifient dans la Copropriété : verrouillés dans l'éditeur, mis à jour à
  chaque changement d'un budget de la Copropriété et à l'ouverture de la
  page, tant que le budget comptable est un brouillon — l'adoption les fige
  (dernière version reprise juste avant). La page Charges de la Copropriété
  mène au budget comptable. **Relié au budget de l'Immobilier** (Immobilier
  relié à la comptabilité ; `BudgetComptable.relieImmo`, coché par défaut à
  la création, « Relier » ou « Délier » ensuite — `lignesDepuisImmo`,
  vérifié par `npm run test:immobilier` ; `comptesImmo`, `budgetImmoPour`,
  `lib/budget.js`) : les budgets des immeubles (Immobilier → Budget)
  alimentent « Revenus de location » (4600, loyers nets de l'inoccupation,
  mois par mois selon les baux), « Autres revenus de location » (4610) et
  chaque poste « Immeubles — … » (réparti sur les 12 mois) ; les travaux
  majeurs n'y vont pas (ils vont à l'actif). Un exercice décalé prend les
  mois de deux années civiles. Comptes marqués 🏘️, mêmes règles que ceux
  de la Copropriété ; les deux modules suivent le même mécanisme
  (`MODULES_BUDGET`, `synchroniserBudgetModules`,
  `synchroniserBudgetsComptables`, appelé à chaque changement d'un budget
  de la Copropriété ou de l'Immobilier).
- **Comptes à payer** (`/gerant/comptabilite/comptes-a-payer`,
  `lib/comptesAPayerVisuel.js`, vérifié par `npm run test:comptabilite`) :
  sur le modèle des Bons de commande. En tête, le **bandeau photo**
  (`BandeauPhoto.js`) — les enveloppes à payer, la plus urgente d'abord, la
  prochaine échéance au calendrier et le total dû sur la calculatrice —, la
  phrase et deux boutons : « Nouvelle dépense » et « Photo d'une facture »
  (le formulaire s'ouvre avec la photo ou le PDF, lu tout de suite si la
  lecture automatique est configurée ; `?nouvelle=1&fournisseur=` l'ouvre
  déjà rempli, depuis les Fournisseurs). Puis **quatre cartes** (à payer, en
  retard, d'ici 7 jours, payé ce mois-ci à côté des cinq mois d'avant ; un
  clic filtre la liste) et le **tableau par échéance** : en retard, d'ici
  7 jours, d'ici 30 jours, plus tard ou sans échéance, avec le total de
  chaque colonne et une image par genre de dépense (`vignetteDepense`,
  `lib/visuelBon.js`). Autres vues : **Liste** (`?vue=toutes`, ou
  `?tranche=retard|semaine|mois|plus-tard`) et **Payées** (`?vue=payees`),
  classées par mois, chaque mois passé chargé à son ouverture
  (`lib/tableauDepenses.js`). Pastilles : le solde dû aux trois plus gros
  fournisseurs, les autres sur demande (`?fournisseur=`). La recherche
  passe par le serveur : tout l'historique, payées comprises. À droite,
  l'**aperçu** (`ApercuDepense.js`, `?voir=`) : où la facture en est de son
  échéance, la facture reçue, ses postes, les taxes à récupérer et les
  **autres factures dues au même fournisseur**, à cocher pour les payer
  d'un coup ; Payer (mode, compte, référence), Corriger, Supprimer. Une
  facture venue de l'Immobilier, de la Copropriété, de l'Élevage ou des
  Abonnements le dit et n'offre que « Payer ». Sous les cartes, les **tuiles** :
  Fournisseurs, Postes de dépenses et le rapport chronologique.
  **Facture gardée** (`FichierDepense`, `lib/fichiersDepense.js`) : la
  photo ou le PDF du fournisseur reste avec la dépense — jusqu'à 10 pages,
  ajoutées à la saisie, dans l'aperçu ou sur la fiche ; un clic l'ouvre en
  grand. Une photo est redressée et réduite à 2000 px (quelques centaines
  de Ko) ; un PDF reste tel quel, 12 Mo au maximum. Servie seulement à qui
  a la section Fournisseurs ; supprimer la dépense l'efface aussi. Comme
  les autres photos, elle est dans la sauvegarde téléchargée à la main,
  pas dans celle envoyée par courriel.
- **Remises à payer** (`/gerant/comptabilite/remise-gouvernementale`,
  `lib/remisesGouvernementales.js`) : TPS/TVQ, retenues à la source (ARC,
  Revenu Québec), normes du travail, REER et assurance collective des
  employés, un paiement par organisme avec la **date du paiement** (pas
  dans le futur ; période verrouillée refusée) et le **compte de banque**
  d'où il part (comptes de trésorerie actifs, 1000 par défaut), n° de
  chèque ou de transaction ; **remises payées** dans
  leur onglet, la plus récente d'abord — date, organisme, montant et comptes,
  compte de banque, référence, qui l'a inscrite et quand (écritures
  `REMISE_GOUVERNEMENTALE` du journal, `posterRemiseGouvernementale`,
  `lib/comptabilite.js`).
- **Menu et bande du haut** : aux couleurs de la déclinaison (`--marque` et
  `--marque-degrade`, posées dans `app/layout.js` d'après `secteurMarque`).
  En tête du menu, la **carte de l'entreprise** (`CarteEntreprise.js` : fond
  et silhouette du bandeau de la déclinaison, logo sur tuile blanche, nom,
  date du jour et moment au Québec ; une carte d'identité, pas un lien) ; chaque
  lien a son icône sur une tuile de la couleur de son groupe
  (`COULEURS_GROUPES`, `MenuNavigation.js` — Accueil dans la couleur de la
  déclinaison, Administrateur à part), le lien actif est plein dans la
  couleur de la déclinaison, l'avatar aussi. Bande du haut translucide,
  soulignée du dégradé de la déclinaison, avec la section où l'on est et la
  tuile de son lien (`TitreEntete.js`) ; au téléphone, bouton du menu au
  dégradé de la déclinaison et tiroir rendu dans `<body>` (la bande floutée
  ferait sinon le cadre des éléments fixes).
- **Page de connexion** (`app/login/LoginForm.js`) : une **photo du métier**
  sur toute la page (`lib/fondConnexion.js`, `public/connexion/`) — garage et
  son pont élévateur, route au coucher du soleil du Premium, chemin entre les
  champs de maïs de la Ferme, rue d'immeubles de briques de l'Immobilier,
  condos de la Copropriété, immeuble de verre de kontrolshop —, un voile de la
  couleur de l'installation et, au centre, la carte de connexion (logo et nom
  du client, mot de passe à afficher au besoin, bouton dans la couleur de la
  déclinaison, clé d'accès, puis le code de la double vérification), avec la
  signature kontrolshop discrète au bas. Photos libres de droits (Poly Haven,
  CC0 : `public/connexion/SOURCES.md`). **Un client peut avoir sa vraie
  photo** — son atelier, son immeuble : `public/clients/<id>/connexion.jpg`
  (2400 × 1500 environ), ajoutée à `images` dans son profil et cadrée par
  `positionConnexion` ; retirer d'abord les données de la photo (GPS) — ex.
  VR Premium.
- **Portails** (client du garage, locataire, copropriétaire) : en tête,
  la barre de l'entreprise (logo sur tuile, nom, boutons Appeler et Écrire)
  et l'en-tête illustré sous le ciel du moment (`EnTetePortail.js`, sur
  `HeroRue`) — l'atelier avec les véhicules du client aux portes (travaux en
  cours) ou dans la cour (prévus), l'immeuble du locataire ou le bâtiment du
  copropriétaire avec son logement ou ses unités marqués d'un 📍 (`vous`
  dans les infos de `RueIllustree`) —, salutation et puces (solde,
  véhicules à l'atelier, rendez-vous, loyer, demandes, documents à signer) ;
  couleurs du portail (`StylePortail` : celles de l'installation pour le
  portail client, violet de l'Immobilier pour le locataire, bleu de la
  Copropriété pour le copropriétaire) sur les boutons, l'onglet choisi et
  les blocs à surveiller. **Pages envoyées au client** — rapport
  d'inspection (`/inspection/<jeton>`), soumission à approuver
  (`/soumission/<jeton>`), paiement de facture (`/payer/<jeton>`) : même
  barre de l'entreprise et même en-tête illustré, aux couleurs de
  l'installation (`EnTeteDocument.js`) — le véhicule du client à une porte
  (inspection faite, soumission approuvée) ou dans la cour (soumission en
  attente de réponse, facture : prêt), même dessin et même couleur que dans
  l'atelier ; salutation par le prénom, phrase selon l'état (à approuver,
  approuvée, refusée, solde à payer, payée) et puces (points à faire
  maintenant, à surveiller, en bon état ; travaux et total estimé ; solde) ;
  boutons Approuver et Payer, cases cochées et travaux retenus dans la
  couleur de l'installation ; coordonnées de l'entreprise au pied
  (`PiedDocument`).
- **Écran de connexion de démonstration** (réglage `ecranDemo` du profil,
  modèle de base et démos des déclinaisons) : « DÉMO » dans le haut ; chaque
  démo est indépendante, sans liste ni lien vers les autres déclinaisons.
  Page d'arrivée du gérant après la connexion : réglage
  `accueilGerant` du profil (vue d'ensemble `/gerant` par défaut).
- **Marque du logiciel** (kontrolshop, slogan « Tout est sous kontrol. ») :
  `lib/marque.js` et `app/components/LogoKontrolshop.js`, pareille pour
  tous — discrète (bas de la page de connexion, Paramètres → À propos, avec
  un lien vers www.kontrolshop.com, `SITE_WEB`),
  jamais sur les documents du client. Le badge (GARAGE, FERME, COPROPRIÉTÉ,
  IMMOBILIER, BOUTIQUE, VR — déclinaison Premium) et la couleur de l'aiguille suivent `secteurMarque`
  dans le profil. Secteur `kontrolshop` (notre propre gestion) : orange de
  l'aiguille du logo, sans badge, et dans le bandeau des sections et la carte
  du menu le centre de kontrol (`SilhouetteKontrol`,
  `app/components/BandeauBatiments.js`) — chaque domaine relié au cadran. Logos en fichiers pour les pages d'accueil :
  `public/marque/`, en anglais avec le suffixe `-en` (FARM, CONDO,
  REAL ESTATE, RV). Site de vente www.kontrolshop.com : dépôt à part
  `kontrolshop.com` (page statique publiée chez WHC par GitHub Actions).
- **Contexte** : `clients/<id>/CLIENT.md` — qui est le client, ce qui le
  distingue et pourquoi.

## Règles pour Claude

- Quand on dit travailler « pour » un client, lis sa fiche `CLIENT.md`.
- Une amélioration générale se code pour tous. Un besoin propre à un client
  devient un **réglage de profil** (valeur par défaut = comportement du
  modèle de base), jamais un `if (client === "…")` dispersé dans le code, ni
  une branche à part.
- Les branches `client/<id>` ne reçoivent **jamais de commit direct** : on
  les avance seulement jusqu'à une version de `main` (avance rapide, jamais
  de force), et seulement quand l'utilisateur demande d'appliquer à ce
  client. Le travail se fait toujours vers `main`.
- Nouveau client : l'ajouter au tableau ci-dessus, à `TOUS` dans
  `.github/workflows/appliquer-aux-clients.yml` et à `profils` dans
  `.github/workflows/tests.yml`, créer sa branche
  `client/<id>` depuis `main`, et régler son projet Railway sur elle.
- Chaque nouveau réglage : l'ajouter à `TEMPLATE` dans `lib/client.js` avec
  un commentaire, l'activer dans le profil du client, et le noter dans sa
  fiche.
- Les migrations Prisma sont communes à tous : elles s'appliquent à chaque
  client quand sa branche avance. Une migration doit donc rester compatible
  avec les clients encore en retard (ajouter plutôt que renommer ou
  supprimer).
