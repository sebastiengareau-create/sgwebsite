// Vérifie les calculs du module Abonnements (lib/abonnementsCalculs.js) :
// périodes de facturation mensuelles et annuelles, prorata de la première
// période, fin du service, montants et taxes, état d'une facture, revenu
// mensuel récurrent, mois payés d'avance d'un nouveau contrat — et le texte
// de la lettre d'entente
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
  repartirEgal, verifierParts, completerParts, rentabilite, etatRentabilite, periodesRentabilite,
  periodeAvance, periodeAFacturer, repriseApresAvance, moisAvanceValide, noteFacturation,
  documentsDuClient, tailleLisible, empreinteCourte, libellePaiementEnLigne,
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
  assert.equal(dechiffrer(c.slice(0, -2) + "xx"), null);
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

console.log(`\n${reussis} tests réussis`);
