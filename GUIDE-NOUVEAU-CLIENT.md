# Guide — Adapter ce logiciel à un nouveau client

Ce projet est un **modèle** (template) vendu à plusieurs garages. Un seul
code — la branche `main` — et une **installation séparée par client** : sa
propre base de données, son propre hébergement, ses propres comptes. Les
données d'un client ne se mélangent jamais avec celles d'un autre.

Chaque installation déploie **sa propre branche `client/<id>`**, jamais
`main` directement : elle suit `main` avec du retard, et on décide quand et
à qui une modification s'applique (voir « Appliquer une modification à un
client » dans `clients/README.md`).

## Un code, un profil par client

```
main (le modèle, neutre)
 ├── client/template     → installation « template »   NEXT_PUBLIC_CLIENT vide — démo / nouvelles ventes
 ├── client/vr-premium   → installation VR Premium     NEXT_PUBLIC_CLIENT=vr-premium
 └── client/garage-xyz   → installation Garage XYZ     NEXT_PUBLIC_CLIENT=garage-xyz
```

Ce qui distingue un client n'est jamais une copie du code : c'est son
**profil** dans `lib/client.js` (type de véhicules, règles…), ses images
dans `public/clients/<id>/` et sa fiche `clients/<id>/CLIENT.md`. Voir
`clients/README.md`. Sans profil, l'appli se comporte exactement comme le
modèle de base.

Pour une discussion avec Claude sur un client, il suffit de le nommer
(« on travaille pour VR Premium ») : il lit sa fiche.

## Étapes pour créer une nouvelle installation

### 1. Créer le profil du client (si besoin)
Si le client se contente du modèle de base, rien à faire : il n'aura pas de
`NEXT_PUBLIC_CLIENT`. Sinon, sur `main` :
1. Ajoute son profil dans `PROFILS` de **`lib/client.js`** (id en minuscules
   avec des tirets, ex. `garage-xyz`), en ne changeant que ce qui diffère du
   modèle.
2. Mets son logo et ses icônes dans **`public/clients/garage-xyz/`**
   (`logo.png`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png`) et
   liste-les dans `images` du profil.
3. Crée sa fiche **`clients/garage-xyz/CLIENT.md`** et ajoute-le au tableau
   de `clients/README.md`.
4. Ajoute son id à `TOUS` dans
   **`.github/workflows/appliquer-aux-clients.yml`**, puis, une fois tout
   ça dans `main`, crée sa branche : GitHub → Actions → « Appliquer aux
   clients » → Run workflow avec `garage-xyz` (ou demande à Claude
   « applique à Garage XYZ »). Le workflow crée `client/garage-xyz` au
   niveau de `main` si elle n'existe pas.

Même un client sans profil (modèle de base) a sa branche `client/<id>` et
son entrée dans `TOUS`, pour recevoir les modifications à son rythme.

Le nom, l'adresse et le téléphone de l'entreprise ne sont pas dans le code :
ils se remplissent dans l'appli (Administrateur → Informations de
l'entreprise).

### 2. Créer l'infrastructure séparée (base de données + hébergement)
Chaque client a son **propre projet Railway complet** :
1. Crée un nouveau projet sur railway.com (ex. "garage-xyz-production")
2. Ajoute un PostgreSQL (`New Project → Provision PostgreSQL`)
3. Crée le service web (`+ New → Empty Service`)
4. Ajoute les variables `DATABASE_URL` (référence vers le Postgres du même
   projet) et `SESSION_SECRET` (nouvelle phrase secrète, différente pour
   chaque client — jamais la même partout)
5. Ajoute `NEXT_PUBLIC_CLIENT` avec l'id de son profil (étape 1), s'il en a
   un
   — et `JETON_SANTE`, généré dans kontrolshop (Abonnements → le client →
   « 🛰️ État de son appli » → Générer un jeton) : le parc des installations
   lit alors sa version, ses migrations, sa sauvegarde, ses modules et ses plantages
   (`/api/sante`, `lib/sante.js`). Sans lui, le parc voit seulement si l'appli
   est en ligne.
6. Pour Assistant SG, génère une clé Gemini gratuite sur aistudio.google.com
   (une par client) et ajoute `GEMINI_API_KEY` + `GEMINI_MODEL` (voir le
   `.env` local pour la valeur recommandée du modèle). La même clé sert à
   la lecture automatique des factures de fournisseurs (Comptes à payer →
   Nouvelle dépense → « 📷 Remplir à partir d'une photo ») ; sans clé, le
   bouton n'apparaît pas. `GEMINI_MODEL_FACTURES` change le modèle utilisé
   pour cette lecture (voir `lib/lectureFacture.js`).
7. Section « Jobs en déplacement » : à activer dans Administrateur →
   Modules. Les employés sont avertis gratuitement par notification sur
   leur téléphone (rien à configurer — voir `lib/notifications.js`), sinon
   par courriel. Le lien du courriel vers « Mes tâches » utilise
   `APP_URL` (adresse publique de l'installation). Le lien d'approbation
   en ligne d'une soumission (courriel au client, bouton « 🔗 Lien ») s'en
   sert aussi : sans `APP_URL`, le lien pointe vers localhost.
   Rappels d'entretien (Clients → Rappels d'entretien) : courriel aux
   clients dont le véhicule n'est pas revenu depuis un certain nombre de
   mois (6 par défaut, réglable sur la page — 12 convient mieux à des VR).
   L'envoi automatique quotidien est inactif tant qu'un gérant ne le coche
   pas. Exige `RESEND_API_KEY`. Voir `lib/rappelsEntretien.js`.
8. PartsTech (facultatif — « 🔌 Chercher dans PartsTech » des commandes de
   pièces en brouillon) : ajoute `PARTSTECH_PARTNER_ID` et
   `PARTSTECH_PARTNER_KEY` (identifiants partenaire, entente avec
   PartsTech ; `PARTSTECH_API_URL=https://api.beta.partstech.com` pour les
   essais). `APP_URL` doit être l'adresse publique : PartsTech y renvoie le
   panier. Le compte PartsTech du garage s'entre ensuite dans l'appli
   (Administrateur → Paramètres → PartsTech). Voir `lib/partstech.js` et,
   pour les paniers de toutes les sources de pièces, `lib/paniersFournisseurs.js`
   (adresse de retour : `APP_URL/api/paniers/partstech/<jeton>`).
9. Suggestions d'adresses (facultatif) : une clé Google « Places API
   (New) » s'entre dans l'appli (Paramètres → Google Places), ou dans la
   variable `GOOGLE_PLACES_API_KEY`. Sans clé, les champs Ville et Code
   postal font quand même leurs suggestions (données locales). Voir
   `lib/googlePlaces.js`. Avec l'API « Street View Static API » activée sur
   la même clé, les immeubles (Immobilier) et bâtiments (Copropriété) sans
   photo montrent la vue de la rue de leur adresse (`lib/photoBatiment.js`).
10. Paiement en ligne (facultatif — module « Paiement en ligne (Stripe) ») :
   le garage ouvre son propre compte Stripe (stripe.com). Dans Stripe →
   Développeurs → Clés API, copie la clé secrète dans `STRIPE_SECRET_KEY`
   (`sk_test_…` pour essayer, `sk_live_…` en vrai). Dans Développeurs →
   Webhooks, ajoute un point de terminaison `<APP_URL>/api/stripe/webhook`
   avec les événements `checkout.session.completed`,
   `checkout.session.async_payment_succeeded` et `checkout.session.expired`,
   et copie son secret de signature (`whsec_…`) dans `STRIPE_WEBHOOK_SECRET`.
   `APP_URL` doit être l'adresse publique : Stripe y renvoie le client. Puis
   active le module dans Administrateur → Modules (refusé sans les deux clés)
   et règle le dépôt demandé dans Paramètres → Paiement en ligne. Avec les
   Abonnements, les factures FA-… deviennent payables par carte (lien dans
   le courriel et le PDF). Voir `lib/paiementEnLigne.js`.
   **Prélèvement bancaire** (Copropriété, Immobilier, factures des
   Abonnements) : dans Stripe →
   Paramètres → Moyens de paiement, active « Prélèvement automatique
   canadien » (débit préautorisé, ACSS) ; ajoute au même webhook les
   événements `setup_intent.succeeded`, `setup_intent.setup_failed`,
   `payment_intent.succeeded` et `payment_intent.payment_failed` ; puis
   active « Prélèvement bancaire » dans les Automatisations du module
   (Abonnements : Réglages ; le client adhère par le lien d'adhésion de son
   abonnement ou depuis la page de paiement d'une facture). Stripe
   envoie lui-même la confirmation de l'accord de DPA et l'avis de chaque
   débit. Voir `lib/prelevements.js`.
11. Textos automatiques (facultatif, option payante — module « Textos
   automatiques (Twilio) ») : dans Twilio (twilio.com), crée un sous-compte
   pour ce client (Account → Subaccounts) : ses textos y sont comptés à part,
   ce qui permet de les refacturer. Dans ce sous-compte, achète un numéro
   canadien avec les textos (Phone Numbers → Buy a number, « SMS » coché ; la
   vérification de l'entreprise demandée par Twilio peut prendre quelques
   jours). Copie le « Account SID » dans `TWILIO_ACCOUNT_SID`, le « Auth
   Token » dans `TWILIO_AUTH_TOKEN` et le numéro (format `+15145551234`)
   dans `TWILIO_NUMERO` (ou un service de messagerie dans
   `TWILIO_MESSAGING_SERVICE_SID`). Sur la page du numéro (Messaging →
   « A message comes in »), mets `<APP_URL>/api/twilio/entrant` en HTTP POST :
   c'est là qu'arrivent les réponses et les ARRET. `APP_URL` doit être
   l'adresse publique (les états de livraison reviennent à
   `<APP_URL>/api/twilio/statut`). Puis active le module dans Administrateur →
   Modules (refusé sans les clés), choisis ce qui part tout seul dans
   Paramètres → Textos automatiques et envoie-toi un texto d'essai. Voir
   `lib/textosAuto.js`.

### 3. Initialiser la base de données de ce client
Rien à lancer à la main : au démarrage, l'app exécute `prisma migrate deploy`
(voir `npm start`), qui crée toutes les tables sur une base vide à partir de
`prisma/migrations/`. Le premier déploiement (étape 4) initialise donc la base.

Puis, au lieu de `npm run seed` (qui crée des comptes de démo fictifs),
crée directement les vrais comptes du client via l'écran de gestion des
employés une fois l'app en ligne — plus propre pour une vraie livraison.

### 4. Déployer
Les déploiements se font depuis GitHub, sans `railway up`.
1. Dans le service web Railway : Settings → Source → **Connect Repo** →
   `sgwebsite`, puis mets « Branch connected to production » sur **la
   branche du client**, `client/garage-xyz` (créée à l'étape 1) — jamais
   `main`. Laisse **Root Directory** vide (le dépôt commence directement au
   dossier du projet).
2. Le service se redéploie chaque fois que sa branche avance, c'est-à-dire
   quand on applique une version de `main` à ce client (workflow « Appliquer
   aux clients »). Un `git push` sur `main` seul ne change rien chez lui.

(Le compte Railway doit être relié au compte GitHub propriétaire du dépôt —
Account Settings — sinon la liste des dépôts reste vide.)

Génère le domaine public dans Settings → Networking, comme la première
fois.

## Faire évoluer une fonctionnalité pour TOUS les clients

Une amélioration se code une seule fois, sur `main`, pour tous. Elle
n'arrive chez un client qu'au moment où on l'**applique** à sa branche
(GitHub → Actions → « Appliquer aux clients », avec un client, plusieurs ou
`tous`) : on peut l'essayer d'abord sur `template` (les démos), puis
l'étendre aux autres. Teste-la avant de l'appliquer, avec
`NEXT_PUBLIC_CLIENT` réglé sur chaque profil concerné.

Un besoin propre à un seul client devient un **réglage de son profil** dans
`lib/client.js` : la valeur par défaut garde le comportement du modèle, et
seul ce client l'active.

## Changer le schéma de la base (ajouter un champ, une table…)

Plus de `prisma db push` : chaque changement devient une migration versionnée,
appliquée automatiquement au démarrage de l'app (`prisma migrate deploy`).
1. Modifie `prisma/schema.prisma`
2. `npm run migration -- nom_du_changement` — compare la base (lecture seule)
   au schéma et écrit le SQL dans `prisma/migrations/<date>_<nom>/`.
   Relis-le, et ajoute au besoin le remplissage des données existantes.
3. `npx prisma generate`, puis commit, push et déploiement : la migration
   s'applique toute seule au démarrage, sur chaque client lors de son
   prochain déploiement (c.-à-d. quand on applique cette version de `main`
   à sa branche `client/<id>`). Les clients n'avancent pas tous en même
   temps : une migration doit rester compatible avec le code des clients
   encore en retard (ajouter plutôt que renommer ou supprimer).

Déploie une migration avant d'en créer une autre : le script compare à la
base réelle, qui doit déjà avoir les migrations précédentes.

**Installation existante qui n'avait pas encore de migrations** (base créée
avec `db push`) : avant son premier déploiement avec ce système, marque la
migration de départ comme déjà appliquée, sinon le démarrage échoue parce
que les tables existent déjà :
```
npx prisma migrate resolve --applied 0_init
```
(avec DATABASE_URL pointant vers la base de ce client).

C'est plus de manutention qu'un vrai système "multi-tenant" (un seul
logiciel qui sert tous les clients à la fois), mais c'est **beaucoup plus
simple à opérer et bien plus sécuritaire** au début. On pourra migrer vers
une architecture multi-tenant plus tard si le nombre de clients grandit
beaucoup et que la manutention devient lourde.
