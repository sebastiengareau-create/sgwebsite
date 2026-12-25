// Vérifie la recherche rapide (Ctrl+K) : lecture de ce qui est tapé, ordre
// des groupes, pages offertes selon le menu, passages mis en évidence
// (lib/rechercheRapideCalculs.js). La recherche dans la base elle-même est
// vérifiée par « npm run test:parcours ».
//
//   npm run test:recherche
//
// Aucune base de données n'est lue.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { TYPES_RECHERCHE, lireRecherche, assezLong, classerGroupes, decouper, pagesOffertes, chercherPages } from "../lib/rechercheRapideCalculs.js";
import { SECTIONS_EMPRUNTABLES } from "../lib/sectionsMenu.js";

let nb = 0;
const verifier = (titre, fn) => { fn(); nb += 1; console.log(`  ✓ ${titre}`); };
const lien = (href) => { const s = SECTIONS_EMPRUNTABLES.find((x) => x.href === href); return { href, label: s.label, icone: s.icone, groupe: s.groupe }; };
const MENU = SECTIONS_EMPRUNTABLES.map((s) => lien(s.href));

verifier("un mot de type en tête vise ce type ; seul, c'est une recherche ordinaire", () => {
  const r = lireRecherche("Facture 1042");
  assert.deepEqual(r.mots, ["1042"]);
  assert.deepEqual(r.entier, ["facture", "1042"]);
  assert.ok(r.types.includes("factures") && r.types.includes("facturesAbo") && !r.types.includes("clients"));
  assert.equal(lireRecherche("facture").types, null);
  assert.equal(lireRecherche("Tremblay facture").types, null);
  assert.deepEqual(lireRecherche("Unité 101").types, ["unites"]);
  assert.deepEqual(lireRecherche("Hélène O'Brien-Côté").mots, ["helene", "o", "brien", "cote"]);
});

verifier("rien à chercher sous deux caractères, au plus six mots", () => {
  assert.equal(assezLong(""), false);
  assert.equal(assezLong(" - a "), false);
  assert.equal(assezLong("ab"), true);
  assert.equal(lireRecherche("a b c d e f g h").mots.length, 6);
});

verifier("le type qui a le meilleur résultat d'abord, puis l'ordre des types", () => {
  const g = classerGroupes([
    { type: "bons", resultats: [{ rang: 3 }] }, { type: "factures", resultats: [{ rang: 4 }, { rang: 0 }] },
    { type: "clients", resultats: [{ rang: 3 }] }, { type: "pieces", resultats: [] },
  ]);
  assert.deepEqual(g.map((x) => x.type), ["factures", "clients", "bons"]);
  // Un immeuble et un client passent devant ce qui porte leur nom
  assert.deepEqual(classerGroupes([{ type: "depenses", resultats: [{ rang: 2 }] }, { type: "immeubles", resultats: [{ rang: 3 }] }]).map((x) => x.type), ["immeubles", "depenses"]);
  assert.deepEqual(classerGroupes([{ type: "rendezvous", resultats: [{ rang: 0 }] }, { type: "bons", resultats: [{ rang: 1 }] }, { type: "clients", resultats: [{ rang: 0 }] }]).map((x) => x.type), ["clients", "bons", "rendezvous"]);
});

verifier("mise en évidence : accents compris, texte jamais changé", () => {
  const m = decouper("Hélène Côté", ["cote", "hel"]);
  assert.deepEqual(m, [{ texte: "Hél", trouve: true }, { texte: "ène ", trouve: false }, { texte: "Côté", trouve: true }]);
  for (const t of ["Bœuf & cie", "(418) 555-0122", "", "🚐 VR"]) assert.equal(decouper(t, ["bo", "555", "vr"]).map((x) => x.texte).join(""), t);
  assert.equal(decouper(null, ["a"]).length, 0);
});

verifier("pages : seulement sous un lien du menu de la personne", () => {
  const mecanicien = pagesOffertes([lien("/mecanicien")]);
  assert.deepEqual(mecanicien.map((p) => p.href), ["/mecanicien", "/mon-compte"]);
  const secretaire = pagesOffertes([lien("/secretaire"), lien("/gerant/rapports")]);
  assert.ok(secretaire.some((p) => p.href === "/secretaire/nouveau" && p.creer));
  assert.ok(!secretaire.some((p) => p.href.startsWith("/immobilier") || p.href === "/gerant/rapports/rentabilite"));
  assert.ok(pagesOffertes([lien("/gerant/rapports")], { gerant: true }).some((p) => p.href === "/gerant/rapports/rentabilite"));
});

verifier("créer : tout ce qu'offrait le bouton « + », selon les sections permises", () => {
  const creer = (...hrefs) => pagesOffertes(hrefs.map(lien)).filter((p) => p.creer).map((p) => p.label);
  assert.deepEqual(creer("/secretaire", "/secretaire/clients", "/secretaire/inventaire").slice(0, 6),
    ["Nouveau bon de travail", "Nouvelle soumission", "Facture comptoir", "Nouveau client", "Nouvelle pièce", "Scanner une pièce"]);
  assert.deepEqual(creer("/secretaire/inventaire"), ["Nouvelle pièce", "Scanner une pièce"]);
  assert.deepEqual(creer("/mecanicien"), []);
});

verifier("pages réservées à un profil", () => {
  const a = (client) => pagesOffertes(MENU, { client }).map((p) => p.href);
  assert.ok(!a({}).includes("/abonnements/parc") && !a({}).includes("/secretaire/inventaire/vehicules"));
  assert.ok(a({ parcInstallations: true }).includes("/abonnements/parc") && a({ vehiculesAVendre: true }).includes("/secretaire/inventaire/vehicules"));
});

verifier("chaque page offerte existe, une seule fois, avec un nom", () => {
  const pages = pagesOffertes([...MENU, { href: "/gerant/documents", label: "Documents", icone: "document", groupe: "Finances" }], { gerant: true, client: { parcInstallations: true, vehiculesAVendre: true } });
  assert.equal(new Set(pages.map((p) => p.href)).size, pages.length);
  for (const p of pages) assert.ok(p.label && p.icone && existsSync(new URL(`../app${p.href.split("?")[0]}/page.js`, import.meta.url)), p.href);
});

verifier("chercher une page : par son nom ou ses autres noms, sans accents", () => {
  const pages = pagesOffertes(MENU, { gerant: true });
  assert.equal(chercherPages("releve 31", pages)[0].href, "/immobilier/releve-31");
  assert.equal(chercherPages("comptes a payer", pages)[0].href, "/gerant/comptabilite/comptes-a-payer");
  assert.equal(chercherPages("tvq", pages)[0].href, "/gerant/comptabilite/rapports/tps-tvq");
  assert.equal(chercherPages("nouveau bon", pages)[0].href, "/secretaire/nouveau");
  assert.equal(chercherPages("devis", pages).length > 0, true);
  assert.equal(chercherPages("scan", pages)[0].href, "/secretaire/inventaire?scanner=1");
  assert.deepEqual(chercherPages("zzz", pages), []);
  assert.deepEqual(chercherPages("  ", pages), []);
});

verifier("chaque type a son nom, son icône, sa couleur et ses mots normalisés", () => {
  for (const [cle, t] of Object.entries(TYPES_RECHERCHE)) {
    assert.ok(t.label && t.icone && /^#[0-9a-f]{6}$/.test(t.couleur) && t.mots.length, cle);
    for (const m of t.mots) assert.match(m, /^[a-z]+$/);
  }
});

console.log(`\n${nb} vérifications réussies.`);
