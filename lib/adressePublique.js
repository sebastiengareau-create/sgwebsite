// Adresse publique de l'appli (« https://demo.exemple.com », sans « / » à la
// fin), pour les liens envoyés aux clients, locataires et copropriétaires.
//
// adressePublique() : la variable APP_URL, sinon le domaine public que
// Railway donne au service (RAILWAY_PUBLIC_DOMAIN, fourni tout seul), sinon
// l'adresse de développement. Sert aussi hors d'une requête (vérifications
// planifiées, courriels automatiques).
//
// adresseDeLaRequete() : l'adresse par laquelle la personne utilise l'appli
// en ce moment — le lien qu'elle ouvre, copie ou envoie mène donc toujours
// à la bonne installation, même si APP_URL manque ou pointe ailleurs (une
// démo copiée d'un autre service, par exemple). Hors d'une requête, ou sans
// en-tête utilisable : adressePublique().

const sansBarre = (x) => String(x).trim().replace(/\/+$/, "");

export function adressePublique() {
  if (process.env.APP_URL) return sansBarre(process.env.APP_URL);
  const railway = process.env.RAILWAY_PUBLIC_DOMAIN;
  if (railway && /^[a-z0-9.-]+$/i.test(railway)) return `https://${railway}`;
  return "http://localhost:3000";
}

const HOTE_VALIDE = /^[a-z0-9.-]+(:\d{1,5})?$/i;

export async function adresseDeLaRequete() {
  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    const hote = (h.get("x-forwarded-host") || h.get("host") || "").split(",")[0].trim();
    if (!HOTE_VALIDE.test(hote)) return adressePublique();
    const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(hote);
    let proto = (h.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
    if (proto !== "http" && proto !== "https") proto = local ? "http" : "https";
    return `${proto}://${hote}`;
  } catch {
    return adressePublique();
  }
}
