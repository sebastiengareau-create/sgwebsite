// Vérifie les calculs des retards et de « À faire » de l'immobilier
// (lib/immobilierCalculs.js, lib/bailTal.js) : loyer à recevoir ou en retard,
// imputation des paiements et des crédits, seuil de trois semaines du TAL,
// délais d'avis ; la saison des renouvellements et le bail suivant ; la
// relocation (lib/relocationCalculs.js) : logements à relouer, annonce
// préremplie, demandes des candidats ; le budget des immeubles
// (lib/immobilierBudgetCalculs.js) : loyers prévus d'après les baux, prévu
// et réel, lien avec le budget comptable.
//
//   node scripts/tester-immobilier.mjs
//
// Aucune base de données n'est lue.
import assert from "node:assert/strict";
import { register } from "node:module";

// Les modules de lib/ s'importent sans extension (« ./format ») : on l'ajoute
register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (e) { if (/^\\.\\.?\\//.test(specifier) && !/\\.[cm]?js$/.test(specifier)) return next(specifier + ".js", context); throw e; }
  }
`));
const {
  etatCompte, etatRetard, additionnerComptes, aSurveillerBail, finReponseAvis, JOURS_RETARD_TAL,
  periodeTal, pourcentageBase, excedentHausse, calculHausseTal, loyersImmeuble, haussesImmeuble, debutHausse,
  etatRevenusLocation, ligneT776, aSurveillerEntretien, prochaineApres, ENTRETIENS_SUGGERES_IMMO, CATEGORIES_REPARATION,
  posteReparation, POSTES_REPARATION, POSTES_IMMO,
  etapeRenouvellement, saisonRenouvellements, loyerSuggere, limiteRefusTal, datesRenouvellement, bailActuel, bailSuivant,
} = await import("../lib/immobilierCalculs.js");
const {
  logementsALouer, annonceParDefaut, validerDemande, ordreCandidats, resumeCandidats, datesNouveauBail, disponibiliteLisible, faitsAnnonce,
} = await import("../lib/relocationCalculs.js");
const { piecesParDefaut, piecesPourSortie, comparerAEntree, dommagesDepuisEntree, avancement, normaliserPieces } = await import("../lib/etatsLieuxCalculs.js");
const { ficheBailTal, texteFiche, manquesFiche, dateCases, estReconduction, loyerPlusBas12Mois, debutFormulaire, URL_FORMULAIRE_TAL, formulaireBailValide } = await import("../lib/bailTal.js");
const { texteObligatoireAvis, VERSION_TEXTE_AVIS } = await import("../lib/avisModificationTexte.js");
const { TYPES_DOCUMENTS_GENERES } = await import("../lib/pdfImmobilier.js");
const { donneesFormulaire, separerAdresse, casesDate, bailFormulaire } = await import("../lib/pdfBailFormulaire.js");
const { PDFDocument } = await import("pdf-lib");
const { taxesIncluses, partagerTaxes, lireTaxesFacture, partSuggeree, statutAutomatique, statutApresFacture, STATUTS_AUTO } = await import("../lib/taxesTravaux.js");
const { momentQuebec, rangeesImmeuble, etatLogement, CONSEILS_MOIS } = await import("../lib/immobilierVisuel.js");

let reussis = 0;
const asynchrones = [];
function test(nom, fn) {
  const ok = () => { reussis += 1; console.log(`✓ ${nom}`); };
  const echec = (e) => { console.error(`✗ ${nom}\n  ${e.message}`); process.exitCode = 1; };
  try {
    const r = fn();
    if (r?.then) asynchrones.push(r.then(ok, echec));
    else ok();
  } catch (e) { echec(e); }
}
const egal = (obtenu, attendu, quoi) => assert.ok(Math.abs(obtenu - attendu) < 0.006, `${quoi} : obtenu ${obtenu}, attendu ${attendu}`);
const jour = (iso) => new Date(`${iso}T12:00:00Z`); // dates enregistrées à midi UTC
const midiQc = (iso) => new Date(`${iso}T17:00:00Z`); // « maintenant » : midi, heure du Québec
const loyer = (iso, montant = 1000) => ({ date: jour(iso), montant });

test("Loyer inscrit d'avance : à recevoir, pas en retard", () => {
  const c = etatCompte({ charges: [loyer("2026-12-01")], paiements: [] }, midiQc("2026-11-25"));
  egal(c.solde, 1000, "solde");
  egal(c.enRetard, 0, "en retard");
  egal(c.aRecevoir, 1000, "à recevoir");
  assert.equal(c.joursRetard, 0);
  assert.equal(etatRetard(c), null);
});

test("Le jour de l'échéance, le loyer est dû mais pas encore en retard", () => {
  const c = etatCompte({ charges: [loyer("2026-12-01")], paiements: [] }, midiQc("2026-12-01"));
  egal(c.enRetard, 0, "en retard");
  egal(c.aRecevoir, 1000, "à recevoir");
});

test("Le lendemain de l'échéance, en retard depuis 1 jour", () => {
  const c = etatCompte({ charges: [loyer("2026-12-01")], paiements: [] }, midiQc("2026-12-02"));
  egal(c.enRetard, 1000, "en retard");
  assert.equal(c.joursRetard, 1);
  assert.equal(c.depuis.toISOString().slice(0, 10), "2026-12-01");
});

test("Tard le soir au Québec (déjà le lendemain en UTC), on reste au bon jour", () => {
  const c = etatCompte({ charges: [loyer("2026-12-01")], paiements: [] }, new Date("2026-12-02T04:30:00Z")); // 1er déc., 23 h 30 à Montréal
  egal(c.enRetard, 0, "en retard");
});

test("Les paiements couvrent d'abord le plus ancien loyer", () => {
  const charges = [loyer("2026-10-01"), loyer("2026-11-01"), loyer("2026-12-01")];
  const c = etatCompte({ charges, paiements: [{ montant: 1000 }] }, midiQc("2026-11-20"));
  // Octobre payé ; novembre en retard (19 jours) ; décembre à recevoir
  egal(c.enRetard, 1000, "en retard");
  egal(c.aRecevoir, 1000, "à recevoir");
  assert.equal(c.joursRetard, 19);
  assert.equal(c.tal, false);
});

test("Paiement partiel : le reste du mois est en retard depuis son échéance", () => {
  const c = etatCompte({ charges: [loyer("2026-11-01")], paiements: [{ montant: 400 }] }, midiQc("2026-11-10"));
  egal(c.enRetard, 600, "en retard");
  assert.equal(c.joursRetard, 9);
});

test("Plus de trois semaines : seuil du TAL", () => {
  const charges = [loyer("2026-11-01")];
  assert.equal(etatCompte({ charges, paiements: [] }, midiQc(`2026-11-${String(1 + JOURS_RETARD_TAL).padStart(2, "0")}`)).tal, false, "21 jours : pas encore");
  const c = etatCompte({ charges, paiements: [] }, midiQc("2026-11-23"));
  assert.equal(c.joursRetard, 22);
  assert.equal(c.tal, true);
  assert.equal(etatRetard(c).code, "TAL");
});

test("Un crédit (loyer remis) couvre le plus ancien montant dû", () => {
  const charges = [loyer("2026-10-01"), { date: jour("2026-10-15"), montant: -1000 }, loyer("2026-11-01")];
  const c = etatCompte({ charges, paiements: [] }, midiQc("2026-11-05"));
  egal(c.enRetard, 1000, "en retard");
  assert.equal(c.depuis.toISOString().slice(0, 10), "2026-11-01", "retard compté depuis novembre, pas octobre");
});

test("Payé d'avance : crédit, rien en retard ni à recevoir", () => {
  const c = etatCompte({ charges: [loyer("2026-11-01")], paiements: [{ montant: 1500 }] }, midiQc("2026-11-10"));
  egal(c.solde, -500, "solde");
  egal(c.enRetard, 0, "en retard");
  egal(c.aRecevoir, 0, "à recevoir");
});

test("Comptes additionnés (fiche d'un locataire)", () => {
  const a = etatCompte({ charges: [loyer("2026-11-01")], paiements: [] }, midiQc("2026-11-30"));
  const b = etatCompte({ charges: [loyer("2026-12-01", 500)], paiements: [] }, midiQc("2026-11-30"));
  const t = additionnerComptes([a, b, undefined]);
  egal(t.solde, 1500, "solde");
  egal(t.enRetard, 1000, "en retard");
  egal(t.aRecevoir, 500, "à recevoir");
  assert.equal(t.tal, true);
});

// ---------- À faire ----------

const bail = (plus = {}) => ({ id: "b1", statut: "ACTIF", dateDebut: jour("2026-07-01"), dateFin: jour("2027-06-30"), loyer: 1000, nouveauLoyer: null, avisEnvoyeLe: null, reponseAvis: null, reponseAvisLe: null, ...plus });
const codes = (items) => items.map((i) => i.code).sort();

test("Bail de 12 mois : avis à envoyer du 1er janvier au 31 mars, rappel 15 jours avant la fin", () => {
  assert.deepEqual(codes(aSurveillerBail(bail(), null, midiQc("2026-12-20"))), []);
  const ouvert = aSurveillerBail(bail(), null, midiQc("2027-01-05"));
  assert.deepEqual(codes(ouvert), ["AVIS"]);
  assert.equal(ouvert[0].niveau, 1);
  const fin = aSurveillerBail(bail(), null, midiQc("2027-03-20"));
  assert.deepEqual(codes(fin), ["AVIS15"]);
  assert.equal(fin[0].niveau, 0);
  assert.notEqual(ouvert[0].cle, fin[0].cle, "deux avis distincts au propriétaire");
});

test("Avis sans réponse : réputé accepté passé le délai d'un mois (+ livraison)", () => {
  const b = bail({ avisEnvoyeLe: jour("2027-01-10"), nouveauLoyer: 1040 });
  assert.equal(finReponseAvis(b).toISOString().slice(0, 10), "2027-02-15");
  assert.deepEqual(codes(aSurveillerBail(b, null, midiQc("2027-02-14"))), []);
  assert.deepEqual(codes(aSurveillerBail(b, null, midiQc("2027-02-15"))), ["REPONSE"]);
  assert.deepEqual(codes(aSurveillerBail({ ...b, reponseAvis: "ACCEPTE" }, null, midiQc("2027-02-20"))), []);
});

test("Refus : un mois pour s'adresser au TAL, puis plus rien", () => {
  const b = bail({ avisEnvoyeLe: jour("2027-01-10"), nouveauLoyer: 1040, reponseAvis: "REFUSE", reponseAvisLe: jour("2027-01-25") });
  assert.deepEqual(codes(aSurveillerBail(b, null, midiQc("2027-02-20"))), ["REFUS"]);
  assert.deepEqual(codes(aSurveillerBail(b, null, midiQc("2027-02-26"))), []);
});

test("Fin du bail : renouveler dans les 30 jours, échu ensuite ; départ annoncé à part", () => {
  assert.deepEqual(codes(aSurveillerBail(bail(), null, midiQc("2027-06-10"))), ["RENOUVELER"]);
  assert.deepEqual(codes(aSurveillerBail(bail(), null, midiQc("2027-07-03"))), ["ECHU"]);
  const quitte = aSurveillerBail(bail({ avisEnvoyeLe: jour("2027-01-10"), reponseAvis: "QUITTE" }), null, midiQc("2027-06-10"));
  assert.deepEqual(codes(quitte), ["QUITTE"]);
  assert.equal(quitte[0].aviser, false);
});

test("Retard de plus de trois semaines : dans « À faire », urgent", () => {
  const compte = etatCompte({ charges: [loyer("2026-11-01")], paiements: [] }, midiQc("2026-11-24"));
  const items = aSurveillerBail(bail(), compte, midiQc("2026-11-24"));
  assert.deepEqual(codes(items), ["TAL"]);
  assert.equal(items[0].niveau, 0);
  assert.match(items[0].cle, /:TAL:2026-11-01$/);
});

test("Bail terminé : rien à surveiller", () => {
  assert.deepEqual(aSurveillerBail(bail({ statut: "TERMINE" }), null, midiQc("2027-07-03")), []);
});

// ---------- Hausse de loyer (méthode du TAL depuis 2026) ----------

test("Période du TAL : du 2 avril au 1er avril suivant", () => {
  assert.equal(periodeTal(jour("2026-04-01")), 2025);
  assert.equal(periodeTal(jour("2026-04-02")), 2026);
  assert.equal(periodeTal(jour("2027-04-01")), 2026);
  assert.equal(periodeTal(jour("2027-07-01")), 2027);
});

test("Pourcentage de base : publié par le TAL, sinon celui inscrit dans l'appli", () => {
  assert.deepEqual(pourcentageBase(2026), { taux: 3.1, officiel: true });
  assert.deepEqual(pourcentageBase(2026, { 2026: 9 }), { taux: 3.1, officiel: true }, "le taux publié a priorité");
  assert.equal(pourcentageBase(2027), null);
  assert.deepEqual(pourcentageBase(2027, { 2027: "2.8" }), { taux: 2.8, officiel: false });
});

test("Taxes et assurances : seule la part de la hausse au-delà du pourcentage de base", () => {
  egal(excedentHausse(10000, 10800, 3.1), 490, "10 000 → 10 800 $ à 3,1 %"); // 800 − 310
  egal(excedentHausse(10000, 10200, 3.1), 0, "hausse sous le taux de base");
  egal(excedentHausse(10000, 9000, 3.1), 0, "baisse");
  egal(excedentHausse("", 9000, 3.1), 0, "année précédente inconnue");
});

test("Calcul complet d'un logement", () => {
  const c = calculHausseTal({
    loyer: 1000, taux: 3.1, part: 0.25, logementId: "L1",
    taxes: { avant: 10000, apres: 10800 }, // excédent 490 $ → 490 × 0,25 / 12 = 10,21
    assurances: { avant: 4000, apres: 4400 }, // excédent 400 − 124 = 276 $ → 5,75
    travaux: [
      { montant: 24000, aide: 4000, logementId: null }, // immeuble : 20 000 × 0,25 = 5 000
      { montant: 6000, aide: 0, logementId: "L1" }, // ce logement : 6 000
      { montant: 9000, aide: 0, logementId: "L2" }, // un autre logement : ne compte pas
    ], // 11 000 × 5 % / 12 = 45,83
  });
  egal(c.base, 31, "base");
  egal(c.taxes, 10.21, "taxes");
  egal(c.assurances, 5.75, "assurances");
  egal(c.travaux, 45.83, "travaux");
  egal(c.hausse, 92.79, "hausse");
  egal(c.nouveauLoyer, 1092.79, "nouveau loyer");
  egal(c.pourcentage, 9.28, "pourcentage");
});

test("Part de chaque logement : loyer en cours, sinon loyer demandé du vacant", () => {
  const bail = (id, loyer) => ({ id, statut: "ACTIF", dateDebut: jour("2026-07-01"), dateFin: jour("2027-06-30"), loyer });
  const logements = [
    { id: "A", type: "LOGEMENT", baux: [bail("bA", 1000)] },
    { id: "B", type: "LOGEMENT", baux: [], loyerVise: 1000 },
    { id: "C", type: "COMMERCIAL", baux: [bail("bC", 2000)] },
    { id: "D", type: "LOGEMENT", baux: [] },
  ];
  const r = loyersImmeuble(logements);
  egal(r.total, 4000, "total");
  assert.deepEqual(r.sansLoyer.map((l) => l.id), ["D"]);
  const h = haussesImmeuble({ logements }, { taux: {}, taxes: {}, assurances: {}, travaux: [] }, midiQc("2026-11-24"));
  assert.equal(h.length, 1, "seuls les baux résidentiels en cours");
  egal(h[0].part, 0.25, "part du logement A");
  assert.equal(h[0].periode, 2027, "bail qui recommence le 1er juillet 2027");
  assert.equal(h[0].calcul, null, "taux 2027 pas encore publié");
  const h2 = haussesImmeuble({ logements }, { taux: { 2027: 3 }, taxes: {}, assurances: {}, travaux: [] }, midiQc("2026-11-24"));
  egal(h2[0].calcul.nouveauLoyer, 1030, "avec un taux inscrit");
});

test("Bail à durée indéterminée : hausse le 1er du mois dans deux mois", () => {
  assert.equal(debutHausse({ dateFin: null }, midiQc("2026-11-24")).toISOString().slice(0, 10), "2027-01-01");
});

// ---------- Revenus de location pour l'impôt ----------

test("Catégories de dépenses → lignes du T776", () => {
  assert.equal(ligneT776("TAXES_MUNICIPALES"), "9180");
  assert.equal(ligneT776("TAXES_SCOLAIRES"), "9180");
  assert.equal(ligneT776("ASSURANCE"), "8690");
  assert.equal(ligneT776("INTERETS"), "8710");
  assert.equal(ligneT776("DENEIGEMENT"), "8960");
  assert.equal(ligneT776("CHAUFFAGE"), "9220");
  assert.equal(ligneT776("IMMOBILISATION"), null, "immobilisation : pas déductible");
  assert.equal(ligneT776("INCONNUE"), "9270");
});

test("État annuel d'un immeuble : revenus, dépenses par ligne, immobilisations à part", () => {
  const { immeubles, total } = etatRevenusLocation({
    immeubles: [{ id: "I1", nom: "Triplex", unites: 3 }, { id: "I2", nom: "Duplex", unites: 2 }],
    charges: [
      { immeubleId: "I1", type: "LOYER", montant: 12000 },
      { immeubleId: "I1", type: "LOYER", montant: -500 }, // loyer remis
      { immeubleId: "I1", type: "FRAIS", montant: 25 }, // chèque sans provision
      { immeubleId: "I2", type: "LOYER", montant: 8000 },
    ],
    paiements: [{ immeubleId: "I1", montant: 11000 }],
    depenses: [
      { immeubleId: "I1", categorie: "TAXES_MUNICIPALES", montant: 3000 },
      { immeubleId: "I1", categorie: "TAXES_SCOLAIRES", montant: 300 },
      { immeubleId: "I1", categorie: "IMMOBILISATION", montant: 9000, description: "Fenêtres", date: jour("2026-05-01") },
      { immeubleId: "I2", categorie: "ASSURANCE", montant: 1200 },
    ],
    reparations: [
      { immeubleId: "I1", coutReel: 400, immobilisation: false, numero: "RP-1", titre: "Robinet", date: jour("2026-03-01") },
      { immeubleId: "I1", coutReel: 1700, immobilisation: true, numero: "RP-2", titre: "Chauffe-eau", date: jour("2026-02-01") },
      { immeubleId: "I1", coutReel: null, immobilisation: false, numero: "RP-3", titre: "Sans coût" },
      { immeubleId: "I2", coutReel: 250, immobilisation: false, poste: "HONORAIRES", numero: "RP-4", titre: "Rapport d'ingénieur" },
    ],
  });
  const t = immeubles[0];
  egal(t.revenus[8141], 11500, "loyers bruts");
  egal(t.revenus[8230], 25, "autres revenus");
  egal(t.percu, 11000, "perçu");
  egal(t.depenses.find((d) => d.ligne === "9180").montant, 3300, "impôts fonciers");
  egal(t.depenses.find((d) => d.ligne === "8960").montant, 400, "réparations courantes");
  egal(t.totalDepenses, 3700, "total des dépenses");
  egal(t.net, 7825, "revenu net"); // 11 525 − 3 700
  assert.deepEqual(t.immobilisations.map((x) => x.description), ["RP-2 — Chauffe-eau", "Fenêtres"], "immobilisations par date");
  egal(t.totalImmobilisations, 10700, "immobilisations");
  egal(total.revenus.total, 19525, "total des revenus");
  egal(immeubles[1].depenses.find((d) => d.ligne === "8860").montant, 250, "réparation au poste des honoraires → sa ligne");
  egal(total.totalDepenses, 5150, "total des dépenses");
  egal(total.net, 14375, "total net");
  assert.equal(total.immeuble.unites, 5);
});

// ---------- État des lieux numérique ----------

test("Grille de départ selon le nombre de pièces", () => {
  const noms = (l) => piecesParDefaut(l).map((p) => p.nom);
  assert.deepEqual(noms({ type: "LOGEMENT", pieces: "4 ½" }).filter((n) => /Chambre/.test(n)), ["Chambre 1", "Chambre 2"]);
  assert.deepEqual(noms({ type: "LOGEMENT", pieces: "3½" }).filter((n) => /Chambre/.test(n)), ["Chambre"]);
  assert.deepEqual(noms({ type: "LOGEMENT", pieces: "5 1/2" }).filter((n) => /Chambre/.test(n)), ["Chambre 1", "Chambre 2", "Chambre 3"]);
  assert.deepEqual(noms({ type: "LOGEMENT", pieces: "1 ½" }), ["Pièce principale", "Cuisinette", "Salle de bain"]);
  assert.deepEqual(noms({ type: "COMMERCIAL" }), ["Espace principal", "Rangement"]);
  const cles = piecesParDefaut({ type: "LOGEMENT", pieces: "4 ½" }).flatMap((p) => [p.cle, ...p.elements.map((e) => e.cle)]);
  assert.equal(new Set(cles).size, cles.length, "clés uniques");
});

test("Sortie : mêmes pièces que l'entrée, comparées point par point", () => {
  const entree = piecesParDefaut({ type: "LOGEMENT", pieces: "3 ½" });
  const cuisine = entree.find((p) => p.nom === "Cuisine");
  cuisine.elements.find((e) => e.nom === "Plancher").etat = "BON";
  cuisine.elements.find((e) => e.nom === "Murs").etat = "USURE";
  cuisine.elements.find((e) => e.nom === "Cuisinière").etat = "DOMMAGE";
  const sortie = piecesPourSortie(entree);
  assert.deepEqual(sortie.map((p) => p.nom), entree.map((p) => p.nom));
  assert.equal(avancement(sortie).notes, 0);
  const s = sortie.find((p) => p.nom === "Cuisine");
  const el = (n) => s.elements.find((e) => e.nom === n);
  el("Plancher").etat = "DOMMAGE"; el("Plancher").note = "Brûlure devant la cuisinière";
  el("Murs").etat = "USURE";
  el("Cuisinière").etat = "DOMMAGE"; // déjà endommagée à l'entrée
  const comp = comparerAEntree(entree, sortie);
  assert.equal(comp[el("Plancher").cle].etat, "BON");
  assert.equal(comp[el("Plancher").cle].pire, true);
  assert.equal(comp[el("Murs").cle].pire, false);
  assert.equal(comp[el("Cuisinière").cle].pire, false);
  assert.deepEqual(dommagesDepuisEntree(entree, sortie), [{ piece: "Cuisine", element: "Plancher", avant: "BON", apres: "DOMMAGE", note: "Brûlure devant la cuisinière" }]);
});

test("Pièces reçues du navigateur : nettoyées", () => {
  assert.ok(normaliserPieces("x").erreur);
  assert.ok(normaliserPieces([{ nom: " " }]).erreur);
  const { pieces } = normaliserPieces([{ cle: "abcd1234", nom: "Salon", elements: [{ cle: "<script>", nom: "Murs", etat: "PIRE", note: "x".repeat(2000) }, { nom: "" }] }]);
  assert.equal(pieces[0].cle, "abcd1234");
  assert.equal(pieces[0].elements.length, 1);
  assert.notEqual(pieces[0].elements[0].cle, "<script>");
  assert.equal(pieces[0].elements[0].etat, null);
  assert.equal(pieces[0].elements[0].note.length, 1000);
});

// ---------- Entretien préventif ----------

test("Entretien : prochaine date après une intervention", () => {
  assert.equal(prochaineApres(jour("2026-11-24"), 12).toISOString().slice(0, 10), "2027-11-24");
  assert.equal(prochaineApres(jour("2026-08-31"), 6).toISOString().slice(0, 10), "2027-02-28", "fin de mois ramenée");
  assert.equal(prochaineApres(jour("2026-01-15"), 0).toISOString().slice(0, 10), "2027-01-15", "fréquence invalide : 12 mois");
});

test("Entretien dans « À faire » : en retard (urgent si exigé), ou dans 14 jours", () => {
  const e = (date, plus = {}) => ({ id: "E1", titre: "Ramonage", actif: true, frequenceMois: 12, obligatoire: false, dansLogements: false, prochaineDate: jour(date), ...plus });
  const maintenant = midiQc("2026-11-24");
  assert.equal(aSurveillerEntretien(e("2027-01-15"), maintenant), null, "plus tard");
  assert.equal(aSurveillerEntretien(e("2026-12-03"), maintenant).niveau, 2, "bientôt");
  assert.equal(aSurveillerEntretien(e("2026-11-01"), maintenant).niveau, 1, "en retard");
  assert.equal(aSurveillerEntretien(e("2026-11-01", { obligatoire: true }), maintenant).niveau, 0, "exigé et en retard");
  assert.equal(aSurveillerEntretien(e("2026-11-01", { actif: false }), maintenant), null, "inactif");
  assert.match(aSurveillerEntretien(e("2026-11-01"), maintenant).cle, /^ent:E1:2026-11-01$/);
});

test("Suggestions d'entretien : catégories connues", () => {
  const codes = new Set(CATEGORIES_REPARATION.map((c) => c.code));
  for (const s of ENTRETIENS_SUGGERES_IMMO) assert.ok(codes.has(s.categorie), s.titre);
});

// ---------- Bail officiel du TAL ----------

test("Bail officiel : reconduction (même locataire, le lendemain de la fin)", () => {
  const precedent = { dateDebut: jour("2025-07-01"), dateFin: jour("2026-06-30"), locataires: [{ id: "L1" }, { id: "L2" }] };
  const bail = (debut, ids, plus = {}) => ({ dateDebut: jour(debut), locataires: ids.map((id) => ({ id })), ...plus });
  assert.equal(estReconduction(bail("2026-07-01", ["L1", "L2"]), precedent), true);
  assert.equal(estReconduction(bail("2026-07-01", ["L2"]), precedent), true, "un colocataire est parti");
  assert.equal(estReconduction(bail("2026-07-01", ["L3"]), precedent), false, "nouveau locataire");
  assert.equal(estReconduction(bail("2026-08-01", ["L1"]), precedent), false, "logement vacant entre les deux");
  assert.equal(estReconduction(bail("2026-07-01", ["L1"]), { ...precedent, terminaisonLe: jour("2026-05-31") }), false, "départ anticipé");
  assert.equal(estReconduction(bail("2026-07-01", ["L1"]), { ...precedent, dateFin: null }), false, "durée indéterminée");
});

test("Bail officiel : loyer le plus bas des 12 mois précédents (section G)", () => {
  const nouveau = { id: "N", dateDebut: jour("2026-07-01") };
  const autres = [
    { id: "A", dateDebut: jour("2024-07-01"), dateFin: jour("2025-06-30"), loyer: 900 }, // fini plus de 12 mois avant
    { id: "B", dateDebut: jour("2025-07-01"), dateFin: jour("2026-06-30"), loyer: 950 },
    { id: "C", dateDebut: jour("2025-01-01"), dateFin: jour("2025-12-31"), terminaisonLe: jour("2025-06-30"), loyer: 925 }, // parti avant la période
  ];
  assert.deepEqual(loyerPlusBas12Mois(nouveau, autres), { montant: 950, baux: 1 });
  assert.deepEqual(loyerPlusBas12Mois(nouveau, [...autres, { id: "D", dateDebut: jour("2025-09-01"), dateFin: null, loyer: 880 }]), { montant: 880, baux: 2 });
  assert.equal(loyerPlusBas12Mois(nouveau, autres.slice(0, 1)), null, "aucun bail dans les 12 mois");
});

test("Bail officiel : rappel dans « À faire » pour un nouveau bail de logement", () => {
  const maintenant = midiQc("2026-11-25");
  const bail = (debut, officiel) => ({ id: "B1", statut: "ACTIF", dateDebut: jour(debut), dateFin: null, loyer: 900, locataires: [], bailOfficiel: officiel });
  const code = (b) => aSurveillerBail(b, null, maintenant).find((x) => x.code === "BAIL_TAL");
  const aFaire = { residentiel: true, depose: false, reconduction: false };
  assert.equal(code(bail("2026-12-01", aFaire)).niveau, 1, "commence dans 6 jours");
  assert.equal(code(bail("2027-07-01", aFaire)).niveau, 2, "commence plus tard");
  assert.equal(code(bail("2026-10-01", aFaire)).niveau, 1, "commencé il y a moins de 90 jours");
  assert.equal(code(bail("2026-07-01", aFaire)), undefined, "plus de 90 jours : la plateforme ne le garde plus");
  assert.equal(code(bail("2026-12-01", { ...aFaire, depose: true })), undefined, "déposé");
  assert.equal(code(bail("2026-12-01", { ...aFaire, reconduction: true })), undefined, "reconduction");
  assert.equal(code(bail("2026-12-01", { ...aFaire, residentiel: false })), undefined, "local commercial");
  assert.equal(code(bail("2026-12-01", undefined)), undefined, "état inconnu (avis au propriétaire)");
  assert.equal(code(bail("2026-12-01", aFaire)).aviser, false);
});

test("Bail officiel : fiche à recopier dans l'ordre du formulaire", () => {
  const bail = {
    dateDebut: jour("2027-07-01"), dateFin: jour("2028-06-30"), loyer: 1025, jourPaiement: 1, services: "CHAUFFAGE,STATIONNEMENT,ELECTROMENAGERS",
    modePaiement: "VIREMENT", chauffage: "ELECTRICITE", animaux: "INTERDITS", immeubleNeuf: false, loyerAncien: null,
    locataires: [{ nom: "Marie Tremblay", courriel: "marie@exemple.ca", telephone: "450 555-0101" }, { nom: "Luc Gagnon" }],
    logement: { numero: "4", pieces: "4 ½", immeuble: { adresse: "85 rue des Érables", ville: "Chambly", codePostal: "J3L 2K8", anneeConstruction: 1988 } },
  };
  const entreprise = { nomEntreprise: "Gestion Exemple inc.", adresseLigne1: "10 rue Principale", ville: "Chambly", codePostal: "J3L 1A1", courriel: "info@exemple.ca" };
  const s = ficheBailTal({ bail, entreprise, loyerAncien: { montant: 995, baux: 1 }, maintenant: midiQc("2026-11-25") });
  assert.deepEqual(s.map((x) => x.lettre), ["A", "B", "C", "D", "E", "F", "G", "H"]);
  const valeur = (lettre, lib) => s.find((x) => x.lettre === lettre).groupes.flatMap((g) => g.champs).find((c) => c.libelle === lib);
  assert.equal(valeur("B", "App.").valeur, "4");
  assert.equal(valeur("C", "Bail à durée fixe de").valeur, "12 mois");
  assert.equal(valeur("C", "Du").copie, "01/07/2027");
  assert.match(valeur("D", "Loyer par mois").copie, /^1\s?025,00$/);
  assert.equal(valeur("E", "Chauffage du logement").valeur, "Locateur · Électricité");
  assert.equal(valeur("E", "Eau chaude (frais d'utilisation)").valeur, "Locataire");
  assert.match(valeur("G", "Loyer le plus bas payé au cours des 12 mois précédant le début du bail").valeur, /995,00/);
  const { alertes } = manquesFiche(s);
  assert.equal(alertes.length, 1, "Luc Gagnon n'a pas de courriel");
  assert.match(texteFiche(s), /^A — ENTRE LE LOCATEUR ET LE LOCATAIRE/);
  assert.equal(dateCases(null), "");
});

// ---------- Formulaire de bail rempli (lib/pdfBailFormulaire.js) ----------

const bailFormulaireEssai = (plus = {}) => ({
  dateDebut: jour("2027-01-01"), dateFin: jour("2027-12-31"), loyer: 1225, jourPaiement: 1, services: "CHAUFFAGE,EAU_CHAUDE,ELECTROMENAGERS",
  modePaiement: "VIREMENT", animaux: "INTERDITS", immeubleNeuf: false, loyerAncien: null,
  locataires: [{ id: "L1", nom: "Émilie Fortin", courriel: "emilie@exemple.ca", telephone: "(450) 555-0144" }],
  logement: { numero: "202", pieces: "4 ½", type: "LOGEMENT", immeuble: { adresse: "220 rue Richelieu", ville: "Saint-Jean-sur-Richelieu", codePostal: "J3B 6Y3", type: "MIXTE" } },
  ...plus,
});

test("Formulaire de bail : adresse, dates et cases", () => {
  assert.deepEqual(separerAdresse("220 rue Richelieu"), ["220", "rue Richelieu"]);
  assert.deepEqual(separerAdresse("312-316, rue Champlain"), ["312-316", "rue Champlain"]);
  assert.deepEqual(separerAdresse("Chemin du Lac"), ["", "Chemin du Lac"]);
  assert.deepEqual(casesDate(jour("2027-07-01")), ["01", "07", "2027"]);
  const d = donneesFormulaire(bailFormulaireEssai(), { nomEntreprise: "Gestion Exemple inc.", adresseLigne1: "150 boul. du Séminaire" }, { loyerAncienCalcule: 1150 });
  assert.equal(d.locateurs[0].no, "150");
  assert.equal(d.logement.app, "202");
  assert.equal(d.duree, "12 mois");
  assert.equal(d.copropriete, false, "immeuble locatif : pas une copropriété divise");
  assert.equal(d.loyerAncien, 1150, "section G calculée");
  assert.equal(donneesFormulaire(bailFormulaireEssai({ loyerAncien: 1100 }), {}, { loyerAncienCalcule: 1150 }).loyerAncien, 1100, "inscrit au bail : prime");
  assert.equal(donneesFormulaire(bailFormulaireEssai({ immeubleNeuf: true }), {}, { loyerAncienCalcule: 1150 }).loyerAncien, null, "immeuble neuf : pas de section G");
  assert.equal(d.chauffageLocateur, true);
  const avecFiche = donneesFormulaire(bailFormulaireEssai({ stationnementExterieur: 2, stationnementExterieurEmplacement: "P-7", services: "" }), {}, { locateur: { locateurs: [{ nom: "A" }, { nom: "B", rue: "rue des Pins" }], representant: "Marc" } });
  assert.deepEqual(avecFiche.locateurs.map((l) => l.nom), ["A", "B"], "fiche du locateur : deux locateurs");
  assert.equal(avecFiche.representant, "Marc");
  const avecAdresse = donneesFormulaire(bailFormulaireEssai({ locataires: [{ id: "L1", nom: "É. Fortin", adresse: "45 rue Laurier", appartement: "3", ville: "Granby", codePostal: "J2G 5K1" }] }));
  assert.deepEqual([avecAdresse.locataires[0].no, avecAdresse.locataires[0].rue, avecAdresse.locataires[0].app], ["45", "rue Laurier", "3"], "adresse du locataire");
  assert.equal(avecFiche.stationnementExterieur, 2);
  assert.equal(avecFiche.stationnementInterieur, 0, "pas de stationnement intérieur");
  assert.equal(donneesFormulaire(bailFormulaireEssai({ services: "STATIONNEMENT" })).stationnementExterieur, null, "service seul : extérieur coché, places à préciser");
  assert.equal(d.electriciteLocateur, false);
});

test("Formulaire de bail rempli par l'appli : plus valide pour un bail conclu en 2027", () => {
  assert.equal(formulaireBailValide("2026-12-31"), true);
  assert.equal(formulaireBailValide(jour("2026-12-31")), true);
  assert.equal(formulaireBailValide("2027-01-01"), false);
  assert.equal(formulaireBailValide(jour("2027-01-01")), false);
});

test("Avis de modification : texte obligatoire de 2027, avis d'avant reproduit tel quel", async () => {
  const lignes = texteObligatoireAvis(VERSION_TEXTE_AVIS);
  const tout = lignes.map((l) => l.texte).join(" ");
  assert.match(tout, /choix entre trois réponses :/);
  assert.match(tout, /d'un logement situé dans une coopérative d'habitation a été cochée selon la restriction applicable;/, "modifié le 1er janvier 2027");
  assert.match(tout, /au moins égale à celle demandée par le locateur dans l'avis/);
  assert.equal(texteObligatoireAvis("2001-01-01"), null);
  const b = { ...bailFormulaireEssai(), numero: "BAIL-1" };
  const v = { nouveauLoyer: 1260, dateAvis: jour("2027-08-01"), duree: "12", autresModifications: "" };
  const entreprise = { nomEntreprise: "Gestion Exemple inc." };
  const avis = TYPES_DOCUMENTS_GENERES.AVIS_MODIFICATION.fonction;
  const ancien = await avis(b, entreprise, v);
  const nouveau = await avis(b, entreprise, { ...v, texteObligatoire: VERSION_TEXTE_AVIS });
  assert.ok(nouveau.length > ancien.length + 500, "texte obligatoire imprimé seulement dans les nouveaux avis");
  assert.equal((await PDFDocument.load(nouveau)).getPageCount(), 2, "l'avis, puis les droits et le coupon-réponse");
});

test("Formulaire de bail : PDF de 8 pages, annexe si le texte déborde", async () => {
  const pdf = await bailFormulaire(bailFormulaireEssai(), { nomEntreprise: "Gestion Exemple inc." }, {});
  assert.equal(pdf.subarray(0, 4).toString(), "%PDF");
  assert.equal((await PDFDocument.load(pdf)).getPageCount(), 8);
  const long = await bailFormulaire(bailFormulaireEssai({ conditions: "Condition très longue. ".repeat(80) }), {}, {});
  assert.equal((await PDFDocument.load(long)).getPageCount(), 9, "annexe ajoutée");
});

// ---------- Visuel : ciel, saison, fenêtres de la rue (lib/immobilierVisuel.js) ----------

test("Rue illustrée : moment de la journée et saison au Québec", () => {
  const a = (iso) => momentQuebec(new Date(iso));
  assert.equal(a("2026-11-27T13:00:00Z").moment, "matin", "8 h en novembre");
  assert.equal(a("2026-11-27T17:00:00Z").moment, "jour", "midi");
  assert.equal(a("2026-11-27T20:30:00Z").moment, "soir", "15 h 30 : le soleil se couche tôt en novembre");
  assert.equal(a("2026-11-28T03:00:00Z").moment, "nuit", "22 h");
  assert.equal(a("2026-07-15T23:00:00Z").moment, "jour", "19 h en juillet : encore le jour");
  assert.equal(a("2026-11-28T03:00:00Z").salutation, "Bonsoir");
  assert.equal(a("2026-11-27T17:00:00Z").salutation, "Bonjour");
  assert.equal(a("2026-01-10T17:00:00Z").saison, "hiver");
  assert.equal(a("2026-07-10T17:00:00Z").saison, "ete");
  assert.equal(a("2026-10-10T17:00:00Z").saison, "automne");
  assert.equal(CONSEILS_MOIS.length, 12, "un conseil par mois");
});

test("Rue illustrée : logements répartis en étages", () => {
  const l = (numero, extra = {}) => ({ id: numero, numero, type: "LOGEMENT", ...extra });
  const triplex = rangeesImmeuble({ type: "PLEX", logements: [l("1"), l("2"), l("3"), { id: "p", numero: "P-1", type: "STATIONNEMENT" }] });
  assert.deepEqual(triplex.rangees.map((r) => r.map((x) => x.numero)), [["1"], ["2"], ["3"]], "triplex : un logement par étage, stationnement ignoré");
  const sixplex = rangeesImmeuble({ type: "PLEX", logements: ["1", "2", "3", "4", "5", "6"].map((n) => l(n)) });
  assert.deepEqual(sixplex.rangees.map((r) => r.length), [2, 2, 2]);
  const mixte = rangeesImmeuble({ type: "MIXTE", logements: [l("A", { type: "COMMERCIAL" }), l("B", { type: "COMMERCIAL" }), l("201"), l("202")] });
  assert.ok(mixte.commercesAuRc, "commerces au rez-de-chaussée");
  assert.deepEqual(mixte.rangees.map((r) => r.map((x) => x.numero)), [["A", "B"], ["201"], ["202"]], "logements au-dessus, un par étage comme un plex");
  const etages = rangeesImmeuble({ type: "PLEX", logements: [l("3", { etage: "2" }), l("1", { etage: "RC" }), l("SS", { etage: "Sous-sol" }), l("2", { etage: "1" })] });
  assert.deepEqual(etages.rangees.map((r) => r.map((x) => x.numero)), [["1"], ["2"], ["3"]], "selon les étages notés");
  assert.deepEqual(etages.sousSol.map((x) => x.numero), ["SS"]);
  assert.deepEqual(rangeesImmeuble({ type: "MAISON", logements: [] }).rangees, [[]], "sans logement : une façade vide");
});

test("Rue illustrée : état de chaque fenêtre", () => {
  const bail = { statut: "ACTIF", dateDebut: jour("2026-07-01"), dateFin: null };
  assert.equal(etatLogement(null), "VACANT");
  assert.equal(etatLogement(bail, { enRetard: 50 }), "RETARD");
  assert.equal(etatLogement(bail, { enRetard: 0 }), "OK");
});

test("Adresses au format de l'appli (Immobilier, Copropriété)", async () => {
  const { normaliserFicheAdresse, decouperAdresse } = await import("../lib/adresse.js");
  assert.deepEqual(
    normaliserFicheAdresse({ adresse: "220 rue Richelieu", ville: "Saint-Jean-sur-Richelieu", province: "Québec", codePostal: "j3b6y3" }),
    { adresse: "220 rue Richelieu", ville: "Saint-Jean-sur-Richelieu", province: "QC", codePostal: "J3B 6Y3" },
  );
  assert.equal(normaliserFicheAdresse({ adressePostale: null, ville: null, province: "QC", codePostal: null }, { adresse: "adressePostale" }).province, null, "pas de province seule");
  assert.deepEqual(decouperAdresse("145 rue du Quai, Saint-Jean-sur-Richelieu (Québec) J3B 6X2"), { adresse: "145 rue du Quai", ville: "Saint-Jean-sur-Richelieu", province: "QC", codePostal: "J3B 6X2" }, "adresse écrite d'un bloc répartie");
  assert.deepEqual(separerAdresse("4-1180 rue Saint-Jacques"), ["4-1180", "rue Saint-Jacques"]);
});

test("Bail officiel du TAL : adresse de départ du formulaire", () => {
  assert.equal(debutFormulaire("https://formulaires.mtess.gouv.qc.ca/fr/Form/510000/53000BAIL/0/JWH9yPPDpkCUShJzH1pdig"), URL_FORMULAIRE_TAL);
  assert.equal(debutFormulaire(` ${URL_FORMULAIRE_TAL} `), URL_FORMULAIRE_TAL);
  assert.equal(debutFormulaire(`${URL_FORMULAIRE_TAL}?etape=3#haut`), URL_FORMULAIRE_TAL);
  assert.equal(debutFormulaire("https://www.tal.gouv.qc.ca/fr/bail-electronique"), null);
  assert.equal(debutFormulaire("http://formulaires.mtess.gouv.qc.ca/fr/Form/510000/53000BAIL/0/x"), null);
  assert.equal(debutFormulaire("pas une adresse"), null);
});

// ---------- Modèles de lettres (lib/modelesImmo.js) ----------
const { valeursModele, remplirModeleImmo, aCompleter, validerModele, MODELES_DEPART, CHAMPS_MODELE } = await import("../lib/modelesImmo.js");
const bailModele = {
  id: "b1", loyer: 1250, jourPaiement: 1, dateDebut: jour("2026-07-01"), dateFin: jour("2027-06-30"),
  logement: { numero: "201", type: "LOGEMENT", immeuble: { nom: "Le Richelieu", adresse: "145 rue du Quai", ville: "Saint-Jean-sur-Richelieu", codePostal: "J3B 6X2" } },
  locataires: [{ id: "l1", nom: "Marie Tremblay" }, { id: "l2", nom: "Luc Gagnon" }],
  charges: [loyer("2026-11-01", 1250), loyer("2026-12-01", 1250)], paiements: [{ date: jour("2026-11-03"), montant: 1250 }],
};
const entrepriseModele = { nomEntreprise: "Gestion Riviera", ville: "Saint-Jean-sur-Richelieu", telephone: "450 555-1234", personneResponsable: "Julie Roy" };

test("Modèles de lettres : champs remplis avec le bail", () => {
  const v = valeursModele(bailModele, entrepriseModele, "2026-12-05");
  assert.equal(v.locataires, "Marie Tremblay et Luc Gagnon");
  assert.equal(v.date, "5 décembre 2026");
  assert.equal(v.jour_paiement, "1er");
  assert.equal(v.date_debut, "1er juillet 2026");
  assert.match(v.adresse_logement, /145 rue du Quai/);
  assert.equal(v.signataire, "Julie Roy");
  const t = remplirModeleImmo("Bonjour {locataires}, loyer {loyer} le {jour_paiement}. {inconnu} {courriel_entreprise}", v);
  assert.match(t, /^Bonjour Marie Tremblay et Luc Gagnon, loyer 1[\s\u00a0\u202f]?250,00[\s\u00a0\u202f]?\$ le 1er\. \{inconnu\} \[Courriel de l'entreprise \?\]$/);
  assert.deepEqual(aCompleter(t), ["[Courriel de l'entreprise ?]"]);
});

test("Modèles de lettres : départ valides, champs connus", () => {
  for (const m of MODELES_DEPART) {
    assert.ok(!validerModele(m).erreur, m.nom);
    assert.equal(validerModele(m).modele.id, m.id);
    for (const [, cle] of m.contenu.matchAll(/\{([a-z_]+)\}/g)) assert.ok(Object.hasOwn(CHAMPS_MODELE, cle), `{${cle}} inconnu dans « ${m.nom} »`);
  }
  assert.ok(validerModele({ nom: " ", contenu: "x" }).erreur);
  assert.ok(validerModele({ nom: "A", contenu: "  " }).erreur);
  const n = validerModele({ nom: "Avis", contenu: "Texte", signature: "N_IMPORTE", categorie: "TAXES" }).modele;
  assert.equal(n.signature, "AUCUNE");
  assert.equal(n.categorie, "AVIS");
  assert.match(n.id, /^m-/);
});

test("Modèles de lettres : PDF, avec et sans cases de signature", async () => {
  const fonction = TYPES_DOCUMENTS_GENERES.MODELE.fonction;
  const texte = remplirModeleImmo(MODELES_DEPART[0].contenu, valeursModele(bailModele, entrepriseModele, "2026-12-05"));
  for (const signature of ["AUCUNE", "LOCATAIRES", "PARTIES"]) {
    const pdf = await fonction(bailModele, entrepriseModele, { dateAvis: jour("2026-12-05"), titre: "Entente de paiement", texte, signature });
    const lu = await PDFDocument.load(pdf);
    assert.ok(lu.getPageCount() >= 1, signature);
  }
  const signee = await fonction(bailModele, entrepriseModele, {
    dateAvis: jour("2026-12-05"), titre: "Entente", texte, signature: "PARTIES",
    signatures: [{ statut: "SIGNE", role: "LOCATAIRE", locataireId: "l1", reponduLe: new Date(), signature: "" }],
    certificat: { titre: "Entente", documentId: "d1", empreinte: "abc", signatures: [{ role: "LOCATAIRE", nom: "Marie Tremblay", statut: "SIGNE" }], finaliseLe: new Date() },
  });
  assert.ok((await PDFDocument.load(signee)).getPageCount() >= 2, "certificat ajouté");
});

test("Poste de la facture d'une réparation", () => {
  assert.equal(posteReparation({ categorie: "PLOMBERIE" }), "REPARATIONS");
  assert.equal(posteReparation({ categorie: "TERRAIN" }), "DENEIGEMENT");
  assert.equal(posteReparation({ categorie: "TOITURE", immobilisation: true, poste: "ENTRETIEN" }), "IMMOBILISATION", "travaux majeurs : toujours amortis");
  assert.equal(posteReparation({ categorie: "TERRAIN", poste: "HONORAIRES" }), "HONORAIRES", "le poste choisi passe avant la catégorie");
  assert.equal(posteReparation({ poste: "TAXES_MUNICIPALES" }), "REPARATIONS", "un poste qui n'est pas offert est ignoré");
  assert.equal(posteReparation({ poste: "IMMOBILISATION" }), "REPARATIONS", "l'immobilisation suit la case, pas le poste");
  assert.ok(POSTES_REPARATION.every((p) => POSTES_IMMO.includes(p)));
  assert.equal(POSTES_IMMO.find((p) => p.code === "REPARATIONS").nom, "Immeubles — réparations", "nom du compte inchangé (les livres le retrouvent)");
});

test("Taxes d'une facture de fournisseur : comprises, récupérables ou non", () => {
  assert.deepEqual(taxesIncluses(1149.75), { tps: 50, tvq: 99.75 });
  assert.deepEqual(taxesIncluses(0), { tps: 0, tvq: 0 });
  assert.deepEqual(partagerTaxes({ tps: 50, tvq: 99.75 }, 0), { tps: 0, tvq: 0, tpsNonRecuperable: 50, tvqNonRecuperable: 99.75 }, "loyer résidentiel : rien de récupérable");
  assert.deepEqual(partagerTaxes({ tps: 50, tvq: 99.75 }, 100), { tps: 50, tvq: 99.75, tpsNonRecuperable: 0, tvqNonRecuperable: 0 });
  const p = partagerTaxes({ tps: 50, tvq: 99.75 }, 40);
  assert.equal(p.tps + p.tpsNonRecuperable, 50);
  assert.equal(Math.round((p.tvq + p.tvqNonRecuperable) * 100) / 100, 99.75, "les deux parts refont la taxe payée");
  assert.deepEqual(lireTaxesFacture({}, 1149.75), { tps: 50, tvq: 99.75 }, "non indiquées : calculées du montant");
  assert.deepEqual(lireTaxesFacture({ avecTaxes: false }, 500), { tps: 0, tvq: 0 }, "fournisseur non inscrit");
  assert.deepEqual(lireTaxesFacture({ tps: "49,99", tvq: "99,70" }, 1149.75), { tps: 49.99, tvq: 99.7 });
  assert.ok(lireTaxesFacture({ tps: 600, tvq: 600 }, 1000).erreur);
  assert.equal(partSuggeree([{ type: "LOGEMENT", loyer: 1000 }, { type: "LOGEMENT", loyer: 1000 }, { type: "COMMERCIAL", loyer: 2000 }]), 50);
  assert.equal(partSuggeree([{ type: "LOGEMENT" }, { type: "COMMERCIAL" }, { type: "LOGEMENT" }, { type: "STATIONNEMENT" }]), 33, "sans loyers : nombre de locaux");
  assert.equal(partSuggeree([{ type: "LOGEMENT", loyer: 900 }]), 0);
});

test("Statut d'une réparation ou d'un bon de travail qui suit tout seul", () => {
  const I = STATUTS_AUTO.immo, C = STATUTS_AUTO.copro;
  const maintenant = new Date("2026-12-06T15:00:00Z");
  assert.equal(statutAutomatique({ statut: "NOUVELLE" }, I, maintenant), "NOUVELLE");
  assert.equal(statutAutomatique({ statut: "NOUVELLE", datePrevue: "2026-12-10T12:00:00Z" }, I, maintenant), "PLANIFIEE", "date prévue : planifiée");
  assert.equal(statutAutomatique({ statut: "NOUVELLE", bonEnvoyeLe: maintenant }, I, maintenant), "PLANIFIEE", "bon de commande envoyé : planifiée");
  assert.equal(statutAutomatique({ statut: "PLANIFIEE", datePrevue: "2026-12-06T12:00:00Z" }, I, maintenant), "EN_COURS", "jour prévu venu : en cours");
  assert.equal(statutAutomatique({ statut: "A_PLANIFIER", datePrevue: "2026-12-01T12:00:00Z" }, C, maintenant), "EN_COURS");
  assert.equal(statutAutomatique({ statut: "TERMINEE", datePrevue: "2026-12-01T12:00:00Z" }, I, maintenant), "TERMINEE", "terminée ne bouge plus");
  assert.equal(statutAutomatique({ statut: "ANNULE", datePrevue: "2026-12-01T12:00:00Z" }, C, maintenant), "ANNULE");
  assert.equal(statutApresFacture({ statut: "NOUVELLE" }, true, I, maintenant), "TERMINEE", "facture : travaux terminés");
  assert.equal(statutApresFacture({ statut: "NOUVELLE" }, false, I, maintenant), "EN_COURS", "facture d'acompte : en cours");
  assert.equal(statutApresFacture({ statut: "TERMINE" }, false, C, maintenant), "TERMINE");
  assert.equal(statutApresFacture({ statut: "ANNULEE" }, true, I, maintenant), "ANNULEE");
});

// ---------- Saison des renouvellements (Baux → Renouvellements) ----------

const bailSaison = (x = {}) => ({ statut: "ACTIF", dateDebut: "2026-07-01T12:00:00Z", dateFin: "2027-06-30T12:00:00Z", loyer: 1000, ...x });
const le = (d) => new Date(`${d}T15:00:00Z`);

test("Étape du renouvellement : à préparer, à envoyer, hors saison", () => {
  assert.equal(etapeRenouvellement(bailSaison(), le("2026-12-08")).code, "A_PREPARER", "période d'avis (1er janvier) dans 24 jours");
  assert.equal(etapeRenouvellement(bailSaison({ dateFin: "2027-12-31T12:00:00Z" }), le("2026-12-08")), null, "période dans plus de 120 jours : hors saison");
  assert.equal(etapeRenouvellement(bailSaison({ dateFin: null }), le("2026-12-08")), null, "durée indéterminée");
  assert.equal(etapeRenouvellement(bailSaison({ statut: "TERMINE" }), le("2026-12-08")), null);
  const e = etapeRenouvellement(bailSaison(), le("2027-02-01"));
  assert.equal(e.code, "A_ENVOYER");
  assert.equal(e.renouvelable, false);
  assert.equal(etapeRenouvellement(bailSaison(), le("2027-04-15")).code, "RECONDUIT", "fenêtre passée sans avis");
});

test("Étape du renouvellement : réponse attendue, réputé accepté, réponses", () => {
  const envoye = bailSaison({ avisEnvoyeLe: "2027-01-10T12:00:00Z", nouveauLoyer: 1030 });
  const attente = etapeRenouvellement(envoye, le("2027-02-01"));
  assert.equal(attente.code, "EN_ATTENTE");
  assert.equal(attente.finReponse.toISOString().slice(0, 10), "2027-02-15", "un mois de réponse + 5 jours de livraison");
  assert.equal(attente.loyerSuivant, 1030);
  const repute = etapeRenouvellement(envoye, le("2027-02-20"));
  assert.equal(repute.code, "REPUTE", "le silence vaut acceptation");
  assert.equal(repute.loyerSuivant, 1030);
  const refus = etapeRenouvellement({ ...envoye, reponseAvis: "REFUSE", reponseAvisLe: "2027-01-20T12:00:00Z" }, le("2027-02-01"));
  assert.equal(refus.code, "REFUSE");
  assert.equal(refus.loyerSuivant, 1000, "refus : loyer actuel tant que le TAL n'a pas fixé le loyer");
  assert.equal(refus.limiteRefus.toISOString().slice(0, 10), "2027-02-20", "un mois depuis le refus pour aller au TAL");
  assert.equal(limiteRefusTal({ ...envoye, reponseAvis: "ACCEPTE" }), null);
  assert.equal(limiteRefusTal({ ...envoye, reponseAvis: "REFUSE" }).toISOString().slice(0, 10), "2027-03-15", "sans date de refus : fin du délai de réponse + un mois");
  // Dans les 30 jours avant la fin : à renouveler, sauf si le locataire quitte
  assert.equal(etapeRenouvellement({ ...envoye, reponseAvis: "ACCEPTE" }, le("2027-06-10")).renouvelable, true);
  assert.equal(etapeRenouvellement({ ...envoye, reponseAvis: "QUITTE" }, le("2027-06-10")).renouvelable, false);
  assert.equal(etapeRenouvellement(envoye, le("2027-06-10")).code, "REPUTE");
  assert.equal(etapeRenouvellement(envoye, le("2027-06-10")).renouvelable, true, "réputé accepté : renouvelable au nouveau loyer");
});

test("Saison : baux classés par étape, loyer suggéré, bail suivant", () => {
  const baux = [
    bailSaison({ id: "b1" }),
    bailSaison({ id: "b2", avisEnvoyeLe: "2026-11-20T12:00:00Z", dateFin: "2027-04-30T12:00:00Z", nouveauLoyer: 1040 }),
    bailSaison({ id: "b3", dateFin: "2027-12-31T12:00:00Z" }),
    bailSaison({ id: "b4", dateFin: "2027-05-31T12:00:00Z" }),
  ];
  const s = saisonRenouvellements(baux, le("2026-12-08"));
  assert.deepEqual(s.lignes.map((l) => l.bail.id), ["b4", "b1", "b2"], "à préparer (par date de fin), puis réponse attendue ; b3 hors saison");
  assert.deepEqual(s.parEtape, { A_PREPARER: 2, EN_ATTENTE: 1 });
  assert.equal(s.renouvelables, 0);
  const sugg = loyerSuggere(bailSaison({ dateFin: "2027-03-31T12:00:00Z" }), {}, le("2026-12-08"));
  assert.equal(sugg.periode, 2026, "hausse au 1er avril 2027 : période 2026 du TAL");
  assert.equal(sugg.montant, 1031, "3,1 % de 1 000 $");
  assert.equal(loyerSuggere(bailSaison(), {}, le("2026-12-08")).montant, undefined, "pourcentage 2027 pas encore publié");
  assert.equal(loyerSuggere(bailSaison(), { 2027: 2.5 }, le("2026-12-08")).montant, 1025, "pourcentage inscrit dans l'appli");
  const suivant = datesRenouvellement(bailSaison());
  assert.equal(suivant.dateDebut.toISOString().slice(0, 10), "2027-07-01");
  assert.equal(suivant.dateFin.toISOString().slice(0, 10), "2028-06-30");
});

// ---------- Relocation (À louer) ----------

test("Bail actuel et bail suivant d'un logement reloué", () => {
  const ancien = { id: "a", statut: "ACTIF", dateDebut: "2025-07-01T12:00:00Z", dateFin: "2026-12-31T12:00:00Z", reponseAvis: "QUITTE" };
  const nouveau = { id: "n", statut: "ACTIF", dateDebut: "2027-01-01T12:00:00Z", dateFin: "2027-12-31T12:00:00Z" };
  const logement = { baux: [nouveau, ancien] };
  assert.equal(bailActuel(logement, le("2026-12-08")).id, "a", "le bail en vigueur, pas le prochain");
  assert.equal(bailSuivant(logement, le("2026-12-08")).id, "n");
  assert.equal(bailActuel(logement, le("2027-01-02")).id, "n", "le bail suivant a commencé");
  assert.equal(bailSuivant(logement, le("2027-01-02")), null);
  assert.equal(bailActuel({ baux: [nouveau] }, le("2026-12-08")).id, "n", "seul bail : même s'il n'a pas commencé");
  assert.equal(bailActuel({ baux: [{ ...ancien, statut: "TERMINE" }] }), null);
});

test("Logements à relouer : vacants, locataire qui part, sans annonce en cours", () => {
  const l = (id, x = {}) => ({ id, type: "LOGEMENT", baux: [], annonces: [], ...x });
  const actif = (x = {}) => ({ id: `b-${Math.random()}`, statut: "ACTIF", dateDebut: "2026-07-01T12:00:00Z", dateFin: "2027-06-30T12:00:00Z", ...x });
  const liste = logementsALouer([
    l("vacant"),
    l("quitte", { baux: [actif({ reponseAvis: "QUITTE" })] }),
    l("reste", { baux: [actif()] }),
    l("depart", { baux: [actif({ terminaisonLe: "2027-01-31T12:00:00Z" })] }),
    l("annonce", { annonces: [{ statut: "PUBLIEE" }] }),
    l("ancienne", { annonces: [{ statut: "LOUEE" }, { statut: "RETIREE" }] }),
    l("stat", { type: "STATIONNEMENT" }),
    l("reloue", { baux: [actif({ reponseAvis: "QUITTE" }), actif({ dateDebut: "2027-07-01T12:00:00Z", dateFin: "2028-06-30T12:00:00Z" })] }),
  ], le("2026-12-08"));
  assert.deepEqual(liste.map((x) => x.logement.id), ["vacant", "ancienne", "depart", "quitte"], "les plus tôt libres d'abord ; ni annonce en cours, ni stationnement, ni bail suivant signé");
  assert.equal(liste[0].raison, "VACANT");
  assert.equal(liste[2].libreLe.toISOString().slice(0, 10), "2027-02-01", "libre le lendemain du départ");
  assert.equal(liste[3].libreLe.toISOString().slice(0, 10), "2027-07-01", "libre le lendemain de la fin du bail");
});

test("Annonce préremplie et dates du bail du candidat retenu", () => {
  const d = annonceParDefaut(
    { type: "LOGEMENT", pieces: "4 ½", loyerVise: null },
    { immeuble: { nom: "Édifice", ville: "Chambly" }, dernierBail: { loyer: 1010, nouveauLoyer: 1050, services: "CHAUFFAGE", animaux: "INTERDITS", stationnementExterieur: 1 }, libreLe: new Date("2027-07-01T12:00:00Z") },
    le("2026-12-08"),
  );
  assert.equal(d.titre, "4 ½ à louer — Chambly");
  assert.equal(d.loyer, 1050, "nouveau loyer proposé au dernier bail");
  assert.equal(d.services, "CHAUFFAGE");
  assert.equal(d.stationnement, "1 place");
  assert.equal(annonceParDefaut({ type: "LOGEMENT", loyerVise: 1225 }, { dernierBail: { loyer: 1150 } }).loyer, 1225, "le loyer visé passe en premier");
  assert.equal(annonceParDefaut({ type: "COMMERCIAL", numero: "A" }, {}).titre, "Local commercial à louer");
  const dates = datesNouveauBail({ disponibleLe: "2027-07-01T12:00:00Z", dureeMois: 12 }, le("2026-12-08"));
  assert.equal(dates.dateDebut.toISOString().slice(0, 10), "2027-07-01");
  assert.equal(dates.dateFin.toISOString().slice(0, 10), "2028-06-30");
  const passe = datesNouveauBail({ disponibleLe: "2026-11-01T12:00:00Z", dureeMois: 6 }, le("2026-12-08"));
  assert.equal(passe.dateDebut.toISOString().slice(0, 10), "2026-12-08", "disponibilité passée : aujourd'hui");
  assert.equal(passe.dateFin.toISOString().slice(0, 10), "2027-06-07");
  assert.equal(disponibiliteLisible("2027-07-01T12:00:00Z", le("2026-12-08")), "Libre le 1er juillet 2027");
  assert.equal(disponibiliteLisible("2026-12-01T12:00:00Z", le("2026-12-08")), "Libre dès maintenant");
  const faits = faitsAnnonce({ dureeMois: 12, animaux: "INTERDITS", stationnement: "1 place" }, { pieces: "4 ½", etage: "2", superficie: 850 }).map((f) => f.texte);
  assert.deepEqual(faits, ["4 ½", "850 pi²", "2e étage", "Stationnement : 1 place", "Animaux : interdits", "Bail de 12 mois"]);
});

test("Demande d'un candidat : validation, consentement au crédit, robots", () => {
  const maintenant = le("2026-12-08");
  const ok = validerDemande({ nom: "  Émilie   Gauthier ", courriel: "Emilie@Example.com", occupants: "2", emmenagementLe: "2027-01-01", message: "Bonjour" }, maintenant);
  assert.equal(ok.data.nom, "Émilie Gauthier");
  assert.equal(ok.data.courriel, "emilie@example.com");
  assert.equal(ok.data.occupants, 2);
  assert.equal(ok.data.emmenagementLe.toISOString().slice(0, 10), "2027-01-01");
  assert.equal(ok.data.dateNaissance, null, "pas de date de naissance sans consentement");
  assert.equal(validerDemande({ nom: "Luc", dateNaissance: "1990-01-01", telephone: "450 555-0101" }).data.dateNaissance, null, "date de naissance ignorée sans consentement");
  assert.ok(validerDemande({ nom: "Luc" }).erreur, "un courriel ou un téléphone");
  assert.ok(validerDemande({ nom: "L", courriel: "l@x.ca" }).erreur, "nom");
  assert.ok(validerDemande({ nom: "Luc", courriel: "pas-un-courriel" }).erreur);
  assert.ok(validerDemande({ nom: "Luc", telephone: "555-01" }).erreur, "10 chiffres");
  assert.ok(validerDemande({ nom: "Luc", courriel: "l@x.ca", occupants: "0" }).erreur);
  assert.ok(validerDemande({ nom: "Luc", courriel: "l@x.ca", emmenagementLe: "2027-02-30" }).erreur, "date impossible");
  assert.ok(validerDemande({ nom: "Luc", courriel: "l@x.ca", consentementCredit: true }, maintenant).erreur, "consentement : date de naissance demandée");
  assert.ok(validerDemande({ nom: "Luc", courriel: "l@x.ca", consentementCredit: true, dateNaissance: "2015-01-01" }, maintenant).erreur, "18 ans au moins");
  assert.equal(validerDemande({ nom: "Luc", courriel: "l@x.ca", consentementCredit: true, dateNaissance: "1990-05-04" }, maintenant).data.dateNaissance.toISOString().slice(0, 10), "1990-05-04");
  assert.deepEqual(validerDemande({ nom: "Robot", courriel: "r@x.ca", site: "http://spam" }), { robot: true }, "case piège remplie");
  assert.equal(validerDemande({ nom: "Luc", courriel: "l@x.ca", message: "x".repeat(5000) }).data.message.length, 2000);
});

test("Demandes dans l'ordre de travail et leur résumé", () => {
  const c = [
    { id: "r", statut: "REFUSE", creeLe: "2026-12-01" },
    { id: "v2", statut: "VISITE", visiteLe: "2026-12-12T23:00:00Z", creeLe: "2026-12-02" },
    { id: "n2", statut: "NOUVEAU", creeLe: "2026-12-05" },
    { id: "v1", statut: "VISITE", visiteLe: "2026-12-10T23:00:00Z", creeLe: "2026-12-03" },
    { id: "n1", statut: "NOUVEAU", creeLe: "2026-12-04" },
    { id: "d", statut: "DESISTE", creeLe: "2026-12-01" },
  ];
  assert.deepEqual(ordreCandidats(c).map((x) => x.id), ["n1", "n2", "v1", "v2", "r", "d"]);
  const r = resumeCandidats(c);
  assert.equal(r.total, 6);
  assert.equal(r.aTraiter, 2);
  assert.equal(r.visites, 2);
});

const { memeNom, representantDistinct } = await import("../lib/representant.js");
test("représentant au même nom que le locateur : omis (pas deux fois le même nom)", () => {
  assert.equal(memeNom("Peter Geneus", "  PETER  géneus. "), true);
  assert.equal(memeNom("", ""), false);
  assert.equal(representantDistinct("Peter Geneus", "Peter Geneus"), "");
  assert.equal(representantDistinct("Peter Geneus", ["Gestion Genius inc.", "peter geneus"]), "");
  assert.equal(representantDistinct("Peter Geneus", "Gestion Genius inc."), "Peter Geneus");
  assert.equal(representantDistinct("", "Gestion Genius inc."), "");
});

const {
  loyersPrevus, previsionImmeuble, reelImmeuble, prevuReelImmo, budgetImmoDepuisReel, lirePostesImmo, lignesDepuisImmo,
} = await import("../lib/immobilierBudgetCalculs.js");
const { moisExercice: moisExerciceBudget } = await import("../lib/budgetCalculs.js");
test("budget d'immeuble : loyers prévus d'après les baux (bail, reconduction, vacant, bail suivant)", () => {
  const logements = [
    { id: "A", immeubleId: "I", baux: [ // bail jusqu'au 30 juin, reconduit au nouveau loyer
      { id: "a1", dateDebut: "2026-07-01", dateFin: "2027-06-30", loyer: 1000, nouveauLoyer: 1050, statut: "ACTIF" },
    ] },
    { id: "B", immeubleId: "I", baux: [ // le locataire quitte : vacant, puis reloué en septembre
      { id: "b1", dateDebut: "2026-07-01", dateFin: "2027-06-30", loyer: 900, statut: "ACTIF", reponseAvis: "QUITTE" },
      { id: "b2", dateDebut: "2027-09-01", dateFin: "2028-08-31", loyer: 980, statut: "ACTIF" },
    ] },
    { id: "C", immeubleId: "I", baux: [ // refuse la hausse : reconduit au loyer actuel
      { id: "c1", dateDebut: "2026-07-01", dateFin: "2027-06-30", loyer: 800, nouveauLoyer: 840, statut: "ACTIF", reponseAvis: "REFUSE" },
    ] },
  ];
  const { parImmeuble, parLogement } = loyersPrevus(logements, 2027);
  assert.equal(parLogement.A[5].etat, "BAIL");
  assert.equal(parLogement.A[6].etat, "RECONDUIT");
  assert.equal(parLogement.A[6].loyer, 1050);
  assert.equal(parLogement.B[6].etat, "VACANT");
  assert.equal(parLogement.B[8].loyer, 980);
  assert.equal(parLogement.C[11].loyer, 800);
  assert.equal(parImmeuble.I[0], 2700);
  assert.equal(parImmeuble.I[7], 1050 + 800);
  assert.equal(parImmeuble.I[11], 1050 + 980 + 800);
});
test("budget d'immeuble : prévision, inoccupation, montant saisi et travaux majeurs à part", () => {
  const loyersMois = Array(12).fill(2000);
  const p = previsionImmeuble({ loyers: null, vacance: 5, autresRevenus: 1200, postes: { ASSURANCE: 2400, TAXES_MUNICIPALES: 6000, IMMOBILISATION: 15000 } }, loyersMois);
  assert.equal(p.auto, true);
  assert.equal(p.loyersBruts, 24000);
  assert.equal(p.inoccupation, 1200);
  assert.equal(p.loyers[0], 1900);
  assert.equal(p.revenus, 22800 + 1200);
  assert.equal(p.depenses, 8400);
  assert.equal(p.resultat, 24000 - 8400);
  assert.equal(p.investissements, 15000);
  assert.equal(p.postes.IMMOBILISATION, undefined);
  const s = previsionImmeuble({ loyers: 30000, vacance: 0, postes: {} }, loyersMois);
  assert.equal(s.auto, false);
  assert.equal(s.loyersBruts, 30000);
});
test("budget d'immeuble : prévu et réel à date, réel de l'an passé comme départ", () => {
  const prevision = previsionImmeuble({ loyers: null, vacance: 0, autresRevenus: 0, postes: { ASSURANCE: 1200, ENTRETIEN: 1200 } }, Array(12).fill(1000));
  const reel = reelImmeuble({
    charges: [{ type: "LOYER", montant: 1000, date: "2027-01-01" }, { type: "LOYER", montant: 1000, date: "2027-02-01" }, { type: "FRAIS", montant: 50, date: "2027-02-10" }, { type: "LOYER", montant: 1000, date: "2026-12-01" }],
    depenses: [{ categorie: "ASSURANCE", montant: 1200, date: "2027-01-15" }],
    reparations: [{ poste: "ENTRETIEN", coutReel: 100, date: "2027-02-20" }, { poste: "IMMOBILISATION", coutReel: 5000, date: "2027-02-20" }],
  }, 2027);
  assert.equal(reel.loyers[0], 1000);
  assert.equal(reel.loyers[11], 0);
  const a = prevuReelImmo([prevision], [reel], 1); // fin février
  const loyers = a.lignes.find((l) => l.code === "LOYERS");
  assert.equal(loyers.aDate, 2000);
  assert.equal(loyers.reelADate, 2000);
  assert.equal(loyers.etat, "CONFORME");
  const assurance = a.lignes.find((l) => l.code === "ASSURANCE");
  assert.equal(assurance.aDate, 200);
  assert.equal(assurance.etat, "DEFAVORABLE"); // payée d'un coup en janvier
  assert.ok(a.lignes.some((l) => l.code === "AUTRES_REVENUS"));
  assert.equal(a.investissements.reel, 5000);
  assert.equal(a.resultat.reelADate, 2050 - 1300);
  assert.equal(prevuReelImmo([prevision], [reel], -1).resultat.etat, "A_VENIR");
  const d = budgetImmoDepuisReel(reel, 10);
  assert.equal(d.loyers, null);
  assert.equal(d.postes.ASSURANCE, 1320);
  assert.equal(d.postes.IMMOBILISATION, 5500);
  assert.equal(d.autresRevenus, 55);
  assert.deepEqual(lirePostesImmo({ ASSURANCE: "1200,50", ENTRETIEN: "" }).postes, { ASSURANCE: 1200.5 });
  assert.ok(lirePostesImmo({ X: 1 }).erreur);
  assert.ok(lirePostesImmo({ ASSURANCE: -1 }).erreur);
});
test("budget d'immeuble relié au budget comptable : comptes, mois de l'exercice, sans les travaux majeurs", () => {
  const p1 = previsionImmeuble({ loyers: 12000, vacance: 0, autresRevenus: 600, postes: { ASSURANCE: 1200, IMMOBILISATION: 9000 } });
  const p2 = previsionImmeuble({ loyers: 24000, vacance: 0, autresRevenus: 0, postes: { ASSURANCE: 2400 } });
  const comptes = { revenus: "r", autresRevenus: "ar", postes: { ASSURANCE: "as", AUTRE: "au", REPARATIONS: "rep" } };
  const civil = lignesDepuisImmo({ budgets: [{ annee: 2027, prevision: p1 }, { annee: 2027, prevision: p2 }], exercice: moisExerciceBudget(2027, 1), comptes });
  assert.equal(civil.budgets, 2);
  assert.equal(civil.lignes.r[0], 3000);
  assert.equal(civil.lignes.ar[0], 50);
  assert.equal(civil.lignes.as[11], 300);
  assert.equal(civil.lignes.rep, undefined);
  assert.ok(civil.ids.includes("rep"));
  // exercice d'avril 2027 à mars 2028 : avril à décembre de 2027, puis 2028
  const decale = lignesDepuisImmo({ budgets: [{ annee: 2027, prevision: p1 }, { annee: 2028, prevision: p2 }], exercice: moisExerciceBudget(2027, 4), comptes });
  assert.equal(decale.lignes.r[0], 1000);
  assert.equal(decale.lignes.r[9], 2000);
  assert.equal(decale.lignes.r.reduce((s, v) => s + v, 0), 9 * 1000 + 3 * 2000);
});

await Promise.all(asynchrones);
console.log(`\n${reussis} test${reussis > 1 ? "s" : ""} réussi${reussis > 1 ? "s" : ""}${process.exitCode ? " — des tests ont échoué" : ""}.`);
