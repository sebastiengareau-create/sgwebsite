// Vue d'ensemble (/gerant), sans base de données : ce qui demande quelque chose
// aujourd'hui (urgent, à prévoir), les voyants et les cadrans du tableau de
// bord, les travaux en cours, le seuil de rentabilité et le jour où le mois
// couvre ses frais, la santé financière, et sur chaque 100 $ facturés, où va
// l'argent. Les chiffres viennent de lib/tableauEnsemble.js. Vérifié par
// npm run test:garage.

import { heuresFaites, noms, pluriel, trierBons } from "./bonsVisuel";
import { etatRdv, libelleHeure, minutesRetard, heureDecimale } from "./calendrierVisuel";
import { NOMS_MOIS } from "./comptaVisuel";
import { joursAvant, totalDepenses, trancheDepense, trierParUrgence } from "./comptesAPayerVisuel";
import { heureDe, prochainePaie, quandJour } from "./employesVisuel";
import { prenomDe } from "./equipeVisuel";
import { etatFacture, joursDepuis, soldeFacture } from "./facturesVisuel";
import { argent, nombre } from "./format";
import { nomClientBon } from "./nomClient";
import { decalerCle } from "./regroupementDates";
import { vignetteDepense, vignetteTravail } from "./visuelBon";

const N = "\u00a0", HEURE_MS = 3600000;
const somme = (liste) => liste.reduce((t, x) => t + x, 0);
const borne = (v, min, max) => Math.max(min, Math.min(max, v));
const enDate = (cle) => new Date(`${cle}T12:00:00Z`);
const SEMAINE = new Intl.DateTimeFormat("fr-CA", { weekday: "long", timeZone: "UTC" });
export const pourcent = (v, decimales = 0) => `${nombre(v, decimales)}${N}%`;
export const majuscule = (t) => t && t[0].toUpperCase() + t.slice(1);

// ---------- Les mois ----------
// « janvier » ; « de janvier », « d'avril »
export const nomDuMois = (m) => NOMS_MOIS[m.mois - 1];
export const deMois = (m) => `${/^[ao]/.test(nomDuMois(m)) ? "d'" : "de "}${nomDuMois(m)}`;
export const cleMois = (annee, mois) => `${annee}-${String(mois).padStart(2, "0")}`;
export const decalerMois = (cle, n) => new Date(Date.UTC(Number(cle.slice(0, 4)), Number(cle.slice(5)) - 1 + n, 15)).toISOString().slice(0, 7);
// ?annee=&mois= : « AAAA-MM », ou null si ce n'est pas un mois ; jamais après le
// mois en cours
export function moisDemande(annee, mois, courant) {
  const a = Number(annee || courant.slice(0, 4)), m = Number(mois);
  if (!Number.isInteger(a) || !Number.isInteger(m) || a < 2000 || a > 2100 || m < 1 || m > 12) return null;
  const cle = cleMois(a, m);
  return cle > courant ? courant : cle;
}
// Le dernier des douze mois montrés : celui en cours, sauf si on remonte plus
// loin
export const dernierMontre = (demande, courant) => (!demande || demande > decalerMois(courant, -12) ? courant : demande);
export const benefice = (m) => m.totalRevenus - m.totalDepenses;
const actif = (m) => !!(m.totalRevenus || m.totalDepenses);

// ---------- Seuil de rentabilité ----------
// Revenus qu'il faut pour couvrir les frais fixes et les frais variables :
// frais fixes ÷ part des revenus qui reste après les frais variables. null
// s'il ne se calcule pas (aucun revenu, frais variables plus gros que les
// revenus, aucun frais fixe)
export function seuilRentabilite({ totalRevenus, totalChargesFixes, totalChargesVariables }) {
  if (!(totalRevenus > 0)) return null;
  const taux = (totalRevenus - totalChargesVariables) / totalRevenus;
  return taux > 0 && totalChargesFixes > 0.5 ? totalChargesFixes / taux : null;
}
// Celui d'un mois. Le mois en cours n'a pas encore tous ses frais : ses frais
// fixes et sa part variable sont estimés d'après les trois mois d'avant.
// → { montant, estime }
export function seuilDuMois(mois, i) {
  const m = mois[i], avant = mois.slice(0, i).filter(actif).slice(-3);
  if (!m.courant || !avant.length) return { montant: seuilRentabilite(m), estime: false };
  const base = [...avant, m];
  return {
    montant: seuilRentabilite({
      totalRevenus: somme(base.map((x) => x.totalRevenus)), totalChargesVariables: somme(base.map((x) => x.totalChargesVariables)),
      totalChargesFixes: Math.max(m.totalChargesFixes, somme(avant.map((x) => x.totalChargesFixes)) / avant.length),
    }),
    estime: true,
  };
}

// À ce rythme, quand le mois en cours couvre-t-il ses frais ? → { etat :
// ATTEINT, VERS (jour : le quantième) ou MANQUE (montant : ce qu'il manquerait
// à la fin du mois) }, ou null : trop tôt pour le dire
const JOURS_RYTHME = 3; // avant, le rythme ne veut rien dire
export function rythmeDuMois({ revenus, seuil, aujourdhui }) {
  if (!seuil) return null;
  if (revenus >= seuil) return { etat: "ATTEINT" };
  const [annee, mois, jour] = aujourdhui.split("-").map(Number), jours = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  if (jour < JOURS_RYTHME || !(revenus > 0)) return null;
  const vers = Math.ceil((seuil / revenus) * jour - 1e-9);
  return vers <= jours ? { etat: "VERS", jour: Math.max(vers, jour) } : { etat: "MANQUE", montant: seuil - (revenus / jour) * jours };
}

// ---------- Santé financière ----------
// Score à but indicatif seulement (pas un ratio comptable certifié) : marge
// bénéficiaire (40 points), mois de réserve en banque (30), dettes aux
// fournisseurs sur l'argent disponible et à recevoir (30). Les revenus et les
// dépenses portent sur les douze mois montrés : un seul mois, surtout celui en
// cours, ferait trop varier le score. historique : [{ revenus, depenses }]
export function calculerSanteFinanciere({ historique, soldeBancaire, clientsARecevoir, fournisseursAPayer }) {
  const revenus = somme(historique.map((m) => m.revenus)), depenses = somme(historique.map((m) => m.depenses));
  if (!revenus && !depenses && !soldeBancaire && !clientsARecevoir && !fournisseursAPayer) {
    return { score: 0, label: "Aucune donnée", aucuneDonnee: true, ratioEndettement: 0, margePct: 0, moisReserve: null, depenseMensuelle: null };
  }
  const margePct = revenus > 0 ? (revenus - depenses) / revenus : 0;
  const margeScore = borne((margePct / 0.25) * 40, 0, 40);
  // Moyenne sur les mois qui ont de l'activité seulement, pour ne pas
  // sous-estimer les dépenses d'une entreprise qui a moins d'un an ici
  const moisActifs = historique.filter((m) => m.revenus || m.depenses).length || 1;
  const depenseMensuelle = depenses > 0 ? depenses / moisActifs : 1;
  const moisReserve = soldeBancaire / depenseMensuelle;
  const liquiditeScore = borne((moisReserve / 3) * 30, 0, 30);
  const disponible = soldeBancaire + clientsARecevoir;
  const ratioEndettement = disponible > 0 ? fournisseursAPayer / disponible : fournisseursAPayer > 0 ? 1 : 0;
  const detteScore = borne(30 - (ratioEndettement / 0.5) * 30, 0, 30);
  const total = Math.round(margeScore + liquiditeScore + detteScore);
  return {
    score: borne(total, 0, 100), label: total >= 80 ? "Excellente" : total >= 60 ? "Bonne" : total >= 40 ? "Moyenne" : "À améliorer",
    ratioEndettement: ratioEndettement * 100, margePct: margePct * 100, moisReserve: depenses > 0 ? moisReserve : null, depenseMensuelle: depenses > 0 ? depenseMensuelle : null,
  };
}
export const niveauScore = (score) => (score >= 60 ? "bon" : score >= 40 ? "moyen" : "danger");
export const niveauReserve = (mois) => (mois === null ? null : mois >= 3 ? "bon" : mois >= 1 ? "moyen" : "danger");
export const NIVEAUX = { bon: "#2f8f4f", moyen: "#c98a0c", danger: "#d64545" };

// Les cinq mesures : [{ cle, nom, cible, part et but (0 à 100, sur la barre),
// dit, etat, niveau }]. retards et bientot : { n, total } ; sans revenus ni
// dépenses, la marge et la réserve restent neutres
export function mesuresSante({ sante, retards, aRecevoir, bientot, aPayer }) {
  const { margePct: marge, moisReserve: reserve, ratioEndettement: dettes, aucuneDonnee } = sante, tout = (v, sur) => (sur > 0 ? borne((v / sur) * 100, 4, 100) : 0);
  const neutre = { part: 0, dit: "—", etat: "rien encore", niveau: null }, etat = (niveau, bon, moyen, danger) => ({ niveau, etat: { bon, moyen, danger }[niveau] });
  return [
    { cle: "marge", nom: "Marge", cible: "Vise 15 % et plus", but: 50, ...(aucuneDonnee ? neutre : { part: borne(marge / 0.3, 0, 100), dit: pourcent(marge, 1), ...etat(marge >= 15 ? "bon" : marge >= 5 ? "moyen" : "danger", "bonne", "moyenne", "faible") }) },
    { cle: "reserve", nom: "Réserve en banque", cible: "Vise 3 mois de dépenses", but: 75, ...(reserve === null ? neutre : { part: borne((reserve / 4) * 100, 0, 100), dit: `${nombre(reserve, 1)} mois`, ...etat(niveauReserve(reserve), "confortable", "serrée", "basse") }) },
    { cle: "retards", nom: "Factures en retard", cible: "Vise aucune de plus de 30 jours", but: null, part: tout(retards.total, aRecevoir), dit: retards.n ? argent(retards.total, 0) : "Aucune", ...etat(retards.n ? "danger" : "bon", "à jour", "", pluriel(retards.n, "facture")) },
    { cle: "bientot", nom: "À payer cette semaine", cible: "Rien d'échu ni dû, c'est l'idéal", but: null, part: tout(bientot.total, aPayer), dit: bientot.n ? argent(bientot.total, 0) : "Rien", ...etat(bientot.n ? "moyen" : "bon", "à jour", pluriel(bientot.n, "facture"), "") },
    { cle: "dettes", nom: "Dettes aux fournisseurs", cible: "Vise moins de 25 % de ton argent", but: 50, ...(aucuneDonnee ? neutre : { part: borne(dettes * 2, 0, 100), dit: pourcent(dettes), ...etat(dettes < 25 ? "bon" : dettes <= 50 ? "moyen" : "danger", "basses", "à surveiller", "élevées") }) },
  ];
}

// ---------- Échelles du cadran et du graphique ----------
const PAS = [250, 500, 1000, 2000, 5000, 10000, 20000, 25000, 50000, 100000, 200000, 250000, 500000, 1000000, 2000000, 5000000];
const graduer = (haut, tours) => { const pas = PAS.find((p) => haut / p <= tours) || 10 ** Math.ceil(Math.log10(haut / tours)); return { pas, max: pas * Math.ceil(haut / pas - 1e-9) }; };
// Cadran des revenus : le seuil vers les deux tiers, la zone verte après
export const echelleCadran = (revenus, seuil) => graduer(Math.max(revenus * 1.08, (seuil || 0) * 1.45, 4000), 5);
// Cadran « En banque » : un, puis trois mois de dépenses, comme niveauReserve.
// depense : par mois, ou null
export const echelleBanque = (banque, depense) => graduer(Math.max(banque * 1.08, (depense || 0) * 3 * 1.15, 4000), 5);
// Petit cadran « Bénéfice » : zéro en haut, la perte à gauche
export const echelleBenefice = (montant) => graduer(Math.max(Math.abs(montant) * 1.15, 2000), 2);
// « 850 $ », « 4,3 k$ », « 12 k$ » : tient au milieu du petit cadran
export const argentCourt = (v) => { const a = Math.abs(v); return a < 999.5 ? argent(a, 0) : a < 999500 ? `${milliers(a, a < 9950 ? 1 : 0)}\u00a0k$` : `${nombre(a / 1e6, 1)}\u00a0M$`; };
export const echelleGraphique = (mois) => graduer(Math.max(2000, ...mois.flatMap((m) => [m.totalRevenus, m.totalDepenses])), 5);
// « 18,2 » (milliers de dollars) ; sous mille dollars d'échelle : « 0,4 »
export const milliers = (v, decimales = 1) => nombre(v / 1000, decimales);

// ---------- Sur chaque 100 $ facturés ----------
// numeros 5200 à 5219 : salaires, charges de l'employeur, vacances
const estPaie = (p) => /^52[01]\d$/.test(p.numero);
// → { parts : [{ cle, nom, montant, cent }], manque (sur 100 $, un mois en
// perte) } ; null sans revenu. Les cents arrondis arrivent juste.
export function surCent({ depenses, totalRevenus, totalDepenses }) {
  if (!(totalRevenus > 0)) return null;
  const total = (choix) => somme(depenses.filter(choix).map((p) => p.montant)), variable = (p) => !estPaie(p) && p.typeCharge === "VARIABLE";
  const reste = totalRevenus - totalDepenses, vehicules = depenses.some((p) => p.numero === "5010");
  const parts = [
    { cle: "pieces", nom: vehicules ? "Pièces et véhicules vendus" : "Pièces et frais variables", montant: total(variable) },
    { cle: "paie", nom: "Salaires", montant: total(estPaie) },
    { cle: "frais", nom: "Loyer et autres frais", montant: total((p) => !estPaie(p) && !variable(p)) },
    { cle: "reste", nom: "Il te reste", montant: reste },
  ].filter((p) => p.montant > 0.005).map((p) => ({ ...p, exact: (p.montant / totalRevenus) * 100 }));
  let aRepartir = Math.round(somme(parts.map((p) => p.exact))) - somme(parts.map((p) => Math.floor(p.exact)));
  for (const p of [...parts].sort((a, b) => (b.exact % 1) - (a.exact % 1))) p.cent = Math.floor(p.exact) + (aRepartir-- > 0 ? 1 : 0);
  return { parts: parts.map(({ exact, ...p }) => p), manque: reste < -0.005 ? Math.max(1, Math.round((-reste / totalRevenus) * 100)) : 0 }; // eslint-disable-line no-unused-vars
}

// L'image d'un poste du plan comptable : une vignette, ou une icône quand rien
// ne le montre bien
const IMAGES_POSTES = { 4000: "cle", 4010: "filtre", 4020: "pneu", 4030: "suspension", 4040: "pneu", 5000: "colis", 5220: "electricite", 5230: "loyer", 5240: "assurance", 5250: "telecom" };
const ICONES_POSTES = { 4050: "camion", 4060: "banque", 4500: "vehicule", 5010: "vehicule", 5100: "panier", 5200: "utilisateurs", 5210: "calculatrice", 5215: "calendrier", 5260: "outils", 5270: "crayon", 5280: "bulle", 5290: "banque", 5300: "tendance" };
export function visuelPoste({ numero, nom, type }, vr = false) {
  if (IMAGES_POSTES[numero]) return { image: IMAGES_POSTES[numero] };
  if (ICONES_POSTES[numero]) return { icone: ICONES_POSTES[numero] };
  const image = type === "REVENU" ? vignetteTravail([nom], vr) : vignetteDepense([nom], { vr });
  return image === "facture" || image === "inspection" ? { icone: "document" } : { image };
}

// ---------- Ce qui se dit des chiffres du mois ----------
const ecart = (v, avant) => Math.round((v / avant - 1) * 100);
// Sous « Revenus » : le mois en cours se compare au mois passé à pareille date
export function noteRevenus(mois, i, pareille) {
  const m = mois[i], avant = mois[i - 1], v = m.totalRevenus;
  if (m.courant) {
    if (!(v > 0)) return "rien encore ce mois-ci";
    if (!(pareille?.revenus > 0)) return "aucun à pareille date";
    const e = ecart(v, pareille.revenus);
    return e ? `${e > 0 ? "+" : "−"}${pourcent(Math.abs(e))} à pareille date` : "comme à pareille date";
  }
  if (!(avant?.totalRevenus > 0)) return v > 0 && avant ? `aucun en ${nomDuMois(avant)}` : "rien ce mois-là";
  const e = ecart(v, avant.totalRevenus);
  return e ? `${e > 0 ? "+" : "−"}${pourcent(Math.abs(e))} sur ${nomDuMois(avant)}` : `comme en ${nomDuMois(avant)}`;
}
export function noteBenefice(m) {
  if (benefice(m) < -0.005) return m.courant ? "en perte jusqu'ici" : "un mois en perte";
  return m.totalRevenus > 0 ? `${pourcent((benefice(m) / m.totalRevenus) * 100)} des revenus` : m.courant ? "rien encore ce mois-ci" : "rien ce mois-là";
}

// ---------- Ce qui demande quelque chose ----------
export const TONS = {
  rouge: { couleur: "#d64545", classe: "retard", mot: "Urgent", icone: "alerte" },
  ambre: { couleur: "#c98a0c", classe: "attente", mot: "À prévoir", icone: "horloge" },
  vert: { couleur: "#2f8f4f", classe: "payee", mot: "À facturer", icone: "crochet" },
  bleu: { couleur: "#2f6fbf", classe: "retour", mot: "À prévoir", icone: "calendrier" },
};
// Les six voyants du tableau de bord, allumés quand il y en a
export const VOYANTS = [
  { id: "retards", nom: "Retards", icone: "document", eteint: "Aucune facture en retard" },
  { id: "poincon", nom: "Poinçon", icone: "horloge", eteint: "Aucun poinçon à vérifier" },
  { id: "prets", nom: "À facturer", icone: "outils", eteint: "Aucun bon prêt à facturer" },
  { id: "payer", nom: "À payer", icone: "camion", eteint: "Aucune facture à payer cette semaine" },
  { id: "pieces", nom: "Pièces", icone: "boite", eteint: "Aucune pièce à commander" },
  { id: "rdv", nom: "Arrivées", icone: "calendrier", eteint: "Aucun client en retard à son rendez-vous" },
];
// Profil voyantPoinconsActifs : les employés au chrono à la place des pièces
const VOYANT_POINCONS = { id: "actifs", nom: "Poinçons actifs", icone: "utilisateurs", eteint: "Aucun poinçon actif" };
export const voyantsDuBord = (poincons) => (poincons ? VOYANTS.map((v) => (v.id === "pieces" ? VOYANT_POINCONS : v)) : VOYANTS);
// Ce voyant allumé, de la même forme qu'un avis de la liste du jour (il n'y
// paraît pas : rien à régler), ou null. n : les employés, pas leurs chronos
export function poinconsActifs(chronos) {
  const n = new Set(chronos.map((t) => t.employeId)).size;
  return n ? { id: "actifs", ton: "vert", icone: "utilisateurs", n, titre: `${pluriel(n, "employé")} au chrono` } : null;
}

// Factures de clients impayées depuis plus de 30 jours, la plus vieille
// d'abord ; et celles des fournisseurs, échues ou dues d'ici sept jours
export const facturesEnRetard = (factures, maintenant = new Date()) => factures.filter((f) => etatFacture(f, maintenant) === "RETARD").sort((a, b) => new Date(a.dateEmission) - new Date(b.dateEmission));
export const aPayerBientot = (depenses, maintenant = new Date()) => depenses.filter((d) => ["RETARD", "SEMAINE"].includes(trancheDepense(d, maintenant))).sort(trierParUrgence);
export const totalSoldes = (factures) => Math.round(somme(factures.map(soldeFacture)) * 100) / 100;

// « aujourd'hui », « demain », « jeudi », « mardi 19 » (dans une semaine)
export function dansPeu(cle, aujourdhui) {
  const jours = Math.round((enDate(cle) - enDate(aujourdhui)) / 86400000);
  if (jours <= 1) return jours === 1 ? "demain" : "aujourd'hui";
  return jours < 7 ? SEMAINE.format(enDate(cle)) : `${SEMAINE.format(enDate(cle))}${N}${Number(cle.slice(8))}`;
}
// Dans l'aperçu : « Échue hier », « Échue depuis 5 jours », « Demain », « Jeudi »
export function echeanceLisible(d, aujourdhui, maintenant = new Date()) {
  const jours = joursAvant(d.dateEcheance, maintenant);
  if (jours === null) return { texte: "Sans échéance" };
  if (jours < 0) return { texte: jours === -1 ? "Échue hier" : `Échue depuis ${-jours} jours`, pire: true };
  return { texte: majuscule(dansPeu(decalerCle(aujourdhui, jours), aujourdhui)) };
}
export const texteRetard = (f, maintenant = new Date()) => pluriel(joursDepuis(f.dateEmission, maintenant), "jour");

const deNom = (nom) => `${/^[aeiouyhàâéèêëîïôûü]/i.test(nom) ? "d'" : "de "}${nom}`;
export function textePoincon(oubli, aujourdhui) {
  if (oubli.genre === "quart") return `Oubliée ${quandJour(oubli.jour, aujourdhui)}, ${oubli.fin ? `mise à ${heureDe(oubli.fin)}` : "le quart tourne encore"}`;
  return `${oubli.travail || "Tâche interne"}, commencé ${quandJour(oubli.jour, aujourdhui)}${oubli.fin ? "" : ", tourne encore"}`;
}
const ETATS_PAIE = { BROUILLON: (n) => `${pluriel(n, "paie")} à terminer`, PRETE: (n) => `${pluriel(n, "paie")} prête${n > 1 ? "s" : ""}`, FAIRE: (n) => `${pluriel(n, "paie")} à préparer` };
export const textePaie = (p) => (p.n ? ETATS_PAIE[p.etat](p.n) : "À préparer");
const deJour = (cle, aujourdhui) => { const q = dansPeu(cle, aujourdhui); return q === "aujourd'hui" ? `d'${q}` : `de ${q}`; };

// La prochaine paie (lib/employesVisuel.js) ; une seule versée encore : deux
// semaines plus tard, à défaut de connaître le rythme
export function paieSuivante(lots, aujourdhui) {
  const suivante = prochainePaie(lots, aujourdhui);
  if (suivante || lots.length !== 1) return suivante;
  const jour = decalerCle(lots[0].prevue || lots[0].periodeFin, 14);
  return jour >= aujourdhui ? { jour, n: lots[0].n, etat: "FAIRE" } : null;
}

// La liste du jour : [{ id, groupe (URGENT, PREVOIR), ton, icone, n, titre,
// sous, montant }], dans l'ordre où s'en occuper. factures : impayées ;
// equipe : ceux qui ont une sortie ou un poinçon à vérifier ; rdvs : du jour ;
// prets : bons ; payer : impayées des fournisseurs ; pieces : à commander ;
// taxes : { tps, tvq, mois } du mois en cours ; paie : paieSuivante
export function avisDuJour({ factures = [], equipe = [], rdvs = [], prets = [], payer = [], pieces = [], taxes = null, paie = null }, { aujourdhui, maintenant = new Date() }) {
  const avis = [], ajouter = (a) => avis.push({ n: 1, ...a });
  const retards = facturesEnRetard(factures, maintenant);
  if (retards.length) {
    const clients = [...new Set(retards.map((f) => nomClientBon(f.bon)))], [premier, ...autres] = clients;
    ajouter({
      id: "retards", groupe: "URGENT", ton: "rouge", icone: "document", n: retards.length, titre: `${pluriel(retards.length, "facture")} en retard`, montant: totalSoldes(retards),
      sous: `${premier}, ${texteRetard(retards[0], maintenant)}${autres.length ? `, et ${autres.length === 1 ? autres[0] : pluriel(autres.length, "autre")}` : ""}`,
    });
  }
  const oublis = equipe.flatMap((e) => e.oublis.map((o) => ({ e, o })));
  if (oublis.length) {
    const [{ e, o }] = oublis, seul = oublis.length === 1;
    ajouter({
      id: "poincon", groupe: "URGENT", ton: "rouge", icone: "horloge", n: oublis.length,
      titre: seul ? `${o.genre === "quart" ? "La sortie" : "Le poinçon"} ${deNom(prenomDe(e.nom))} est à vérifier` : `${oublis.length} ${oublis.every((x) => x.o.genre === "quart") ? "sorties" : "poinçons"} à vérifier`,
      sous: seul ? textePoincon(o, aujourdhui) : noms(equipe.map((x) => prenomDe(x.nom))),
    });
  }
  const absents = rdvs.filter((r) => etatRdv(r, maintenant) === "RETARD");
  if (absents.length) {
    const r = absents[0], retard = minutesRetard(r, maintenant);
    ajouter({
      id: "rdv", groupe: "URGENT", ton: "rouge", icone: "calendrier", n: absents.length, titre: `${pluriel(absents.length, "client")} en retard`,
      sous: absents.length === 1 ? `${r.nom}, attendu à ${heureDe(r.date)}, il y a ${libelleRetard(retard)}` : noms(absents.map((x) => x.nom)),
    });
  }
  if (prets.length) {
    ajouter({
      id: "prets", groupe: "PREVOIR", ton: "vert", icone: "outils", n: prets.length, titre: `${pluriel(prets.length, "bon")} prêt${prets.length > 1 ? "s" : ""} à facturer`,
      sous: noms(prets.map((c) => c.vehicule || c.client)), montant: somme(prets.map((c) => c.montant)),
    });
  }
  const bientot = aPayerBientot(payer, maintenant);
  if (bientot.length) {
    const echues = bientot.filter((d) => trancheDepense(d, maintenant) === "RETARD").length, reste = bientot.length - echues, dernier = bientot[bientot.length - 1];
    const quand = reste && dansPeu(decalerCle(aujourdhui, joursAvant(dernier.dateEcheance, maintenant)), aujourdhui), dici = quand === "aujourd'hui" ? quand : `d'ici ${quand}`;
    ajouter({
      id: "payer", groupe: "PREVOIR", ton: "ambre", icone: "camion", n: bientot.length, titre: `${pluriel(bientot.length, "facture")} à payer`, montant: totalDepenses(bientot),
      sous: bientot.length === 1 ? `${dernier.fournisseur.nom}, ${echeanceLisible(dernier, aujourdhui, maintenant).texte.toLowerCase()}`
        : `Fournisseurs : ${[echues && `${pluriel(echues, "échue")}${reste ? "" : ", à payer sans attendre"}`, reste && (echues ? `${reste > 1 ? "les autres" : "l'autre"} ${dici}` : `toutes dues ${dici}`)].filter(Boolean).join(", ")}`,
    });
  }
  if (pieces.length) ajouter({ id: "pieces", groupe: "PREVOIR", ton: "ambre", icone: "boite", n: pieces.length, titre: `${pluriel(pieces.length, "pièce")} à commander`, sous: pieces.slice(0, 3).map((p) => p.nom).join(", ") });
  if (taxes && taxes.tps + taxes.tvq > 1) ajouter({ id: "taxes", groupe: "PREVOIR", ton: "ambre", icone: "calculatrice", titre: "TPS et TVQ à remettre", sous: `Perçues depuis le 1er ${nomDuMois(taxes)}, moins celles que tu as payées`, montant: taxes.tps + taxes.tvq });
  if (paie) ajouter({ id: "paie", groupe: "PREVOIR", ton: "bleu", icone: "banque", titre: `Paie ${deJour(paie.jour, aujourdhui)}`, sous: textePaie(paie) });
  return avis;
}
export const libelleRetard = (minutes) => (minutes < 60 ? `${minutes}${N}min` : libelleHeure(minutes / 60));
export const attenduA = (r) => libelleHeure(heureDecimale(r.date));

// ---------- En réparation ----------
// Un chrono qui tourne depuis longtemps : orange après 8 h, rouge après 10 h
// (probablement une sortie oubliée)
export function chronoLong(debut, maintenant = new Date()) {
  const heures = (new Date(maintenant) - new Date(debut)) / HEURE_MS;
  return heures >= 10 ? { mot: "Oubli ?", ton: "rouge" } : heures >= 8 ? { mot: "Long", ton: "ambre" } : null;
}
// Les bons au travail : ceux où un chrono tourne ; sans chrono nulle part, ceux
// en cours, le plus récent d'abord. cartes : bonsOuverts
export function bonsAuTravail(cartes) {
  const vifs = cartes.filter((c) => c.etat === "TRAVAIL");
  return vifs.length ? trierBons(vifs) : cartes.filter((c) => c.etat === "COURS").sort((a, b) => new Date(b.creeLe) - new Date(a.creeLe));
}
// Leurs travaux : [{ id, c, chronos, noms, travail, fait, prevu, reste (négatif :
// de trop), long }], en heures. chronos : [{ id, debut, nom, bonId, travail }]
export function travauxEnCours(cartes, chronos, maintenant = new Date()) {
  return bonsAuTravail(cartes).map((c) => {
    const siens = chronos.filter((t) => t.bonId === c.id), fait = heuresFaites(c, maintenant);
    return {
      id: `bon:${c.id}`, c, chronos: siens, noms: [...new Set(siens.map((t) => t.nom))], travail: siens[0]?.travail || c.travail || "Travail à préciser",
      fait, prevu: c.prevu, reste: c.prevu ? c.prevu - fait : null, long: siens.map((t) => chronoLong(t.debut, maintenant)).filter(Boolean).sort((a, b) => (b.ton === "rouge") - (a.ton === "rouge"))[0] || null,
    };
  });
}

// Carte « Travaux en cours » (profil depotsTravauxEnCours) : les bons en attente
// (planifiés compris) et en cours (prêts compris), sans les bons internes, qui
// ne seront pas facturés à un client ; leur valeur à ce jour, avant taxes ; et
// les dépôts reçus sur ceux-ci, le plus gros d'abord. cartes : bonsOuverts
// ({ travaux }) ; depots : [{ bonId, montant }]
export function resumeTravaux(cartes, depots) {
  const bons = cartes.filter((c) => !c.interne), nb = (...etats) => bons.filter((c) => etats.includes(c.etat)).length;
  const recus = bons.map((c) => ({ id: c.id, numero: c.numero, client: c.client, montant: somme(depots.filter((d) => d.bonId === c.id).map((d) => d.montant)) })).filter((b) => b.montant > 0.005).sort((a, b) => b.montant - a.montant);
  return {
    total: somme(bons.map((c) => c.avantTaxes)),
    attente: { n: nb("ATTENTE", "PLANIFIE"), planifies: nb("PLANIFIE") },
    cours: { n: nb("COURS", "TRAVAIL", "PRET"), prets: nb("PRET") }, internes: cartes.length - bons.length,
    depots: { total: somme(recus.map((b) => b.montant)), bons: recus },
  };
}

// « 4 véhicules sont en réparation, 2 sont prêts à facturer. À ce rythme,
// janvier couvre ses frais vers le 17. » mois : celui en cours ; rythme :
// rythmeDuMois
export function phraseEnsemble({ cartes = null, rythme = null, mois = null, avis = [], vr = false }) {
  const phrases = [];
  if (cartes) {
    const cours = bonsAuTravail(cartes), prets = cartes.filter((c) => c.etat === "PRET").length, n = cours.length;
    const quoi = (k, liste) => (liste.every((c) => c.vehicule) ? (vr ? `${k} VR` : pluriel(k, "véhicule")) : k > 1 ? `${k} travaux` : `${k} travail`);
    if (n) phrases.push(`${quoi(n, cours)} ${n > 1 ? "sont" : "est"} en réparation${prets ? `, ${prets} ${prets > 1 ? "sont prêts" : "est prêt"} à facturer` : ""}.`);
    else phrases.push(prets ? `Rien en réparation en ce moment, ${pluriel(prets, "bon")} prêt${prets > 1 ? "s" : ""} à facturer.` : cartes.length ? `Rien en réparation en ce moment, ${pluriel(cartes.length, "bon")} ${cartes.length > 1 ? "attendent" : "attend"}.` : "Aucun bon ouvert en ce moment.");
  }
  if (rythme && mois) {
    const nom = nomDuMois(mois);
    phrases.push(rythme.etat === "ATTEINT" ? `${majuscule(nom)} couvre déjà ses frais.` : rythme.etat === "VERS" ? `À ce rythme, ${nom} couvre ses frais vers le ${rythme.jour}.` : `À ce rythme, il manquerait ${argent(rythme.montant, 0)} pour couvrir les frais ${deMois(mois)}.`);
  }
  if (!phrases.length) phrases.push(avis.length ? `${avis.length > 1 ? `${avis.length} choses demandent` : "Une chose demande"} ton attention.` : "Rien à signaler : tout est sous contrôle.");
  return phrases.join(" ");
}
