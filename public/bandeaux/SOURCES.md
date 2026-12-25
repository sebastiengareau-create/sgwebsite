# Images des bandeaux (Bons, Factures, Soumissions, Comptes à payer, Inventaire)

Scènes 3D faites pour l'appli (`scripts/decors-bandeaux.py`, Blender) ; le
décor et les objets viennent de Poly Haven (https://polyhaven.com), licence
CC0 : libres de droits, usage commercial permis, sans mention obligatoire.

| Élément | Poly Haven |
|---|---|
| Atelier (fond des Bons, lumière et reflets) | autoshop_01 |
| Bureau de noyer | black_walnut_veneer_01 |
| Planchette à pince | clipboard |
| Stylo | stationery_supplies |
| Clé | combination_wrench |

Papiers, enveloppes, terminal, téléphone, calendrier, calculatrice et motorisé
(`bons-vr`, l'image des Bons de la déclinaison VR) sont modelés dans le script ; les pièces des tablettes de l'Inventaire
(`inventaire-vr` : celles d'un atelier de VR) sont celles des vignettes
(`scripts/vignettes-pieces.py`).
Les papiers et les écrans sont vides : l'appli y met les données de
l'installation (`app/components/BandeauPhoto.js`).

`<bandeau>-<large|etroit>-<nombre de papiers>.webp`, au double de la taille
affichée (1380 × 220 ou 1100 × 220). Pour les refaire : voir le début du
script ; si un papier ou un écran bouge, recopier ses coins dans
`lib/decorsBandeaux.js`.
