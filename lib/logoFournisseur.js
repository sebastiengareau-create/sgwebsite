// Logo d'un fournisseur (modèle LogoFournisseur) : un au plus, choisi dans
// l'aperçu des Fournisseurs, où il remplace l'image générique de ce qu'il
// vend. Serveur seulement ; son adresse : urlLogo, lib/fournisseurVisuel.js.
// Vérifié par npm run test:comptabilite.

import { preparerImage } from "./imageRecue";

const COTE_MAX_PX = 400;

// Fichier reçu (FormData) → { donnees } : l'image sans la marge vide autour,
// réduite et réécrite en WebP (la transparence reste) — ou { erreur }
export const preparerLogo = (fichier) => preparerImage(fichier, async (sharp, image) => {
  const sansMarge = await sharp(image).trim().toBuffer().catch(() => image); // image d'une seule couleur : gardée telle quelle
  return sharp(sansMarge).resize({ width: COTE_MAX_PX, height: COTE_MAX_PX, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
});
