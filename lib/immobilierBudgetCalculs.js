// Budget des immeubles (Immobilier → Budget, /immobilier/budget) — calculs
// purs, vérifiés par `npm run test:immobilier`.
//
// Un budget par immeuble et par année civile (comme l'impôt) :
//   - loyers prévus, mois par mois, d'après les baux de chaque logement
//     (loyersPrevus) : le bail en vigueur, le bail suivant d'un logement
//     reloué, la reconduction au nouveau loyer à la fin d'un bail actif dont
//     le locataire ne quitte pas, sinon le logement est vacant ; ou un montant
//     annuel saisi à la place ;
//   - inoccupation et mauvaises créances, en % des loyers ;
//   - autres revenus (stationnements, buanderie, frais) ;
//   - dépenses par poste (POSTES_IMMO, les mêmes que les comptes à payer),
//     les travaux majeurs à part : ils s'amortissent, ce n'est pas une
//     dépense de l'année.
// Prévu et réel : le réel est celui de l'Immobilier — loyers et frais
// inscrits, dépenses à leur catégorie, factures des réparations à leur poste.

import { POSTES_IMMO } from "./immobilierCalculs.js";
import { etatEcart, repartirEgal, zeros, moisExercice } from "./budgetCalculs.js";

const cents = (n) => Math.round((Number(n) || 0) * 100) / 100;
const somme = (t, de = 0, a = 11) => { let s = 0; for (let i = de; i <= a; i++) s += t[i] || 0; return cents(s); };

export const POSTES_BUDGET_IMMO = POSTES_IMMO.filter((p) => p.code !== "IMMOBILISATION");
export const POSTE_INVESTISSEMENTS = POSTES_IMMO.find((p) => p.code === "IMMOBILISATION");

const jour = (d) => (d ? new Date(d).toISOString().slice(0, 10) : null);

// Loyer et état d'un logement un mois donné (le 15, en « AAAA-MM-JJ »)
function loyerDuMois(baux, quand) {
  const fin = (b) => jour(b.terminaisonLe) || jour(b.dateFin) || "9999-12-31";
  const valides = baux.filter((b) => b.statut !== "RESILIE" || b.terminaisonLe);
  const enVigueur = valides
    .filter((b) => jour(b.dateDebut) <= quand && fin(b) >= quand)
    .sort((a, b) => jour(b.dateDebut).localeCompare(jour(a.dateDebut)))[0];
  if (enVigueur) return { etat: "BAIL", loyer: cents(enVigueur.loyer), bailId: enVigueur.id };
  // Aucun bail ce mois-là : le dernier bail actif, arrivé à sa fin normale,
  // se reconduit si le locataire ne quitte pas (au nouveau loyer s'il est
  // accepté ou sans réponse ; au loyer actuel s'il est refusé — le TAL
  // fixera le loyer) — à moins qu'un bail plus récent ait commencé et fini
  const precedent = valides
    .filter((b) => fin(b) < quand)
    .sort((a, b) => fin(b).localeCompare(fin(a)))[0];
  if (precedent && precedent.statut === "ACTIF" && !precedent.terminaisonLe && precedent.dateFin && precedent.reponseAvis !== "QUITTE") {
    const loyer = precedent.reponseAvis === "REFUSE" ? precedent.loyer : precedent.nouveauLoyer || precedent.loyer;
    return { etat: "RECONDUIT", loyer: cents(loyer), bailId: precedent.id };
  }
  return { etat: "VACANT", loyer: 0, bailId: null };
}

// Loyers prévus de l'année, logement par logement et par immeuble.
// logements : [{ id, numero, immeubleId, baux: [{ id, dateDebut, dateFin,
// loyer, nouveauLoyer, statut, reponseAvis, terminaisonLe }] }]
// → { parImmeuble: { id: [12] }, parLogement: { id: [{ etat, loyer }] } }
export function loyersPrevus(logements, annee) {
  const parImmeuble = {};
  const parLogement = {};
  for (const l of logements) {
    const mois = Array.from({ length: 12 }, (_, i) => loyerDuMois(l.baux || [], `${annee}-${String(i + 1).padStart(2, "0")}-15`));
    parLogement[l.id] = mois;
    const t = (parImmeuble[l.immeubleId] ||= zeros());
    mois.forEach((m, i) => { t[i] = cents(t[i] + m.loyer); });
  }
  return { parImmeuble, parLogement };
}

// Revenus et dépenses prévus d'un budget, mois par mois
//   loyersMois : loyers d'après les baux (loyersPrevus) de cet immeuble
// → { loyersBruts, inoccupation, loyers[12] (nets), autres[12], postes:
//    { code: [12] }, investissements, revenus, depenses, resultat, auto }
export function previsionImmeuble(budget, loyersMois = zeros()) {
  const auto = budget.loyers === null || budget.loyers === undefined;
  const bruts = auto ? loyersMois.map(cents) : repartirEgal(budget.loyers);
  const taux = Math.min(100, Math.max(0, Number(budget.vacance) || 0)) / 100;
  const loyers = bruts.map((v) => cents(v * (1 - taux)));
  const autres = repartirEgal(budget.autresRevenus || 0);
  const postes = {};
  for (const p of POSTES_BUDGET_IMMO) {
    const v = Number(budget.postes?.[p.code]) || 0;
    if (v > 0) postes[p.code] = repartirEgal(v);
  }
  const loyersBruts = somme(bruts);
  const revenus = cents(somme(loyers) + somme(autres));
  const depenses = cents(Object.values(postes).reduce((s, m) => s + somme(m), 0));
  return {
    auto, loyersBruts, inoccupation: cents(loyersBruts - somme(loyers)),
    loyers, autres, postes,
    investissements: cents(Number(budget.postes?.IMMOBILISATION) || 0),
    revenus, depenses, resultat: cents(revenus - depenses),
  };
}

// Réel de l'année d'un immeuble, mois par mois
//   charges : [{ type, montant, date }] ; depenses : [{ categorie, montant,
//   date }] ; reparations : [{ poste (déjà calculé), coutReel, date }]
export function reelImmeuble({ charges = [], depenses = [], reparations = [] }, annee) {
  const mois = (d) => {
    const s = jour(d);
    return s && s.startsWith(`${annee}-`) ? Number(s.slice(5, 7)) - 1 : -1;
  };
  const loyers = zeros(), autres = zeros(), postes = {};
  const ajouter = (t, i, v) => { if (i >= 0) t[i] = cents(t[i] + (Number(v) || 0)); };
  for (const c of charges) ajouter(c.type === "LOYER" ? loyers : autres, mois(c.date), c.montant);
  for (const d of depenses) ajouter((postes[d.categorie] ||= zeros()), mois(d.date), d.montant);
  for (const r of reparations) ajouter((postes[r.poste] ||= zeros()), mois(r.date), r.coutReel);
  return { loyers, autres, postes };
}

// Prévu et réel d'un ou de plusieurs immeubles, jusqu'au mois `courant`
// (0 à 11 ; -1 : année à venir ; 12 : année terminée)
// → { lignes: [{ code, label, type, groupe, prevu, aDate, reel, …etatEcart }],
//    revenus, depenses, resultat, investissements } (mêmes champs)
export function prevuReelImmo(previsions, reels, courant = 12) {
  const dernier = Math.min(11, courant);
  const add = (a, b) => a.map((v, i) => cents(v + (b?.[i] || 0)));
  let pLoyers = zeros(), pAutres = zeros(), rLoyers = zeros(), rAutres = zeros();
  const pPostes = {}, rPostes = {};
  let investissements = 0;
  for (const p of previsions) {
    pLoyers = add(pLoyers, p.loyers); pAutres = add(pAutres, p.autres);
    for (const [k, m] of Object.entries(p.postes)) pPostes[k] = add(pPostes[k] || zeros(), m);
    investissements = cents(investissements + p.investissements);
  }
  for (const r of reels) {
    rLoyers = add(rLoyers, r.loyers); rAutres = add(rAutres, r.autres);
    for (const [k, m] of Object.entries(r.postes)) rPostes[k] = add(rPostes[k] || zeros(), m);
  }
  const ligne = (code, label, type, groupe, prevu, reel) => {
    const aDate = dernier >= 0 ? somme(prevu, 0, dernier) : 0;
    const r = dernier >= 0 ? somme(reel, 0, dernier) : 0;
    const e = dernier < 0 ? { ecart: 0, pourcent: null, favorable: false, etat: "A_VENIR" } : etatEcart(type, aDate, r);
    return { code, label, type, groupe, prevu: somme(prevu), aDate, reel: somme(reel), ...e, reelADate: r, moisPrevu: prevu, moisReel: reel };
  };
  const lignes = [
    ligne("LOYERS", "Loyers (moins l'inoccupation)", "REVENU", "revenus", pLoyers, rLoyers),
    ligne("AUTRES_REVENUS", "Autres revenus", "REVENU", "revenus", pAutres, rAutres),
    ...POSTES_BUDGET_IMMO
      .filter((p) => pPostes[p.code] || rPostes[p.code])
      .map((p) => ligne(p.code, p.label, "DEPENSE", "depenses", pPostes[p.code] || zeros(), rPostes[p.code] || zeros())),
  ].filter((l) => l.groupe === "revenus" ? l.prevu || l.reel || l.code === "LOYERS" : true);
  const tot = (groupe, type) => {
    const ls = lignes.filter((l) => l.groupe === groupe);
    const pm = ls.reduce((a, l) => add(a, l.moisPrevu), zeros());
    const rm = ls.reduce((a, l) => add(a, l.moisReel), zeros());
    return ligne(groupe.toUpperCase(), groupe === "revenus" ? "Total des revenus" : "Total des dépenses", type, groupe, pm, rm);
  };
  const revenus = tot("revenus", "REVENU");
  const depenses = tot("depenses", "DEPENSE");
  const resultat = ligne("RESULTAT", "Résultat d'exploitation", "REVENU", "resultat",
    revenus.moisPrevu.map((v, i) => cents(v - depenses.moisPrevu[i])),
    revenus.moisReel.map((v, i) => cents(v - depenses.moisReel[i])));
  const inv = rPostes.IMMOBILISATION || zeros();
  return {
    lignes, revenus, depenses, resultat,
    investissements: { prevu: investissements, reel: somme(inv) },
  };
}

// Budget de départ d'après le réel de l'an passé, avec une hausse en %
// (arrondi au dollar) ; les loyers restent calculés d'après les baux
export function budgetImmoDepuisReel(reel, hausse = 0) {
  const f = 1 + (Number(hausse) || 0) / 100;
  const postes = {};
  for (const p of POSTES_IMMO) {
    const v = somme(reel.postes[p.code] || []);
    if (v > 0) postes[p.code] = Math.round(v * f);
  }
  return { loyers: null, vacance: 0, autresRevenus: Math.max(0, Math.round(somme(reel.autres) * f)), postes };
}

// Postes saisis dans un formulaire : postes connus, montants ≥ 0 au cent
export function lirePostesImmo(entree) {
  if (entree == null) return { postes: {} };
  if (typeof entree !== "object" || Array.isArray(entree)) return { erreur: "Postes du budget invalides." };
  const postes = {};
  for (const [code, brut] of Object.entries(entree)) {
    const poste = POSTES_IMMO.find((p) => p.code === code);
    if (!poste) return { erreur: `Poste du budget inconnu : ${code}.` };
    if (brut === null || brut === "") continue;
    const n = Number(String(brut).replace(",", "."));
    if (!Number.isFinite(n) || n < 0 || n > 1e9) return { erreur: `Montant invalide pour « ${poste.label} ».` };
    if (n > 0) postes[code] = cents(n);
  }
  return { postes };
}

// ---------- Relié au budget comptable ----------
//
// Chaque budget d'immeuble alimente les comptes de l'Immobilier dans le
// budget comptable : loyers nets → « Revenus de location », autres revenus
// → « Autres revenus de location », chaque poste → son compte « Immeubles —
// … ». Les travaux majeurs n'y vont pas (ils vont à l'actif, amortis).
//   budgets : [{ annee, prevision: previsionImmeuble(…) }]
//   comptes : { revenus, autresRevenus, postes: { CODE: id } }
export function lignesDepuisImmo({ budgets = [], exercice, comptes }) {
  const index = new Map(exercice.map((m, i) => [m.cle, i]));
  const ids = [comptes.revenus, comptes.autresRevenus, ...POSTES_BUDGET_IMMO.map((p) => comptes.postes?.[p.code])].filter(Boolean);
  const lignes = {};
  const ajouter = (id, mois, positions) => {
    if (!id || !mois?.some((v) => v)) return;
    const t = (lignes[id] ||= zeros());
    positions.forEach((i, k) => { if (i !== undefined) t[i] = cents(t[i] + mois[k]); });
  };
  let n = 0;
  for (const b of budgets) {
    const positions = moisExercice(b.annee, 1).map((m) => index.get(m.cle));
    if (positions.every((i) => i === undefined)) continue;
    n += 1;
    ajouter(comptes.revenus, b.prevision.loyers, positions);
    ajouter(comptes.autresRevenus, b.prevision.autres, positions);
    for (const [code, mois] of Object.entries(b.prevision.postes)) ajouter(comptes.postes?.[code], mois, positions);
  }
  for (const id of Object.keys(lignes)) if (lignes[id].every((v) => v === 0)) delete lignes[id];
  return { lignes, ids: [...new Set(ids)], budgets: n };
}
