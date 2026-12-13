# Client : Peter Geneus (Immobilier)

Propriétaire d'immeubles locatifs, abonné à la déclinaison **Immobilier** de
kontrolshop. Profil `peter-geneus` dans `lib/client.js` ; sur Railway,
`NEXT_PUBLIC_CLIENT=peter-geneus`, et son projet (à lui seul, avec sa base)
déploie la branche `client/peter-geneus` (voir « Appliquer une modification
à un client » dans `clients/README.md`). Son abonnement est facturé depuis
l'installation kontrolshop (Abonnements).

## Ce que son profil change

Le même départ que la démo Immobilier, sans ce qui sert à la vente :

- `secteurMarque: "immobilier"` — couleurs violettes, scène de la rue de
  plex à la connexion, badge IMMOBILIER.
- `accueilGerant: "/immobilier"` — on arrive sur le tableau de bord de
  l'Immobilier.
- `sectionsRetirees: SECTIONS_GARAGE` — pas de bons, calendrier, clients du
  garage, inventaire, pneus, horodateur ni vue d'ensemble.
- `reglagesDemarrage` (inscrits au premier démarrage seulement) : module
  Immobilier actif, modules du garage inactifs, rôles de départ du gérant et
  de la secrétaire sans le garage.
- Pas d'`ecranDemo` ni d'`atelierDemo` : vraie installation.
- **« Relié à la comptabilité » non compris** au départ
  (`module_immobilier_comptabilite` inactif). S'il est ajouté à son forfait :
  Administrateur → Modules, sous Immobilier (développeur ou
  super-administrateur).
- `images` — son logo **Geneus Immobilier** : « Geneus » en lettres bleues,
  le second « e » en ampoule allumée sous le toit cuivré d'une maison (avec
  sa fenêtre), arc doré, « IMMOBILIER » argent dessous. Tiré de la capture
  fournie (1206 × 540 px, fond noir), gardée dans
  `clients/peter-geneus/logo-original.jpg` ; elle avait un « e » de trop
  après l'ampoule (« Geneeus ») et le bouton de partage du téléphone :
  corrigée dans `clients/peter-geneus/logo-corrige.png` (« e » retiré,
  « us » rapproché de l'ampoule, lueur refaite, trait de droite complété).
  Versions dans `public/clients/peter-geneus/` :
  - `logo.png` — fond transparent, sans la lueur de l'ampoule (elle
    faisait une tache sur fond blanc), « IMMOBILIER », ses traits et le
    culot de l'ampoule en anthracite (#2E3136) : thème clair, factures,
    reçus, baux et courriels ;
  - `logo-sombre.png` — fond transparent, couleurs d'origine avec la
    lueur : thème sombre ;
  - icônes (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) —
    l'ampoule seule sur fond ardoise en dégradé, avec un halo doré, comme
    l'emblème K du modèle de base sur fond sombre.
  La capture est petite : le fichier d'origine en grand, ou vectoriel
  (SVG, PDF), donnerait des logos plus nets à l'impression.

## Mise en route

1. Projet Railway à part, avec son Postgres : variables
   `NEXT_PUBLIC_CLIENT=peter-geneus`, `DATABASE_URL` (référence vers son
   Postgres), `SESSION_SECRET` (nouvelle phrase, propre à lui) ; branche
   `client/peter-geneus` — créée par « Appliquer aux clients » avec
   `peter-geneus`.
2. Domaine public (Settings → Networking) ; `APP_URL` sur cette adresse.
3. Courriels : `RESEND_API_KEY` et `RESEND_FROM_EMAIL` (son domaine vérifié
   chez Resend, ou une adresse `@kontrolshop.com`).
4. Administrateur → Informations de l'entreprise (nom, adresse, téléphone),
   puis Immobilier → Locateur, et ses comptes d'employés.
5. Dans kontrolshop : client, fiche Installation (projet Railway, adresses,
   base — sans mot de passe) et abonnement « Nouveau contrat », entente à
   faire signer, lettre de bienvenue avec son accès.
