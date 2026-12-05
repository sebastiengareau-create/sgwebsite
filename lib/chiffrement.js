// Chiffrement d'un petit secret gardé en base (mot de passe d'accès d'un
// client des Abonnements, en attendant l'envoi de sa lettre de bienvenue) :
// AES-256-GCM, clé tirée de SESSION_SECRET. Format : v1.<iv>.<tag>.<données>
// en base64url. Un secret qui ne se déchiffre plus (SESSION_SECRET changé)
// donne null : il est à inscrire de nouveau.

import crypto from "crypto";

const cle = () => crypto.createHash("sha256").update(`chiffrement:${process.env.SESSION_SECRET || "dev-secret-change-me"}`).digest();

export function chiffrer(texte) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", cle(), iv);
  const donnees = Buffer.concat([c.update(String(texte), "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), donnees.toString("base64url")].join(".");
}

export function dechiffrer(chaine) {
  const [v, iv, tag, donnees] = String(chaine || "").split(".");
  if (v !== "v1" || !iv || !tag || donnees === undefined) return null;
  try {
    const d = crypto.createDecipheriv("aes-256-gcm", cle(), Buffer.from(iv, "base64url"));
    d.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([d.update(Buffer.from(donnees, "base64url")), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}
