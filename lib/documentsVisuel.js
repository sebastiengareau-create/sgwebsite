// Les pages des Documents (/gerant/documents), sans base de données : le
// résumé de chaque modèle de lettre (champs remplis tout seuls, passages à
// compléter, objet), son usage d'après les courriels envoyés, les lettres du
// bandeau, les barres des cartes, le filtre et les phrases.
// Vérifié par npm run test:documents.

import { CHAMPS, DESTINATAIRES, passagesACompleter } from "./documents";

// Couleur de chaque destinataire : bleu des employés, vert des clients
export const COULEURS_DESTINATAIRES = { EMPLOYE: "#2f6fbf", CLIENT: "#2f9e57" };
export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const libelleDestinataires = (d) => `${DESTINATAIRES[d]?.libelle.toLowerCase() || "destinataire"}s`;

// Un modèle en bref : champs remplis tout seuls (distincts), passages entre
// [crochets] à compléter, objet (ligne « Objet : », sinon la première
// phrase après la date et la salutation), nombre de lignes
export function resumeModele(m) {
  const connus = CHAMPS[m.destinataire] || {};
  const champs = [...new Set((m.contenu.match(/\{([a-z_]+)\}/g) || []).map((c) => c.slice(1, -1)).filter((c) => Object.hasOwn(connus, c)))];
  const lignes = m.contenu.split("\n").map((l) => l.trim()).filter(Boolean);
  const objet = m.contenu.match(/^\s*Objet\s*:\s*(.+)$/m)?.[1].trim()
    || lignes.find((l) => !/^\{ville_entreprise\}|,\s*le\s*\{date\}|^\{date\}$/.test(l) && !/^(madame|monsieur|bonjour|à qui de droit|cher|chère)/i.test(l))
    || "";
  // Les {champs} de l'objet montrés par leur nom : « — ‹Nom de l'employé› »
  const lisible = objet.replace(/\{([a-z_]+)\}/g, (tout, c) => (Object.hasOwn(connus, c) ? `‹${connus[c]}›` : tout));
  return {
    champs, libellesChamps: champs.map((c) => connus[c]),
    aCompleter: passagesACompleter(m.contenu).length,
    objet: lisible.length > 90 ? `${lisible.slice(0, 89)}…` : lisible,
    lignes: lignes.length,
  };
}

const cle = (destinataire, nom) => `${destinataire}|${nom}`;

// Usage de chaque modèle d'après l'historique des courriels (par son nom) :
// Map « destinataire|nom » → { courriels, envois, dernier }
export function usageModeles(envois) {
  const usage = new Map();
  for (const e of envois) {
    const k = cle(e.destinataire, e.modeleNom);
    const u = usage.get(k) || { courriels: 0, envois: 0, dernier: null };
    u.courriels += e.nbEnvoyes || 0;
    u.envois += 1;
    if (!u.dernier || new Date(e.creeLe) > new Date(u.dernier)) u.dernier = e.creeLe;
    usage.set(k, u);
  }
  return usage;
}
export const usageDe = (usage, m) => usage.get(cle(m.destinataire, m.nom)) || { courriels: 0, envois: 0, dernier: null };

// « 2026-12-01 », l'heure du Québec : en morceaux, car chaque navigateur a sa
// façon d'écrire une date (un mois seul peut donner « 12/2026 »)
const JOUR_QC = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
function jourDe(d) {
  const p = Object.fromEntries(JOUR_QC.formatToParts(new Date(d)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const moisDe = (d) => jourDe(d).slice(0, 7);

// Chiffres de l'en-tête : modèles par destinataire, courriels du mois
// (envoyés, échecs, envois groupés) et dernier envoi
export function resumeDocuments(modeles, envois, destinataires, maintenant = new Date()) {
  const mois = moisDe(maintenant);
  const duMois = envois.filter((e) => moisDe(e.creeLe) === mois);
  const parDestinataire = Object.fromEntries(destinataires.map((d) => [d, modeles.filter((m) => m.destinataire === d).length]));
  const dernier = envois.reduce((p, e) => (!p || new Date(e.creeLe) > new Date(p.creeLe) ? e : p), null);
  return {
    total: Object.values(parDestinataire).reduce((n, x) => n + x, 0), parDestinataire,
    mois: {
      courriels: duMois.reduce((n, e) => n + (e.nbEnvoyes || 0), 0),
      envois: duMois.length,
      echecs: duMois.reduce((n, e) => n + (e.nbEchecs || 0), 0),
      groupes: duMois.filter((e) => e.groupe).length,
    },
    dernier: dernier ? { date: dernier.creeLe, modele: dernier.modeleNom } : null,
  };
}

const MOIS_LONG = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });

// Phrase du bandeau
export function phraseDocuments(r, destinataires, maintenant = new Date()) {
  if (!r.total) return "Aucun modèle de lettre encore. Crée le premier : il se remplira avec la fiche de chacun.";
  const debut = `${pluriel(r.total, "lettre")} prête${r.total > 1 ? "s" : ""} à remplir${destinataires.length > 1 ? `, ${destinataires.map((d) => `${r.parDestinataire[d]} pour les ${libelleDestinataires(d)}`).join(" et ")}` : ` pour les ${libelleDestinataires(destinataires[0])}`}.`;
  const mois = MOIS_LONG.format(new Date(maintenant));
  if (r.mois.echecs) return `${debut} ${pluriel(r.mois.echecs, "courriel")} ${r.mois.echecs > 1 ? "ne se sont" : "ne s'est"} pas rendu${r.mois.echecs > 1 ? "s" : ""} en ${mois}.`;
  return `${debut} ${r.mois.courriels ? pluriel(r.mois.courriels, "courriel") : "Aucun courriel"} envoyé${r.mois.courriels > 1 ? "s" : ""} en ${mois}.`;
}

// Les modèles du bandeau : les plus envoyés d'abord, puis par nom
export const parUsage = (modeles, usage = new Map()) => [...modeles].sort((a, b) => usageDe(usage, b).courriels - usageDe(usage, a).courriels || a.nom.localeCompare(b.nom, "fr"));

// Les barres des six derniers mois : courriels rendus (de : nbEnvoyes) ou non
export function barresMois(envois, de, couleur, maintenant = new Date()) {
  const [a, m] = moisDe(maintenant).split("-").map(Number);
  return [5, 4, 3, 2, 1, 0].map((k) => {
    const d = new Date(Date.UTC(a, m - 1 - k, 15)), cle = d.toISOString().slice(0, 7);
    const total = envois.filter((e) => moisDe(e.creeLe) === cle).reduce((n, e) => n + (de(e) || 0), 0);
    return { cle, total, couleur, titre: `${MOIS_LONG.format(d)} : ${total}` };
  });
}

// Filtre de la liste : destinataire (vide : tous) et recherche dans le nom
// et le texte (accents et majuscules confondus)
const sansAccents = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export function filtrerModeles(modeles, { destinataire = "", terme = "" } = {}) {
  const q = sansAccents(terme.trim());
  return modeles
    .filter((m) => (!destinataire || m.destinataire === destinataire) && (!q || sansAccents(m.nom).includes(q) || sansAccents(m.contenu).includes(q)))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
}

// « aujourd'hui », « hier », « il y a 5 jours », « le 3 octobre »
const JOUR_MOIS = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", timeZone: "America/Toronto" });
export function quandLisible(date, maintenant = new Date()) {
  if (!date) return "";
  const jours = Math.round((new Date(`${jourDe(maintenant)}T12:00:00Z`) - new Date(`${jourDe(date)}T12:00:00Z`)) / 86400000);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  if (jours < 30) return `il y a ${jours} jours`;
  return `le ${JOUR_MOIS.format(new Date(date)).replace(/^1 /, "1er ")}`;
}
