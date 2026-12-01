// Vérifie le visuel de l'accueil des Documents (lib/documentsVisuel.js) :
// résumé d'un modèle, usage d'après l'historique des courriels, chiffres et
// phrase de l'en-tête, tiroirs du classeur, filtre et dates lisibles.
//
//   npm run test:documents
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
const { resumeModele, usageModeles, usageDe, resumeDocuments, phraseDocuments, tiroirsClasseur, filtrerModeles, quandLisible } = await import("../lib/documentsVisuel.js");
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

test("documents : chiffres, phrase, tiroirs et filtre", () => {
  const r = resumeDocuments(modeles, envois, ["EMPLOYE", "CLIENT"], maintenant);
  assert.deepEqual(r.parDestinataire, { EMPLOYE: 2, CLIENT: 1 });
  // Ce mois-ci (décembre au Québec) : l'envoi du 1er seulement
  assert.deepEqual(r.mois, { courriels: 1, envois: 1, echecs: 0, groupes: 0 });
  assert.equal(r.dernier.modele, "Lettre de référence");
  assert.equal(phraseDocuments(r, ["EMPLOYE", "CLIENT"], maintenant), "3 modèles de lettre : 2 aux employés, 1 aux clients · 1 courriel envoyé en décembre.");
  const nov = resumeDocuments(modeles, envois, ["CLIENT"], new Date("2026-11-30T17:00:00Z"));
  assert.equal(phraseDocuments(nov, ["CLIENT"], new Date("2026-11-30T17:00:00Z")), "1 modèle de lettre aux clients · 18 courriels envoyés en novembre, dont 1 envoi groupé.");
  assert.equal(phraseDocuments(resumeDocuments([], [], ["CLIENT"], maintenant), ["CLIENT"], maintenant), "Aucun modèle de lettre encore : crée le premier.");
  const t = tiroirsClasseur(modeles, ["EMPLOYE", "CLIENT"], usageModeles(envois));
  assert.deepEqual(t.map((x) => [x.destinataire, x.n, x.onglets.map((o) => o.id)]), [["EMPLOYE", 2, ["m1", "m3"]], ["CLIENT", 1, ["m2"]]]);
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

console.log(`\n${reussis} tests réussis${process.exitCode ? " — des tests ont échoué" : ""}.`);
