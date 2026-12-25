// Côté navigateur seulement (Image, canvas).

// Réduit la taille de l'image avant l'envoi (les photos de téléphone peuvent
// faire 8-12 Mo, ce qui bloquait l'envoi silencieusement).
export function compresserImage(file, maxLargeur = 1280, qualite = 0.72) {
  return new Promise((resolve, reject) => {
    // Lien vers le fichier plutôt que sa copie en base64 (FileReader) : une
    // photo de 5 Mo en faisait une chaîne de 7 Mo de plus en mémoire, et un
    // téléphone à court de mémoire ferme l'appli pendant la caméra.
    const lien = URL.createObjectURL(file);
    const img = new window.Image();
    img.onerror = () => {
      URL.revokeObjectURL(lien);
      reject(new Error("Image invalide."));
    };
    img.onload = () => {
      URL.revokeObjectURL(lien);
      const ratio = Math.min(1, maxLargeur / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * ratio);
      canvas.height = Math.round(img.height * ratio);
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", qualite);
      // Libère tout de suite la grande image décodée et le canevas
      canvas.width = canvas.height = 0;
      img.src = "";
      resolve(dataUrl);
    };
    img.src = lien;
  });
}

// Photo d'un document (facture d'un fournisseur) avant l'envoi : une grosse
// photo de téléphone est réduite, assez grande pour lire les petits
// caractères. Un PDF, une petite image ou une photo que le navigateur ne sait
// pas ouvrir part telle quelle.
export async function allegerPhoto(fichier) {
  if (!fichier.type.startsWith("image/") || fichier.size < 1.5 * 1024 * 1024) return fichier;
  try {
    const reduite = await (await fetch(await compresserImage(fichier, 2400, 0.85))).blob();
    return reduite.size < fichier.size ? new File([reduite], `${fichier.name.replace(/\.[a-z0-9]+$/i, "")}.jpg`, { type: "image/jpeg" }) : fichier;
  } catch {
    return fichier;
  }
}
