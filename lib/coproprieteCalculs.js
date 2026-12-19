// Listes et calculs de la copropriété (module « Copropriété », voir
// lib/copropriete.js) — sans accès à la base, donc utilisables aussi dans
// les composants du navigateur et le portail des copropriétaires.

import { argent } from "./format";

export { argent };

export const TYPES_UNITE = [
  { code: "LOGEMENT", label: "Logement", icone: "🏠" },
  { code: "COMMERCIAL", label: "Local commercial", icone: "🏪" },
  { code: "STATIONNEMENT", label: "Stationnement (fraction)", icone: "🅿️" },
  { code: "RANGEMENT", label: "Rangement (fraction)", icone: "📦" },
  { code: "AUTRE", label: "Autre", icone: "▫️" },
];

export const TYPES_OCCUPANT = [
  { code: "PROPRIETAIRE", label: "Propriétaire occupant" },
  { code: "LOCATAIRE", label: "Locataire" },
  { code: "OCCUPANT", label: "Autre occupant" },
];

export const TYPES_ESPACE = [
  { code: "STATIONNEMENT", label: "Stationnement", icone: "🅿️" },
  { code: "RANGEMENT", label: "Rangement / casier", icone: "📦" },
  { code: "VELO", label: "Support à vélo", icone: "🚲" },
  { code: "AUTRE", label: "Autre", icone: "▫️" },
];

export const MODES_ESPACE = [
  { code: "USAGE_RESTREINT", label: "Partie commune à usage restreint" },
  { code: "LOCATION", label: "Loué par le syndicat" },
];

export const TYPES_CHARGE = [
  { code: "COTISATION", label: "Charges communes (mensuel)" },
  { code: "SPECIALE", label: "Cotisation spéciale" },
  { code: "ESPACE", label: "Stationnement / rangement" },
  { code: "AUTRE", label: "Autre (frais, pénalité…)" },
];

export const MODES_PAIEMENT = [
  { code: "PREAUTORISE", label: "Prélèvement préautorisé" },
  { code: "VIREMENT", label: "Virement / Interac" },
  { code: "CHEQUE", label: "Chèque" },
  { code: "COMPTANT", label: "Comptant" },
  { code: "CARTE", label: "Carte de crédit (en ligne)" }, // payé au portail (Stripe, lib/paiementEnLigne.js)
  { code: "AUTRE", label: "Autre" },
];

export const CATEGORIES_TRAVAUX = [
  { code: "PLOMBERIE", label: "Plomberie" },
  { code: "ELECTRICITE", label: "Électricité" },
  { code: "CVAC", label: "Chauffage, ventilation, climatisation" },
  { code: "TOITURE", label: "Toiture" },
  { code: "ENVELOPPE", label: "Enveloppe (murs, fenêtres, balcons)" },
  { code: "STRUCTURE", label: "Structure, fondation" },
  { code: "ASCENSEUR", label: "Ascenseur" },
  { code: "INCENDIE", label: "Sécurité incendie" },
  { code: "STATIONNEMENT", label: "Stationnement, garage" },
  { code: "TERRAIN", label: "Terrain, déneigement, paysagement" },
  { code: "MENAGE", label: "Ménage, conciergerie" },
  { code: "PORTES", label: "Portes, serrures, contrôle d'accès" },
  { code: "AUTRE", label: "Autre" },
];

// Postes des comptes à payer du syndicat (Copropriété reliée à la
// comptabilité, lib/coproprieteCompta.js : un compte de dépenses chacun)
export const POSTES_COPRO = [
  { code: "REPARATIONS", numero: "5800", label: "Entretien et réparations" },
  { code: "PREVOYANCE", numero: "5810", label: "Travaux du fonds de prévoyance" },
  { code: "AUTOASSURANCE", numero: "5815", label: "Payé par le fonds d'autoassurance (franchises)" },
  { code: "ASSURANCES", numero: "5820", label: "Assurances" },
  { code: "ENERGIE", numero: "5830", label: "Électricité et chauffage des parties communes" },
  { code: "MENAGE", numero: "5840", label: "Entretien ménager" },
  { code: "DENEIGEMENT", numero: "5850", label: "Déneigement et paysagement" },
  { code: "GESTION", numero: "5860", label: "Gestion et administration" },
  { code: "HONORAIRES", numero: "5870", label: "Honoraires professionnels" },
  { code: "AUTRES", numero: "5880", label: "Autres dépenses" },
];

// Postes du budget des charges courantes : tous sauf les deux fonds, dont la
// contribution est budgétée à part (BudgetCopro.fondsPrevoyance et
// fondsAutoAssurance)
export const POSTES_BUDGET_COPRO = POSTES_COPRO.filter((p) => p.code !== "PREVOYANCE" && p.code !== "AUTOASSURANCE");

// Prévisions d'un budget par poste (BudgetCopro.postes, JSON), nettoyées :
// { code: montant } — postes connus, montants positifs arrondis au cent.
// → { postes } ou { erreur }
export function lirePostesBudget(entree) {
  if (entree == null) return { postes: {} };
  if (typeof entree !== "object" || Array.isArray(entree)) return { erreur: "Postes du budget invalides." };
  const postes = {};
  for (const [code, brut] of Object.entries(entree)) {
    const poste = POSTES_BUDGET_COPRO.find((p) => p.code === code);
    if (!poste) return { erreur: `Poste du budget inconnu : ${code}.` };
    if (brut === null || brut === "") continue;
    const n = Number(brut);
    if (!Number.isFinite(n) || n < 0 || n > 1e8) return { erreur: `Montant invalide pour « ${poste.label} ».` };
    if (n > 0) postes[code] = arrondi(n);
  }
  return { postes };
}
export const totalPostes = (postes) => arrondi(Object.values(postes || {}).reduce((s, v) => s + (Number(v) || 0), 0));
export const aDesPostes = (b) => Object.values(b?.postes || {}).some((v) => v > 0);

// Poste de la facture d'un bon de travail : celui choisi, sinon le fonds de
// prévoyance s'il paie, sinon selon la catégorie des travaux
const POSTE_SELON_CATEGORIE = { TERRAIN: "DENEIGEMENT", MENAGE: "MENAGE" };
export function posteTravail(t) {
  if (t?.poste && POSTES_COPRO.some((p) => p.code === t.poste)) return t.poste;
  if (t?.fondsPrevoyance) return "PREVOYANCE";
  return POSTE_SELON_CATEGORIE[t?.categorie] || "REPARATIONS";
}

// Bons de travail dont la facture compte dans les dépenses du syndicat (page
// Dépenses, comptes à payer) : terminés avec un coût, ou dont la facture du
// fournisseur est inscrite même avant la fin (acompte) ; datés de la facture,
// sinon de la fin, sinon de la création — même règle que les réparations de
// l'Immobilier. periode : condition Prisma sur une date ({ gte, lt })
export function filtreCoutsTravaux(periode) {
  return {
    coutReel: { gt: 0 },
    AND: [
      { OR: [{ statut: "TERMINE" }, { statut: { not: "ANNULE" }, numeroFacture: { not: null } }] },
      { OR: [{ dateFacture: periode }, { dateFacture: null, dateFin: periode }, { dateFacture: null, dateFin: null, creeLe: periode }] },
    ],
  };
}
export const dateCoutTravail = (t) => t.dateFacture || t.dateFin || t.creeLe;

// ---------- Dépenses de l'exercice comparées au budget ----------
//
// budgets [BudgetCopro] ; depenses [{ batimentId, date, poste, montant }] ;
// travaux [{ batimentId, date, poste, fondsPrevoyance, categorie, coutReel }]
// (factures des bons de travail, filtreCoutsTravaux) ; annee : exercice qui
// commence cette année-là ; batimentId : un bâtiment (ses dépenses et son
// budget), ou null : toute la copropriété (tous les budgets de l'exercice).
// Les dépenses au poste de chaque fonds (prévoyance, et ses bons « payé par le
// fonds de prévoyance » ; autoassurance) se comparent à la contribution à ce
// fonds ; toutes les autres aux charges courantes.
// → { debut, fin (« AAAA-MM » exclus), budget: { charges, prevoyance, autoAssurance, existe },
//     courantes, prevoyance, autoAssurance, total, parPoste [{ code, label, montant }], depenses, travaux, communes }
export function bilanExercice({ budgets, depenses = [], travaux = [], annee, batimentId = null, seul = true }) {
  const duBatiment = batimentId ? budgetsDuGroupe(budgets, batimentId, seul) : budgets;
  const budgetsAnnee = duBatiment.filter((b) => b.annee === annee);
  const moisDebut = budgetsAnnee[0]?.moisDebut || 1;
  const rangDebut = annee * 12 + (moisDebut - 1);
  const mois = (r) => `${Math.floor(r / 12)}-${String((r % 12) + 1).padStart(2, "0")}`;
  const dansExercice = (date) => {
    const d = new Date(date);
    const r = d.getUTCFullYear() * 12 + d.getUTCMonth();
    return r >= rangDebut && r < rangDebut + 12;
  };
  const duLieu = (x) => !batimentId || (x.batimentId || null) === batimentId;
  const deps = depenses.filter((d) => dansExercice(d.date) && duLieu(d));
  const trs = travaux.filter((t) => dansExercice(t.date) && duLieu(t));
  // Dépenses communes à toute la copropriété, hors du budget d'un bâtiment
  const communes = batimentId ? arrondi([...depenses, ...travaux.map((t) => ({ ...t, montant: t.coutReel }))].filter((x) => dansExercice(x.date) && !x.batimentId).reduce((s, x) => s + x.montant, 0)) : 0;

  const parCode = {};
  for (const d of deps) parCode[d.poste] = (parCode[d.poste] || 0) + d.montant;
  for (const t of trs) { const p = posteTravail(t); parCode[p] = (parCode[p] || 0) + t.coutReel; }
  const parPoste = POSTES_COPRO.filter((p) => parCode[p.code]).map((p) => ({ code: p.code, label: p.label, montant: arrondi(parCode[p.code]) }))
    .sort((a, b) => b.montant - a.montant);
  const prevoyance = arrondi(parCode.PREVOYANCE || 0);
  const autoAssurance = arrondi(parCode.AUTOASSURANCE || 0);
  const total = arrondi(Object.values(parCode).reduce((s, v) => s + v, 0));
  const somme = (k) => arrondi(budgetsAnnee.reduce((s, b) => s + (b[k] || 0), 0));
  // Prévisions par poste, additionnées entre les bâtiments
  const postes = {};
  for (const b of budgetsAnnee) for (const [code, v] of Object.entries(b.postes || {})) if (v > 0) postes[code] = arrondi((postes[code] || 0) + v);
  return {
    debut: mois(rangDebut), fin: mois(rangDebut + 12),
    budget: { charges: somme("chargesCourantes"), prevoyance: somme("fondsPrevoyance"), autoAssurance: somme("fondsAutoAssurance"), postes, existe: budgetsAnnee.length > 0 },
    courantes: arrondi(total - prevoyance - autoAssurance), prevoyance, autoAssurance, total, parPoste, reelParPoste: Object.fromEntries(Object.entries(parCode).map(([k, v]) => [k, arrondi(v)])), depenses: deps, travaux: trs, communes,
  };
}

// ---------- Prévision et réel par poste ----------
//
// bilan : résultat de bilanExercice ; jour « AAAA-MM-JJ » : la part écoulée de
// l'exercice donne le « prévu à ce jour » (prévision au prorata des jours).
// Chaque poste des charges courantes avec une prévision ou une dépense, puis,
// si le budget ne répartit pas toutes ses charges courantes, la part « non
// répartie » ; les deux fonds à part (contribution de l'année contre ce que
// le fonds a payé — il peut payer plus, à même son solde accumulé).
// État d'une ligne : DEPASSE (réel au-delà du prévu, ou dépense sans
// prévision), ATTENTION (au-delà du prévu à ce jour de plus de 10 %), OK.
// → { fraction, avecPostes, lignes [{ code, label, prevu, aDate, reel, ecart, pourcent, etat }],
//     nonReparti, courantes: { prevu, aDate, reel, ecart, pourcent, etat }, fonds [lignes] }
export function previsionReel(bilan, jour) {
  const [da, dm] = bilan.debut.split("-").map(Number);
  const [fa, fm] = bilan.fin.split("-").map(Number);
  const debut = Date.UTC(da, dm - 1, 1), fin = Date.UTC(fa, fm - 1, 1);
  const t = Date.parse(`${jour}T00:00:00Z`) + 86400000; // la journée comprise
  const fraction = Math.min(1, Math.max(0, (t - debut) / (fin - debut)));
  const ligne = (code, label, prevu, reel) => {
    const aDate = arrondi(prevu * fraction);
    const u = usageBudget(reel, prevu);
    const etat = reel > prevu + 0.005 ? "DEPASSE" : prevu > 0 && reel > aDate * 1.1 + 0.005 ? "ATTENTION" : "OK";
    return { code, label, prevu: arrondi(prevu), aDate, reel: arrondi(reel), ecart: arrondi(prevu - reel), pourcent: u.pourcent, etat };
  };
  const { postes, charges } = bilan.budget;
  const reel = bilan.reelParPoste || {};
  const lignes = POSTES_BUDGET_COPRO.filter((p) => postes[p.code] > 0 || reel[p.code] > 0)
    .map((p) => ligne(p.code, p.label, postes[p.code] || 0, reel[p.code] || 0));
  const nonReparti = arrondi(charges - totalPostes(postes));
  const courantes = ligne("COURANTES", "Charges courantes", charges, bilan.courantes);
  const fonds = [
    ["PREVOYANCE", "Fonds de prévoyance", bilan.budget.prevoyance, bilan.prevoyance],
    ["AUTOASSURANCE", "Fonds d'autoassurance", bilan.budget.autoAssurance, bilan.autoAssurance],
  ].filter(([, , p, r]) => p > 0 || r > 0).map(([c, l, p, r]) => ({ ...ligne(c, l, p, r), etat: "FONDS" }));
  return { fraction, avecPostes: totalPostes(postes) > 0, lignes, nonReparti, courantes, fonds };
}

// Part du budget utilisée → { pourcent, etat: "OK" | "ATTENTION" | "DEPASSE" | null }
// (attention dès 90 %, dépassé au-delà de 100 %) ; sans budget : null
export function usageBudget(depense, budget) {
  if (!(budget > 0)) return { pourcent: null, etat: null };
  const pourcent = Math.round((depense / budget) * 1000) / 10;
  return { pourcent, etat: pourcent > 100 ? "DEPASSE" : pourcent >= 90 ? "ATTENTION" : "OK" };
}

export const PRIORITES = [
  { code: "URGENTE", label: "Urgente", couleur: "#C2453B", rang: 0 },
  { code: "HAUTE", label: "Haute", couleur: "#D98A2B", rang: 1 },
  { code: "NORMALE", label: "Normale", couleur: "#5B8FD1", rang: 2 },
  { code: "BASSE", label: "Basse", couleur: "#8A8579", rang: 3 },
];

export const STATUTS_DEMANDE = [
  { code: "NOUVELLE", label: "Nouvelle", couleur: "#D98A2B", ouverte: true },
  { code: "ACCEPTEE", label: "Acceptée", couleur: "#5B8FD1", ouverte: true },
  { code: "EN_COURS", label: "Travaux en cours", couleur: "#8C6BC4", ouverte: true },
  { code: "TERMINEE", label: "Terminée", couleur: "#6FA96B", ouverte: false },
  { code: "REFUSEE", label: "Refusée", couleur: "#8A8579", ouverte: false },
];

export const STATUTS_TRAVAIL = [
  { code: "A_PLANIFIER", label: "À planifier", couleur: "#D98A2B", ouvert: true },
  { code: "PLANIFIE", label: "Planifié", couleur: "#5B8FD1", ouvert: true },
  { code: "EN_COURS", label: "En cours", couleur: "#8C6BC4", ouvert: true },
  { code: "TERMINE", label: "Terminé", couleur: "#6FA96B", ouvert: false },
  { code: "ANNULE", label: "Annulé", couleur: "#8A8579", ouvert: false },
];

export const TYPES_DEMANDE = [
  { code: "REPARATION", label: "Demande de réparation" },
  { code: "SIGNALEMENT", label: "Signalement d'un problème" },
];

export const TYPES_ENTRETIEN = [
  { code: "ENTRETIEN", label: "Entretien préventif", icone: "🛠️" },
  { code: "INSPECTION", label: "Inspection", icone: "🔍" },
];

// Ce qui revient le plus souvent dans un immeuble en copropriété au Québec :
// proposé à l'ajout d'un entretien, tout reste modifiable
export const ENTRETIENS_SUGGERES = [
  { titre: "Inspection des extincteurs portatifs", type: "INSPECTION", categorie: "INCENDIE", frequenceMois: 12, obligatoire: true },
  { titre: "Inspection du système d'alarme incendie", type: "INSPECTION", categorie: "INCENDIE", frequenceMois: 12, obligatoire: true },
  { titre: "Inspection des gicleurs", type: "INSPECTION", categorie: "INCENDIE", frequenceMois: 12, obligatoire: true },
  { titre: "Éclairage d'urgence et enseignes de sortie", type: "INSPECTION", categorie: "INCENDIE", frequenceMois: 12, obligatoire: true },
  { titre: "Inspection de l'ascenseur", type: "INSPECTION", categorie: "ASCENSEUR", frequenceMois: 12, obligatoire: true },
  { titre: "Inspection des façades (Loi sur le bâtiment, 5 étages et +)", type: "INSPECTION", categorie: "ENVELOPPE", frequenceMois: 60, obligatoire: true },
  { titre: "Inspection du stationnement étagé", type: "INSPECTION", categorie: "STATIONNEMENT", frequenceMois: 60, obligatoire: true },
  { titre: "Mise à jour de l'étude du fonds de prévoyance", type: "INSPECTION", categorie: "AUTRE", frequenceMois: 60, obligatoire: true },
  { titre: "Mise à jour du carnet d'entretien", type: "INSPECTION", categorie: "AUTRE", frequenceMois: 60, obligatoire: true },
  { titre: "Inspection de la toiture", type: "INSPECTION", categorie: "TOITURE", frequenceMois: 12 },
  { titre: "Entretien du système de chauffage / thermopompes", type: "ENTRETIEN", categorie: "CVAC", frequenceMois: 12 },
  { titre: "Changement des filtres de ventilation", type: "ENTRETIEN", categorie: "CVAC", frequenceMois: 3 },
  { titre: "Nettoyage des conduits de sécheuse", type: "ENTRETIEN", categorie: "CVAC", frequenceMois: 12 },
  { titre: "Ramonage des cheminées", type: "ENTRETIEN", categorie: "CVAC", frequenceMois: 12 },
  { titre: "Vérification des drains et clapets antiretour", type: "ENTRETIEN", categorie: "PLOMBERIE", frequenceMois: 12 },
  { titre: "Entretien du chauffe-eau commun", type: "ENTRETIEN", categorie: "PLOMBERIE", frequenceMois: 12 },
  { titre: "Nettoyage des gouttières et drains de toit", type: "ENTRETIEN", categorie: "TOITURE", frequenceMois: 6 },
  { titre: "Lavage des vitres et façades", type: "ENTRETIEN", categorie: "ENVELOPPE", frequenceMois: 12 },
  { titre: "Nettoyage du garage souterrain", type: "ENTRETIEN", categorie: "STATIONNEMENT", frequenceMois: 12 },
  { titre: "Vérification des portes de garage", type: "ENTRETIEN", categorie: "PORTES", frequenceMois: 6 },
];

export const CATEGORIES_DOCUMENTS = [
  { code: "PV_ASSEMBLEE", label: "Procès-verbaux des assemblées", icone: "🗳️" },
  { code: "REGLEMENTS", label: "Règlements de l'immeuble", icone: "📜" },
  { code: "DECLARATION", label: "Déclaration de copropriété", icone: "⚖️" },
  { code: "ETATS_FINANCIERS", label: "États financiers", icone: "📊" },
  { code: "BUDGETS", label: "Budgets annuels", icone: "💰" },
  { code: "CONTRATS", label: "Contrats de fournisseurs", icone: "🤝" },
  { code: "ASSURANCES", label: "Polices d'assurance", icone: "🛡️" },
  { code: "CARNET_ENTRETIEN", label: "Carnet d'entretien", icone: "🛠️" },
  { code: "FONDS_PREVOYANCE", label: "Étude du fonds de prévoyance", icone: "🏦" },
  { code: "SYNDICAT", label: "Documents du syndicat", icone: "🏛️" },
  { code: "AVIS", label: "Avis et communications", icone: "📣" },
  { code: "PLANS", label: "Plans et devis", icone: "📐" },
  { code: "CERTIFICATS", label: "Certificats, attestations, garanties", icone: "📄" },
  { code: "UNITE", label: "Documents propres à une unité", icone: "🔑" },
  { code: "AUTRE", label: "Autres", icone: "🗂️" },
];

export const VISIBILITES = [
  { code: "COPROPRIETAIRES", label: "Tous les copropriétaires (portail)" },
  { code: "UNITE", label: "Propriétaires de l'unité seulement" },
  { code: "ADMIN", label: "Administration seulement" },
];

export const libelle = (liste, code) => liste.find((x) => x.code === code)?.label || code || "—";
export const trouver = (liste, code) => liste.find((x) => x.code === code);

// « 2026-11-05 » d'une date enregistrée à midi UTC
export const dateCourte = (d) => (d ? new Date(d).toISOString().slice(0, 10) : "");

// Date lisible : « 5 nov. 2026 »
export function dateLisible(d) {
  if (!d) return "";
  return new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d));
}

// Pourcentage : « 2,345 % »
export function pourcent(n, decimales = 3) {
  const v = Number(n) || 0;
  // Espace insécable : « 7,5 % » ne se coupe jamais entre le chiffre et le %
  return `${v.toFixed(decimales).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",")}\u00a0%`;
}

const arrondi = (n) => Math.round(n * 100) / 100;

// ---------- Propriétaires ----------

// Propriétés en cours (sans date de fin) d'une unité ou d'un copropriétaire
export const enCours = (proprietes = []) => proprietes.filter((p) => !p.dateFin);

// Nom des propriétaires actuels d'une unité (proprietes incluant coproprietaire)
export function nomsProprietaires(unite) {
  return enCours(unite.proprietes).map((p) => p.coproprietaire?.nom).filter(Boolean).join(", ");
}

// Nom d'une unité dans une liste : « 101 », ou « 101 — Bâtiment A » quand
// son bâtiment est connu (le même numéro peut revenir dans chaque bâtiment)
export function nomUnite(unite, { avecBatiment = true } = {}) {
  if (!unite) return "";
  return avecBatiment && unite.batiment?.nom ? `${unite.numero} — ${unite.batiment.nom}` : unite.numero;
}

// Unité nommée à l'écran : « Unité 301 », suivie de son bâtiment quand la
// copropriété en a plusieurs — le même numéro revient dans chaque bâtiment
// (« Unité 301 · Le Pavillon du Canal »). plusieurs : !seulGroupe(unites) ;
// mot : « unité » au fil d'une phrase, "" pour le numéro seul.
export function libelleUnite(unite, plusieurs, { mot = "Unité" } = {}) {
  if (!unite) return "";
  const base = mot ? `${mot} ${unite.numero}` : String(unite.numero);
  return plusieurs && unite.batiment?.nom ? `${base} · ${unite.batiment.nom}` : base;
}

// Quote-part détenue par un copropriétaire, bâtiment par bâtiment : les
// quotes-parts font 100 % dans chaque bâtiment, on ne les additionne donc
// pas d'un bâtiment à l'autre. proprietes : [{ partDetenue, unite: {
// quotePart, batimentId, batiment: { nom } } }] → [{ batimentId, nom,
// quotePart, fractions }], dans l'ordre des propriétés
export function quotePartParBatiment(proprietes = []) {
  const groupes = new Map();
  for (const p of proprietes) {
    const cle = p.unite?.batimentId || null;
    if (!groupes.has(cle)) groupes.set(cle, { batimentId: cle, nom: p.unite?.batiment?.nom || null, quotePart: 0, fractions: 0 });
    const g = groupes.get(cle);
    g.quotePart += (p.unite?.quotePart || 0) * ((p.partDetenue ?? 100) / 100);
    g.fractions += 1;
  }
  return [...groupes.values()].map((g) => ({ ...g, quotePart: Math.round(g.quotePart * 10000) / 10000 }));
}

// ---------- Compte d'une unité ----------

export function soldeUnite({ charges = [], paiements = [] }) {
  const du = charges.reduce((s, c) => s + c.montant, 0);
  const paye = paiements.reduce((s, p) => s + p.montant, 0);
  return arrondi(du - paye);
}

// ---------- Comptes à recevoir ----------
// Une cotisation est datée du 1er de son mois et payable ce jour-là : elle
// est « à recevoir » jusqu'à son échéance, en retard dès le lendemain (une
// charge datée plus tard — cotisation spéciale — l'est à sa date). Les
// paiements couvrent les montants dus du plus ancien au plus récent.
const JOUR_MS = 86400000;
const jourDe = (d) => Math.floor(new Date(d).getTime() / JOUR_MS);
// Jour au Québec (nombre de jours depuis 1970), pour l'échéance
export function jourQuebec(maintenant = new Date()) {
  const [a, m, j] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(maintenant).split("-").map(Number);
  return Date.UTC(a, m - 1, j) / JOUR_MS;
}

// Retard à signaler en rouge (plus d'un mois de cotisations impayées)
export const JOURS_RETARD_GRAVE = 30;

// État du compte d'une unité : charges [{ date, montant }], paiements [{ montant }]
// → { solde, enRetard, aRecevoir, joursRetard, depuis, grave }
export function etatCompteUnite({ charges = [], paiements = [] }, maintenant = new Date()) {
  const auj = jourQuebec(maintenant);
  const solde = soldeUnite({ charges, paiements });
  const echues = charges.filter((c) => jourDe(c.date) < auj).sort((a, b) => new Date(a.date) - new Date(b.date));
  const couvert = paiements.reduce((s, p) => s + p.montant, 0) + echues.filter((c) => c.montant < 0).reduce((s, c) => s - c.montant, 0);
  const totalEchu = echues.filter((c) => c.montant > 0).reduce((s, c) => s + c.montant, 0);
  const enRetard = Math.min(Math.max(0, arrondi(totalEchu - couvert)), Math.max(0, solde));
  let depuis = null;
  if (enRetard > 0.005) {
    let cumul = 0;
    for (const c of echues) {
      if (c.montant <= 0) continue;
      cumul += c.montant;
      if (cumul - couvert > 0.005) { depuis = c.date; break; }
    }
  }
  const joursRetard = depuis ? auj - jourDe(depuis) : 0;
  return {
    solde,
    enRetard: enRetard > 0.005 ? enRetard : 0,
    aRecevoir: Math.max(0, arrondi(solde - (enRetard > 0.005 ? enRetard : 0))),
    joursRetard,
    depuis,
    grave: joursRetard > JOURS_RETARD_GRAVE,
  };
}

// Catégorie d'un compte pour les filtres : RETARD | A_RECEVOIR | AVANCE | A_JOUR
export function categorieCompte(compte) {
  if (!compte) return "A_JOUR";
  if (compte.enRetard > 0.005) return "RETARD";
  if (compte.solde > 0.005) return "A_RECEVOIR";
  if (compte.solde < -0.005) return "AVANCE";
  return "A_JOUR";
}

// Charges échues encore impayées, pour l'avis de retard : les paiements et
// crédits couvrent les plus anciennes d'abord (comme etatCompteUnite) ; leur
// total est le montant en retard → [{ id, date, libelle, montant, reste }]
export function chargesEnRetard({ charges = [], paiements = [] }, maintenant = new Date()) {
  const { enRetard } = etatCompteUnite({ charges, paiements }, maintenant);
  if (enRetard <= 0.005) return [];
  const auj = jourQuebec(maintenant);
  const echues = charges.filter((c) => jourDe(c.date) < auj).sort((a, b) => new Date(a.date) - new Date(b.date));
  let couvert = paiements.reduce((s, p) => s + p.montant, 0) + echues.filter((c) => c.montant < 0).reduce((s, c) => s - c.montant, 0);
  const lignes = [];
  for (const c of echues) {
    if (c.montant <= 0) continue;
    const pris = Math.min(Math.max(0, couvert), c.montant);
    couvert -= pris;
    const reste = arrondi(c.montant - pris);
    if (reste > 0.005) lignes.push({ id: c.id, date: c.date, libelle: c.description || libelle(TYPES_CHARGE, c.type), montant: c.montant, reste });
  }
  // Jamais plus que le montant en retard (un crédit daté plus tard le réduit) :
  // on retire l'excédent des plus récentes
  let exces = arrondi(lignes.reduce((s, l) => s + l.reste, 0) - enRetard);
  for (let i = lignes.length - 1; i >= 0 && exces > 0.005; i--) {
    const retire = Math.min(exces, lignes[i].reste);
    lignes[i].reste = arrondi(lignes[i].reste - retire);
    exces = arrondi(exces - retire);
  }
  return lignes.filter((l) => l.reste > 0.005);
}

// Relevé de la période : les lignes depuis le jour donné, précédées du solde
// reporté (le solde de tout ce qui précède) → { reporte, lignes }
export function releveDepuis(compte, depuis) {
  const tout = releveUnite(compte);
  if (!depuis) return { reporte: 0, lignes: tout };
  const debut = new Date(depuis);
  const avant = tout.filter((l) => new Date(l.date) < debut);
  return { reporte: avant.length ? avant[avant.length - 1].solde : 0, lignes: tout.filter((l) => new Date(l.date) >= debut) };
}

// Relevé chronologique : charges (+) et paiements (−), avec solde courant
export function releveUnite({ charges = [], paiements = [] }) {
  const lignes = [
    ...charges.map((c) => ({ id: c.id, genre: "charge", date: c.date, type: c.type, libelle: c.description || libelle(TYPES_CHARGE, c.type), montant: c.montant })),
    ...paiements.map((p) => ({ id: p.id, genre: "paiement", date: p.date, mode: p.mode, libelle: [libelle(MODES_PAIEMENT, p.mode), p.reference].filter((x) => x && x !== "—").join(" · ") || "Paiement", montant: -p.montant })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date) || (a.genre === "charge" ? -1 : 1));
  let solde = 0;
  for (const l of lignes) {
    solde = arrondi(solde + l.montant);
    l.solde = solde;
  }
  return lignes;
}

// ---------- Budget et répartition des charges ----------

export const totalBudget = (b) => arrondi((b?.chargesCourantes || 0) + (b?.fondsPrevoyance || 0) + (b?.fondsAutoAssurance || 0));

// Part de chaque unité dans le budget annuel, selon sa quote-part (valeur
// relative). Les quotes-parts devraient totaliser 100 % ; sinon, la
// répartition se fait au prorata du total réel, pour que tout le budget soit
// réparti, et l'écart est signalé.
export function repartitionBudget(budget, unites) {
  const totalQp = unites.reduce((s, u) => s + (u.quotePart || 0), 0);
  const total = totalBudget(budget);
  const lignes = unites.map((u) => {
    const ratio = totalQp > 0 ? (u.quotePart || 0) / totalQp : 0;
    const annuel = arrondi(total * ratio);
    return {
      uniteId: u.id,
      numero: u.numero,
      quotePart: u.quotePart || 0,
      charges: arrondi((budget?.chargesCourantes || 0) * ratio),
      prevoyance: arrondi((budget?.fondsPrevoyance || 0) * ratio),
      autoAssurance: arrondi((budget?.fondsAutoAssurance || 0) * ratio),
      annuel,
      mensuel: arrondi(annuel / 12),
    };
  });
  return { lignes, totalQp: Math.round(totalQp * 10000) / 10000, total, ecartQp: Math.abs(totalQp - 100) > 0.001 };
}

// Parts d'une cotisation (montant m, positif ou négatif) selon le budget :
// { exploitation, prevoyance, autoAssurance } — le reste à l'exploitation,
// pour que la somme fasse toujours m
export function partsCotisation(m, budget) {
  const total = (budget?.chargesCourantes || 0) + (budget?.fondsPrevoyance || 0) + (budget?.fondsAutoAssurance || 0);
  if (!(total > 0)) return { exploitation: arrondi(m), prevoyance: 0, autoAssurance: 0 };
  const prevoyance = arrondi((m * (budget.fondsPrevoyance || 0)) / total);
  const autoAssurance = arrondi((m * (budget.fondsAutoAssurance || 0)) / total);
  return { exploitation: arrondi(m - prevoyance - autoAssurance), prevoyance, autoAssurance };
}

// ---------- Fonds de prévoyance et d'autoassurance : solde accumulé ----------
//
// Deux fonds obligatoires du syndicat (Code civil du Québec, art. 1071) :
// le fonds de prévoyance (réparations majeures et remplacement des parties
// communes) et le fonds d'autoassurance (franchises d'assurance). Le solde de
// chacun part du dernier « solde de départ » inscrit pour lui (états
// financiers audités, étude du fonds), puis suit, mois par mois : + sa part
// dans les cotisations facturées (selon le budget de l'exercice, comme les
// livres : partsCotisation), + les mouvements inscrits (intérêts, cotisation
// spéciale versée au fonds, ajustement), − les dépenses et les factures de
// bons de travail à son poste. Chaque bâtiment a ses fonds quand il a son
// budget ; sans bâtiment : la copropriété entière.
export const FONDS_COPRO = [
  { code: "PREVOYANCE", label: "Fonds de prévoyance", court: "Prévoyance", part: "prevoyance", budget: "fondsPrevoyance", poste: "PREVOYANCE", icone: "🏗️", couleur: "#2F6FC0" },
  { code: "AUTOASSURANCE", label: "Fonds d'autoassurance", court: "Autoassurance", part: "autoAssurance", budget: "fondsAutoAssurance", poste: "AUTOASSURANCE", icone: "🛡️", couleur: "#7A55B8" },
];

export const TYPES_MOUVEMENT_FONDS = [
  { code: "SOLDE_DEPART", label: "Solde de départ", aide: "Solde du fonds à cette date, tiré des états financiers ou de l'étude du fonds. Le suivi repart de là." },
  { code: "INTERETS", label: "Intérêts gagnés" },
  { code: "SPECIALE", label: "Cotisation spéciale versée au fonds" },
  { code: "AJUSTEMENT", label: "Ajustement (+ ou −)" },
];

const moisCle = (date) => new Date(date).toISOString().slice(0, 7);

// cotisations [{ batimentId, periode « AAAA-MM », montant }] (charges
// « COTISATION », déjà additionnées par bâtiment et par mois) ;
// mouvements [{ id, batimentId, fonds, date, type, montant, description }] ;
// depenses [{ batimentId, date, poste, montant }] ; travaux [{ batimentId,
// date, poste, fondsPrevoyance, categorie, coutReel }] ; batimentId : un
// bâtiment, ou null : toute la copropriété ; seul : un seul groupe de
// répartition (tout va au même fonds) ; jusqu'a : « AAAA-MM » du dernier mois ;
// fonds : code de FONDS_COPRO
// → { solde, depart: { date, montant } | null, contributions, retraits, autres,
//     mois: [{ mois, contributions, retraits, autres, solde }], journal: [...] }
export function soldeFonds({ fonds: codeFonds = "PREVOYANCE", budgets = [], cotisations = [], mouvements: tous = [], depenses = [], travaux = [], batimentId = null, seul = true, jusqua }) {
  const F = FONDS_COPRO.find((x) => x.code === codeFonds) || FONDS_COPRO[0];
  const mouvements = tous.filter((m) => (m.fonds || "PREVOYANCE") === F.code);
  const fonds = (x) => (seul ? null : x.batimentId || null);
  // Seulement ce qui touche le fonds : un bâtiment sans rien au fonds n'en a pas
  const duFonds = [...cotisations, ...mouvements, ...depenses.filter((d) => d.poste === F.poste), ...travaux.filter((t) => posteTravail(t) === F.poste), ...budgets.filter((b) => b[F.budget] > 0)];
  const fondsVoulus = batimentId ? [batimentId] : seul ? [null] : [...new Set(duFonds.map(fonds))];
  const total = { solde: 0, depart: null, contributions: 0, retraits: 0, autres: 0, sansDepart: [] };
  const parMois = {};
  const contributionsFonds = {};
  const journal = [];
  for (const f of fondsVoulus) {
    const siens = (liste) => liste.filter((x) => fonds(x) === f);
    // Dernier solde de départ de ce fonds
    const departs = siens(mouvements).filter((m) => m.type === "SOLDE_DEPART").sort((a, b) => new Date(b.date) - new Date(a.date));
    const depart = departs[0] || null;
    const apres = (date) => !depart || new Date(date) > new Date(depart.date);
    const moisDepart = depart ? moisCle(depart.date) : null;
    if (depart) {
      total.solde += depart.montant;
      if (!total.depart || new Date(depart.date) < new Date(total.depart.date)) total.depart = { date: depart.date, montant: 0 };
      total.depart.montant += depart.montant;
      journal.push({ genre: "depart", date: depart.date, montant: depart.montant, mouvement: depart, batimentId: f });
    } else total.sansDepart.push(f);
    const ajouter = (mois, cle, v) => {
      parMois[mois] = parMois[mois] || { contributions: 0, retraits: 0, autres: 0 };
      parMois[mois][cle] += v;
      total[cle] += v;
      total.solde += cle === "retraits" ? -v : v;
    };
    // Contributions : part de ce fonds dans les cotisations du mois
    for (const c of siens(cotisations)) {
      if (moisDepart && c.periode <= moisDepart) continue;
      const budget = budgetDuGroupe(budgets, c.periode, c.batimentId || null, seul);
      const part = partsCotisation(c.montant, budget)[F.part];
      if (part) {
        ajouter(c.periode, "contributions", part);
        contributionsFonds[`${f || ""}|${c.periode}`] = (contributionsFonds[`${f || ""}|${c.periode}`] || 0) + part;
      }
    }
    for (const m of siens(mouvements)) {
      if (m.type === "SOLDE_DEPART" || !apres(m.date)) continue;
      ajouter(moisCle(m.date), "autres", m.montant);
      journal.push({ genre: "mouvement", date: m.date, montant: m.montant, mouvement: m, batimentId: f });
    }
    for (const d of siens(depenses)) {
      if (d.poste !== F.poste || !apres(d.date)) continue;
      ajouter(moisCle(d.date), "retraits", d.montant);
      journal.push({ genre: "depense", date: d.date, montant: -d.montant, depense: d, batimentId: f });
    }
    for (const t of siens(travaux)) {
      if (posteTravail(t) !== F.poste || !apres(t.date)) continue;
      ajouter(moisCle(t.date), "retraits", t.coutReel);
      journal.push({ genre: "travail", date: t.date, montant: -t.coutReel, travail: t, batimentId: f });
    }
  }
  // Contributions au journal : une ligne par fonds et par mois
  for (const [cle, v] of Object.entries(contributionsFonds)) {
    const [f, mois] = cle.split("|");
    if (arrondi(v)) journal.push({ genre: "contributions", date: new Date(`${mois}-15T12:00:00Z`), mois, montant: arrondi(v), batimentId: f || null });
  }
  // Journal du plus ancien au plus récent, avec le solde après chaque ligne
  journal.sort((x, y) => new Date(x.date) - new Date(y.date) || (x.genre === "depart" ? -1 : y.genre === "depart" ? 1 : 0));
  let courant = 0;
  for (const j of journal) {
    courant += j.montant;
    j.solde = arrondi(courant);
  }
  // Solde à la fin de chaque mois, du premier mois du journal à jusqua
  const mois = [];
  if (journal.length) {
    const premier = moisCle(journal[0].date);
    const fin = [jusqua || "", moisCle(journal.at(-1).date)].sort().at(-1);
    let [a, m] = premier.split("-").map(Number);
    let i = 0;
    let solde = 0;
    for (let k = premier; k <= fin; ) {
      while (i < journal.length && moisCle(journal[i].date) <= k) solde += journal[i++].montant;
      const v = parMois[k] || { contributions: 0, retraits: 0, autres: 0 };
      mois.push({ mois: k, contributions: arrondi(v.contributions), retraits: arrondi(v.retraits), autres: arrondi(v.autres), solde: arrondi(solde) });
      m += 1; if (m > 12) { m = 1; a += 1; }
      k = `${a}-${String(m).padStart(2, "0")}`;
    }
  }
  return {
    solde: arrondi(total.solde), depart: total.depart && { ...total.depart, montant: arrondi(total.depart.montant) },
    contributions: arrondi(total.contributions), retraits: arrondi(total.retraits), autres: arrondi(total.autres),
    sansDepart: total.sansDepart, mois, journal: [...journal].reverse(),
  };
}

// Le fonds de prévoyance doit recevoir au moins 5 % des charges courantes
// (Code civil du Québec, art. 1071) — tant que l'étude du fonds n'en exige
// pas plus
export function prevoyanceSuffisante(budget) {
  if (!budget?.chargesCourantes) return true;
  return (budget.fondsPrevoyance || 0) >= budget.chargesCourantes * 0.05 - 0.005;
}

// Budget en vigueur pour une période « 2026-11 » : l'exercice qui la couvre
export function budgetPourPeriode(budgets, periode) {
  const [a, m] = periode.split("-").map(Number);
  const rang = a * 12 + (m - 1);
  return budgets.find((b) => {
    const debut = b.annee * 12 + ((b.moisDebut || 1) - 1);
    return rang >= debut && rang < debut + 12;
  }) || null;
}

// ---------- Répartition par bâtiment ----------
//
// Les quotes-parts font 100 % dans chaque bâtiment, et chaque bâtiment a son
// budget, réparti entre ses unités. Groupes de répartition : les unités de
// chaque bâtiment, puis celles sans bâtiment (budget de la copropriété
// entière). Une copropriété d'un seul groupe garde aussi le budget sans
// bâtiment : rien ne change pour un immeuble seul.

// [{ batimentId (ou null), nom, unites }] — seulement les groupes qui ont des
// unités ; batiments : [{ id, nom }] dans l'ordre voulu
export function groupesRepartition(unites, batiments = []) {
  const groupes = batiments.map((b) => ({ batimentId: b.id, nom: b.nom, unites: unites.filter((u) => u.batimentId === b.id) }));
  const seules = unites.filter((u) => !u.batimentId || !batiments.some((b) => b.id === u.batimentId));
  // Bâtiment inconnu de la liste (non fourni) : son propre groupe
  const inconnus = [...new Set(seules.map((u) => u.batimentId).filter(Boolean))];
  for (const id of inconnus) groupes.push({ batimentId: id, nom: null, unites: seules.filter((u) => u.batimentId === id) });
  const sans = seules.filter((u) => !u.batimentId);
  if (sans.length) groupes.push({ batimentId: null, nom: batiments.length ? "Sans bâtiment" : null, unites: sans });
  return groupes.filter((g) => g.unites.length > 0);
}

// Budgets d'un groupe : les siens, d'abord ; le seul groupe de la
// copropriété prend aussi ceux sans bâtiment (ceux de la copropriété entière)
export function budgetsDuGroupe(budgets, batimentId, seulGroupe) {
  const siens = budgets.filter((b) => (b.batimentId || null) === (batimentId || null));
  if (!batimentId || !seulGroupe) return siens;
  return [...siens, ...budgets.filter((b) => !b.batimentId)];
}

// Budget qui couvre la période pour ce groupe, ou null
export function budgetDuGroupe(budgets, periode, batimentId, seulGroupe) {
  return budgetPourPeriode(budgetsDuGroupe(budgets, batimentId, seulGroupe), periode);
}

// Un seul groupe de répartition (un bâtiment, ou aucun) ?
export const seulGroupe = (unites) => new Set(unites.map((u) => u.batimentId || null)).size <= 1;

export function periodeLisible(periode) {
  if (!periode) return "";
  const [a, m] = periode.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(a, m - 1, 15)));
}

// ---------- Entretien préventif ----------

// Date + n mois, « 2026-11-05 » → « 2027-11-05 » (fin de mois ramenée au
// dernier jour du mois visé)
export function ajouterMois(date, n) {
  const d = new Date(date);
  const jour = d.getUTCDate();
  const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1, 12));
  const dernier = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(jour, dernier));
  return r;
}

// Échéance d'un entretien : en retard, ce mois-ci (30 jours) ou plus tard
export function etatEcheance(prochaineDate, aujourdhui = new Date()) {
  const jours = Math.floor((new Date(prochaineDate) - aujourdhui) / 86400000);
  if (jours < 0) return { code: "RETARD", label: `En retard de ${-jours} j`, couleur: "#C2453B", jours };
  if (jours <= 30) return { code: "BIENTOT", label: jours === 0 ? "Aujourd'hui" : `Dans ${jours} j`, couleur: "#D98A2B", jours };
  return { code: "PLUS_TARD", label: `Dans ${jours} j`, couleur: "#6FA96B", jours };
}

export function frequenceLisible(mois) {
  if (mois === 1) return "Chaque mois";
  if (mois === 12) return "Chaque année";
  if (mois % 12 === 0) return `Aux ${mois / 12} ans`;
  return `Aux ${mois} mois`;
}

// Taille d'un fichier : « 1,2 Mo »
export function taille(octets) {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

// ---------- Liste « À faire » du tableau de bord ----------
// Tout ce qui demande une action, du plus urgent au moins pressé :
// niveau 0 urgent, 1 à faire, 2 à prévoir → [{ cle, niveau, href, quoi, lieu, detail }]
// groupes : [{ batimentId, nom, qp, budget, nbUnites, cotisationsInscrites }]
// (un par bâtiment, ou un seul pour un immeuble seul) ; comptes : [{ uniteId,
// libelle, proprietaires, enRetard, joursRetard, grave }] ; sansProprietaire :
// [{ id, libelle }] ; demandes ouvertes : [{ id, numero, titre, priorite,
// statut, lieu }] ; entretiens actifs : [{ id, titre, prochaineDate, obligatoire }]
export const A_PREVOIR_JOURS = 14;
export function aFaireCopro({ groupes = [], comptes = [], sansProprietaire = [], demandes = [], entretiens = [], periode, cotisationsAuto = false, aujourdhui = new Date() }) {
  const items = [];
  const plusieurs = groupes.length > 1;
  const mois = periodeLisible(periode).split(" ")[0];
  for (const g of groupes) {
    if (g.nbUnites > 0 && Math.abs(g.qp - 100) > 0.001) {
      items.push({
        cle: `qp:${g.batimentId || "copro"}`, niveau: 0, href: g.batimentId && plusieurs ? `/copropriete/batiments/${g.batimentId}` : "/copropriete/unites",
        quoi: `Quotes-parts à corriger : ${pourcent(g.qp)} au lieu de 100 %`, lieu: plusieurs ? g.nom || "Unités sans bâtiment" : null,
        detail: "Selon la déclaration de copropriété",
      });
    }
  }
  const sansBudget = groupes.filter((g) => g.nbUnites > 0 && !g.budget);
  if (sansBudget.length > 0) {
    items.push({
      cle: "budget", niveau: 0, href: "/copropriete/finances", quoi: `Budget à adopter : aucun ne couvre ${mois}`,
      lieu: plusieurs ? sansBudget.map((g) => g.nom || "Sans bâtiment").join(", ") : null, detail: "Il faut un budget pour générer les cotisations",
    });
  }
  const aGenerer = groupes.filter((g) => g.nbUnites > 0 && g.budget && !g.cotisationsInscrites);
  if (aGenerer.length > 0) {
    items.push({
      cle: "cotisations", niveau: 1, href: "/copropriete/finances?onglet=COTISATIONS", quoi: `Cotisations de ${mois} à générer`,
      lieu: plusieurs ? aGenerer.map((g) => g.nom || "Sans bâtiment").join(", ") : null,
      detail: cotisationsAuto ? "Elles se génèrent toutes seules à la prochaine vérification" : "Ou laisse-les se générer toutes seules le 1er (Automatisations)",
    });
  }
  for (const c of [...comptes].filter((x) => x.enRetard > 0.005).sort((a, b) => b.joursRetard - a.joursRetard)) {
    items.push({
      cle: `retard:${c.uniteId}`, niveau: c.grave ? 0 : 1, href: `/copropriete/unites/${c.uniteId}`, quoi: `${argent(c.enRetard)} en retard`,
      lieu: [c.libelle, c.proprietaires].filter(Boolean).join(" — "), detail: `Depuis ${c.joursRetard} jour${c.joursRetard > 1 ? "s" : ""}${c.grave ? " · plus d'un mois" : ""}`,
    });
  }
  if (sansProprietaire.length > 0) {
    const un = sansProprietaire.length === 1 ? sansProprietaire[0] : null;
    items.push({
      cle: "sans-proprio", niveau: 1, href: un ? `/copropriete/unites/${un.id}` : "/copropriete/unites",
      quoi: un ? "Unité sans propriétaire inscrit" : `${sansProprietaire.length} unités sans propriétaire inscrit`,
      lieu: sansProprietaire.slice(0, 4).map((u) => u.libelle).join(", ") + (sansProprietaire.length > 4 ? "…" : ""), detail: "Inscris le propriétaire sur la fiche de l'unité",
    });
  }
  for (const d of demandes) {
    const urgente = d.priorite === "URGENTE";
    if (!urgente && d.statut !== "NOUVELLE") continue;
    items.push({
      cle: `demande:${d.id}`, niveau: urgente ? 0 : 1, href: `/copropriete/demandes/${d.id}`,
      quoi: `${urgente ? "Demande urgente" : "Nouvelle demande"} : ${d.titre}`, lieu: d.lieu || null,
      detail: `${d.numero}${d.statut === "NOUVELLE" ? " · à accepter ou refuser" : ""}`,
    });
  }
  for (const e of entretiens) {
    const etat = etatEcheance(e.prochaineDate, aujourdhui);
    if (etat.code === "RETARD") {
      items.push({ cle: `entretien:${e.id}`, niveau: e.obligatoire ? 0 : 1, href: "/copropriete/entretien?onglet=PREVENTIF", quoi: `${e.obligatoire ? "Inspection obligatoire" : "Entretien"} en retard : ${e.titre}`, lieu: null, detail: etat.label });
    } else if (etat.jours <= A_PREVOIR_JOURS) {
      items.push({ cle: `entretien:${e.id}`, niveau: 2, href: "/copropriete/entretien?onglet=PREVENTIF", quoi: `À prévoir : ${e.titre}${e.obligatoire ? " ⚖️" : ""}`, lieu: null, detail: etat.label });
    }
  }
  return items.map((x, i) => ({ x, i })).sort((a, b) => a.x.niveau - b.x.niveau || a.i - b.i).map(({ x }) => x);
}
