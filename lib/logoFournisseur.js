// Logo d'un fournisseur (modèle LogoFournisseur) : un au plus, choisi dans
// l'aperçu des Fournisseurs, où il remplace l'image générique de ce qu'il
// vend. Serveur seulement ; son adresse : urlLogo, lib/fournisseurVisuel.js.
// Vérifié par npm run test:comptabilite.

const TAILLE_MAX = 12 * 1024 * 1024;
const COTE_MAX_PX = 400;
// Une image matricielle : un SVG peut contenir du code
const FORMATS = ["jpeg", "png", "webp", "gif", "heif", "tiff"];

// Fichier reçu (FormData) → { donnees } : l'image redressée, sans la marge vide
// autour, réduite et réécrite en WebP (la transparence reste) — ou { erreur }
export async function preparerLogo(fichier) {
  if (!fichier || typeof fichier === "string") return { erreur: "Aucune image reçue." };
  const octets = Buffer.from(await fichier.arrayBuffer());
  if (octets.length === 0) return { erreur: "Cette image est vide." };
  if (octets.length > TAILLE_MAX) return { erreur: "Image trop volumineuse (12 Mo au maximum)." };
  const refus = { erreur: "Cette image ne se lit pas. Essaie en JPG ou en PNG." };
  try {
    const sharp = (await import("sharp")).default;
    if (!FORMATS.includes((await sharp(octets).metadata()).format)) return refus;
    const droite = await sharp(octets).rotate().png().toBuffer();
    const sansMarge = await sharp(droite).trim().toBuffer().catch(() => droite); // image d'une seule couleur : gardée telle quelle
    return { donnees: await sharp(sansMarge).resize({ width: COTE_MAX_PX, height: COTE_MAX_PX, fit: "inside", withoutEnlargement: true }).webp({ quality: 86 }).toBuffer() };
  } catch {
    return refus;
  }
}
