// Plantages de l'appli : calculs purs, sans base ni serveur — partagés par le
// serveur (lib/plantages.js), les pages d'erreur (app/error.js,
// app/global-error.js) et le parc des installations (lib/parcCalculs.js),
// vérifiés par npm run test:abonnements.
//
// Un plantage noté dit quelle page, quelle sorte d'erreur, combien de fois
// et quand — jamais de quoi reconnaître quelqu'un : ni adresse complète, ni
// identifiant, ni jeton d'un portail, ni nom, montant ou courriel.

// Pages ouvertes sans connexion (portails, documents envoyés) : on y
// vouvoie, sans bouton vers l'accueil de l'appli
export const PAGES_PUBLIQUES = [
  "annonce", "desabonnement", "entente", "inspection", "payer", "payer-facture", "portail-client", "portail-copro",
  "portail-locataire", "prelevement-abonnement", "signature", "soumission", "tracabilite",
];
const premierSegment = (chemin) => String(chemin || "").split("/")[1] || "";
export const estPagePublique = (chemin) => PAGES_PUBLIQUES.includes(premierSegment(chemin));

export const MAX_PLANTAGES = 40; // gardés, les plus récents
export const JOURS_PLANTAGES = 7; // montrés au parc

// Adresse vue par le navigateur → page, sans identifiant ni jeton :
// « /immobilier/baux/cm4x…/tal » → « /immobilier/baux/…/tal »
export function pageDuChemin(chemin) {
  const segments = String(chemin || "/").split(/[?#]/)[0].split("/").filter(Boolean).slice(0, 6);
  const publique = PAGES_PUBLIQUES.includes(segments[0]);
  return `/${segments.map((s, i) => {
    if (publique && i === 1) return "…"; // jeton du portail ou du document
    return /^[a-z]+(-[a-z]+|-\d{1,3})*$/.test(s) && s.length <= 30 ? s : "…";
  }).join("/")}`;
}

// Fichier de la page selon Next (« /immobilier/baux/[id]/page ») → page
export const pageDeLaRoute = (route) => String(route || "").replace(/^\/app(?=\/)/, "").replace(/\/(page|route)$/, "").replace(/\[+(\.\.\.)?\w+\]+/g, "…") || "/";

// Message d'erreur sans donnée personnelle. Prisma y met la requête entière
// (avec les valeurs) : seule sa dernière ligne dit ce qui n'allait pas.
export function nettoyerMessage(message) {
  const lignes = String(message || "").split("\n").map((l) => l.trim()).filter(Boolean);
  const ligne = (/prisma|invocation/i.test(lignes[0] || "") ? lignes.at(-1) : lignes[0]) || "";
  return ligne
    .replace(/https?:\/\/\S+/gi, "…")
    .replace(/[^\s@"'`(]+@[^\s@"'`)]+/g, "…")
    .replace(/"[^"]*"|«[^»]*»|“[^”]*”/g, "…") // texte lu (JSON reçu, contenu d'un champ)
    .replace(/'([^']*)'/g, (t, mot) => (/^[A-Za-z_$][\w$.]{0,40}$/.test(mot) && !/\d{3}/.test(mot) ? t : "…"))
    .replace(/[\w-]{20,}/g, (mot) => (/\d/.test(mot) ? "…" : mot)) // identifiants, jetons
    .replace(/\d(?:[\d\s().,-]*\d){3,}/g, "…") // téléphones, montants, numéros
    .slice(0, 200);
}

// L'appli vient d'être mise à jour pendant que la page était ouverte : ses
// anciens fichiers n'existent plus — recharger suffit, ce n'est pas un plantage
export const versionPerimee = (e) => e?.name === "ChunkLoadError" || /loading (css )?chunk|load chunk|dynamically imported module|Importing a module script failed|Failed to find Server Action/i.test(String(e?.message || ""));

// En-tête de navigation de Next illisible, trop gros ou en double : requête
// fabriquée par un robot qui sonde le site (souvent une adresse qui n'existe
// pas), ou page ouverte avant une mise à jour de Next — aucune page n'a planté
const requeteMalFormee = (e) => /router state header/i.test(String(e?.message || ""));

// Pas un plantage : redirection ou page introuvable de Next, visiteur parti
// avant la réponse, version périmée, requête mal formée
export function aIgnorer(e) {
  if (!e) return true;
  if (/^(NEXT_|DYNAMIC_SERVER_USAGE|BAILOUT_)/.test(String(e.digest || ""))) return true;
  if (e.name === "AbortError" || e.name === "ResponseAborted" || ["ECONNRESET", "EPIPE", "ABORT_ERR"].includes(e.code)) return true;
  return e.message === "aborted" || versionPerimee(e) || requeteMalFormee(e);
}

// Même plantage = même page, même sorte d'erreur, même message
export function empreintePlantage({ page, type, message }) {
  let h = 5381;
  for (const c of `${page}|${type}|${message}`) h = ((h * 33) ^ c.codePointAt(0)) >>> 0;
  return h.toString(36);
}

// Ajoute un plantage au journal (les plus récents d'abord) : le même dans la
// même version ne fait que monter le compte. Retourne { journal, nouveau }.
export function ajouterPlantage(journal, p, { commit = null, nb = 1, maintenant = new Date() } = {}) {
  const le = maintenant.toISOString();
  const liste = Array.isArray(journal) ? journal : [];
  const empreinte = empreintePlantage(p);
  const ancien = liste.find((x) => x.empreinte === empreinte && x.commit === commit);
  const entree = ancien
    ? { ...ancien, nb: ancien.nb + nb, dernierLe: le }
    : { empreinte, page: p.page, type: p.type, message: p.message, origine: p.origine, commit, nb, premierLe: le, dernierLe: le };
  return { journal: [entree, ...liste.filter((x) => x !== ancien)].slice(0, MAX_PLANTAGES), nouveau: !ancien };
}

// Plantages de la version qui roule, des derniers jours : une mise à jour
// (peut-être la correction) repart à zéro
export function plantagesRecents(journal, commit = null, maintenant = new Date()) {
  const limite = maintenant.getTime() - JOURS_PLANTAGES * 86400000;
  return (Array.isArray(journal) ? journal : []).filter((x) => x.commit === commit && Date.parse(x.dernierLe) >= limite);
}
