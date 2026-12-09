// Assemblées des copropriétaires — calculs purs (sans base de données),
// communs au serveur (lib/assemblees.js, procès-verbal) et aux écrans
// (Copropriété → Assemblées). Vérifiés par npm run test:copropriete.
//
// Voix : chaque unité vote selon sa quote-part. Les quotes-parts font
// 100 % dans chaque bâtiment ; une assemblée de toute la copropriété qui
// réunit plusieurs bâtiments rapporte donc chaque quote-part au total des
// unités convoquées (voixDesUnites) — un immeuble seul garde ses quotes-parts.
//
// Règles du Code civil du Québec reprises ici (la déclaration de copropriété
// peut en préciser d'autres) :
//  - quorum : les copropriétaires qui détiennent la majorité des voix,
//    présents ou représentés (procuration) ;
//  - un copropriétaire en retard de plus de trois mois dans ses charges
//    communes est privé de son droit de vote (art. 1094) — le gestionnaire
//    peut le rétablir (payé à l'ouverture de l'assemblée) ;
//  - majorités : MAJORITES ci-dessous.

import { argent, dateLisible } from "./coproprieteCalculs";

export const TYPES_ASSEMBLEE = [
  { code: "ANNUELLE", label: "Assemblée annuelle" },
  { code: "EXTRAORDINAIRE", label: "Assemblée extraordinaire" },
];

export const STATUTS_ASSEMBLEE = [
  { code: "PREPARATION", label: "En préparation", couleur: "#8A8F98" },
  { code: "CONVOQUEE", label: "Convoquée", couleur: "#2F6FB0" },
  { code: "TENUE", label: "Tenue", couleur: "#3E8E5A" },
  { code: "ANNULEE", label: "Annulée", couleur: "#C2453B" },
];

export const PRESENCES = [
  { code: "PRESENT", label: "Présent", court: "Présent" },
  { code: "DISTANCE", label: "Présent à distance", court: "À distance" }, // art. 1090 C.c.Q. : réputé présent
  { code: "PROCURATION", label: "Représenté par procuration", court: "Procuration" },
  { code: "ABSENT", label: "Absent", court: "Absent" },
];

export const CHOIX_VOTE = [
  { code: "POUR", label: "Pour", couleur: "#3E8E5A" },
  { code: "CONTRE", label: "Contre", couleur: "#C2453B" },
  { code: "ABSTENTION", label: "Abstention", couleur: "#8A8F98" },
];

// Majorités d'un point à voter. base : « presents » (voix des copropriétaires
// présents ou représentés qui ont le droit de vote) ou « tous » (voix de
// toutes les unités convoquées) ; seuil : part des voix POUR exigée (strictement
// plus que 0,5 pour une majorité, au moins le seuil sinon) ; nombre : part
// des copropriétaires (en nombre) exigée en plus, au besoin.
export const MAJORITES = [
  { code: "SIMPLE", label: "Majorité des voix des présents ou représentés", court: "Majorité simple", article: "art. 1096 C.c.Q.", base: "presents", seuil: 0.5, strict: true },
  { code: "ART_1097", label: "Trois quarts des voix des présents ou représentés", court: "Trois quarts (art. 1097)", article: "art. 1097 C.c.Q.", base: "presents", seuil: 0.75, strict: false },
  { code: "ART_1098", label: "Trois quarts des copropriétaires représentant 90 % des voix de tous", court: "90 % des voix (art. 1098)", article: "art. 1098 C.c.Q.", base: "tous", seuil: 0.9, strict: false, nombre: 0.75 },
  { code: "TOUS", label: "Majorité des voix de tous les copropriétaires", court: "Majorité absolue", article: "", base: "tous", seuil: 0.5, strict: true },
];

// Délai usuel de l'avis de convocation (la déclaration de copropriété le
// précise) : au moins DELAI_MIN jours, au plus DELAI_MAX jours avant
export const DELAI_MIN = 10;
export const DELAI_MAX = 30;
export const JOURS_PRIVE_VOTE = 90; // plus de trois mois de retard (art. 1094 C.c.Q.)

// Ordre du jour de départ d'une assemblée annuelle : [titre, à voter, majorité, description]
export const ORDRE_DU_JOUR_ANNUELLE = [
  ["Ouverture de l'assemblée et vérification du quorum", false],
  ["Élection du président et du secrétaire d'assemblée", true, "SIMPLE"],
  ["Lecture et adoption de l'ordre du jour", true, "SIMPLE"],
  ["Adoption du procès-verbal de la dernière assemblée", true, "SIMPLE"],
  ["Rapport du conseil d'administration", false],
  ["Présentation des états financiers de l'exercice", false],
  ["Présentation du budget prévisionnel et des cotisations", false, null, "Le conseil d'administration fixe les cotisations après avoir consulté l'assemblée."],
  ["Fonds de prévoyance : état et contributions", false],
  ["Élection des administrateurs", true, "SIMPLE"],
  ["Varia", false],
  ["Levée de l'assemblée", false],
];

// Ordre du jour de départ d'une assemblée extraordinaire
export const ORDRE_DU_JOUR_EXTRAORDINAIRE = [
  ["Ouverture de l'assemblée et vérification du quorum", false],
  ["Élection du président et du secrétaire d'assemblée", true, "SIMPLE"],
  ["Lecture et adoption de l'ordre du jour", true, "SIMPLE"],
  ["Proposition soumise au vote", true, "SIMPLE", "Décrivez la proposition (travaux, contrat, règlement de l'immeuble…) et choisissez la majorité qu'elle exige."],
  ["Levée de l'assemblée", false],
];

// Documents à joindre à l'avis de convocation de l'assemblée annuelle
export const A_JOINDRE_ANNUELLE = [
  "Le bilan et l'état des résultats de l'exercice écoulé",
  "L'état des dettes et des créances",
  "Le budget prévisionnel",
  "Tout projet de modification de la déclaration de copropriété",
  "Une note sur les contrats proposés et les travaux projetés",
];

const trouver = (liste, code) => liste.find((x) => x.code === code);
const arrondi = (n, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

// « 19:00 » → « 19 h », « 19:30 » → « 19 h 30 »
export function heureLisible(heure) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(heure || ""));
  if (!m) return "";
  return `${Number(m[1])} h${m[2] === "00" ? "" : ` ${m[2]}`}`;
}

// « samedi 14 mars 2027 à 10 h »
export function dateAssemblee(a) {
  const jour = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(a.date));
  return `${jour}${a.heure ? ` à ${heureLisible(a.heure)}` : ""}`;
}

// Jours d'aujourd'hui (Québec) jusqu'à l'assemblée : négatif une fois passée
export function joursAvant(a, maintenant = new Date()) {
  const auj = Date.parse(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(maintenant) + "T12:00:00Z");
  const jour = Date.parse(new Date(a.date).toISOString().slice(0, 10) + "T12:00:00Z");
  return Math.round((jour - auj) / 86400000);
}

// Fenêtre pour envoyer l'avis de convocation → { du, au } (dates), et où en
// est aujourd'hui : « TROP_TOT » | « OUVERTE » | « EN_RETARD »
export function fenetreConvocation(a, maintenant = new Date()) {
  const j = new Date(a.date);
  const du = new Date(j.getTime() - DELAI_MAX * 86400000);
  const au = new Date(j.getTime() - DELAI_MIN * 86400000);
  const reste = joursAvant(a, maintenant);
  const etat = reste > DELAI_MAX ? "TROP_TOT" : reste >= DELAI_MIN ? "OUVERTE" : "EN_RETARD";
  return { du, au, etat, reste };
}

// Voix de chaque unité convoquée, en % du total (100 au total) :
// { [uniteId]: voix }. Les quotes-parts d'un immeuble seul font déjà 100.
export function voixDesUnites(unites) {
  const total = unites.reduce((s, u) => s + (Number(u.quotePart) || 0), 0);
  if (total <= 0) return Object.fromEntries(unites.map((u) => [u.id, unites.length ? 100 / unites.length : 0]));
  return Object.fromEntries(unites.map((u) => [u.id, arrondi(((Number(u.quotePart) || 0) / total) * 100)]));
}

// Les électeurs : une ligne par unité convoquée.
// unites : [{ id, numero, quotePart, proprietaires: [{ id, nom }] }]
// presences : { [uniteId]: { presence, mandataire, voteRetabli } }
// comptes : { [uniteId]: { joursRetard, enRetard } } (etatCompteUnite)
// → [{ uniteId, numero, voix, presence, mandataire, present, prive, votant, groupe, proprietaires }]
export function electeurs(unites, presences = {}, comptes = {}) {
  const voix = voixDesUnites(unites);
  return unites.map((u) => {
    const p = presences?.[u.id] || {};
    const presence = trouver(PRESENCES, p.presence) ? p.presence : "ABSENT";
    const c = comptes[u.id];
    const retardGrave = Boolean(c && c.enRetard > 0.005 && c.joursRetard > JOURS_PRIVE_VOTE);
    const prive = retardGrave && !p.voteRetabli;
    const present = presence !== "ABSENT";
    // Un copropriétaire qui détient plusieurs unités compte une seule fois
    // en nombre : groupe = ses propriétaires (ou l'unité si elle n'en a pas)
    const ids = (u.proprietaires || []).map((x) => x.id).sort();
    return {
      uniteId: u.id, numero: u.numero, libelle: u.libelle || `Unité ${u.numero}`, voix: voix[u.id], presence, mandataire: presence === "PROCURATION" ? p.mandataire || "" : "",
      present, prive, retardGrave, joursRetard: c?.joursRetard || 0, votant: present && !prive,
      groupe: ids.length ? ids.join("+") : `unite:${u.id}`, proprietaires: u.proprietaires || [],
    };
  });
}

// Quorum : majorité des voix, copropriétaires présents ou représentés (sans
// ceux privés de leur droit de vote) → { voixPresentes, voixTotales, pourcent, atteint, presents, distance, procurations, prives }
export function quorum(liste) {
  const voixTotales = arrondi(liste.reduce((s, e) => s + e.voix, 0));
  const voixPresentes = arrondi(liste.filter((e) => e.votant).reduce((s, e) => s + e.voix, 0));
  const pourcent = voixTotales > 0 ? arrondi((voixPresentes / voixTotales) * 100, 2) : 0;
  return {
    voixPresentes, voixTotales, pourcent, atteint: voixTotales > 0 && voixPresentes > voixTotales / 2,
    presents: liste.filter((e) => e.presence === "PRESENT").length,
    distance: liste.filter((e) => e.presence === "DISTANCE").length,
    procurations: liste.filter((e) => e.presence === "PROCURATION").length,
    prives: liste.filter((e) => e.present && e.prive).length,
  };
}

// Résultat d'un point à voter selon sa majorité.
// votes : { [uniteId]: "POUR" | "CONTRE" | "ABSTENTION" } — seuls ceux des
// électeurs qui ont le droit de voter comptent ; un votant sans vote inscrit
// est compté à part (« sans vote »).
// → { pour, contre, abstention, sansVote, base, pourcentPour, nombrePour,
//     nombreTotal, adopte, regle, seuilTexte }
export function resultatVote(point, liste) {
  const m = trouver(MAJORITES, point.majorite) || MAJORITES[0];
  const votes = point.votes || {};
  const somme = (choix) => arrondi(liste.filter((e) => e.votant && votes[e.uniteId] === choix).reduce((s, e) => s + e.voix, 0));
  const pour = somme("POUR");
  const contre = somme("CONTRE");
  const abstention = somme("ABSTENTION");
  const presentes = arrondi(liste.filter((e) => e.votant).reduce((s, e) => s + e.voix, 0));
  const sansVote = arrondi(presentes - pour - contre - abstention);
  const tous = arrondi(liste.reduce((s, e) => s + e.voix, 0));
  const base = m.base === "tous" ? tous : presentes;
  const part = base > 0 ? pour / base : 0;
  let adopte = base > 0 && (m.strict ? part > m.seuil + 1e-9 : part >= m.seuil - 1e-9);
  // En nombre : les copropriétaires (groupes) qui votent pour, sur tous
  const groupes = new Set(liste.map((e) => e.groupe));
  const groupesPour = new Set(liste.filter((e) => e.votant && votes[e.uniteId] === "POUR").map((e) => e.groupe));
  if (m.nombre) adopte = adopte && groupes.size > 0 && groupesPour.size / groupes.size >= m.nombre - 1e-9;
  const seuilTexte = `${m.strict ? "plus de " : "au moins "}${Math.round(m.seuil * 100)} % des voix ${m.base === "tous" ? "de tous les copropriétaires" : "des présents ou représentés"}${m.nombre ? `, et ${Math.round(m.nombre * 100)} % des copropriétaires en nombre` : ""}`;
  return {
    pour, contre, abstention, sansVote: Math.max(0, sansVote), base, pourcentPour: base > 0 ? arrondi(part * 100, 2) : 0,
    nombrePour: groupesPour.size, nombreTotal: groupes.size, adopte, regle: m, seuilTexte,
  };
}

// Phrase du résultat pour le procès-verbal, en parts des voix sur lesquelles
// se calcule la majorité : « Adoptée — pour 80,47 %, contre 9,43 %, … »
export function phraseResultat(r) {
  const pc = (x) => `${(Math.round(x * 100) / 100).toLocaleString("fr-CA")} %`;
  const part = (x) => pc(r.base > 0 ? (x / r.base) * 100 : 0);
  const de = r.regle.base === "tous" ? "des voix de tous les copropriétaires" : "des voix des présents ou représentés";
  return `${r.adopte ? "Adoptée" : "Rejetée"} — pour ${part(r.pour)}, contre ${part(r.contre)}, abstention ${part(r.abstention)}${r.sansVote > 0.0001 ? `, sans vote ${part(r.sansVote)}` : ""} ${de}${r.regle.nombre ? ` ; ${r.nombrePour} copropriétaire${r.nombrePour > 1 ? "s" : ""} sur ${r.nombreTotal} pour` : ""} (${r.regle.court} : ${r.seuilTexte})`;
}

// ---------- Vote à distance (art. 1090 C.c.Q.) ----------
// Le copropriétaire qui participe à l'assemblée par un moyen technologique
// est réputé présent et vote par un moyen qui recueille les votes de façon
// vérifiable. Ici : le jour de l'assemblée, depuis son portail, il s'inscrit
// « à distance » (ParticipationDistanceCopro), puis vote chaque point quand
// le gestionnaire en ouvre le vote (PointAssembleeCopro.voteOuvert).

// Registre effectif : le registre tenu en salle, plus les unités inscrites à
// distance — une présence en salle ou par procuration l'emporte.
// participations : [{ uniteId }] → { [uniteId]: { presence, … } }
export function presencesEffectives(presences = {}, participations = []) {
  const r = { ...(presences || {}) };
  for (const p of participations || []) {
    const ligne = r[p.uniteId] || {};
    if (ligne.presence === "PRESENT" || ligne.presence === "PROCURATION" || ligne.presence === "DISTANCE") continue;
    r[p.uniteId] = { ...ligne, presence: "DISTANCE" };
  }
  return r;
}

// Votes effectifs d'un point : ceux inscrits en salle, remplacés par le vote
// à distance de la même unité. votesDistance : [{ uniteId, choix }]
export function votesEffectifs(votes = {}, votesDistance = []) {
  const r = { ...(votes || {}) };
  for (const v of votesDistance || []) if (trouver(CHOIX_VOTE, v.choix)) r[v.uniteId] = v.choix;
  return r;
}

// Le vote à distance est-il ouvert pour cette assemblée aujourd'hui ?
// → { ouvert, raison } — le jour même, assemblée convoquée et pas encore tenue
export function etatDistance(a, maintenant = new Date()) {
  if (!a?.voteDistance) return { ouvert: false, raison: "Cette assemblée ne se tient pas à distance." };
  if (a.statut === "TENUE") return { ouvert: false, raison: "L'assemblée est terminée." };
  if (a.statut === "ANNULEE") return { ouvert: false, raison: "L'assemblée est annulée." };
  if (a.statut !== "CONVOQUEE") return { ouvert: false, raison: "L'assemblée n'est pas encore convoquée." };
  const reste = joursAvant(a, maintenant);
  if (reste > 0) return { ouvert: false, raison: `La participation à distance ouvre le jour de l'assemblée (${dateAssemblee(a)}).` };
  if (reste < 0) return { ouvert: false, raison: "La date de l'assemblée est passée." };
  return { ouvert: true, raison: "" };
}

// Une unité peut-elle voter ce point à distance ?
// electeur : sa ligne d'electeurs() (registre effectif) → { ok, raison }
export function peutVoterADistance(a, point, electeur, maintenant = new Date()) {
  const e = etatDistance(a, maintenant);
  if (!e.ouvert) return { ok: false, raison: e.raison };
  if (!point?.vote) return { ok: false, raison: "Ce point n'est pas soumis au vote." };
  if (!point.voteOuvert) return { ok: false, raison: "Le vote de ce point n'est pas ouvert." };
  if (!electeur) return { ok: false, raison: "Cette unité n'est pas convoquée à l'assemblée." };
  if (electeur.presence === "PROCURATION") return { ok: false, raison: `Représentée par procuration${electeur.mandataire ? ` (${electeur.mandataire})` : ""} : votre mandataire vote pour cette unité.` };
  if (electeur.presence === "PRESENT") return { ok: false, raison: "Inscrite présente en salle : le vote se fait en salle." };
  if (electeur.presence !== "DISTANCE") return { ok: false, raison: "Inscrivez-vous d'abord : « Je participe à distance »." };
  if (electeur.prive) return { ok: false, raison: `Plus de ${JOURS_PRIVE_VOTE} jours de retard dans les charges communes : pas de droit de vote (art. 1094 C.c.Q.).` };
  return { ok: true, raison: "" };
}

// Liste « À faire » de l'assemblée : [{ cle, niveau, quoi, detail }]
export function aFaireAssemblee(a, { nbPoints = 0, maintenant = new Date() } = {}) {
  if (a.statut === "TENUE" || a.statut === "ANNULEE") return [];
  const items = [];
  const reste = joursAvant(a, maintenant);
  if (nbPoints === 0) items.push({ cle: "odj", niveau: 1, quoi: "Ordre du jour à préparer", detail: "Il accompagne l'avis de convocation" });
  if (a.statut === "PREPARATION") {
    const f = fenetreConvocation(a, maintenant);
    if (reste < 0) items.push({ cle: "passee", niveau: 0, quoi: "Date passée", detail: "Marque l'assemblée tenue ou annulée" });
    else if (f.etat === "EN_RETARD") items.push({ cle: "convocation", niveau: 0, quoi: "Avis de convocation en retard", detail: `L'assemblée a lieu dans ${reste} jour${reste > 1 ? "s" : ""} : le délai usuel est d'au moins ${DELAI_MIN} jours` });
    else if (f.etat === "OUVERTE") items.push({ cle: "convocation", niveau: 1, quoi: "Avis de convocation à envoyer", detail: `D'ici le ${dateLisible(f.au)}` });
    else items.push({ cle: "convocation", niveau: 2, quoi: "Avis de convocation à prévoir", detail: `À envoyer du ${dateLisible(f.du)} au ${dateLisible(f.au)}` });
  } else if (reste < 0) {
    items.push({ cle: "pv", niveau: 1, quoi: "Procès-verbal à rédiger", detail: "Présences, votes et décisions, puis ranger au dossier" });
  }
  return items;
}

export { argent };
