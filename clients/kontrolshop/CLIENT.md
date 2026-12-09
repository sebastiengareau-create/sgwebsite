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
(son nom, jamais le mot de passe).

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
   l'entente au besoin.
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
