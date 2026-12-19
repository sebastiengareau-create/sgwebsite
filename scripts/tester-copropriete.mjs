// Vérifie les calculs de la Copropriété reliée à la comptabilité et de sa
// rue illustrée : répartition d'une cotisation entre les fonds selon le
// budget (lib/coproprieteCompta.js), état de chaque unité et bâtiments mis
// en immeubles (lib/coproprieteVisuel.js), unité nommée avec son bâtiment
// quote-part détenue par bâtiment, liste « À faire » du tableau de bord,
// charges en retard de l'avis de retard et relevé de compte
// (lib/coproprieteCalculs.js), voix, quorum et majorités des assemblées
// (lib/assembleesCalculs.js), participation et vote à distance.
//
//   node scripts/tester-copropriete.mjs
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
const { partsCotisation } = await import("../lib/coproprieteCompta.js");
const { etatUnite, batimentsPourRue, CONSEILS_MOIS_COPRO } = await import("../lib/coproprieteVisuel.js");
const { rangeesImmeuble } = await import("../lib/immobilierVisuel.js");
const { groupesRepartition, budgetDuGroupe, seulGroupe, repartitionBudget, etatCompteUnite, categorieCompte, posteTravail, POSTES_COPRO, bilanExercice, usageBudget, previsionReel, lirePostesBudget, totalPostes, POSTES_BUDGET_COPRO, soldeFonds, libelleUnite, quotePartParBatiment, aFaireCopro, chargesEnRetard, releveDepuis } = await import("../lib/coproprieteCalculs.js");

const { voixDesUnites, electeurs, quorum, resultatVote, fenetreConvocation, aFaireAssemblee, phraseResultat, presencesEffectives, votesEffectifs, etatDistance, peutVoterADistance } = await import("../lib/assembleesCalculs.js");
const { echeanceCarnet, anneeRemplacement, etatRemplacement, planRemplacements, aFaireCarnet } = await import("../lib/carnetCalculs.js");
const { validerReglagesInterac, validerDeclaration, doublonDeclaration, BANQUES_INTERAC, montantACopier, messageVirement, texteVirement } = await import("../lib/interacCalculs.js");
const { montantAPrelever, prelevementDu, descriptionMandat, banqueLisible } = await import("../lib/prelevementCalculs.js");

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

const BUDGET = { chargesCourantes: 62400, fondsPrevoyance: 9600, fondsAutoAssurance: 2400 };

test("Cotisation répartie entre les fonds selon le budget", () => {
  assert.deepEqual(partsCotisation(620, BUDGET), { exploitation: 520, prevoyance: 80, autoAssurance: 20 });
  assert.deepEqual(partsCotisation(-620, BUDGET), { exploitation: -520, prevoyance: -80, autoAssurance: -20 }, "un crédit fait l'inverse");
  assert.deepEqual(partsCotisation(100, null), { exploitation: 100, prevoyance: 0, autoAssurance: 0 }, "sans budget : tout à l'exploitation");
  for (const m of [333.33, 1, 0.07, 4521.89]) {
    const p = partsCotisation(m, { chargesCourantes: 10000, fondsPrevoyance: 1000, fondsAutoAssurance: 333 });
    assert.equal(Math.round((p.exploitation + p.prevoyance + p.autoAssurance) * 100) / 100, m, `la somme fait toujours ${m}`);
  }
});

test("État d'une unité dans la rue illustrée : le retard des comptes à recevoir", () => {
  assert.equal(etatUnite({}), "OK");
  assert.equal(etatUnite({ enRetard: 0 }), "OK", "un solde pas encore échu n'est pas un retard");
  assert.equal(etatUnite({ enRetard: 620 }), "RETARD");
  assert.equal(etatUnite({ enRetard: 620, demandes: 1, proprietaires: 0 }), "RETARD", "le retard passe avant le reste");
  assert.equal(etatUnite({ demandes: 1 }), "SURVEILLER");
  assert.equal(etatUnite({ proprietaires: 0 }), "SANS");
  // Même règle que Charges → Comptes à recevoir : la cotisation du mois,
  // due le 1er, est en retard dès le 2 (l'ancien calcul l'ignorait tout le mois)
  const le = (j) => new Date(`${j}T12:00:00Z`);
  const compte = (maintenant) => etatCompteUnite({ charges: [{ date: le("2026-12-01"), montant: 620 }], paiements: [] }, new Date(maintenant));
  assert.equal(etatUnite({ enRetard: compte("2026-12-01T15:00:00Z").enRetard }), "OK", "le 1er : à recevoir");
  assert.equal(etatUnite({ enRetard: compte("2026-12-07T15:00:00Z").enRetard }), "RETARD", "le 7 : en retard, comme aux comptes à recevoir");
  assert.equal(CONSEILS_MOIS_COPRO.length, 12, "un conseil par mois");
});

test("Unité nommée avec son bâtiment quand il y en a plusieurs", () => {
  const u = { numero: "301", batiment: { nom: "Le Pavillon du Canal" } };
  assert.equal(libelleUnite(u, false), "Unité 301", "un seul bâtiment : le numéro suffit");
  assert.equal(libelleUnite(u, true), "Unité 301 · Le Pavillon du Canal");
  assert.equal(libelleUnite(u, true, { mot: "unité" }), "unité 301 · Le Pavillon du Canal");
  assert.equal(libelleUnite(u, true, { mot: "" }), "301 · Le Pavillon du Canal");
  assert.equal(libelleUnite({ numero: "C-1" }, true), "Unité C-1", "sans bâtiment connu");
  assert.equal(libelleUnite(null, true), "");
  assert.equal(seulGroupe([{ batimentId: "a" }, { batimentId: "a" }]), true);
  assert.equal(seulGroupe([{ batimentId: "a" }, { batimentId: "b" }]), false);
});

test("Quote-part détenue : bâtiment par bâtiment, jamais additionnée entre bâtiments", () => {
  const jardins = { batimentId: "j", batiment: { nom: "Les Jardins du Richelieu" } };
  const pavillon = { batimentId: "p", batiment: { nom: "Le Pavillon du Canal" } };
  // Gestion Morin : 104 et 201 aux Jardins, 202 au Pavillon (31 % avant : un total sans sens)
  const groupes = quotePartParBatiment([
    { partDetenue: 100, unite: { ...jardins, quotePart: 6.5 } },
    { partDetenue: 100, unite: { ...jardins, quotePart: 7.5 } },
    { partDetenue: 100, unite: { ...pavillon, quotePart: 17 } },
  ]);
  assert.deepEqual(groupes.map((g) => [g.nom, g.quotePart, g.fractions]), [["Les Jardins du Richelieu", 14, 2], ["Le Pavillon du Canal", 17, 1]]);
  // Indivision : la part détenue de l'unité
  assert.deepEqual(quotePartParBatiment([{ partDetenue: 50, unite: { ...jardins, quotePart: 6.5 } }]).map((g) => g.quotePart), [3.25]);
  assert.deepEqual(quotePartParBatiment([]), []);
});

test("Bâtiments mis en immeubles « condo » pour la rue", () => {
  const unites = [
    { id: "a", numero: "101", type: "LOGEMENT", etage: "1", batimentId: "b1" },
    { id: "b", numero: "201", type: "LOGEMENT", etage: "2", batimentId: "b1" },
    { id: "c", numero: "P-1", type: "STATIONNEMENT", batimentId: "b1" },
    { id: "d", numero: "301", type: "LOGEMENT", batimentId: null },
  ];
  const rue = batimentsPourRue([{ id: "b1", nom: "Phase 1" }], unites);
  assert.deepEqual(rue.map((b) => [b.nom, b.type, b.logements.length]), [["Phase 1", "CONDO", 3], ["Autres unités", "CONDO", 1]]);
  assert.equal(batimentsPourRue([], unites)[0].nom, "La copropriété", "sans bâtiment : un seul immeuble");
  const douze = rangeesImmeuble({ type: "CONDO", logements: Array.from({ length: 12 }, (_, i) => ({ id: String(i), numero: String(101 + i), type: "LOGEMENT" })) });
  assert.deepEqual(douze.rangees.map((r) => r.length), [4, 4, 4], "condo : plusieurs unités par étage");
});

test("Quotes-parts à 100 % par bâtiment, un budget par bâtiment", () => {
  const batiments = [{ id: "A", nom: "Bâtiment A" }, { id: "B", nom: "Bâtiment B" }];
  const unites = [
    { id: "a1", numero: "101", quotePart: 60, batimentId: "A" }, { id: "a2", numero: "102", quotePart: 40, batimentId: "A" },
    { id: "b1", numero: "101", quotePart: 50, batimentId: "B" }, { id: "b2", numero: "102", quotePart: 50, batimentId: "B" },
  ];
  const groupes = groupesRepartition(unites, batiments);
  assert.deepEqual(groupes.map((g) => [g.nom, g.unites.length]), [["Bâtiment A", 2], ["Bâtiment B", 2]]);
  const budgets = [
    { id: "ga", batimentId: "A", annee: 2026, moisDebut: 1, chargesCourantes: 12000 },
    { id: "gb", batimentId: "B", annee: 2026, moisDebut: 1, chargesCourantes: 24000 },
    { id: "gc", batimentId: null, annee: 2026, moisDebut: 1, chargesCourantes: 99999 },
  ];
  const seul = seulGroupe(unites);
  assert.equal(seul, false);
  assert.equal(budgetDuGroupe(budgets, "2026-11", "A", seul).id, "ga");
  assert.equal(budgetDuGroupe(budgets, "2026-11", "B", seul).id, "gb");
  assert.equal(budgetDuGroupe(budgets, "2027-01", "A", seul), null, "aucun budget pour l'exercice suivant");
  assert.equal(budgetDuGroupe(budgets.filter((b) => b.id !== "gb"), "2026-11", "B", seul), null, "un bâtiment sans budget ne prend pas celui de la copropriété");
  // Chaque bâtiment se répartit son propre budget, à 100 %
  const mensuel = Object.fromEntries(groupes.flatMap((g) => repartitionBudget(budgetDuGroupe(budgets, "2026-11", g.batimentId, seul), g.unites).lignes.map((l) => [l.uniteId, l.mensuel])));
  assert.deepEqual(mensuel, { a1: 600, a2: 400, b1: 1000, b2: 1000 });
  assert.equal(repartitionBudget(budgets[0], groupes[0].unites).ecartQp, false, "100 % dans le bâtiment A");
  // Immeuble seul : le budget de la copropriété entière sert toujours
  const seules = unites.filter((u) => u.batimentId === "A");
  assert.equal(budgetDuGroupe([budgets[2]], "2026-11", "A", seulGroupe(seules)).id, "gc");
  assert.equal(budgetDuGroupe(budgets, "2026-11", "A", seulGroupe(seules)).id, "ga", "son propre budget passe d'abord");
  assert.equal(budgetDuGroupe(budgets, "2026-11", null, true).id, "gc", "sans bâtiment : le budget de la copropriété");
});

test("Compte d'une unité : à recevoir, en retard, paiement partiel, payé d'avance", () => {
  const le = (j) => new Date(`${j}T12:00:00Z`);
  const maintenant = new Date("2026-12-06T15:00:00Z");
  const charges = [
    { date: le("2026-10-01"), montant: 500 },
    { date: le("2026-11-01"), montant: 500 },
    { date: le("2026-12-01"), montant: 500 },
  ];
  // Rien de payé : tout est en retard depuis le 1er octobre
  let c = etatCompteUnite({ charges, paiements: [] }, maintenant);
  assert.equal(c.solde, 1500);
  assert.equal(c.enRetard, 1500);
  assert.equal(c.aRecevoir, 0);
  assert.equal(c.joursRetard, 66);
  assert.equal(c.grave, true);
  assert.equal(categorieCompte(c), "RETARD");
  // Paiement partiel de 700 $ : octobre couvert, novembre en partie
  c = etatCompteUnite({ charges, paiements: [{ montant: 700 }] }, maintenant);
  assert.equal(c.solde, 800);
  assert.equal(c.enRetard, 800);
  assert.equal(new Date(c.depuis).toISOString().slice(0, 10), "2026-11-01");
  assert.equal(c.joursRetard, 35);
  // Cotisation de décembre pas encore échue le 1er décembre
  c = etatCompteUnite({ charges, paiements: [{ montant: 1000 }] }, new Date("2026-12-01T15:00:00Z"));
  assert.equal(c.enRetard, 0);
  assert.equal(c.aRecevoir, 500);
  assert.equal(categorieCompte(c), "A_RECEVOIR");
  // Payé en entier, puis d'avance
  assert.equal(categorieCompte(etatCompteUnite({ charges, paiements: [{ montant: 1500 }] }, maintenant)), "A_JOUR");
  c = etatCompteUnite({ charges, paiements: [{ montant: 1600 }] }, maintenant);
  assert.equal(c.solde, -100);
  assert.equal(categorieCompte(c), "AVANCE");
  assert.equal(categorieCompte(undefined), "A_JOUR", "unité sans charge");
});

test("Poste de la facture d'un bon de travail", () => {
  assert.equal(posteTravail({ categorie: "PLOMBERIE" }), "REPARATIONS");
  assert.equal(posteTravail({ categorie: "TERRAIN" }), "DENEIGEMENT");
  assert.equal(posteTravail({ categorie: "MENAGE" }), "MENAGE");
  assert.equal(posteTravail({ categorie: "TOITURE", fondsPrevoyance: true }), "PREVOYANCE", "le fonds de prévoyance passe avant la catégorie");
  assert.equal(posteTravail({ categorie: "TOITURE", fondsPrevoyance: true, poste: "HONORAIRES" }), "HONORAIRES", "le poste choisi passe avant tout");
  assert.equal(posteTravail({ poste: "INCONNU" }), "REPARATIONS", "un code inconnu est ignoré");
  assert.equal(new Set(POSTES_COPRO.map((p) => p.numero)).size, POSTES_COPRO.length, "un compte par poste");
});

test("Dépenses de l'exercice comparées au budget", () => {
  const jour = (x) => new Date(`${x}T12:00:00Z`);
  const budgets = [
    { batimentId: "B1", annee: 2026, moisDebut: 1, chargesCourantes: 10000, fondsPrevoyance: 2000, fondsAutoAssurance: 500 },
    { batimentId: "B2", annee: 2026, moisDebut: 1, chargesCourantes: 4000, fondsPrevoyance: 800, fondsAutoAssurance: 0 },
    { batimentId: "B1", annee: 2025, moisDebut: 1, chargesCourantes: 9000, fondsPrevoyance: 1500, fondsAutoAssurance: 500 },
  ];
  const depenses = [
    { batimentId: "B1", date: jour("2026-01-10"), poste: "ASSURANCES", montant: 6000 },
    { batimentId: "B1", date: jour("2026-03-01"), poste: "ENERGIE", montant: 500 },
    { batimentId: "B2", date: jour("2026-02-01"), poste: "ENERGIE", montant: 300 },
    { batimentId: null, date: jour("2026-04-01"), poste: "HONORAIRES", montant: 1000 }, // commune
    { batimentId: "B1", date: jour("2025-12-31"), poste: "ENERGIE", montant: 999 }, // exercice précédent
  ];
  const travaux = [
    { batimentId: "B1", date: jour("2026-05-01"), categorie: "TOITURE", fondsPrevoyance: true, coutReel: 1500 },
    { batimentId: "B1", date: jour("2026-06-01"), categorie: "PLOMBERIE", coutReel: 2500 },
  ];
  const b1 = bilanExercice({ budgets, depenses, travaux, annee: 2026, batimentId: "B1", seul: false });
  assert.equal(b1.debut, "2026-01");
  assert.equal(b1.fin, "2027-01");
  assert.equal(b1.budget.charges, 10000);
  assert.equal(b1.courantes, 9000, "assurance + électricité + plomberie");
  assert.equal(b1.prevoyance, 1500, "bon payé par le fonds de prévoyance");
  assert.equal(b1.total, 10500);
  assert.equal(b1.communes, 1000, "la dépense commune n'est pas dans le budget du bâtiment");
  assert.deepEqual(b1.parPoste.map((p) => p.code), ["ASSURANCES", "REPARATIONS", "PREVOYANCE", "ENERGIE"]);
  const tous = bilanExercice({ budgets, depenses, travaux, annee: 2026 });
  assert.equal(tous.budget.charges, 14000, "budgets de tous les bâtiments");
  assert.equal(tous.total, 11800);
  assert.equal(tous.communes, 0);
  // Exercice d'avril à mars
  const decale = bilanExercice({ budgets: [{ batimentId: null, annee: 2025, moisDebut: 4, chargesCourantes: 5000 }], depenses, travaux: [], annee: 2025 });
  assert.equal(decale.debut, "2025-04");
  assert.equal(decale.fin, "2026-04");
  assert.equal(decale.total, 999 + 6000 + 500 + 300, "décembre 2025 à mars 2026");
  assert.equal(bilanExercice({ budgets: [], depenses, travaux, annee: 2024 }).budget.existe, false);
  assert.deepEqual(usageBudget(9000, 10000), { pourcent: 90, etat: "ATTENTION" });
  assert.deepEqual(usageBudget(5000, 10000), { pourcent: 50, etat: "OK" });
  assert.equal(usageBudget(10500, 10000).etat, "DEPASSE");
  assert.deepEqual(usageBudget(100, 0), { pourcent: null, etat: null });

  // Prévision et réel par poste
  assert.ok(!POSTES_BUDGET_COPRO.some((p) => p.code === "PREVOYANCE" || p.code === "AUTOASSURANCE"), "les fonds se budgètent à part");
  assert.deepEqual(lirePostesBudget({ ASSURANCES: "6000.004", ENERGIE: "", MENAGE: 0 }), { postes: { ASSURANCES: 6000 } });
  assert.ok(lirePostesBudget({ PREVOYANCE: 100 }).erreur, "poste d'un fonds refusé");
  assert.ok(lirePostesBudget({ ASSURANCES: -5 }).erreur);
  assert.ok(lirePostesBudget([1]).erreur);
  assert.equal(totalPostes({ ASSURANCES: 6000, ENERGIE: 1000.1 }), 7000.1);
  const parPostes = [
    { batimentId: "B1", annee: 2026, moisDebut: 1, chargesCourantes: 10000, fondsPrevoyance: 2000, postes: { ASSURANCES: 6000, ENERGIE: 1000, REPARATIONS: 2000 } },
    { batimentId: "B2", annee: 2026, moisDebut: 1, chargesCourantes: 4000, postes: { ENERGIE: 500 } },
  ];
  const bp = bilanExercice({ budgets: parPostes, depenses, travaux, annee: 2026, batimentId: "B1", seul: false });
  assert.deepEqual(bp.budget.postes, { ASSURANCES: 6000, ENERGIE: 1000, REPARATIONS: 2000 });
  const pr = previsionReel(bp, "2026-06-30"); // moitié de l'exercice
  assert.ok(Math.abs(pr.fraction - 181 / 365) < 1e-9);
  const l = Object.fromEntries(pr.lignes.map((x) => [x.code, x]));
  assert.deepEqual(Object.keys(l), ["REPARATIONS", "ASSURANCES", "ENERGIE"], "ordre des postes, ceux prévus ou dépensés");
  assert.equal(l.ASSURANCES.reel, 6000);
  assert.equal(l.ASSURANCES.ecart, 0);
  assert.equal(l.ASSURANCES.etat, "ATTENTION", "payée d'avance : au-delà du prévu à ce jour");
  assert.equal(l.ENERGIE.etat, "OK", "500 $ sur 1 000 $ à mi-exercice");
  assert.equal(l.REPARATIONS.reel, 2500);
  assert.equal(l.REPARATIONS.ecart, -500);
  assert.equal(l.REPARATIONS.etat, "DEPASSE");
  assert.equal(pr.nonReparti, 1000, "10 000 $ de charges, 9 000 $ répartis");
  assert.equal(pr.courantes.prevu, 10000);
  assert.equal(pr.courantes.reel, 9000);
  assert.deepEqual(pr.fonds.map((f) => [f.code, f.prevu, f.reel, f.etat]), [["PREVOYANCE", 2000, 1500, "FONDS"]]);
  // Toute la copropriété : prévisions additionnées ; dépense sans prévision = hors budget
  const tousP = previsionReel(bilanExercice({ budgets: parPostes, depenses, travaux, annee: 2026 }), "2026-12-31");
  assert.equal(tousP.fraction, 1);
  const lt = Object.fromEntries(tousP.lignes.map((x) => [x.code, x]));
  assert.equal(lt.ENERGIE.prevu, 1500);
  assert.equal(lt.ENERGIE.reel, 800);
  assert.equal(lt.HONORAIRES.prevu, 0);
  assert.equal(lt.HONORAIRES.etat, "DEPASSE");
  assert.equal(tousP.avecPostes, true);
  // Sans postes : tout est « non réparti »
  const sans = previsionReel(bilanExercice({ budgets: [{ batimentId: null, annee: 2026, chargesCourantes: 5000 }], depenses: [], travaux: [], annee: 2026 }), "2026-03-01");
  assert.equal(sans.avecPostes, false);
  assert.equal(sans.nonReparti, 5000);
  assert.equal(sans.lignes.length, 0);
});

test("Solde accumulé des fonds de prévoyance et d'autoassurance", () => {
  const jour = (x) => new Date(`${x}T12:00:00Z`);
  // Budget : 10 000 $ de charges courantes, 1 000 $ au fonds de prévoyance → 1/11 de chaque cotisation
  const budgets = [{ batimentId: "B1", annee: 2026, moisDebut: 1, chargesCourantes: 10000, fondsPrevoyance: 1000, fondsAutoAssurance: 0 }];
  const cotisations = [
    { batimentId: "B1", periode: "2025-12", montant: 1100 }, // avant le départ : ignorée
    { batimentId: "B1", periode: "2026-01", montant: 1100 },
    { batimentId: "B1", periode: "2026-02", montant: 1100 },
    { batimentId: "B1", periode: "2026-03", montant: 1100 },
  ];
  const mouvements = [
    { id: "a", batimentId: "B1", type: "SOLDE_DEPART", date: jour("2024-12-31"), montant: 99999 }, // remplacé par le plus récent
    { id: "b", batimentId: "B1", type: "SOLDE_DEPART", date: jour("2025-12-31"), montant: 50000 },
    { id: "c", batimentId: "B1", type: "INTERETS", date: jour("2026-02-28"), montant: 120 },
    { id: "d", batimentId: "B1", type: "AJUSTEMENT", date: jour("2025-06-01"), montant: 999 }, // avant le départ : ignoré
  ];
  const depenses = [{ batimentId: "B1", date: jour("2026-03-10"), poste: "PREVOYANCE", montant: 2000 }, { batimentId: "B1", date: jour("2026-03-10"), poste: "ENERGIE", montant: 400 }];
  const travaux = [{ batimentId: "B1", date: jour("2026-02-05"), categorie: "TOITURE", fondsPrevoyance: true, coutReel: 5000 }];
  const f = soldeFonds({ budgets, cotisations, mouvements, depenses, travaux, seul: true, jusqua: "2026-04" });
  assert.equal(f.depart.montant, 50000);
  assert.equal(f.contributions, 300, "3 × 100 $");
  assert.equal(f.autres, 120);
  assert.equal(f.retraits, 7000);
  assert.equal(f.solde, 50000 + 300 + 120 - 7000);
  assert.deepEqual(f.mois.map((m) => [m.mois, m.solde]), [["2025-12", 50000], ["2026-01", 50100], ["2026-02", 45320], ["2026-03", 43420], ["2026-04", 43420]]);
  assert.equal(f.journal[0].solde, f.solde, "le journal finit au solde");
  assert.deepEqual(f.sansDepart, []);
  // Deux bâtiments, chacun son fonds ; toute la copropriété = leur somme
  const deux = {
    budgets: [{ ...budgets[0] }, { batimentId: "B2", annee: 2026, moisDebut: 1, chargesCourantes: 4000, fondsPrevoyance: 1000, fondsAutoAssurance: 0 }],
    cotisations: [{ batimentId: "B1", periode: "2026-01", montant: 1100 }, { batimentId: "B2", periode: "2026-01", montant: 500 }],
    mouvements: [{ id: "x", batimentId: "B1", type: "SOLDE_DEPART", date: jour("2025-12-31"), montant: 1000 }],
    seul: false, jusqua: "2026-01",
  };
  assert.equal(soldeFonds({ ...deux, batimentId: "B1" }).solde, 1100);
  const b2 = soldeFonds({ ...deux, batimentId: "B2" });
  assert.equal(b2.solde, 100, "1/5 de 500 $");
  assert.deepEqual(b2.sansDepart, ["B2"], "pas encore de solde de départ");
  assert.equal(soldeFonds(deux).solde, 1200);

  // Fonds d'autoassurance : sa part des cotisations, ses mouvements, son poste
  const auto = {
    budgets: [{ batimentId: null, annee: 2026, moisDebut: 1, chargesCourantes: 8000, fondsPrevoyance: 1000, fondsAutoAssurance: 1000 }],
    cotisations: [{ batimentId: null, periode: "2026-01", montant: 1000 }],
    mouvements: [
      { id: "p", type: "SOLDE_DEPART", date: jour("2025-12-31"), montant: 40000 }, // sans fonds : prévoyance (anciens mouvements)
      { id: "a", fonds: "AUTOASSURANCE", type: "SOLDE_DEPART", date: jour("2025-12-31"), montant: 15000 },
    ],
    depenses: [{ batimentId: null, date: jour("2026-01-20"), poste: "AUTOASSURANCE", montant: 5000 }, { batimentId: null, date: jour("2026-01-20"), poste: "PREVOYANCE", montant: 700 }],
    travaux: [{ batimentId: null, date: jour("2026-01-25"), poste: "AUTOASSURANCE", coutReel: 1000 }],
    jusqua: "2026-01",
  };
  const fa = soldeFonds({ ...auto, fonds: "AUTOASSURANCE" });
  assert.equal(fa.depart.montant, 15000);
  assert.equal(fa.contributions, 100, "1/10 de 1 000 $");
  assert.equal(fa.retraits, 6000, "franchise + bon au poste de l'autoassurance");
  assert.equal(fa.solde, 9100);
  assert.equal(soldeFonds({ ...auto, fonds: "PREVOYANCE" }).solde, 40000 + 100 - 700, "la prévoyance ne voit pas l'autoassurance");
  const bilan = bilanExercice({ budgets: auto.budgets, depenses: auto.depenses, travaux: auto.travaux, annee: 2026 });
  assert.equal(bilan.autoAssurance, 6000);
  assert.equal(bilan.prevoyance, 700);
  assert.equal(bilan.courantes, 0, "rien aux charges courantes");
});

test("À faire : du plus urgent au moins pressé, rien quand tout va bien", () => {
  const auj = new Date("2026-12-07T15:00:00Z");
  const jours = (n) => new Date(auj.getTime() + n * 86400000).toISOString();
  const groupes = [
    { batimentId: "A", nom: "Les Jardins", qp: 100, budget: { annee: 2026 }, nbUnites: 13, cotisationsInscrites: true },
    { batimentId: "B", nom: "Le Pavillon", qp: 98, budget: null, nbUnites: 6, cotisationsInscrites: false },
  ];
  const items = aFaireCopro({
    groupes, periode: "2026-12", aujourdhui: auj,
    comptes: [
      { uniteId: "u1", libelle: "Unité 101 · Le Pavillon", enRetard: 450, joursRetard: 36, grave: true },
      { uniteId: "u2", libelle: "Unité 203 · Les Jardins", enRetard: 300, joursRetard: 6, grave: false },
      { uniteId: "u3", libelle: "Unité 301 · Les Jardins", enRetard: 0, joursRetard: 0, grave: false },
    ],
    sansProprietaire: [{ id: "u9", libelle: "Unité 302 · Le Pavillon" }],
    demandes: [
      { id: "d1", numero: "D-001", titre: "Fuite au plafond", priorite: "URGENTE", statut: "ACCEPTEE" },
      { id: "d2", numero: "D-002", titre: "Ampoule du hall", priorite: "NORMALE", statut: "NOUVELLE" },
      { id: "d3", numero: "D-003", titre: "Porte de garage", priorite: "NORMALE", statut: "EN_COURS" },
    ],
    entretiens: [
      { id: "e1", titre: "Inspection des gicleurs", prochaineDate: jours(-3), obligatoire: true },
      { id: "e2", titre: "Ramonage", prochaineDate: jours(10), obligatoire: false },
      { id: "e3", titre: "Toiture", prochaineDate: jours(60), obligatoire: false },
    ],
  });
  const cles = items.map((i) => i.cle);
  assert.deepEqual(cles, ["qp:B", "budget", "retard:u1", "demande:d1", "entretien:e1", "retard:u2", "sans-proprio", "demande:d2", "entretien:e2"]);
  assert.ok(items.every((i, k) => k === 0 || items[k - 1].niveau <= i.niveau), "trié par niveau");
  assert.equal(items.find((i) => i.cle === "budget").lieu, "Le Pavillon", "le bâtiment sans budget est nommé");
  assert.ok(!cles.includes("cotisations"), "pas de cotisations à générer sans budget, ni là où elles sont inscrites");
  assert.ok(!cles.includes("demande:d3"), "une demande normale déjà en cours n'y est pas");
  assert.equal(items.find((i) => i.cle === "retard:u1").niveau, 0, "plus d'un mois de retard : urgent");

  // Cotisations du mois pas encore générées
  const sansCotisations = aFaireCopro({ groupes: [{ batimentId: null, nom: null, qp: 100, budget: { annee: 2026 }, nbUnites: 4, cotisationsInscrites: false }], periode: "2026-12", aujourdhui: auj });
  assert.equal(sansCotisations.length, 1);
  assert.equal(sansCotisations[0].quoi, "Cotisations de décembre à générer");
  assert.equal(sansCotisations[0].lieu, null, "un immeuble seul ne nomme pas de bâtiment");

  // Tout va bien : rien
  assert.deepEqual(aFaireCopro({ groupes: [{ batimentId: null, qp: 100, budget: { annee: 2026 }, nbUnites: 4, cotisationsInscrites: true }], periode: "2026-12", aujourdhui: auj }), []);
});

test("Avis de retard : les charges échues impayées, les plus anciennes payées d'abord", () => {
  const le = new Date("2026-12-07T15:00:00Z");
  const charges = [
    { id: "oct", date: "2026-10-01T12:00:00Z", type: "COTISATION", description: "Charges communes — octobre 2026", montant: 450 },
    { id: "nov", date: "2026-11-01T12:00:00Z", type: "COTISATION", description: "Charges communes — novembre 2026", montant: 450 },
    { id: "dec", date: "2026-12-01T12:00:00Z", type: "COTISATION", description: "Charges communes — décembre 2026", montant: 450 },
    { id: "jan", date: "2027-01-01T12:00:00Z", type: "COTISATION", description: "Charges communes — janvier 2027", montant: 450 },
  ];
  // 600 $ payés : octobre couvert, 150 $ de novembre
  const lignes = chargesEnRetard({ charges, paiements: [{ montant: 600 }] }, le);
  assert.deepEqual(lignes.map((l) => [l.id, l.reste]), [["nov", 300], ["dec", 450]]);
  assert.equal(lignes.reduce((s, l) => s + l.reste, 0), etatCompteUnite({ charges, paiements: [{ montant: 600 }] }, le).enRetard, "même total que le compte");
  assert.deepEqual(chargesEnRetard({ charges, paiements: [{ montant: 1350 }] }, le), [], "tout ce qui est échu est payé");
  assert.deepEqual(chargesEnRetard({ charges: charges.slice(0, 1), paiements: [] }, new Date("2026-10-01T15:00:00Z")), [], "dû aujourd'hui : pas encore en retard");
  // Crédit à part (montant négatif) : couvre aussi les plus anciennes
  const avecCredit = chargesEnRetard({ charges: [...charges, { id: "credit", date: "2026-11-15T12:00:00Z", type: "AUTRE", montant: -100 }], paiements: [{ montant: 600 }] }, le);
  assert.deepEqual(avecCredit.map((l) => [l.id, l.reste]), [["nov", 200], ["dec", 450]]);

  // Relevé depuis une date : le solde reporté de ce qui précède
  const { reporte, lignes: depuisNov } = releveDepuis({ charges, paiements: [{ id: "p", date: "2026-10-15T12:00:00Z", montant: 600 }] }, "2026-11-01");
  assert.equal(reporte, -150, "octobre payé, 150 $ d'avance");
  assert.equal(depuisNov.length, 3);
  assert.equal(depuisNov[depuisNov.length - 1].solde, 1200);
});

test("Assemblée : voix selon les quotes-parts, privés de vote, quorum", () => {
  // Deux bâtiments à 100 % chacun : chaque quote-part rapportée au total (200)
  const deux = voixDesUnites([{ id: "a", quotePart: 60 }, { id: "b", quotePart: 40 }, { id: "c", quotePart: 100 }]);
  assert.deepEqual(deux, { a: 30, b: 20, c: 50 });
  // Un immeuble seul garde ses quotes-parts
  assert.deepEqual(voixDesUnites([{ id: "a", quotePart: 25 }, { id: "b", quotePart: 75 }]), { a: 25, b: 75 });

  const unites = [
    { id: "u1", numero: "101", quotePart: 30, proprietaires: [{ id: "p1" }] },
    { id: "u2", numero: "102", quotePart: 25, proprietaires: [{ id: "p2" }] },
    { id: "u3", numero: "103", quotePart: 25, proprietaires: [{ id: "p1" }] }, // même propriétaire que 101
    { id: "u4", numero: "104", quotePart: 20, proprietaires: [{ id: "p3" }] },
  ];
  const comptes = { u2: { enRetard: 1500, joursRetard: 120 }, u4: { enRetard: 300, joursRetard: 20 } };
  const presences = { u1: { presence: "PRESENT" }, u2: { presence: "PROCURATION", mandataire: "M. Roy" }, u4: { presence: "PRESENT" } };
  const liste = electeurs(unites, presences, comptes);
  assert.equal(liste.find((e) => e.uniteId === "u2").prive, true, "plus de trois mois de retard : privé de vote");
  assert.equal(liste.find((e) => e.uniteId === "u4").prive, false, "20 jours de retard : vote");
  assert.equal(liste.find((e) => e.uniteId === "u2").mandataire, "M. Roy");
  // Présents qui votent : 101 (30) + 104 (20) = 50 : pas la majorité
  let q = quorum(liste);
  assert.equal(q.voixPresentes, 50);
  assert.equal(q.atteint, false, "50 % n'est pas la majorité");
  assert.equal(q.prives, 1);
  // Retard payé à l'ouverture : le vote est rétabli → 75 %
  q = quorum(electeurs(unites, { ...presences, u2: { ...presences.u2, voteRetabli: true } }, comptes));
  assert.equal(q.voixPresentes, 75);
  assert.equal(q.atteint, true);
});

test("Assemblée : résultat d'un vote selon sa majorité", () => {
  const unites = [
    { id: "u1", numero: "101", quotePart: 30, proprietaires: [{ id: "p1" }] },
    { id: "u2", numero: "102", quotePart: 25, proprietaires: [{ id: "p2" }] },
    { id: "u3", numero: "103", quotePart: 25, proprietaires: [{ id: "p3" }] },
    { id: "u4", numero: "104", quotePart: 20, proprietaires: [{ id: "p4" }] },
  ];
  const tousPresents = Object.fromEntries(unites.map((u) => [u.id, { presence: "PRESENT" }]));
  const liste = electeurs(unites, { ...tousPresents, u4: { presence: "ABSENT" } }, {});
  // Présents : 80 voix. Pour 55 (101 + 102), contre 25
  const votes = { u1: "POUR", u2: "POUR", u3: "CONTRE" };
  const simple = resultatVote({ majorite: "SIMPLE", votes }, liste);
  assert.equal(simple.base, 80);
  assert.equal(simple.adopte, true, "55 sur 80 : majorité des présents");
  assert.equal(resultatVote({ majorite: "ART_1097", votes }, liste).adopte, false, "68,75 % < 75 %");
  assert.equal(resultatVote({ majorite: "TOUS", votes }, liste).adopte, true, "55 sur 100 : majorité de tous");
  // Abstention : compte dans la base des présents (n'aide pas la majorité)
  const avecAbst = resultatVote({ majorite: "SIMPLE", votes: { u1: "POUR", u2: "ABSTENTION", u3: "CONTRE" } }, liste);
  assert.equal(avecAbst.adopte, false, "30 pour sur 80 présents");
  assert.equal(avecAbst.abstention, 25);
  // Le procès-verbal donne les parts des voix de la base (ici les 80 présents)
  assert.match(phraseResultat(avecAbst), /^Rejetée — pour 37,5 %, contre 31,25 %, abstention 31,25 % des voix des présents ou représentés/);
  // Égalité : pas une majorité
  const egal = electeurs([{ id: "a", quotePart: 50, proprietaires: [{ id: "x" }] }, { id: "b", quotePart: 50, proprietaires: [{ id: "y" }] }], { a: { presence: "PRESENT" }, b: { presence: "PRESENT" } });
  assert.equal(resultatVote({ majorite: "SIMPLE", votes: { a: "POUR", b: "CONTRE" } }, egal).adopte, false);
  // Art. 1098 : 90 % des voix de tous ET trois quarts des copropriétaires
  const tous = electeurs(unites, tousPresents, {});
  assert.equal(resultatVote({ majorite: "ART_1098", votes: { u1: "POUR", u2: "POUR", u3: "POUR", u4: "CONTRE" } }, tous).adopte, false, "80 % des voix");
  const r = resultatVote({ majorite: "ART_1098", votes: { u1: "POUR", u2: "POUR", u3: "POUR", u4: "POUR" } }, tous);
  assert.equal(r.adopte, true);
  assert.equal(r.nombrePour, 4);
  assert.match(phraseResultat(r), /^Adoptée — pour 100 %/);
  // Un votant sans vote inscrit est compté à part
  assert.equal(resultatVote({ majorite: "SIMPLE", votes: { u1: "POUR" } }, liste).sansVote, 50);
});

test("Assemblée : fenêtre de l'avis de convocation et liste À faire", () => {
  const le = new Date("2027-03-01T15:00:00Z");
  const a = (jour, statut = "PREPARATION") => ({ date: `${jour}T12:00:00Z`, statut });
  assert.equal(fenetreConvocation(a("2027-04-15"), le).etat, "TROP_TOT", "45 jours avant");
  assert.equal(fenetreConvocation(a("2027-03-20"), le).etat, "OUVERTE", "19 jours avant");
  assert.equal(fenetreConvocation(a("2027-03-06"), le).etat, "EN_RETARD", "5 jours avant");
  assert.equal(aFaireAssemblee(a("2027-03-06"), { nbPoints: 5, maintenant: le })[0].niveau, 0);
  assert.equal(aFaireAssemblee(a("2027-03-20"), { nbPoints: 5, maintenant: le })[0].quoi, "Avis de convocation à envoyer");
  assert.equal(aFaireAssemblee(a("2027-02-20", "CONVOQUEE"), { nbPoints: 5, maintenant: le })[0].cle, "pv");
  assert.deepEqual(aFaireAssemblee(a("2027-02-20", "TENUE"), { maintenant: le }), []);
});

test("Assemblée à distance : présence, votes effectifs et qui peut voter", () => {
  const le = new Date("2027-03-20T23:30:00Z"); // 19 h 30 au Québec, le jour même
  const a = { date: "2027-03-20T12:00:00Z", statut: "CONVOQUEE", voteDistance: true };
  assert.equal(etatDistance(a, le).ouvert, true);
  assert.equal(etatDistance({ ...a, voteDistance: false }, le).ouvert, false);
  assert.equal(etatDistance({ ...a, statut: "TENUE" }, le).ouvert, false);
  assert.match(etatDistance(a, new Date("2027-03-19T15:00:00Z")).raison, /jour de l'assemblée/);
  assert.equal(etatDistance(a, new Date("2027-03-21T15:00:00Z")).ouvert, false, "le lendemain");

  // Le registre de la salle l'emporte ; l'inscription à distance complète
  const reg = presencesEffectives({ u1: { presence: "PRESENT" }, u2: { presence: "PROCURATION", mandataire: "Paul" }, u3: { presence: "ABSENT" } }, [{ uniteId: "u1" }, { uniteId: "u2" }, { uniteId: "u3" }, { uniteId: "u4" }]);
  assert.equal(reg.u1.presence, "PRESENT");
  assert.equal(reg.u2.presence, "PROCURATION");
  assert.equal(reg.u3.presence, "DISTANCE");
  assert.equal(reg.u4.presence, "DISTANCE");

  // Présent à distance : réputé présent, compté au quorum et dans les votes
  const unites = [{ id: "u1", quotePart: 30 }, { id: "u2", quotePart: 30 }, { id: "u3", quotePart: 40 }];
  const liste = electeurs(unites, { u3: { presence: "DISTANCE" } }, { u2: { enRetard: 500, joursRetard: 120 } });
  const q = quorum(liste);
  assert.equal(q.distance, 1);
  assert.equal(q.atteint, false, "40 % seulement");
  const liste2 = electeurs(unites, { u1: { presence: "PRESENT" }, u2: { presence: "DISTANCE" }, u3: { presence: "DISTANCE" } }, { u2: { enRetard: 500, joursRetard: 120 } });
  assert.equal(quorum(liste2).atteint, true);

  // Le vote à distance remplace celui de la salle pour la même unité
  assert.deepEqual(votesEffectifs({ u1: "POUR", u3: "POUR" }, [{ uniteId: "u3", choix: "CONTRE" }, { uniteId: "u2", choix: "PEUT-ÊTRE" }]), { u1: "POUR", u3: "CONTRE" });
  const r = resultatVote({ majorite: "SIMPLE", votes: votesEffectifs({ u1: "POUR" }, [{ uniteId: "u3", choix: "CONTRE" }]) }, liste2);
  assert.equal(r.adopte, false, "30 pour, 40 contre");

  const point = { vote: true, voteOuvert: true };
  const e = (id) => liste2.find((x) => x.uniteId === id);
  assert.equal(peutVoterADistance(a, point, e("u3"), le).ok, true);
  assert.match(peutVoterADistance(a, point, e("u1"), le).raison, /en salle/);
  assert.match(peutVoterADistance(a, point, e("u2"), le).raison, /retard/, "privé de vote (art. 1094)");
  assert.match(peutVoterADistance(a, { ...point, voteOuvert: false }, e("u3"), le).raison, /pas ouvert/);
  assert.match(peutVoterADistance(a, point, electeurs(unites, { u3: { presence: "PROCURATION", mandataire: "Lise" } })[2], le).raison, /Lise/);
  assert.match(peutVoterADistance(a, point, electeurs(unites, {})[2], le).raison, /Je participe/);
});

test("Carnet d'entretien (Loi 16) : échéances, remplacements et À faire", () => {
  const le = new Date("2026-12-09T15:00:00Z");
  // Pas de carnet : à obtenir d'ici le 15 août 2028, rien à faire avant la dernière année
  assert.equal(echeanceCarnet(null, le).etat, "A_FAIRE");
  assert.deepEqual(aFaireCarnet(null, { maintenant: le }), []);
  assert.equal(aFaireCarnet(null, { maintenant: new Date("2027-12-01T12:00:00Z") })[0].niveau, 1);
  assert.equal(echeanceCarnet(null, new Date("2028-08-16T15:00:00Z")).etat, "EN_RETARD");
  // Mise à jour tous les 5 ans
  assert.equal(echeanceCarnet({ dateCarnet: "2024-05-01" }, le).etat, "OK");
  assert.equal(echeanceCarnet({ dateCarnet: "2024-05-01" }, le).limite.toISOString().slice(0, 10), "2029-05-01");
  assert.equal(echeanceCarnet({ dateCarnet: "2022-03-01" }, le).etat, "BIENTOT");
  assert.equal(echeanceCarnet({ dateCarnet: "2021-01-01" }, le).etat, "EN_RETARD");

  // Remplacement : l'année du carnet, sinon installation + durée de vie
  assert.equal(anneeRemplacement({ anneeInstallation: 2004, dureeVie: 25 }), 2029);
  assert.equal(anneeRemplacement({ anneeInstallation: 2004, dureeVie: 25, anneeRemplacement: 2031 }), 2031);
  assert.equal(anneeRemplacement({ dureeVie: 25 }), null);
  assert.equal(etatRemplacement({ anneeInstallation: 2010, dureeVie: 12 }, 2026).niveau, "DEPASSE");
  assert.equal(etatRemplacement({ anneeRemplacement: 2028 }, 2026).niveau, "BIENTOT");
  assert.equal(etatRemplacement({ anneeRemplacement: 2040 }, 2026).niveau, "OK");
  assert.equal(etatRemplacement({}, 2026).niveau, "INCONNU");

  const composantes = [
    { nom: "Chauffe-eau", anneeInstallation: 2010, dureeVie: 12, coutRemplacement: 4000 },
    { nom: "Toiture", anneeRemplacement: 2029, coutRemplacement: 85000 },
    { nom: "Fenêtres", anneeRemplacement: 2034 },
    { nom: "Ascenseur", anneeRemplacement: 2050, coutRemplacement: 200000 },
  ];
  const plan = planRemplacements(composantes, 2026, 10);
  assert.deepEqual(plan.annees.map((x) => x.annee), [2026, 2029, 2034], "les dépassés comptent cette année, 2050 hors horizon");
  assert.equal(plan.total, 89000);
  assert.equal(plan.sansCout, 1);

  const items = aFaireCarnet({ dateCarnet: "2021-01-01", composantes: [...composantes, { nom: "Balcons", etat: "MAUVAIS" }] }, { nom: "Bâtiment A", maintenant: le });
  assert.deepEqual(items.map((x) => x.cle), ["carnet", "remplacements", "mauvais"]);
  assert.equal(items[0].niveau, 0);
  assert.match(items[0].quoi, /Bâtiment A/);
});

test("Virement Interac : renseignements à copier et banques", () => {
  assert.equal(montantACopier(1234.5), "1234.50");
  assert.equal(montantACopier("1 234,50 $"), "1234.50");
  assert.equal(montantACopier(0), "");
  assert.equal(messageVirement("Cotisation", "Unité 101 · Le Pavillon du Canal"), "Cotisation — Unité 101 · Le Pavillon du Canal");
  assert.equal(messageVirement("Loyer", "x".repeat(200)).length, 100);
  assert.equal(texteVirement({ courriel: "paie@syndicat.ca", beneficiaire: "", montant: 350, message: "Cotisation — Unité 101" }),
    "Destinataire : paie@syndicat.ca\nMontant : 350.00 $\nMessage : Cotisation — Unité 101");
  assert.equal(new Set(BANQUES_INTERAC.map((b) => b.id)).size, BANQUES_INTERAC.length);
  for (const b of BANQUES_INTERAC) assert.match(b.url, /^https:\/\//);
});

test("Virement Interac : réglages, déclaration au portail et doublons", () => {
  assert.match(validerReglagesInterac({ actif: true }).erreur, /courriel/);
  assert.match(validerReglagesInterac({ courriel: "pas-un-courriel" }).erreur, /valide/);
  assert.deepEqual(validerReglagesInterac({ actif: true, courriel: " Paiements@Syndicat.ca " }).reglages, { actif: true, courriel: "paiements@syndicat.ca", beneficiaire: "", instructions: "" });

  const le = new Date("2026-12-09T15:00:00Z");
  const ok = validerDeclaration({ montant: "1 250,50 $", dateEnvoi: "2026-12-08", reference: " CA1MRx ", message: "" }, { maintenant: le });
  assert.equal(ok.data.montant, 1250.5);
  assert.equal(ok.data.reference, "CA1MRx");
  assert.equal(ok.data.message, null);
  assert.match(validerDeclaration({ montant: "0", dateEnvoi: "2026-12-08" }, { maintenant: le }).erreur, /montant/);
  assert.match(validerDeclaration({ montant: "50000", dateEnvoi: "2026-12-08" }, { maintenant: le }).erreur, /dépasse/);
  assert.match(validerDeclaration({ montant: "100", dateEnvoi: "2026-12-20" }, { maintenant: le }).erreur, /avenir/);
  assert.match(validerDeclaration({ montant: "100", dateEnvoi: "2026-08-01" }, { maintenant: le }).erreur, /60 jours/);
  assert.match(validerDeclaration({ montant: "100" }, { maintenant: le }).erreur, /date/);

  const existantes = [{ statut: "EN_ATTENTE", montant: 1250.5, dateEnvoi: new Date("2026-12-07T12:00:00Z") }, { statut: "REFUSEE", montant: 300, dateEnvoi: new Date("2026-12-08T12:00:00Z") }];
  assert.ok(doublonDeclaration(ok.data, existantes), "même montant, deux jours d'écart");
  assert.equal(doublonDeclaration({ montant: 300, dateEnvoi: new Date("2026-12-08T12:00:00Z") }, existantes), null, "un refus peut être redéclaré");
  assert.equal(doublonDeclaration({ montant: 1250.5, dateEnvoi: new Date("2026-11-20T12:00:00Z") }, existantes), null, "le mois suivant");
});

test("Prélèvement bancaire : montant du mois, jour du débit, accord", () => {
  // Les charges du mois, moins ce qui est payé d'avance — jamais un ancien retard
  assert.equal(montantAPrelever([{ montant: 412.5 }, { montant: 25 }], 1500), 437.5, "retard de 1 062,50 $ laissé de côté");
  assert.equal(montantAPrelever([{ montant: 412.5 }], 100), 100, "payé d'avance en partie");
  assert.equal(montantAPrelever([{ montant: 412.5 }], -50), 0, "payé d'avance au complet");
  assert.equal(montantAPrelever([{ montant: 412.5 }], 0.3), 0, "sous le minimum de Stripe");
  assert.equal(montantAPrelever([], 800), 0);
  // Le jour de l'échéance, ou dans les 5 jours suivants
  assert.equal(prelevementDu("2026-12-01", "2026-11-30"), false);
  assert.equal(prelevementDu("2026-12-01", "2026-12-01"), true);
  assert.equal(prelevementDu("2026-12-01", "2026-12-06"), true);
  assert.equal(prelevementDu("2026-12-01", "2026-12-07"), false);
  assert.match(descriptionMandat("COPRO", "l'unité 101"), /charges communes.*l'unité 101/);
  assert.match(descriptionMandat("IMMO", "Logement 3"), /loyer/);
  assert.ok(descriptionMandat("COPRO", "x".repeat(200)).length < 500);
  assert.equal(banqueLisible({ acss_debit: { bank_name: "Desjardins", last4: "6789" } }), "Desjardins · compte ···6789");
  assert.equal(banqueLisible({ acss_debit: { institution_number: "815", last4: "6789" } }), "Institution 815 · compte ···6789");
  assert.equal(banqueLisible(null), null);
});

console.log(`\n${reussis} test${reussis > 1 ? "s" : ""} réussi${reussis > 1 ? "s" : ""}${process.exitCode ? " — des tests ont échoué" : ""}.`);
