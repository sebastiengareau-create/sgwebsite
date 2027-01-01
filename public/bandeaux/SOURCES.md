# Images des bandeaux (Bons, Factures, Soumissions, Comptes à payer, Inventaire, Fournisseurs, Clients, Calendrier, Employés, Vue d'ensemble, Horodateur, Feuilles de temps, Paie, Comptabilité, Productivité, Notifications, Rappels d'entretien, Textos, Jobs en déplacement, Véhicules à vendre, Abonnements, Documents, Barème, Paramètres, Comptabilité et Paie)

Scènes 3D faites pour l'appli (`scripts/decors-bandeaux.py`, Blender) ; le
décor et les objets viennent de Poly Haven (https://polyhaven.com), licence
CC0 : libres de droits, usage commercial permis, sans mention obligatoire.

| Élément | Poly Haven |
|---|---|
| Atelier (fond des Bons, lumière et reflets, aussi ceux des Employés, de l'Horodateur et de la Productivité) | autoshop_01 |
| Bureau de noyer, panneaux du mur de la Paie, présentoir de la Comptabilité, coffret de la Productivité | black_walnut_veneer_01 |
| Planchette à pince | clipboard |
| Stylo | stationery_supplies |
| Clé (aussi celles pendues de la Productivité) | combination_wrench |
| Boîtes de carton (Fournisseurs) | cardboard_box_01 |
| Asphalte (Fournisseurs) | asphalt_02 |
| Cour d'entrepôts (lumière et reflets des Fournisseurs) | overcast_industrial_courtyard |
| Stationnement (fond, auto, lumière et reflets du Calendrier) | rooftop_day |
| Thermos (Employés) | plastic_thermos |
| Gants de travail (Employés) | garden_gloves_01 |
| Atelier par le pare-brise (Vue d'ensemble) | autoshop_01 |
| Lac par le pare-brise (`ensemble-vr`) | radkow_lake |
| Moulure de bois du tableau de bord (`ensemble-vr`) | black_walnut_veneer_01 |
| Montre (Feuilles de temps) | digital_wrist_watch |

Papiers, enveloppes, terminal, téléphone, calendrier, calculatrice, camions et
motorisé (`bons-vr`, l'image des Bons de la déclinaison VR) sont modelés dans
le script ; les pièces des tablettes de l'Inventaire (`inventaire-vr` : celles
d'un atelier de VR), les pneus et le propane des Fournisseurs
(`fournisseurs-vr`) sont ceux des vignettes (`scripts/vignettes-pieces.py`).
`fournisseurs-boites` : sans Inventaire, seulement des boîtes à côté des
camions ; l'image étroite est la même pour les trois.
Le tableau des clés des Clients (`clients-vr` : des clés de VR), ses crochets
et ses clés sont modelés dans le script. Les panneaux du Calendrier, leurs
poteaux et le motorisé de `calendrier-vr` aussi, comme les casiers, la veste et
les aimants du vestiaire des Employés (la même image pour toutes les
déclinaisons). Le tableau de bord de la Vue d'ensemble (`ensemble-vr` : celui
d'un motorisé) aussi ; ses cadrans sont vides et ses voyants éteints, l'appli
dessine les graduations, les aiguilles et les voyants allumés
(`app/gerant/BandeauEnsemble.js`). L'horloge à pointer, le râtelier et les cartes
de temps de l'Horodateur aussi (`horodateur-vr` : un motorisé derrière la
porte) ; le cadran est sans aiguilles et la carte dans la fente est vide,
l'appli dessine l'heure et imprime les cartes
(`app/mecanicien/BandeauHorodateur.js`). Le sous-main de cuir des Feuilles de
temps, l'étampe et le tampon encreur aussi (`feuilles-vr` : le motorisé en
miniature à la place du tampon) ; l'appli imprime les feuilles
(`app/gerant/feuilles-temps/BandeauFeuilles.js`). Le coffre de la Paie, ses
enveloppes et les registres à côté aussi (`paie-vr` : en plus, la photo du
motorisé de `calendrier-vr-large-0.webp`, encadrée) ; l'appli imprime les
enveloppes (`app/gerant/paie/BandeauPaie.js`). Le présentoir de la Comptabilité,
les registres derrière et les pièces aussi (`compta` : des bougies d'allumage à
côté ; `compta-vr` : le motorisé en miniature ; `compta-livres` : rien, sans
Inventaire) ; l'appli pose les piles de pièces, prises de deux planches
(`compta-pieces-or.webp`, `compta-pieces-argent.webp` : vingt cases, de une à
vingt pièces), et imprime les cartons (`app/gerant/comptabilite/BandeauCompta.js`).
Le coffret de feutre de la Productivité, ses crochets, ses plaques de laiton et
le chronomètre aussi (`productivite` : trois clés à côté ; `productivite-vr` :
deux motorisés en miniature) ; l'appli pend les chronomètres, pris d'une seule
image au cadran vide et au fond transparent (`productivite-chrono.webp`,
156 × 171), dessine le cadran et l'aiguille, et grave les plaques
(`app/gerant/rapports/BandeauProductivite.js`).
Le babillard de liège des Notifications, ses punaises, ses feuilles et la
cloche de laiton sont modelés dans le script.
Les cartes et le calendrier des Rappels d'entretien (`rappels`), les téléphones
et la tasse des Textos (`textos`), les panneaux de route des Jobs en déplacement
et de Mes tâches (`deplacements`) et les pancartes des Véhicules à vendre
(`vente`) aussi. De même pour les pages des Abonnements : les chemises des
clients (`dossiers`), l'entente sur sa planchette (`ententes`) et les tablettes
du parc des installations (`parc`).
Les piles de pneus de l'Entreposage, les rayonnages et les étiquettes aussi
(`pneus-vr` : le motorisé derrière, au lieu des rayonnages) ; `pneus-pile.webp`,
au fond transparent, est posée par l'appli à chaque place prise du plan
(`app/pneus/PlanPneus.js`).
Les lettres des Documents (`lettres`), les rapports des pages de la Comptabilité
et de la Paie (`rapports`), les relevés de la Banque (`releves`, avec les pièces
d'or et d'argent), les écrans de réglage (`reglages`) et les fiches épinglées au
panneau d'outils du Barème (`bareme`) aussi.
Les papiers et les écrans sont vides : l'appli y met les données de
l'installation (`app/components/BandeauPhoto.js`).

`<bandeau>-<large|etroit>-<nombre de papiers>.webp`, au double de la taille
affichée (1380 × 220 ou 1100 × 220). Pour les refaire : voir le début du
script ; si un papier ou un écran bouge, recopier ses coins dans
`lib/decorsBandeaux.js`.
