// Vérifie les calculs du module Abonnements (lib/abonnementsCalculs.js) :
// périodes de facturation mensuelles et annuelles, prorata de la première
// période, fin du service, montants et taxes, état d'une facture, revenu
// mensuel récurrent — et le texte de la lettre d'entente
// (lib/ententeAbonnement.js).
//
//   node scripts/tester-abonnements.mjs
//
// Aucune base de données n'est lue.
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (e) { if (/^\\.\\.?\\//.test(specifier) && !/\\.[cm]?js$/.test(specifier)) return next(specifier + ".js", context); throw e; }
  }
`));
const {
  periodeDepuis, periodeBornee, periodeDue, lignesPeriode, totaux, etatFacture, joursRetard, soldeFacture, revenuMensuel, resume, libellePeriode, nomPeriode,
  ajouterMois, ajouterJours, statutSelonPaiements, debutPeriodeCourante, lireMontant, jourValide, soldeClient,
} = await import("../lib/abonnementsCalculs.js");
const { texteEntente, MODELE_ENTENTE } = await import("../lib/ententeAbonnement.js");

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

const mensuel = { frequence: "MENSUEL", jourFacturation: 1, proratiser: true, statut: "ACTIF" };

test("dates : ajout de mois et de jours", () => {
  assert.equal(ajouterMois("2026-01-31", 1), "2026-02-28");
  assert.equal(ajouterMois("2026-11-15", 2, 1), "2027-01-01");
  assert.equal(ajouterMois("2026-03-01", -1, 15), "2026-02-15");
  assert.equal(ajouterJours("2026-12-31", 1), "2027-01-01");
  assert.ok(jourValide("2026-02-28"));
  assert.ok(!jourValide("2026-02-30"));
});

test("période mensuelle complète, du 1er au dernier jour", () => {
  const p = periodeDepuis("2026-12-01", mensuel);
  assert.deepEqual([p.debut, p.fin, p.prochaine, p.facteur], ["2026-12-01", "2026-12-31", "2027-01-01", 1]);
  assert.equal(nomPeriode(p.debut, p.fin), "décembre 2026");
});

test("première période partielle au prorata des jours", () => {
  const p = periodeDepuis("2026-12-15", mensuel);
  assert.equal(p.fin, "2026-12-31");
  assert.equal(p.prochaine, "2027-01-01");
  assert.equal(p.jours, 17);
  assert.equal(p.joursCycle, 31);
  const lignes = lignesPeriode([{ description: "Forfait", quantite: 1, prixUnitaire: 310 }], p);
  assert.equal(lignes[0].montant, 170);
  assert.match(lignes[0].description, /prorata 17\/31 jours/);
  assert.equal(libellePeriode(p.debut, p.fin), "15 au 31 décembre 2026");
});

test("sans prorata : plein montant pour la première période", () => {
  const p = periodeDepuis("2026-12-15", { ...mensuel, proratiser: false });
  assert.equal(p.facteur, 1);
  assert.equal(lignesPeriode([{ description: "Forfait", quantite: 1, prixUnitaire: 310 }], p)[0].montant, 310);
});

test("jour de facturation le 15 : du 15 au 14 du mois suivant", () => {
  const abo = { ...mensuel, jourFacturation: 15 };
  const p = periodeDepuis("2026-12-15", abo);
  assert.deepEqual([p.fin, p.prochaine, p.facteur], ["2027-01-14", "2027-01-15", 1]);
  assert.equal(libellePeriode(p.debut, p.fin), "15 décembre 2026 au 14 janvier 2027");
  const q = periodeDepuis("2026-12-01", abo);
  assert.deepEqual([q.fin, q.jours, q.joursCycle], ["2026-12-14", 14, 30]);
});

test("période annuelle : 12 mois sans prorata", () => {
  const p = periodeDepuis("2026-12-15", { frequence: "ANNUEL" });
  assert.deepEqual([p.fin, p.prochaine, p.facteur], ["2027-12-14", "2027-12-15", 1]);
});

test("fin du service au milieu d'une période", () => {
  const abo = { ...mensuel, dateFin: "2027-01-10" };
  const p = periodeBornee(periodeDepuis("2027-01-01", abo), abo);
  assert.equal(p.fin, "2027-01-10");
  assert.equal(lignesPeriode([{ description: "Forfait", quantite: 1, prixUnitaire: 310 }], p)[0].montant, 100);
  assert.ok(!periodeDue({ ...abo, prochaineFacturation: "2027-02-01" }, "2027-02-03"));
});

test("client déjà en service : première facture à la période en cours", () => {
  assert.equal(debutPeriodeCourante({ ...mensuel, dateDebut: "2025-06-10" }, "2026-12-03"), "2026-12-01");
  assert.equal(debutPeriodeCourante({ ...mensuel, jourFacturation: 15, dateDebut: "2025-06-10" }, "2026-12-03"), "2026-11-15");
  assert.equal(debutPeriodeCourante({ ...mensuel, dateDebut: "2026-12-02" }, "2026-12-03"), "2026-12-02");
  assert.equal(debutPeriodeCourante({ ...mensuel, dateDebut: "2027-01-01" }, "2026-12-03"), "2027-01-01");
  assert.equal(debutPeriodeCourante({ frequence: "ANNUEL", dateDebut: "2025-03-01" }, "2026-12-03"), "2026-03-01");
});

test("période due seulement si active, commencée et avant la fin", () => {
  assert.ok(periodeDue({ ...mensuel, prochaineFacturation: "2026-12-01" }, "2026-12-03"));
  assert.ok(!periodeDue({ ...mensuel, prochaineFacturation: "2027-01-01" }, "2026-12-03"));
  assert.ok(!periodeDue({ ...mensuel, statut: "SUSPENDU", prochaineFacturation: "2026-12-01" }, "2026-12-03"));
});

test("totaux : lignes, quantités, taxes ou non", () => {
  const lignes = lignesPeriode([
    { description: "Forfait de base", quantite: 1, prixUnitaire: 150 },
    { description: "Utilisateur supplémentaire", quantite: 3, prixUnitaire: 12.5 },
    { description: "", quantite: 1, prixUnitaire: 99 },
  ], { facteur: 1 });
  assert.equal(lignes.length, 2);
  const sans = totaux(lignes);
  assert.deepEqual([sans.sousTotal, sans.tpsMontant, sans.tvqMontant, sans.total], [187.5, 0, 0, 187.5]);
  const avec = totaux(lignes, { tps: 5, tvq: 9.975 });
  assert.deepEqual([avec.tpsMontant, avec.tvqMontant, avec.total], [9.38, 18.7, 215.58]);
});

test("état d'une facture et retard", () => {
  const f = { statut: "IMPAYEE", total: 100, montantPaye: 0, dateEcheance: "2026-12-15" };
  assert.equal(etatFacture(f, "2026-12-10"), "A_RECEVOIR");
  assert.equal(etatFacture({ ...f, montantPaye: 40 }, "2026-12-10"), "PARTIELLE");
  assert.equal(etatFacture(f, "2026-12-20"), "EN_RETARD");
  assert.equal(joursRetard(f, "2026-12-20"), 5);
  assert.equal(etatFacture({ ...f, montantPaye: 100 }, "2026-12-20"), "PAYEE");
  assert.equal(etatFacture({ ...f, statut: "ANNULEE" }, "2026-12-20"), "ANNULEE");
  assert.equal(soldeFacture({ ...f, statut: "ANNULEE" }), 0);
  assert.equal(statutSelonPaiements(100, 99.999), "PAYEE");
  assert.equal(statutSelonPaiements(100, 60), "IMPAYEE");
  assert.equal(soldeClient([f, { ...f, montantPaye: 30 }, { ...f, statut: "ANNULEE" }]), 170);
});

test("revenu mensuel récurrent (annuel ramené au mois)", () => {
  assert.equal(revenuMensuel({ frequence: "MENSUEL", lignes: [{ quantite: 1, prixUnitaire: 150 }, { quantite: 2, prixUnitaire: 25 }] }), 200);
  assert.equal(revenuMensuel({ frequence: "ANNUEL", lignes: [{ quantite: 1, prixUnitaire: 1200 }] }), 100);
  const r = resume(
    [{ statut: "ACTIF", frequence: "MENSUEL", lignes: [{ quantite: 1, prixUnitaire: 150 }], prochaineFacturation: "2026-12-01", jourFacturation: 1 }, { statut: "TERMINE", frequence: "MENSUEL", lignes: [{ quantite: 1, prixUnitaire: 999 }], prochaineFacturation: "2026-12-01" }],
    [{ statut: "IMPAYEE", total: 150, montantPaye: 50, dateEcheance: "2026-11-20", dateEmission: "2026-11-05", paiements: [{ date: "2026-12-02", montant: 50 }] }],
    "2026-12-03",
  );
  assert.deepEqual([r.actifs, r.revenuMensuel, r.aRecevoir, r.enRetard, r.encaisseMois, r.aFacturer], [1, 150, 100, 100, 50, 1]);
});

test("montant saisi à la française", () => {
  assert.equal(lireMontant("1 234,50 $"), 1234.5);
  assert.equal(lireMontant("1,234.56"), 1234.56);
  assert.equal(lireMontant("350.00"), 350);
  assert.ok(Number.isNaN(lireMontant("")));
});

test("lettre d'entente : champs remplis, lignes et taxes", () => {
  const t = texteEntente(MODELE_ENTENTE, {
    entreprise: { nomEntreprise: "kontrolshop", personneResponsable: "Sébastien" },
    client: { nom: "Garage Untel" },
    abonnement: { titre: "Forfait kontrolshop", contactNom: "Jean Untel", frequence: "MENSUEL", jourFacturation: 1, dateDebut: "2026-12-01", delaiPaiement: 15, lignes: [{ description: "Forfait de base", quantite: 1, prixUnitaire: 150 }, { description: "Textos", quantite: 1, prixUnitaire: 25 }] },
    reglages: { taxes: false, modalites: "Virement Interac à paiement@exemple.com" },
  });
  assert.match(t, /Garage Untel/);
  assert.match(t, /Forfait de base : 150,00\s\$/);
  assert.match(t, /175,00\s\$ par mois/);
  assert.match(t, /le 1er de chaque mois/);
  assert.match(t, /aucune taxe/i);
  assert.match(t, /1er décembre 2026/);
  assert.doesNotMatch(t, /\{[a-z]+\}/);
});

test("lettre d'entente : sans responsable ni contact, modalités au point final", () => {
  const t = texteEntente(MODELE_ENTENTE, {
    entreprise: { nomEntreprise: "kontrolshop" },
    client: { nom: "Garage Untel" },
    abonnement: { titre: "Forfait", frequence: "MENSUEL", jourFacturation: 1, dateDebut: "2026-12-01", lignes: [{ description: "Forfait", quantite: 1, prixUnitaire: 100 }] },
    reglages: { modalites: "Virement Interac à paiement@exemple.com,\nou comptant." },
  });
  assert.match(t, /kontrolshop, représentée par son représentant autorisé/);
  assert.match(t, /Garage Untel, représenté par son représentant autorisé/);
  assert.match(t, /paiement@exemple\.com, ou comptant\.\n/);
  assert.doesNotMatch(t, /\.\./);
});

console.log(`\n${reussis} tests réussis`);
