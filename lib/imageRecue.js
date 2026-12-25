// Une image envoyée depuis l'appli (logo d'un fournisseur, photo d'un
// employé) : lue, redressée, puis réduite et réécrite par celui qui la garde.
// Serveur seulement.

const TAILLE_MAX = 12 * 1024 * 1024;
// Une image matricielle : un SVG peut contenir du code
const FORMATS = ["jpeg", "png", "webp", "gif", "heif", "tiff"];

// fichier : reçu par FormData ; reduire(sharp, image redressée) → les octets à
// garder. → { donnees } ou { erreur }
export async function preparerImage(fichier, reduire) {
  if (!fichier || typeof fichier === "string") return { erreur: "Aucune image reçue." };
  const octets = Buffer.from(await fichier.arrayBuffer());
  if (octets.length === 0) return { erreur: "Cette image est vide." };
  if (octets.length > TAILLE_MAX) return { erreur: "Image trop volumineuse (12 Mo au maximum)." };
  const refus = { erreur: "Cette image ne se lit pas. Essaie en JPG ou en PNG." };
  try {
    const sharp = (await import("sharp")).default;
    if (!FORMATS.includes((await sharp(octets).metadata()).format)) return refus;
    return { donnees: await reduire(sharp, await sharp(octets).rotate().png().toBuffer()) };
  } catch {
    return refus;
  }
}
