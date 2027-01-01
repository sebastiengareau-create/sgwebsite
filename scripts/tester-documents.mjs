// Vérifie les pages des Documents (lib/documentsVisuel.js) :
// résumé d'un modèle, usage d'après l'historique des courriels, chiffres et
// phrase et lettres du bandeau, barres des cartes, filtre et dates lisibles.
//
//   npm run test:documents
//
// Aucune base de données n'est lue.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (e) { if (/^\\.\\.?\\//.test(specifier) && !/\\.[cm]?js$/.test(specifier)) return next(specifier + ".js", context); throw e; }
  }
`));
const { resumeModele, usageModeles, usageDe, resumeDocuments, phraseDocuments, parUsage, barresMois, filtrerModeles, quandLisible } = await import("../lib/documentsVisuel.js");
const { MODELES_BASE } = await import("../lib/documents.js");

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

const maintenant = new Date("2026-12-01T17:00:00Z");
const modeles = [
  { id: "m1", nom: "Lettre de référence", destinataire: "EMPLOYE", contenu: "{ville_entreprise}, le {date}\n\nÀ qui de droit,\n\nObjet : Lettre de référence — {nom}\n\n{nom} travaille ici depuis le {date_embauche}.\n[Un mot sur son travail.]\n\n{signataire}\n{inconnu}" },
  { id: "m2", nom: "Promotion d'hiver", destinataire: "CLIENT", contenu: "{ville_entreprise}, le {date}\n\nBonjour {nom},\n\nVos pneus d'hiver vous attendent : prenez rendez-vous avant le [date].\n\n{entreprise}" },
  { id: "m3", nom: "Attestation d'emploi", destinataire: "EMPLOYE", contenu: "Objet : Attestation\n{nom}" },
];
const envois = [
  { modeleNom: "Promotion d'hiver", destinataire: "CLIENT", groupe: true, nbEnvoyes: 18, nbEchecs: 1, creeLe: "2026-11-28T15:00:00Z" },
  { modeleNom: "Lettre de référence", destinataire: "EMPLOYE", groupe: false, nbEnvoyes: 1, nbEchecs: 0, creeLe: "2026-12-01T14:00:00Z" },
  { modeleNom: "Promotion d'hiver", destinataire: "CLIENT", groupe: false, nbEnvoyes: 1, nbEchecs: 0, creeLe: "2026-10-03T14:00:00Z" },
];

test("documents : résumé d'un modèle", () => {
  const r = resumeModele(modeles[0]);
  assert.deepEqual(r.champs, ["ville_entreprise", "date", "nom", "date_embauche", "signataire"]); // {inconnu} écarté
  assert.equal(r.aCompleter, 1);
  assert.equal(r.objet, "Lettre de référence — ‹Nom de l'employé›");
  // Sans « Objet : », la première phrase après la date et la salutation
  assert.equal(resumeModele(modeles[1]).objet, "Vos pneus d'hiver vous attendent : prenez rendez-vous avant le [date].");
  // Les modèles de base se résument tous
  for (const m of MODELES_BASE) assert.ok(resumeModele(m).champs.length > 0, m.nom);
});

test("documents : usage d'après l'historique", () => {
  const u = usageModeles(envois);
  assert.deepEqual(usageDe(u, modeles[1]), { courriels: 19, envois: 2, dernier: "2026-11-28T15:00:00Z" });
  assert.deepEqual(usageDe(u, modeles[2]), { courriels: 0, envois: 0, dernier: null });
});

test("documents : chiffres, phrase, bandeau et filtre", () => {
  const r = resumeDocuments(modeles, envois, ["EMPLOYE", "CLIENT"], maintenant);
  assert.deepEqual(r.parDestinataire, { EMPLOYE: 2, CLIENT: 1 });
  // Ce mois-ci (décembre au Québec) : l'envoi du 1er seulement
  assert.deepEqual(r.mois, { courriels: 1, envois: 1, echecs: 0, groupes: 0 });
  assert.equal(r.dernier.modele, "Lettre de référence");
  assert.equal(phraseDocuments(r, ["EMPLOYE", "CLIENT"], maintenant), "3 lettres prêtes à remplir, 2 pour les employés et 1 pour les clients. 1 courriel envoyé en décembre.");
  const nov = resumeDocuments(modeles, envois, ["CLIENT"], new Date("2026-11-30T17:00:00Z"));
  assert.equal(phraseDocuments(nov, ["CLIENT"], new Date("2026-11-30T17:00:00Z")), "1 lettre prête à remplir pour les clients. 1 courriel ne s'est pas rendu en novembre.");
  assert.equal(phraseDocuments(resumeDocuments([], [], ["CLIENT"], maintenant), ["CLIENT"], maintenant), "Aucun modèle de lettre encore. Crée le premier : il se remplira avec la fiche de chacun.");
  assert.deepEqual(parUsage(modeles, usageModeles(envois)).map((m) => m.id), ["m2", "m1", "m3"]); // les plus envoyés, puis par nom
  const barres = barresMois(envois, (e) => e.nbEnvoyes, "#000", maintenant);
  assert.deepEqual(barres.map((b) => b.total), [0, 0, 0, 1, 18, 1]); // juillet à décembre
  assert.equal(barres[4].titre, "novembre : 18");
  assert.deepEqual(filtrerModeles(modeles, { terme: "REFERENCE" }).map((m) => m.id), ["m1"]); // accents et majuscules confondus
  assert.deepEqual(filtrerModeles(modeles, { terme: "pneus" }).map((m) => m.id), ["m2"]); // dans le texte
  assert.deepEqual(filtrerModeles(modeles, { destinataire: "EMPLOYE" }).map((m) => m.id), ["m3", "m1"]); // par nom
});

test("documents : dates lisibles", () => {
  assert.equal(quandLisible("2026-12-01T14:00:00Z", maintenant), "aujourd'hui");
  assert.equal(quandLisible("2026-11-30T14:00:00Z", maintenant), "hier");
  assert.equal(quandLisible("2026-11-28T15:00:00Z", maintenant), "il y a 3 jours");
  assert.equal(quandLisible("2026-10-01T14:00:00Z", maintenant), "le 1er octobre");
});

// Un mois seul s'écrit « 2026-12 » ou « 12/2026 » selon l'appareil : le relire
// avec split("-") fait planter la page sur une tablette
test("dates : aucun mois écrit par Intl puis relu", () => {
  const fautifs = ["app", "lib"].flatMap((d) => readdirSync(new URL(`../${d}`, import.meta.url), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => `${d}/${f}`))
    .filter((f) => (readFileSync(new URL(`../${f}`, import.meta.url), "utf8").match(/\{[^{}]*month: ?"2-digit"[^{}]*\}/g) || []).some((o) => !/day:/.test(o)));
  assert.deepEqual(fautifs, []);
  const format = Object.getOwnPropertyDescriptor(Intl.DateTimeFormat.prototype, "format");
  Object.defineProperty(Intl.DateTimeFormat.prototype, "format", { configurable: true, get() { return () => "01/2027"; } });
  try { assert.deepEqual(barresMois(envois, (e) => e.nbEnvoyes, "#000", maintenant).map((b) => b.cle), ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]); }
  finally { Object.defineProperty(Intl.DateTimeFormat.prototype, "format", format); }
});

console.log(`\n${reussis} tests réussis${process.exitCode ? " — des tests ont échoué" : ""}.`);
