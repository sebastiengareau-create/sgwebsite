// Vérifie les calculs du pointage de quart (lib/quartsCalculs.js) et les
// heures de paie tirées de la présence (lib/heuresPaie.js).
//
//   node scripts/tester-quarts.js
//
// Aucune base de données n'est lue.
const assert = require("node:assert/strict");
const { calculerJours, arrondirInstant, totaliser, traceAcceptation, marquerVerifiees, feuilleVide, nombrePointages, estRetiree } = require("../lib/quartsCalculs");
const { calculerHeuresPeriode } = require("../lib/heuresPaie");
const { dateHeureQuebecVersUTC } = require("../lib/temps");

let reussis = 0;
function test(nom, fn) {
  try { fn(); reussis += 1; console.log(`✓ ${nom}`); } catch (e) { console.error(`✗ ${nom}\n  ${e.message}`); process.exitCode = 1; }
}
const egal = (obtenu, attendu, quoi) => assert.ok(Math.abs(obtenu - attendu) < 0.006, `${quoi} : obtenu ${obtenu}, attendu ${attendu}`);
const h = (jour, heure) => dateHeureQuebecVersUTC(jour, heure);
const J = "2026-11-10"; // un mardi
const ouverture8 = (jour) => h(jour, "08:00");
const maintenant = h("2026-11-20", "12:00");
const quart = (debut, fin, plus = {}) => ({ id: debut, type: "TRAVAIL", debut: h(J, debut), fin: fin ? h(J, fin) : null, ...plus });
const coupure = (type, debut, fin) => ({ id: type + debut, type, debut: h(J, debut), fin: fin ? h(J, fin) : null });
// Sans arrondi ni dîner déduit d'office : seulement le dîner pointé
const sansArrondi = { arrondiMinutes: 0, calerOuverture: false, dinerPaye: false, dureeDinerMinutes: 0 };

test("Arrondi au quart d'heure : au plus proche, dans les deux sens", () => {
  assert.equal(arrondirInstant(h(J, "07:53"), 15), h(J, "08:00").getTime());
  assert.equal(arrondirInstant(h(J, "08:07"), 15), h(J, "08:00").getTime());
  assert.equal(arrondirInstant(h(J, "08:08"), 15), h(J, "08:15").getTime());
  assert.equal(arrondirInstant(h(J, "16:52"), 15), h(J, "16:45").getTime());
  assert.equal(arrondirInstant(h(J, "16:53"), 0), h(J, "16:53").getTime());
});

test("8 h présent, 6,5 h sur des bons : 81 % d'efficacité", () => {
  const jours = calculerJours({
    quarts: [quart("08:00", "16:30"), coupure("DINER", "12:00", "12:30")],
    entreesBons: [{ debut: h(J, "08:00"), fin: h(J, "12:00") }, { debut: h(J, "12:30"), fin: h(J, "15:00") }],
    entreesInternes: [{ debut: h(J, "15:00"), fin: h(J, "15:45") }],
    reglages: sansArrondi, maintenant,
  });
  const j = jours.get(J);
  egal(j.presence, 8.5, "présence"); egal(j.diner, 0.5, "dîner"); egal(j.payees, 8, "payées");
  egal(j.bons, 6.5, "bons"); egal(j.internes, 0.75, "internes"); egal(j.nonAttribue, 0.75, "non attribué");
  egal(j.efficacite, 0.8125, "efficacité");
  assert.equal(j.anomalies.length, 0);
});

test("Dîner payé : il n'est pas retranché", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:30"), coupure("DINER", "12:00", "12:30")], reglages: { ...sansArrondi, dinerPaye: true }, maintenant }).get(J);
  egal(j.payees, 8.5, "payées");
});

test("La pause est payée", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:00"), coupure("PAUSE", "10:00", "10:15")], reglages: sansArrondi, maintenant }).get(J);
  egal(j.payees, 8, "payées"); egal(j.pauses, 0.25, "pauses");
});

test("Deux chronos en même temps ne comptent pas en double", () => {
  const j = calculerJours({
    quarts: [quart("08:00", "12:00")],
    entreesBons: [{ debut: h(J, "08:00"), fin: h(J, "10:00") }, { debut: h(J, "09:00"), fin: h(J, "11:00") }],
    reglages: sansArrondi, maintenant,
  }).get(J);
  egal(j.bons, 3, "bons");
});

test("Arrondi : 7 h 53 à 16 h 38 avec dîner de 12 h 02 à 12 h 34 → 8 h à 16 h 45, moins 30 min", () => {
  const j = calculerJours({ quarts: [quart("07:53", "16:38"), coupure("DINER", "12:02", "12:34")], reglages: { arrondiMinutes: 15, calerOuverture: false, dinerPaye: false }, maintenant }).get(J);
  egal(j.payees, 8.25, "payées");
});

test("Arrivée avant l'ouverture : payé à partir de l'ouverture", () => {
  const j = calculerJours({ quarts: [quart("07:20", "16:00")], reglages: { arrondiMinutes: 15, calerOuverture: true, dinerPaye: true }, ouvertureDuJour: ouverture8, maintenant }).get(J);
  egal(j.payees, 8, "payées");
});

test("Arrivée avant l'ouverture, tâche commencée à 7 h 30 : payé à partir de 7 h 30", () => {
  const j = calculerJours({
    quarts: [quart("07:20", "16:00")], entreesBons: [{ debut: h(J, "07:31"), fin: h(J, "09:00") }],
    reglages: { arrondiMinutes: 15, calerOuverture: true, dinerPaye: true }, ouvertureDuJour: ouverture8, maintenant,
  }).get(J);
  egal(j.payees, 8.5, "payées");
});

test("Quart corrigé par le gérant : jamais calé sur l'ouverture", () => {
  const { debut: debutOriginal } = quart("07:15", "16:00"); // l'heure pointée, toujours gardée à la correction
  const j = calculerJours({ quarts: [quart("07:00", "16:00", { modifiePar: "Gérant", debutOriginal })], reglages: { arrondiMinutes: 15, calerOuverture: true, dinerPaye: true }, ouvertureDuJour: ouverture8, maintenant }).get(J);
  egal(j.payees, 9, "payées");
});

test("Sortie oubliée corrigée : l'arrivée, elle, reste calée sur l'ouverture", () => {
  const reglages = { arrondiMinutes: 15, calerOuverture: true, dinerPaye: true };
  const jour = (plus) => calculerJours({ quarts: [quart("07:40", "16:00", plus)], reglages, ouvertureDuJour: ouverture8, maintenant }).get(J).payees;
  const debut = quart("07:40", "16:00").debut;
  egal(jour({}), 8, "poinçonné");
  egal(jour({ modifiePar: "Gérant", finOriginal: null }), 8, "sortie seule mise, depuis les Employés");
  egal(jour({ modifiePar: "Gérant", debutOriginal: debut }), 8.25, "corrigé dans les Feuilles de temps : comme avant");
  egal(jour({ ajoutePar: "Gérant" }), 8.25, "ajouté par le gérant");
});

test("Anomalies : départ oublié (bloquant), quart de plus de 12 h, chevauchement, tâche hors quart", () => {
  const oublie = calculerJours({ quarts: [quart("08:00", null)], reglages: sansArrondi, maintenant }).get(J);
  assert.deepEqual(oublie.anomalies.map((a) => [a.code, a.bloquante]), [["DEPART_OUBLIE", true]]);
  egal(oublie.payees, 0, "payées d'un quart oublié");

  const long = calculerJours({ quarts: [quart("06:00", "19:00")], reglages: sansArrondi, maintenant }).get(J);
  assert.deepEqual(long.anomalies.map((a) => a.code), ["QUART_LONG"]);

  const chevauche = calculerJours({ quarts: [quart("08:00", "12:00"), quart("11:00", "16:00")], reglages: sansArrondi, maintenant }).get(J);
  assert.ok(chevauche.anomalies.some((a) => a.code === "CHEVAUCHEMENT" && a.bloquante));

  const hors = calculerJours({ quarts: [quart("08:00", "12:00")], entreesBons: [{ debut: h(J, "13:00"), fin: h(J, "14:00") }], reglages: sansArrondi, maintenant }).get(J);
  assert.deepEqual(hors.anomalies.map((a) => a.code), ["TACHE_HORS_QUART"]);

  const ferme = calculerJours({ quarts: [quart("08:00", "16:00", { fermeAuto: true })], reglages: sansArrondi, maintenant }).get(J);
  assert.deepEqual(ferme.anomalies.map((a) => [a.code, a.bloquante]), [["FERME_AUTO", false]]);
});

test("Quart en cours aujourd'hui : compte jusqu'à maintenant, sans anomalie", () => {
  const j = calculerJours({ quarts: [quart("08:00", null)], reglages: sansArrondi, maintenant: h(J, "11:00") }).get(J);
  egal(j.payees, 3, "payées"); assert.equal(j.enCours, true); assert.equal(j.anomalies.length, 0);
});

test("Totaux d'une période", () => {
  const jours = calculerJours({ quarts: [quart("08:00", "16:00")], entreesBons: [{ debut: h(J, "08:00"), fin: h(J, "14:00") }], reglages: sansArrondi, maintenant });
  const t = totaliser([...jours.values()]);
  egal(t.payees, 8, "payées"); egal(t.efficacite, 0.75, "efficacité");
});

// ---- Dîner non payé déduit d'office ----
const diner30 = { ...sansArrondi, dureeDinerMinutes: 30 };
test("Dîner de 30 min déduit d'office : arrivée et départ seulement", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:30")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 8, "payées"); egal(j.dinerDeduit, 0.5, "dîner déduit");
});
test("Dîner pointé plus court que la durée : la journée perd quand même 30 min", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:30"), coupure("DINER", "12:00", "12:15")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 8, "payées"); egal(j.dinerDeduit, 0.5, "dîner déduit");
});
test("Dîner pointé plus long : déduit en entier, rien de plus", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:30"), coupure("DINER", "12:00", "12:45")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 7.75, "payées"); egal(j.dinerDeduit, 0.75, "dîner déduit");
});
test("Journée de 5 heures ou moins : aucun dîner déduit d'office", () => {
  const j = calculerJours({ quarts: [quart("08:00", "13:00")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 5, "payées"); egal(j.dinerDeduit, 0, "dîner déduit");
});
test("Départ au dîner puis arrivée : le dîner pris entre les deux quarts compte", () => {
  const j = calculerJours({ quarts: [quart("08:00", "12:00"), quart("12:30", "16:30")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 8, "payées");
  const court = calculerJours({ quarts: [quart("08:00", "12:00"), quart("12:15", "16:30")], reglages: diner30, maintenant }).get(J);
  egal(court.payees, 8, "payées (15 min entre les quarts, 15 min déduites)");
});
test("Dîner payé : rien n'est déduit, même avec une durée réglée", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:30")], reglages: { ...diner30, dinerPaye: true }, maintenant }).get(J);
  egal(j.payees, 8.5, "payées"); egal(j.dinerDeduit, 0, "dîner déduit");
});

// ---- Paie selon la présence : heures supplémentaires à la semaine ----
const horaire = { lun: 8, mar: 8, mer: 8, jeu: 8, ven: 5, sam: 0, dim: 0 };
test("Présence : 4 jours de 10 h (40 h) → aucune heure supplémentaire, même à 10 h par jour", () => {
  const heuresPresence = new Map([["2026-11-09", 10], ["2026-11-10", 10], ["2026-11-11", 10], ["2026-11-12", 10]]);
  const r = calculerHeuresPeriode({ entrees: [], debutStr: "2026-11-08", finStr: "2026-11-14", horaire, horaireComplet: false, heuresPresence });
  egal(r.heuresRegulieres, 40, "régulières"); egal(r.heuresSupplementaires, 0, "supplémentaires");
});
test("Présence : 44,5 h une semaine, 32 h la suivante → 72 h régulières et 4,5 h supplémentaires", () => {
  const heuresPresence = new Map([
    ["2026-11-09", 9], ["2026-11-10", 9], ["2026-11-11", 9], ["2026-11-12", 9], ["2026-11-13", 8.5],
    ["2026-11-16", 8], ["2026-11-17", 8], ["2026-11-18", 8], ["2026-11-19", 8],
  ]);
  const r = calculerHeuresPeriode({ entrees: [], debutStr: "2026-11-08", finStr: "2026-11-21", horaire, horaireComplet: false, heuresPresence });
  egal(r.heuresRegulieres, 72, "régulières"); egal(r.heuresSupplementaires, 4.5, "supplémentaires");
});
test("Présence : payé pour la présence réelle, pas pour l'horaire d'ouverture", () => {
  const r = calculerHeuresPeriode({ entrees: [], debutStr: "2026-11-08", finStr: "2026-11-14", horaire, horaireComplet: false, heuresPresence: new Map([["2026-11-09", 6.25]]) });
  egal(r.heuresRegulieres, 6.25, "régulières");
});

const tache = (debut, fin) => ({ debut: h(J, debut), fin: fin ? h(J, fin) : null });
test("Sans quart : payé selon les poinçons des tâches (bons et internes, ajoutés à la main compris)", () => {
  const j = calculerJours({ quarts: [], entreesBons: [tache("08:00", "10:00"), tache("09:30", "12:00")], entreesInternes: [tache("13:00", "16:30")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 7.5, "payées (08:00–12:00 et 13:00–16:30, l'heure entre les deux = dîner pris)");
  egal(j.dinerDeduit, 0, "rien de plus déduit");
  assert.equal(j.selonTaches, true);
  assert.equal(j.tranchesTaches.length, 2);
  assert.deepEqual(j.anomalies.map((a) => [a.code, a.bloquante]), [["SANS_QUART", false]]);
});
test("Sans quart : journée de tâches sans pause de plus de 5 h → dîner de 30 min déduit", () => {
  const j = calculerJours({ quarts: [], entreesBons: [tache("08:00", "12:00"), tache("12:05", "16:00")], reglages: diner30, maintenant }).get(J);
  egal(j.payees, 7.5, "payées (7,92 h − 25 min manquants pour le dîner)");
});
test("Sans quart : tâche en cours aujourd'hui → jour en cours, pas payé à la paie", () => {
  const j = calculerJours({ quarts: [], entreesBons: [tache("08:00", null)], reglages: sansArrondi, maintenant: h(J, "10:00") }).get(J);
  assert.equal(j.enCours, true); egal(j.payees, 2, "payées jusqu'à maintenant");
});
test("Avec un quart : les poinçons des tâches ne s'ajoutent pas au temps payé", () => {
  const j = calculerJours({ quarts: [quart("08:00", "12:00")], entreesBons: [tache("08:00", "13:00")], reglages: sansArrondi, maintenant }).get(J);
  egal(j.payees, 4, "payées selon le quart"); assert.ok(j.anomalies.some((a) => a.code === "TACHE_HORS_QUART"));
});

// ---- Temps payé ajusté par le gérant ----
const regles15 = { arrondiMinutes: 15, calerOuverture: true, dinerPaye: false, dureeDinerMinutes: 30 };
const finTaches = { entreesBons: [{ debut: h(J, "08:00"), fin: h(J, "12:00") }, { debut: h(J, "12:30"), fin: h(J, "15:30") }] };
test("Payé jusqu'à 16 h, dernière tâche à 15 h 30 : l'écart de 30 min est signalé", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:02")], ...finTaches, reglages: regles15, ouvertureDuJour: ouverture8, maintenant }).get(J);
  egal(j.payees, 7.5, "payées"); assert.equal(j.quarts[0].payeApresTaches, 30); assert.equal(j.quarts[0].payeAjuste, false);
  assert.equal(j.quarts[0].derniereTache.getTime(), h(J, "15:30").getTime());
});
test("Temps payé ajusté à 15 h 30 : une demi-heure de moins, le pointage et la présence restent", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:00", { payeDebut: h(J, "08:00"), payeFin: h(J, "15:30") })], ...finTaches, reglages: regles15, ouvertureDuJour: ouverture8, maintenant }).get(J);
  egal(j.payees, 7, "payées"); egal(j.presence, 8, "présence"); egal(j.dinerDeduit, 0.5, "dîner déduit");
  assert.equal(j.quarts[0].payeAjuste, true); assert.equal(j.quarts[0].payeApresTaches, 0);
  assert.equal(j.quarts[0].fin.getTime(), h(J, "16:00").getTime()); assert.equal(j.anomalies.length, 0);
});
test("Temps payé ajusté : à la minute près, ni arrondi ni calé sur l'ouverture, plus long que le pointage au besoin", () => {
  const j = calculerJours({ quarts: [quart("07:45", "12:00", { payeDebut: h(J, "07:40"), payeFin: h(J, "12:10") })], reglages: regles15, ouvertureDuJour: ouverture8, maintenant }).get(J);
  egal(j.payees, 4.5, "payées");
});
test("Temps payé ajusté : le dîner pointé est déduit une seule fois", () => {
  const j = calculerJours({ quarts: [quart("08:00", "16:00", { payeDebut: h(J, "08:00"), payeFin: h(J, "15:30") }), coupure("DINER", "12:00", "12:45")], reglages: regles15, maintenant }).get(J);
  egal(j.payees, 6.75, "payées"); egal(j.dinerDeduit, 0.75, "dîner déduit");
});
test("Quart en cours : tâche en cours, rien de signalé après la dernière tâche", () => {
  const j = calculerJours({ quarts: [quart("08:00", null)], entreesBons: [{ debut: h(J, "08:00"), fin: h(J, "09:00") }], reglages: regles15, maintenant: h(J, "11:00") }).get(J);
  assert.equal(j.quarts[0].payeApresTaches, 0);
});
test("Sortie oubliée hier : la journée d'aujourd'hui n'est pas un chevauchement", () => {
  const demain = "2026-11-11";
  const jours = calculerJours({ quarts: [quart("08:00", null), { id: "d", type: "TRAVAIL", debut: h(demain, "08:00"), fin: h(demain, "16:00") }], reglages: sansArrondi, maintenant });
  assert.deepEqual([jours.get(J), jours.get(demain)].map((j) => j.anomalies.map((a) => [a.code, a.id])), [[["DEPART_OUBLIE", "08:00"]], []]);
  // Deux entrées le même jour, la première sans sortie : toujours signalé
  const memeJour = calculerJours({ quarts: [quart("08:00", null), quart("13:00", "16:00")], reglages: sansArrondi, maintenant }).get(J);
  assert.ok(memeJour.anomalies.some((a) => a.code === "CHEVAUCHEMENT" && a.bloquante));
});
test("« C'est correct » : vérifié tant que la journée ne change pas, jamais pour un oubli qui bloque", () => {
  const long = calculerJours({ quarts: [quart("06:00", "19:00")], reglages: sansArrondi, maintenant }).get(J), trace = { ...traceAcceptation(long, long.anomalies[0]), parNom: "Nathalie", creeLe: maintenant };
  assert.equal(trace.nouvelle, "13,00 h payées");
  assert.equal(marquerVerifiees(long, [])[0].verifie, undefined);
  assert.equal(marquerVerifiees(long, [trace])[0].verifie.par, "Nathalie");
  const change = calculerJours({ quarts: [quart("06:00", "20:00")], reglages: sansArrondi, maintenant }).get(J);
  assert.equal(marquerVerifiees(change, [trace])[0].verifie, undefined);
  const oublie = calculerJours({ quarts: [quart("08:00", null)], reglages: sansArrondi, maintenant }).get(J);
  assert.equal(marquerVerifiees(oublie, [{ ...traceAcceptation(oublie, oublie.anomalies[0]), parNom: "N" }])[0].verifie, undefined);
});

test("Feuille à 0 h retirée du calcul : revient avec des heures, une prime ou un autre poinçon", () => {
  const feuille = (donnees, plus = {}) => { const jours = [...calculerJours({ reglages: sansArrondi, maintenant, ...donnees }).values()]; return { employe: { id: "a" }, jours, total: totaliser(jours), heuresFeries: 0, heuresSupplementaires: 0, prime: 0, ...plus }; };
  const oubli = { quarts: [quart("08:00", null)] }, f = feuille(oubli), retires = { a: nombrePointages(f.jours) };
  assert.ok(feuilleVide(f));
  assert.equal(estRetiree(f, null), false);
  assert.equal(estRetiree(f, { b: 1 }), false);
  assert.equal(estRetiree(f, retires), true);
  // Des heures (un pointage corrigé), un congé férié payé, une prime
  assert.equal(estRetiree(feuille({ quarts: [quart("08:00", "12:00")] }), retires), false);
  assert.equal(estRetiree(feuille(oubli, { heuresFeries: 8 }), retires), false);
  assert.equal(estRetiree(feuille(oubli, { prime: 50 }), retires), false);
  // Un autre poinçon, même à 0 h : un quart, ou un travail
  assert.equal(estRetiree(feuille({ quarts: [quart("08:00", null), quart("13:00", "13:00")] }), retires), false);
  assert.equal(estRetiree(feuille({ ...oubli, entreesBons: [{ debut: h(J, "09:00"), fin: h(J, "09:00") }] }), retires), false);
  // Au travail en ce moment : rien à retirer
  assert.equal(feuilleVide(feuille({ ...oubli, maintenant: h(J, "08:00") })), false);
});

console.log(`\n${reussis} tests réussis.`);
