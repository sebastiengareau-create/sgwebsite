// Vérifie les calculs du module Abonnements (lib/abonnementsCalculs.js) :
// périodes de facturation mensuelles et annuelles, prorata de la première
// période, fin du service, montants et taxes, état d'une facture, revenu
// mensuel récurrent, mois payés d'avance d'un nouveau contrat — le texte
// de la lettre d'entente (lib/ententeAbonnement.js), le parc des
// installations (lib/parcCalculs.js), les plantages notés
// (lib/plantagesCalculs.js) et le prélèvement automatique des
// factures (lib/prelevementCalculs.js).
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
  repartirEgal, verifierParts, completerParts, rentabilite, etatRentabilite, periodesRentabilite,
  periodeAvance, periodeAFacturer, repriseApresAvance, moisAvanceValide, noteFacturation,
  documentsDuClient, tailleLisible, empreinteCourte, libellePaiementEnLigne, texteFactureSms,
} = await import("../lib/abonnementsCalculs.js");
const { texteEntente, MODELE_ENTENTE } = await import("../lib/ententeAbonnement.js");
const parc = await import("../lib/parcCalculs.js");
const plantages = await import("../lib/plantagesCalculs.js");
const prel = await import("../lib/prelevementCalculs.js");
const V = await import("../lib/abonnementsVisuel.js");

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

test("dépenses : répartition égale au cent près", () => {
  assert.deepEqual(repartirEgal(100, 3), [33.34, 33.33, 33.33]);
  assert.deepEqual(repartirEgal(10, 4), [2.5, 2.5, 2.5, 2.5]);
  assert.equal(repartirEgal(0.05, 2).reduce((s, x) => s + x, 0).toFixed(2), "0.05");
  assert.deepEqual(repartirEgal(10, 0), []);
});

test("dépenses : parts vérifiées, reste aux frais généraux", () => {
  const r = verifierParts(45.99, [{ clientId: "a", montant: "20" }, { clientId: "b", montant: "15,50" }, { clientId: "", montant: "" }]);
  assert.deepEqual(r.parts, [{ clientId: "a", montant: 20 }, { clientId: "b", montant: 15.5 }]);
  assert.equal(r.nonAttribue, 10.49);
  assert.match(verifierParts(10, [{ clientId: "a", montant: "11" }]).erreur, /dépassent/);
  assert.match(verifierParts(10, [{ clientId: "a", montant: "5" }, { clientId: "a", montant: "5" }]).erreur, /qu'une part/);
  assert.match(verifierParts(10, [{ clientId: "", montant: "5" }]).erreur, /client/);
  assert.match(verifierParts(0, []).erreur, /plus grand que zéro/);
  assert.equal(verifierParts(10, []).nonAttribue, 10);
});

test("dépenses : une part sans montant prend sa part égale du reste", () => {
  assert.deepEqual(verifierParts(200, [{ clientId: "a", montant: "" }]).parts, [{ clientId: "a", montant: 200 }]);
  const r = verifierParts(100, [{ clientId: "a", montant: "40" }, { clientId: "b", montant: "" }, { clientId: "c", montant: "" }, { clientId: "", montant: "" }]);
  assert.deepEqual(r.parts, [{ clientId: "a", montant: 40 }, { clientId: "b", montant: 30 }, { clientId: "c", montant: 30 }]);
  assert.equal(r.nonAttribue, 0);
  assert.deepEqual(completerParts(10, [{ clientId: "a", montant: "12" }, { clientId: "b", montant: "" }]), [{ clientId: "a", montant: "12" }, { clientId: "b", montant: 0 }]);
});

test("rentabilité par client sur une période", () => {
  const factures = [
    { clientId: "a", statut: "PAYEE", dateEmission: "2026-11-01T12:00:00Z", sousTotal: 300 },
    { clientId: "a", statut: "IMPAYEE", dateEmission: "2026-12-01T12:00:00Z", sousTotal: 300 },
    { clientId: "a", statut: "ANNULEE", dateEmission: "2026-12-02T12:00:00Z", sousTotal: 999 },
    { clientId: "b", statut: "PAYEE", dateEmission: "2026-12-01T12:00:00Z", sousTotal: 100 },
  ];
  const depenses = [
    { date: "2026-12-05T12:00:00Z", montant: 60, categorie: "HEBERGEMENT", parts: [{ clientId: "a", montant: 30 }, { clientId: "b", montant: 20 }] },
    { date: "2026-12-10T12:00:00Z", montant: 150, categorie: "SOUS_TRAITANCE", parts: [{ clientId: "b", montant: 150 }] },
    { date: "2026-12-11T12:00:00Z", montant: 28.74, tpsPayee: 1.25, tvqPayee: 2.49, categorie: "SERVICES", parts: [{ clientId: "c", montant: 25 }] },
    { date: "2026-11-30T12:00:00Z", montant: 40, categorie: "HEBERGEMENT", parts: [{ clientId: "a", montant: 40 }] },
  ];
  const r = rentabilite({ factures, depenses, du: "2026-12-01", au: "2026-12-31" });
  const a = r.clients.find((c) => c.clientId === "a");
  const b = r.clients.find((c) => c.clientId === "b");
  const c = r.clients.find((x) => x.clientId === "c");
  assert.deepEqual([a.revenus, a.depenses, a.marge, a.factures], [300, 30, 270, 1]);
  assert.equal(a.taux, 0.9);
  assert.deepEqual([b.revenus, b.depenses, b.marge], [100, 170, -70]);
  assert.equal(c.taux, null);
  assert.deepEqual(r.clients.map((x) => x.clientId), ["a", "c", "b"]);
  assert.equal(r.nonAttribue, 10);
  assert.equal(r.totalDepenses, 235);
  assert.deepEqual(r.totaux, { revenus: 400, depenses: 225, marge: 175, taux: 175 / 400 });
  assert.equal(r.parCategorie.HEBERGEMENT, 60);
  assert.equal(a.parCategorie.HEBERGEMENT, 30);
  // Sans bornes : tout l'historique
  const tout = rentabilite({ factures, depenses });
  assert.equal(tout.clients.find((x) => x.clientId === "a").revenus, 600);
});

test("rentabilité : classement et périodes", () => {
  assert.equal(etatRentabilite(0.25).code, "RENTABLE");
  assert.equal(etatRentabilite(0.05).code, "JUSTE");
  assert.equal(etatRentabilite(-0.1).code, "PERTE");
  assert.equal(etatRentabilite(null).code, "SANS_REVENU");
  const p = Object.fromEntries(periodesRentabilite("2027-01-15").map((x) => [x.code, x]));
  assert.deepEqual([p.mois.du, p.mois.au], ["2027-01-01", "2027-01-31"]);
  assert.deepEqual([p["mois-passe"].du, p["mois-passe"].au], ["2026-12-01", "2026-12-31"]);
  assert.deepEqual([p["12-mois"].du, p["12-mois"].au], ["2026-01-16", "2027-01-15"]);
  assert.deepEqual([p["annee-passee"].du, p.tout.du], ["2026-01-01", null]);
});

test("nouveau contrat : 3 mois d'avance, reprise au 4e mois", () => {
  const abo = { ...mensuel, dateDebut: "2026-12-01", moisAvance: 3 };
  const p = periodeAFacturer("2026-12-01", abo);
  assert.deepEqual([p.debut, p.fin, p.prochaine, p.mois], ["2026-12-01", "2027-02-28", "2027-03-01", 3]);
  const lignes = lignesPeriode([{ description: "Forfait", quantite: 1, prixUnitaire: 150 }, { description: "Utilisateurs", quantite: 2, prixUnitaire: 10 }], p);
  assert.deepEqual(lignes.map((l) => [l.quantite, l.montant]), [[3, 450], [6, 60]]);
  assert.match(lignes[0].description, /3 premiers mois, payés d'avance/);
  // La période suivante est normale
  const q = periodeAFacturer(p.prochaine, abo);
  assert.deepEqual([q.debut, q.fin, q.mois], ["2027-03-01", "2027-03-31", undefined]);
  assert.equal(repriseApresAvance(abo), "2027-03-01");
});

test("nouveau contrat : début en cours de mois, puis retour au jour de facturation", () => {
  const abo = { ...mensuel, dateDebut: "2026-12-15", moisAvance: 3 };
  const p = periodeAFacturer("2026-12-15", abo);
  assert.deepEqual([p.fin, p.prochaine], ["2027-03-14", "2027-03-15"]);
  const q = periodeAFacturer("2027-03-15", abo);
  assert.deepEqual([q.fin, q.prochaine, q.partielle], ["2027-03-31", "2027-04-01", true]);
});

test("note de facturation : automatique, manuelle, nouveau contrat", () => {
  const abo = { ...mensuel, statut: "ACTIF", dateDebut: "2026-12-15", moisAvance: 3, prochaineFacturation: "2026-12-15" };
  // Avant la première facture : l'avance, puis la reprise au 4e mois
  let n = noteFacturation(abo, { factureAuto: true, envoiAuto: true }, "2026-12-10");
  assert.match(n.texte, /^Facturation automatique · prochaine facture émise le 15 décembre 2026 et envoyée par courriel \(3 premiers mois payés d'avance, puis à partir du 15 mars 2027\)$/);
  // Avance facturée : rien avant le 15 mars
  n = noteFacturation({ ...abo, prochaineFacturation: "2027-03-15" }, { factureAuto: true }, "2027-01-10");
  assert.equal(n.texte, "Facturation automatique · prochaine facture émise le 15 mars 2027 · payé d'avance jusqu'au 14 mars 2027");
  // Ensuite, normal
  n = noteFacturation({ ...abo, prochaineFacturation: "2027-04-01" }, { factureAuto: true }, "2027-03-20");
  assert.equal(n.texte, "Facturation automatique · prochaine facture émise le 1er avril 2027");
  // Manuelle, en attente
  n = noteFacturation({ ...abo, moisAvance: 0, prochaineFacturation: "2027-04-01" }, { factureAuto: false }, "2027-04-03");
  assert.equal(n.texte, "Facturation manuelle · à facturer depuis le 1er avril 2027");
  assert.equal(noteFacturation({ ...abo, statut: "SUSPENDU" }, {}), null);
});

test("nouveau contrat : pas d'avance si annuel, déjà en service ou fin trop tôt", () => {
  assert.equal(periodeAvance("2026-12-01", { frequence: "ANNUEL", dateDebut: "2026-12-01", moisAvance: 3 }), null);
  assert.equal(periodeAvance("2027-01-01", { ...mensuel, dateDebut: "2026-12-01", moisAvance: 3 }), null);
  assert.equal(periodeAvance("2026-12-01", { ...mensuel, dateDebut: "2026-12-01", moisAvance: 3, dateFin: "2027-01-31" }), null);
  assert.equal(periodeAvance("2026-12-01", { ...mensuel, dateDebut: "2026-12-01", moisAvance: 0 }), null);
  assert.ok(moisAvanceValide(0) && moisAvanceValide(3) && moisAvanceValide(12));
  assert.ok(!moisAvanceValide(1) && !moisAvanceValide(13) && !moisAvanceValide(2.5));
});

test("lettre d'entente : mois payés d'avance d'un nouveau contrat", () => {
  const v = {
    entreprise: { nomEntreprise: "kontrolshop" }, client: { nom: "Garage Test" }, reglages: {},
    abonnement: { titre: "Forfait", frequence: "MENSUEL", jourFacturation: 1, dateDebut: "2026-12-01", moisAvance: 3, lignes: [{ description: "Forfait", quantite: 1, prixUnitaire: 150 }] },
  };
  const t = texteEntente(MODELE_ENTENTE, v);
  assert.match(t, /les 3 premiers mois sont payables d'avance/);
  assert.match(t, /450,00 \$ \(150,00 \$ × 3 mois\)\. Ils couvrent le service du 1er décembre 2026 au 28 février 2027/);
  assert.match(t, /reprend ensuite au 4e mois, le 1er mars 2027/);
  assert.ok(t.indexOf("payables d'avance") < t.indexOf("5. Retard"));
  // Sans avance : la ligne disparaît, rien de vide
  const sans = texteEntente(MODELE_ENTENTE, { ...v, abonnement: { ...v.abonnement, moisAvance: 0 } });
  assert.ok(!sans.includes("{avance}") && !sans.includes("d'avance"));
  assert.match(sans, /comptant\.\n\n5\. Retard/);
  // Modèle modifié sans {avance} : ajouté avant l'article 5
  const perso = MODELE_ENTENTE.replace("\n{avance}", "");
  const t2 = texteEntente(perso, v);
  assert.ok(t2.indexOf("payables d'avance") > t2.indexOf("4. Facturation") && t2.indexOf("payables d'avance") < t2.indexOf("5. Retard"));
});

// ---------- Lettre de bienvenue (lib/ententeAbonnement.js) ----------
const { texteBienvenue, MODELE_BIENVENUE, adresseAppli } = await import("../lib/ententeAbonnement.js");
const { chiffrer, dechiffrer } = await import("../lib/chiffrement.js");

test("Lettre de bienvenue : sujet, accès et champs vides signalés", () => {
  const v = {
    entreprise: { nomEntreprise: "kontrolshop", personneResponsable: "Sébastien", telephone: "450 555-1234" },
    client: { nom: "Garage Tremblay" }, abonnement: { titre: "Forfait garage", contactNom: "Marc" },
    acces: { adresse: "https://garage-tremblay.up.railway.app", utilisateur: "marc" }, motDePasse: "Secret-123",
  };
  const { sujet, corps } = texteBienvenue(MODELE_BIENVENUE, v);
  assert.equal(sujet, "Bienvenue ! Votre accès à notre logiciel");
  assert.match(corps, /^Bonjour Marc,/);
  assert.match(corps, /Adresse web : https:\/\/garage-tremblay\.up\.railway\.app/);
  assert.match(corps, /Nom d'utilisateur : marc\nMot de passe : Secret-123/);
  assert.match(corps, /Sébastien\nkontrolshop$/);
  assert.match(corps, /Sur iPhone ou iPad :\n1\. Ouvrez/);
  assert.match(corps, /Sur Android :/);
  assert.match(corps, /Sur l.ordinateur/);
  assert.ok(!/Objet/.test(corps));
  const vide = texteBienvenue("Mot de passe : {motdepasse} {inconnu}", { ...v, motDePasse: "", abonnement: {} });
  assert.equal(vide.sujet, "Bienvenue chez kontrolshop");
  assert.equal(vide.corps, "Mot de passe : [son mot de passe ?] {inconnu}");
  assert.equal(texteBienvenue(MODELE_BIENVENUE, { ...v, abonnement: {} }).corps.split("\n")[0], "Bonjour Garage Tremblay,");
});

test("Lettre de bienvenue : adresse web et mot de passe chiffré", () => {
  assert.equal(adresseAppli("garage.up.railway.app/"), "https://garage.up.railway.app");
  assert.equal(adresseAppli(" http://x.ca/login "), "http://x.ca/login");
  assert.equal(adresseAppli("pas une adresse"), null);
  assert.equal(adresseAppli(""), null);
  const c = chiffrer("Mot de passe é 123");
  assert.ok(!c.includes("passe"));
  assert.equal(dechiffrer(c), "Mot de passe é 123");
  assert.notEqual(chiffrer("a"), chiffrer("a"));
  // Données changées : refusées. Le premier caractère, toujours remplacé par un
  // autre (« xx » à la fin pouvait redonner les mêmes données, une fois sur 256)
  const [debut, donnees] = [c.slice(0, c.lastIndexOf(".") + 1), c.slice(c.lastIndexOf(".") + 1)];
  assert.equal(dechiffrer(debut + (donnees[0] === "A" ? "B" : "A") + donnees.slice(1)), null);
  assert.equal(dechiffrer("n'importe quoi"), null);
});

test("Documents envoyés : journal, envois d'avant le journal, du plus récent au plus ancien", () => {
  const envois = [
    { id: "e1", type: "FACTURE", titre: "Facture FA-002", a: "c@x.ca", statut: "ENVOYE", envoyeLe: "2027-01-05T15:00:00Z", nomFichier: "facture-FA-002.pdf", taille: 51200, empreinte: "a".repeat(64), aPdf: true, factureId: "f2" },
    { id: "e2", type: "DOCUMENT", titre: "Marche à suivre", a: "c@x.ca", statut: "ENVOYE", envoyeLe: "2027-01-06T15:00:00Z", nomFichier: "guide.pdf", taille: 4_000_000, empreinte: "b".repeat(64), aPdf: false, documentId: "d1" },
    { id: "e3", type: "BIENVENUE", titre: "Lettre de bienvenue", a: "c@x.ca", statut: "ECHEC", erreur: "Refusé", envoyeLe: "2027-01-07T15:00:00Z", aPdf: true, abonnementId: "ab1" },
  ];
  const factures = [
    { id: "f1", numero: "FA-001", envoyeeLe: "2026-12-01T15:00:00Z", envoyeeA: "c@x.ca", rappelEnvoyeLe: null },
    { id: "f2", numero: "FA-002", envoyeeLe: "2027-01-05T15:00:00Z", envoyeeA: "c@x.ca", rappelEnvoyeLe: "2027-01-20T15:00:00Z" },
    { id: "f3", numero: "FA-003", envoyeeLe: null },
  ];
  const ententes = [
    { id: "n1", titre: "Entente de service — C", abonnementId: "ab1", statut: "SIGNEE", demandeLe: "2026-11-20T15:00:00Z", reponduLe: "2026-11-21T15:00:00Z", courriel: "c@x.ca", empreinte: "c".repeat(64), empreinteSignee: "d".repeat(64) },
    { id: "n2", titre: "Brouillon", abonnementId: "ab1", statut: "BROUILLON", demandeLe: null, courriel: "c@x.ca" },
  ];
  const acces = [{ abonnementId: "ab1", envoyeeLe: "2026-11-21T16:00:00Z", envoyeeA: "c@x.ca" }];
  const l = documentsDuClient({ envois, factures, ententes, acces });
  assert.deepEqual(l.map((x) => x.cle), ["r-f2", "e3", "e2", "e1", "f-f1", "b-ab1", "s-n1", "e-n1"]);
  // La facture FA-002 est au journal : pas en double ; son rappel d'avant le journal, oui
  assert.equal(l.filter((x) => x.titre.includes("FA-002")).length, 2);
  assert.equal(l.find((x) => x.cle === "e1").url, "/api/abonnements/envois/e1/pdf");
  assert.equal(l.find((x) => x.cle === "e2").url, "/api/abonnements/documents/d1/pdf");
  assert.equal(l.find((x) => x.cle === "e3").statut, "ECHEC");
  assert.equal(l.find((x) => x.cle === "s-n1").preuve.empreinte, "d".repeat(64));
  assert.equal(l.find((x) => x.cle === "e-n1").url, "/api/abonnements/ententes/n1/pdf?version=originale");
  assert.ok(l.find((x) => x.cle === "b-ab1").ancien);
  // Une lettre de bienvenue envoyée au journal remplace celle d'avant le journal (pas un échec)
  assert.ok(!documentsDuClient({ envois: [{ ...envois[2], statut: "ENVOYE" }], acces }).some((x) => x.cle === "b-ab1"));
  assert.equal(tailleLisible(512), "512 o");
  assert.equal(tailleLisible(51200), "50 Ko");
  assert.equal(tailleLisible(4_000_000), "3,8 Mo");
  assert.equal(empreinteCourte("0123456789abcdef"), "012345…cdef");
});

test("Paiement en ligne d'une facture : carte, virement Interac ou les deux", () => {
  assert.equal(libellePaiementEnLigne({ carte: true, interac: true }), "par carte de crédit ou par virement Interac");
  assert.equal(libellePaiementEnLigne({ carte: true }), "par carte de crédit");
  assert.equal(libellePaiementEnLigne({ interac: true }), "par virement Interac");
  assert.equal(libellePaiementEnLigne({}), "");
  assert.equal(libellePaiementEnLigne(), "");
});

// ---------- Parc des installations ----------

const T0 = new Date("2026-12-12T15:00:00Z");
const ilYaMin = (min) => new Date(T0.getTime() - min * 60000).toISOString();
const details = (x = {}) => ({
  profil: "vr-premium",
  version: { commit: "a".repeat(40), branche: "client/vr-premium", message: "Abonnements : factures" },
  base: { migrations: { appliquees: 120, derniere: "20270115120000_interac_abonnements", echouees: 0, enAttente: 0 } },
  sauvegarde: { active: true, le: ilYaMin(300), ok: true, message: "Envoyée" },
  utilisateurs: 4, modules: ["comptabilite", "paie"],
  ...x,
});
const installation = (sante = {}, x = {}) => ({ id: "i1", clientId: "c1", nom: "VR Premium", adresseRailway: "https://vr.up.railway.app/", sante: { le: ilYaMin(5), joint: true, base: true, details: details(), ...sante }, ...x });

test("Parc : modules actifs selon les réglages, leurs valeurs par défaut et les sections retirées", () => {
  const actifs = parc.modulesActifs({ module_paie: "actif", module_inspection: "inactif" }, []);
  assert.ok(actifs.includes("paie") && actifs.includes("calendrier") && actifs.includes("comptabilite"));
  assert.ok(!actifs.includes("inspection") && !actifs.includes("immobilier"));
  // Section du calendrier retirée (démo Immobilier) : le module n'est pas offert
  assert.ok(!parc.modulesActifs({}, ["calendrier", "operations"]).includes("calendrier"));
  assert.ok(!parc.modulesActifs({}, ["operations"]).includes("productivite"));
  assert.equal(parc.libelleModule("abonnements_comptabilite"), "Abonnements reliés à la comptabilité");
});

test("Parc : adresse interrogée, branche suivie et fréquence de vérification", () => {
  assert.equal(parc.adresseSante({ adresseRailway: "https://vr.up.railway.app/" }), "https://vr.up.railway.app");
  assert.equal(parc.adresseSante({ adresseRailway: "Projet VR", adresseRailway2: "demo.kontrolshop.com" }), "https://demo.kontrolshop.com");
  assert.equal(parc.adresseSante({ adresseRailway: "pas une adresse" }), null);
  assert.equal(parc.brancheDe(installation()), "client/vr-premium");
  assert.equal(parc.brancheDe(installation({}, { branche: "client/template" })), "client/template");
  assert.ok(parc.brancheValide("client/vr-premium") && !parc.brancheValide("../main") && !parc.brancheValide("a b"));
  // Chaque heure (à quelques minutes près), une fois par jour, ou à la demande seulement
  assert.ok(parc.aVerifier(installation({ le: ilYaMin(55) }), T0));
  assert.ok(!parc.aVerifier(installation({ le: ilYaMin(20) }), T0));
  assert.ok(!parc.aVerifier(installation({ le: ilYaMin(120) }, { surveillance: "JOUR" }), T0));
  assert.ok(parc.aVerifier(installation({ le: ilYaMin(24 * 60) }, { surveillance: "JOUR" }), T0));
  assert.ok(!parc.aVerifier(installation({ le: ilYaMin(24 * 60) }, { surveillance: "MANUELLE" }), T0));
  assert.ok(!parc.aVerifier({ adresseRailway: "" }, T0));
  assert.ok(parc.aVerifier({ adresseRailway: "https://x.up.railway.app" }, T0));
});

test("Parc : réponse de /api/sante lue (en ligne, hors ligne, sans jeton, version d'avant le parc)", () => {
  const hors = parc.lireReponseSante({ erreur: "Pas de réponse en 20 secondes", le: ilYaMin(0) });
  assert.equal(hors.joint, false);
  assert.equal(parc.lireReponseSante({ statut: 502, corps: null }).joint, false);
  const vieille = parc.lireReponseSante({ statut: 404, corps: null });
  assert.ok(vieille.joint && vieille.inattendu);
  const sansJeton = parc.lireReponseSante({ statut: 200, corps: { logiciel: "kontrolshop", ok: true, base: { ok: true }, jeton: "absent" } });
  assert.ok(sansJeton.joint && !sansJeton.details && sansJeton.jeton === "absent");
  const base = parc.lireReponseSante({ statut: 503, corps: { logiciel: "kontrolshop", ok: false, base: { ok: false } } });
  assert.ok(base.joint && base.base === false);
  const complet = parc.lireReponseSante({ statut: 200, corps: { logiciel: "kontrolshop", ok: true, base: { ok: true }, details: details() }, jetonEnvoye: true });
  assert.equal(complet.details.profil, "vr-premium");
});

test("Parc : état de la connexion", () => {
  assert.equal(parc.etatConnexion({ adresseRailway: "" }, T0).code, "A_CONFIGURER");
  assert.equal(parc.etatConnexion({ adresseRailway: "https://x.up.railway.app" }, T0).code, "INCONNU");
  assert.equal(parc.etatConnexion(installation(), T0).code, "EN_LIGNE");
  // Une panne n'est confirmée qu'après près d'une heure (démo qui se réveille, redéploiement)
  const courte = parc.etatConnexion(installation({ joint: false, details: null }, { horsLigneDepuis: ilYaMin(10) }), T0);
  assert.equal(courte.code, "HORS_LIGNE");
  assert.ok(!courte.confirme && courte.niveau === "attention");
  const longue = parc.etatConnexion(installation({ joint: false, details: null }, { horsLigneDepuis: ilYaMin(130) }), T0);
  assert.ok(longue.confirme && longue.niveau === "danger" && longue.label === "Hors ligne depuis 2 h");
  assert.equal(parc.etatConnexion(installation({ base: false, details: null }), T0).code, "BASE");
  assert.match(parc.etatConnexion(installation({ details: null, jeton: "absent" }), T0).label, /JETON_SANTE à ajouter/);
  assert.match(parc.etatConnexion(installation({ details: null, jeton: "refuse", jetonEnvoye: true }), T0).label, /jeton refusé/);
  assert.equal(parc.etatConnexion(installation({ details: null, inattendu: true }), T0).code, "INATTENDU");
});

test("Parc : version — à jour, en retard, déploiement en cours ou bloqué", () => {
  const sha = "a".repeat(40);
  const aJour = installation({ github: { main: { sha }, branche: { nom: "client/vr-premium", sha }, base: sha, enAttente: 0, modifications: [] } });
  assert.equal(parc.etatVersion(aJour, T0).code, "A_JOUR");
  const enRetard = installation({ github: { main: { sha: "m".repeat(40) }, branche: { nom: "client/vr-premium", sha }, base: sha, enAttente: 3, modifications: [{ sha: "1234567", message: "Paie : talon", date: ilYaMin(60) }] } });
  const v = parc.etatVersion(enRetard, T0);
  assert.equal(v.code, "EN_RETARD");
  assert.equal(v.label, "3 modifications en attente");
  assert.equal(v.modifications.length, 1);
  const deploiement = (depuis) => installation({ github: { main: { sha: "b".repeat(40) }, branche: { nom: "client/vr-premium", sha: "b".repeat(40), ecartDepuis: depuis }, base: sha, enAttente: 2 } });
  const enCours = parc.etatVersion(deploiement(ilYaMin(5)), T0);
  assert.ok(enCours.code === "DEPLOIEMENT" && !enCours.bloque);
  assert.ok(parc.etatVersion(deploiement(ilYaMin(90)), T0).bloque);
  // Sans GitHub (jeton absent) : version connue seulement
  const sansGithub = parc.etatVersion(installation({ github: { erreur: "GitHub : ajoute GITHUB_TOKEN" } }), T0);
  assert.equal(sansGithub.code, "INCONNUE");
  assert.equal(sansGithub.label, "Version aaaaaaa");
  // Sans jeton de santé : la branche seule, comparée à main
  const brancheSeule = installation({ details: null, github: { main: { sha: "m".repeat(40) }, branche: { nom: "client/template", sha }, base: sha, enAttente: 5 } });
  assert.equal(parc.etatVersion(brancheSeule, T0).code, "EN_RETARD");
});

test("Parc : sauvegarde et migrations", () => {
  assert.equal(parc.etatSauvegarde(installation(), T0).code, "OK");
  assert.equal(parc.etatSauvegarde(installation({ details: details({ sauvegarde: { active: false } }) }), T0).code, "INACTIVE");
  assert.equal(parc.etatSauvegarde(installation({ details: details({ sauvegarde: { active: true, le: null } }) }), T0).code, "JAMAIS");
  assert.equal(parc.etatSauvegarde(installation({ details: details({ sauvegarde: { active: true, le: ilYaMin(60), ok: false, message: "Refusée" } }) }), T0).code, "ECHEC");
  const vieille = parc.etatSauvegarde(installation({ details: details({ sauvegarde: { active: true, le: ilYaMin(3 * 24 * 60), ok: true } }) }), T0);
  assert.equal(vieille.code, "EN_RETARD");
  assert.equal(vieille.label, "Dernière sauvegarde il y a 3 jours");
  assert.equal(parc.etatSauvegarde(installation({ details: null }), T0), null);
  assert.equal(parc.etatMigrations(installation()).code, "OK");
  assert.equal(parc.etatMigrations(installation({ details: details({ base: { migrations: { appliquees: 3, echouees: 1, derniereEchouee: "2027_x", enAttente: 0 } } }) })).code, "ECHEC");
  assert.equal(parc.etatMigrations(installation({ details: details({ base: { migrations: { appliquees: 3, echouees: 0, enAttente: 2 } } }) })).label, "2 migrations pas encore appliquées");
});

test("Parc : alertes, avis dans la cloche une seule fois et retour en ligne", () => {
  const panne = installation({ joint: false, details: null, erreur: "Pas de réponse" }, { horsLigneDepuis: ilYaMin(70) });
  const alertes = parc.alertesInstallation(panne, T0);
  assert.deepEqual(alertes.map((a) => a.cle), ["c1:hors-ligne"]);
  assert.ok(alertes[0].cloche);
  // Première fois : avisée ; la fois suivante, rien de neuf
  const premier = parc.avisDuParc(alertes, {}, T0);
  assert.equal(premier.nouvelles.length, 1);
  const second = parc.avisDuParc(alertes, premier.garder, T0);
  assert.equal(second.nouvelles.length, 0);
  // Revenue en ligne : la panne est réglée, et pourra être signalée de nouveau
  const retour = parc.avisDuParc(parc.alertesInstallation(installation(), T0), second.garder, T0);
  assert.deepEqual(retour.reglees, ["c1:hors-ligne"]);
  assert.deepEqual(retour.garder, {});
  // Une panne de quelques minutes ne donne pas d'alerte
  assert.equal(parc.alertesInstallation(installation({ joint: false, details: null }, { horsLigneDepuis: ilYaMin(5) }), T0).length, 0);
  // Sans jeton : à faire, mais pas dans la cloche
  const jeton = parc.alertesInstallation(installation({ details: null, jeton: "absent" }), T0);
  assert.ok(jeton.length === 1 && !jeton[0].cloche);
  const sauvegarde = parc.alertesInstallation(installation({ details: details({ sauvegarde: { active: true, le: ilYaMin(4000), ok: true } }) }), T0);
  assert.ok(sauvegarde.some((a) => a.cle === "c1:sauvegarde" && a.cloche));
});

test("Plantages : page et message notés sans rien qui reconnaisse quelqu'un", () => {
  assert.equal(plantages.pageDuChemin("/immobilier/baux/cm4x8k2p90001abcd/tal"), "/immobilier/baux/…/tal");
  assert.equal(plantages.pageDuChemin("/portail-client/abcdefghij?x=denis"), "/portail-client/…");
  assert.equal(plantages.pageDuChemin("/immobilier/releve-31"), "/immobilier/releve-31");
  assert.equal(plantages.pageDuChemin("/"), "/");
  assert.equal(plantages.pageDeLaRoute("/immobilier/baux/[id]/page"), "/immobilier/baux/…");
  assert.equal(plantages.pageDeLaRoute("/api/bons/[id]/pret/route"), "/api/bons/…/pret");
  const m = plantages.nettoyerMessage;
  assert.equal(m("Cannot read properties of undefined (reading 'nom')"), "Cannot read properties of undefined (reading 'nom')");
  // Prisma met la requête, donc ses valeurs, dans le message : dernière ligne seulement
  assert.equal(m('\nInvalid `prisma.client.create()` invocation:\n\n{ data: { nom: "Denis Ouellet" } }\n\nUnique constraint failed on the fields: (`courriel`)'), "Unique constraint failed on the fields: (`courriel`)");
  const sale = m("Envoi à denis.ouellet@example.com (418 555-0142), « Denis Ouellet », \"Denis\", 'Denis Ouellet', https://x.com/portail/abc, jeton a1b2c3d4e5f6a7b8c9d0e1f2");
  assert.ok(!/denis|ouellet|0142|x\.com|a1b2c3/i.test(sale), sale);
  assert.ok(m("a ".repeat(500)).length <= 200);
  assert.ok(plantages.estPagePublique("/payer/abc") && !plantages.estPagePublique("/gerant/paie") && !plantages.estPagePublique("/"));
});

test("Plantages : redirections, visiteur parti et ancienne version de l'appli ne comptent pas", () => {
  const erreur = (message, x = {}) => Object.assign(new Error(message), x);
  assert.ok(plantages.aIgnorer(erreur("NEXT_REDIRECT", { digest: "NEXT_REDIRECT;replace;/login;307;" })));
  assert.ok(plantages.aIgnorer(erreur("aborted", { code: "ECONNRESET" })));
  assert.ok(plantages.aIgnorer(erreur("Loading chunk 12 failed", { name: "ChunkLoadError" })));
  assert.ok(plantages.aIgnorer(erreur('Failed to find Server Action "x"')));
  // Robot qui envoie un en-tête de navigation fabriqué (lib de Next)
  assert.ok(plantages.aIgnorer(erreur("The router state header was sent but could not be parsed.")));
  assert.ok(plantages.aIgnorer(erreur("Multiple router state headers were sent. This is not allowed.")));
  assert.ok(plantages.aIgnorer(erreur("The router state header was too large.")));
  assert.ok(!plantages.aIgnorer(erreur("Cannot read properties of null", { digest: "3769587494" })));
});

test("Plantages : le même ne fait que monter le compte, une nouvelle version repart à zéro", () => {
  const p = { page: "/gerant/paie", type: "TypeError", message: "x is null", origine: "serveur" };
  const un = plantages.ajouterPlantage(null, p, { commit: "a", maintenant: T0 });
  assert.ok(un.nouveau);
  const deux = plantages.ajouterPlantage(un.journal, p, { commit: "a", nb: 4, maintenant: T0 });
  assert.ok(!deux.nouveau && deux.journal.length === 1 && deux.journal[0].nb === 5);
  assert.ok(plantages.ajouterPlantage(deux.journal, p, { commit: "b", maintenant: T0 }).nouveau);
  assert.equal(plantages.plantagesRecents(deux.journal, "a", T0).length, 1);
  assert.equal(plantages.plantagesRecents(deux.journal, "b", T0).length, 0);
  assert.equal(plantages.plantagesRecents(deux.journal, "a", new Date(T0.getTime() + 8 * 86400000)).length, 0);
  let j = [];
  for (let i = 0; i < 60; i++) j = plantages.ajouterPlantage(j, { ...p, page: `/p${i}` }, { maintenant: T0 }).journal;
  assert.equal(j.length, plantages.MAX_PLANTAGES);
  assert.equal(j[0].page, "/p59");
});

test("Parc : plantages d'une installation", () => {
  const un = (x = {}) => ({ empreinte: "e1", page: "/gerant/paie", type: "TypeError", message: "", nb: 3, premierLe: ilYaMin(300), dernierLe: ilYaMin(120), ...x });
  const avec = (liste, x) => installation({ details: details({ plantages: liste }) }, x);
  assert.equal(parc.etatPlantages(installation(), T0), null); // version d'avant ce suivi
  assert.equal(parc.etatPlantages(avec([]), T0).code, "AUCUN");
  const e = parc.etatPlantages(avec([un(), un({ empreinte: "e2", nb: 1, dernierLe: ilYaMin(4 * 24 * 60) })]), T0);
  assert.equal(e.code, "RECENTS");
  assert.equal(e.label, "4 plantages, le dernier il y a 2 h");
  const alertes = parc.alertesInstallation(avec([un(), un({ empreinte: "e2", dernierLe: ilYaMin(4 * 24 * 60) })]), T0);
  assert.deepEqual(alertes.map((a) => [a.cle, a.cloche]), [["c1:plantage:e1", true]]);
  assert.match(alertes[0].texte, /VR Premium : la page \/gerant\/paie plante \(3 fois/);
  // Notre propre appli s'avise elle-même : pas deux avis
  assert.equal(parc.alertesInstallation(avec([un()], { locale: true }), T0)[0].cloche, false);
  assert.equal(parc.etatPlantages(avec([un({ dernierLe: ilYaMin(4 * 24 * 60) })]), T0).code, "ANCIENS");
});

test("Parc : résumé, phrase et ordre des cartes", () => {
  const sha = "a".repeat(40);
  const liste = [
    installation({ github: { main: { sha }, base: sha, enAttente: 0 } }, { id: "a", clientId: "a", nom: "Bravo" }),
    installation({ github: { main: { sha: "m".repeat(40) }, base: sha, enAttente: 4 } }, { id: "b", clientId: "b", nom: "Alpha" }),
    installation({ joint: false, details: null }, { id: "c", clientId: "c", nom: "Charlie", horsLigneDepuis: ilYaMin(80) }),
  ];
  const r = parc.resumeParc(liste, T0);
  assert.equal(r.total, 3);
  assert.equal(r.enLigne, 2);
  assert.equal(r.horsLigne, 1);
  assert.equal(r.aJour, 1);
  assert.equal(r.enRetard, 1);
  assert.equal(r.modifications, 4);
  assert.equal(parc.phraseParc(r), "3 installations · 2 en ligne, 1 hors ligne · 1 à jour, 1 en retard.");
  assert.deepEqual(parc.trierParc(liste, T0).map((i) => i.nom), ["Charlie", "Alpha", "Bravo"]);
  assert.match(parc.phraseParc(parc.resumeParc([], T0)), /Aucune installation/);
  assert.equal(parc.ilYa(ilYaMin(1), T0), "à l'instant");
  assert.equal(parc.ilYa(ilYaMin(45), T0), "il y a 45 min");
});

// ---------- Prélèvement automatique des factures ----------

const facture = (id, numero, echeance, total, extra = {}) => ({ id, numero, statut: "IMPAYEE", total, montantPaye: 0, dateEcheance: new Date(`${echeance}T12:00:00Z`), ...extra });

test("prélèvement : factures échues depuis l'adhésion, une fois chacune", () => {
  const factures = [
    facture("a", "FA-010", "2026-11-15", 99), // échue avant l'adhésion
    facture("b", "FA-011", "2026-12-01", 99),
    facture("c", "FA-012", "2026-12-03", 120, { montantPaye: 20 }), // solde 100
    facture("d", "FA-013", "2026-12-20", 99), // pas encore échue
    facture("e", "FA-014", "2026-12-02", 99, { statut: "PAYEE", montantPaye: 99 }),
    facture("f", "FA-015", "2026-12-02", 99), // virement Interac déclaré
    facture("g", "FA-016", "2026-12-02", 0.3), // sous le minimum de Stripe
  ];
  // Adhésion activée le 25 novembre à 22 h 30 au Québec (26 en UTC)
  const r = prel.facturesAPrelever(factures, { aujourdhui: "2026-12-04", activeLe: new Date("2026-11-26T03:30:00Z"), interac: ["f"] });
  assert.deepEqual(r.map((x) => [x.facture.numero, x.montant]), [["FA-011", 99], ["FA-012", 100]]);
  // Déjà prélevée (même refusée) : pas reprise toute seule
  const deja = prel.facturesAPrelever(factures, { aujourdhui: "2026-12-04", activeLe: "2026-11-25", debits: [{ factureAboId: "b" }], interac: ["f"] });
  assert.deepEqual(deja.map((x) => x.facture.numero), ["FA-012"]);
  // Rattrapage de 5 jours au plus après l'échéance
  assert.deepEqual(prel.facturesAPrelever(factures, { aujourdhui: "2026-12-07", activeLe: "2026-11-25", interac: ["f"] }).map((x) => x.facture.numero), ["FA-012"]);
  assert.deepEqual(prel.facturesAPrelever(factures, { aujourdhui: "2026-12-09", activeLe: "2026-11-25" }), []);
  // L'échéance du jour même de l'adhésion compte
  assert.deepEqual(prel.facturesAPrelever([facture("h", "FA-020", "2026-12-04", 50)], { aujourdhui: "2026-12-04", activeLe: "2026-12-04" }).map((x) => x.montant), [50]);
  assert.deepEqual(prel.facturesAPrelever(factures, { aujourdhui: "2026-12-04" }), []);
});

test("prélèvement : clé du débit, libellé, accord et type de transaction", () => {
  assert.equal(prel.periodeDebit("FA-012", []), "FA-012");
  assert.equal(prel.periodeDebit("FA-012", ["FA-012", "FA-011"]), "FA-012 (2)");
  assert.equal(prel.periodeDebit("FA-012", ["FA-012", "FA-012 (2)"]), "FA-012 (3)");
  assert.equal(prel.libelleDebit("2026-12"), "décembre 2026");
  assert.equal(prel.libelleDebit("FA-012 (2)"), "Facture FA-012 (2)");
  assert.equal(prel.libelleDebit(""), "");
  assert.match(prel.descriptionMandat("ABO", "l'abonnement « Forfait » de Garage X"), /^À la date d'échéance de chaque facture de l'abonnement « Forfait » de Garage X : le solde de la facture/);
  assert.match(prel.descriptionMandat("COPRO", "unité 101"), /charges communes/);
  assert.equal(prel.typeTransaction("ABO"), "business");
  assert.equal(prel.typeTransaction("COPRO"), "personal");
  assert.equal(prel.typeTransaction("IMMO"), "personal");
});

test("prélèvement : état d'une facture (prévu, en cours, reçu, refusé, hors)", () => {
  const p = { statut: "ACTIF", activeLe: new Date("2026-11-26T03:30:00Z") };
  const f = facture("b", "FA-011", "2026-12-01", 99);
  assert.deepEqual(prel.etatPrelevementFacture(f, p, []), { code: "PREVU", date: "2026-12-01" });
  assert.deepEqual(prel.etatPrelevementFacture(facture("a", "FA-010", "2026-11-15", 99), p, []), { code: "HORS", date: "2026-11-15" });
  assert.equal(prel.etatPrelevementFacture(f, { ...p, statut: "ANNULE" }, []), null);
  assert.equal(prel.etatPrelevementFacture(f, null, []), null);
  const refuse = { id: "d1", factureAboId: "b", montant: 99, statut: "ECHOUE", creeLe: new Date("2026-12-01T13:00:00Z") };
  const repris = { id: "d2", factureAboId: "b", montant: 99, statut: "EN_COURS", creeLe: new Date("2026-12-05T14:00:00Z") };
  const autre = { id: "d3", factureAboId: "x", montant: 50, statut: "REUSSI", creeLe: new Date("2026-12-06T14:00:00Z") };
  assert.equal(prel.etatPrelevementFacture(f, p, [refuse]).code, "ECHOUE");
  const e = prel.etatPrelevementFacture(f, p, [refuse, repris, autre]);
  assert.equal(e.code, "EN_COURS");
  assert.equal(e.debit.id, "d2");
  assert.equal(e.date, "2026-12-05");
  const payee = { ...f, statut: "PAYEE", montantPaye: 99 };
  assert.equal(prel.etatPrelevementFacture(payee, p, [{ ...repris, statut: "REUSSI" }]).code, "REUSSI");
  // Refusée puis payée autrement : plus rien à signaler
  assert.equal(prel.etatPrelevementFacture(payee, p, [refuse]), null);
  assert.equal(prel.etatPrelevementFacture({ ...f, total: 0.2 }, p, []), null);
});

test("texto de facture : montant, période, échéance, lien de paiement", () => {
  const f = { numero: "FA-012", total: 114.98, montantPaye: 0, statut: "IMPAYEE", periodeDebut: "2026-12-01", periodeFin: "2026-12-31", dateEmission: "2026-12-01", dateEcheance: "2026-12-16" };
  const t = texteFactureSms(f, { entreprise: "kontrolshop", lien: "https://x.test/payer-facture/abc" });
  assert.equal(t, "kontrolshop : facture FA-012 de 114,98 $ pour décembre 2026, payable d'ici le 16 décembre 2026. Payer en ligne : https://x.test/payer-facture/abc");
  // Pas d'espace insécable (affichage des montants sur certains téléphones)
  assert.ok(!/[\u00a0\u202f]/.test(t));
  // Sans lien, sans nom d'entreprise : phrase qui commence par une majuscule
  assert.equal(texteFactureSms(f), "Facture FA-012 de 114,98 $ pour décembre 2026, payable d'ici le 16 décembre 2026.");
  // Payée en partie : le solde
  assert.match(texteFactureSms({ ...f, montantPaye: 50 }, { entreprise: "kontrolshop" }), /Solde à payer : 64,98 \$\.$/);
  // Période qui n'est pas un mois complet
  assert.match(texteFactureSms({ ...f, periodeDebut: "2026-11-04", periodeFin: "2026-12-03" }), /^Facture FA-012 de 114,98 \$ pour la période du 4 novembre au 3 décembre 2026, payable/);
  // Facture ponctuelle : pas de période
  assert.match(texteFactureSms({ ...f, periodeDebut: null, periodeFin: null }, { entreprise: "kontrolshop" }), /^kontrolshop : facture FA-012 de 114,98 \$, payable/);
});

test("texto de facture : prélèvement automatique prévu, rappel de retard", () => {
  const f = { numero: "FA-012", total: 114.98, montantPaye: 0, statut: "IMPAYEE", periodeDebut: "2026-12-01", periodeFin: "2026-12-31", dateEmission: "2026-12-01", dateEcheance: "2026-12-16" };
  const auto = texteFactureSms(f, { entreprise: "kontrolshop", lien: "https://x.test/p", prelevement: { code: "PREVU", date: "2026-12-16" } });
  assert.equal(auto, "kontrolshop : facture FA-012 de 114,98 $ pour décembre 2026. Elle sera prélevée automatiquement le 16 décembre 2026 : rien à faire.");
  const rappel = texteFactureSms({ ...f, montantPaye: 14.98 }, { entreprise: "kontrolshop", lien: "https://x.test/p", rappel: true });
  assert.equal(rappel, "Rappel — kontrolshop : la facture FA-012 pour décembre 2026 est échue depuis le 16 décembre 2026. Solde : 100,00 $. Payer en ligne : https://x.test/p Si c'est déjà réglé, ignorez ce message.");
  // Un rappel ne parle pas du prélèvement prévu
  assert.match(texteFactureSms(f, { rappel: true, prelevement: { code: "PREVU", date: "2026-12-16" } }), /^Rappel — la facture/);
});

test("tableau de bord : à faire, du plus pressant au moins pressant ; phrase et barres", () => {
  const aujourdhui = "2027-01-15", net = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const abo = (id, plus) => ({ ...mensuel, id, client: { nom: `Client ${id}` }, lignes: [{ quantite: 1, prixUnitaire: 100 }], dateDebut: "2026-01-01", prochaineFacturation: "2027-02-01", ententes: [{ statut: "SIGNEE" }], ...plus });
  const fac = (id, dateEcheance, plus) => ({ id, numero: `FA-${id}`, client: { nom: `Client ${id}` }, statut: "IMPAYEE", total: 100, montantPaye: 0, dateEcheance, envoyeeLe: "2026-12-01T15:00:00Z", ...plus });
  const abonnements = [abo("a"), abo("b", { prochaineFacturation: "2027-01-01" }), abo("c", { ententes: [{ statut: "ENVOYEE" }] }), abo("d", { statut: "TERMINE", ententes: [] })];
  const factures = [fac("1", "2027-01-20", { envoyeeLe: null }), fac("2", "2027-01-10"), fac("3", "2026-12-01", { envoyeeLe: null, montantPaye: 40 }), fac("4", "2026-12-01", { statut: "PAYEE" })];
  const liste = V.aFaireAbo({ abonnements, factures, modalites: true, auto: { factureAuto: true }, aujourdhui });
  // Une facture en retard jamais envoyée n'y est qu'une fois ; un abonnement arrêté, jamais
  assert.deepEqual(liste.map((x) => x.cle), ["RETARD-3", "RETARD-2", "FACTURER-b", "ENVOYER-1", "ENTENTE-c"]);
  assert.equal(liste[0].montant, 60);
  assert.equal(liste[0].detail, "FA-3, 45 jours de retard");
  assert.deepEqual(V.aFaireAbo({ abonnements: [], factures: [], modalites: false, aujourdhui }).map((x) => x.cle), ["modalites"]);
  const actifs = abonnements.slice(0, 3), phrase = (l, f = factures) => net(V.phraseAbo({ actifs, liste: l, factures: f, aujourdhui }));
  assert.equal(phrase(liste), "3 abonnements actifs, 300 $ par mois. Client 3 a 45 jours de retard, et 1 autre facture est échue.");
  assert.match(phrase(liste.slice(2)), /La période de Client b est à facturer\.$/);
  assert.match(phrase([]), /Prochaine facture : Client b, le 1er janvier\.$/);
  assert.match(V.phraseAbo({ actifs: [], liste: [], factures: [], aujourdhui }), /^Aucun abonnement actif/);
  assert.deepEqual(V.agesAbo(factures, aujourdhui).map((x) => x.total), [100, 100, 60]);
  const mois = V.encaisseParMois([{ date: "2027-01-05T12:00:00Z", montant: 50 }, { date: "2026-12-31T12:00:00Z", montant: 20.5 }, { date: "2026-07-31T12:00:00Z", montant: 9 }], aujourdhui);
  assert.deepEqual(mois.map((m) => [m.cle, m.total]), [["2026-08", 0], ["2026-09", 0], ["2026-10", 0], ["2026-11", 0], ["2026-12", 20.5], ["2027-01", 50]]);
  // Un moment précis est lu au Québec : le 31 à 21 h, pas le 1er
  assert.equal(V.courte("2027-02-01T02:00:00Z"), "31 janvier");
  assert.equal(V.courte("2027-02-01"), "1er février");
});

// Les autres pages des Abonnements : phrases, papiers et chiffres
const net = (x) => x.replace(/[\u00a0\u202f]/g, " ");
const aPayer = (numero, nom, dateEcheance, plus) => ({ id: numero, numero, client: { id: nom, nom }, statut: "IMPAYEE", total: 100, montantPaye: 0, dateEcheance, envoyeeLe: "2026-12-01T15:00:00Z", paiements: [], ...plus });

test("factures : chaque vue, la phrase, le papier et la fiche", () => {
  const le = "2027-01-15", l = [aPayer("FA-1", "Aux Érables", "2027-01-20"), aPayer("FA-2", "Garage B", "2027-01-05", { montantPaye: 40 }), aPayer("FA-3", "Garage C", "2026-12-01", { statut: "PAYEE", montantPaye: 100 }), aPayer("FA-4", "Garage D", "2026-12-01", { statut: "ANNULEE" })];
  assert.deepEqual(V.facturesDeVue(l, "ouvertes", le).map((f) => f.numero), ["FA-2", "FA-1"]); // la plus en retard d'abord
  assert.equal(net(V.phraseFactures(l, le)), "2 factures à recevoir, 160,00 $. Celle de Garage B est en retard depuis 10 jours.");
  assert.match(net(V.phraseFactures([l[0]], le)), /Prochaine échéance : Aux Érables, le 20 janvier\.$/);
  assert.match(V.phraseFactures([{ ...l[0], envoyeeLe: null }], le), /n'a pas encore été envoyée\.$/);
  assert.equal(V.phraseFactures([l[2]], le), "Tout est payé : aucune facture à recevoir.");
  assert.deepEqual([V.papierFacture(l[1], le).tampon, net(V.papierFacture(l[1], le).montant)], ["En retard · 10 j", "60,00 $"]);
  assert.equal(V.papierFacture(l[0], le).note, "Échéance le 20 janvier");
  assert.equal(net(V.phraseFacture(l[1], le)), "Il reste 60,00 $ sur 100,00 $, 10 jours de retard. Aucun rappel envoyé encore.");
  assert.match(V.phraseFacture({ ...l[3], annuleeLe: "2026-12-02", motifAnnulation: "Erreur" }, le), /^Annulée le 2 décembre : Erreur\./);
});

test("clients : où en est chacun, les plus pressants d'abord", () => {
  const le = "2027-01-15", abo = { ...mensuel, statut: "ACTIF", titre: "Forfait ferme", lignes: [{ quantite: 2, prixUnitaire: 50 }] };
  const client = (nom, abonnements, facturesAbonnement) => { const c = { id: nom, nom, abonnements, facturesAbonnement }; return { ...c, etat: V.etatClientAbo(c, le) }; };
  const l = [client("À jour", [abo], []), client("Doit", [abo], [aPayer("FA-1", "Doit", "2027-01-20")]), client("Retard", [], [aPayer("FA-2", "Retard", "2027-01-05")]), client("Parti", [{ ...abo, statut: "TERMINE" }], [])];
  assert.deepEqual(l.map((c) => c.etat.code), ["JOUR", "DU", "RETARD", "SANS"]);
  assert.deepEqual(V.clientsPressants(l).map((c) => c.nom), ["Retard", "Doit", "À jour", "Parti"]);
  assert.equal(V.phraseClients(l), "2 clients abonnés. Retard a 10 jours de retard.");
  assert.equal(V.phraseClients([l[0]]), "1 client abonné. Tout le monde est à jour.");
  assert.equal(net(V.phraseClientAbo(l[1])), "Forfait ferme, 100 $ par mois. Doit 100,00 $.");
  assert.deepEqual([net(V.papierClient(l[2]).tampon), V.papierClient(l[3]).montant, V.papierClient(l[3]).tampon], ["100 $ en retard", null, null]);
});

test("abonnement : sa phrase et ses papiers", () => {
  const a = { ...mensuel, id: "a", statut: "ACTIF", titre: "Forfait ferme", client: { nom: "Garage B" }, lignes: [{ quantite: 1, prixUnitaire: 100 }], dateDebut: "2026-01-01", prochaineFacturation: "2027-02-01", ententes: [{ statut: "ENVOYEE" }], factures: [1, 2, 3].map((n) => aPayer(`FA-${n}`, "Garage B", "2027-01-20")) };
  assert.equal(net(V.phraseAbonnement(a, "2027-01-15")), "100,00 $ par mois. Prochaine facture le 1er février. Entente à signer par le client.");
  assert.match(V.phraseAbonnement({ ...a, ententes: [{ statut: "SIGNEE" }] }, "2027-02-01"), /La période du 1er février est à facturer\.$/);
  assert.match(V.phraseAbonnement({ ...a, statut: "SUSPENDU" }, "2027-02-01"), /^Suspendu/);
  const p = V.papiersAbonnement(a, "2027-01-15");
  assert.deepEqual(p.map((x) => x.entete), ["Entente", "Facture", "Facture"]);
  assert.deepEqual([p[0].tampon, p[0].note], ["À signer", "par mois"]);
});

test("dépenses : pour qui, chiffres de l'année et des six mois", () => {
  const le = "2027-01-15", dep = (date, montant, parts, plus) => ({ id: date, date, montant, tps: 0, tvq: 0, description: "Hébergement", payeA: "Railway", parts: parts.map(([nom, m]) => ({ montant: m, client: { nom } })), ...plus });
  const l = [dep("2027-01-02", 90, [["A", 30], ["B", 30]], { statutFacture: "IMPAYEE" }), dep("2026-12-20", 50, [["A", 50]]), dep("2026-12-05", 10, [])];
  assert.deepEqual(l.map(V.pourQui), ["2 clients et frais généraux", "A", "Frais généraux"]);
  const x = V.chiffresDepenses(l, le);
  assert.deepEqual([x.mois, x.total, x.generaux, x.montantAPayer], [90, 90, 30, 90]);
  assert.deepEqual(x.mensuel.map((m) => m.total), [0, 0, 0, 0, 60, 90]);
  assert.equal(net(V.phraseDepenses(l, le)), "90 $ ce mois-ci, 90 $ en 2027. La facture de Railway attend aux comptes à payer.");
  assert.match(V.phraseDepenses([], le), /^Aucune dépense encore/);
  assert.deepEqual([V.papierDepense(l[0]).tampon, V.papierDepense(l[1]).tampon], ["À payer", "20 décembre"]);
  assert.equal(V.fournisseurDe({}), "Sans fournisseur");
});

test("rentabilité, documents et réglages : la phrase dit l'essentiel", () => {
  const r = (clients, revenus, depenses) => ({ clients, totaux: { revenus, depenses, marge: revenus - depenses } }), noms = { a: "Garage A", b: "Garage B" };
  assert.equal(net(V.phraseRentabilite(r([{ clientId: "a", marge: 80 }, { clientId: "b", marge: -10 }], 100, 30), noms)), "Il reste 70 $ sur 100 $ facturés. Garage B est à perte.");
  assert.equal(net(V.phraseRentabilite(r([{ clientId: "a", marge: 80 }], 100, 20), noms)), "Il reste 80 $ sur 100 $ facturés. Garage A rapporte le plus.");
  assert.match(net(V.phraseRentabilite(r([{ clientId: "a", marge: -5 }], 10, 15), noms)), /^Une perte de 5 \$ : 15 \$ de dépenses/);
  assert.equal(net(V.signe(-171.1)), "−171,10 $");
  const envoi = (id) => ({ client: { id, nom: noms[id] } }), actifs = [{ id: "a", nom: "Garage A" }, { id: "b", nom: "Garage B" }], guide = { titre: "Guide", envois: [envoi("a"), envoi("a")] };
  assert.equal(V.clientsServis(guide).length, 1);
  assert.equal(V.phraseDocuments([guide], actifs), "1 document à envoyer. Garage B n'en a reçu aucun.");
  assert.equal(V.phraseDocuments([guide, { titre: "Conditions", envois: [] }], actifs), "2 documents à envoyer. « Conditions » n'a encore été envoyé à personne.");
  assert.match(V.phraseDocuments([{ ...guide, envois: [envoi("a"), envoi("b")] }], actifs), /en ont reçu au moins un\.$/);
  assert.match(V.phraseReglages({ reglages: {}, auto: {} }), /^Dis d'abord/);
  assert.equal(V.phraseReglages({ reglages: { modalites: "Interac" }, auto: { factureAuto: true, envoiAuto: true, rappelRetard: true, joursRappel: 5 } }), "Chaque facture est émise et envoyée toute seule. Un rappel part 5 jours après l'échéance.");
  assert.match(V.phraseReglages({ reglages: {}, auto: {}, interac: { actif: true } }), /s'émet à la main\. Aucun rappel/);
});

console.log(`\n${reussis} tests réussis`);
