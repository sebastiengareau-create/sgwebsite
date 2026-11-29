// Vérifie les mémos internes de l'Immobilier et de la Copropriété
// (lib/memosCalculs.js) : état d'un rappel, tri du fil, confidentiel,
// filtres de la page Mémos, rappels de « À faire » et journal d'un appel,
// d'un texto ou d'un courriel.
//
//   node scripts/tester-memos.mjs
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
  etatRappel, rappelDu, trierMemos, liensAffiches, personnaliser, crochetsRestants, resumeResultats, rappelsParFiche, avecRappels, modelesDu, memosVisibles, filtrerMemos, aFaireMemos, texteJournal, fusionnerLiens, dateRappel, resumeMemo, resumeFil, hrefLien, lienValide, estPersonne, TYPES_MEMO,
} = await import("../lib/memosCalculs.js");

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

const AUJ = "2026-11-29";
const memo = (o) => ({ id: "m", type: "NOTE", texte: "Note", creeLe: "2026-11-20T15:00:00Z", epingle: false, confidentiel: false, liens: [], ...o });

test("date de rappel gardée à midi UTC, sans décalage", () => {
  assert.equal(dateRappel("2026-12-03").toISOString(), "2026-12-03T12:00:00.000Z");
  assert.equal(dateRappel(""), null);
  assert.equal(dateRappel("demain"), null);
});

test("état du rappel : en retard, aujourd'hui, demain, à venir, fait", () => {
  assert.equal(etatRappel(memo({}), AUJ), null);
  const retard = etatRappel(memo({ rappelLe: "2026-11-27T12:00:00Z" }), AUJ);
  assert.equal(retard.code, "EN_RETARD");
  assert.equal(retard.label, "En retard de 2 jours");
  assert.equal(etatRappel(memo({ rappelLe: "2026-11-28T12:00:00Z" }), AUJ).label, "En retard de 1 jour");
  assert.equal(etatRappel(memo({ rappelLe: "2026-11-29T12:00:00Z" }), AUJ).code, "AUJOURDHUI");
  assert.equal(etatRappel(memo({ rappelLe: "2026-11-30T12:00:00Z" }), AUJ).code, "DEMAIN");
  const venir = etatRappel(memo({ rappelLe: "2026-12-04T12:00:00Z" }), AUJ);
  assert.equal(venir.code, "A_VENIR");
  assert.match(venir.label, /4 déc/);
  assert.equal(etatRappel(memo({ rappelLe: "2026-11-01T12:00:00Z", faitLe: "2026-11-02T10:00:00Z" }), AUJ).code, "FAIT");
  assert.equal(rappelDu(memo({ rappelLe: "2026-11-29T12:00:00Z" }), AUJ), true);
  assert.equal(rappelDu(memo({ rappelLe: "2026-11-30T12:00:00Z" }), AUJ), false);
});

test("fil : épinglés d'abord, puis les plus récents", () => {
  const fil = trierMemos([
    memo({ id: "vieux", creeLe: "2026-10-01T12:00:00Z" }),
    memo({ id: "recent", creeLe: "2026-11-28T12:00:00Z" }),
    memo({ id: "epingle", creeLe: "2026-09-01T12:00:00Z", epingle: true }),
  ]);
  assert.deepEqual(fil.map((m) => m.id), ["epingle", "recent", "vieux"]);
});

test("confidentiel : gérants seulement", () => {
  const liste = [memo({ id: "a" }), memo({ id: "b", confidentiel: true })];
  assert.deepEqual(memosVisibles(liste, false).map((m) => m.id), ["a"]);
  assert.deepEqual(memosVisibles(liste, true).map((m) => m.id), ["a", "b"]);
});

test("page Mémos : recherche sans accents, type, immeuble, administrateur, mes rappels", () => {
  const liste = [
    memo({ id: "1", type: "APPEL", texte: "Appel à Hélène pour le chauffe-eau", liens: [{ type: "LOCATAIRE", cibleId: "loc1", libelle: "Hélène Gagnon" }, { type: "LOGEMENT", cibleId: "log1" }], auteurId: "u1" }),
    memo({ id: "2", type: "PLAINTE", texte: "Bruit la nuit", liens: [{ type: "IMMEUBLE", cibleId: "imm2", libelle: "Le 4040" }], rappelLe: "2026-11-29T12:00:00Z", responsableId: "u2", auteurId: "u1" }),
    memo({ id: "3", type: "NOTE", texte: "Entente de paiement", liens: [{ type: "BAIL", cibleId: "bail3" }], rappelLe: "2026-12-10T12:00:00Z", responsableId: "u1", auteurId: "u2" }),
  ];
  const lieux = { "LOGEMENT:log1": "imm1", "BAIL:bail3": "imm2", "IMMEUBLE:imm2": "imm2" };
  const ids = (f) => filtrerMemos(liste, f, { lieux, aujourdhui: AUJ }).map((m) => m.id);
  assert.deepEqual(ids({ recherche: "helene CHAUFFE" }), ["1"]);
  assert.deepEqual(ids({ recherche: "gagnon" }), ["1"]); // nom du lien
  assert.deepEqual(ids({ type: "PLAINTE" }), ["2"]);
  assert.deepEqual(ids({ lieuId: "imm2" }), ["2", "3"]); // immeuble direct, ou par le bail
  assert.deepEqual(ids({ lieuId: "imm1" }), ["1"]);
  assert.deepEqual(ids({ responsableId: "u2" }), ["2", "3"]); // responsable ou auteur
  assert.deepEqual(ids({ mesRappels: true, moi: "u1" }), ["3"]);
  assert.deepEqual(ids({ rappels: "DUS" }), ["2"]);
  assert.deepEqual(ids({ rappels: "A_FAIRE" }), ["2", "3"]);
});

test("à faire : rappels dus, le plus en retard d'abord, avec le lien du mémo", () => {
  const items = aFaireMemos([
    memo({ id: "auj", texte: "Rappeler pour la clé", rappelLe: "2026-11-29T12:00:00Z", responsableNom: "Julie", liens: [{ type: "LOCATAIRE", cibleId: "l1", libelle: "Marc Roy" }] }),
    memo({ id: "retard", type: "APPEL", texte: "Confirmer l'entente", rappelLe: "2026-11-25T12:00:00Z" }),
    memo({ id: "plus-tard", rappelLe: "2026-12-05T12:00:00Z" }),
    memo({ id: "fait", rappelLe: "2026-11-20T12:00:00Z", faitLe: "2026-11-21T12:00:00Z" }),
  ], { aujourdhui: AUJ, module: "IMMO" });
  assert.deepEqual(items.map((i) => i.cle), ["memo:retard", "memo:auj"]);
  assert.equal(items[0].niveau, 0);
  assert.equal(items[0].quoi, "📞 Rappel : Confirmer l'entente");
  assert.equal(items[0].href, "/immobilier/memos?memo=retard");
  assert.equal(items[1].lieu, "Marc Roy");
  assert.equal(items[1].detail, "Aujourd'hui · pour Julie");
  assert.equal(aFaireMemos([memo({ id: "x", rappelLe: "2026-11-29T12:00:00Z" })], { aujourdhui: AUJ, module: "COPRO" })[0].href, "/copropriete/memos?memo=x");
});

test("journal d'un appel, d'un texto et d'un courriel", () => {
  assert.equal(texteJournal({ canal: "APPEL", nom: "Marc Roy", coordonnee: "514 555-1234" }), "Appel à Marc Roy · 514 555-1234");
  assert.equal(texteJournal({ canal: "APPEL", nom: "Marc Roy", coordonnee: "514 555-1234", texte: " Viendra lundi " }), "Appel à Marc Roy · 514 555-1234 — Viendra lundi");
  assert.equal(texteJournal({ canal: "TEXTO", nom: "Marc", coordonnee: "514", texte: "Bonjour" }), "Texto à Marc · 514 :\nBonjour");
  assert.equal(texteJournal({ canal: "COURRIEL", nom: "Marc", coordonnee: "m@x.ca", sujet: "Clés", texte: "Bonjour" }), "Courriel à Marc · m@x.ca — « Clés » :\nBonjour");
});

test("liens sans doublon ; types permis par module ; fiche de chaque lien", () => {
  assert.deepEqual(fusionnerLiens([{ type: "LOCATAIRE", cibleId: "a" }], [{ type: "LOCATAIRE", cibleId: "a" }, { type: "IMMEUBLE", cibleId: "b" }, { type: "", cibleId: "c" }]).map((l) => `${l.type}:${l.cibleId}`), ["LOCATAIRE:a", "IMMEUBLE:b"]);
  assert.equal(lienValide("IMMO", "LOCATAIRE"), true);
  assert.equal(lienValide("IMMO", "COPROPRIETAIRE"), false);
  assert.equal(lienValide("COPRO", "OCCUPANT"), true);
  assert.equal(estPersonne("COPRO", "OCCUPANT"), true);
  assert.equal(estPersonne("IMMO", "LOGEMENT"), false);
  assert.equal(hrefLien("IMMO", { type: "BAIL", cibleId: "b1" }), "/immobilier/baux/b1");
  assert.equal(hrefLien("COPRO", { type: "OCCUPANT", cibleId: "o1" }), null);
});

test("puces d'une carte : sans la fiche où l'on est ni l'immeuble déjà nommé", () => {
  const liens = [
    { type: "LOCATAIRE", cibleId: "loc", lieuId: null }, { type: "BAIL", cibleId: "bail", lieuId: "imm" },
    { type: "LOGEMENT", cibleId: "log", lieuId: "imm" }, { type: "IMMEUBLE", cibleId: "imm", lieuId: "imm" }, { type: "IMMEUBLE", cibleId: "autre", lieuId: "autre" },
  ];
  assert.deepEqual(liensAffiches("IMMO", liens, { type: "LOCATAIRE", id: "loc" }).map((l) => l.cibleId), ["log", "autre"]);
  assert.deepEqual(liensAffiches("IMMO", [{ type: "IMMEUBLE", cibleId: "imm", lieuId: "imm" }]).map((l) => l.cibleId), ["imm"]);
  assert.deepEqual(liensAffiches("COPRO", [{ type: "UNITE", cibleId: "u", lieuId: "b" }, { type: "BATIMENT", cibleId: "b", lieuId: "b" }]).map((l) => l.cibleId), ["u"]);
  // Sur la fiche de l'unité : ni l'unité ni son bâtiment
  assert.deepEqual(liensAffiches("COPRO", [{ type: "COPROPRIETAIRE", cibleId: "c" }, { type: "UNITE", cibleId: "u", lieuId: "b" }, { type: "BATIMENT", cibleId: "b", lieuId: "b" }], { type: "UNITE", id: "u" }).map((l) => l.cibleId), ["c"]);
});

test("résumés : texte sur une ligne, fil d'une fiche", () => {
  assert.equal(resumeMemo("Un\n  deux   trois", 90), "Un deux trois");
  assert.equal(resumeMemo("abcdefghij", 6), "abcde…");
  assert.match(resumeFil([]), /^Aucun mémo/);
  assert.equal(resumeFil([memo({ rappelLe: "2026-11-29T12:00:00Z" }), memo({ rappelLe: "2026-12-29T12:00:00Z" }), memo({})], AUJ), "3 mémos · 1 rappel à faire · 1 à venir");
  assert.equal(TYPES_MEMO.length, 8); // dont « Avis à tous » (envoi groupé)
});

test("envoi groupé : prénom de chacun, sans nom en copie cachée, crochets à remplir", () => {
  assert.equal(personnaliser("Bonjour {prénom},\nVotre logement, {nom}.", "Marie-Ève Tremblay"), "Bonjour Marie-Ève,\nVotre logement, Marie-Ève Tremblay.");
  assert.equal(personnaliser("Bonjour {Prenom},", "Luc"), "Bonjour Luc,");
  assert.equal(personnaliser("Bonjour {prénom},\n\nL'eau", null), "Bonjour,\n\nL'eau");
  assert.deepEqual(crochetsRestants("Coupure le [date]", "de [heure] à [heure] pour [raison]"), ["[date]", "[heure]", "[raison]"]);
  assert.deepEqual(crochetsRestants("Rien à remplir"), []);
});

test("envoi groupé : modèles par module", () => {
  const immo = modelesDu("IMMO").map((m) => m.code);
  const copro = modelesDu("COPRO").map((m) => m.code);
  assert.ok(immo.includes("ACCES") && !immo.includes("ASSEMBLEE"));
  assert.ok(copro.includes("ASSEMBLEE") && !copro.includes("ACCES"));
  for (const m of [...modelesDu("IMMO"), ...modelesDu("COPRO")]) assert.match(m.texte, /^Bonjour \{prénom\},/);
});

test("envoi groupé : résumé des résultats", () => {
  const r = resumeResultats([
    { courriel: "ENVOYE", texto: "ENVOYE" }, { courriel: "ENVOYE", texto: "SANS" }, { courriel: "SANS", texto: "ECHEC" }, { courriel: "SANS", texto: "SANS" },
  ]);
  assert.equal(r.destinataires, 4);
  assert.equal(r.courriels, 2);
  assert.equal(r.textos, 1);
  assert.equal(r.echecs, 1);
  assert.equal(r.sans, 1);
  assert.equal(r.texte, "4 destinataires · 2 courriels envoyés · 1 texto envoyé · 1 échec · 1 sans coordonnées");
  assert.equal(resumeResultats([{ courriel: "OUVERT", texto: null }, { courriel: "SANS", texto: null }]).texte, "2 destinataires · 1 courriel en copie cachée · 1 sans coordonnées");
});

test("pastilles : le rappel le plus pressant de chaque logement", () => {
  const memos = [
    memo({ id: "a", texte: "Vérifier le chauffe-eau", rappelLe: "2026-12-10T12:00:00Z", liens: [{ type: "LOGEMENT", cibleId: "L1" }, { type: "IMMEUBLE", cibleId: "I1" }] }),
    memo({ id: "b", texte: "Rappeler pour la clé", rappelLe: "2026-11-27T12:00:00Z", liens: [{ type: "LOGEMENT", cibleId: "L1" }] }),
    memo({ id: "c", texte: "Visite", rappelLe: "2026-11-29T12:00:00Z", liens: [{ type: "LOGEMENT", cibleId: "L2" }] }),
    memo({ id: "d", texte: "Fait", rappelLe: "2026-11-20T12:00:00Z", faitLe: "2026-11-21T12:00:00Z", liens: [{ type: "LOGEMENT", cibleId: "L3" }] }),
    memo({ id: "e", texte: "Sans rappel", liens: [{ type: "LOGEMENT", cibleId: "L4" }] }),
  ];
  const p = rappelsParFiche(memos, "LOGEMENT", AUJ);
  assert.deepEqual(Object.keys(p).sort(), ["L1", "L2"]);
  assert.equal(p.L1.code, "RETARD");
  assert.equal(p.L1.nombre, 2);
  assert.match(p.L1.texte, /Rappeler pour la clé/);
  assert.equal(p.L2.code, "DU");
  const infos = avecRappels({ L1: { etat: "OK", texte: "Logement 1" }, L9: { etat: "VACANT", texte: "Logement 9" } }, p);
  assert.equal(infos.L1.rappel, "RETARD");
  assert.match(infos.L1.texte, /^Logement 1 · 🔔 2 rappels — Rappel en retard de 2 jours/);
  assert.equal(infos.L9.rappel, undefined);
});

console.log(`\n${reussis} tests réussis`);
