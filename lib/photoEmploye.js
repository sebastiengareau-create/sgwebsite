// Photo d'un employé (modèle PhotoEmploye) : une au plus, choisie sur son
// badge dans l'accueil des Employés, où elle remplace ses initiales. Serveur
// seulement ; son adresse : urlPhotoEmploye, lib/employesVisuel.js. Vérifié
// par npm run test:garage.

import { preparerImage } from "./imageRecue";

const COTE_PX = 400;

// Fichier reçu (FormData) → { donnees } : un carré autour de ce qui ressort
// (d'habitude, le visage), réécrit en WebP — ou { erreur }
export const preparerPhoto = (fichier) => preparerImage(fichier, (sharp, image) => (
  sharp(image).resize({ width: COTE_PX, height: COTE_PX, fit: "cover", position: "attention" }).webp({ quality: 84 }).toBuffer()
));
