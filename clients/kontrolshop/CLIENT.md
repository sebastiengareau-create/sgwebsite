# Client : kontrolshop (notre propre gestion)

L'installation de **kontrolshop lui-même** : on y facture nos clients — les
entreprises qui utilisent le logiciel — pour leur abonnement mensuel. Profil
`kontrolshop` dans `lib/client.js` ; sur Railway, `NEXT_PUBLIC_CLIENT=kontrolshop`,
et son projet déploie la branche `client/kontrolshop` (voir « Appliquer une
modification à un client » dans `clients/README.md`).

## Pourquoi un profil à part

Le besoin est celui d'un fournisseur de logiciel par abonnement : un forfait
mensuel **propre à chaque client**, avec des lignes en plus (options,
utilisateurs supplémentaires), payé par **virement ou comptant**, une
**facture automatique** chaque mois, une **lettre d'entente** signée et la
**comptabilité**. L'Immobilier s'en approchait (loyers mensuels), mais ses
baux, le TAL et les relevés 31 n'ont rien à voir : le module **Abonnements**
(commun à tous, inactif par défaut) a été créé pour ça.

## Ce que son profil change

- `images` — logo **kontrolshop générique** (`public/clients/kontrolshop/logo.png`,
  le logo métal sans mot de secteur, aussi dans `public/marque/kontrolshop-metal.png`)
  sur la page de connexion, le menu et les factures et ententes en PDF ;
  icônes de l'emblème K, comme le modèle de base.
- `marqueGenerique: true` — la marque kontrolshop sans secteur : logo métal
  sans « GARAGE » dans Paramètres → À propos (« Logiciel : kontrolshop »), et
  sur la page de connexion le **centre de kontrol** (`SceneKontrolshop.js`) :
  l'immeuble kontrolshop coiffé du cadran aux couleurs des secteurs, relié
  par des flux lumineux à chaque domaine qu'il gère — ferme, garage, VR,
  immobilier, copropriété, boutique —, phrase « Tous tes domaines, sous
  kontrol. »
- `secteurMarque: "kontrolshop"` — couleur et silhouette propres : orange de
  l'aiguille du logo (`#dd5410`, `lib/marque.js`) pour les liens actifs, les
  boutons et la bande du haut, et dans le bandeau des sections et la carte du
  menu le **centre de kontrol** (`SilhouetteKontrol`,
  `app/components/BandeauBatiments.js`) : grange, garage, tour, plex et condo
  reliés par des flux à la couleur de leur secteur, sous le cadran du logo —
  au lieu de l'orange et de l'atelier du garage hérités du modèle de base.
- `parcInstallations: true` — **Abonnements → 🛰️ Parc** (voir plus bas).
- `accueilGerant: "/abonnements"` — on arrive sur le tableau de bord des
  abonnements.
- `sectionsRetirees: SECTIONS_GARAGE` — pas de bons, calendrier, clients du
  garage, inventaire, pneus, horodateur ni vue d'ensemble.
- `reglagesDemarrage` (inscrits au premier démarrage seulement) :
  - `module_abonnements` actif, avec l'option `module_abonnements_comptabilite`
    (Relié à la comptabilité) ;
  - `abo_automatisations` : **facturation automatique active**, mais **envoi
    par courriel et rappels arrêtés** — à activer dans Abonnements → Réglages
    une fois la première facture vérifiée ;
  - modules du garage inactifs ; rôles de départ : gérant (Abonnements,
    Fournisseurs, Comptabilité, Paie, Employés, Documents, Paramètres),
    secrétaire (Abonnements, Documents).

## Fiche de chaque client

Abonnements → Clients → le client : section **Installation** — le projet Railway
(nom ou lien), deux adresses Railway, le logiciel (déclinaison, service Railway) et la base de données
(son nom, jamais le mot de passe) ; avec le parc, aussi sa **branche Git**
(`client/<id>`), la **fréquence de vérification** (chaque heure, une fois par
jour pour une démo en veille, à la main) et le **jeton de santé**.

## Parc des installations

Abonnements → 🛰️ Parc (`/abonnements/parc`, `lib/parcInstallations.js`,
calculs `lib/parcCalculs.js` vérifiés par `npm run test:abonnements`) :
l'appli de chaque client, vérifiée chaque heure (planificateur) ou d'un clic.
Chaque installation répond à `/api/sante` (`lib/sante.js`) : sans jeton,
seulement « en ligne » et « la base répond » ; avec le jeton, la version qui
roule (commit, branche, message, démarrée le), les migrations appliquées et
en attente, la dernière sauvegarde automatique, le nombre d'utilisateurs
actifs et les modules actifs — jamais de noms de clients, de montants ni de
courriels. GitHub compare ensuite la version qui roule à `main` : à jour, ou
**N modifications en attente** avec leur liste et « Comparer sur GitHub » ;
« déploiement en cours » quand sa branche a avancé mais que l'ancienne
version roule encore (bloqué passé 50 minutes). Alertes dans la cloche (type
`PARC_INSTALLATIONS`, une fois par situation, et « de retour en ligne ») :
hors ligne depuis 50 minutes, base qui ne répond pas, jeton refusé,
migration échouée, sauvegarde en échec ou de plus de 48 h, déploiement
bloqué ; elles paraissent aussi dans « À faire » du tableau de bord.

Mise en route du parc :

1. Dans le projet Railway de **kontrolshop** : `GITHUB_DEPOT`
   (`propriétaire/dépôt` du code — Railway le donne déjà tout seul) et
   `GITHUB_TOKEN`, un jeton GitHub « fine-grained » limité à ce dépôt, avec
   seulement **Contents : Read-only** (sans jeton, GitHub limite à 60
   demandes par heure).
2. Pour chaque client : sur sa fiche, section Installation, son adresse
   Railway, sa branche et la fréquence ; puis « 🛰️ État de son appli » →
   **Générer un jeton**, à copier dans la variable `JETON_SANTE` de **son**
   projet Railway (le service redémarre). Le jeton est gardé chiffré ici
   (`lib/chiffrement.js`) ; « Nouveau jeton » en refait un, l'ancien est
   alors refusé.
3. Le client doit avoir reçu cette version (« Appliquer aux clients ») pour
   que `/api/sante` existe chez lui ; avant, il paraît « réponse inattendue ».

## Taxes

On commence **sans TPS ni TVQ** (petit fournisseur : sous 30 000 $ de ventes
taxables sur quatre trimestres consécutifs). Le jour où on s'inscrit : cocher
« Facturer la TPS et la TVQ » dans Abonnements → Réglages et inscrire les
numéros dans Paramètres. Les factures déjà émises ne changent pas.

## Mise en route

1. Projet Railway à part, avec sa base : `NEXT_PUBLIC_CLIENT=kontrolshop`,
   `DATABASE_URL`, `SESSION_SECRET`, `RESEND_API_KEY` (envoi des factures et
   des ententes), branche `client/kontrolshop` — créée par « Appliquer aux
   clients » avec `kontrolshop`.
2. Administrateur → Informations de l'entreprise (nom, adresse, responsable :
   ils paraissent sur les factures et l'entente).
3. Abonnements → Réglages : comment nous payer (virement Interac…), texte de
   l'entente au besoin ; avec Stripe (module Paiement en ligne, prélèvement
   automatique canadien activé dans Stripe — voir GUIDE-NOUVEAU-CLIENT.md),
   « Prélèvement bancaire préautorisé » : sur la fiche de chaque abonnement,
   « 🏦 Prélèvement automatique » envoie au client son lien d'adhésion ;
   ensuite chaque facture est prélevée toute seule à son échéance.
4. Comptabilité : date de départ du lien dans Abonnements → Comptabilité.
5. Un abonnement par client (« client déjà en service » pour ceux déjà
   facturés ailleurs ; « Nouveau contrat » pour un nouveau client : les 3
   premiers mois payés d'avance pour les coûts de création, facturation
   reprise au 4e mois, mentionné dans l'entente), puis l'entente à faire
   signer.
6. Abonnements → Dépenses : chaque facture de fournisseur (Railway, domaine,
   services en ligne…) avec la part de chaque client — elle va aux comptes à
   payer et au grand livre ; Abonnements → Rentabilité montre ce que chaque
   client rapporte, l'état des résultats le portrait global.
7. Textos (facultatif) : numéro Twilio du compte principal de kontrolshop
   (les clients ont chacun leur sous-compte), variables `TWILIO_ACCOUNT_SID`,
   `TWILIO_AUTH_TOKEN` et `TWILIO_NUMERO`, « A message comes in » du numéro
   → `<APP_URL>/api/twilio/entrant` en HTTP POST, puis Administrateur →
   Modules → Textos automatiques. Abonnements → Réglages → Automatisations :
   facture et rappel de retard par texto ; « 💬 Texter » sur la fiche d'une
   facture. Le cellulaire de chaque client va sur son abonnement
   (« Cellulaire pour les textos »), sinon celui de sa fiche ; ses réponses
   arrivent dans la page Textos (menu, sous Abonnements).
