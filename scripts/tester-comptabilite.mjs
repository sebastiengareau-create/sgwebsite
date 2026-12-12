// Vérifie le visuel de l'accueil de la Comptabilité (lib/comptaVisuel.js) :
// les 12 derniers mois, les piles de pièces proportionnelles au plus grand
// montant, la phrase du mois et la liste « À faire », le plus pressant
// d'abord.
//
//   node scripts/tester-comptabilite.mjs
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
const { prochainePaieVue, phrasePaie } = await import("../lib/paieVisuel.js");
const { achatsParAnnee, phraseFournisseur, parcFournisseurs, phraseFournisseurs, couleurFournisseur } = await import("../lib/fournisseurVisuel.js");
const { joursAvant, trancheJours, trancheDepense, filtrerDepenses, groupesDepenses, resumeComptesAPayer, phraseComptesAPayer, enveloppesCasier, soldesParFournisseur, texteEcheance } = await import("../lib/comptesAPayerVisuel.js");
const { douzeDerniersMois, pilesDesMois, phraseMois, aFaireCompta, CONSEILS_MOIS_COMPTA } = await import("../lib/comptaVisuel.js");
const { versNombre, cleNumero, lireArticles, comparerCatalogue, piecesTouchees, prixVenteArticle, filtreRecherche } = await import("../lib/catalogueFournisseur.js");
const { normaliserPanier, associationsProposees, prixVenteProposes, totalPanier } = await import("../lib/panierFournisseur.js");
const { encoderOctets, decoderOctets, encoderLignes } = await import("../lib/sauvegardeOctets.js");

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

test("les 12 derniers mois traversent l'année", () => {
  const m = douzeDerniersMois(2026, 3);
  assert.equal(m.length, 12);
  assert.deepEqual(m[0], { annee: 2025, mois: 4 });
  assert.deepEqual(m[9], { annee: 2026, mois: 1 });
  assert.deepEqual(m[11], { annee: 2026, mois: 3 });
});

test("piles proportionnelles au plus grand montant, au moins une pièce", () => {
  const piles = pilesDesMois([
    { annee: 2026, mois: 1, revenus: 10000, depenses: 5000 },
    { annee: 2026, mois: 2, revenus: 40, depenses: 0 },
    { annee: 2026, mois: 3, revenus: -200, depenses: 12000 },
  ], { pieces: 16 });
  assert.equal(piles[2].piecesDepenses, 16); // le plus grand montant
  assert.equal(piles[0].piecesRevenus, 13);
  assert.equal(piles[0].piecesDepenses, 7);
  assert.equal(piles[1].piecesRevenus, 1); // petit, mais visible
  assert.equal(piles[1].piecesDepenses, 0);
  assert.equal(piles[2].piecesRevenus, 0); // négatif : aucune pièce
  assert.equal(piles[2].benefice, -12200);
  assert.equal(piles[0].libelle, "janv.");
});

test("aucune écriture : aucune pile", () => {
  const piles = pilesDesMois([{ annee: 2026, mois: 5, revenus: 0, depenses: 0 }]);
  assert.equal(piles[0].piecesRevenus, 0);
  assert.equal(piles[0].piecesDepenses, 0);
});

test("phrase du mois : bénéfice, perte ou rien aux livres", () => {
  assert.equal(t(phraseMois({ mois: 11, revenus: 1000, depenses: 400, enCours: true })), "Novembre jusqu'ici : 1 000,00 $ de revenus et 400,00 $ de dépenses, un bénéfice de 600,00 $.");
  assert.match(t(phraseMois({ mois: 2, revenus: 100, depenses: 300, enCours: false })), /^Février : .*une perte de 200,00 \$\.$/);
  assert.equal(phraseMois({ mois: 7, revenus: 0, depenses: 0, enCours: true }), "Juillet : aucun revenu ni aucune dépense aux livres pour l'instant.");
});

test("à faire : tout est à jour", () => {
  const liste = aFaireCompta({ comptesBanque: 1, derniereConciliation: new Date("2026-11-01T12:00:00Z"), aujourdhui: new Date("2026-11-29T12:00:00Z"), periodePrecedente: { mois: 10, ouverte: false, ecritures: 40 } });
  assert.deepEqual(liste, []);
});

test("à faire : le plus pressant d'abord", () => {
  const liste = aFaireCompta({
    aExaminer: 3, comptesBanque: 1, derniereConciliation: new Date("2026-09-01T12:00:00Z"), aujourdhui: new Date("2026-11-29T12:00:00Z"),
    depensesEchues: { nombre: 2, montant: 450 }, facturesEnRetard: { nombre: 1, montant: 120 },
    taxes: 800, retenues: 1500, periodePrecedente: { mois: 10, ouverte: true, ecritures: 12 }, hrefFactures: "/secretaire/factures",
  });
  assert.deepEqual(liste.map((a) => a.cle), ["echues", "transactions", "conciliation", "retard", "retenues", "taxes", "fermeture"]);
  assert.equal(liste[0].niveau, "urgent");
  assert.equal(t(liste[0].texte), "2 factures de fournisseurs échues : 450,00 $");
  assert.equal(liste[1].texte, "3 transactions bancaires à examiner");
  assert.equal(liste[2].texte, "Dernière conciliation bancaire il y a 89 jours");
  assert.equal(liste[6].texte, "Octobre n'est pas encore fermé");
});

test("à faire : sans compte de banque ni écriture, rien sur la conciliation ou la fermeture", () => {
  const liste = aFaireCompta({ comptesBanque: 0, periodePrecedente: { mois: 10, ouverte: true, ecritures: 0 }, facturesEnRetard: { nombre: 1, montant: 50 } });
  assert.deepEqual(liste.map((a) => a.cle), ["retard"]);
  assert.equal(liste[0].href, null); // sans la section des factures : pas de lien
});

test("à faire : jamais concilié", () => {
  const liste = aFaireCompta({ comptesBanque: 2 });
  assert.equal(liste[0].texte, "Aucune conciliation bancaire encore");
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

test("fournisseurs : les plus actifs d'abord, phrase de l'accueil", () => {
  const f = (id, o) => ({ id, nom: id, actif: true, aPayer: 0, enRetard: 0, enRoute: 0, achatsAnnee: 0, ...o });
  const parc = parcFournisseurs([
    f("calme", { achatsAnnee: 50 }), f("route", { enRoute: 2 }), f("du", { aPayer: 300 }), f("retard", { aPayer: 100, enRetard: 100 }),
    f("ferme", { actif: false, aPayer: 999 }), f("gros", { aPayer: 900 }),
  ]);
  assert.deepEqual(parc.map((x) => x.id), ["retard", "gros", "du", "route", "calme"]);
  assert.equal(couleurFournisseur("abc"), couleurFournisseur("abc"));
  assert.equal(t(phraseFournisseurs({ nbActifs: 12, aPayer: 3840, nbAPayer: 4, enRetard: 812.4, enRoute: 2 })), "12 fournisseurs actifs · 3 840,00 $ à payer à 4, dont 812,40 $ en retard · 2 commandes en route.");
  assert.equal(phraseFournisseurs({ nbActifs: 1 }), "1 fournisseur actif · rien à payer.");
});

test("paie : compte à rebours de la prochaine paie et phrase de l'en-tête", () => {
  const vue = prochainePaieVue("2026-12-04", "2026-11-29");
  assert.equal(vue.jours, 5);
  assert.equal(vue.grand, "J-5");
  assert.equal(vue.texte, "Prochaine paie vendredi 4 décembre, dans 5 jours");
  assert.equal(prochainePaieVue("2026-11-30", "2026-11-29").grand, "Demain");
  assert.equal(prochainePaieVue("2026-11-29", "2026-11-29").texte, "La paie est versée aujourd'hui");
  assert.equal(prochainePaieVue(null, "2026-11-29"), null);
  assert.equal(t(phrasePaie({ prochaine: vue, dernierLot: { numero: 12, statut: "COMPTABILISEE", totalNet: 8420, nbEmployes: 6 }, brouillons: 1 })),
    "Prochaine paie vendredi 4 décembre, dans 5 jours · 1 lot en brouillon à comptabiliser · dernier lot #12 : 8 420,00 $ versés à 6 employés.");
  assert.equal(phrasePaie({ nbEmployes: 3 }), "3 employés actifs · aucun lot de paie encore : calcule la première paie.");
});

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

  test("comptes à payer : tranches d'échéance", () => {
    assert.deepEqual([-3, 0, 7, 8, 30, 31, null].map(trancheJours), ["RETARD", "SEMAINE", "SEMAINE", "MOIS", "MOIS", "PLUS_TARD", "PLUS_TARD"]);
    assert.equal(joursAvant(le(-5), maintenant), -5);
    assert.equal(joursAvant(null, maintenant), null);
    assert.deepEqual(liste.map((d) => trancheDepense(d, maintenant)), ["RETARD", "SEMAINE", "SEMAINE", "MOIS", "PLUS_TARD", "PLUS_TARD", null, null]);
    assert.deepEqual(liste.slice(0, 7).map((d) => texteEcheance(d, maintenant)).map(tt),
      ["En retard de 5 j", "Due aujourd'hui", "Due dans 6 j", "Due le 20 déc.", "Due le 14 janv.", "Sans échéance", "Payée"]);
  });

  test("comptes à payer : vues, groupes et soldes par fournisseur", () => {
    const ids = (l) => l.map((d) => d.id);
    assert.deepEqual(ids(filtrerDepenses(liste, { vue: "IMPAYEE" }, maintenant)), ["a", "b", "c", "d", "e", "f"]);
    assert.deepEqual(ids(filtrerDepenses(liste, { vue: "IMPAYEE", tranche: "SEMAINE" }, maintenant)), ["b", "c"]);
    assert.deepEqual(ids(filtrerDepenses(liste, { vue: "PAYEE" }, maintenant)), ["h", "g"]); // payées : les plus récentes d'abord
    assert.deepEqual(ids(filtrerDepenses(liste, { vue: "TOUTES", fournisseurId: "f2" }, maintenant)), ["b", "d"]);
    assert.deepEqual(groupesDepenses(filtrerDepenses(liste, { vue: "TOUTES" }, maintenant), maintenant).map((g) => [g.cle, ids(g.elements), g.total]),
      [["RETARD", ["a"], 500], ["SEMAINE", ["b", "c"], 500], ["MOIS", ["d"], 400], ["PLUS_TARD", ["e", "f"], 75], ["PAYEE", ["h", "g"], 200]]);
    assert.deepEqual(soldesParFournisseur(liste, maintenant).map((f) => [f.nom, f.total, f.nombre, f.enRetard, f.nbEnRetard]),
      [["Pièces Rive-Sud", 850, 3, 500, 1], ["Huiles Pro", 600, 2, 0, 0], ["Bureau Plus", 25, 1, 0, 0]]);
  });

  test("comptes à payer : chiffres, phrase et casier de l'en-tête", () => {
    const r = resumeComptesAPayer(liste, { payees: { n: 57, total: 9000 }, payeMois: { n: 2, total: 200 }, maintenant });
    assert.deepEqual([r.IMPAYEE.n, r.IMPAYEE.total, r.PAYEE.n, r.TOUTES.n, r.fournisseurs], [6, 1475, 57, 63, 3]);
    assert.deepEqual(Object.values(r.tranches).map((x) => [x.n, x.total]), [[1, 500], [2, 500], [1, 400], [2, 75]]);
    assert.equal(tt(phraseComptesAPayer(r, maintenant)),
      "6 factures à payer à 3 fournisseurs (1 475 $), dont 1 en retard (500 $) · 500 $ à payer d'ici 7 jours · 200 $ payés en novembre.");
    assert.equal(phraseComptesAPayer(resumeComptesAPayer([liste[6]], { maintenant }), maintenant), "Rien à payer : tous les fournisseurs sont à jour.");
    // Sans le total des payées, celles de la liste
    assert.equal(resumeComptesAPayer(liste, { maintenant }).PAYEE.n, 2);
    const e = enveloppesCasier(liste, maintenant);
    assert.deepEqual(Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v.map((x) => x.id)])), { RETARD: ["a"], SEMAINE: ["b", "c"], MOIS: ["d"], PLUS_TARD: ["e", "f"] });
    assert.equal(tt(e.RETARD[0].texte), "Pièces Rive-Sud · 500,00 $ · en retard de 5 jours · Facture a");
    assert.equal(e.PLUS_TARD[1].jours, null);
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

console.log(`\n${reussis} tests réussis`);
