// Vérifie les calculs de la Comptabilité (lib/comptaVisuel.js) : les mois des
// livres, le solde des comptes à la fin de chacun, les piles de pièces, ce qui
// est dû aux gouvernements et pour quand, les étapes d'une fermeture, la liste
// « À faire » (le plus pressant d'abord) et les phrases de l'en-tête ; et ceux
// de ses autres pages (fournisseurs, comptes à payer, budget, paie et cumulatifs
// des talons…).
//
//   node scripts/tester-comptabilite.mjs
//
// Aucune base de données n'est lue.
import assert from "node:assert/strict";
import { register } from "node:module";
import sharp from "sharp";

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (e) { if (/^\\.\\.?\\//.test(specifier) && !/\\.[cm]?js$/.test(specifier)) return next(specifier + ".js", context); throw e; }
  }
`));
const { partsSalaire, retenues, partEmployeur, totaliserPaies, heuresPayees, etatPaie, ordonnerPaies, etatLot, pointsAvantTraiter, periodeSuivante, prochainePeriode, periodeValide, lireNombre, ecrireNombre, cocheeDepart, etatPreparation, anneeParEmploye, phrasePaie, lignePaie, ecartsEnClair } = await import("../lib/paieVisuel.js");
const { achatsParAnnee, phraseFournisseur, phraseFournisseurs, couleurFournisseur, etatsDe, valeurEtat, fournisseursEtat, premierFournisseur, premiersFournisseurs, delaiHabituel, suiviLivraison, livraisons, porteCamion, camionCompte, camionLivraison, quandAttendue, texteLivraison, jaugeLivraison, carteFournisseur, comparaisonAnnee, partAchats, genresFournisseurs } = await import("../lib/fournisseurVisuel.js");
const { joursOuvrablesEntre, ajouterJoursOuvrables } = await import("../lib/joursFeries.js");
const { preparerLogo } = await import("../lib/logoFournisseur.js");
const { joursAvant, trancheJours, trancheDepense, groupesDepenses, resumeComptesAPayer, phraseComptesAPayer, soldesParFournisseur, prochaineEcheance, texteEcheance, quandDue, resteCourt, etatDepense, delaiPaiement, texteDelai } = await import("../lib/comptesAPayerVisuel.js");
const { preparerFichierDepense } = await import("../lib/fichiersDepense.js");
const { decalerCleMois, finDeMois, titreMois, soldesAu, equilibre, moisDesLivres, partsDuMois, totalMois, pilesDesMois, lireFrequence, periodeRemise, jourAccepte, remisesDues, quandDu, etapesFermeture, listeAFaire, groupesAFaire, phraseCompta, ligneCompta, sourceEcriture, propositionBanque, texteEcriture, departCompta, adresseCompta, CONSEILS_MOIS_COMPTA } = await import("../lib/comptaVisuel.js");
const { versNombre, cleNumero, lireArticles, comparerCatalogue, piecesTouchees, prixVenteArticle, filtreRecherche } = await import("../lib/catalogueFournisseur.js");
const { normaliserPanier, associationsProposees, prixVenteProposes, totalPanier } = await import("../lib/panierFournisseur.js");
const { encoderOctets, decoderOctets, encoderLignes } = await import("../lib/sauvegardeOctets.js");
const { moisExercice, nomExercice, indexMoisCourant, moisParDefaut, repartirEgal, repartirSelonProfil, appliquerHausse, normaliserLignes, budgetDepart, etatEcart, budgetVsReel, courbesCumulees, plusGrandsEcarts, phraseBudget, csvBudget, lignesDepuisCopro, fusionnerCopro, memesLignes } = await import("../lib/budgetCalculs.js");

// argent() met des espaces insécables : on les compare comme des espaces
const t = (texte) => texte.replace(/\u00a0/g, " ");

let reussis = 0;
function test(nom, fn) {
  try {
    fn();
    reussis += 1;
    console.log(`✓ ${nom}`);
  } catch (e) {
    console.error(`✗ ${nom}\n  ${e.message}`);
    process.exitCode = 1;
  }
}

// Un petit garage, le 12 janvier 2027 : 10 000 $ de départ, deux mois finis
const COMPTES = [
  { numero: "1000", type: "ACTIF", flux: { "2026-01": 10000, "2026-11": 3000, "2026-12": 1500, "2027-01": -200 } },
  { numero: "2000", type: "PASSIF", flux: { "2026-08": 100, "2026-11": 250, "2026-12": 150, "2027-01": 40 } },
  { numero: "2010", type: "PASSIF", flux: { "2026-11": 500, "2026-12": 300 } },
  { numero: "2050", type: "PASSIF", flux: { "2026-11": 0, "2026-12": 700, "2027-01": 90 } },
  { numero: "2060", type: "PASSIF", flux: { "2026-12": 800 } },
  { numero: "3000", type: "CAPITAUX_PROPRES", flux: { "2026-01": 10000 } },
  { numero: "4000", type: "REVENU", flux: { "2026-11": 4000, "2026-12": 2000, "2027-01": 100 } },
  { numero: "5000", type: "DEPENSE", flux: { "2026-11": 750, "2026-12": 450 } },
  { numero: "5200", type: "DEPENSE", flux: { "2026-08": 100, "2026-11": 1000, "2026-12": 2000, "2027-01": 430 } },
];
const JOUR = "2027-01-12", NB = { "2026-01": 1, "2026-08": 1, "2026-11": 9, "2026-12": 7, "2027-01": 2 };

test("comptabilité : les mois se suivent d'une année à l'autre", () => {
  assert.equal(decalerCleMois("2027-01", -1), "2026-12");
  assert.equal(decalerCleMois("2026-11", 14), "2028-01");
  assert.equal(finDeMois("2028-02"), "2028-02-29");
  assert.equal(titreMois("2026-08"), "Août 2026");
});

test("comptabilité : les soldes à la fin d'un mois, revenus et dépenses depuis janvier", () => {
  assert.equal(soldesAu(COMPTES, "2026-12")["1000"], 14500);
  assert.equal(soldesAu(COMPTES, "2026-12")["4000"], 6000);
  assert.equal(soldesAu(COMPTES, "2027-01")["4000"], 100); // une nouvelle année repart à zéro
  assert.equal(soldesAu(COMPTES, "2027-01")["2000"], 540); // pas ce qu'on doit
  assert.equal(soldesAu(COMPTES, "2025-06")["1000"], 0);
});

test("comptabilité : les livres balancent, bénéfices passés compris", () => {
  const e = equilibre([{ type: "ACTIF", flux: { "2026-11": 900, "2027-01": 100 } }, { type: "PASSIF", flux: { "2026-11": 300 } }, { type: "REVENU", flux: { "2026-11": 700, "2027-01": 100 } }, { type: "DEPENSE", flux: { "2026-11": 100 } }], "2027-01");
  assert.deepEqual(e, { actif: 1000, passif: 300, part: 700, ecart: 0, juste: true });
  assert.equal(equilibre([{ type: "ACTIF", flux: { "2026-11": 12.5 } }], "2026-12").ecart, 12.5);
  assert.equal(equilibre([{ type: "ACTIF", flux: { "2026-11": 12.5 } }], "2026-12").juste, false);
  assert.equal(equilibre([{ type: "ACTIF", flux: { "2026-11": 0.07 } }], "2026-12").juste, true); // des cents arrondis
});

test("comptabilité : chaque mois, ouvert, fermé ou vide", () => {
  const mois = moisDesLivres(COMPTES, { nbParMois: NB, periodes: { "2026-11": { statut: "FERMEE" }, "2026-08": { statut: "VERROUILLEE" } }, aujourdhui: JOUR });
  assert.equal(mois.length, 13);
  const etats = Object.fromEntries(mois.map((m) => [m.cle, m.etat]));
  assert.deepEqual([etats["2026-01"], etats["2026-02"], etats["2026-08"], etats["2026-11"], etats["2026-12"], etats["2027-01"]], ["A_FERMER", "VIDE", "VERROUILLE", "FERME", "A_FERMER", "COURS"]);
  const novembre = mois.find((m) => m.cle === "2026-11");
  assert.deepEqual([novembre.revenus, novembre.depenses, novembre.benefice], [4000, 1750, 2250]);
  assert.deepEqual(novembre.montants, { "4000": 4000, "5000": 750, "5200": 1000 });
  assert.deepEqual(totalMois(mois.filter((m) => m.cle < "2027")), { revenus: 6000, depenses: 4300, benefice: 1700 });
});

test("comptabilité : des livres neufs montrent tout de même six mois", () => {
  const mois = moisDesLivres([], { aujourdhui: JOUR });
  assert.deepEqual(mois.map((m) => m.cle), ["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"]);
  assert.ok(mois.every((m) => m.benefice === 0 && ["VIDE", "COURS"].includes(m.etat)));
});

test("comptabilité : où va chaque dollar, sans bénéfice s'il y a une perte", () => {
  const m = { revenus: 1000, depenses: 1200, benefice: -200, montants: { "4000": 1000, "5000": 300, "5010": 100, "5200": 600, "5230": 200 } };
  assert.deepEqual(partsDuMois(m).map((p) => [p.nom, p.montant]), [["Salaires", 600], ["Pièces", 400], ["Autres frais", 200]]);
  assert.equal(partsDuMois(m, true)[1].nom, "Pièces et véhicules");
});

test("comptabilité : piles proportionnelles au plus grand montant, au moins une pièce", () => {
  const piles = pilesDesMois([{ cle: "a", revenus: 10000, depenses: 5000 }, { cle: "b", revenus: 40, depenses: 0 }, { cle: "c", revenus: -200, depenses: 12000 }]);
  assert.equal(piles[2].piecesDepenses, 20); // le plus grand montant
  assert.deepEqual([piles[0].piecesRevenus, piles[0].piecesDepenses], [17, 8]);
  assert.deepEqual([piles[1].piecesRevenus, piles[1].piecesDepenses], [1, 0]); // petit, mais visible
  assert.equal(piles[2].piecesRevenus, 0); // négatif : aucune pièce
  assert.equal(pilesDesMois([{ cle: "a", revenus: 0, depenses: 0 }])[0].piecesRevenus, 0);
});

test("remises : la dernière période finie et sa date limite", () => {
  const p = (...x) => { const r = periodeRemise(...x); return [r.debut, r.fin, r.echeance, r.nom]; };
  assert.deepEqual(p("retenues", "MENSUELLE", JOUR), ["2026-12", "2026-12", "2027-01-15", "décembre"]);
  assert.deepEqual(p("retenues", "TRIMESTRIELLE", "2027-05-03"), ["2027-01", "2027-03", "2027-04-15", "janvier à mars"]);
  assert.deepEqual(p("taxes", "TRIMESTRIELLE", JOUR), ["2026-10", "2026-12", "2027-01-31", "octobre à décembre"]);
  assert.deepEqual(p("taxes", "MENSUELLE", "2027-03-01"), ["2027-02", "2027-02", "2027-03-31", "février"]);
  assert.deepEqual(p("taxes", "ANNUELLE", JOUR), ["2026-01", "2026-12", "2027-03-31", "l'année 2026"]);
  assert.deepEqual(p("taxes", "TRIMESTRIELLE", JOUR, true), ["2027-01", "2027-03", "2027-04-30", "janvier à mars"]);
  assert.equal(periodeRemise("taxes", "TRIMESTRIELLE", JOUR).de, "d'octobre à décembre");
  assert.equal(lireFrequence("taxes", "n'importe quoi"), "TRIMESTRIELLE");
  assert.equal(lireFrequence("retenues", "ANNUELLE"), "MENSUELLE"); // pas offert pour les retenues
  assert.equal(jourAccepte("2027-01-15"), null); // un vendredi
  assert.equal(jourAccepte("2027-01-31"), "2027-02-01"); // un dimanche
});

test("remises : ce qui reste dû pour les périodes finies", () => {
  const dues = (plus = {}) => Object.fromEntries(remisesDues({ comptes: COMPTES, aujourdhui: JOUR, ...plus }).map((r) => [r.cle, r]));
  const r = dues();
  assert.deepEqual(Object.keys(r), ["retenues", "taxes"]);
  assert.equal(r.retenues.total, 1500); // pas les 90 $ de janvier
  assert.deepEqual(r.retenues.groupes.map((g) => [g.nom, g.total]), [["ARC", 700], ["Revenu Québec", 800]]);
  assert.equal(r.taxes.total, 1300);
  assert.equal(r.taxes.echeance, "2027-01-31");
  // Payées en janvier : le solde a baissé, et la période suivante commence
  const payee = COMPTES.map((c) => (c.numero === "2050" ? { ...c, flux: { ...c.flux, "2027-01": 90 - 700 } } : c.numero === "2060" ? { ...c, flux: { ...c.flux, "2027-01": -800 } } : c));
  const apres = Object.fromEntries(remisesDues({ comptes: payee, versements: { "2050": { "2027-01": 700 }, "2060": { "2027-01": 800 } }, aujourdhui: JOUR }).map((x) => [x.cle, x]));
  assert.deepEqual([apres.retenues.total, apres.retenues.periode.enCours, apres.retenues.echeance], [90, true, "2027-02-15"]);
});

test("remises : une paie annulée en janvier ne se remet pas", () => {
  const comptes = [{ numero: "2050", type: "PASSIF", flux: { "2026-12": 700, "2027-01": -700 } }];
  assert.deepEqual(remisesDues({ comptes, aujourdhui: JOUR }), []);
});

test("remises : TPS et TVQ, perçues moins payées, et un remboursement", () => {
  const [taxes] = remisesDues({ comptes: COMPTES, taxes: { "2000": { "2026-08": [0, 100], "2026-11": [50, 300], "2026-12": [90, 240] }, "2010": { "2026-11": [100, 600], "2026-12": [100, 400] } }, aujourdhui: JOUR }).filter((r) => r.cle === "taxes");
  assert.deepEqual(taxes.detail.map((d) => [d.nom, d.percue, d.payee, d.avant, d.remis, d.reste]), [["TPS", 540, 140, 100, 0, 500], ["TVQ", 1000, 200, 0, 0, 800]]);
  assert.equal(taxes.payable, true);
  const credit = remisesDues({ comptes: [{ numero: "2000", type: "PASSIF", flux: { "2026-12": -30 } }, { numero: "2010", type: "PASSIF", flux: { "2026-12": 80 } }], aujourdhui: JOUR })[0];
  assert.deepEqual([credit.total, credit.payable], [50, false]); // la TPS est à recevoir : à noter à la page Remises
  assert.deepEqual(remisesDues({ comptes: [{ numero: "2000", type: "PASSIF", flux: { "2026-12": -30 } }], aujourdhui: JOUR }), []); // rien à remettre
});

test("remises : normes du travail de l'an passé, REER sans date", () => {
  const r = remisesDues({ comptes: [{ numero: "2085", type: "PASSIF", flux: { "2026-12": 60, "2027-01": 5 } }, { numero: "2095", type: "PASSIF", flux: { "2027-01": 120 } }], aujourdhui: JOUR });
  assert.deepEqual(r.map((x) => [x.cle, x.total, x.echeance]), [["normes", 60, "2027-02-28"], ["reer", 120, null]]);
});

test("remises : pour quand, en mots", () => {
  const q = (e) => { const { gras, reste, presse } = quandDu(e, JOUR); return [gras, reste, presse]; };
  assert.deepEqual(q("2027-01-15"), ["Vendredi 15", "dans 3 jours", true]);
  assert.deepEqual(q("2027-01-31"), ["Dimanche 31", "dans 19 jours", false]);
  assert.deepEqual(q("2027-01-12"), ["Aujourd'hui", "dernier jour", true]);
  assert.deepEqual(q("2027-01-13"), ["Demain", "13 janvier", true]);
  assert.deepEqual(q("2027-01-10"), ["En retard", "depuis 2 jours", true]);
  assert.deepEqual(q("2027-04-30"), ["30 avril", "dans 108 jours", false]);
});

const BANQUE = { id: "b1", nom: "Compte chèques", categorie: "BANQUE", aClasser: 0, reconnues: 0, releve: null, derniere: "2026-12-31", nb: 40 };
const CHECKLIST = { blocages: [{ cle: "ecritures_equilibrees", ok: true, detail: null }, { cle: "paie_completee", ok: false, detail: "1 paie(s) en brouillon" }] };

test("fermeture : les étapes, la conciliation conseillée et le reste exigé", () => {
  const e = etapesFermeture({ checklist: CHECKLIST, banques: [{ ...BANQUE, derniere: "2026-11-30" }], cle: "2026-12" });
  assert.deepEqual(e.map((x) => [x.cle, x.ok, x.requis]), [["releve-b1", false, false], ["ecritures_equilibrees", true, true], ["paie_completee", false, true]]);
  assert.equal(e[0].detail, "Dernière conciliation : 30 novembre");
  assert.equal(etapesFermeture({ checklist: CHECKLIST, banques: [BANQUE], cle: "2026-12" })[0].ok, true);
});

const mois = moisDesLivres(COMPTES, { nbParMois: NB, periodes: { "2026-11": { statut: "FERMEE" }, "2026-08": { statut: "FERMEE" }, "2026-01": { statut: "FERMEE" } }, aujourdhui: JOUR });

test("à faire : le plus pressant d'abord", () => {
  const liste = listeAFaire({
    remises: remisesDues({ comptes: COMPTES, aujourdhui: JOUR }), mois, aujourdhui: JOUR,
    echues: [{ nom: "Pièces Mauricie", montant: 300, jours: 8 }, { nom: "Outils TR", montant: 150, jours: 4 }], clients: [{ nom: "Lemay", montant: 120, jours: 41 }],
    banques: [{ ...BANQUE, aClasser: 9, reconnues: 6, releve: "2027-01-11", derniere: "2026-11-20" }], etapes: etapesFermeture({ checklist: CHECKLIST, banques: [BANQUE], cle: "2026-12" }),
  });
  assert.deepEqual(liste.map((a) => a.cle), ["retenues", "echues", "banque-b1", "clients", "concilier-b1", "taxes", "fermeture"]);
  assert.deepEqual(groupesAFaire(liste).map((g) => [g.nom, g.liste.length]), [["Ça presse", 2], ["Cette semaine", 3], ["D'ici la fin du mois", 2]]);
  assert.equal(liste[1].titre, "2 factures de fournisseurs échues");
  assert.equal(liste[2].sous, "6 sont déjà reconnues");
  assert.equal(liste[4].delai.gras, "53 jours");
  assert.deepEqual([liste[6].titre, liste[6].delai.gras, liste[6].sous], ["Fermer décembre", "Reste 1 étape", "Il manque : paies du mois traitées"]);
  assert.deepEqual(ligneCompta(liste), { n: 7, presse: 2, texte: "7 choses", suite: "à faire, dont", gras: "2 qui pressent" });
  const phrase = phraseCompta({ mois, liste, aujourdhui: JOUR }).map((x) => t(x.montant ?? x)).join("");
  assert.equal(phrase, "Décembre a fini avec 450 $ de perte. Les retenues sur la paie sont dues vendredi, et 2 factures de fournisseurs sont échues.");
});

test("à faire : tout est à jour, ou des livres neufs", () => {
  const ferme = moisDesLivres(COMPTES, { nbParMois: { "2026-12": 3 }, periodes: { "2026-12": { statut: "FERMEE" } }, aujourdhui: JOUR });
  const rien = listeAFaire({ mois: ferme, banques: [BANQUE], aujourdhui: JOUR });
  assert.deepEqual(rien, []);
  assert.equal(phraseCompta({ mois: ferme, liste: rien, aujourdhui: JOUR }).at(-1), "Rien ne presse : tes livres sont à jour.");
  assert.equal(ligneCompta(rien).texte, "Tout est à jour");
  const neufs = moisDesLivres([], { aujourdhui: JOUR });
  assert.deepEqual(listeAFaire({ mois: neufs, banques: [{ ...BANQUE, derniere: null, nb: 0 }], aujourdhui: JOUR }), []); // aucune écriture : rien à concilier
  assert.equal(phraseCompta({ mois: neufs, liste: [], aujourdhui: JOUR })[0], "Aucune écriture encore ce mois-ci. ");
});

test("à faire : jamais concilié, et un vieux mois resté ouvert", () => {
  const vieux = moisDesLivres(COMPTES, { nbParMois: NB, periodes: { "2026-12": { statut: "FERMEE" }, "2026-01": { statut: "FERMEE" }, "2026-08": { statut: "FERMEE" } }, aujourdhui: JOUR });
  const liste = listeAFaire({ mois: vieux, banques: [{ ...BANQUE, derniere: null }], aujourdhui: JOUR });
  assert.deepEqual(liste.map((a) => a.titre), ["Concilier le compte de banque", "Fermer novembre 2026"]);
  assert.equal(liste[0].delai.gras, "Jamais fait");
});

test("écritures : d'où elles viennent", () => {
  assert.equal(sourceEcriture("FACTURE_EMISE").nom, "Facture");
  assert.deepEqual([sourceEcriture("PAIE_CORRECTION").nom, sourceEcriture("PAIE_CORRECTION").corrigee], ["Correction, paie", true]);
  assert.equal(sourceEcriture("MANUEL").main, true);
  assert.equal(sourceEcriture("COPRO_PAIEMENT").nom, "Paiement");
});

test("un conseil par mois, chacun avec son lien", () => {
  assert.equal(CONSEILS_MOIS_COMPTA.length, 12);
  for (const c of CONSEILS_MOIS_COMPTA) {
    assert.ok(c.texte && c.href && c.lien);
  }
});

test("fournisseur : achats par année, la plus récente d'abord", () => {
  const annees = achatsParAnnee([
    { dateFacture: "2026-03-10T12:00:00Z", montant: 100 },
    { dateFacture: "2025-12-31T12:00:00Z", montant: 40 },
    { dateFacture: "2026-11-02T12:00:00Z", montant: 250.5 },
    { dateFacture: "2026-01-01T12:00:00Z", montant: 9.5 },
  ]);
  assert.deepEqual(annees, [{ annee: "2026", nb: 3, total: 360 }, { annee: "2025", nb: 1, total: 40 }]);
});

test("fournisseur : phrase de l'en-tête", () => {
  assert.equal(t(phraseFournisseur({ soldeDu: 1200, nbImpayees: 3, enRetard: 450, nbEnRetard: 1, enRoute: 2 })), "1 200,00 $ à payer, dont 450,00 $ en retard (1 facture). 2 commandes en route.");
  assert.equal(t(phraseFournisseur({ soldeDu: 300, nbImpayees: 2 })), "300,00 $ à payer (2 factures), rien en retard.");
  assert.equal(t(phraseFournisseur({ achatsAnnee: 5400, enRoute: 1 })), "Compte à jour · 5 400,00 $ d'achats depuis le 1er janvier. 1 commande en route.");
});

// Fournisseurs : le 25 décembre 2026 est un vendredi férié, le 28 un lundi
const FOURN = new Date("2026-12-25T15:00:00Z");
const fourn = (nom, plus = {}) => ({ id: nom, nom, numero: "FOUR-0001", actif: true, genre: "PIECES", ville: "Laval", annee: 0, avant: 0, dernier: null, delai: null, commander: [], brouillons: [], route: [], payer: [], ...plus });
const pieceAcheter = (reste, qte, cout) => ({ id: "p", nom: "Filtre", numero: "F-1", reste, qte, cout });
const enRoute = (numero, le, delai, lignes = [{ nom: "Pneu", numero: "PN", reste: 4, cout: 100 }]) => ({ id: numero, numero, le: `${le}T15:00:00Z`, lignes, ...suiviLivraison(le, delai, "2026-12-25") });
const due = (montant, dateEcheance) => ({ id: `d${montant}`, description: "F-1", montant, dateFacture: "2026-12-01T12:00:00Z", dateEcheance: dateEcheance && `${dateEcheance}T12:00:00Z` });

test("fournisseur : ses camions au bandeau, une livraison ou son compte", () => {
  const c = camionLivraison(enRoute("CMD-1", "2026-12-01", 3), "NAPA", "2026-12-25");
  assert.deepEqual([c.genre, c.entete, c.numero, c.nom], ["camion tard", "CMD-1", "4 pièces", "NAPA"]);
  const doit = fourn("Uni", { payer: [due(100, "2026-12-01"), due(40, "2027-01-10")], annee: 900 });
  assert.deepEqual(camionCompte(doit, "RETARD", FOURN).pied.map(t), ["100 $", "en retard"]);
  assert.deepEqual(camionCompte(doit, "PAYER", FOURN).pied.map(t), ["140 $", "à payer"]);
  assert.deepEqual(camionCompte(doit, "JOUR", FOURN).pied.map(t), ["900 $", "achetés en 2026"]);
});

test("fournisseurs : une carte par chose à faire, le plus pressant d'abord", () => {
  const tout = fourn("Tout", { commander: [pieceAcheter(2, 3, 10)], route: [enRoute("CMD-1", "2026-12-23", 3)], payer: [due(100, "2027-01-10")] });
  const vide = fourn("Épuisée", { commander: [pieceAcheter(0, 1, 5)] });
  const brouillon = fourn("Brouillon", { brouillons: [{ id: "b", numero: "CMD-9", total: 400 }] });
  const tard = fourn("Retard", { payer: [due(50, "2026-12-15"), due(20, "2027-01-30")] });
  const calme = fourn("Calme", { annee: 900 }), petit = fourn("Petit", { annee: 10 }), ferme = fourn("Fermé", { actif: false });
  const tous = [petit, tout, ferme, calme, brouillon, tard, vide];
  const dans = (etat, stock = true) => fournisseursEtat(tous, etat, stock, FOURN).map((f) => f.nom);
  assert.deepEqual(etatsDe(tout, true, FOURN), ["COMMANDER", "ROUTE", "PAYER"]);
  assert.deepEqual(dans("COMMANDER"), ["Épuisée", "Brouillon", "Tout"]);
  assert.deepEqual(dans("PAYER"), ["Retard", "Tout"]);
  assert.deepEqual(dans("JOUR"), ["Calme", "Petit"]); // un désactivé sans rien à faire n'y est pas
  assert.deepEqual(etatsDe(fourn("Fermé", { actif: false, payer: [due(5, null)] }), true, FOURN), ["PAYER"]); // mais on lui doit encore
  assert.equal(premierFournisseur(tous, true, FOURN).fournisseur, vide);
  assert.equal(premierFournisseur([], true, FOURN), null);
  // Sans Inventaire : en retard, à payer, à jour — jamais deux fois le même
  assert.deepEqual([dans("RETARD", false), dans("PAYER", false)], [["Retard"], ["Tout"]]);
  assert.deepEqual(premiersFournisseurs(tous, FOURN).map((x) => x.fournisseur.nom).slice(0, 2), ["Retard", "Tout"]);
  assert.deepEqual([valeurEtat(tout, "COMMANDER"), valeurEtat(tout, "ROUTE"), valeurEtat(tard, "PAYER"), valeurEtat(tard, "RETARD"), valeurEtat(calme, "JOUR")], [30, 400, 70, 70, 900]);
});

test("fournisseurs : délai habituel en jours ouvrables, férié et fin de semaine exclus", () => {
  assert.equal(joursOuvrablesEntre("2026-12-24", "2026-12-28"), 1); // Noël, samedi, dimanche
  assert.equal(joursOuvrablesEntre("2026-12-28", "2026-12-24"), 0);
  assert.equal(ajouterJoursOuvrables("2026-12-23", 2), "2026-12-28");
  assert.equal(ajouterJoursOuvrables("2026-12-31", 1), "2027-01-04"); // le jour de l'An, d'une année à l'autre
  const livre = (envoyee, recue) => ({ envoyee, recue });
  assert.equal(delaiHabituel([livre("2026-12-01", "2026-12-03")]), null); // une seule fois : pas une habitude
  assert.equal(delaiHabituel([livre("2026-12-01", "2026-12-03"), livre("2026-11-02", "2026-11-04"), livre("2026-10-01", "2026-10-30")]), 2); // une longue attente ne change pas l'habitude
  assert.equal(delaiHabituel([livre("2026-12-01", "2026-12-01"), livre("2026-12-02", "2026-12-02")]), 1);
});

test("fournisseurs : une livraison en retard, attendue ou sans délai connu", () => {
  const tard = enRoute("CMD-1", "2026-12-17", 2), bientot = enRoute("CMD-2", "2026-12-23", 2), inconnue = enRoute("CMD-3", "2026-12-23", null), vieille = enRoute("CMD-4", "2026-11-02", null);
  const porte = (...x) => { const { pied, tard: rouge } = porteCamion(...x); return { pied: pied.map(t), tard: rouge }; };
  assert.deepEqual([tard.attendue, tard.retard, bientot.attendue, bientot.retard], ["2026-12-21", 3, "2026-12-28", 0]);
  assert.deepEqual(porte(tard, "2026-12-25"), { pied: ["En retard", "attendue le 21 déc."], tard: true });
  assert.deepEqual(porte(bientot, "2026-12-25"), { pied: ["Lundi 28", "attendue"], tard: false });
  assert.deepEqual(porte(inconnue, "2026-12-25"), { pied: ["23 déc.", "envoyée le"], tard: false });
  assert.equal(porte(vieille, "2026-12-25").pied[0], "À relancer");
  assert.deepEqual(["2026-12-25", "2026-12-26", "2027-01-11"].map((j) => t(quandAttendue(j, "2026-12-25"))), ["Aujourd'hui", "Demain", "11 janv."]);
  assert.deepEqual([texteLivraison(tard, "2026-12-25").texte, texteLivraison(bientot, "2026-12-25").texte], ["3 jours de plus que d'habitude", "Attendue lundi 28"]);
  assert.deepEqual([jaugeLivraison(tard, 2), jaugeLivraison(bientot, 2), jaugeLivraison(inconnue, null)], [{ part: 100, limite: 40 }, { part: 50, limite: null }, null]);
  const liste = [fourn("A", { route: [bientot] }), fourn("B", { route: [inconnue, tard] })];
  assert.deepEqual(livraisons(liste).map((c) => c.numero), ["CMD-1", "CMD-2", "CMD-3"]);
});

test("fournisseurs : textes des cartes et phrase du bandeau", () => {
  const carte = (f, etat) => { const { sous, gauche, droite } = carteFournisseur(f, etat, FOURN); return t([sous, gauche, droite].join(" | ")); };
  assert.equal(carte(fourn("A", { commander: [pieceAcheter(0, 2, 10), pieceAcheter(1, 1, 5)] }), "COMMANDER"), "2 pièces | 1 épuisée | 25 $");
  assert.equal(carte(fourn("A", { brouillons: [{ id: "b", numero: "CMD-9", total: 400 }] }), "COMMANDER"), "CMD-9 | à envoyer | 400 $");
  assert.equal(carte(fourn("A", { route: [enRoute("CMD-1", "2026-12-17", 2)] }), "ROUTE"), "CMD-1 | 4 pièces | En retard");
  assert.equal(carte(fourn("A", { payer: [due(50, "2026-12-15")] }), "PAYER"), "1 facture | 10 j de retard | 50 $");
  assert.equal(carte(fourn("A", { payer: [due(50, null)] }), "PAYER"), "1 facture | sans échéance | 50 $");
  assert.equal(carte(fourn("A"), "JOUR"), "Laval | aucun achat | ");
  const route = [enRoute("CMD-1", "2026-12-17", 2), enRoute("CMD-2", "2026-12-23", 2)];
  assert.equal(phraseFournisseurs([], true, FOURN), "Aucun fournisseur encore : ajoute le premier.");
  assert.equal(phraseFournisseurs([fourn("A", { route, payer: [due(50, "2026-12-15")] })], true, FOURN), "2 livraisons attendues, dont 1 en retard. A : à payer sans tarder.");
  assert.equal(t(phraseFournisseurs([fourn("A", { payer: [due(50, "2027-01-15")] }), fourn("B")], false, FOURN)), "2 fournisseurs. 50 $ à payer, rien en retard.");
  assert.equal(phraseFournisseurs([fourn("A")], true, FOURN), "Aucune livraison attendue. Rien à payer.");
  assert.deepEqual([comparaisonAnnee(112, 100).texte, comparaisonAnnee(90, 100).signe, comparaisonAnnee(5, 0)], ["12 % de plus", "− 10 %", null]);
  assert.deepEqual([partAchats(120, 1000), partAchats(1, 1000), partAchats(0, 1000)], ["12 %", "moins de 1 %", null]);
  assert.deepEqual(genresFournisseurs([fourn("A", { genre: "SERVICES" }), fourn("B", { genre: "SERVICES" }), fourn("C", { genre: "PNEUS" }), fourn("D", { genre: "AUCUN" })]).map((g) => [g.nom, g.n]), [["Pneus", 1], ["Services et frais", 2], ["Sans facture", 1]]);
  assert.equal(couleurFournisseur("abc"), couleurFournisseur("abc"));
});

// ---------- Paie (lib/paieVisuel.js) ----------
{
  const tt = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const LE = "2027-01-12";
  const gens = { marc: { id: "marc", nom: "Marc Dufour", typeRemuneration: "HORAIRE" }, luc: { id: "luc", nom: "Luc Bergeron", typeRemuneration: "HORAIRE" }, nat: { id: "nat", nom: "Nathalie Roy", typeRemuneration: "SALAIRE" } };
  const paie = (qui, plus = {}) => ({
    id: `p-${qui}`, employe: gens[qui], statut: "BROUILLON", typePaie: "REGULIERE", soucis: [], remarques: [], heuresTravaillees: 80, heuresSupplementaires: 0, indemniteFeries: 0, boni: 0,
    salaireBrut: 2000, salaireNet: 1500, impotFederal: 150, impotQuebec: 180, rrqEmploye: 110, rrq2Employe: 0, rqapEmploye: 10, aeEmploye: 25, retenuesDeductibles: 0, retenuesApresImpot: 25,
    rrqEmployeur: 110, rrq2Employeur: 0, rqapEmployeur: 14, aeEmployeur: 35, fssEmployeur: 33, cnesstEmployeur: 40, cntEmployeur: 1.2, vacancesAccumulees: 80, ...plus,
  });
  const lot = (paies, plus = {}) => ({ statut: "BROUILLON", versement: "2027-01-14", vacances: false, paies, ...plus });
  const p = (l, plus = {}) => tt(phrasePaie(l, { aujourdhui: LE, employes: 3, ...plus }));

  test("paie : des heures changées après la paie la remettent à revoir", () => {
    const ecart = { paieId: "p-marc", lotId: "a", nom: "Marc Dufour", debut: "2026-12-27", fin: "2027-01-09", paye: 87, maintenant: 85.5 };
    const marc = paie("marc", { statut: "VERSEE", modePaiement: "VIREMENT", ecart }), luc = paie("luc", { statut: "VERSEE", modePaiement: "VIREMENT" });
    assert.deepEqual([etatPaie(marc), etatPaie(luc)], ["REVOIR", "PAYEE"]);
    assert.equal(etatPaie({ ...marc, statut: "CORRIGEE" }), "CORRIGEE");
    const l = lot([luc, marc], { statut: "COMPTABILISEE" });
    assert.match(p(l), /une feuille de temps a changé depuis : Marc\./);
    assert.match(tt(lignePaie(l, { aujourdhui: LE, employes: 3 })[1]), /1 paie à revoir/);
    const autre = { ...ecart, lotId: "b", paieId: "p-luc", nom: "Luc Bergeron", debut: "2026-12-13", fin: "2026-12-26" };
    const lignes = ecartsEnClair([autre, ecart], "a");
    assert.deepEqual(lignes.map((x) => x.paieId), ["p-marc", "p-luc"]); // celle affichée d'abord
    assert.equal(tt(lignes[0].texte), "Les heures de Marc ont changé depuis : 1 h 30 de moins que sa paie.");
    assert.match(tt(lignes[1].texte), /^Paie du .* : les heures de Luc/);
    assert.deepEqual(ecartsEnClair([], "a"), []);
  });

  test("paie : où va le salaire — les parts font le brut, l'employeur paie en plus", () => {
    const x = paie("marc"), parts = partsSalaire(x);
    assert.deepEqual(parts.map((y) => [y.cle, y.montant]), [["net", 1500], ["impots", 330], ["cotisations", 145], ["autres", 25]]);
    assert.equal(parts.reduce((s, y) => s + y.montant, 0), x.salaireBrut);
    assert.equal(retenues(x), 500);
    assert.equal(partEmployeur(x), 233.2);
    assert.deepEqual(partsSalaire(paie("marc", { retenuesApresImpot: 0 })).map((y) => y.cle), ["net", "impots", "cotisations"]);
    // Une paie annulée ne compte plus dans le total
    const total = totaliserPaies([x, paie("luc", { statut: "CORRIGEE" }), paie("nat")]);
    assert.deepEqual([total.salaireBrut, total.salaireNet, partEmployeur(total)], [4000, 3000, 466.4]);
  });
  test("paie : les heures payées comptent le congé férié ; un nombre s'écrit de plusieurs façons", () => {
    assert.equal(heuresPayees(paie("marc", { heuresTravaillees: 72, heuresSupplementaires: 2, indemniteFeries: 200, salaireBrut: 2000 + 0, employe: { ...gens.marc, tauxHoraireEmploye: 24 } })) > 74, true);
    assert.equal(heuresPayees(paie("marc", { heuresTravaillees: 72, heuresSupplementaires: 2.5 })), 74.5);
    assert.deepEqual(["78 h 30", "78:30", "78,5", "78.5", ""].map((x) => lireNombre(x, { heures: true })), [78.5, 78.5, 78.5, 78.5, 0]);
    assert.deepEqual(["1 250,50 $", "abc", "-5", "78 h 75"].map((x) => lireNombre(x, { heures: true })), [1250.5, null, null, null]);
    assert.equal(lireNombre("78 h 30"), null); // un montant n'a pas d'heures
    assert.equal(ecrireNombre(32.5), "32,5");
  });
  test("paie : ce qui est à régler passe d'abord", () => {
    const taux = paie("marc", { soucis: [{ code: "TAUX", taux: 28 }] }), negatif = paie("luc", { salaireNet: -10, soucis: [{ code: "NET_NEGATIF", bloquant: true }] }), prete = paie("nat");
    assert.deepEqual([taux, negatif, prete, paie("nat", { statut: "VERSEE" }), paie("nat", { statut: "VERSEE", modePaiement: "VIREMENT" }), paie("nat", { statut: "CORRIGEE" })].map(etatPaie), ["VERIFIER", "CORRIGER", "PRETE", "NOTER", "PAYEE", "CORRIGEE"]);
    assert.deepEqual(ordonnerPaies([prete, taux, negatif]).map((x) => x.employe.id), ["luc", "marc", "nat"]);
    assert.deepEqual([etatLot(null), etatLot(lot([prete])), etatLot(lot([prete, taux])), etatLot(lot([prete, taux, negatif])), etatLot(lot([prete], { statut: "COMPTABILISEE" }))].map((x) => x.libelle), ["À calculer", "Prête à traiter", "À vérifier", "À corriger", "Traitée"]);
  });
  test("paie : la boîte « Traiter » reprend la vérification, avec les noms", () => {
    const taux = paie("marc", { soucis: [{ code: "TAUX", taux: 28 }] }), checklist = { pret: true, blocages: [{ cle: "sans_remuneration", ok: true }, { cle: "salaire_net_negatif", ok: true }], informatifs: [{ cle: "jours_feries", label: "Jour férié dans la période : Jour de l'An", valeur: "" }, { cle: "ecart_important", ids: ["p-luc"] }] };
    const points = pointsAvantTraiter(checklist, [taux, paie("luc")]);
    assert.deepEqual(points.map((x) => [x.ok, x.titre]), [[true, "Tout le monde a une rémunération"], [true, "Aucun salaire net sous zéro"], [false, "1 paie à vérifier"], [false, "Un net bien différent de la dernière fois"], [false, "Jour férié dans la période : Jour de l'An"]].map(([ok, x]) => [ok, x]));
    assert.equal(points[2].texte, "Marc : pas de taux horaire dans sa fiche.");
    assert.equal(points[3].texte, "Luc.");
  });
  test("paie : la période qui suit garde le même rythme", () => {
    const suit = (debut, fin) => Object.values(periodeSuivante({ debut, fin })).join(" ");
    assert.equal(suit("2026-12-13", "2026-12-26"), "2026-12-27 2027-01-09");
    assert.equal(suit("2026-12-20", "2026-12-26"), "2026-12-27 2027-01-02");
    assert.equal(suit("2027-01-01", "2027-01-15"), "2027-01-16 2027-01-31");
    assert.equal(suit("2027-01-16", "2027-01-31"), "2027-02-01 2027-02-15");
    assert.equal(suit("2027-01-01", "2027-01-31"), "2027-02-01 2027-02-28");
    const lots = [{ debut: "2026-12-13", fin: "2026-12-26", versement: "2026-12-31" }, { debut: "2026-12-21", fin: "2027-01-02", versement: "2026-12-22", vacances: true }];
    assert.deepEqual(prochainePeriode(lots, { aujourdhui: LE }), { debut: "2026-12-27", fin: "2027-01-09", versement: "2027-01-14", terminee: true });
    assert.equal(prochainePeriode(lots, { aujourdhui: "2027-01-05" }).terminee, false);
    assert.equal(prochainePeriode(lots, { aujourdhui: "2027-01-20" }).versement, "2027-01-20"); // en retard : aujourd'hui
    assert.deepEqual(prochainePeriode([], { aujourdhui: LE }), { debut: "2026-12-27", fin: "2027-01-09", versement: LE, terminee: true });
    assert.equal(prochainePeriode(lots, { aujourdhui: LE, approuvee: { debut: "2026-12-27", fin: "2027-01-02" } }).fin, "2027-01-02");
    assert.deepEqual([periodeValide("2027-01-10", "2027-01-09"), periodeValide("2027-02-30", "2027-03-01"), periodeValide("2027-01-09", "2027-01-09")], [false, false, true]);
  });
  test("paie : qui est coché au départ, et pourquoi", () => {
    const l = { salaire: false, heures: 40, solde: 0, tauxGlobal: false, approuvee: true };
    assert.deepEqual([l, { ...l, heures: 0 }, { ...l, salaire: true, heures: 0 }, { ...l, deja: "PAIE-012" }, { ...l, erreur: "x" }].map((x) => cocheeDepart(x, false)), [true, false, true, false, false]);
    assert.deepEqual([cocheeDepart(l, true), cocheeDepart({ ...l, solde: 500 }, true)], [false, true]);
    assert.deepEqual([etatPreparation(l, { quarts: true }), etatPreparation({ ...l, approuvee: false }, { quarts: true }), etatPreparation({ ...l, deja: "PAIE-012" }), etatPreparation({ ...l, tauxGlobal: true })].map((x) => x.texte), ["Feuille approuvée", "Feuille à approuver", "Déjà dans PAIE-012", "Pas de taux dans sa fiche"]);
  });
  test("paie : l'année de chacun, le plus gros salaire d'abord", () => {
    const an = anneeParEmploye([paie("luc", { id: "a" }), paie("marc", { id: "b", salaireBrut: 2500 }), paie("luc", { id: "c", salaireBrut: 700, vacances: true })]);
    assert.deepEqual(an.map((a) => [a.employe.id, a.nb, a.salaireBrut, a.vacancesVersees]), [["luc", 2, 2700, 700], ["marc", 1, 2500, 0]]);
  });
  test("paie : la phrase de l'en-tête suit la paie, du calcul aux talons", () => {
    const prep = { debut: "2026-12-27", fin: "2027-01-09", versement: "2027-01-14", heures: 503.2, personnes: 8, quarts: true, approuvee: true, solde: 0, vacances: false };
    assert.equal(p(null, { preparation: prep }), "Feuilles de temps approuvées : 503 h 12 à payer. Versement jeudi 14 janvier.");
    assert.equal(p(null, { preparation: { ...prep, fin: "2027-01-23" } }), "Période en cours jusqu'au 23 janv. : 503 h 12 pour l'instant.");
    assert.equal(p(null, { preparation: { ...prep, vacances: true, solde: 1200, personnes: 1, versement: LE } }), "Vacances accumulées : 1 200,00 $, à 1 personne. Versement aujourd'hui.");
    assert.equal(p(null, { employes: 0 }), "Aucun employé actif : ajoute le premier pour calculer sa paie.");
    const taux = paie("marc", { soucis: [{ code: "TAUX", taux: 28 }] });
    assert.equal(p(lot([taux, paie("luc")])), "À verser jeudi 14 janvier, à 2 personnes. Une paie est à vérifier avant : Marc.");
    assert.equal(p(lot([paie("luc")], { versement: "2027-01-13" })), "À verser demain, à 1 personne. Tout est prêt.");
    const versee = (qui, mode) => paie(qui, { statut: "VERSEE", modePaiement: mode });
    assert.equal(p(lot([versee("luc", "VIREMENT"), versee("nat", null)], { statut: "COMPTABILISEE" })), "Paie traitée, 2 talons prêts à imprimer. Il reste un paiement à noter : Nathalie.");
    assert.equal(p(lot([])), "Cette paie est vide. Ajoute quelqu'un, ou supprime-la.");
    const ligne = (l, plus = {}) => tt(lignePaie(l, { aujourdhui: LE, ...plus }).slice(0, 2).join(" "));
    assert.equal(ligne(lot([taux, paie("luc")])), "3 000 $ à verser, 1 paie à vérifier");
    assert.equal(ligne(lot([versee("luc", "CHEQUE")], { statut: "COMPTABILISEE" })), "1 500 $ versés à 1 personne");
    assert.equal(ligne(null, { preparation: { ...prep, fin: "2027-01-23" } }), "503 h 12 pour l'instant, période en cours");
  });
}

// ---------- Comptes à payer (lib/comptesAPayerVisuel.js) ----------
{
  const tt = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const maintenant = new Date("2026-11-30T17:00:00Z"); // lundi 30 novembre, midi au Québec
  const le = (jours) => new Date(new Date("2026-11-30T17:00:00Z").getTime() + jours * 86400000).toISOString();
  const dep = (id, o) => ({ id, statut: "IMPAYEE", montant: 100, dateFacture: le(-20), dateEcheance: le(10), fournisseurId: "f1", fournisseur: { nom: "Pièces Rive-Sud" }, description: `Facture ${id}`, ...o });
  const liste = [
    dep("a", { dateEcheance: le(-5), montant: 500 }), // en retard
    dep("b", { dateEcheance: le(0), montant: 200, fournisseurId: "f2", fournisseur: { nom: "Huiles Pro" } }), // due aujourd'hui
    dep("c", { dateEcheance: le(6), montant: 300 }),
    dep("d", { dateEcheance: le(20), montant: 400, fournisseurId: "f2", fournisseur: { nom: "Huiles Pro" } }),
    dep("e", { dateEcheance: le(45), montant: 50 }),
    dep("f", { dateEcheance: null, montant: 25, fournisseurId: "f3", fournisseur: { nom: "Bureau Plus" } }), // sans échéance
    dep("g", { statut: "PAYEE", montant: 80, datePaiement: le(-2) }),
    dep("h", { statut: "PAYEE", montant: 120, datePaiement: le(-1) }),
  ];

  test("comptes à payer : prochaine échéance au calendrier du bandeau", () => {
    // ni les échues, ni les payées, ni celles sans échéance
    assert.equal(prochaineEcheance(liste, maintenant).id, "b"); // due aujourd'hui
    assert.equal(prochaineEcheance([dep("z", { dateEcheance: le(-1), montant: 10 }), dep("y", { dateEcheance: null, montant: 10 }), dep("x", { statut: "PAYEE", dateEcheance: le(3), montant: 10 })], maintenant), null);
  });

  test("comptes à payer : tranches d'échéance", () => {
    assert.deepEqual([-3, 0, 7, 8, 30, 31, null].map(trancheJours), ["RETARD", "SEMAINE", "SEMAINE", "MOIS", "MOIS", "PLUS_TARD", "PLUS_TARD"]);
    assert.equal(joursAvant(le(-5), maintenant), -5);
    assert.equal(joursAvant(null, maintenant), null);
    assert.deepEqual(liste.map((d) => trancheDepense(d, maintenant)), ["RETARD", "SEMAINE", "SEMAINE", "MOIS", "PLUS_TARD", "PLUS_TARD", null, null]);
  });

  test("comptes à payer : l'échéance écrite sur l'enveloppe, la carte, la liste et l'aperçu", () => {
    const [a, b, c, d, e, f, g] = liste, demain = dep("i", { dateEcheance: le(1) });
    assert.deepEqual([a, b, c, d, f].map((x) => tt(texteEcheance(x, maintenant))), ["Retard · 5 j", "Due aujourd'hui", "Due dans 6 j", "Due le 20 déc.", "Sans échéance"]);
    assert.deepEqual([a, b, demain, c, d, f].map((x) => tt(quandDue(x, maintenant).texte)), ["depuis 5 jours", "aujourd'hui", "demain", "dans 6 jours", "le 20 déc.", "sans échéance"]);
    assert.deepEqual([a, c, e].map((x) => quandDue(x, maintenant).alerte), ["danger", "attention", null]);
    assert.deepEqual([a, b, demain, d, f].map((x) => resteCourt(x, maintenant)), ["5 j de retard", "Aujourd'hui", "Demain", "Dans 20 jours", "Sans échéance"]);
    assert.deepEqual([a, demain, c, d, f, g].map((x) => tt(etatDepense(x, maintenant).texte)), ["5 jours de retard", "Due demain", "Dans 6 jours", "Due le 20 déc.", "Sans échéance", "Payée"]);
    assert.deepEqual([a, demain, d, f].map((x) => tt(texteDelai(x, maintenant))), ["Due le 25 nov., 5 jours de retard", "Due le 1er déc., demain", "Due le 20 déc., dans 20 jours", "Sans échéance"]);
    assert.equal(tt(texteDelai(dep("j", { statut: "PAYEE", dateEcheance: le(-9), datePaiement: le(-8) }), maintenant)), "Payée le 22 nov., 1 jour en retard");
    assert.equal(tt(texteDelai(g, maintenant)), "Payée le 28 nov."); // payée d'avance
  });

  test("comptes à payer : barre du temps, de la facture à l'échéance", () => {
    assert.deepEqual(delaiPaiement(dep("k", { dateFacture: le(-15), dateEcheance: le(15) }), maintenant), { part: 50, limite: null, ecart: -15 });
    assert.deepEqual(delaiPaiement(dep("l", { dateFacture: le(-40), dateEcheance: le(-10) }), maintenant), { part: 100, limite: 75, ecart: 10 });
    assert.deepEqual(delaiPaiement(dep("m", { dateFacture: le(0), dateEcheance: le(0) }), maintenant), { part: 4, limite: null, ecart: 0 }); // due à la réception
    assert.equal(delaiPaiement(dep("n", { statut: "PAYEE", dateEcheance: le(10), datePaiement: le(-2) }), maintenant).part, 100);
    assert.equal(delaiPaiement(liste[5], maintenant), null);
  });

  const impayees = liste.filter((d) => d.statut === "IMPAYEE");
  test("comptes à payer : groupes de la liste et soldes par fournisseur", () => {
    assert.deepEqual(groupesDepenses([...impayees].reverse(), maintenant).map((g) => [g.cle, g.elements.map((d) => d.id), g.total]),
      [["RETARD", ["a"], 500], ["SEMAINE", ["b", "c"], 500], ["MOIS", ["d"], 400], ["PLUS_TARD", ["e", "f"], 75]]);
    assert.deepEqual(soldesParFournisseur(liste, maintenant).map((f) => [f.nom, f.total, f.nombre, f.enRetard, f.nbEnRetard]),
      [["Pièces Rive-Sud", 850, 3, 500, 1], ["Huiles Pro", 600, 2, 0, 0], ["Bureau Plus", 25, 1, 0, 0]]);
  });

  test("comptes à payer : chiffres et phrase de l'en-tête", () => {
    const r = resumeComptesAPayer(impayees, maintenant);
    assert.deepEqual([r.n, r.total], [6, 1475]);
    assert.deepEqual(Object.values(r.tranches).map((x) => [x.n, x.total]), [[1, 500], [2, 500], [1, 400], [2, 75]]);
    const phrase = (l, o) => tt(phraseComptesAPayer(l, { maintenant, ...o }));
    assert.equal(phrase(impayees), "1 facture en retard, 500 $ : Pièces Rive-Sud. 500 $ de plus d'ici 7 jours.");
    assert.equal(phrase(impayees.slice(1)), "Rien en retard. 500 $ à payer d'ici 7 jours : Huiles Pro et Pièces Rive-Sud.");
    assert.equal(phrase(impayees.slice(3)), "Rien en retard ni à payer d'ici 7 jours. Ensuite : Huiles Pro, 400 $, le 20 déc.");
    assert.equal(phrase([liste[5]]), "Rien en retard ni à payer d'ici 7 jours. 1 facture sans échéance.");
    assert.equal(phrase([]), "Rien à payer : tous les fournisseurs sont à jour.");
    assert.equal(phrase([], { aucune: true }), "Aucune dépense encore : ajoute la première facture d'un fournisseur.");
  });

  const fichier = (nom, type, octets) => new File([octets], nom, { type });
  const photo = await sharp({ create: { width: 3000, height: 4000, channels: 3, background: "#ffffff" } }).jpeg().toBuffer();
  const reduite = await preparerFichierDepense(fichier("facture.jpg", "image/jpeg", photo));
  const pdf = await preparerFichierDepense(fichier("Facture 12.pdf", "application/octet-stream", "%PDF-1.4 essai"));
  const { erreur: refuse } = await preparerFichierDepense(fichier("faux.pdf", "application/pdf", "du texte"));
  const taille = await sharp(reduite.donnees).metadata();
  test("comptes à payer : la photo de la facture est réduite, le PDF gardé tel quel", () => {
    assert.deepEqual([reduite.typeMime, taille.width, taille.height, reduite.taille === reduite.donnees.length], ["image/jpeg", 1500, 2000, true]);
    assert.deepEqual([pdf.nom, pdf.typeMime, pdf.donnees.toString()], ["Facture 12.pdf", "application/pdf", "%PDF-1.4 essai"]);
    assert.equal(refuse, "Ce fichier n'est ni une photo ni un PDF : faux.pdf.");
  });
  // Un logo bleu de 900 × 300 au milieu d'une grande page blanche
  const bleu = await sharp({ create: { width: 900, height: 300, channels: 3, background: "#1a4fa0" } }).png().toBuffer();
  const page = await sharp({ create: { width: 1600, height: 1600, channels: 3, background: "#ffffff" } }).composite([{ input: bleu }]).png().toBuffer();
  const logo = await preparerLogo(fichier("logo.png", "image/png", page));
  const uni = await preparerLogo(fichier("logo.jpg", "image/jpeg", photo));
  const svg = await preparerLogo(fichier("logo.svg", "image/svg+xml", '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'));
  const [logoLu, uniLu, vide] = [await sharp(logo.donnees).metadata(), await sharp(uni.donnees).metadata(), await preparerLogo(null)];
  test("fournisseurs : son logo est rogné, réduit en WebP, et un SVG est refusé", () => {
    assert.equal(logoLu.format, "webp");
    assert.ok(logoLu.width === 400 && Math.abs(logoLu.height - 133) <= 2, `${logoLu.width} × ${logoLu.height}`);
    assert.ok(uniLu.width <= 400 && uniLu.height <= 400);
    assert.match(svg.erreur, /ne se lit pas/);
    assert.equal(vide.erreur, "Aucune image reçue.");
  });
}

{
  const lues = [
    { ligne: 2, numero: "LF-3973", description: "Filtre à huile", coutant: "7,80 $", prixSuggere: "15.99", codeBarre: "0 12345 67890 5", marque: "Fleetguard" },
    { ligne: 3, numero: "BP 1102", description: "Plaquettes avant", coutant: "$42.50", prixSuggere: "", codeBarre: "", marque: "" },
    { ligne: 4, numero: "", description: "Ligne sans numéro", coutant: "3", prixSuggere: "", codeBarre: "", marque: "" },
    { ligne: 5, numero: "AB-9", description: "Ancien prix", coutant: "-2", prixSuggere: "", codeBarre: "", marque: "" },
    { ligne: 6, numero: "lf3973", description: "Filtre à huile (2e ligne)", coutant: "8,10", prixSuggere: "15,99", codeBarre: "", marque: "" },
    { ligne: 7, numero: "PROP-20", description: "", coutant: "1 234,56", prixSuggere: "N/D", codeBarre: "", marque: "" },
  ];

  test("liste de prix : lecture des lignes", () => {
    assert.equal(versNombre("1 234,56 $"), 1234.56);
    assert.equal(versNombre("$1,234.56"), 1234.56);
    assert.equal(versNombre("N/D"), null);
    assert.equal(cleNumero("lf-3973"), "LF3973");
    const { articles, ignores, doublons } = lireArticles(lues);
    assert.deepEqual(articles.map((a) => [a.numero, a.coutant, a.prixSuggere]), [["lf3973", 8.1, 15.99], ["BP 1102", 42.5, null], ["PROP-20", 1234.56, null]]);
    assert.equal(doublons, 1); // LF-3973 et lf3973 : la dernière ligne gagne
    assert.deepEqual(ignores, [{ ligne: 4, raison: "sans numéro" }, { ligne: 5, raison: "coûtant négatif" }]);
    assert.equal(articles[2].description, "PROP-20"); // sans description : le numéro
    assert.equal(lireArticles([lues[0]]).articles[0].codeBarre, "012345678905");
    assert.equal(lireArticles([{ ...lues[0], codeBarre: "12345678905" }]).articles[0].codeBarre, "012345678905"); // zéro mangé par Excel
  });

  test("liste de prix : ce qui change d'une liste à l'autre", () => {
    const { articles } = lireArticles(lues);
    const anciens = [
      { numeroCle: "LF3973", numero: "LF-3973", description: "Filtre", coutant: 7.5 },
      { numeroCle: "BP1102", numero: "BP1102", description: "Plaquettes", coutant: 45 },
      { numeroCle: "OLD1", numero: "OLD-1", description: "Discontinué", coutant: 9 },
    ];
    const c = comparerCatalogue(articles, anciens);
    assert.equal(c.nouveaux, 1); // PROP-20
    assert.deepEqual(c.hausses, [{ numero: "lf3973", description: "Filtre à huile (2e ligne)", avant: 7.5, apres: 8.1, ecart: 8 }]);
    assert.deepEqual(c.baisses.map((b) => [b.numero, b.ecart]), [["BP 1102", -5.6]]);
    assert.deepEqual(c.retires, [{ numero: "OLD-1", description: "Discontinué" }]);
  });

  test("liste de prix : pièces de l'inventaire touchées et prix de vente", () => {
    const { articles } = lireArticles(lues);
    const pieces = [
      { id: "p1", nom: "Filtre", numero: "INT-1", autresNumeros: [], codeBarre: null, lien: { id: "l1", numeroFournisseur: "LF 3973", coutant: 7.5 } }, // par son numéro chez le fournisseur
      { id: "p2", nom: "Plaquettes", numero: "BP1102", autresNumeros: [], codeBarre: null, lien: null }, // par son numéro : nouveau lien
      { id: "p3", nom: "Autre", numero: "ZZZ", autresNumeros: ["prop20"], codeBarre: null, lien: { id: "l3", numeroFournisseur: null, coutant: 1234.56 } }, // même coûtant : rien
      { id: "p4", nom: "Inconnue", numero: "XYZ", autresNumeros: [], codeBarre: null, lien: null },
    ];
    assert.deepEqual(piecesTouchees(articles, pieces).map((p) => [p.pieceId, p.avant, p.apres, p.nouveauLien]), [["p1", 7.5, 8.1, false], ["p2", null, 42.5, true]]);
    assert.equal(prixVenteArticle({ coutant: 8.1, prixSuggere: 15.99 }, 40), 15.99);
    assert.equal(prixVenteArticle({ coutant: 6, prixSuggere: null }, 40), 10);
    assert.equal(prixVenteArticle({ coutant: 6, prixSuggere: null }, null), null);
    assert.deepEqual(filtreRecherche("lf-39"), { OR: [{ numeroCle: { contains: "LF39" } }, { AND: [{ description: { contains: "lf-39", mode: "insensitive" } }] }] });
    assert.deepEqual(filtreRecherche("filtre huile").OR[1], { AND: [{ description: { contains: "filtre", mode: "insensitive" } }, { description: { contains: "huile", mode: "insensitive" } }] });
  });
}

{
  const brut = {
    fournisseurs: [
      { partstechId: 4242, nom: "Dometic Canada", magasin: "Montréal", pieces: [{ numero: "DM-1", nom: "Pompe", qte: 2, cout: 85, detail: 149.99, consigne: 0 }, { numero: "", nom: "sans numéro", qte: 1, cout: 1 }] },
      { externeId: "napa", nom: "NAPA Pièces d'auto", magasin: "", pieces: [{ numero: "FO-2201", nom: "Filtre", qte: 0, cout: "8,60", detail: null, consigne: 5 }] },
      { externeId: "x", nom: "Vide", pieces: [] },
    ],
  };

  test("panier fournisseur : forme commune", () => {
    const n = normaliserPanier(brut);
    assert.equal(n.fournisseurs.length, 2); // le fournisseur sans pièce est écarté
    assert.equal(n.fournisseurs[0].externeId, "4242"); // ancien panier PartsTech : partstechId repris
    assert.deepEqual(n.fournisseurs[0].pieces.map((p) => p.numero), ["DM-1"]); // la pièce sans numéro est écartée
    assert.deepEqual(n.fournisseurs[1].pieces[0], { numero: "FO-2201", nom: "Filtre", qte: 1, cout: 8.6, liste: null, detail: null, consigne: 5 });
    assert.deepEqual(normaliserPanier(null), { fournisseurs: [] });
    assert.deepEqual(totalPanier(n.fournisseurs), { total: 178.6, pieces: 3 });
  });

  test("panier fournisseur : fournisseurs proposés et prix de vente", () => {
    const { fournisseurs: g } = normaliserPanier(brut);
    const appli = [{ id: "f1", nom: "Pièces VR Plus" }, { id: "f2", nom: "Dometic Canada" }, { id: "f9", nom: "NAPA pièces d’auto" }];
    // Association retenue, puis même nom (accents et apostrophes confondus)
    assert.deepEqual(associationsProposees(g, appli, { liens: [{ externeId: "4242", fournisseurId: "f2" }] }), ["f2", "f9"]);
    // Un seul fournisseur dans le panier : celui de la commande, s'il n'est lié à rien d'autre
    assert.deepEqual(associationsProposees([g[1]], appli, { commande: { fournisseurId: "f1" } }), ["f1"]);
    assert.deepEqual(associationsProposees([g[1]], appli, { commande: { fournisseurId: "f1" }, liens: [{ externeId: "autre", fournisseurId: "f1" }] }), ["f9"]);
    // Lien vers un fournisseur inactif (absent de la liste) : ignoré
    assert.deepEqual(associationsProposees([g[0]], [{ id: "f1", nom: "Autre" }], { liens: [{ externeId: "4242", fournisseurId: "f2" }] }), [""]);
    assert.deepEqual(prixVenteProposes(g, 40), { "0-0": "149.99", "1-0": "14.33" });
    assert.deepEqual(prixVenteProposes(g, null), { "0-0": "149.99", "1-0": "" });
  });
}

// ---------- Sauvegarde : octets en base64 (lib/sauvegardeOctets.js) ----------

test("sauvegarde : un champ d'octets s'écrit en base64 et se relit à l'identique", () => {
  const pdf = Buffer.from("%PDF-1.7\n\u00e9t\u00e9 \u00ff\u0000\u0001 fin");
  const ecrit = JSON.parse(JSON.stringify(encoderOctets(pdf)));
  assert.equal(ecrit.type, "Buffer");
  assert.equal(typeof ecrit.base64, "string");
  assert.ok(decoderOctets(ecrit).equals(pdf));
  // Une vue partielle d'un plus grand tampon : seulement ses octets
  const grand = Buffer.from("xxABCDyy");
  assert.ok(decoderOctets(encoderOctets(grand.subarray(2, 6))).equals(Buffer.from("ABCD")));
  assert.ok(decoderOctets(encoderOctets(new Uint8Array([1, 2, 3]))).equals(Buffer.from([1, 2, 3])));
});

test("sauvegarde : les anciennes sauvegardes (liste de chiffres) se relisent encore", () => {
  const ancien = JSON.parse(JSON.stringify(Buffer.from("relevé")));
  assert.ok(Array.isArray(ancien.data));
  assert.equal(decoderOctets(ancien).toString(), "relevé");
  // Ce qui n'est pas un champ d'octets n'est pas touché
  assert.equal(decoderOctets({ type: "Buffer" }), null);
  assert.equal(decoderOctets({ type: "Autre", data: [1] }), null);
  assert.equal(decoderOctets("texte"), null);
  assert.equal(decoderOctets(null), null);
  assert.equal(encoderOctets(null), null);
  assert.equal(encoderOctets("texte"), "texte");
});

test("sauvegarde : un PDF prend environ 1,33 fois sa taille au lieu de 3,5", () => {
  const pdf = Buffer.alloc(300000);
  for (let i = 0; i < pdf.length; i++) pdf[i] = (i * 7919) % 256;
  const avant = JSON.stringify(pdf).length / pdf.length;
  const apres = JSON.stringify(encoderOctets(pdf)).length / pdf.length;
  assert.ok(avant > 3, `ancien format : ${avant.toFixed(2)}`);
  assert.ok(apres < 1.4, `base64 : ${apres.toFixed(2)}`);
  // Sur place, seulement les champs nommés, valeurs vides laissées
  const lignes = [{ id: "a", pdf: Buffer.from("un"), titre: "x" }, { id: "b", pdf: null, titre: "y" }];
  encoderLignes(lignes, ["pdf"]);
  assert.deepEqual(lignes[0], { id: "a", pdf: { type: "Buffer", base64: Buffer.from("un").toString("base64") }, titre: "x" });
  assert.equal(lignes[1].pdf, null);
  assert.equal(encoderLignes(lignes, undefined), lignes);
});

// ---------- Budget et réel (lib/budgetCalculs.js) ----------

test("budget : les 12 mois d'un exercice, civil ou décalé", () => {
  const civil = moisExercice(2027, 1);
  assert.equal(civil[0].cle, "2027-01");
  assert.equal(civil[11].cle, "2027-12");
  const decale = moisExercice(2027, 4);
  assert.equal(decale[0].cle, "2027-04");
  assert.equal(decale[8].cle, "2027-12");
  assert.equal(decale[9].cle, "2028-01");
  assert.equal(decale[11].cle, "2028-03");
  assert.equal(nomExercice(2027, 1), "2027");
  assert.equal(nomExercice(2027, 4), "2027-2028");
});

test("budget : le mois d'aujourd'hui dans l'exercice, borné", () => {
  assert.equal(indexMoisCourant(2027, 1, "2027-03-15"), 2);
  assert.equal(indexMoisCourant(2027, 1, "2026-12-31"), -1);
  assert.equal(indexMoisCourant(2027, 1, "2028-01-01"), 12);
  assert.equal(indexMoisCourant(2027, 4, "2028-02-10"), 10);
  assert.equal(moisParDefaut(2027, 1, "2026-12-31"), 0);
  assert.equal(moisParDefaut(2027, 1, "2029-05-01"), 11);
});

test("budget : un total réparti également tombe juste au cent", () => {
  const m = repartirEgal(1000);
  assert.equal(m.length, 12);
  assert.equal(m[0], 83.33);
  assert.equal(Math.round(m.reduce((a, b) => a + b, 0) * 100) / 100, 1000);
  assert.equal(m[11], 83.37);
});

test("budget : réparti selon le réel de l'an passé, la saisonnalité est gardée", () => {
  const profil = [0, 0, 0, 0, 0, 100, 100, 0, 0, 0, 0, 0];
  const m = repartirSelonProfil(5000, profil);
  assert.equal(m[5], 2500);
  assert.equal(m[6], 2500);
  assert.equal(m[0], 0);
  // Profil vide ou négatif : également
  assert.deepEqual(repartirSelonProfil(1200, []), repartirEgal(1200));
  assert.deepEqual(repartirSelonProfil(1200, [-5, 10]), repartirEgal(1200));
});

test("budget : hausse en %, arrondie au dollar", () => {
  assert.deepEqual(appliquerHausse([100, 250.4, 0], 3).slice(0, 3), [103, 258, 0]);
  assert.equal(appliquerHausse(undefined, 5).length, 12);
});

test("budget : les lignes reçues sont nettoyées", () => {
  const l = normaliserLignes({ a: [1.234, "2", "x", null], b: [0, 0], c: "pas un tableau", inconnu: [5] }, ["a", "b", "c"]);
  assert.deepEqual(Object.keys(l), ["a"]);
  assert.equal(l.a.length, 12);
  assert.deepEqual(l.a.slice(0, 4), [1.23, 2, 0, 0]);
});

test("budget : départ d'après le réel de l'an passé, sans solde contraire", () => {
  const l = budgetDepart({ depart: "reel", reelPrecedent: { a: [100, -20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], b: Array(12).fill(0) }, hausse: 10, sens: { a: "DEPENSE", b: "DEPENSE" } });
  assert.deepEqual(Object.keys(l), ["a"]);
  assert.equal(l.a[0], 110);
  assert.equal(l.a[1], 0); // crédit sur une dépense : pas une prévision
  assert.deepEqual(budgetDepart({ depart: "vide", reelPrecedent: { a: [1] } }), {});
  assert.equal(budgetDepart({ depart: "budget", budgetPrecedent: { a: Array(12).fill(1000) }, hausse: -5 }).a[3], 950);
});

test("budget : écart favorable ou défavorable selon le sens du compte", () => {
  // Revenu au-dessus du budget : favorable
  const r = etatEcart("REVENU", 1000, 1100);
  assert.equal(r.ecart, 100);
  assert.equal(r.pourcent, 10);
  assert.equal(r.favorable, true);
  assert.equal(r.etat, "FAVORABLE");
  // Dépense au-dessus du budget : défavorable
  assert.equal(etatEcart("DEPENSE", 1000, 1150).etat, "DEFAVORABLE");
  assert.equal(etatEcart("DEPENSE", 1000, 1050).etat, "ATTENTION");
  assert.equal(etatEcart("DEPENSE", 1000, 1015).etat, "CONFORME");
  assert.equal(etatEcart("DEPENSE", 1000, 900).etat, "FAVORABLE");
  assert.equal(etatEcart("REVENU", 1000, 850).etat, "DEFAVORABLE");
  // Sans budget
  assert.equal(etatEcart("DEPENSE", 0, 300).etat, "HORS_BUDGET");
  assert.equal(etatEcart("REVENU", 0, 300).etat, "FAVORABLE");
  assert.equal(etatEcart("DEPENSE", 0, 0).etat, "VIDE");
  assert.equal(etatEcart("DEPENSE", 0, 300).pourcent, null);
});

const COMPTES_TEST = [
  { id: "v", numero: "4000", nom: "Ventes", type: "REVENU" },
  { id: "s", numero: "5200", nom: "Salaires", type: "DEPENSE" },
  { id: "l", numero: "5300", nom: "Loyer", type: "DEPENSE" },
  { id: "x", numero: "1000", nom: "Banque", type: "ACTIF" },
  { id: "z", numero: "5900", nom: "Vide", type: "DEPENSE" },
];
const douze = (v) => Array(12).fill(v);
const avecMois = (vals) => [...vals, ...Array(12 - vals.length).fill(0)];

test("budget vs réel : mois, cumul, exercice et projection", () => {
  const a = budgetVsReel({
    comptes: COMPTES_TEST,
    lignes: { v: douze(10000), s: douze(6000), l: douze(1000) },
    reel: { v: avecMois([9000, 11000, 12000]), s: avecMois([6000, 6500, 6200]), l: avecMois([1000, 1000, 1000]) },
    precedent: { v: douze(8000) },
    mois: 1, // février
    courant: 2, // mars en cours
  });
  assert.deepEqual(a.comptes.map((l) => l.numero), ["4000", "5200", "5300"]); // ni l'actif ni le compte vide
  const v = a.comptes[0];
  assert.equal(v.mois.reel, 11000);
  assert.equal(v.mois.etat, "FAVORABLE");
  assert.equal(v.cumul.budget, 20000);
  assert.equal(v.cumul.reel, 20000);
  assert.equal(v.cumul.precedent, 16000);
  assert.equal(v.annuel.budget, 120000);
  // Projection : réel jusqu'au mois d'aujourd'hui (mars) + budget d'avril à décembre
  assert.equal(v.projection.reel, 32000 + 90000);
  assert.equal(a.revenus.cumul.reel, 20000);
  assert.equal(a.depenses.cumul.reel, 14500);
  assert.equal(a.depenses.cumul.budget, 14000);
  assert.equal(a.resultat.cumul.reel, 5500);
  assert.equal(a.resultat.cumul.budget, 6000);
  assert.equal(a.resultat.cumul.favorable, false);
  assert.equal(a.resultat.annuel.budget, 36000);
  assert.equal(a.resultat.projection.reel, (32000 - 18700 - 3000) + 9 * 3000);
  assert.equal(a.resultat.parMois[0].etat, "DEFAVORABLE"); // 2 000 sur 3 000
});

test("budget vs réel : exercice terminé, la projection est le réel", () => {
  const a = budgetVsReel({ comptes: COMPTES_TEST, lignes: { v: douze(100) }, reel: { v: douze(90) }, mois: 11, courant: 12 });
  assert.equal(a.comptes[0].projection.reel, 1080);
  assert.equal(a.comptes[0].annuel.reste, 120);
});

test("budget vs réel : un compte « toujours » paraît même vide (édition)", () => {
  const a = budgetVsReel({ comptes: [{ ...COMPTES_TEST[4], toujours: true }] });
  assert.equal(a.comptes.length, 1);
});

test("budget : courbes cumulées, le réel s'arrête à aujourd'hui et la projection prend le relais", () => {
  const a = budgetVsReel({ comptes: COMPTES_TEST, lignes: { v: douze(1000) }, reel: { v: avecMois([800, 1200, 500]) }, courant: 2 });
  const p = courbesCumulees(a.resultat, 2);
  assert.equal(p[0].budget, 1000);
  assert.equal(p[2].reel, 2500);
  assert.equal(p[3].reel, null);
  assert.equal(p[2].projection, 2500);
  assert.equal(p[11].projection, 2500 + 9 * 1000);
  assert.equal(p[11].budget, 12000);
  // Exercice terminé : pas de projection
  assert.ok(courbesCumulees(a.resultat, 12).every((x) => x.projection === null));
});

test("budget : les plus grands écarts, défavorables et favorables en dollars", () => {
  const a = budgetVsReel({
    comptes: COMPTES_TEST,
    lignes: { v: douze(1000), s: douze(500), l: douze(300) },
    reel: { v: avecMois([700]), s: avecMois([450]), l: avecMois([500]) },
    mois: 0, courant: 0,
  });
  const e = plusGrandsEcarts(a.comptes, { vue: "mois" });
  assert.deepEqual(e.defavorables.map((l) => [l.numero, l.impact]), [["4000", -300], ["5300", -200]]);
  assert.deepEqual(e.favorables.map((l) => [l.numero, l.impact]), [["5200", 50]]);
});

test("budget : la phrase de l'en-tête et le CSV", () => {
  const a = budgetVsReel({ comptes: COMPTES_TEST, lignes: { v: douze(10000), s: douze(4000) }, reel: { v: avecMois([12000]), s: avecMois([4000]) }, mois: 0, courant: 0 });
  assert.equal(t(phraseBudget({ resultat: a.resultat, moisLabel: "la fin de janvier 2027", avecBudget: true })), "Jusqu'à la fin de janvier 2027, un bénéfice de 8 k$, soit 2 k$ de mieux que les 6 k$ prévus.");
  assert.match(phraseBudget({ resultat: a.resultat, avecBudget: false }), /Aucun budget/);
  const csv = csvBudget(a, moisExercice(2027, 1)).split("\n");
  assert.equal(csv.length, 1 + 2 + 3);
  assert.match(csv[0], /^Compte;Nom;Type;Budget 2027-01;Réel 2027-01;/);
  assert.match(csv[1], /^4000;Ventes;Revenu;10000,00;12000,00;/);
  assert.match(csv[5], /^;Résultat net;;6000,00;8000,00;/);
});

test("budget relié à la Copropriété : revenus des cotisations et dépenses par poste", () => {
  const comptes = { exploitation: "c4700", prevoyance: "c4710", autoAssurance: "c4720", postes: { ASSURANCES: "c5820", MENAGE: "c5840", AUTRES: "c5880" } };
  const budgetsCopro = [
    // Bâtiment A : exercice civil, postes en partie
    { annee: 2027, moisDebut: 1, chargesCourantes: 24000, fondsPrevoyance: 6000, fondsAutoAssurance: 1200, postes: { ASSURANCES: 12000, MENAGE: 6000 } },
    // Bâtiment B : même exercice, sans postes
    { annee: 2027, moisDebut: 1, chargesCourantes: 12000, fondsPrevoyance: 0, fondsAutoAssurance: 0, postes: null },
    // Un autre exercice : ignoré
    { annee: 2025, moisDebut: 1, chargesCourantes: 99999 },
  ];
  const r = lignesDepuisCopro({ budgetsCopro, exercice: moisExercice(2027, 1), comptes });
  assert.equal(r.budgets, 2);
  assert.equal(r.lignes.c4700[0], 3000); // (24 000 + 12 000) / 12
  assert.equal(r.lignes.c4710[5], 500);
  assert.equal(r.lignes.c4720.reduce((a, b) => a + b, 0), 1200);
  assert.equal(r.lignes.c5820[0], 1000);
  // Non réparti : 6 000 du bâtiment A + 12 000 du bâtiment B → Autres
  assert.equal(r.lignes.c5880.reduce((a, b) => a + b, 0), 18000);
  assert.ok(r.ids.includes("c4700") && r.ids.includes("c5840"));
  // Revenus = dépenses + contributions aux fonds
  const tot = (id) => r.lignes[id].reduce((a, b) => a + b, 0);
  assert.equal(tot("c4700") + tot("c4710") + tot("c4720") - tot("c5820") - tot("c5840") - tot("c5880"), 7200);
});

test("budget relié à la Copropriété : exercices décalés, mois par mois", () => {
  const comptes = { exploitation: "e", postes: {} };
  // Exercice du syndicat d'avril à mars ; exercice comptable civil 2027
  const r = lignesDepuisCopro({ budgetsCopro: [{ annee: 2026, moisDebut: 4, chargesCourantes: 1200 }, { annee: 2027, moisDebut: 4, chargesCourantes: 2400 }], exercice: moisExercice(2027, 1), comptes });
  assert.deepEqual(r.lignes.e.slice(0, 4), [100, 100, 100, 200]);
  assert.equal(r.lignes.e[11], 200);
});

test("budget relié à la Copropriété : fusion, les autres comptes restent", () => {
  const copro = { ids: ["a", "b"], lignes: { a: douze(10) } };
  const f = fusionnerCopro({ a: douze(1), b: douze(2), autre: douze(3) }, copro);
  assert.deepEqual(f.a, douze(10));
  assert.equal(f.b, undefined); // relié, plus rien de prévu dans la Copropriété
  assert.deepEqual(f.autre, douze(3));
  assert.ok(memesLignes({ x: douze(1), y: douze(2) }, { y: douze(2), x: douze(1) }));
  assert.ok(!memesLignes({ x: douze(1) }, { x: douze(2) }));
});

test("budget : un mois pas encore commencé est « à venir », jamais défavorable", () => {
  // Exercice à venir : rien n'est comparé
  const a = budgetVsReel({ comptes: COMPTES_TEST, lignes: { v: douze(1000), s: douze(400) }, mois: 0, courant: -1 });
  assert.equal(a.comptes[0].mois.etat, "A_VENIR");
  assert.equal(a.comptes[0].cumul.etat, "A_VENIR");
  assert.equal(a.resultat.cumul.etat, "A_VENIR");
  assert.equal(a.resultat.projection.reel, 7200); // tout le budget reste à venir
  assert.equal(a.resultat.projection.etat, "CONFORME");
  assert.deepEqual(plusGrandsEcarts(a.comptes), { defavorables: [], favorables: [] });
  assert.match(t(phraseBudget({ resultat: a.resultat, avecBudget: true })), /pas encore commencé : un résultat net de 7,2 k\$ est prévu/);
  // Mars en cours : juin n'est pas comparé, mars l'est
  const b = budgetVsReel({ comptes: COMPTES_TEST, lignes: { v: douze(1000) }, reel: { v: avecMois([900, 900, 900]) }, mois: 5, courant: 2 });
  assert.equal(b.comptes[0].cumul.etat, "A_VENIR");
  assert.equal(b.resultat.parMois[2].etat, "ATTENTION"); // −10 % : à surveiller
  assert.equal(b.resultat.parMois[3].etat, "A_VENIR");
});

// ---------- La banque et les écritures, dites simplement ----------
test("une écriture se lit sans ses petites images ni ce que sa source dit déjà", () => {
  assert.equal(texteEcriture("Paiement — Hydro-Québec — 🏦 Virement"), "Hydro-Québec, virement");
  assert.equal(texteEcriture("Dépense — Essence"), "Essence");
  assert.equal(texteEcriture("Paiement"), "Paiement");
  assert.equal(texteEcriture("Remise Revenu Québec — TPS/TVQ"), "Remise Revenu Québec, TPS/TVQ");
  assert.equal(texteEcriture(""), "");
});
test("ce que la banque propose, et ce qui reste à vérifier", () => {
  assert.equal(propositionBanque(null), null);
  assert.deepEqual(propositionBanque({ type: "REGLE", description: "5290 · Frais bancaires et professionnels" }), { titre: "Frais bancaires et professionnels", sous: "Comme la dernière fois", sure: true });
  assert.deepEqual(propositionBanque({ type: "FACTURE", numero: "F901", description: "Robert Lemieux", certitude: "POSSIBLE", date: "2026-11-26" }), { titre: "Facture F901, Robert Lemieux", sous: "Même montant, émise le 26 novembre. À vérifier", sure: false });
  assert.equal(propositionBanque({ type: "DEPENSE", description: "Pièces Auto Boréal · Freins et filtres", certitude: "POSSIBLE" }).titre, "Pièces Auto Boréal, Freins et filtres");
  assert.deepEqual(propositionBanque({ type: "ECRITURE", description: "Ventes de la semaine", certitude: "SURE", date: "2027-01-08" }), { titre: "Ventes de la semaine", sous: "Déjà aux livres le 8 janvier, même montant", sure: true });
});

// ---------- L'adresse ----------
const depuis = (texte) => departCompta(new URLSearchParams(texte));
test("l'adresse dit quelle vue ouvrir, et si l'aperçu s'ouvre", () => {
  assert.deepEqual(depuis(""), { vue: "AFAIRE", voir: null, mois: null, annee: null, compte: null, ecriture: null, precis: false });
  assert.equal(depuis("voir=taxes").precis, true);
  assert.equal(depuis("vue=nimporte").vue, "AFAIRE");
  assert.equal(depuis("vue=mois&annee=2026").precis, false);
  assert.equal(depuis("vue=ecritures&mois=2027-01").precis, false);
  assert.equal(depuis("vue=ecritures&mois=2027-01&ecriture=x").precis, true);
});
test("l'adresse suit ce qu'on regarde, et y ramène", () => {
  const base = { voir: "taxes", mois: "2026-12", annee: 2026, compte: "5230", ecriture: "x" };
  assert.equal(adresseCompta({ ...base, vue: "AFAIRE", ouvert: false }), "");
  assert.equal(adresseCompta({ ...base, vue: "MOIS", ouvert: false }), "vue=mois&annee=2026"); // l'aperçu fermé ne se rouvre pas
  assert.equal(adresseCompta({ ...base, vue: "COMPTES", ouvert: true, mois: null }), "vue=comptes&compte=5230");
  assert.equal(adresseCompta({ ...base, vue: "ECRITURES", ouvert: false }), "vue=ecritures&mois=2026-12");
  for (const vue of ["AFAIRE", "MOIS", "COMPTES", "ECRITURES"]) { const d = depuis(adresseCompta({ ...base, vue, ouvert: true })); assert.equal(d.vue, vue); assert.equal(d.precis, true); }
});

// ---------- Comptes clients à recevoir : paiements partiels déduits ----------
// Les vraies fonctions (Vue d'ensemble et fermeture, prévisions, liste de
// fermeture) roulent sur une fausse base : une somme n'est donnée que pour les
// champs demandés, comme le fait Prisma.
{
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const FACTURES = [
    { totalAvecTaxes: 928.35, montantPaye: 300 }, // paiement partiel
    { totalAvecTaxes: 1174.49, montantPaye: 0 },
    { totalAvecTaxes: -80, montantPaye: 0 }, // retour : à remettre au client
  ];
  const agreger = async ({ _sum = {} } = {}) => ({
    _count: FACTURES.length,
    _sum: Object.fromEntries(Object.keys(_sum).map((c) => [c, FACTURES.reduce((s, f) => s + (f[c] || 0), 0)])),
  });
  const modele = (nom) => ({
    findMany: async () => [], findUnique: async () => null, findFirst: async () => null, count: async () => 0,
    aggregate: nom === "facture" ? agreger : async () => ({ _sum: {}, _count: 0 }),
  });
  const chemin = require.resolve("../lib/prisma.js");
  require.cache[chemin] = { id: chemin, filename: chemin, loaded: true, exports: { prisma: new Proxy({}, { get: (_, nom) => modele(nom) }) } };
  const { calculerResumeFermeture } = require("../lib/rapportsComptables.js");
  const { calculerPrevisionTresorerie } = require("../lib/previsions.js");
  const { obtenirChecklist } = require("../lib/checklistFermeture.js");
  const resume = await calculerResumeFermeture({ debut: new Date("2026-12-01"), fin: new Date("2026-12-31") });
  const prevision = await calculerPrevisionTresorerie();
  const checklist = await obtenirChecklist(2026, 12);

  test("comptes clients : le solde dû, paiements partiels déduits, partout pareil", () => {
    assert.equal(resume.clientsARecevoir, 1722.84); // 628,35 + 1 174,49 − 80
    assert.equal(prevision.clientsARecevoir, 1722.84);
    assert.equal(prevision.liquiditesProjetees, 1722.84);
    assert.equal(t(checklist.informatifs.find((i) => i.cle === "clients_a_recevoir").valeur).replace(/\u202f/g, " "), "1 722,84 $ (3)");
  });
}

// ---------- Talon de paie : cumulatifs selon l'année du versement ----------
// lib/cumulatifPaie.js et les feuillets roulent sur une fausse base qui
// applique les filtres demandés (égalité, gte / lte, OR), comme le fait Prisma.
{
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const jour = (s) => s && new Date(`${s}T12:00:00Z`);
  const paie = (id, periodeFin, dateVersement, salaireBrut, plus = {}) => ({
    id, employeId: "e1", statut: "VERSEE", periodeFin: jour(periodeFin), dateVersement: jour(dateVersement), salaireBrut,
    rrqEmploye: salaireBrut * 0.06, rrq2Employe: 0, rqapEmploye: salaireBrut * 0.004, aeEmploye: salaireBrut * 0.013,
    impotFederal: salaireBrut * 0.08, impotQuebec: salaireBrut * 0.1, salaireNet: salaireBrut * 0.7, heuresTravaillees: 80,
    rrqEmployeur: 0, rrq2Employeur: 0, rqapEmployeur: 0, aeEmployeur: 0, fssEmployeur: 0, cntEmployeur: 0, cnesstEmployeur: 0,
    retenuesDetail: [{ libelle: "REER", type: "REER", montant: 50 }], ...plus,
  });
  const PAIES = [
    paie("versee-janv-2026", "2025-12-27", "2026-01-08", 900),
    paie("nov-28", "2026-11-28", "2026-12-10", 1000),
    paie("dec-12", "2026-12-12", "2026-12-24", 1100),
    paie("dec-26", "2026-12-26", "2027-01-07", 1200), // du 13 au 26 décembre, versée le 7 janvier
    paie("janv-9", "2027-01-09", "2027-01-21", 1300),
    paie("ancienne", "2027-01-23", null, 1400), // sans date de versement : la fin de la période
    // Même jour de versement : la période finie d'abord passe d'abord, peu importe l'heure
    paie("fev-6", "2027-02-06", "2027-02-18", 1500, { dateVersement: new Date("2027-02-18T19:30:00Z") }),
    paie("fev-13", "2027-02-13", "2027-02-18", 1600),
    paie("brouillon", "2026-12-26", "2027-01-07", 5000, { statut: "BROUILLON" }),
    paie("corrigee", "2026-12-26", "2027-01-07", 6000, { statut: "CORRIGEE" }),
    paie("autre", "2026-12-26", "2027-01-07", 7000, { employeId: "e2" }),
  ];
  const convient = (p, where = {}) => Object.entries(where).every(([champ, v]) => {
    if (champ === "OR") return v.some((w) => convient(p, w));
    if (v === null || typeof v !== "object") return p[champ] === v;
    assert.ok(Object.keys(v).every((c) => c === "gte" || c === "lte"), `filtre inconnu : ${champ}`);
    return p[champ] !== null && (!v.gte || p[champ] >= v.gte) && (!v.lte || p[champ] <= v.lte);
  });
  const prisma = {
    paie: {
      findMany: async ({ where }) => PAIES.filter((p) => convient(p, where)),
      count: async ({ where }) => PAIES.filter((p) => convient(p, where)).length,
    },
    user: { findMany: async ({ where }) => where.id.in.map((id) => ({ id, nom: `Employé ${id}` })) },
  };
  const chemin = require.resolve("../lib/prisma.js");
  require.cache[chemin] = { id: chemin, filename: chemin, loaded: true, exports: { prisma } };
  const { cumulatifTalon } = require("../lib/cumulatifPaie.js");
  const { calculerFeuillets } = require("../lib/feuilletsFiscaux.js");
  const talons = {};
  for (const p of PAIES) talons[p.id] = await cumulatifTalon(p);
  const feuillets = { 2026: await calculerFeuillets(2026), 2027: await calculerFeuillets(2027) };
  const cumul = (id) => [talons[id].anneeCourante, Math.round(talons[id].cumulatif.brut * 100) / 100];

  test("talon : période finie en décembre, versée en janvier — cumul de la nouvelle année", () => {
    assert.deepEqual(cumul("dec-26"), [2027, 1200]); // première paie versée en 2027
    assert.equal(talons["dec-26"].cumulatif.heures, 80);
    assert.deepEqual(talons["dec-26"].cumulatif.retenues, { REER: 50 });
    assert.deepEqual(cumul("janv-9"), [2027, 2500]); // elle compte dans les talons suivants
    assert.deepEqual(talons["janv-9"].cumulatif.retenues, { REER: 100 });
    assert.deepEqual(cumul("dec-12"), [2026, 3000]); // et pas dans ceux de 2026
    assert.deepEqual(cumul("versee-janv-2026"), [2026, 900]);
  });

  test("talon : sans date de versement, la fin de la période ; même jour, l'ordre des périodes", () => {
    assert.deepEqual(cumul("ancienne"), [2027, 3900]);
    assert.deepEqual(cumul("fev-6"), [2027, 5400]);
    assert.deepEqual(cumul("fev-13"), [2027, 7000]);
  });

  test("talon : le dernier de l'année donne les montants du T4 et du RL-1", () => {
    for (const [annee, dernier] of [[2026, "dec-12"], [2027, "fev-13"]]) {
      const { montants } = feuillets[annee].feuillets.find((f) => f.employe.id === "e1");
      const { brut, ...c } = talons[dernier].cumulatif;
      assert.equal(talons[dernier].anneeCourante, annee);
      assert.ok(Math.abs(brut - montants.revenus) < 0.005, `revenus ${annee} : ${brut} / ${montants.revenus}`);
      for (const cle of ["rrq", "rrq2", "rqap", "ae", "impotFederal", "impotQuebec"]) {
        assert.ok(Math.abs(c[cle] - montants[cle]) < 0.0051, `${cle} ${annee} : ${c[cle]} / ${montants[cle]}`);
      }
    }
  });
}

// ---------- Équipements : l'achat du 1er tombe dans son mois ----------
// Les vraies écritures (lib/comptabilite.js) roulent sur une fausse base :
// novembre et décembre 2026 sont fermés, et on garde ce qui s'écrirait.
{
  const { createRequire } = await import("node:module");
  const require = createRequire(import.meta.url);
  const { lireJour, jourEcrit, dateQuebecStr, limitesMoisQuebec } = require("../lib/temps.js");
  const ecrites = [], fermes = ["2026-11", "2026-12"];
  const modeles = {
    periodeComptable: { findUnique: async ({ where: { annee_mois: m } }) => (fermes.includes(`${m.annee}-${String(m.mois).padStart(2, "0")}`) ? { statut: "FERMEE" } : null) },
    compte: { findMany: async ({ where }) => where.numero.in.map((numero) => ({ numero })), findUnique: async ({ where }) => ({ id: where.numero, numero: where.numero }) },
    ecritureComptable: { findMany: async () => [], findFirst: async () => null, create: async ({ data }) => (ecrites.push(data), data) },
    immobilisation: { findMany: async () => [{ coutAcquisition: 4800, valeurResiduelle: 0, dureeVieAns: 5 }] },
  };
  const vide = { findMany: async () => [], findUnique: async () => null, findFirst: async () => null, count: async () => 0, create: async ({ data }) => data };
  const lib = require.resolve("../lib/prisma.js").replace(/prisma\.js$/, "");
  for (const f of Object.keys(require.cache)) if (f.startsWith(lib)) delete require.cache[f]; // relire avec cette base-ci
  require.cache[`${lib}prisma.js`] = { id: "prisma", filename: `${lib}prisma.js`, loaded: true, exports: { prisma: new Proxy({}, { get: (_, nom) => modeles[nom] || vide }) } };
  const { posterAcquisitionImmobilisation, posterAmortissementMensuel, verifierPeriodeModifiable } = require("../lib/comptabilite.js");
  const refuse = async (jour) => { try { await verifierPeriodeModifiable(lireJour(jour), { nouvellePiece: true }); return false; } catch { return true; } };
  await posterAcquisitionImmobilisation({ id: "pont", nom: "Pont élévateur", dateAcquisition: lireJour("2027-01-01"), coutAcquisition: 4800 }, "Test");
  const amorti = await posterAmortissementMensuel("2027-02", "Test");
  const refus = { decembre: await refuse("2026-12-31"), janvier: await refuse("2027-01-01") };

  test("équipement : acheté le 1er janvier, il s'écrit en janvier, même si décembre est fermé", () => {
    const [achat] = ecrites, { debut, fin } = limitesMoisQuebec(2027, 1);
    assert.ok(achat.date >= debut && achat.date <= fin, achat.date.toISOString());
    assert.equal(dateQuebecStr(achat.date), "2027-01-01");
    assert.deepEqual(achat.lignes.create.map((l) => [l.compteId, l.debit, l.credit]), [["1400", 4800, 0], ["1000", 0, 4800]]);
    assert.deepEqual(refus, { decembre: true, janvier: false });
  });

  test("équipement : l'amortissement s'écrit le dernier jour de son mois", () => {
    assert.equal(amorti, 80);
    assert.equal(dateQuebecStr(ecrites[1].date), "2027-02-28");
  });

  test("le jour écrit se relit tel quel, été comme hiver ; un jour qui n'existe pas est refusé", () => {
    for (const jour of ["2026-07-01", "2026-12-31", "2027-01-01", "2028-02-29"]) assert.equal(jourEcrit(lireJour(jour)), jour);
    assert.equal(jourEcrit(new Date("2027-01-01T00:00:00Z")), "2027-01-01"); // enregistré avant, à minuit UTC
    assert.equal(jourEcrit(new Date("2027-01-01T02:30:00Z")), "2026-12-31"); // une vraie heure : 21 h 30 la veille
    for (const x of ["2027-02-31", "2027-13-01", "01/01/2027", "2027-1-1", "", null, undefined]) assert.equal(lireJour(x), null);
  });
}

console.log(`\n${reussis} tests réussis`);
