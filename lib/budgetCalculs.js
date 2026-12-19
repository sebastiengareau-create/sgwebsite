// Budget et réel de la Comptabilité (/gerant/comptabilite/budget) — calculs
// purs, sans base de données, vérifiés par `npm run test:comptabilite`.
//
// Selon l'usage comptable : un budget par exercice, fait compte par compte
// du grand livre (revenus et dépenses), mois par mois. Le réel vient des
// écritures du journal. Pour chaque compte et chaque total :
//   - le mois choisi, le cumul de l'exercice jusqu'à ce mois et l'exercice
//     complet ;
//   - l'écart en $ et en %, favorable ou défavorable selon le sens du
//     compte (un revenu au-dessus du budget est favorable, une dépense
//     au-dessus est défavorable) ;
//   - la projection de fin d'exercice : réel à ce jour + budget des mois
//     qui restent ;
//   - l'exercice précédent, à la même date, pour comparer.
//
// Les lignes d'un budget : { [compteId]: [12 montants] }, le 1er montant
// étant le premier mois de l'exercice (BudgetComptable.moisDebut).

import { MOIS_COURTS } from "./comptaVisuel.js";
import { POSTES_BUDGET_COPRO } from "./coproprieteCalculs.js";

export const SEUIL_CONFORME = 0.02; // ± 2 % : dans la cible
export const SEUIL_ATTENTION = 0.1; // de 2 à 10 % défavorable : à surveiller

export const ETATS_ECART = {
  FAVORABLE: { label: "Favorable", couleur: "#2f9e5b" },
  CONFORME: { label: "Dans la cible", couleur: "#4F82C0" },
  ATTENTION: { label: "À surveiller", couleur: "#d08a12" },
  DEFAVORABLE: { label: "Défavorable", couleur: "#c8413b" },
  HORS_BUDGET: { label: "Hors budget", couleur: "#c8413b" },
  A_VENIR: { label: "À venir", couleur: "#7d8fb3" },
  VIDE: { label: "—", couleur: "#9C978A" },
};

const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
const somme = (t, de = 0, a = t.length - 1) => {
  let s = 0;
  for (let i = de; i <= a; i++) s += t[i] || 0;
  return cents(s);
};
export const zeros = () => Array(12).fill(0);

// Les 12 mois d'un exercice qui commence en `moisDebut` de `annee`
export function moisExercice(annee, moisDebut = 1) {
  return Array.from({ length: 12 }, (_, i) => {
    const m0 = moisDebut - 1 + i;
    const a = annee + Math.floor(m0 / 12);
    const mois = (m0 % 12) + 1;
    return { annee: a, mois, cle: `${a}-${String(mois).padStart(2, "0")}`, court: MOIS_COURTS[mois - 1] };
  });
}

// Nom de l'exercice : « 2027 », ou « 2027-2028 » s'il chevauche deux années
export function nomExercice(annee, moisDebut = 1) {
  return moisDebut === 1 ? String(annee) : `${annee}-${annee + 1}`;
}

// Position du mois d'aujourd'hui (« AAAA-MM-JJ ») dans l'exercice : -1 avant
// son début, 12 après sa fin
export function indexMoisCourant(annee, moisDebut, aujourdhui) {
  const cle = aujourdhui.slice(0, 7);
  const mois = moisExercice(annee, moisDebut);
  if (cle < mois[0].cle) return -1;
  if (cle > mois[11].cle) return 12;
  return mois.findIndex((m) => m.cle === cle);
}

// Mois montré à l'ouverture : celui d'aujourd'hui, borné à l'exercice
export function moisParDefaut(annee, moisDebut, aujourdhui) {
  return Math.min(11, Math.max(0, indexMoisCourant(annee, moisDebut, aujourdhui)));
}

// Un total réparti également sur 12 mois, au cent ; le reste au dernier mois
export function repartirEgal(total) {
  const t = cents(total);
  const base = Math.floor((t / 12) * 100) / 100;
  const mois = Array(12).fill(base);
  mois[11] = cents(t - base * 11);
  return mois;
}

// Un total réparti selon un profil (ex. le réel de l'an passé, pour garder
// la saisonnalité) ; profil vide ou de signes mêlés : également
export function repartirSelonProfil(total, profil = []) {
  const p = Array.from({ length: 12 }, (_, i) => Number(profil[i]) || 0);
  const s = p.reduce((a, b) => a + b, 0);
  if (!(s > 0) || p.some((v) => v < 0)) return repartirEgal(total);
  const t = cents(total);
  const mois = p.map((v) => Math.round((t * v) / s * 100) / 100);
  mois[11] = cents(t - somme(mois, 0, 10));
  return mois;
}

// Hausse (ou baisse) en % de chaque mois, arrondie au dollar
export function appliquerHausse(mois, pourcent) {
  const f = 1 + (Number(pourcent) || 0) / 100;
  return Array.from({ length: 12 }, (_, i) => Math.round((Number(mois?.[i]) || 0) * f));
}

// Lignes reçues d'un formulaire : seulement des comptes connus, 12 nombres
// finis au cent ; une ligne toute à zéro est retirée
export function normaliserLignes(lignes, idsPermis) {
  const permis = idsPermis ? new Set(idsPermis) : null;
  const propres = {};
  for (const [id, mois] of Object.entries(lignes || {})) {
    if (permis && !permis.has(id)) continue;
    if (!Array.isArray(mois)) continue;
    const m = Array.from({ length: 12 }, (_, i) => {
      const v = Number(mois[i]);
      return Number.isFinite(v) ? cents(v) : 0;
    });
    if (m.some((v) => v !== 0)) propres[id] = m;
  }
  return propres;
}

// Budget de départ d'un nouvel exercice : vide, le réel de l'exercice
// précédent ou son budget, avec une hausse en % au besoin
export function budgetDepart({ depart = "vide", reelPrecedent = {}, budgetPrecedent = {}, hausse = 0, sens = {} }) {
  if (depart === "vide") return {};
  const source = depart === "budget" ? budgetPrecedent : reelPrecedent;
  const lignes = {};
  for (const [id, mois] of Object.entries(source || {})) {
    // Un compte de revenu ou de dépense au solde contraire (crédit sur une
    // dépense) n'a pas de sens comme prévision : on le laisse à zéro
    const m = appliquerHausse(mois, hausse).map((v) => (sens[id] && v < 0 ? 0 : v));
    if (m.some((v) => v !== 0)) lignes[id] = m;
  }
  return lignes;
}

// Écart d'un réel sur son budget, selon le sens du compte
export function etatEcart(type, budget, reel) {
  const b = cents(budget);
  const r = cents(reel);
  const ecart = cents(r - b);
  // Positif : défavorable (moins de revenus, ou plus de dépenses que prévu)
  const defavorable = type === "REVENU" ? b - r : r - b;
  const pourcent = b !== 0 ? (ecart / Math.abs(b)) * 100 : null;
  let etat;
  if (b === 0 && r === 0) etat = "VIDE";
  else if (b === 0) etat = defavorable > 0 ? "HORS_BUDGET" : "FAVORABLE";
  else {
    const ratio = defavorable / Math.abs(b);
    if (ratio <= -SEUIL_CONFORME) etat = "FAVORABLE";
    else if (ratio <= SEUIL_CONFORME) etat = "CONFORME";
    else if (ratio <= SEUIL_ATTENTION) etat = "ATTENTION";
    else etat = "DEFAVORABLE";
  }
  const favorable = defavorable < 0;
  return { budget: b, reel: r, ecart, pourcent: pourcent === null ? null : Math.round(pourcent * 10) / 10, favorable, etat };
}

// Mois pas encore commencé : on ne compare pas un réel encore inconnu
function aVenir(budget, reel) {
  return { budget: cents(budget), reel: cents(reel), ecart: 0, pourcent: null, favorable: false, etat: "A_VENIR" };
}

// Part du budget utilisée (0 à …) pour les jauges ; null sans budget
export function utilisation(budget, reel) {
  return budget > 0 ? Math.max(0, reel / budget) : null;
}

// Budget comparé au réel, compte par compte et au total.
//   comptes : [{ id, numero, nom, type }] — revenus et dépenses
//   lignes : budget { id: [12] } ; reel, precedent : { id: [12] }
//   mois : position du mois choisi (0 à 11) ; courant : position du mois
//     d'aujourd'hui (-1 à 12), qui borne le réel connu pour la projection
export function budgetVsReel({ comptes = [], lignes = {}, reel = {}, precedent = {}, mois = 11, courant = 12 }) {
  const m = Math.min(11, Math.max(0, mois));
  // Mois écoulés (réel connu) : jusqu'au mois d'aujourd'hui inclus
  const dernierConnu = Math.min(11, courant);

  const lignesComptes = [];
  for (const c of comptes) {
    if (c.type !== "REVENU" && c.type !== "DEPENSE") continue;
    const b = (lignes[c.id] || zeros()).map(cents);
    const r = (reel[c.id] || zeros()).map(cents);
    const p = (precedent[c.id] || zeros()).map(cents);
    const vide = [b, r, p].every((t) => t.every((v) => v === 0));
    if (vide && !c.toujours) continue;
    const annuel = somme(b);
    const reelADate = dernierConnu >= 0 ? somme(r, 0, dernierConnu) : 0;
    const projection = cents(reelADate + (dernierConnu < 11 ? somme(b, dernierConnu + 1, 11) : 0));
    lignesComptes.push({
      id: c.id, numero: c.numero, nom: c.nom, type: c.type,
      budget: b, reel: r, precedent: p,
      mois: (m > dernierConnu ? aVenir : (x, y) => etatEcart(c.type, x, y))(b[m], r[m]),
      cumul: { ...(m > dernierConnu ? aVenir : (x, y) => etatEcart(c.type, x, y))(somme(b, 0, m), somme(r, 0, m)), precedent: somme(p, 0, m) },
      annuel: { budget: annuel, reel: somme(r), reste: cents(annuel - somme(r)), precedent: somme(p) },
      projection: etatEcart(c.type, annuel, projection),
    });
  }
  lignesComptes.sort((a, b) => a.numero.localeCompare(b.numero, "fr", { numeric: true }));

  const section = (type) => totaliser(type, lignesComptes.filter((l) => l.type === type), m, dernierConnu);
  const revenus = section("REVENU");
  const depenses = section("DEPENSE");
  const resultat = resultatNet(revenus, depenses, m, dernierConnu);

  return { comptes: lignesComptes, revenus, depenses, resultat, mois: m, courant };
}

function totaliser(type, liste, m, dernierConnu) {
  const add = (cle) => Array.from({ length: 12 }, (_, i) => cents(liste.reduce((s, l) => s + l[cle][i], 0)));
  const budget = add("budget");
  const reel = add("reel");
  const precedent = add("precedent");
  return completer(type, budget, reel, precedent, m, dernierConnu);
}

function resultatNet(rev, dep, m, dernierConnu) {
  const diff = (cle) => Array.from({ length: 12 }, (_, i) => cents(rev[cle][i] - dep[cle][i]));
  // Le résultat net se lit comme un revenu : au-dessus du budget, favorable
  return completer("REVENU", diff("budget"), diff("reel"), diff("precedent"), m, dernierConnu);
}

function completer(type, budget, reel, precedent, m, dernierConnu) {
  const annuel = somme(budget);
  const reelADate = dernierConnu >= 0 ? somme(reel, 0, dernierConnu) : 0;
  const projection = cents(reelADate + (dernierConnu < 11 ? somme(budget, dernierConnu + 1, 11) : 0));
  return {
    budget, reel, precedent,
    parMois: budget.map((b, i) => (i > dernierConnu ? aVenir(b, reel[i]) : etatEcart(type, b, reel[i]))),
    mois: (m > dernierConnu ? aVenir : (x, y) => etatEcart(type, x, y))(budget[m], reel[m]),
    cumul: { ...(m > dernierConnu ? aVenir : (x, y) => etatEcart(type, x, y))(somme(budget, 0, m), somme(reel, 0, m)), precedent: somme(precedent, 0, m) },
    annuel: { budget: annuel, reel: somme(reel), reste: cents(annuel - somme(reel)), precedent: somme(precedent) },
    projection: etatEcart(type, annuel, projection),
  };
}

// Courbes cumulées du résultat net : budget, réel (jusqu'au mois
// d'aujourd'hui) et projection (du dernier mois connu à la fin)
export function courbesCumulees(resultat, courant = 12) {
  const dernierConnu = Math.min(11, courant);
  let cb = 0, cr = 0;
  const points = [];
  for (let i = 0; i < 12; i++) {
    cb = cents(cb + resultat.budget[i]);
    cr = cents(cr + resultat.reel[i]);
    points.push({ budget: cb, reel: i <= dernierConnu ? cr : null, projection: null });
  }
  if (dernierConnu >= 0 && dernierConnu < 11) {
    let cp = points[dernierConnu].reel;
    points[dernierConnu].projection = cp;
    for (let i = dernierConnu + 1; i < 12; i++) {
      cp = cents(cp + resultat.budget[i]);
      points[i].projection = cp;
    }
  }
  return points;
}

// Les plus grands écarts défavorables et favorables du cumul, en dollars —
// la gestion par exception : ce qui mérite qu'on s'y arrête
export function plusGrandsEcarts(comptes, { nombre = 5, vue = "cumul" } = {}) {
  const avecSens = comptes
    .map((l) => {
      const e = l[vue];
      const impact = l.type === "REVENU" ? e.ecart : -e.ecart; // + favorable
      return { id: l.id, numero: l.numero, nom: l.nom, type: l.type, ...e, impact: cents(impact) };
    })
    .filter((l) => Math.abs(l.impact) >= 1);
  const defavorables = avecSens.filter((l) => l.impact < 0).sort((a, b) => a.impact - b.impact).slice(0, nombre);
  const favorables = avecSens.filter((l) => l.impact > 0).sort((a, b) => b.impact - a.impact).slice(0, nombre);
  return { defavorables, favorables };
}

const argentCourt = (v) => {
  const a = Math.abs(v);
  const s = a >= 1000 ? `${(a / 1000).toLocaleString("fr-CA", { maximumFractionDigits: 1 })} k$` : `${Math.round(a)} $`;
  return s.replace(/\u00a0|\u202f/g, " ");
};

// Phrase de l'en-tête : où en est le résultat net cumulé sur le budget
export function phraseBudget({ resultat, moisLabel, avecBudget }) {
  if (!avecBudget) return "Aucun budget pour cet exercice : crée-le pour suivre tes revenus et tes dépenses contre ce que tu avais prévu.";
  const { budget, reel, ecart, etat } = resultat.cumul;
  if (etat === "A_VENIR") return `L'exercice n'est pas encore commencé : un résultat net de ${argentCourt(resultat.annuel.budget)} est prévu${resultat.annuel.budget < 0 ? " (perte)" : ""}.`;
  const quoi = reel >= 0 ? `un bénéfice de ${argentCourt(reel)}` : `une perte de ${argentCourt(reel)}`;
  if (Math.abs(ecart) < 1) return `Jusqu'à ${moisLabel}, ${quoi} — pile sur le budget.`;
  const sens = ecart > 0 ? `${argentCourt(ecart)} de mieux` : `${argentCourt(ecart)} de moins`;
  return `Jusqu'à ${moisLabel}, ${quoi}, soit ${sens} que les ${argentCourt(budget)} prévus.`;
}

// Export CSV (séparateur « ; », virgule décimale, lisible par Excel)
export function csvBudget(analyse, exercice) {
  const n = (v) => (Number(v) || 0).toFixed(2).replace(".", ",");
  const tete = ["Compte", "Nom", "Type", ...exercice.flatMap((m) => [`Budget ${m.cle}`, `Réel ${m.cle}`]), "Budget annuel", "Réel", "Projection", "Exercice précédent"];
  const ligne = (numero, nom, type, l) => [
    numero, nom, type,
    ...exercice.flatMap((_, i) => [n(l.budget[i]), n(l.reel[i])]),
    n(l.annuel.budget), n(l.annuel.reel), n(l.projection.reel), n(l.annuel.precedent),
  ];
  const rangs = [tete];
  for (const l of analyse.comptes) rangs.push(ligne(l.numero, l.nom, l.type === "REVENU" ? "Revenu" : "Dépense", l));
  rangs.push(ligne("", "Total des revenus", "", analyse.revenus));
  rangs.push(ligne("", "Total des dépenses", "", analyse.depenses));
  rangs.push(ligne("", "Résultat net", "", analyse.resultat));
  return rangs.map((r) => r.map((c) => (/[;"\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(";")).join("\n");
}

// ---------- Budget de la Copropriété relié au budget comptable ----------
//
// Avec la Copropriété reliée à la comptabilité, le budget de chaque
// bâtiment (BudgetCopro, Charges → Budget) alimente les comptes du syndicat
// dans le budget comptable, mois par mois — chaque montant annuel réparti
// également sur les 12 mois de son exercice, comme les cotisations
// facturées chaque mois :
//   - revenus : charges courantes → cotisations du fonds d'exploitation,
//     contribution au fonds de prévoyance et au fonds d'autoassurance →
//     leurs comptes de cotisations ;
//   - dépenses : chaque poste du budget → le compte de son poste
//     « Copropriété — … » ; la part des charges courantes non répartie par
//     poste → « Autres dépenses ».
// Les dépenses payées par les fonds ne sont pas budgétées : la contribution
// s'accumule dans le fonds (le résultat net du syndicat).
//
// comptes : { exploitation, prevoyance, autoAssurance, postes: { CODE: id } }
// (identifiants des comptes du grand livre) ; exercice : moisExercice(…)
// → { lignes: { id: [12] }, ids: [comptes reliés], budgets: nombre de
// budgets de la Copropriété qui touchent l'exercice }
export function lignesDepuisCopro({ budgetsCopro = [], exercice, comptes }) {
  const index = new Map(exercice.map((m, i) => [m.cle, i]));
  const ids = [comptes.exploitation, comptes.prevoyance, comptes.autoAssurance, ...POSTES_BUDGET_COPRO.map((p) => comptes.postes?.[p.code])].filter(Boolean);
  const lignes = {};
  const ajouter = (id, montant, positions) => {
    if (!id || !(montant > 0)) return;
    const mois = repartirEgal(montant);
    const t = (lignes[id] ||= zeros());
    positions.forEach((i, k) => { if (i !== undefined) t[i] = cents(t[i] + mois[k]); });
  };
  let budgets = 0;
  for (const b of budgetsCopro) {
    const positions = moisExercice(b.annee, b.moisDebut || 1).map((m) => index.get(m.cle));
    if (positions.every((i) => i === undefined)) continue;
    budgets += 1;
    ajouter(comptes.exploitation, b.chargesCourantes, positions);
    ajouter(comptes.prevoyance, b.fondsPrevoyance, positions);
    ajouter(comptes.autoAssurance, b.fondsAutoAssurance, positions);
    let reparti = 0;
    for (const p of POSTES_BUDGET_COPRO) {
      const v = Number(b.postes?.[p.code]) || 0;
      if (v > 0) { ajouter(comptes.postes?.[p.code], v, positions); reparti += v; }
    }
    ajouter(comptes.postes?.AUTRES, cents((b.chargesCourantes || 0) - reparti), positions);
  }
  return { lignes, ids: [...new Set(ids)], budgets };
}

// Lignes du budget comptable une fois les comptes reliés remplacés par ce
// que donne la Copropriété (les autres comptes ne changent pas)
export function fusionnerCopro(lignes, copro) {
  const resultat = { ...(lignes || {}) };
  for (const id of copro.ids) {
    if (copro.lignes[id]) resultat[id] = copro.lignes[id];
    else delete resultat[id];
  }
  return resultat;
}

export function memesLignes(a, b) {
  const trier = (l) => { const n = normaliserLignes(l); return JSON.stringify(Object.keys(n).sort().map((k) => [k, n[k]])); };
  return trier(a) === trier(b);
}
