// Visuel de la Paie (app/gerant/paie), sans base de données : où va le salaire
// de chacun, la part de l'employeur, où en est chaque paie et ce qu'il reste à
// régler, la prochaine période, l'année de chacun, et les phrases de l'en-tête.
// Les faits viennent de lib/tableauPaie.js. Client et serveur. Vérifié par
// npm run test:comptabilite.

import { pluriel } from "./bonsVisuel";
import { texteHeures } from "./employesVisuel";
import { prenomDe } from "./equipeVisuel";
import { argent } from "./format";
import { deQui, ecartEnClair, periodeCourte, phraseARevoir, quantieme } from "./quartsVisuel";
import { decalerCle } from "./regroupementDates";
import { remunerationPaie } from "./talonPaie";

const NB = "\u00a0";
const r2 = (n) => Math.round(n * 100) / 100;
const somme = (l) => l.reduce((t, x) => t + x, 0);
const espace = (texte) => texte.replace(/ /g, NB);
const enDate = (cle) => new Date(`${cle}T12:00:00Z`);
const jourReel = (cle) => /^\d{4}-\d{2}-\d{2}$/.test(cle || "") && !Number.isNaN(enDate(cle).getTime()) && enDate(cle).toISOString().slice(0, 10) === cle;
const format = (options) => { const f = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", ...options }); return (cle) => f.format(enDate(cle)); };
const NOM_JOUR = format({ weekday: "long" }), MOIS = format({ month: "long" }), MOIS_COURT = format({ month: "short" });

// ---------- Dates et montants ----------
export const jourVersement = (cle) => espace(`${NOM_JOUR(cle)} ${quantieme(cle)} ${MOIS(cle)}`); // « jeudi 14 janvier »
export const dateCourte = (cle) => espace(`${quantieme(cle)} ${MOIS_COURT(cle)}`); // « 14 janv. »
export const moisCourt = (cle) => MOIS_COURT(cle);
export const MOIS_LONGS = Array.from({ length: 12 }, (_, i) => { const m = MOIS(`2026-${String(i + 1).padStart(2, "0")}-01`); return `${m.charAt(0).toUpperCase()}${m.slice(1)}`; });
export const moisDuVersement = (cle) => { const m = MOIS(cle); return `${m.charAt(0).toUpperCase()}${m.slice(1)} ${cle.slice(0, 4)}`; };
// Au dollar près, pour les cartes et les phrases : « 7 412 $ »
export const rond = (n) => argent(n, 0);
// Montant ou nombre d'heures écrit à la main : « 1 250,50 », « 78,5 », et pour
// des heures « 78 h 30 » ou « 78:30 ». null : illisible
export function lireNombre(texte, { heures = false } = {}) {
  const t = String(texte ?? "").replace(/[\s\u00a0\u202f$]/g, "").replace(",", ".").toLowerCase();
  if (!t) return 0;
  const hm = heures && /^(\d+)[h:](\d{0,2})(?:min)?$/.exec(t);
  if (hm) return Number(hm[2] || 0) < 60 ? r2(Number(hm[1]) + Number(hm[2] || 0) / 60) : null;
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? r2(Number(t)) : null;
}
export const ecrireNombre = (n) => String(r2(n || 0)).replace(".", ",");

// ---------- Où va le salaire ----------
// p : une paie, ou un total qui a les mêmes champs (totaliserPaies)
export const PARTS = [
  { cle: "net", nom: "Net", long: "Net", couleur: "#2f8f4f" },
  { cle: "impots", nom: "Impôts", long: "Impôts", couleur: "#2f6fbf" },
  { cle: "cotisations", nom: "Cotisations", long: "Cotisations (RRQ, RQAP, assurance-emploi)", couleur: "#d08a1c" },
  { cle: "autres", nom: "REER et assurance", long: "REER, assurance et autres retenues", couleur: "#8a6bbd" },
];
export function partsSalaire(p) {
  const v = {
    net: p.salaireNet, impots: p.impotFederal + p.impotQuebec, cotisations: p.rrqEmploye + (p.rrq2Employe || 0) + p.rqapEmploye + p.aeEmploye,
    autres: (p.retenuesDeductibles || 0) + (p.retenuesApresImpot || 0),
  };
  return PARTS.map((x) => ({ ...x, montant: r2(v[x.cle] || 0) })).filter((x) => x.montant > 0);
}
export const retenues = (p) => r2(p.salaireBrut - p.salaireNet);

// Ce que l'employeur paie en plus du brut
export function lignesEmployeur(p) {
  return [
    ["RRQ", (p.rrqEmployeur || 0) + (p.rrq2Employeur || 0)], ["RQAP", p.rqapEmployeur], ["Assurance-emploi", p.aeEmployeur],
    ["Fonds des services de santé", p.fssEmployeur], ["CNESST", p.cnesstEmployeur], ["Normes du travail", p.cntEmployeur],
  ].map(([nom, montant]) => [nom, r2(montant || 0)]).filter(([, montant]) => montant > 0);
}
export const partEmployeur = (p) => r2(somme(lignesEmployeur(p).map(([, m]) => m)));

const CHAMPS = [
  "salaireBrut", "salaireNet", "impotFederal", "impotQuebec", "rrqEmploye", "rrq2Employe", "rqapEmploye", "aeEmploye", "retenuesDeductibles", "retenuesApresImpot",
  "rrqEmployeur", "rrq2Employeur", "rqapEmployeur", "aeEmployeur", "fssEmployeur", "cnesstEmployeur", "cntEmployeur", "vacancesAccumulees",
];
// Les paies corrigées (annulées) ne comptent plus
export const comptees = (paies) => paies.filter((p) => p.statut !== "CORRIGEE");
export const totaliserPaies = (paies) => Object.fromEntries(CHAMPS.map((c) => [c, r2(somme(comptees(paies).map((p) => p[c] || 0)))]));

// Heures payées : régulières, en plus, et le congé férié ramené en heures à son
// taux — le même total que sa feuille de temps. 0 pour un salaire fixe
export function heuresPayees(p) {
  const travail = (p.heuresTravaillees || 0) + (p.heuresSupplementaires || 0);
  if (!p.indemniteFeries) return r2(travail);
  const { taux } = remunerationPaie(p, p.employe);
  return r2(travail + (taux > 0 ? p.indemniteFeries / taux : 0));
}

// ---------- Où en est chaque paie ----------
// CORRIGER : empêche de traiter ; VERIFIER : à regarder avant ; REVOIR : versée,
// mais ses heures ont changé depuis (p.ecart, lib/paieDesFeuilles.js). classe :
// .facture-statut ; etampe, encre : sur l'enveloppe du bandeau
export const ETATS_PAIE = {
  CORRIGER: { nom: "À corriger", groupe: "À corriger avant de traiter", icone: "alerte", couleur: "#d64545", classe: "retard", etampe: "À CORRIGER", encre: "#8f1f16" },
  VERIFIER: { nom: "À vérifier", groupe: "À vérifier avant de traiter", icone: "oeil", couleur: "#d08a1c", classe: "attente", etampe: "À VÉRIFIER", encre: "#97350a" },
  PRETE: { nom: "Prête", groupe: "Prêtes", icone: "crochet", couleur: "#2f8f4f", classe: "payee", etampe: "PRÊTE", encre: "#1f6136" },
  REVOIR: { nom: "À revoir", groupe: "Changées depuis la paie", icone: "alerte", couleur: "#d08a1c", classe: "attente", etampe: "À REVOIR", encre: "#97350a" },
  NOTER: { nom: "À payer", groupe: "Paiement à noter", icone: "alerte", couleur: "#d08a1c", classe: "attente", etampe: "À PAYER", encre: "#97350a" },
  PAYEE: { nom: "Payée", groupe: "Payées", icone: "crochet", couleur: "#2f8f4f", classe: "payee", etampe: "PAYÉE", encre: "#1f6136" },
  CORRIGEE: { nom: "Annulée", groupe: "Annulées pour être refaites", icone: "bloque", couleur: "#7b8494", classe: "annulee", etampe: "ANNULÉE", encre: "#4a4f58" },
};
export const ORDRE_PAIES = ["CORRIGER", "VERIFIER", "PRETE", "REVOIR", "NOTER", "PAYEE", "CORRIGEE"];
export const ETAMPE_PREPARER = { etampe: "À CALCULER", encre: "#6b4d12" };

// p.soucis : [{ code, bloquant, … }] (lib/tableauPaie.js), le plus grave d'abord
export function etatPaie(p) {
  if (p.statut === "CORRIGEE") return "CORRIGEE";
  if (p.statut === "VERSEE") return p.ecart ? "REVOIR" : p.modePaiement ? "PAYEE" : "NOTER";
  return !p.soucis?.length ? "PRETE" : p.soucis.some((s) => s.bloquant) ? "CORRIGER" : "VERIFIER";
}
export const ordonnerPaies = (paies) => [...paies].sort((a, b) => ORDRE_PAIES.indexOf(etatPaie(a)) - ORDRE_PAIES.indexOf(etatPaie(b)) || b.salaireNet - a.salaireNet || a.employe.nom.localeCompare(b.employe.nom, "fr"));

// Ce qui est à régler, en clair. → { court (dans la liste), titre, texte }
export function souciEnClair(souci, p) {
  switch (souci.code) {
    case "NET_NEGATIF": return { court: "Son net est sous zéro", titre: "Son net est sous zéro", texte: "Ses retenues dépassent ce qu'il lui reste de salaire. Ajoute ce qui manque, ou enlève une retenue dans sa fiche." };
    case "RIEN": return { court: p.typePaie === "VACANCES" ? "Aucunes vacances accumulées" : "Rien à lui payer", titre: "Rien à lui payer", texte: p.typePaie === "VACANCES" ? "Aucunes vacances accumulées pour cette personne. Retire-la de cette paie." : "Aucune heure dans la période. Inscris ses heures, ou retire cette personne de la paie." };
    case "VACANCES_SOLDE": return { court: "Dépasse ses vacances accumulées", titre: "Plus que ses vacances accumulées", texte: `Il lui reste ${argent(souci.solde)} de vacances, sa paie en verse ${argent(p.salaireBrut)}.` };
    case "HEURES": return { court: "Ses heures ont changé depuis le calcul", titre: "Ses heures ont changé depuis le calcul", texte: `${souci.quarts ? "Sa feuille de temps dit" : "Ses poinçons donnent"} ${texteHeures(souci.maintenant)}, sa paie ${texteHeures(souci.avant)}.` };
    case "TAUX": return { court: "Pas de taux horaire dans sa fiche", titre: "Pas de taux horaire dans sa fiche", texte: `Payé au taux général de tes réglages, ${ecrireNombre(souci.taux)}${NB}$ de l'heure.` };
    default: return { court: "À vérifier", titre: "À vérifier", texte: "" };
  }
}
// Les paies versées qui ne correspondent plus aux feuilles de temps, une ligne
// par paie, celle affichée d'abord. ecarts : paiesARevoir (lib/paieDesFeuilles.js)
export function ecartsEnClair(ecarts, lotId = null) {
  const lots = [...new Set(ecarts.map((e) => e.lotId))].sort((a, b) => (b === lotId) - (a === lotId));
  return lots.map((id) => {
    const siens = ecarts.filter((e) => e.lotId === id), phrase = phraseARevoir(siens.map((e) => ({ employe: { nom: e.nom }, paie: { ...e, code: "ECART" } })));
    return { lotId: id, paieId: siens[0].paieId, texte: id === lotId ? phrase : `Paie du ${periodeCourte(siens[0])} : ${phrase.charAt(0).toLowerCase()}${phrase.slice(1)}` };
  });
}
export { ecartEnClair };
// Bon à savoir, sans rien à régler : à côté de sa paie et avant de traiter
export function remarqueEnClair(r) {
  switch (r.code) {
    case "ECART": return `Son net est ${r.pourcent > 0 ? "plus haut" : "plus bas"} de ${Math.abs(r.pourcent)}${NB}% que la dernière fois (${argent(r.avant)}).`;
    case "HEURES_RARES": return `Un nombre d'heures inhabituel : ${texteHeures(r.heures)}.`;
    case "VACANCES_DOUBLE": return "A aussi une paie régulière pour ces dates : ses vacances devraient s'ajouter à son salaire.";
    case "EXEMPTIONS": return `Exemptions appliquées : ${r.texte}.`;
    default: return "";
  }
}

// ---------- Où en est la paie affichée ----------
// lot : { statut, paies } ; null : une paie à préparer
export function etatLot(lot) {
  if (!lot) return { code: "PREPARER", libelle: "À calculer", couleur: "#2f6fbf" };
  if (lot.statut === "COMPTABILISEE") return { code: "TRAITEE", libelle: "Traitée", couleur: "#2f8f4f" };
  const etats = lot.paies.map(etatPaie);
  if (etats.includes("CORRIGER")) return { code: "CORRIGER", libelle: "À corriger", couleur: "#d64545" };
  return etats.includes("VERIFIER") ? { code: "VERIFIER", libelle: "À vérifier", couleur: "#d08a1c" } : { code: "PRETE", libelle: "Prête à traiter", couleur: "#2f8f4f" };
}

// ---------- Avant de traiter ----------
// Les points à lire, à partir de la vérification du serveur (lib/checklistLot.js)
// et des paies : [{ ok, titre, texte }], ce qui est réglé d'abord
export function pointsAvantTraiter(checklist, paies) {
  const points = [], item = (cle) => checklist.informatifs.find((x) => x.cle === cle || (cle.endsWith("_") && x.cle.startsWith(cle)));
  const visees = (cle) => { const ids = checklist.informatifs.filter((x) => x.cle === cle || (cle.endsWith("_") && x.cle.startsWith(cle))).flatMap((x) => x.ids || []); return paies.filter((p) => ids.includes(p.id)); };
  const noter = (titre, texte) => points.push({ ok: false, titre, texte });
  const bon = (cle, titre) => { if (checklist.blocages.find((x) => x.cle === cle)?.ok) points.push({ ok: true, titre }); };
  bon("sans_remuneration", "Tout le monde a une rémunération");
  bon("salaire_net_negatif", "Aucun salaire net sous zéro");
  bon("vacances_insuffisantes", "Vacances couvertes par ce qui est accumulé");
  const voir = paies.filter((p) => etatPaie(p) === "VERIFIER");
  if (voir.length) noter(`${pluriel(voir.length, "paie")} à vérifier`, voir.map((p) => { const { court } = souciEnClair(p.soucis[0], p); return `${prenomDe(p.employe.nom)} : ${court.charAt(0).toLowerCase()}${court.slice(1)}`; }).join(". ") + ".");
  if (item("ecart_important")) noter("Un net bien différent de la dernière fois", `${listeNoms(visees("ecart_important"))}.`);
  if (item("heures_inhabituelles")) noter("Un nombre d'heures inhabituel", `${listeNoms(visees("heures_inhabituelles"))}.`);
  if (item("vacances_en_plus")) noter("Aussi une paie régulière pour ces dates", `${listeNoms(visees("vacances_en_plus"))}. Sans congé pris, choisis « En plus du salaire » dans la paie.`);
  if (item("jours_feries")) noter(item("jours_feries").label, "Indemnité calculée pour les employés à l'heure, à confirmer.");
  const exemptes = visees("exemptions_");
  if (exemptes.length) noter("Exemptions appliquées", `${listeNoms(exemptes)}, selon ${exemptes.length > 1 ? "leur" : "sa"} fiche.`);
  if (item("vacances_anciennete")) noter("Vacances à 6\u00a0% après 3 ans de service", `${item("vacances_anciennete").valeur}.`);
  if (item("vacances_sans_embauche")) noter("Date d'embauche manquante", `${item("vacances_sans_embauche").valeur} : vacances au taux de la fiche, sans le 6\u00a0% après 3 ans.`);
  if (item("cnesst_non_regle")) noter("Taux de la CNESST pas réglé", "La prime n'est pas calculée. Menu Gouvernement, « Tes cotisations d'employeur ».");
  for (const x of checklist.informatifs.filter((y) => y.cle.startsWith("taux_annee_"))) noter(x.label.replace(" dans le logiciel", ""), majuscule(`${x.valeur}.`));
  return points;
}

// ---------- La prochaine période ----------
export { jourReel };
const finDeMois = (cle) => { const [a, m] = cle.split("-").map(Number); return new Date(Date.UTC(a, m, 0, 12)).toISOString().slice(0, 10); };
// Celle qui suit, du même rythme : du 1er au 15 puis du 16 à la fin du mois,
// un mois entier, ou le même nombre de jours
export function periodeSuivante({ debut, fin }) {
  const suivant = decalerCle(fin, 1), n = Math.round((enDate(fin) - enDate(debut)) / 86400000) + 1;
  if (fin === finDeMois(fin) && debut.endsWith("-01")) return { debut: suivant, fin: finDeMois(suivant) };
  if (debut.endsWith("-01") && fin.endsWith("-15")) return { debut: suivant, fin: finDeMois(suivant) };
  if (debut.endsWith("-16") && fin === finDeMois(fin)) return { debut: suivant, fin: `${suivant.slice(0, 8)}15` };
  return { debut: suivant, fin: decalerCle(suivant, n - 1) };
}
// lots : [{ debut, fin, versement, vacances }] ; approuvee : la dernière
// période de feuilles de temps approuvée, ou null. → { debut, fin, versement,
// terminee } : ce qui vient après la dernière paie régulière ; sans aucune
// paie, les deux dernières semaines finies un samedi
export function prochainePeriode(lots, { aujourdhui, approuvee = null }) {
  const derniere = lots.filter((l) => !l.vacances).sort((a, b) => b.fin.localeCompare(a.fin))[0];
  let periode;
  if (approuvee && (!derniere || approuvee.debut > derniere.fin)) periode = { debut: approuvee.debut, fin: approuvee.fin };
  else if (derniere) periode = periodeSuivante(derniere);
  else {
    const samedi = decalerCle(aujourdhui, -((enDate(aujourdhui).getUTCDay() + 1) % 7 || 7));
    periode = { debut: decalerCle(samedi, -13), fin: samedi };
  }
  const delai = derniere ? Math.round((enDate(derniere.versement) - enDate(derniere.fin)) / 86400000) : 0;
  const prevu = decalerCle(periode.fin, delai);
  return { ...periode, versement: prevu < aujourdhui ? aujourdhui : prevu, terminee: periode.fin < aujourdhui };
}
export const periodeValide = (debut, fin) => jourReel(debut) && jourReel(fin) && fin >= debut;

// ---------- Préparer une paie ----------
// l : une ligne de lib/preparationPaie.js. Cochée au départ : quelque chose à
// lui payer, et pas déjà dans une paie pour ces dates
export const aPayer = (l, vacances) => (vacances ? l.solde > 0 : l.salaire || l.heures > 0);
export const cocheeDepart = (l, vacances) => !l.erreur && aPayer(l, vacances) && (vacances || !l.deja);
export function etatPreparation(l, { vacances = false, quarts = false } = {}) {
  if (!vacances && l.erreur) return { texte: "Aucun taux horaire dans sa fiche", ton: "voir" };
  if (vacances) return l.solde > 0 ? { texte: "Vacances accumulées" } : { texte: "Aucunes vacances accumulées", ton: "rien" };
  if (l.deja) return { texte: `Déjà dans ${l.deja}`, ton: "verif" };
  if (l.salaire) return { texte: "À salaire" };
  if (!(l.heures > 0)) return { texte: "Aucune heure dans la période", ton: "verif" };
  if (l.tauxGlobal) return { texte: "Pas de taux dans sa fiche", ton: "verif" };
  if (quarts) return l.approuvee ? { texte: "Feuille approuvée" } : { texte: "Feuille à approuver", ton: "verif" };
  return { texte: l.horaire ? "Selon l'horaire d'ouverture" : "Selon ses poinçons" };
}

// ---------- L'année de chacun ----------
// paies : versées dans l'année, la plus récente d'abord. → [{ employe, nb,
// …montants, vacancesVersees, paies }], le plus gros salaire d'abord
export function anneeParEmploye(paies) {
  const parEmploye = new Map();
  for (const p of paies) parEmploye.set(p.employe.id, [...(parEmploye.get(p.employe.id) || []), p]);
  return [...parEmploye.values()].map((l) => ({
    ...totaliserPaies(l), employe: l[0].employe, nb: l.length, paies: l,
    vacancesVersees: r2(somme(l.filter((p) => p.vacances).map((p) => p.salaireBrut))),
  })).sort((a, b) => b.salaireBrut - a.salaireBrut);
}

// ---------- Les phrases de l'en-tête ----------
const majuscule = (t) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
const quand = (cle, aujourdhui) => (cle === aujourdhui ? "aujourd'hui" : cle === decalerCle(aujourdhui, 1) ? "demain" : jourVersement(cle));
const listeNoms = (l) => { const n = l.map((p) => prenomDe(p.employe.nom)); return n.length <= 3 ? [n.slice(0, -1).join(", "), n.at(-1)].filter(Boolean).join(" et ") : `${n.slice(0, 2).join(", ")} et ${n.length - 2} autres`; };

// La grande phrase (ordinateur). lot : la paie affichée, ou null avec
// preparation : { versement, heures, personnes, quarts, approuvee, vacances }
export function phrasePaie(lot, { aujourdhui, preparation, employes = 0 }) {
  if (!employes) return "Aucun employé actif : ajoute le premier pour calculer sa paie.";
  if (!lot) {
    const { fin, versement, heures, personnes, quarts, approuvee, solde, vacances } = preparation, le = `Versement ${quand(versement, aujourdhui)}.`;
    if (vacances) return `Vacances accumulées : ${argent(solde)}, à ${pluriel(personnes, "personne")}. ${le}`;
    if (!personnes) return "Personne à payer pour cette période. Vérifie les dates, ou choisis qui est payé.";
    if (!heures) return `Une paie à calculer, pour ${pluriel(personnes, "personne")}. ${le}`;
    if (fin >= aujourdhui) return `Période en cours jusqu'au ${dateCourte(fin)} : ${texteHeures(heures)} pour l'instant.`;
    return `${quarts ? (approuvee ? "Feuilles de temps approuvées" : "Feuilles de temps pas encore approuvées") : "Heures de la période"} : ${texteHeures(heures)} à payer. ${le}`;
  }
  const paies = comptees(lot.paies), n = paies.length;
  if (!n) return lot.paies.length ? "Toutes les paies de cette période ont été annulées pour être refaites." : "Cette paie est vide. Ajoute quelqu'un, ou supprime-la.";
  if (lot.statut === "COMPTABILISEE") {
    const noter = paies.filter((p) => !p.modePaiement), revoir = paies.filter((p) => p.ecart);
    if (revoir.length) return `Paie traitée, mais ${revoir.length > 1 ? `${revoir.length} feuilles de temps ont` : "une feuille de temps a"} changé depuis : ${listeNoms(revoir)}.`;
    const debut = `${lot.vacances ? "Vacances traitées" : "Paie traitée"}, ${n > 1 ? `${n} talons prêts` : "son talon est prêt"} à imprimer.`;
    if (!noter.length) return debut;
    return `${debut} Il reste ${noter.length > 1 ? `${noter.length} paiements` : "un paiement"} à noter : ${listeNoms(noter)}.`;
  }
  const debut = `À verser ${quand(lot.versement, aujourdhui)}, à ${pluriel(n, "personne")}.`;
  const voir = paies.filter((p) => ["CORRIGER", "VERIFIER"].includes(etatPaie(p))), corriger = voir.filter((p) => etatPaie(p) === "CORRIGER");
  if (!voir.length) return `${debut} Tout est prêt.`;
  const x = corriger.length ? corriger : voir, combien = x.length === 1 ? "Une paie est" : `${majuscule(["", "", "deux", "trois", "quatre", "cinq", "six"][x.length] || String(x.length))} paies sont`;
  return `${debut} ${combien} à ${corriger.length ? "corriger" : "vérifier"} avant : ${listeNoms(x)}.`;
}
// En une ligne, au téléphone : [ce qui est en gras, le reste, montant ?]
export function lignePaie(lot, { aujourdhui, preparation }) {
  if (!lot && !preparation.vacances && preparation.heures > 0 && preparation.fin >= aujourdhui) return [texteHeures(preparation.heures), "pour l'instant, période en cours", false];
  if (!lot) return preparation.vacances ? [rond(preparation.solde), "de vacances à calculer", true] : preparation.heures ? [texteHeures(preparation.heures), "à payer, paie à calculer", false] : [pluriel(preparation.personnes, "personne"), "à payer, paie à calculer", false];
  const paies = comptees(lot.paies), net = rond(somme(paies.map((p) => p.salaireNet))), n = (codes) => paies.filter((p) => codes.includes(etatPaie(p))).length;
  if (lot.statut === "COMPTABILISEE") { const r = n(["REVOIR"]), x = n(["NOTER"]); if (r) return [net, `versés, ${pluriel(r, "paie")} à revoir`, true]; return [net, x ? `versés, ${x > 1 ? `${x} paiements` : "un paiement"} à noter` : `versés à ${pluriel(paies.length, "personne")}`, true]; }
  const c = n(["CORRIGER"]), v = c || n(["VERIFIER"]);
  return [net, v ? `à verser, ${pluriel(v, "paie")} à ${c ? "corriger" : "vérifier"}` : `à verser à ${pluriel(paies.length, "personne")}`, true];
}

export { deQui, periodeCourte };
