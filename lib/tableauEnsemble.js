// Vue d'ensemble (/gerant) : tout ce que la page montre, lu d'un coup — les
// douze derniers mois (revenus, dépenses, taxes, argent en banque), ce qui
// demande quelque chose aujourd'hui, les bons ouverts et qui y travaille.
// Changer de mois ou de vue ne demande rien de plus. Les règles et les textes
// sont dans lib/ensembleVisuel.js.
import { accesPaieActif } from "./accesPaie";
import { aAccesSection } from "./auth";
import { etatRdv, journee, situer } from "./calendrierVisuel";
import { CLIENT, estVr, sectionRetiree } from "./client";
import { CONSEILS_MOIS_GARAGE, CONSEILS_MOIS_VR } from "./garageVisuel";
import { calculerSanteFinanciere, decalerMois, dernierMontre, moisDemande, seuilDuMois } from "./ensembleVisuel";
import { soldeFacture } from "./facturesVisuel";
import { chargerReglagesDisponibilites } from "./disponibilites";
import { momentQuebec } from "./immobilierVisuel";
import { lireParametres } from "./parametres";
import { prisma } from "./prisma";
import { productiviteActif } from "./productivite";
import { calculerDetailRevenusDepenses, calculerResumeRevenusDepenses, calculerSoldesCompte, calculerTpsTvq } from "./rapportsComptables";
import { bonsOuverts } from "./tableauBons";
import { rendezVousDuJour } from "./tableauCalendrier";
import { depensesAPayer } from "./tableauDepenses";
import { chargerEmployes, dernieresPaies } from "./tableauEmployes";
import { piecesACommander } from "./tableauInventaire";
import { dateAujourdhuiQuebec, limitesJourQuebec, limitesMoisQuebec } from "./temps";
import { libelleVehicule } from "./vehicules";

const NB_MOIS = 12;
const BANQUE = "1000"; // compte Banque du plan comptable
const r2 = (n) => Math.round(n * 100) / 100;
const somme = (liste) => liste.reduce((t, x) => t + x, 0);
const limites = (cle) => limitesMoisQuebec(...cle.split("-").map(Number));

// Ce que la personne peut ouvrir d'ici : la page montre tout à qui a la Vue
// d'ensemble, mais n'offre que ces boutons-là
async function lireAcces(session) {
  const cles = ["operations", "clients", "calendrier", "inventaire", "fournisseurs", "comptabilite", "employes", "jobs-temps-reel", "horodateur"];
  const [permis, modules, paie, productivite] = await Promise.all([
    Promise.all(cles.map((c) => aAccesSection(session, c))),
    lireParametres(["module_comptabilite", "module_calendrier", "module_quarts"]),
    accesPaieActif(session), productiviteActif(),
  ]);
  const a = Object.fromEntries(cles.map((c, i) => [c, permis[i]]));
  return {
    bons: a.operations, clients: a.clients, inventaire: a.inventaire, fournisseurs: a.fournisseurs, employes: a.employes, horodateur: a.horodateur, paie,
    calendrier: a.calendrier && modules.module_calendrier !== "inactif", comptabilite: a.comptabilite && modules.module_comptabilite !== "inactif",
    feuilles: a.employes && modules.module_quarts === "actif", productivite: a["jobs-temps-reel"] && productivite,
    modules: { comptabilite: modules.module_comptabilite !== "inactif", calendrier: modules.module_calendrier !== "inactif" && !sectionRetiree("calendrier") },
  };
}

// Les mois jusqu'à `dernier`, le plus vieux d'abord. Le premier ne sert qu'à
// comparer : la page montre les douze suivants. annees : { 2026 : son détail }
async function chargerMois(dernier, courant) {
  const cles = Array.from({ length: NB_MOIS + 1 }, (_, i) => decalerMois(dernier, i - NB_MOIS)), bornes = cles.map(limites);
  const annees = [...new Set(cles.slice(1).map((c) => c.slice(0, 4)))];
  const [details, taxes, soldes, parAnnee] = await Promise.all([
    Promise.all(bornes.map(calculerDetailRevenusDepenses)), Promise.all(bornes.map(calculerTpsTvq)),
    calculerSoldesCompte(BANQUE, bornes.map((b) => b.fin)),
    Promise.all(annees.map((a) => calculerDetailRevenusDepenses({ debut: limitesMoisQuebec(Number(a), 1).debut, fin: limitesMoisQuebec(Number(a), 12).fin }))),
  ]);
  return {
    mois: cles.map((cle, i) => ({ cle, annee: Number(cle.slice(0, 4)), mois: Number(cle.slice(5)), courant: cle === courant, ...details[i], tps: taxes[i].tps, tvq: taxes[i].tvq, banque: r2(soldes[i]) })),
    annees: Object.fromEntries(annees.map((a, i) => [a, parAnnee[i]])),
  };
}

// Ce qu'on avait fait le mois passé au même quantième
function moisPasseAPareilleDate(aujourdhui) {
  const avant = decalerMois(aujourdhui.slice(0, 7), -1), [an, mois] = avant.split("-").map(Number);
  const jour = Math.min(Number(aujourdhui.slice(8)), new Date(Date.UTC(an, mois, 0)).getUTCDate()), cle = `${avant}-${String(jour).padStart(2, "0")}`;
  return calculerResumeRevenusDepenses({ debut: limites(avant).debut, fin: limitesJourQuebec(cle).fin }).then((r) => ({ ...r, jour: cle }));
}

// Les chronos en marche : sur les bons, puis sur les tâches internes
async function chronosEnMarche() {
  const employe = { select: { id: true, nom: true } }, ouverts = { where: { fin: null }, orderBy: { debut: "asc" } };
  const [surBons, internes] = await Promise.all([
    prisma.entreeTemps.findMany({ ...ouverts, select: { id: true, debut: true, employe, probleme: { select: { description: true, bonId: true } } } }),
    prisma.entreeTempsInterne.findMany({ ...ouverts, select: { id: true, debut: true, employe, tacheInterne: { select: { nom: true } } } }),
  ]);
  return [
    ...surBons.map((t) => ({ id: t.id, debut: t.debut, employeId: t.employe.id, nom: t.employe.nom, bonId: t.probleme.bonId, travail: t.probleme.description })),
    ...internes.map((t) => ({ id: t.id, debut: t.debut, employeId: t.employe.id, nom: t.employe.nom, bonId: null, travail: t.tacheInterne.nom })),
  ];
}

const FACTURE = {
  id: true, numero: true, statut: true, dateEmission: true, totalAvecTaxes: true, montantPaye: true,
  bon: { select: { id: true, clientId: true, clientNomAffiche: true, client: { select: { nom: true, telephone: true } } } },
};

// Dépôts reçus sur les bons pas encore facturés (réglage du profil), moins ce
// qui en est passé au crédit du client : [{ bonId, montant }]. Un tel bon n'a
// pas de dépôt appliqué, on écarte quand même ceux qui le seraient
async function depotsRecus(ids) {
  if (!CLIENT.depotsTravauxEnCours) return null;
  if (!ids.length) return [];
  const depots = await prisma.depotClient.findMany({ where: { bonId: { in: ids }, paiementFactureId: null }, select: { bonId: true, montant: true, creditClient: { select: { montant: true } } } });
  return depots.map((d) => ({ bonId: d.bonId, montant: r2(d.montant - (d.creditClient?.montant ?? 0)) }));
}

// Véhicules à vendre de l'entreprise (profil), le plus longtemps en stock d'abord
async function vehiculesEnVente() {
  if (!CLIENT.vehiculesAVendre) return [];
  const liste = await prisma.vehiculeVente.findMany({ where: { statut: "EN_STOCK" }, select: { id: true, numero: true, prixDemande: true, dateAchat: true, creeLe: true, vehicule: { select: { annee: true, marque: true, modele: true, version: true } } } });
  return liste.map((v) => ({ id: v.id, numero: v.numero, prix: v.prixDemande || 0, depuis: v.dateAchat || v.creeLe, nom: libelleVehicule(v.vehicule) || `Véhicule ${v.numero}` })).sort((a, b) => a.depuis - b.depuis);
}

// La journée de l'atelier : ses rendez-vous et la part de ses heures prises
async function chargerJournee(jour) {
  const [{ rdvs }, { heures, diner, capacite }, periodes] = await Promise.all([
    rendezVousDuJour(jour), chargerReglagesDisponibilites(), prisma.periodeIndisponible.findMany({ where: { fin: { gt: limitesJourQuebec(jour).debut } }, select: { debut: true, fin: true } }),
  ]);
  const maintenant = new Date(), venus = rdvs.filter((r) => !r.annule);
  const { ouvert, part } = journee(jour, venus.map(situer), { heures, diner, places: capacite, periodes }, maintenant);
  return {
    atelier: { ouvert, part, n: venus.length },
    // Seulement ceux qui sont encore à venir ou en retard : les autres sont là
    rdvs: venus.filter((r) => ["RETARD", "PLANIFIE"].includes(etatRdv(r, maintenant))),
  };
}

// demande : { annee, mois } de l'adresse. → { aujourdhui, charge, dernier,
// (« AAAA-MM »), acces, compta, mois (treize, le premier pour comparer),
// annees, ceMois (celui en cours : { …, seuil, reserve }), pareille, sante,
// factures, depenses, cartes, chronos, depots, ventes, equipe, atelier, rdvs,
// pieces, taxes, paies, conseil, salutation }
export async function chargerEnsemble(session, { annee, mois } = {}) {
  const aujourdhui = dateAujourdhuiQuebec(), courant = aujourdhui.slice(0, 7), demande = moisDemande(annee, mois, courant), dernier = dernierMontre(demande, courant);
  const acces = await lireAcces(session), garage = !sectionRetiree("operations");
  const [periode, base, pareille, factures, depenses, cartes, chronos, ventes, jour, pieces, equipe, categories] = await Promise.all([
    chargerMois(dernier, courant), dernier === courant ? null : chargerMois(courant, courant), moisPasseAPareilleDate(aujourdhui),
    prisma.facture.findMany({ where: { statut: "IMPAYEE" }, select: FACTURE, orderBy: { dateEmission: "asc" } }), depensesAPayer(),
    garage ? bonsOuverts({ travaux: true }) : [], chronosEnMarche(), vehiculesEnVente(),
    garage && acces.modules.calendrier ? chargerJournee(aujourdhui) : { atelier: null, rdvs: [] },
    sectionRetiree("inventaire") ? [] : piecesACommander(),
    acces.employes ? chargerEmployes(session) : { employes: [], paies: acces.paie ? await dernieresPaies() : null },
    prisma.categorieInventaire.findMany({ select: { code: true, nom: true } }),
  ]);
  const nomDe = new Map(categories.map((c) => [c.code, c.nom])), actuel = (base || periode).mois;
  // Santé financière des douze mois jusqu'à `cle` : l'argent en banque, à
  // recevoir et à payer à la fin de ce mois-là
  const santeDe = (treize) => {
    const douze = treize.slice(1), { cle, banque } = douze[NB_MOIS - 1], { fin } = limites(cle);
    return calculerSanteFinanciere({
      historique: douze.map((m) => ({ revenus: m.totalRevenus, depenses: m.totalDepenses })), soldeBancaire: banque,
      clientsARecevoir: r2(somme(factures.filter((f) => f.dateEmission <= fin).map(soldeFacture))), fournisseursAPayer: r2(somme(depenses.filter((d) => d.dateFacture <= fin).map((d) => d.montant))),
    });
  };
  const ceMois = { ...actuel[NB_MOIS], seuil: seuilDuMois(actuel, NB_MOIS), reserve: santeDe(actuel).moisReserve };
  return {
    aujourdhui, charge: new Date().toISOString(), dernier, acces, ...periode, ceMois, pareille,
    // Module Comptabilité inactif : pas d'écritures, donc rien à montrer —
    // sauf celles d'avant qu'il soit désactivé
    compta: acces.modules.comptabilite || periode.mois.some((m) => m.totalRevenus || m.totalDepenses),
    sante: santeDe(periode.mois),
    factures: factures.map(({ bon, ...f }) => ({ ...f, bon: { ...bon, client: { nom: bon.client.nom } }, telephone: bon.client.telephone })),
    depenses: depenses.map((d) => ({ id: d.id, statut: d.statut, fournisseur: d.fournisseur, montant: d.montant, dateEcheance: d.dateEcheance, dateFacture: d.dateFacture, vignette: d.vignette })),
    cartes, chronos, depots: await depotsRecus(cartes.map((c) => c.id)), ventes, ...jour,
    pieces: pieces.map((p) => ({ ...p, nomCategorie: nomDe.get(p.categorie) || "" })),
    equipe: equipe.employes.filter((e) => e.actif && e.oublis.length).map(({ id, nom, telephone, photoLe, oublis }) => ({ id, nom, telephone, photoLe, oublis })),
    paies: equipe.paies, taxes: { tps: ceMois.tps, tvq: ceMois.tvq, mois: ceMois.mois },
    conseil: (estVr ? CONSEILS_MOIS_VR : CONSEILS_MOIS_GARAGE)[Number(courant.slice(5)) - 1], salutation: momentQuebec().salutation,
  };
}
