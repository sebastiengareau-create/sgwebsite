// La facture du fournisseur gardée avec la dépense (modèle FichierDepense) :
// photo ou PDF, une ou plusieurs pages. Comptes à payer → « Photo d'une
// facture », l'aperçu ou la fiche. Une photo est redressée et réduite — assez
// grande pour lire les petits caractères, environ dix fois plus légère — et un
// PDF reste tel quel. Vérifié par npm run test:comptabilite.

const TAILLE_MAX = 12 * 1024 * 1024; // comme la lecture automatique (lib/lectureFacture.js)
const COTE_MAX_PX = 2000;
const QUALITE_JPEG = 80;
const HEIC = { heic: "image/heic", heif: "image/heif" };

// Fichier reçu (FormData) → { nom, typeMime, taille, donnees } ou { erreur }.
// Le contenu décide du type, pas le nom : une image qui ne se lit pas ou un
// faux PDF est refusé.
export async function preparerFichierDepense(fichier) {
  if (!fichier || typeof fichier === "string") return { erreur: "Aucun fichier reçu." };
  const nom = String(fichier.name || "facture").trim().slice(0, 200) || "facture";
  const donnees = Buffer.from(await fichier.arrayBuffer());
  if (donnees.length === 0) return { erreur: `Fichier vide : ${nom}.` };
  if (donnees.length > TAILLE_MAX) return { erreur: `Fichier trop volumineux (12 Mo au maximum) : ${nom}.` };
  if (donnees.subarray(0, 1024).includes("%PDF-")) return { nom, typeMime: "application/pdf", taille: donnees.length, donnees };
  try {
    const sharp = (await import("sharp")).default;
    const photo = await sharp(donnees).rotate().resize({ width: COTE_MAX_PX, height: COTE_MAX_PX, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" }).jpeg({ quality: QUALITE_JPEG, mozjpeg: true }).toBuffer();
    return { nom: `${nom.replace(/\.[a-z0-9]+$/i, "")}.jpg`, typeMime: "image/jpeg", taille: photo.length, donnees: photo };
  } catch {
    // Photo d'iPhone (HEIC) : le serveur ne sait pas la réduire, gardée telle quelle
    const ext = /\.(hei[cf])$/i.exec(nom)?.[1]?.toLowerCase();
    if (ext && donnees.subarray(4, 8).toString("latin1") === "ftyp") return { nom, typeMime: HEIC[ext], taille: donnees.length, donnees };
    return { erreur: `Ce fichier n'est ni une photo ni un PDF : ${nom}.` };
  }
}

// Ce que les écrans en montrent : jamais les octets, qui se demandent un
// fichier à la fois (GET /api/depenses/fichiers/<id>)
export const CHAMPS_FICHIER = { id: true, nom: true, typeMime: true, taille: true, ajoutePar: true, creeLe: true };
export const FICHIERS_EN_ORDRE = { select: CHAMPS_FICHIER, orderBy: [{ creeLe: "asc" }, { id: "asc" }] };
