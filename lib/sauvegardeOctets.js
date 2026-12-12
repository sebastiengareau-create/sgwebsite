// Champs Bytes (PDF, relevés importés, clés d'accès…) dans le fichier de
// sauvegarde. JSON.stringify écrivait un Buffer comme une liste de chiffres
// — { type: "Buffer", data: [37, 80, 68, …] } —, soit environ 3,5 octets de
// texte par octet : un PDF de 1 Mo devenait 3,5 Mo, tous gardés en mémoire
// avant la compression. La sauvegarde les écrit maintenant en base64
// ({ type: "Buffer", base64: "JVBERi0…" }, 1,33 octet par octet) ; la
// restauration lit les deux formats, donc les anciennes sauvegardes aussi.
// Calculs purs, vérifiés par npm run test:comptabilite.

// Octets → forme écrite dans la sauvegarde (une valeur absente reste telle quelle)
function encoderOctets(valeur) {
  if (!(valeur instanceof Uint8Array)) return valeur;
  return { type: "Buffer", base64: Buffer.from(valeur.buffer, valeur.byteOffset, valeur.byteLength).toString("base64") };
}

// Forme lue d'une sauvegarde (base64, ou l'ancienne liste de chiffres) →
// Buffer ; null si ce n'est pas un champ d'octets
function decoderOctets(valeur) {
  if (!valeur || typeof valeur !== "object" || valeur.type !== "Buffer") return null;
  if (typeof valeur.base64 === "string") return Buffer.from(valeur.base64, "base64");
  if (Array.isArray(valeur.data)) return Buffer.from(valeur.data);
  return null;
}

// Remplace, dans les lignes d'une table, les champs d'octets nommés par leur
// forme base64 (sur place : le Buffer d'origine peut être libéré aussitôt)
function encoderLignes(lignes, champs) {
  if (!champs?.length) return lignes;
  for (const ligne of lignes) {
    for (const champ of champs) if (ligne[champ] != null) ligne[champ] = encoderOctets(ligne[champ]);
  }
  return lignes;
}

module.exports = { encoderOctets, decoderOctets, encoderLignes };
