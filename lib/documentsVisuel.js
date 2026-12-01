// Visuel de l'accueil des Documents (/gerant/documents), sans base de
// données : le résumé de chaque modèle de lettre (champs remplis tout
// seuls, passages à compléter, objet), son usage d'après l'historique des
// courriels, les tiroirs du classeur de l'en-tête
// (app/gerant/documents/BureauDocuments.js), le filtre et la phrase.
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

const MOIS_QC = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit" });
const moisDe = (d) => MOIS_QC.format(new Date(d));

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

// Phrase de l'en-tête
export function phraseDocuments(r, destinataires, maintenant = new Date()) {
  if (!r.total) return "Aucun modèle de lettre encore : crée le premier.";
  const parts = destinataires.length > 1
    ? ` : ${destinataires.map((d) => `${r.parDestinataire[d]} aux ${libelleDestinataires(d)}`).join(", ")}`
    : ` aux ${libelleDestinataires(destinataires[0])}`;
  const morceaux = [`${pluriel(r.total, "modèle")} de lettre${parts}`];
  const mois = MOIS_LONG.format(new Date(maintenant));
  if (r.mois.courriels > 0) {
    morceaux.push(`${pluriel(r.mois.courriels, "courriel")} envoyé${r.mois.courriels > 1 ? "s" : ""} en ${mois}${r.mois.groupes ? `, dont ${pluriel(r.mois.groupes, "envoi")} groupé${r.mois.groupes > 1 ? "s" : ""}` : ""}`);
  } else {
    morceaux.push(`aucun courriel envoyé en ${mois}`);
  }
  return `${morceaux.join(" · ")}.`;
}

// Tiroirs du classeur : un par destinataire permis, ses modèles en onglets
// (les plus utilisés d'abord, puis par nom) : [{ destinataire, libelle,
// couleur, n, onglets: [{ id, nom }] }]
export function tiroirsClasseur(modeles, destinataires, usage = new Map()) {
  return destinataires.map((d) => {
    const siens = modeles.filter((m) => m.destinataire === d)
      .sort((a, b) => usageDe(usage, b).courriels - usageDe(usage, a).courriels || a.nom.localeCompare(b.nom, "fr"));
    return { destinataire: d, libelle: libelleDestinataires(d), couleur: COULEURS_DESTINATAIRES[d] || "#7c838c", n: siens.length, onglets: siens.map((m) => ({ id: m.id, nom: m.nom })) };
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
const JOUR_QC = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
export function quandLisible(date, maintenant = new Date()) {
  if (!date) return "";
  const jours = Math.round((new Date(`${JOUR_QC.format(new Date(maintenant))}T12:00:00Z`) - new Date(`${JOUR_QC.format(new Date(date))}T12:00:00Z`)) / 86400000);
  if (jours <= 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  if (jours < 30) return `il y a ${jours} jours`;
  return `le ${JOUR_MOIS.format(new Date(date)).replace(/^1 /, "1er ")}`;
}
