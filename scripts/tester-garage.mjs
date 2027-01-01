// Vérifie les règles et les textes des pages du garage et du VR (lib/*Visuel.js
// et les calculs qu'elles montrent) : bons, factures, soumissions, calendrier,
// employés, horodateur, vue d'ensemble, inventaire, fournisseurs, clients…
//
//   node scripts/tester-garage.mjs
//
// Aucune base de données n'est lue.
import { existsSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(`
  export async function resolve(specifier, context, next) {
    try { return await next(specifier, context); }
    catch (e) { if (/^\\.\\.?\\//.test(specifier) && !/\\.[cm]?js$/.test(specifier)) return next(specifier + ".js", context); throw e; }
  }
  export async function load(url, context, next) {
    if (!url.endsWith(".json")) return next(url, context);
    return { format: "module", shortCircuit: true, source: "export default " + await (await import("node:fs/promises")).readFile(new URL(url), "utf8") };
  }
`));
const { SECTIONS_EMPRUNTABLES, moduleActif, choisirAccueil } = await import("../lib/sectionsMenu.js");
const { separerMarque, typeConnuVr } = await import("../lib/catalogueVr.js");
const clientsV = await import("../lib/clientsVisuel.js");
const { clesDuClient, phraseClient } = clientsV;
const { reglagesRefuses } = await import("../lib/reglagesPermis.js");
const { ETATS_BON, COLONNES, ETAPES, colonneDe, etapeDe, etatBon, trierBons, choisirPlanchettes, phraseBons, nbFacturesMontrees, nbCartesManquantes, piedCarte, heuresFaites, resumeBons, numeroCourt, heureBon, duree, depuisLisible: depuisBon, jourPrevu, phraseFicheBon, compteBon } = await import("../lib/bonsVisuel.js");
const { chiffrerBon, etatTache, tempsPrevus, tempsTache } = await import("../lib/suiviBon.js");
const { vignetteTravail, vignetteDepense, vignettePiece, vignetteFournisseur, imageTravail, genreVehicule, imageGenre, GENRES_VEHICULE } = await import("../lib/visuelBon.js");
const { anneesAChercher, adresseRecherche, choisirPhotoModele } = await import("../lib/photoModele.js");
const { DECORS, TAILLES_DECOR, imageDecor, matriceVers, surImage } = await import("../lib/decorsBandeaux.js");
const { etatsEquipe, formaterHeures, couleurRole, auTravail, roleAuPluriel } = await import("../lib/equipeVisuel.js");
const { anciennete, enCours, etatEmploye, fenetreJournee, ficheCasier, finChoisie, finConfirmable, finProposee, groupeEmploye, heuresJour, heuresJours, jourDePaie, joursMontres, numeroCourt: numeroEmploye, ordreCasiers, partSurLesBons, phraseEmployes, prochainePaie, quandJour, semaineDePaie, tempsDuTravail, texteFait, texteHeures, texteOubli, titreSemaine } = await import("../lib/employesVisuel.js");
const { preparerPhoto } = await import("../lib/photoEmploye.js");
const { situationPiece, quantiteACommander, piecesEtat, totalEtat, premierePiece, phraseInventaire, basCarte, etatApercu, jaugeStock, texteStock, texteRythme, phrasePiece, voisinesPiece, margePiece, couleurCategorie, COULEUR_AUTRE } = await import("../lib/inventaireVisuel.js");
const cal = await import("../lib/calendrierVisuel.js");
const { CONSEILS_MOIS_GARAGE, CONSEILS_MOIS_VR } = await import("../lib/garageVisuel.js");
const { nivDepuisCode, nivDepuisTexte } = await import("../lib/vehicules.js");
const { resumeRentabilite, niveauRentabilite, ordonnerRentabilite, montresPeriode, periodesRapides, periodeVoisine, periodeDite, tranchesPeriode, phraseRentabilite } = await import("../lib/rentabiliteVisuel.js");
const { statsEmploye, resumeEquipe, repartitionJour, phraseJour, niveauRatio, heuresMinutes, finComptee, heuresAVenir, lireHeures, etatJour, nomEtat, ordonnerJour, fenetreJour, segmentsJour, travauxDuJour, colorerJour, COULEURS_TRAVAUX, montresJour, trouLibre } = await import("../lib/productiviteVisuel.js");
const { estPoinconSuspect, estPoinconAccepte, intervalleAccepte } = await import("../lib/poinconsOublies.js");
const fdt = await import("../lib/quartsVisuel.js");
const { etatFacture, trancheAge, filtrerFactures, groupesImpayees, resumeFactures, phraseFactures, soldeFacture, ageLisible,
  echeanceFacture, joursRetard, ordonnerImpayees, facturationAnnee, variation } = await import("../lib/facturesVisuel.js");
const { lignesFacture, totauxFacture } = await import("../lib/apercuFacture.js");
const { deplacerTache, ordreDesLignes, ORDRE_TACHES } = await import("../lib/ordreTaches.js");
const { coutLigneMainOeuvre } = await import("../lib/piecesSoumission.js");
const { motsCles, ressemblance, preparerHistorique, estimerTemps, typesDeTravaux, heuresLisibles, fourchetteLisible, ecartEstime, auQuart } = await import("../lib/baremeTemps.js");
const { totalCommande, resteARecevoir, joursDepuis, aRelancer: aRelancerCommande, texteDepuis, filtrerCommandes, resumeCommandes, phraseCommandes, nombreChoix, CHOIX_LISTE, colonneCommande, groupesACommander, raisonCommander, carteCommande, motsCommande, etapesCommande, phraseCommande } = await import("../lib/commandesVisuel.js");
const { totauxLignesFixes, lireLigneService, estLigneService, estLigneMainOeuvreFixe, ligneComptoirVide } = await import("../lib/piecesSoumission.js");
const { totalAvantTaxesBon, detailTotalBon, coutsBon } = await import("../lib/totalBon.js");
const { arrondirQte, lireQte, qteOuMinimum, formaterQte, stockSuffit, montantLigne } = await import("../lib/quantites.js");
const { kitsDisponibles, validerComposantsKit, libelleContenuKit } = await import("../lib/kits.js");
const { quantiteSuggeree } = await import("../lib/commandesFournisseurs.js");
const { suggestionReappro, suggestionSuivie, fournisseurPropose, coutPrevu } = await import("../lib/reapprovisionnement.js");
const { grillesParDefaut, completerAvecProfil, grillesDuProfil, GRILLES_PROFIL, normaliserGrilles, etatsPoint, pointsDeGrille, nbPointsGrille, nomCourtGrille, UNITES_MESURE } = await import("../lib/grillesInspection.js");
const { COLONNES: COLONNES_SOU, etatSoumission, estAcceptee, dansFiltre, montantSoumission, trierSoumissions, suiviSoumission, joursAttente, resumeSoumissions, tauxAcceptation, phraseSoumissions, moyenEnvoi } = await import("../lib/soumissionsVisuel.js");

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

test("conseil du mois : un par mois, au garage et en VR", () => {
  assert.equal(CONSEILS_MOIS_GARAGE.length, 12);
  assert.equal(CONSEILS_MOIS_VR.length, 12);
  assert.match(CONSEILS_MOIS_VR[9].texte, /Hivernisation/, "octobre : hivernisation");
});

test("réglages : la route des pages ne touche ni aux clés, ni aux modules, ni aux accès", () => {
  assert.deepEqual(reglagesRefuses(["tps_taux", "ouverture_lun", "heures_dim", "paie_fss_taux", "remise_taxes_frequence"], false), []);
  const reserves = ["module_paie", "google_places_cle", "partstech_cle", "vapid_cle_privee", "calendrier_flux_cle", "role_defaut_SECRETAIRE", "compte_verrouille", "textos_reglages", "paiement_depot_pourcent"];
  assert.deepEqual(reglagesRefuses(["tps_taux", ...reserves], true), reserves);
  assert.deepEqual(reglagesRefuses(["theme_developpeur"], false), ["theme_developpeur"]);
  assert.deepEqual(reglagesRefuses(["theme_developpeur"], true), []);
});

const lisible = (x) => x.replace(/[\u00a0\u202f]/g, " ");
test("fiche client : les clés de ses véhicules, celui dont on parle d'abord", () => {
  const maintenant = new Date("2026-12-10T15:00:00Z");
  const c = {
    vehicules: [{ id: "v1", modele: "Civic" }, { id: "v2", modele: "F-150" }, { id: "v3", modele: "Soul" }, { id: "v4", modele: "CX-5" }],
    bons: [{ id: "b", vehiculeId: "v3", etat: "PRET", arrivee: "2026-12-08T15:00:00Z" }], rdv: { vehiculeId: "v4", date: "2026-12-11T13:00:00Z" },
  };
  const cles = clesDuClient(c, { v2: "2026-08-03T15:00:00Z" }, maintenant);
  assert.deepEqual(cles.map((k) => [k.v.id, k.bon?.id, k.pied.map(lisible)]), [
    ["v3", "b", ["2 jours", "depuis le 8 déc."]], ["v4", undefined, ["Demain 8 h", "attendu"]], ["v2", undefined, ["4 mois", "vu le 3 août"]], ["v1", undefined, ["Au dossier", "aucune visite"]],
  ]);
});

test("fiche client : phrase de l'en-tête", () => {
  const maintenant = new Date("2026-12-10T15:00:00Z"), v = [{ id: "v1", marque: "Honda", modele: "Civic" }];
  const dire = (c, plus) => lisible(phraseClient({ vehicules: v, ...c }, { depuis: 2019, maintenant, ...plus }));
  assert.equal(dire({ bons: [{ vehiculeId: "v1", etat: "PRET", arrivee: "2026-12-07T15:00:00Z" }] }), "Honda Civic chez nous depuis 3 jours : prêt. Compte à jour. Client depuis 2019.");
  assert.equal(dire({ rdv: { date: "2026-12-11T13:00:00Z" } }), "Attendu demain 8 h. Compte à jour. Client depuis 2019.");
  assert.equal(dire({}, { derniere: "2026-08-03T15:00:00Z" }), "Dernière visite le 3 août. Compte à jour. Client depuis 2019.");
  assert.match(dire({ du: [{ solde: 100, dateEmission: "2026-12-09T15:00:00Z" }, { solde: 50, dateEmission: "2026-08-01T15:00:00Z" }] }), /^Aucune visite encore\. 150,00 \$ à recevoir, dont 50,00 \$ en retard\./);
});

test("NIV scanné : code-barres de la porte, préfixe I, code 2D", () => {
  assert.equal(nivDepuisCode("1HGCM82633A004352"), "1HGCM82633A004352");
  assert.equal(nivDepuisCode("I1HGCM82633A004352"), "1HGCM82633A004352");
  assert.equal(nivDepuisCode("1hgcm82633a004352 "), "1HGCM82633A004352");
  assert.equal(nivDepuisCode("VIN:1HGCM82633A004352;MDL:ACCORD"), "1HGCM82633A004352");
  assert.equal(nivDepuisCode("XX1HGCM82633A004352YY"), "1HGCM82633A004352");
  assert.equal(nivDepuisCode("WVWZZZ1JZXW000001"), "WVWZZZ1JZXW000001");
  assert.equal(nivDepuisCode("0123456789012"), null);
  assert.equal(nivDepuisCode("ABCDEFGHIJKLMNOPQRSTU"), null);
});

test("NIV photographié : texte de la plaquette avec ses erreurs de lecture", () => {
  assert.deepEqual(nivDepuisTexte("1HGCM82633A004352"), { niv: "1HGCM82633A004352", controle: true });
  assert.deepEqual(nivDepuisTexte("1HG CM8 2633 AOO4352"), { niv: "1HGCM82633A004352", controle: true });
  assert.deepEqual(nivDepuisTexte("IHGCM82633A0O4352"), { niv: "1HGCM82633A004352", controle: true });
  assert.deepEqual(nivDepuisTexte("MADE IN CANADA\n1HGCM8263\n3A004352"), { niv: "1HGCM82633A004352", controle: true });
  assert.deepEqual(nivDepuisTexte("1HGCM82634A004352"), { niv: "1HGCM82634A004352", controle: false });
  assert.equal(nivDepuisTexte("AIRBAG SRS"), null);
});

test("NIV photographié : le reste de la photo ne donne pas de faux NIV", () => {
  // Avant : tout le texte collé donnait un faux NIV et « URHE0JC043821MADE »
  assert.deepEqual(nivDepuisTexte("AS1 M50 DOT28\nFORD\nSAFETY GLASS\n1FTFW1ET9DFC10312\nLAMINATED"), { niv: "1FTFW1ET9DFC10312", controle: true });
  assert.deepEqual(nivDepuisTexte("TOYOTA\nAIRBAG\nSRS\n2T1BURHEXJC043821\nMADE IN CANADA 43R-001234"), { niv: "2T1BURHEXJC043821", controle: true });
  assert.deepEqual(nivDepuisTexte("PILKINGTON DOT 15 M3H AS1 1HGCM82633A004352 E43R000012"), { niv: "1HGCM82633A004352", controle: true });
  assert.deepEqual(nivDepuisTexte("VIN:1HGCM82633A004352"), { niv: "1HGCM82633A004352", controle: true });
  assert.deepEqual(nivDepuisTexte("1HGCM82633A0043S2"), { niv: "1HGCM82633A004352", controle: true });
  assert.equal(nivDepuisTexte("LAMINATEDSAFETYGL"), null);
  assert.equal(nivDepuisTexte("SAFETY GLASS LAMINATED TEMPERED AS1 AS2 DOT 28 M50 43R 001234 E1 FORD MOTOR"), null);
});

// Le mardi 12 janvier 2027 à 10 h 20, à Montréal (UTC−5)
const MARDI = new Date("2027-01-12T15:20:00Z");
const rdv = (id, date, duree = 60, r = {}) => cal.situer({ id, date, duree, nom: "Ana Lee", motif: "Vidange", source: "LOCAL", ...r });
const uni = (texte) => texte.replace(/\u00a0/g, " ");
const HEURES = { lun: { ouverture: "08:00", fermeture: "17:00" }, mar: { ouverture: "08:00", fermeture: "17:00" }, mer: { ouverture: "08:00", fermeture: "12:00" }, jeu: { ouverture: "08:00", fermeture: "17:00" }, ven: { ouverture: "08:00", fermeture: "17:00" }, sam: null, dim: null };
const REGLES = { heures: HEURES, diner: { debut: "12:00", fin: "13:00" }, periodes: [], places: 2, intervalle: 30 };

test("calendrier : où en est un rendez-vous — attendu, en retard, arrivé, d'après son bon", () => {
  const etat = (r) => cal.etatRdv(r, MARDI);
  assert.equal(etat(rdv("a", "2027-01-12T18:00:00Z")), "PLANIFIE");
  assert.equal(etat(rdv("a", "2027-01-12T15:16:00Z")), "PLANIFIE"); // 4 minutes : pas encore un retard
  assert.equal(etat(rdv("a", "2027-01-12T15:00:00Z")), "RETARD");
  assert.equal(cal.minutesRetard(rdv("a", "2027-01-12T15:00:00Z"), MARDI), 20);
  assert.equal(etat(rdv("a", "2027-01-12T14:40:00Z", 30)), "RETARD"); // une heure au moins
  assert.equal(etat(rdv("a", "2027-01-12T14:00:00Z", 60)), "SANS_BON"); // sa place est finie
  assert.equal(etat(rdv("a", "2027-01-12T15:00:00Z", 60, { annule: true })), "ANNULE");
  const bon = (b) => cal.etatBonRdv({ statut: "EN_ATTENTE", ...b });
  assert.equal(bon({}), "ATTENTE");
  assert.equal(bon({ statut: "EN_COURS" }), "COURS");
  assert.equal(bon({ chronos: ["Guy"], pretLe: "2027-01-12" }), "COURS");
  assert.equal(bon({ pretLe: "2027-01-12" }), "PRET");
  assert.equal(bon({ facture: { statut: "IMPAYEE" } }), "FACTURE");
  assert.equal(bon({ facture: { statut: "ANNULEE" }, pretLe: "2027-01-12" }), "PRET"); // facture annulée : le bon reprend son état
  const avec = (date, ouvert, r) => etat(rdv("a", date, 60, { bon: { etat: "ATTENTE", ouvert }, ...r }));
  assert.equal(avec("2027-01-14T15:00:00Z", "2027-01-11T15:00:00Z"), "PLANIFIE"); // bon ouvert d'avance
  assert.equal(avec("2027-01-12T18:00:00Z", "2027-01-12T15:00:00Z"), "ATTENTE"); // arrivé plus tôt
  assert.equal(avec("2027-01-12T18:00:00Z", "2027-01-12T15:00:00Z", { source: "BON" }), "PLANIFIE"); // planifié depuis le bon
  assert.equal(avec("2027-01-12T15:00:00Z", "2027-01-11T15:00:00Z"), "ATTENTE"); // l'heure est venue
  assert.equal(cal.rdvDeplacable({ bon: { etat: "COURS" } }), true);
  assert.equal(cal.rdvDeplacable({ bon: { etat: "FACTURE" } }), false);
  assert.equal(cal.rdvDeplacable({ annule: true }), false);
  assert.equal(cal.motifCourt("Pneus d'hiver — vibration (à droite)"), "Pneus d'hiver");
  assert.equal(cal.remarqueMotif("Pneus d'hiver (bruit à droite) — luc@exemple.com"), "bruit à droite");
});

test("calendrier : jours, semaines et mois en clair, à l'heure du Québec", () => {
  assert.equal(cal.heureDecimale("2026-07-02T18:30:00Z"), 14.5); // UTC−4 l'été
  assert.equal(uni(cal.libelleHeure(9.25)), "9 h 15");
  assert.equal(uni(cal.libelleHeure(13)), "13 h");
  assert.equal(uni(cal.libelleDuree(0.5)), "30 min");
  assert.equal(uni(cal.libelleDuree(1.5)), "1 h 30");
  assert.equal(cal.lundi("2027-01-17"), "2027-01-11"); // dimanche
  assert.deepEqual(cal.semaineDe("2027-01-12").slice(-1), ["2027-01-17"]);
  const janvier = cal.semainesDuMois("2027-01-12");
  assert.deepEqual([janvier.length, janvier[0][0], janvier[4][6]], [5, "2026-12-28", "2027-01-31"]);
  assert.equal(cal.decalerMois("2027-01-31", 1), "2027-02-01");
  assert.equal(cal.decalerMois("2027-01-31", -1), "2026-12-01");
  assert.equal(cal.prochainJourOuvert("2027-01-16", HEURES), "2027-01-18"); // samedi → lundi
  assert.equal(cal.prochainJourOuvert("2027-01-16", {}), "2027-01-16");
  assert.equal(cal.libelleSemaine(cal.joursDes("2027-01-11", 5), "2027-01-12"), "11 au 15 janvier");
  assert.equal(cal.libelleSemaine(cal.joursDes("2026-12-28", 5), "2027-01-12"), "28 décembre au 1er janvier");
  assert.equal(cal.libelleSemaine(cal.joursDes("2028-02-07", 5), "2027-01-12"), "7 au 11 février 2028");
  assert.deepEqual(["2027-01-12", "2027-01-13", "2027-01-14", "2027-01-21"].map((j) => uni(cal.jourProche(j, "2027-01-12"))), ["Aujourd'hui", "Demain", "Jeudi 14", "21 janv."]);
  assert.deepEqual(["2027-01-12", "2027-01-15", "2026-12-18"].map((j) => cal.jourTitre(j, "2027-01-12")), ["Aujourd'hui, mardi 12 janvier", "Vendredi 15 janvier", "Vendredi 18 décembre 2026"]);
  assert.deepEqual(["2027-01-12T14:00:00Z", "2027-01-11T22:00:00Z", "2027-01-06T14:00:00Z"].map((d) => uni(cal.momentPasse(d, MARDI))), ["aujourd'hui à 9 h", "hier à 17 h", "le 6 janv."]);
  const periode = (debut, fin) => uni(cal.libellePeriode({ debut, fin }));
  assert.equal(periode("2027-01-15T18:00:00Z", "2027-01-15T22:00:00Z"), "Vendredi 15 janvier, 13 h à 17 h");
  assert.equal(periode("2027-01-15T05:00:00Z", "2027-01-16T04:59:59.999Z"), "Vendredi 15 janvier, toute la journée");
  assert.equal(periode("2026-12-21T05:00:00Z", "2027-01-05T04:59:59.999Z"), "Du 21 décembre au 4 janvier");
});

test("calendrier : heures prises, dîner et périodes bloquées, selon le nombre de places", () => {
  const h = HEURES.mer; // 8 h à midi
  assert.deepEqual(cal.dinerDuJour(h, { debut: "10:00", fin: "11:00" }), { debut: 10, fin: 11 });
  assert.deepEqual(cal.dinerDuJour(h, { debut: "11:30", fin: "13:00" }), { debut: 11.5, fin: 12 }); // borné à la fermeture
  assert.equal(cal.dinerDuJour(h, { debut: "13:00", fin: "14:00" }), null); // après la fermeture
  assert.equal(cal.dinerDuJour(null, REGLES.diner), null); // jour fermé
  const conge = { id: "p", debut: "2027-01-12T18:00:00Z", fin: "2027-01-12T20:00:00Z" }; // 13 h à 15 h
  assert.deepEqual(cal.plagesOuvertes("2027-01-12", { ...REGLES, periodes: [conge] }), [{ debut: 8, fin: 12 }, { debut: 15, fin: 17 }]);
  assert.deepEqual(cal.plagesOuvertes("2027-01-16", REGLES), []);
  assert.equal(cal.portionDuJour({ debut: "2027-01-11T05:00:00Z", fin: "2027-01-14T04:59:59.999Z" }, "2027-01-14"), null);
  assert.deepEqual(cal.portionDuJour({ debut: "2027-01-11T05:00:00Z", fin: "2027-01-14T04:59:59.999Z" }, "2027-01-12"), { debut: 0, fin: 24 });

  // 8 h ouvertes × 2 places ; trois à la fois comptent pour deux
  const matin = ["a", "b", "c"].map((id) => rdv(id, "2027-01-12T13:00:00Z", 120));
  const j = cal.journee("2027-01-12", matin, REGLES, MARDI);
  assert.deepEqual([j.ouvert, j.total, j.prises, j.part], [true, 16, 4, 25]);
  assert.equal(j.libres, (1.5 + 4) * 2); // à partir de 10 h 30
  assert.equal(cal.journee("2027-01-11", [], REGLES, MARDI).libres, 0); // hier
  assert.deepEqual(cal.journee("2027-01-16", matin, REGLES, MARDI), { ouvert: false, total: 0, prises: 0, libres: 0, part: 0 });
  assert.deepEqual(cal.chargeEmploye("2027-01-12", [rdv("a", "2027-01-12T13:00:00Z", 120), rdv("b", "2027-01-12T14:00:00Z", 90)], REGLES), { prises: 2.5, total: 8 });
});

test("calendrier : la prochaine place libre suit les règles des réservations en ligne", () => {
  const mecaniciens = [{ id: "marc" }, { id: "luc" }], jours = cal.joursDes("2027-01-12", 7);
  const places = (rdvs, options = {}) => {
    const parJour = new Map();
    for (const r of rdvs) parJour.set(r.jour, [...(parJour.get(r.jour) || []), r]);
    return cal.placesLibres({ jours, parJour, regles: REGLES, mecaniciens, maintenant: MARDI, ...options });
  };
  // Passé 10 h 20 : à 10 h 30, avec le moins occupé, jusqu'au dîner
  const marc = rdv("a", "2027-01-12T18:00:00Z", 120, { employeId: "marc" });
  assert.deepEqual(places([marc]), [{ jour: "2027-01-12", debut: 10.5, fin: 12, employeId: "luc" }]);
  assert.deepEqual(places([marc], { employeId: "marc", duree: 2 })[0], { jour: "2027-01-12", debut: 15, fin: 17, employeId: "marc" });
  // Toute la journée prise des deux côtés : le lendemain ; une seule par jour
  const plein = ["x", "y"].map((id) => rdv(id, "2027-01-12T13:00:00Z", 540));
  assert.deepEqual(places(plein, { max: 3 }).map((p) => [p.jour, p.debut, p.fin]), [["2027-01-13", 8, 10], ["2027-01-14", 8, 10], ["2027-01-15", 8, 10]]);
  assert.deepEqual(places([], { duree: 6 }), []); // ne tient pas entre l'ouverture, le dîner et la fermeture
  assert.equal(places([], { regles: { ...REGLES, periodes: [{ debut: "2027-01-12T05:00:00Z", fin: "2027-01-13T04:59:59.999Z" }] } })[0].jour, "2027-01-13");
  assert.equal(places([], { mecaniciens: [] })[0].employeId, null);
});

test("calendrier : blocs côte à côte, bornes de la grille et glisser-déposer au quart d'heure", () => {
  const liste = [rdv("a", "2027-01-12T13:00:00Z", 120), rdv("b", "2027-01-12T14:00:00Z", 60), rdv("c", "2027-01-12T15:00:00Z", 60), rdv("d", "2027-01-12T18:00:00Z", 60)];
  const { places, max } = cal.disposerCouloirs(liste);
  assert.deepEqual(["a", "b", "c", "d"].map((id) => [places.get(id).couloir, places.get(id).sur]), [[0, 2], [1, 2], [0, 1], [0, 1]]);
  assert.equal(max, 2);
  // Un bloc de 5 minutes en montre plus : le suivant se met à côté
  const courts = [rdv("a", "2027-01-12T13:00:00Z", 5), rdv("b", "2027-01-12T13:10:00Z", 60)];
  assert.equal(cal.disposerCouloirs(courts).max, 1);
  assert.equal(cal.disposerCouloirs(courts, 0.4).max, 2);
  assert.deepEqual(cal.bornesGrille(["2027-01-12", "2027-01-16"], HEURES), { debut: 8, fin: 17 });
  assert.deepEqual(cal.bornesGrille(["2027-01-12"], HEURES, [rdv("a", "2027-01-12T22:30:00Z", 60)]), { debut: 8, fin: 19 }); // après la fermeture
  assert.deepEqual(cal.bornesGrille(["2027-01-16"], HEURES), { debut: 8, fin: 17 });

  const grille = { debutGrille: 7, finGrille: 19, hauteurHeure: 72 };
  assert.equal(cal.heureDepot({ ...grille, y: 144 }), 9); // 2 h sous 7 h
  assert.equal(cal.heureDepot({ ...grille, y: 144 + 20 }), 9.25); // 20 px ≈ 17 min → 9 h 15
  assert.equal(cal.heureDepot({ ...grille, y: 144 + 8 }), 9); // 7 min → 9 h
  assert.equal(cal.heureDepot({ ...grille, y: -50 }), 7); // au-dessus de la grille
  assert.equal(cal.heureDepot({ ...grille, y: 5000, dureeMinutes: 90 }), 17.5); // doit finir avant 19 h
  assert.equal(cal.dateLocaleDepot("2026-12-21", 9.75), "2026-12-21T09:45:00");
  assert.equal(cal.dateLocaleDepot("2026-12-21", 13), "2026-12-21T13:00:00");
});

test("calendrier : l'équipe, les panneaux « Réservé », les rappels et la phrase du bandeau", () => {
  const employes = [
    { id: "s", nom: "Sophie Roy", role: "SECRETAIRE" }, { id: "g", nom: "Marc Giroux", role: "MECANICIEN" },
    { id: "c", nom: "Christian", role: "MECANICIEN" }, { id: "m", nom: "Marc Allard", role: "MECANICIEN" }, { id: "x", nom: "Guy", role: "GERANT" },
  ];
  const equipe = cal.equipeCalendrier(employes, [{ employeId: "s" }]);
  assert.deepEqual(equipe.map((m) => [m.id, m.prenom, m.lettre, m.mecanicien]), [["c", "Christian", "C", true], ["m", "Marc A.", "M", true], ["g", "Marc G.", "M", true], ["s", "Sophie", "S", false]]);
  assert.equal(new Set(equipe.map((m) => m.teinte)).size, 4);

  const bon = { etat: "COURS", ouvert: "2027-01-12T13:00:00Z" };
  const rdvs = [
    rdv("arrive", "2027-01-12T13:00:00Z", 120, { bon }), rdv("tard", "2027-01-12T15:00:00Z", 60, { nom: "Karine Roy" }),
    rdv("bientot", "2027-01-12T15:50:00Z"), rdv("pm", "2027-01-12T18:00:00Z", 60, { motif: "Freins — bruit" }), rdv("annule", "2027-01-12T19:00:00Z", 60, { annule: true }),
    rdv("demain", "2027-01-13T14:00:00Z", 60, { nom: "Luc Roy" }), rdv("rappele", "2027-01-13T15:00:00Z", 60, { rappel: "2027-01-12T15:00:00Z" }), rdv("jeudi", "2027-01-14T14:00:00Z"),
  ];
  assert.deepEqual(cal.panneaux(rdvs, MARDI).map(({ r, tard, pied }) => [r.id, tard, uni(pied)]), [["tard", true, "20 min de retard"], ["bientot", false, "Dans 30 min"], ["pm", false, "Freins"]]);
  assert.deepEqual(cal.panneaux(rdvs, new Date("2027-01-12T23:00:00Z")).map(({ r, pied }) => [r.id, pied]), [["demain", "Demain"], ["rappele", "Demain"]]);
  const suivante = cal.prochaineJournee(rdvs, MARDI);
  assert.deepEqual([suivante.jour, suivante.attendus.length, suivante.aRappeler.map((r) => r.id)], ["2027-01-13", 2, ["demain"]]);
  assert.equal(cal.premierRdv(rdvs, MARDI).id, "tard");
  assert.equal(cal.premierRdv(rdvs.slice(0, 1), MARDI).id, "arrive");
  assert.equal(cal.premierRdv([], MARDI), null);
  const phrase = (liste, options) => uni(cal.phraseCalendrier(liste, { maintenant: MARDI, ...options }));
  assert.equal(phrase(rdvs), "1 véhicule est arrivé, 3 sont attendus. Karine Roy a 20 minutes de retard.");
  assert.equal(phrase([rdvs[0], rdvs[3]], { vr: true }), "1 VR est arrivé, 1 est attendu. Prochain : Ana Lee à 13 h.");
  assert.equal(phrase([rdvs[0], rdvs[5]]), "1 véhicule est arrivé aujourd'hui, plus personne d'attendu. Ensuite : Luc Roy, demain à 9 h.");
  assert.equal(phrase([rdvs[7]]), "Aucun rendez-vous aujourd'hui. Le prochain : Ana Lee, jeudi 14 à 9 h.");
  assert.equal(phrase([]), "Aucun rendez-vous aujourd'hui. Personne d'attendu dans les sept prochains jours.");
});

const PIECE = { id: "p", nom: "Filtre", actif: true, qte: 5, qteMin: 0, qteMax: null, coutant: 10, prix: 25, emplacement: "A-01", fournisseurs: [] };
const FIN_ANNEE = new Date("2026-12-25T12:00:00Z");
const ilYA = (jours) => new Date(FIN_ANNEE - jours * 86400000);
// Une pièce telle que la page la reçoit (lib/tableauInventaire.js)
function pieceMontree(piece, faits = {}) {
  const p = { ...PIECE, ...piece };
  const { etat, suggestion, sansVente } = situationPiece(p, faits, FIN_ANNEE);
  return { ...p, ...(etat && { etat }), ...(faits.attendue && { attendue: { envoyee: 0, brouillon: 0, valeur: 0, le: null, ...faits.attendue } }), ...(suggestion && { suggestion: { ...suggestion, cout: p.coutant } }), ...(sansVente && { sansVente }), ...(faits.recue && { recue: { qte: faits.recue, le: ilYA(faits.recueIlYA || 1) } }) };
}

test("inventaire : la colonne de chaque pièce", () => {
  const etat = (piece, faits) => pieceMontree(piece, faits).etat;
  assert.equal(etat({ qte: 2, qteMin: 4 }), "COMMANDER");
  assert.equal(etat({ qte: 4, qteMin: 4 }), "COMMANDER"); // à son minimum
  assert.equal(etat({ qte: 2, qteMin: 4 }, { attendue: { envoyee: 8 } }), "ROUTE");
  assert.equal(etat({ qte: 2, qteMin: 4 }, { attendue: { brouillon: 8 } }), "ROUTE");
  assert.equal(etat({ qte: 0, qteMin: 4 }, { attendue: { envoyee: 1 } }), "COMMANDER"); // pas assez en route
  assert.equal(etat({}, { recue: 3, derniereReception: ilYA(1) }), "RECUE");
  assert.equal(etat({}, { derniereVente: ilYA(200) }), "DORT");
  assert.equal(etat({}, { premierMouvement: ilYA(200) }), "DORT"); // jamais vendue
  assert.equal(etat({}, { derniereVente: ilYA(200), derniereReception: ilYA(30) }), undefined); // rachetée il y a peu
  assert.equal(etat({}, { premierMouvement: ilYA(100) }), undefined);
  assert.equal(etat({ qte: 0 }, { derniereVente: ilYA(400) }), undefined); // rien d'immobilisé
  assert.equal(etat({ qte: 0, qteMin: 4, actif: false }), undefined);
  assert.equal(etat({ qte: 30 }, { vendu: 300, jours: 90 }), "COMMANDER"); // 9 jours de ventes en stock
});

test("inventaire : à 0 sans minimum ni rythme de vente, rien à commander", () => {
  const options = { vendu: 0, jours: 90 };
  assert.equal(suggestionSuivie({ ...PIECE, qte: 0 }, options), null);
  assert.ok(suggestionReappro({ ...PIECE, qte: 0 }, options)); // la page des commandes la propose encore
  assert.ok(suggestionSuivie({ ...PIECE, qte: 0, qteMin: 1 }, options));
  assert.ok(suggestionSuivie({ ...PIECE, qte: -1 }, options));
  assert.ok(suggestionSuivie({ ...PIECE, qte: 0 }, { vendu: 12, jours: 90 }));
});

test("inventaire : fournisseur, coût et quantité proposés", () => {
  const fournisseurs = [{ fournisseurId: "a", coutant: 12 }, { fournisseurId: "b", coutant: 9 }, { fournisseurId: "c", coutant: null }];
  assert.equal(fournisseurPropose({ fournisseurId: "a", fournisseurs }), "a");
  assert.equal(fournisseurPropose({ fournisseurs }), "b");
  assert.equal(fournisseurPropose({ fournisseurs: [] }), null);
  assert.equal(coutPrevu({ coutant: 10, fournisseurs }, "a"), 12);
  assert.equal(coutPrevu({ coutant: 10, fournisseurs }, "c"), 10);
  assert.equal(quantiteACommander(pieceMontree({ qte: 2, qteMin: 4, qteMax: 12 })), 10);
  assert.equal(quantiteACommander(pieceMontree({ qte: 5, qteMin: 2, qteMax: 12 })), 7); // jusqu'au maximum
  assert.equal(quantiteACommander(pieceMontree({ qte: 7.5, qteMin: 2, qteMax: 12 })), 5); // des unités entières
  assert.equal(quantiteACommander(pieceMontree({ qte: 5 })), 1);
});

test("inventaire : ordre des colonnes, total et pièce montrée d'abord", () => {
  const pieces = [
    pieceMontree({ id: "assez", qte: 9 }), pieceMontree({ id: "dort", qte: 4 }, { derniereVente: ilYA(300) }), pieceMontree({ id: "bas", qte: 3, qteMin: 4, qteMax: 5 }),
    pieceMontree({ id: "vide", qte: 0, qteMin: 4, qteMax: 6 }), pieceMontree({ id: "route", qte: 0, qteMin: 2 }, { attendue: { envoyee: 6, valeur: 60, le: ilYA(4) } }), pieceMontree({ id: "brouillon", qte: 0, qteMin: 2 }, { attendue: { brouillon: 6, valeur: 60 } }),
  ];
  assert.deepEqual(piecesEtat(pieces, "COMMANDER").map((p) => p.id), ["vide", "bas"]);
  assert.deepEqual(piecesEtat(pieces, "ROUTE").map((p) => p.id), ["brouillon", "route"]);
  assert.equal(totalEtat(piecesEtat(pieces, "COMMANDER"), "COMMANDER"), 80); // 6 et 2 à 10 $
  assert.equal(totalEtat(piecesEtat(pieces, "DORT"), "DORT"), 40);
  assert.equal(premierePiece(pieces).id, "vide");
  assert.equal(premierePiece([pieces[0]]).id, "assez");
  assert.equal(premierePiece([]), null);
  assert.equal(phraseInventaire(pieces).replace(/\u00a0/g, " "), "2 pièces à commander, dont 1 épuisée. 2 autres sont déjà en commande.");
  assert.equal(phraseInventaire([pieces[2]]), "1 pièce à commander.");
  assert.match(phraseInventaire([pieces[0]]), /^Rien à commander pour l'instant\. Toutes/);
  assert.match(phraseInventaire([]), /^Aucune pièce/);
});

test("inventaire : ce que disent la carte et l'aperçu", () => {
  const t = (x) => x.replace(/\u00a0/g, " ");
  const argent = (n) => `${n} $`, dateCourte = (d) => new Date(d).toISOString().slice(0, 10);
  const texte = (p) => t(texteStock(p, { argent, dateCourte }));
  const bas = pieceMontree({ qte: 1, qteMin: 4, qteMax: 8 });
  assert.deepEqual(basCarte(bas, argent), { gauche: "minimum 4", droite: "Reste 1", alerte: true });
  assert.equal(texte(bas), "7 de plus pour faire le plein");
  assert.equal(basCarte(pieceMontree({ qte: 0, qteMin: 4 }, { attendue: { envoyee: 1 } }), argent).gauche, "1 en route");
  const route = pieceMontree({ qte: 0, qteMin: 2 }, { attendue: { envoyee: 6, le: ilYA(4) } });
  assert.deepEqual(basCarte(route, argent), { gauche: "épuisée", droite: "+ 6 en route" });
  assert.equal(texte(route), "+ 6 commandées le 2026-12-21");
  const brouillon = pieceMontree({ qte: 1, qteMin: 2 }, { attendue: { brouillon: 6 } });
  assert.equal(basCarte(brouillon, argent).gauche, "pas envoyée");
  assert.equal(etatApercu(brouillon).texte, "Commande à envoyer");
  assert.equal(basCarte(pieceMontree({}, { recue: 4, derniereReception: ilYA(1) }), argent).gauche, "ranger : A-01");
  const dort = pieceMontree({ qte: 4 }, { derniereVente: ilYA(300) });
  assert.deepEqual(basCarte(dort, argent), { gauche: "depuis 9 mois", droite: "40 $" });
  assert.equal(etatApercu(dort).texte, "9 mois sans vente");
  assert.equal(etatApercu(pieceMontree({}, { premierMouvement: ilYA(300) })).texte, "Jamais vendue");
  assert.equal(etatApercu(pieceMontree({})).texte, "En stock");
  assert.equal(etatApercu(pieceMontree({ qte: 0 })).texte, "Épuisée");
  assert.equal(etatApercu({ ...PIECE, actif: false }).texte, "Désactivée");
  assert.equal(margePiece(100, 60), 40);
  assert.equal(margePiece(100, 0), null); // coûtant inconnu
  assert.equal(margePiece(0, 60), null);
});

test("inventaire : jauge du stock et rythme des ventes", () => {
  assert.deepEqual(jaugeStock(pieceMontree({ qte: 2, qteMin: 4, qteMax: 16 }, { attendue: { envoyee: 8 } })), { stock: 12.5, route: 50, min: 25, haut: 16 });
  assert.deepEqual(jaugeStock(pieceMontree({ qte: -2, qteMin: 4 })), { stock: 0, route: 0, min: 80, haut: 5 });
  assert.deepEqual(jaugeStock(pieceMontree({ qte: 0 })), { stock: 0, route: 0, min: null, haut: 1 });
  const mois = [2, 0, 1, 3, 2, 4].map((qte) => ({ qte }));
  const zero = mois.map(() => ({ qte: 0 }));
  const dit = (p, r, m = mois) => { const { titre, suite } = texteRythme(pieceMontree(p), r, m); return `${titre} ${suite}`.replace(/\u00a0/g, " "); };
  assert.equal(dit({ qte: 6 }, { vendu: 9, jours: 90 }), "Environ 3 par mois Il en reste pour environ 2 mois.");
  assert.equal(dit({ qte: 1 }, { vendu: 9, jours: 90 }), "Environ 3 par mois Il en reste pour environ 10 jours.");
  assert.equal(dit({ qte: 0 }, { vendu: 9, jours: 90 }), "Environ 3 par mois Il n'en reste plus.");
  assert.equal(dit({ qte: 400 }, { vendu: 9, jours: 90 }), "Environ 3 par mois Il en reste pour plus de deux ans.");
  assert.equal(dit({}, { vendu: 1, jours: 90 }, [...zero.slice(1), { qte: 1 }]), "1 vendue en six mois.");
  assert.equal(dit({}, { vendu: 0, jours: 90 }, zero), "Aucune vente ces six derniers mois.");
});

test("inventaire : la couleur d'une catégorie, et l'image d'une pièce sans photo", () => {
  const categories = [{ code: "PIECE", nom: "Pièces" }, { code: "HUILE", nom: "Huiles" }];
  assert.notEqual(couleurCategorie("PIECE", categories), couleurCategorie("HUILE", categories));
  assert.equal(couleurCategorie("INCONNUE", categories), COULEUR_AUTRE);
  const attendues = { "Filtre à huile": "huile", "Filtre à air": "filtre", "Bougie d'allumage iridium": "bougie", "Courroie d'accessoires": "courroie", "Lave-glace −40 °C": "liquide", "Antigel plomberie": "liquide", "Liquide de frein DOT 4": "liquide", "Plaquettes de frein avant": "frein", "Pneu d'hiver 205/55R16": "pneu", "Batterie 12 V": "batterie", "Ampoule H11": "electricite", "Vis 10 mm": "colis" };
  for (const [nom, image] of Object.entries(attendues)) assert.equal(vignettePiece(nom, "Pièces"), image, nom);
  assert.equal(vignettePiece("LT225/75R16", "Pneus"), "pneu"); // d'après sa catégorie
  assert.equal(vignettePiece("Toile d'auvent 18 pi", "Pièces", true), "auvent");
  assert.equal(vignettePiece("Pompe à eau 12 V", "Pièces", true), "pompe");
  for (const nom of new Set(Object.values(attendues))) assert.ok(existsSync(new URL(`../public${imageTravail(nom)}`, import.meta.url)), nom);
});

test("équipe : ce que fait chacun en ce moment, le chrono d'un bon d'abord", () => {
  const etats = etatsEquipe({
    chronos: [{ employeId: "a", bon: "2026-114" }, { employeId: "a", bon: "2026-115" }, { employeId: "a", bon: "2026-114" }],
    internes: [{ employeId: "a", tache: "Ménage" }, { employeId: "b", tache: "Formation" }],
    quarts: [{ employeId: "b", type: "TRAVAIL" }, { employeId: "c", type: "DINER" }, { employeId: "d", type: "TRAVAIL" }],
  });
  assert.deepEqual(etats.a, { etat: "TACHE", detail: "Bons 2026-114, 2026-115" });
  assert.deepEqual(etats.b, { etat: "TACHE", detail: "Formation" });
  assert.deepEqual(etats.c, { etat: "PAUSE", detail: "Au dîner" });
  assert.deepEqual(etats.d, { etat: "PRESENT", detail: "En poste" });
  assert.equal(auTravail(etats.c), false);
  assert.equal(auTravail(etats.d), true);
  assert.equal(couleurRole("MECANICIEN"), "#2f6fbf");
  assert.equal(roleAuPluriel("Mécanicien", 5), "mécaniciens");
  assert.equal(roleAuPluriel("Gérant", 1), "gérant");
  assert.equal(roleAuPluriel("Niveau 4", 2), "niveau 4");
  assert.equal(formaterHeures(5.5), "5 h 30");
  assert.equal(formaterHeures(0), "0 h 00");
});

const sansInsecables = (x) => x.replace(/\u00a0/g, " ");

// Accueil des Employés : un mardi de janvier, à 10 h 20
{
  const maintenant = new Date("2027-01-12T15:20:00Z"), aujourdhui = "2027-01-12";
  const q = (jour, h, m = 0) => new Date(Date.UTC(2027, 0, jour, h + 5, m)).toISOString();
  const nomsRoles = { MECANICIEN: "Mécanicien", SECRETAIRE: "Secrétaire", GERANT: "Gérant" };
  const employe = (nom, plus = {}) => ({ id: nom, nom, prenom: nom.split(" ")[0], role: "MECANICIEN", assignation: "Baie 1", actif: true, journee: [], prevus: [], jours: {}, dernier: null, oublis: [], ...plus });
  const heures = { lun: { ouverture: "08:00", fermeture: "17:00" }, mar: { ouverture: "08:00", fermeture: "17:00" }, sam: null, dim: null }, diner = { debut: "12:00", fin: "13:00" };
  const bon = (debut, fin = null, travail = "Freins avant", numero = "1194") => ({ id: `${numero}${debut}`, genre: "bon", debut, fin, travail, vehicule: "Honda Civic", bon: { id: numero, numero } });
  const poste = (debut, fin = null) => ({ id: `p${debut}`, genre: "poste", debut, fin });
  const marc = employe("Marc Dufour", { journee: [poste(q(12, 7, 52)), bon(q(12, 8, 6), q(12, 9, 30), "Vidange d'huile", "1191"), bon(q(12, 9, 45))], jours: { "2027-01-11": { h: 8.25, b: 7 }, "2027-01-12": { h: 2, b: 2, vif: true } }, dernier: aujourdhui, telephone: "450 555-0144", numero: "EMP-0104" });
  const sara = employe("Sara Nguyen", { journee: [poste(q(12, 8)), bon(q(12, 8, 9), q(12, 10, 10), "Batterie", "1189"), { id: "s", genre: "pause", debut: q(12, 10, 10), fin: null }], dernier: aujourdhui });
  const emile = employe("Émile Gagnon", { dernier: "2027-01-11", prevus: [{ id: "r", debut: q(12, 17), duree: 1, travail: "Vidange d'huile", vehicule: "Audi Q5" }] });
  const oubli = { genre: "quart", id: "k", jour: "2027-01-11", debut: q(11, 7, 58), fin: q(11, 17, 40), ferme: "17:00", poincons: [] };
  const kevin = employe("Kevin Côté", { journee: [poste(q(12, 7, 58))], dernier: aujourdhui, oublis: [oubli] });
  const patron = employe("Nathalie Roy", { role: "GERANT" }), parti = employe("Luc Roy", { actif: false });
  const quarts = { quarts: true, pointage: true, nomsRoles, vr: false };

  test("employés : où en est chacun, et ce qu'il fait", () => {
    assert.deepEqual([marc, sara, emile, kevin, patron, parti].map((e) => etatEmploye(e, quarts)), ["LA", "PAUSE", "PAS", "LA", "SANS", "OFF"]);
    assert.equal(groupeEmploye(kevin, quarts), "VOIR");
    assert.equal(enCours(marc).bon.numero, "1194"); // le bon avant son quart
    const fini = employe("Ana Roy", { journee: [poste(q(12, 7), q(12, 9, 30))], dernier: aujourdhui });
    assert.equal(etatEmploye(fini, quarts), "FINI");
    assert.equal(etatEmploye(fini, { quarts: false }), "LIBRE"); // sans quart, on ne sait pas s'il est parti
    const fait = (e, r = quarts) => { const { titre, sous } = texteFait(e, { ...r, maintenant }); return sansInsecables(`${titre} | ${sous}`); };
    assert.equal(fait(marc), "Freins avant | Bon 1194, Honda Civic");
    assert.equal(fait({ ...marc, journee: [...marc.journee, bon(q(12, 9, 50), null, "Pneus", "1200"), bon(q(12, 9, 55), null, "Batterie", "1201")] }), "Batterie | Bon 1201, Honda Civic, et 2 autres");
    assert.equal(texteFait(marc, quarts).image, "frein");
    assert.equal(fait(sara), "En pause | Depuis 10 h 10");
    assert.equal(fait(emile), "Pas au poste | Un travail prévu à 17 h");
    assert.equal(fait({ ...emile, prevus: [] }), "Pas au poste | Dernier poinçon hier");
    assert.equal(fait(kevin), "En poste | Depuis 7 h 58");
    assert.equal(fait(fini), "Journée finie | Sortie à 9 h 30");
    assert.equal(fait(fini, { quarts: false }), "Rien en cours | Dernier poinçon à 9 h 30");
    assert.equal(fait(patron), "Aucun poinçon | Depuis plus d'une semaine");
  });

  test("employés : la semaine de la paie, ses heures et la part sur les bons", () => {
    const semaine = semaineDePaie(aujourdhui);
    assert.deepEqual([semaine[0], semaine[6]], ["2027-01-10", "2027-01-16"]); // du dimanche au samedi
    assert.deepEqual(semaineDePaie("2027-01-10")[0], "2027-01-10");
    const tous = { lun: 1, mar: 1, mer: 1, jeu: 1, ven: 1 };
    assert.deepEqual(joursMontres(semaine, tous, [marc]), semaine.slice(1, 6));
    assert.deepEqual(joursMontres(semaine, {}, [marc]), semaine.slice(1, 6)); // rien de réglé : lundi au vendredi
    assert.deepEqual(joursMontres(semaine, { mar: 1 }, [employe("A", { jours: { "2027-01-16": { h: 3 } } })]), ["2027-01-12", "2027-01-16"]);
    const temps = { charge: q(12, 10, 20), maintenant: new Date(q(12, 10, 50)) };
    assert.equal(heuresJour(marc, aujourdhui, temps), 2.5); // le chrono avance à l'écran
    assert.equal(heuresJour(marc, "2027-01-11", temps), 8.25);
    assert.equal(heuresJours(marc, semaine, temps), 10.75);
    assert.equal(sansInsecables(texteHeures(0.4)), "24 min");
    assert.equal(sansInsecables(texteHeures(2 + 20 / 60)), "2 h 20");
    assert.deepEqual(partSurLesBons([marc, sara], semaine), { part: 88, siens: [{ id: "Marc Dufour", nom: "Marc Dufour", part: 88 }] });
    assert.equal(partSurLesBons([sara], semaine).part, null);
    assert.equal(titreSemaine(semaine.slice(1, 6)), "11 au 15 janvier");
    assert.equal(titreSemaine(["2027-01-31", "2027-02-01"]), "31 janvier au 1 février");
  });

  test("employés : la journée va de l'ouverture à la fermeture, plus loin s'il le faut", () => {
    assert.deepEqual(fenetreJournee(aujourdhui, { heures, diner }, [marc], maintenant), { debut: 7, fin: 18, diner: { debut: 12, fin: 13 } });
    assert.deepEqual(fenetreJournee(aujourdhui, { heures, diner }, [marc, employe("B", { journee: [poste(q(12, 5, 30))] }), { ...emile, prevus: [{ debut: q(12, 18), duree: 2.5 }] }], maintenant), { debut: 5, fin: 21, diner: { debut: 12, fin: 13 } });
    assert.deepEqual(fenetreJournee("2027-01-16", { heures, diner }, [], maintenant), { debut: 7, fin: 18, diner: null }); // fermé
    const t = tempsDuTravail({ fait: 0.5, actifs: [q(12, 9, 50)], prevu: 2 }, maintenant);
    assert.deepEqual([t.fait, t.reste, t.part], [1, 1, 50]);
    assert.equal(tempsDuTravail({ fait: 3, actifs: [], prevu: 2 }, maintenant).reste, -1);
    assert.equal(tempsDuTravail(null), null);
  });

  test("employés : une sortie oubliée se corrige à la bonne heure", () => {
    const dit = (o) => { const t = texteOubli(o, aujourdhui); return sansInsecables(`${t.titre} : ${t.texte}`); };
    assert.equal(dit(oubli), "Sa sortie d'hier est oubliée : Entrée hier à 7 h 58. La sortie a été mise à 17 h 40, la fin de son dernier travail.");
    assert.equal(finProposee(oubli), "17:00");
    assert.equal(finConfirmable(oubli), true);
    assert.equal(finChoisie(oubli, "17:00"), "2027-01-11T17:00");
    assert.equal(finChoisie(oubli, "02:15"), "2027-01-12T02:15"); // quart de soir : le lendemain
    assert.equal(finProposee({ ...oubli, fin: q(11, 17, 2) }), null); // déjà la fermeture
    assert.equal(finProposee({ ...oubli, debut: q(11, 18) }), null); // entré après la fermeture
    // Un travail commencé après la fin mise toute seule : elle ne peut pas être confirmée
    const reste = { ...oubli, fin: q(11, 15), poincons: [{ genre: "bon", id: "x", debut: q(11, 15, 1) }] };
    assert.equal(finConfirmable(reste), false);
    assert.match(dit(reste), /Un poinçon commencé à 15 h 01 tourne encore\.$/);
    assert.match(dit({ ...oubli, jour: "2027-01-08", fin: null }), /^Sa sortie de vendredi est oubliée : Entrée vendredi .* Aucune sortie poinçonnée depuis\.$/);
    const chrono = { genre: "bon", id: "c", jour: "2027-01-11", debut: q(11, 16), fin: q(12, 8), numero: "1193", travail: "Diagnostic moteur", ferme: "17:00", poincons: [] };
    assert.equal(dit(chrono), "Son poinçon d'hier est à vérifier : Bon 1193, Diagnostic moteur. Commencé hier à 16 h, terminé aujourd'hui à 8 h, soit 16 h.");
    assert.equal(texteOubli({ ...chrono, jour: "2027-01-04" }, aujourdhui).court, "Poinçon du 4 janvier à vérifier");
    assert.equal(quandJour("2027-01-06", aujourdhui), "mercredi");
  });

  test("employés : les casiers du bandeau et la phrase", () => {
    const equipe = [emile, kevin, marc, parti, patron, sara], temps = { charge: q(12, 10, 20), maintenant };
    assert.deepEqual(ordreCasiers(equipe, quarts).map((e) => e.prenom), ["Kevin", "Sara", "Marc", "Émile", "Nathalie"]);
    const fiche = (e, r = quarts) => { const f = ficheCasier(e, { aujourdhui, temps, ...r }); return [f.genre, f.entete, f.nom, f.detail, f.note, ...f.pied].map((x) => sansInsecables(String(x ?? "—"))).join(" | "); };
    assert.equal(fiche(kevin), "casier voir | À vérifier | Kevin | Sortie d'hier oubliée | — | — | Baie 1");
    assert.equal(fiche(sara), "casier pause | En pause, 10 h 10 | Sara | Batterie | Honda Civic | — | Baie 1");
    assert.equal(fiche(marc), "casier | Au travail | Marc | Freins avant | Honda Civic | 2 h | Baie 1");
    assert.equal(fiche(emile), "casier pas | Pas au poste | Émile | Un travail prévu à 17 h | — | — | Baie 1");
    assert.equal(fiche({ ...patron, prenom: "Marc-André" }), "casier pas long | Sans poinçon | Marc-André | Depuis plus d'une semaine | — | — | Baie 1");
    assert.equal(fiche(marc, { ...quarts, pointage: false }), "casier | Mécanicien | Marc | Baie 1 | 450 555-0144 | No 104 | ");
    const dit = (l, r = quarts) => sansInsecables(phraseEmployes(l, { aujourdhui, ...r }));
    assert.equal(dit([marc, sara, kevin, emile]), "Marc et Kevin sont au travail, Sara est en pause. La sortie de Kevin, hier, est à vérifier.");
    assert.equal(dit([marc]), "Marc est au travail.");
    assert.equal(dit([emile]), "Personne n'est au travail en ce moment.");
    assert.equal(dit([marc, { ...marc, id: 2 }, { ...marc, id: 3 }, { ...marc, id: 4 }]), "4 personnes sont au travail.");
    assert.equal(dit([kevin, { ...kevin, id: 2 }]), "Kevin et Kevin sont au travail. 2 poinçons oubliés sont à vérifier.");
    assert.equal(dit([marc, sara, patron], { ...quarts, pointage: false }), "3 employés : 2 mécaniciens et 1 gérant.");
    assert.match(dit([]), /^Aucun employé encore/);
  });

  test("employés : la prochaine paie et l'ancienneté", () => {
    const lots = (...prevues) => prevues.map((prevue, i) => ({ prevue, brouillon: false, n: 8, numero: `P${i}` }));
    assert.deepEqual(prochainePaie(lots("2026-12-31", "2026-12-17"), aujourdhui), { jour: "2027-01-14", n: 8, etat: "FAIRE" });
    assert.deepEqual(prochainePaie([{ prevue: "2027-01-14", brouillon: true, n: 7 }, ...lots("2026-12-31")], aujourdhui), { jour: "2027-01-14", n: 7, etat: "BROUILLON" });
    assert.equal(prochainePaie(lots("2026-11-05", "2026-10-22"), aujourdhui), null); // la suite est déjà passée
    assert.equal(prochainePaie(lots("2026-12-31", "2026-10-01"), aujourdhui), null); // pas de rythme
    assert.equal(prochainePaie(lots(null), aujourdhui), null);
    assert.equal(sansInsecables(jourDePaie("2027-01-14", aujourdhui)), "Jeudi 14");
    assert.equal(jourDePaie("2027-01-13", aujourdhui), "Demain");
    assert.equal(sansInsecables(anciennete("2021-05-04", aujourdhui)), "5 ans");
    assert.equal(sansInsecables(anciennete("2026-01-12", aujourdhui)), "1 an");
    assert.equal(sansInsecables(anciennete("2026-01-13", aujourdhui)), "11 mois");
    assert.equal(anciennete("2027-01-04", aujourdhui), "moins d'un mois");
    assert.equal(anciennete(null, aujourdhui), null);
    assert.equal(numeroEmploye("EMP-0104"), "104");
  });
}

{
  const sharp = (await import("sharp")).default;
  const image = await sharp({ create: { width: 900, height: 1200, channels: 3, background: "#1a4fa0" } }).jpeg().toBuffer();
  const photo = await preparerPhoto(new File([image], "photo.jpg", { type: "image/jpeg" })), svg = await preparerPhoto(new File(["<svg/>"], "x.svg"));
  const lue = await sharp(photo.donnees).metadata();
  test("employés : sa photo est un carré en WebP, un SVG est refusé", () => {
    assert.deepEqual([lue.format, lue.width, lue.height], ["webp", 400, 400]);
    assert.match(svg.erreur, /ne se lit pas/);
  });
}

test("bons : l'état d'un bon, puis l'ordre de travail (prêts à facturer, au travail, en cours, en attente, planifiés)", () => {
  const aujourdhui = "2026-11-29";
  const etat = (b, chrono) => etatBon(b, { chrono, aujourdhui });
  assert.equal(etat({ statut: "EN_ATTENTE", datePrevue: null }), "ATTENTE");
  assert.equal(etat({ statut: "EN_ATTENTE", datePrevue: "2026-11-30T03:00:00Z" }), "ATTENTE"); // 22 h le 29, au Québec
  assert.equal(etat({ statut: "EN_ATTENTE", datePrevue: "2026-11-30T14:00:00Z" }), "PLANIFIE");
  assert.equal(etat({ statut: "EN_COURS", datePrevue: "2026-11-30T14:00:00Z" }), "COURS"); // commencé d'avance
  assert.equal(etat({ statut: "EN_COURS" }, true), "TRAVAIL");
  assert.equal(etat({ statut: "EN_COURS", pretLe: "2026-11-29T15:00:00Z" }), "PRET");
  assert.equal(etat({ statut: "TERMINE", pretLe: "2026-11-29T15:00:00Z" }), "FACTURE");
  const c = (id, e, le, plus) => ({ id, etat: e, creeLe: le, ...plus });
  assert.deepEqual(trierBons([
    c("p2", "PLANIFIE", "2026-11-01", { datePrevue: "2026-12-05" }), c("a2", "ATTENTE", "2026-11-28"), c("t", "TRAVAIL", "2026-11-28"), c("a1", "ATTENTE", "2026-11-20"),
    c("p1", "PLANIFIE", "2026-11-02", { datePrevue: "2026-12-01" }), c("r", "PRET", "2026-11-01", { pretLe: "2026-11-29" }), c("c", "COURS", "2026-11-10"),
  ]).map((x) => x.id), ["r", "t", "c", "a1", "a2", "p1", "p2"]);
  assert.equal(numeroCourt("2026-114"), "114");
  assert.equal(numeroCourt("B42"), "B42");
});

test("bons : la phrase de l'en-tête dit quoi facturer et qui attend", () => {
  const maintenant = new Date("2026-11-29T18:00:00Z");
  const c = (client, etat, montant, plus) => ({ id: client, client, etat, montant, creeLe: "2026-11-24T14:00:00Z", ...plus });
  const dit = (cartes) => sansInsecables(phraseBons(cartes, maintenant));
  assert.equal(dit([c("Marie Gagnon", "PRET", 500.4), c("Luc Roy", "PRET", 250), c("Ana Lee", "ATTENTE", 0), c("Eva Côté", "ATTENTE", 0, { creeLe: "2026-11-28T14:00:00Z" })]),
    "2 bons prêts à facturer : Marie Gagnon et Luc Roy, 750 $ · Ana Lee attend depuis 5 jours.");
  assert.equal(dit([c("Marie Gagnon", "PRET", 500)]), "1 bon prêt à facturer : Marie Gagnon, 500 $.");
  assert.equal(dit([c("A", "PRET", 1), c("B", "PRET", 1), c("C", "PRET", 1), c("D", "PRET", 1)]), "4 bons prêts à facturer : A, B et 2 autres, 4 $.");
  assert.equal(dit([c("Éric", "COURS", 10), c("Ana Lee", "ATTENTE", 0, { creeLe: "2026-11-29T13:10:00Z" })]), "1 bon en cours, aucun prêt à facturer · Ana Lee attend depuis ce matin.");
  assert.equal(dit([c("Luc", "PLANIFIE", 0, { datePrevue: "2026-12-05T14:00:00Z" })]), "1 bon ouvert, aucun en attente.");
  assert.equal(dit([]), "Aucun bon ouvert : crée le prochain avec « Nouveau bon ».");
});

test("bons : ce que dit le bas d'une carte", () => {
  const maintenant = new Date("2026-11-29T18:00:00Z"); // 13 h au Québec
  const pied = (c) => { const p = piedCarte(c, maintenant); return [sansInsecables(p.texte), p.alerte || null]; };
  assert.deepEqual(pied({ etat: "PLANIFIE", datePrevue: "2026-12-05T14:30:00Z" }), ["5 déc., 9 h 30", null]);
  assert.deepEqual(pied({ etat: "ATTENTE", creeLe: "2026-11-29T13:10:00Z" }), ["créé à 8 h 10", null]);
  assert.deepEqual(pied({ etat: "ATTENTE", creeLe: "2026-11-20T13:10:00Z", datePrevue: "2026-11-28T14:00:00Z" }), ["depuis hier", null]);
  assert.deepEqual(pied({ etat: "ATTENTE", creeLe: "2026-11-20T13:10:00Z", datePrevue: "2026-11-29T20:00:00Z" }), ["prévu à 15 h", null]);
  assert.deepEqual(pied({ etat: "COURS", fait: 1.4, actifs: [], prevu: 2 }), ["1 h 24 / 2 h 00", null]);
  assert.deepEqual(pied({ etat: "TRAVAIL", fait: 1.5, actifs: ["2026-11-29T17:00:00Z"], prevu: 2 }), ["2 h 30 / 2 h 00", "danger"]);
  assert.deepEqual(pied({ etat: "TRAVAIL", fait: 0, actifs: ["2026-11-29T17:55:00Z"], prevu: null }), ["0 h 05", null]);
  assert.deepEqual(pied({ etat: "COURS", fait: 0, actifs: [], prevu: null }), ["pas encore de temps", null]);
  assert.deepEqual(pied({ etat: "PRET", pretLe: "2026-11-29T15:00:00Z" }), ["client à aviser", "attention"]);
  assert.deepEqual(pied({ etat: "PRET", pretLe: "2026-11-29T15:00:00Z", avisLe: "2026-11-29T15:42:00Z" }), ["avisé à 10 h 42", null]);
  assert.deepEqual(pied({ etat: "PRET", pretLe: "2026-11-27T15:00:00Z", interne: true }), ["prêt le 27 nov.", null]); // personne à aviser
  const facture = (plus) => ({ etat: "FACTURE", date: "2026-11-27T15:00:00Z", facture: { statut: "IMPAYEE", dateEmission: "2026-11-27T15:00:00Z", totalAvecTaxes: 100, montantPaye: 0, ...plus } });
  assert.deepEqual(pied(facture({ statut: "PAYEE" })), ["27 nov. · payée", null]);
  assert.deepEqual(pied(facture()), ["27 nov. · à payer", null]);
  assert.deepEqual(pied(facture({ dateEmission: "2026-09-01T15:00:00Z" })), ["27 nov. · en retard", "danger"]);
  assert.deepEqual(pied({ etat: "FACTURE", date: "2026-11-27T15:00:00Z", facture: null }), ["27 nov.", null]);
  assert.equal(heuresFaites({ fait: 1, actifs: ["2026-11-29T17:00:00Z", "2026-11-29T17:30:00Z"] }, maintenant), 2.5);
  assert.equal(sansInsecables(heureBon("2026-11-29T05:00:00Z")), "0 h");
  assert.equal(sansInsecables(duree(1.999)), "2 h 00");
  assert.equal(sansInsecables(depuisBon("2026-11-26T03:00:00Z", maintenant)), "depuis 4 jours"); // 25 nov. au soir, au Québec
});

test("bons : chiffres du haut et planchettes du bandeau, une de chaque étape d'abord", () => {
  const f = (id, etat, montant = 100, plus) => ({ id, etat, montant, ...plus });
  const cartes = [f("t", "TRAVAIL"), f("c", "COURS"), f("r1", "PRET", 300), f("r2", "PRET", 200, { avisLe: "2026-11-29T15:00:00Z", pretLe: "2026-11-29T15:00:00Z" }), f("a", "ATTENTE", 50, { creeLe: "2026-11-29" }), f("p", "PLANIFIE", 25, { datePrevue: "2026-12-05" })];
  const r = resumeBons(cartes);
  assert.deepEqual(r.ouverts, { n: 4, total: 275, travail: 1 });
  assert.deepEqual(r.prets, { n: 2, total: 500, aviser: 1 });
  assert.deepEqual(ETAPES.map((e) => [r.etapes[e].n, r.etapes[e].total]), [[1, 25], [1, 50], [2, 200], [2, 500]]);
  const ids = (max) => choisirPlanchettes(cartes, max).map((x) => x.id);
  assert.deepEqual(ids(4), ["t", "r1", "a", "p"]); // chrono en marche ou non : tous deux « en cours »
  assert.deepEqual(ids(2), ["t", "r1"]);
  assert.deepEqual(ids(5), ["t", "c", "r1", "a", "p"]); // puis un deuxième tour
  assert.deepEqual(ids(10), cartes.map((x) => x.id));
  assert.deepEqual(choisirPlanchettes([], 4), []);
  assert.ok([...COLONNES, ...ETAPES].every((c) => ETATS_BON[c]));
  // Au tableau : un bon prêt reste dans « En cours », la dernière colonne est « Facturé »
  assert.equal(ETATS_BON[COLONNES.at(-1)].libelle, "Facturé");
  assert.deepEqual(Object.keys(ETATS_BON).map((e) => [e, colonneDe(e), etapeDe(e)]), [["PLANIFIE", "PLANIFIE", "PLANIFIE"], ["ATTENTE", "ATTENTE", "ATTENTE"], ["COURS", "COURS", "COURS"], ["TRAVAIL", "COURS", "COURS"], ["PRET", "COURS", "PRET"], ["FACTURE", "FACTURE", "FACTURE"]]);
  assert.ok(Object.keys(ETATS_BON).every((e) => COLONNES.includes(colonneDe(e))), "aucun bon hors du tableau");
});

test("bons : temps prévu — la soumission acceptée d'abord, sinon le temps habituel de l'atelier", () => {
  const historique = preparerHistorique([2, 2.5, 3].map((h, i) => ({ id: `h${i}`, bonId: `b${i}`, description: "Remplacer plaquettes et disques avant", heures: h, date: "2026-10-01", marque: "Mazda" })));
  const bon = { id: "x", vehicule: { marque: "Honda" }, problemes: [{ id: "1", description: "Remplacer plaquettes et disques avant" }, { id: "2", description: "Vidange d'huile" }, { id: "3", description: "Filtre", categorieRevenu: "PIECES" }] };
  const attendu = estimerTemps("Remplacer plaquettes et disques avant", historique);
  assert.equal(attendu?.suffisant, true);
  assert.deepEqual([...tempsPrevus(bon, { historique })], [["1", attendu.mediane]]);
  const soumission = { taches: [{ description: "VIDANGE D'HUILE", tempsEstime: 0.5 }, { description: "Remplacer plaquettes et disques avant", tempsEstime: 9, refusee: true }] };
  assert.deepEqual([...tempsPrevus(bon, { historique, soumission })], [["1", attendu.mediane], ["2", 0.5]]);
});

test("bons : montant à ce jour comme la facture, et montant prévu tant que ce n'est pas fini", () => {
  const taux = { horaire: 100, tps: 5, tvq: 9.975 };
  const maintenant = new Date("2026-11-29T18:00:00Z");
  const tache = (id, plus) => ({ id, description: id, categorieRevenu: "MAIN_OEUVRE", pieces: [], entreesTemps: [], ...plus });
  const heure = { debut: "2026-11-29T13:00:00Z", fin: "2026-11-29T14:00:00Z", employe: { nom: "Marc" } };
  const enMarche = { debut: "2026-11-29T17:30:00Z", fin: null, employe: { nom: "Sophie" } };
  const bon = (plus, p1 = {}) => ({ id: "b", problemes: [tache("1", { entreesTemps: [heure], pieces: [{ qte: 2, prix: 50 }], ...p1 }), tache("2")], ...plus });
  const jour = totalAvantTaxesBon(bon(), 100) * 1.14975;
  const sansPrevu = chiffrerBon(bon(), { taux, maintenant });
  assert.ok(Math.abs(sansPrevu.montant - jour) < 1e-9 && !sansPrevu.estEstime && sansPrevu.prevu === null);
  // Un travail au temps inconnu : pas de total prévu
  assert.equal(chiffrerBon(bon(), { taux, prevus: new Map([["1", 2]]), maintenant }).estime, null);
  // 3 h prévues : 1 h faite de la première (sur 2) et 1 h de la deuxième
  const prevus = new Map([["1", 2], ["2", 1]]);
  const r = chiffrerBon(bon(), { taux, prevus, maintenant });
  const attendu = totalAvantTaxesBon(bon({}, { entreesTemps: [{ debut: "2026-11-29T10:00:00Z", fin: "2026-11-29T13:00:00Z" }] }), 100) * 1.14975;
  assert.ok(Math.abs(r.estime - attendu) < 1e-6);
  assert.deepEqual([r.prevu, r.fait, r.estEstime], [3, 1, true]);
  assert.ok(Math.abs(r.jour - jour) < 1e-9); // la facture d'aujourd'hui, inchangée
  // Soumission acceptée plus élevée : c'est elle ; bon prêt ou comptoir : le montant exact
  assert.equal(chiffrerBon(bon(), { taux, prevus, soumission: 5000, maintenant }).montant, 5000);
  for (const plus of [{ pretLe: "2026-11-29T15:00:00Z" }, { comptoir: true }]) assert.ok(Math.abs(chiffrerBon(bon(plus), { taux, prevus, soumission: 5000, maintenant }).montant - jour) < 1e-9);
  // Véhicule à vendre : sans taxes ; chrono en marche : pas encore dans le montant du jour
  assert.ok(Math.abs(chiffrerBon(bon({ vehiculeVenteId: "v" }), { taux, maintenant }).montant - jour / 1.14975) < 1e-9);
  const vif = chiffrerBon(bon({}, { entreesTemps: [heure, enMarche] }), { taux, maintenant });
  assert.ok(Math.abs(vif.jour - jour) < 1e-9);
  assert.deepEqual([vif.actifs, vif.qui], [["2026-11-29T17:30:00Z"], ["Sophie"]]);
  assert.deepEqual(tempsTache({}), { fait: 0, actifs: [], qui: [] });
});

test("bons : le compte va du sous-total au total, au cent près", () => {
  const t = { sousTotal: 100, escompte: null, tps: 5, tvq: 9.975, total: 114.975, estime: null, taxes: true, tauxTps: 5, tauxTvq: 9.975 };
  assert.deepEqual(compteBon(t, false), { sousTotal: 100, escompte: null, tps: 5, tvq: 9.975, total: 114.975, prevu: false });
  assert.equal(compteBon({ ...t, estime: 500 }, true).total, 114.975); // bon prêt : sa facture, pas la prévision
  for (const estime of [229.95, 500, 1234.57, 0.99]) {
    const c = compteBon({ ...t, estime }, false);
    assert.ok(c.prevu && Math.abs(c.sousTotal + c.tps + c.tvq - estime) < 1e-9, String(estime));
    assert.ok(Math.abs(c.tvq - c.sousTotal * 0.09975) < 0.02);
  }
  assert.deepEqual(compteBon({ ...t, estime: 300, taxes: false }, false), { sousTotal: 300, escompte: null, tps: 0, tvq: 0, total: 300, prevu: true }); // véhicule à vendre
});

test("bons : la phrase en tête de la fiche dit où en sont les travaux", () => {
  const maintenant = new Date("2026-11-29T18:00:00Z"); // dimanche, 13 h au Québec
  const dit = (b) => sansInsecables(phraseFicheBon({ qui: [], fait: 0, ...b }, maintenant));
  assert.equal(dit({ etat: "ATTENTE" }), "Pas encore commencé.");
  assert.equal(dit({ etat: "PLANIFIE", datePrevue: "2026-12-03T14:00:00Z" }), "Pas encore commencé. Prévu pour jeudi.");
  assert.equal(dit({ etat: "ATTENTE", datePrevue: "2026-11-28T14:00:00Z" }), "Pas encore commencé. Il était prévu pour hier.");
  assert.equal(dit({ etat: "TRAVAIL", qui: ["Marc"], depuis: "2026-11-29T17:25:00Z" }), "Marc y travaille depuis 0 h 35.");
  assert.equal(dit({ etat: "TRAVAIL", qui: ["Marc", "Ana"], depuis: "2026-11-29T17:25:00Z", datePrevue: "2026-12-22T14:00:00Z" }), "Marc et Ana y travaillent. Prévu pour le 22 déc.");
  assert.equal(dit({ etat: "COURS", fait: 1.5 }), "1 h 30 de travail inscrites, personne dessus en ce moment.");
  assert.match(dit({ etat: "PRET", pretLe: "2026-11-29T15:00:00Z" }), /^Travaux terminés .+\. Client pas encore avisé\.$/);
  assert.match(dit({ etat: "PRET", pretLe: "2026-11-29T15:00:00Z", avisLe: "2026-11-29T15:42:00Z" }), /Client avisé à 10 h 42\.$/);
  assert.doesNotMatch(dit({ etat: "PRET", pretLe: "2026-11-29T15:00:00Z", interne: true }), /avisé/);
  const facture = (plus) => ({ etat: "FACTURE", facture: { statut: "IMPAYEE", dateEmission: "2026-11-08T15:00:00Z", totalAvecTaxes: 100, montantPaye: 25, ...plus } });
  assert.equal(dit(facture()), "Facturé le 8 nov. Il reste 75,00 $ à encaisser."); // un seul point après « nov. »
  assert.equal(dit(facture({ statut: "PAYEE", montantPaye: 100, dateEmission: maintenant })), "Facturé aujourd'hui. La facture est payée.");
  assert.match(dit({ etat: "ATTENTE", comptoir: true }), /^Ajoute les pièces/);
  assert.deepEqual(["2026-11-29T20:00:00Z", "2026-11-30T14:00:00Z", "2026-12-05T14:00:00Z", "2026-12-06T14:00:00Z"].map((d) => sansInsecables(jourPrevu(d, maintenant))), ["aujourd'hui", "demain", "samedi", "le 6 déc."]);
});

test("bons : où en est une tâche, le détail du total et ce que le bon coûte", () => {
  const heure = { debut: "2026-11-29T13:00:00Z", fin: "2026-11-29T14:00:00Z", employe: { nom: "Marc", tauxHoraireEmploye: 30 } };
  const enMarche = { debut: "2026-11-29T17:30:00Z", fin: null };
  const etats = (bon) => [[], [heure], [heure, enMarche]].map((entreesTemps) => etatTache(bon, { entreesTemps }));
  assert.deepEqual(etats({ statut: "EN_COURS" }), ["FAIRE", "COMMENCE", "VIF"]);
  assert.deepEqual(etats({ statut: "EN_COURS", pretLe: "2026-11-29T15:00:00Z" }), ["FAIT", "FAIT", "VIF"]);
  assert.deepEqual(etats({ statut: "TERMINE" }), ["FAIT", "FAIT", "VIF"]);
  const tache = (plus) => ({ categorieRevenu: "MAIN_OEUVRE", pieces: [], entreesTemps: [], ...plus });
  const bon = { escomptePourcent: 10, problemes: [tache({ entreesTemps: [heure], pieces: [{ qte: 2, prix: 50, coutant: 20 }] }), tache({ categorieRevenu: "4050", facturePrixUnitaire: 125, factureQte: 1 })] };
  const d = detailTotalBon(bon, 100);
  assert.deepEqual([d.piecesInventaire, d.piecesFixes, d.heures, d.tauxHoraire, d.mainOeuvre, d.autres], [100, 0, 1, 100, 100, 125]);
  assert.ok(Math.abs(d.sousTotal - d.escompte - d.total) < 1e-9 && Math.abs(d.escompte - d.sousTotal * 0.1) < 1e-9);
  assert.equal(d.total, totalAvantTaxesBon(bon, 100));
  assert.equal(detailTotalBon({ ...bon, tauxHoraireOverride: 135 }, 100).mainOeuvre, 135); // le taux de ce bon seulement
  const c = coutsBon(bon, 45);
  assert.deepEqual([c.pieces, c.mainOeuvre, c.fixe], [40, 30, false]); // au vrai taux de l'employé
});

test("bons : la grille d'inspection s'écrit court sur son bouton", () => {
  const noms = { "Inspection complète": "Complète", "Inspection VR": "VR", "Inspection de l'auvent": "Auvent", "Inspection des freins": "Freins", "Inspection sommaire — Aspect maison": "Sommaire — Aspect maison", "Tournée du matin": "Tournée du matin", "Inspection": "Inspection" };
  for (const [titre, court] of Object.entries(noms)) assert.equal(nomCourtGrille(titre), court);
});

test("bons : la vignette du travail et le dessin du véhicule existent et disent vrai", () => {
  const dits = {
    "Remplacer plaquettes et disques avant": "frein", "Témoin de frein allumé": "diagnostic", "Changement d'huile": "huile", "Permutation des pneus d'hiver": "pneu", "Remplacer le silencieux arrière": "echappement",
    "Inspection avant achat": "inspection", "Alternateur à remplacer": "batterie", "Bruit bizarre": "cle", "Vérifier un bruit": "inspection", "Vérifier les freins": "frein",
  };
  for (const [texte, nom] of Object.entries(dits)) assert.equal(vignetteTravail(texte), nom, texte);
  const vr = { "Remplacer la toile de l'auvent": "auvent", "Climatiseur de toit ne refroidit plus": "clim", "Chauffe-eau au propane": "chauffe-eau", "Vérifier système au propane": "propane", "Hivernisation complète": "pompe", "Infiltration d'eau au toit": "scellant", "Changement d'huile": "huile" };
  for (const [texte, nom] of Object.entries(vr)) assert.equal(vignetteTravail(texte, true), nom, texte);
  assert.equal(vignetteTravail(["Bruit bizarre", "Vidange d'huile"]), "huile"); // le premier travail qui dit quelque chose
  assert.equal(vignetteTravail([]), "cle");
  for (const nom of ["pneu", "frein", "huile", "batterie", "suspension", "echappement", "essuie", "diagnostic", "inspection", "cle", "auvent", "clim", "propane", "chauffe-eau", "pompe", "scellant"]) assert.ok(existsSync(new URL(`../public${imageTravail(nom)}`, import.meta.url)), nom);
  const genre = (marque, modele, plus, options) => genreVehicule({ marque, modele, ...plus }, options);
  assert.deepEqual([genre("Toyota", "RAV4"), genre("Toyota", "Corolla"), genre("Toyota", "Corolla Cross"), genre("Ford", "F-150"), genre("Dodge", "Grand Caravan"), genre("Ford", "Transit"), genre("Mazda", "CX-5"), genre("Ram", "1500")],
    ["vus", "berline", "vus", "camionnette", "fourgonnette", "fourgon", "vus", "camionnette"]);
  assert.equal(genre("Jayco", "Redhawk 26XD", {}, { vr: true, typeConnu: "Classe C" }), "classec");
  assert.equal(genre("Jayco", "Eagle", { version: "Sellette (fifth wheel)" }, { vr: true }), "sellette");
  assert.equal(genre("Inconnue", "Xyz", {}, { vr: true }), "roulotte");
  assert.equal(genre("Inconnue", "Xyz"), "berline");
  assert.equal(genreVehicule(null), null);
  for (const nom of Object.keys(GENRES_VEHICULE)) assert.ok(existsSync(new URL(`../public${imageGenre(nom)}`, import.meta.url)), nom);
});

test("catalogue de VR : le modèle suivi de son plan, la marque écrite d'un trait", () => {
  assert.deepEqual([typeConnuVr("Forest River", "Forester 3011"), typeConnuVr("Jayco", "REDHAWK"), typeConnuVr("Keystone", "Montana 3121RL")], ["Classe C", "Classe C", "Sellette (fifth wheel)"]);
  assert.deepEqual([typeConnuVr("Subaru", "Forester"), typeConnuVr("Jayco", ""), typeConnuVr(null, null)], [null, null, null]);
  assert.deepEqual(separerMarque("Forest River Forester 3011"), { marque: "Forest River", modele: "Forester 3011" });
  assert.deepEqual(separerMarque("Honda Civic Touring"), { marque: "Honda", modele: "Civic Touring" });
  assert.deepEqual(separerMarque("RAV4"), { marque: "", modele: "RAV4" });
});

test("visuel d'une facture de fournisseur : le genre de dépense, puis les pièces", () => {
  const dit = (texte, options = {}) => vignetteDepense([texte], options);
  for (const [texte, nom] of Object.entries({
    "Hydro-Québec, électricité de novembre": "electricite", "Loyer de janvier": "loyer", "Internet et téléphone": "telecom",
    "Assurance responsabilité": "assurance", "Essence de la remorqueuse": "essence", "Transport et livraison": "colis",
    "Plaquettes et disques": "frein", "8 pneus d'hiver": "pneu", "Papeterie": "colis", "Honoraires comptables": "facture",
  })) assert.equal(dit(texte), nom, texte);
  assert.equal(dit("Pompe à essence Civic", { pieces: true }), "colis"); // pas l'essence de la pompe
  assert.equal(dit("Commande 118", { pieces: true }), "colis"); // des pièces reçues, sans plus de détail
  assert.equal(dit("Toile d'auvent", { vr: true }), "auvent");
  for (const nom of ["electricite", "loyer", "telecom", "assurance", "essence", "colis", "facture"]) assert.ok(existsSync(new URL(`../public${imageTravail(nom)}`, import.meta.url)), nom);
});

test("bons : une photo du modèle seulement quand le titre dit la même auto, avec son auteur", () => {
  const page = (title, plus = {}, meta = {}) => ({ title: `File:${title}.jpg`, index: 1, imageinfo: [{ width: 4000, height: 2600, thumburl: "https://upload.wikimedia.org/x.jpg", descriptionurl: "https://commons.wikimedia.org/wiki/File:x.jpg", extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, Artist: { value: "<a href='//x'>Jean &amp; fils</a>" }, ...meta }, ...plus }] });
  const rav4 = { annee: 2021, marque: "Toyota", modele: "RAV4" };
  assert.deepEqual(choisirPhotoModele([page("2021 Toyota RAV4 XLE, front right")], rav4), { src: "https://upload.wikimedia.org/x.jpg", page: "https://commons.wikimedia.org/wiki/File:x.jpg", auteur: "Jean & fils", licence: "CC BY-SA 4.0" });
  const non = (p, v = rav4, voisins) => assert.equal(choisirPhotoModele([p], v, voisins), null, p.title);
  non(page("2018 Toyota RAV4 LE")); // autre génération possible
  non(page("2021 Toyota Highlander"));
  non(page("2021 Toyota RAV4 rear right"));
  non(page("Toyota RAV4 2021"));
  non(page("2021 Toyota Corolla Cross LE"), { ...rav4, modele: "Corolla" }, ["Corolla Cross"]);
  non(page("2021 Toyota RAV4", {}, { LicenseShortName: { value: "CC BY-NC 2.0" } }));
  non(page("2021 Toyota RAV4", {}, { Artist: { value: "" } }));
  non(page("2021 Toyota RAV4", { thumburl: "https://ailleurs.example/x.jpg" }));
  non(page("2021 Toyota RAV4", { width: 900, height: 1600 }));
  non(page("2021 Toyota RAV4"), { marque: "Toyota", modele: "RAV4" }); // année inconnue
  assert.ok(choisirPhotoModele([page("2019-2022 Toyota RAV4 Hybrid")], rav4));
  // La bonne année et l'avant d'abord
  assert.match(choisirPhotoModele([page("2020 Toyota RAV4 front"), page("2021 Toyota RAV4", { descriptionurl: "https://commons.wikimedia.org/wiki/File:bonne.jpg" })], rav4).page, /bonne/);
  assert.deepEqual(anneesAChercher(rav4), [2021, 2020, 2022]);
  assert.deepEqual(anneesAChercher({ annee: 2021, marque: "Toyota" }), []);
  assert.equal(new URL(adresseRecherche({ marque: "Ford", modele: 'F-150 "XLT"' }, 2020)).searchParams.get("gsrsearch"), 'intitle:"2020 Ford F-150 XLT" filetype:bitmap');
});

test("bons : la colonne Facturé, jamais plus courte que les autres avant de replier", () => {
  assert.equal(nbFacturesMontrees([1, 1, 2], 34), 8); // une grosse semaine : huit au plus
  assert.equal(nbFacturesMontrees([1, 0, 1], 3), 3);
  assert.equal(nbFacturesMontrees([4, 15, 6], 3), 15); // autant que la plus fournie, plus loin que sept jours
  assert.equal(nbFacturesMontrees([0, 0, 0], 0), 0);
  // Ses cartes sont plus petites : il en faut d'autres pour descendre aussi bas
  assert.equal(nbCartesManquantes({ bas: 900, cible: 1200, pas: 130 }), 3);
  assert.equal(nbCartesManquantes({ bas: 1200, cible: 1200, pas: 130 }), 0);
  assert.equal(nbCartesManquantes({ bas: 1300, cible: 1200, pas: 130 }), 0);
  assert.equal(nbCartesManquantes({ bas: 0, cible: 1200, pas: 0 }), 0);
});

test("fournisseurs : l'image et le rayon de ce qu'il vend, d'après son nom, ses pièces ou ses factures", () => {
  const vend = (nom, plus = {}, vr) => { const { image, rayon } = vignetteFournisseur({ nom, ...plus }, vr); return [image, rayon]; };
  const p = (...lesNoms) => lesNoms.map((nom) => ({ nom, categorie: "Pièces" }));
  assert.deepEqual(vend("Pneus Laurentides"), ["pneu", "PNEUS"]);
  assert.deepEqual(vend("Lubrifiants Provencher"), ["liquide", "PRODUITS"]);
  assert.deepEqual(vend("Outillage Beaumont"), ["cle", "OUTILS"]);
  assert.equal(vend("Énergie du Nord")[1], "SERVICES");
  // Son nom ne dit rien : la plupart de ses pièces, sinon ses factures
  assert.deepEqual(vend("Distribution ABC", { pieces: p("Batterie 12 V", "Batterie 6 V", "Pneu 225/65R17") }), ["batterie", "PIECES"]);
  assert.equal(vend("Distribution ABC", { factures: [["Loyer de janvier"], ["Loyer de février"]] })[1], "SERVICES");
  assert.deepEqual(vend("Distribution ABC"), ["facture", "SERVICES"]);
  assert.deepEqual(vend("Distribution ABC", { factures: [["12345"]], vendPieces: true })[1], "PIECES");
  assert.deepEqual(vend("Auvents du Québec", {}, true), ["auvent", "PIECES"]);
});

test("bandeaux photo : l'image des Bons, de l'Inventaire, des Fournisseurs, des Clients, du Calendrier, de la Vue d'ensemble et de l'Horodateur suit la déclinaison VR", () => {
  assert.equal(imageDecor("bons", "large", 4), "/bandeaux/bons-large-4.webp");
  assert.equal(imageDecor("bons", "large", 4, true), "/bandeaux/bons-vr-large-4.webp");
  assert.equal(imageDecor("inventaire", "large", 3, true), "/bandeaux/inventaire-vr-large-3.webp");
  assert.equal(imageDecor("fournisseurs", "large", 2, true), "/bandeaux/fournisseurs-vr-large-2.webp");
  assert.equal(imageDecor("clients", "etroit", 2, true), "/bandeaux/clients-vr-etroit-2.webp");
  assert.equal(imageDecor("calendrier", "large", 4, true), "/bandeaux/calendrier-vr-large-4.webp");
  assert.equal(imageDecor("ensemble", "large", 0), "/bandeaux/ensemble-large-0.webp");
  assert.equal(imageDecor("ensemble", "etroit", 0, true), "/bandeaux/ensemble-vr-etroit-0.webp");
  assert.equal(imageDecor("horodateur", "large", 3, true), "/bandeaux/horodateur-vr-large-3.webp");
  // L'image étroite ne montre que des boîtes : la même partout. Sans Inventaire, la large aussi
  for (const decor of ["fournisseurs", "fournisseurs-boites"]) for (const vr of [false, true]) assert.equal(imageDecor(decor, "etroit", 1, vr), "/bandeaux/fournisseurs-etroit-1.webp");
  assert.equal(imageDecor("fournisseurs-boites", "large", 1, true), "/bandeaux/fournisseurs-boites-large-1.webp");
  for (const decor of ["factures", "soumissions", "payer"]) assert.equal(imageDecor(decor, "etroit", 1, true), imageDecor(decor, "etroit", 1));
});

test("bandeaux photo : une image par nombre de papiers, le texte couché sur les quatre coins du papier", () => {
  const point = (matrice, x, y) => {
    const m = matrice.match(/-?[\d.]+(?:e-?\d+)?/g).slice(1).map(Number); // sans le 3 de « matrix3d »
    const w = m[3] * x + m[7] * y + m[15];
    return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w];
  };
  for (const [decor, variantes] of Object.entries(DECORS)) {
    for (const [variante, d] of Object.entries(variantes)) {
      for (let n = 0; n <= (d.uneImage ? 0 : d.papiers.length); n += 1) {
        for (const vr of [false, true]) assert.ok(existsSync(new URL(`../public${imageDecor(decor, variante, n, vr)}`, import.meta.url)), imageDecor(decor, variante, n, vr));
      }
      if (d.pile) for (const metal of ["or", "argent"]) assert.ok(existsSync(new URL(`../public/bandeaux/compta-pieces-${metal}.webp`, import.meta.url)), metal);
      assert.ok(!d.noms || d.noms.length === d.papiers.length, `${decor} ${variante} : une étiquette par poche`);
      // L'horloge, sa carte et les étiquettes de l'Horodateur : à leur grandeur
      const poses = [d.cadran, d.carte, ...(d.noms || [])].filter(Array.isArray).map((coins) => { const { width: l, height: h } = surImage(coins); return { l, h, coins }; });
      const surfaces = [...d.papiers.map((coins) => ({ ...d.papier, coins })), d.ecran, d.calendrier, d.lcd, ...poses].filter(Boolean);
      for (const { l, h, coins } of surfaces) {
        const m = matriceVers(coins, l, h);
        [[0, 0], [l, 0], [l, h], [0, h]].forEach(([x, y], i) => {
          const [px, py] = point(m, x, y);
          assert.ok(Math.hypot(px - coins[i][0], py - coins[i][1]) < 0.5, `${decor} ${variante} : ${m}`);
          assert.ok(px > 0 && px < TAILLES_DECOR[variante].l);
        });
      }
    }
  }
});

// ---------- Horodateur (lib/horodateurVisuel.js) ----------
{
  const { carteHorloge, cartesRatelier, chronoLisible, chronosEnMarche, dureeChrono, equipeEnCe, etatQuartMoi, etatTravail, filJournee, ligneHorloge, listeTravaux, phraseGerant, phraseMecanicien, prevuDuBon, sansRetard, tempsTravail, textePrevu, texteReste } = await import("../lib/horodateurVisuel.js");
  const t = (x) => (typeof x === "string" ? x.replace(/[\u00a0\u202f]/g, " ") : x);
  const JOUR = "2027-01-12", MAINTENANT = new Date("2027-01-12T15:20:00Z"), temps = { charge: MAINTENANT, maintenant: MAINTENANT }; // mardi, 10 h 20 au Québec
  const a = (hhmm, jour = JOUR) => new Date(`${jour}T${hhmm}:00-05:00`).toISOString();
  const chrono = (id, nom, debut) => ({ id: `${id}-${debut}`, employeId: id, nom, debut });
  const tache = (id, nom, plus) => ({ id, nom, vignette: "freins", prevu: null, fait: 0, mien: 0, actifs: [], photos: 0, inspection: null, ...plus });
  const bon = (numero, court, taches, plus) => ({ id: `b${numero}`, numero: String(numero), client: "Client", vehicule: `2019 ${court}`, court, datePrevue: null, creeLe: a("08:00", "2027-01-05"), pretLe: null, avenir: false, pour: null, taches, pieces: [], ...plus });
  const segment = (genre, debut, fin, plus) => ({ genre, id: `${genre}${debut}`, debut: a(debut), fin: fin && a(fin), ...plus });
  const personne = (id, nom, plus) => ({ id, nom, role: "MECANICIEN", nomRole: "Mécanicien", journee: [], prevus: [], jours: {}, ...plus });

  test("Horodateur : le temps d'un travail, chronos en marche compris ; de trop à partir d'une minute", () => {
    const freins = tache("t1", "Freins avant", { prevu: 2, fait: 0.5, actifs: [chrono("m", "Marc Dufour", a("09:20"))] }), x = tempsTravail(freins, MAINTENANT);
    assert.deepEqual([x.fait, x.reste, x.trop, x.part], [1.5, 0.5, false, 75]);
    assert.equal(t(texteReste(x)), "Reste 30 min");
    assert.equal(t(texteReste(tempsTravail({ ...freins, prevu: 1 }, MAINTENANT))), "30 min de trop");
    assert.deepEqual([tempsTravail({ ...freins, prevu: 1.5 }, MAINTENANT)].map((y) => [texteReste(y), y.trop]), [["Temps écoulé", false]]);
    assert.equal(texteReste(tempsTravail({ ...freins, prevu: null }, MAINTENANT)), "");
    assert.equal(t(texteReste(tempsTravail({ ...freins, prevu: 3 }, new Date(+MAINTENANT + 2000)))), "Reste 1 h 30"); // la minute entamée compte
    // Deux personnes sur le même travail : leurs temps s'additionnent
    assert.equal(tempsTravail({ ...freins, actifs: [...freins.actifs, chrono("l", "Luc", a("10:05"))] }, MAINTENANT).fait, 1.75);
    assert.deepEqual([0.005, 0.5, 59.99 / 60, 1.4167, 26].map((h) => t(dureeChrono(h))), ["0 min", "30 min", "59 min", "1 h 25", "26 h"]);
    assert.deepEqual([0, 0.58667, 26.5].map(chronoLisible), ["0:00:00", "0:35:12", "26:30:00"]);
    assert.deepEqual([1 / 60, 0.75, 1, 1.5, 2, null].map((h) => t(textePrevu(h))), ["1 min prévue", "45 min prévues", "1 h prévue", "1 h 30 prévue", "2 h prévues", ""]);
    assert.equal(prevuDuBon(bon(1, "Kona", [freins, tache("t2", "Pneus", { prevu: 0.5 })])), 2.5);
    assert.equal(prevuDuBon(bon(1, "Kona", [freins, tache("t2", "Pneus")])), null); // un travail sans temps connu
    assert.equal(prevuDuBon(bon(1, "Kona", [])), null);
  });

  test("Horodateur : un mécanicien ne reçoit pas de quoi dire qu'un autre est en retard", () => {
    const autre = tache("t1", "Courroie", { prevu: 1, fait: 2, actifs: [chrono("l", "Luc", a("08:20"))] });
    assert.deepEqual([sansRetard(autre, "m")].map((x) => [x.prevu, x.fait, x.actifs.length]), [[null, 0, 1]]);
    assert.equal(sansRetard(autre, "l"), autre); // le sien : tout
    const arrete = tache("t2", "Pneus", { prevu: 1, fait: 1.5, mien: 0.5 });
    assert.deepEqual([sansRetard(arrete, "m")].map((x) => [x.prevu, x.fait]), [[null, 1.5]]);
    assert.equal(sansRetard({ ...arrete, mien: 1.5 }, "m").prevu, 1); // lui seul y a travaillé
    assert.equal(sansRetard({ ...arrete, prevu: 2 }, "m").prevu, 2); // pas de retard : rien à cacher
  });

  const marc = personne("m", "Marc Dufour", { journee: [segment("poste", "07:52", null), segment("bon", "08:06", "09:30", { bon: { id: "b1191" }, tacheId: "t5", travail: "Vidange d'huile", vehicule: "Ford Escape" }), segment("pause", "09:30", "09:45"), segment("bon", "09:45", null, { bon: { id: "b1194" }, tacheId: "t1", travail: "Freins avant", vehicule: "Honda Civic" })], jours: { [JOUR]: { h: 2.2, b: 2, vif: true } }, prevus: [{ id: "r1", bonId: null, debut: a("13:00"), duree: 1, travail: "Vidange d'huile", vehicule: "Hyundai Kona" }] });
  const kevin = personne("k", "Kevin Côté", { journee: [segment("poste", "07:59", null)] }), sara = personne("s", "Sara Nguyen", { journee: [segment("poste", "08:00", null), segment("bon", "08:10", "10:05", { bon: { id: "b1191" } }), segment("pause", "10:10", null, { diner: false })] });
  const luc = personne("l", "Luc Bergeron", { journee: [segment("poste", "08:05", null), segment("bon", "08:10", "09:40", { bon: { id: "b1" } })] }), emile = personne("e", "Émile Gagnon", { prevus: [{ id: "r2", debut: a("17:00"), duree: 1, travail: "Pneus d'hiver", vehicule: "" }] });
  const julie = personne("j", "Julie Caron", { role: "SECRETAIRE", nomRole: "Secrétaire", journee: [segment("poste", "07:45", null)] }), dave = personne("d", "Dave Morin", { journee: [segment("poste", "06:00", "10:00")], jours: { [JOUR]: { h: 4, b: 3 } } });
  const freins = tache("t1", "Freins avant", { prevu: 2, actifs: [chrono("m", "Marc Dufour", a("09:45"))] }), diagnostic = tache("t2", "Diagnostic moteur", { prevu: 1.5, actifs: [chrono("k", "Kevin Côté", a("08:20"))] });
  const bons = [
    bon(1194, "Honda Civic", [freins, tache("t3", "Liquide de frein")]), bon(1193, "Grand Caravan", [diagnostic]),
    bon(1191, "Ford Escape", [tache("t5", "Vidange d'huile", { fait: 1.4, prevu: 1.5 })]), bon(1207, "Subaru Outback", [tache("t6", "Bras de suspension", { prevu: 1.5 })], { creeLe: a("08:00", "2027-01-08") }),
    bon(1204, "Nissan Rogue", [tache("t7", "Pneus d'hiver")], { creeLe: a("08:00", "2027-01-04") }), bon(1208, "Hyundai Kona", [tache("t8", "Batterie", { prevu: 0.5 })], { pour: { employeId: "m", nom: "Marc Dufour", debut: a("14:30"), duree: 1 } }),
    bon(1305, "Sprinter", [tache("t9", "Suspension", { fait: 2 })], { pretLe: a("09:00") }), bon(1310, "Ram 1500", [tache("t10", "Alignement")], { avenir: true, datePrevue: a("09:00", "2027-01-13") }),
    bon(1311, "Silverado", [tache("t11", "Alignement")], { avenir: true, datePrevue: a("09:00", "2027-01-20") }),
  ];
  const internes = [{ id: "i1", nom: "Ménage", actifs: [] }], chronos = chronosEnMarche({ bons, internes }, MAINTENANT);

  test("Horodateur : les travaux dans l'ordre où les prendre", () => {
    const noms = (l) => l.map((x) => x.bon.court), x = listeTravaux(bons, marc, JOUR);
    assert.deepEqual(noms(x.miens), ["Honda Civic"]);
    assert.equal(x.reprendre, null); // un chrono est en marche
    assert.deepEqual([noms(x.prevus), x.attendus.map((p) => p.vehicule)], [["Hyundai Kona"], ["Hyundai Kona"]]);
    assert.deepEqual([noms(x.continuer), noms(x.commencer), noms(x.autres), noms(x.prets)], [["Ford Escape"], ["Nissan Rogue", "Subaru Outback"], ["Grand Caravan"], ["Sprinter"]]);
    assert.deepEqual(x.avenir.map((j) => [j.libelle, noms(j.lignes)]), [["Demain", ["Ram 1500"]], ["Mercredi 20 janvier", ["Silverado"]]]);
    // Son chrono arrêté : son dernier travail d'abord ; pas s'il est prêt, ni si un autre l'a repris
    const apres = { ...marc, journee: marc.journee.slice(0, 3) }, arretes = bons.map((b) => (b.id === "b1194" ? { ...b, taches: b.taches.map((y) => ({ ...y, actifs: [] })) } : b));
    const y = listeTravaux(arretes, apres, JOUR);
    assert.deepEqual([y.reprendre.bon.court, y.reprendre.tache.nom, noms(y.continuer)], ["Ford Escape", "Vidange d'huile", []]);
    assert.equal(listeTravaux(arretes.map((b) => (b.id === "b1191" ? { ...b, pretLe: a("09:35") } : b)), apres, JOUR).reprendre, null);
    // Le bon réservé à un autre reste offert, avec son nom ; le développeur n'a ni prévu, ni repris
    assert.deepEqual(noms(listeTravaux(bons, kevin, JOUR).commencer), ["Nissan Rogue", "Hyundai Kona", "Subaru Outback"]);
    const z = listeTravaux(bons, null, JOUR);
    assert.deepEqual([z.miens, z.prevus, z.attendus, z.reprendre, z.autres.length], [[], [], [], null, 2]);
    assert.deepEqual(bons.map((b) => etatTravail(b, b.taches[0], MAINTENANT)), ["MARCHE", "TROP", "COMMENCE", "FAIRE", "FAIRE", "PREVU", "PRET", "PREVU", "PREVU"]);
  });

  test("Horodateur : le râtelier — les retards d'abord pour le gérant, la sienne pour un mécanicien", () => {
    const vu = (l) => l.map((c) => [c.prenom, t(c.bande), t(dureeChrono(c.ecoule)), c.ton, t(c.pied), c.part === null]);
    assert.deepEqual(vu(cartesRatelier(chronos, { moiId: null, gerant: true, maintenant: MAINTENANT })), [["Kevin", "30 min de trop", "2 h", "trop", "sur 1 h 30 prévue", false], ["Marc", "Reste 1 h 25", "35 min", "", "sur 2 h prévues", false]]);
    assert.deepEqual(vu(cartesRatelier(chronos, { moiId: "m", gerant: false, maintenant: MAINTENANT })), [["Marc", "Ton chrono", "35 min", "moi", "sur 2 h prévues", false], ["Kevin", "Depuis 8 h 20", "2 h", "", "Grand Caravan", true]]);
    // Une tâche interne passe après les bons ; un temps déjà fait compte sur le temps prévu
    const avec = chronosEnMarche({ bons: [bon(1, "Kona", [tache("t", "Freins", { prevu: 4, fait: 2, actifs: [chrono("l", "Luc Roy", a("09:20"))] })])], internes: [{ id: "i1", nom: "Ménage", actifs: [chrono("s", "Sara Nguyen", a("08:20"))] }] }, MAINTENANT);
    assert.deepEqual(vu(cartesRatelier(avec, { moiId: null, gerant: true, maintenant: MAINTENANT })), [["Luc", "Reste 1 h", "1 h", "", "3 h sur 4 h", false], ["Sara", "Depuis 8 h 20", "2 h", "", "Sans bon", true]]);
  });

  test("Horodateur : où en est chacun ; le bureau n'est pas « sans chrono »", () => {
    const { groupes, absents } = equipeEnCe([marc, kevin, sara, luc, emile, julie, dave, personne("p", "Paul Roy")], chronos, { quarts: true, aujourdhui: JOUR, temps });
    assert.deepEqual(groupes.map((g) => [g.cle, g.membres.map((m) => [m.e.nom, t(m.fait.titre), t(m.fait.sous), t(m.droite)])]), [
      ["TROP", [["Kevin Côté", "Diagnostic moteur", "Grand Caravan", ""]]], ["BON", [["Marc Dufour", "Freins avant", "Honda Civic", ""]]],
      ["SANS", [["Luc Bergeron", "Aucun chrono", "Depuis 9 h 40", "40 min sans chrono"], ["Sara Nguyen", "En pause", "Depuis 10 h 10", "10 min de pause"]]],
      ["BUREAU", [["Julie Caron", "Au poste", "Secrétaire", ""]]], ["ATTENDU", [["Émile Gagnon", "Attendu", "Un travail prévu à 17 h", ""]]], ["FINI", [["Dave Morin", "Journée finie", "Sortie à 10 h", "4 h aujourd'hui"]]],
    ]);
    assert.deepEqual(absents.map((e) => e.nom), ["Paul Roy"]);
    const travaux = listeTravaux(bons, null, JOUR);
    assert.equal(t(phraseGerant({ groupes, travaux })), "Kevin et Marc sont sur un bon et Sara est en pause. Kevin dépasse de 30 min sur Grand Caravan.");
    assert.equal(phraseGerant({ groupes: [], travaux }), "Personne n'est sur un bon en ce moment. 4 bons attendent quelqu'un.");
  });

  test("Horodateur : la carte dans l'horloge et la phrase, selon son quart", () => {
    const la = { travail: { debut: a("07:52") }, coupure: null }, pause = { ...la, coupure: { type: "PAUSE", debut: a("10:10") } }, dehors = { travail: null, coupure: null };
    assert.deepEqual([la, pause, dehors, null].map(etatQuartMoi), ["LA", "COUPURE", "DEHORS", "SANS"]);
    const carte = (moi, quart) => carteHorloge(moi, quart, { aujourdhui: JOUR, temps }).map(t);
    assert.deepEqual(carte(marc, la), ["Arrivée", "7 h 52", "Travail 2 h 12"]);
    assert.deepEqual(carte(marc, pause), ["Pause depuis", "10 h 10", "Travail 2 h 12"]);
    assert.deepEqual(carte(personne("x", "Neuf"), dehors), ["Arrivée", "—", "à pointer"]);
    assert.deepEqual(carte(dave, dehors), ["Départ", "10 h", "Travail 4 h"]);
    assert.deepEqual(carte(dave, null), ["Aujourd'hui", "4 h", "de travail"]);
    assert.deepEqual(carte(null, null), ["Aujourd'hui", "10 h 20", ""]);
    assert.deepEqual(carte(personne("x", "Neuf"), null), ["Aujourd'hui", "10 h 20", ""]);
    const ligne = (...x) => ligneHorloge(carte(...x)); // au téléphone
    assert.deepEqual([ligne(marc, la), ligne(marc, pause), ligne(personne("x", "Neuf"), dehors), ligne(dave, dehors), ligne(dave, null)], ["Arrivée 7 h 52, travail 2 h 12", "Pause depuis 10 h 10, travail 2 h 12", "Arrivée à pointer", "Départ 10 h, travail 4 h", "Aujourd'hui 4 h de travail"]);
    const dit = (moi, quart, lesBons = bons) => t(phraseMecanicien({ moi, quart, chronos: chronosEnMarche({ bons: lesBons, internes }, MAINTENANT), travaux: listeTravaux(lesBons, moi, JOUR), aujourdhui: JOUR, temps }));
    assert.equal(dit(marc, la), "Freins avant, Honda Civic : il te reste 1 h 25. Ensuite, Hyundai Kona à 13 h.");
    assert.equal(dit(kevin, la), "Diagnostic moteur, Grand Caravan : 30 min de plus que prévu.");
    assert.equal(dit(sara, pause), "Bonne pause. Au retour : Vidange d'huile, Ford Escape.");
    assert.equal(dit(personne("x", "Neuf"), dehors), "Pointe ton arrivée pour commencer ta journée. 4 bons attendent quelqu'un.");
    assert.equal(dit(dave, dehors), "Ta journée est finie : 4 h de travail.");
    assert.equal(dit(emile, la, []), "Tu n'as aucun chrono en marche. Prochain travail : Pneus d'hiver à 17 h.");
  });

  test("Horodateur : les tâches internes en tête de « À faire » ; au téléphone, la place va aux travaux, pas à l'image", () => {
    const lire = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8"), vue = lire("mecanicien/VuesHorodateur.js"), corps = vue.slice(vue.indexOf("if (rien)"));
    const places = ['nom="Tâches internes"', 'nom="En ce moment"', 'nom="Prévu pour toi"', 'nom="À commencer"'].map((x) => corps.indexOf(x));
    assert.ok(places.every((p, i) => p > 0 && (!i || p > places[i - 1])));
    assert.match(lire("globals.css"), /@media \(max-width: 699\.9px\)[^{]*\{\s*\.bandeau-photo\.hor-mur \.decor[^{]*\{ display: none; \}/);
  });

  test("Horodateur : le numéro du bon et son client d'abord, puis le travail ; étroit, sans la photo", () => {
    assert.deepEqual(chronosEnMarche({ bons: [{ ...bons[0], client: "Annie Roy" }], internes }, MAINTENANT).map((c) => [c.numero, c.client, c.travail]), [["1194", "Annie Roy", "Freins avant"]]);
    const lire = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), "utf8"), vue = lire("mecanicien/VuesHorodateur.js");
    assert.match(vue, /<NoBon \{\.\.\.bon\} \/>\{tache && <b>\{tache\.nom\}/);
    assert.match(vue, /<NoBon \{\.\.\.chrono\} \/>\}<b>\{fait\.titre\}/);
    assert.match(lire("globals.css"), /@container \(max-width: 619\.9px\) \{[^\n]*\n\s*\.hor-rang > \.im[^{]*\{ display: none; \}/);
  });

  test("Horodateur : sa journée, dans l'ordre", () => {
    assert.deepEqual(filJournee(marc, MAINTENANT).map((x) => [t(x.heure), x.titre, t(x.sous), x.heures === null ? null : t(dureeChrono(x.heures)), !!x.vif]), [
      ["7 h 52", "Arrivée", "", null, false], ["8 h 06", "Vidange d'huile", "Ford Escape", "1 h 24", false], ["9 h 30", "Pause", "Retour à 9 h 45", "15 min", false], ["9 h 45", "Freins avant", "Honda Civic", "35 min", true], ["13 h", "Vidange d'huile", "Hyundai Kona", "1 h", false],
    ]);
    // Arrivé et au travail à la même minute : l'arrivée d'abord ; le départ, en dernier
    const court = personne("x", "Neuf", { journee: [segment("bon", "08:00", "09:00"), segment("poste", "08:00", "09:00")] });
    assert.deepEqual(filJournee(court, MAINTENANT).map((x) => x.titre), ["Arrivée", "Travail sur un bon", "Départ"]);
  });
}

test("l'œil : chaque montant d'une phrase est trouvé, rien d'autre", async () => {
  const { cacherMontants, couperMontants } = await import("../lib/montantsCaches.js"), { argent } = await import("../lib/format.js");
  const phrase = `2 bons prêts à facturer : Roy et Côté, ${argent(12304.36)} · il manquerait ${argent(-850, 0)}, soit 4,3\u00a0k$. 3 jours, 24 %.`;
  assert.equal(cacherMontants(phrase).replace(/\u00a0/g, " "), "2 bons prêts à facturer : Roy et Côté, ••• $ · il manquerait ••• $, soit ••• $. 3 jours, 24 %.");
  assert.deepEqual(couperMontants(phrase).filter((x, i) => i % 2), [argent(12304.36), argent(-850, 0), "4,3\u00a0k$"]);
  assert.equal(couperMontants(phrase).join(""), phrase); assert.equal(cacherMontants("Aucune"), "Aucune");
});

// ---------- Vue d'ensemble (lib/ensembleVisuel.js) ----------
{
  const { moisDemande, dernierMontre, decalerMois, seuilRentabilite, seuilDuMois, rythmeDuMois, calculerSanteFinanciere, niveauScore, niveauReserve, mesuresSante, echelleCadran, echelleBanque, echelleBenefice, argentCourt, echelleGraphique, milliers, surCent, visuelPoste, noteRevenus,
    noteBenefice, facturesEnRetard, aPayerBientot, totalSoldes, dansPeu, echeanceLisible, paieSuivante, avisDuJour, chronoLong, bonsAuTravail, travauxEnCours, resumeTravaux, phraseEnsemble, TONS, VOYANTS, voyantsDuBord, poinconsActifs } = await import("../lib/ensembleVisuel.js");
  const t = (x) => (typeof x === "string" ? x.replace(/[\u00a0\u202f]/g, " ") : x);
  const JOUR = "2027-01-12", MAINTENANT = new Date("2027-01-12T15:20:00Z"); // mardi, 10 h 20 au Québec
  const ilYA = (n) => new Date(MAINTENANT.getTime() - n * 86400000).toISOString();
  const mois = (cle, r, d, { fixes = d, variables = 0, courant = false } = {}) => ({ cle, annee: Number(cle.slice(0, 4)), mois: Number(cle.slice(5)), courant, totalRevenus: r, totalDepenses: d, totalChargesFixes: fixes, totalChargesVariables: variables });
  const facture = (nom, jours, total, plus) => ({ id: nom, statut: "IMPAYEE", dateEmission: ilYA(jours), totalAvecTaxes: total, montantPaye: 0, bon: { client: { nom } }, ...plus });
  const depense = (nom, jours, montant) => ({ id: nom, statut: "IMPAYEE", dateFacture: ilYA(40), dateEcheance: ilYA(-jours), montant, fournisseur: { nom } });

  test("Vue d'ensemble : le mois de l'adresse, jamais dans le futur ; au-delà de douze mois, la fenêtre recule", () => {
    assert.equal(moisDemande("2026", "9", "2027-01"), "2026-09");
    assert.equal(moisDemande("2030", "5", "2027-01"), "2027-01");
    for (const [a, m] of [[null, null], ["abc", "3"], ["2026", "13"], ["2026", "0"], ["1900", "1"], ["2026", "1.5"]]) assert.equal(moisDemande(a, m, "2027-01"), null);
    assert.equal(decalerMois("2027-01", -1), "2026-12");
    assert.equal(decalerMois("2026-12", 1), "2027-01");
    assert.equal(dernierMontre(null, "2027-01"), "2027-01");
    assert.equal(dernierMontre("2026-02", "2027-01"), "2027-01"); // le plus vieux des douze montrés
    assert.equal(dernierMontre("2026-01", "2027-01"), "2026-01");
  });

  test("Vue d'ensemble : seuil de rentabilité — frais fixes sur ce qui reste après les variables ; estimé pour le mois en cours", () => {
    assert.equal(seuilRentabilite({ totalRevenus: 20000, totalChargesFixes: 9000, totalChargesVariables: 5000 }), 12000);
    assert.equal(seuilRentabilite({ totalRevenus: 0, totalChargesFixes: 9000, totalChargesVariables: 0 }), null);
    assert.equal(seuilRentabilite({ totalRevenus: 1000, totalChargesFixes: 9000, totalChargesVariables: 1000 }), null);
    assert.equal(seuilRentabilite({ totalRevenus: 1000, totalChargesFixes: 0, totalChargesVariables: 100 }), null);
    const passes = [10000, 12000, 14000].map((f, i) => mois(`2026-1${i}`, 40000, f + 10000, { fixes: f, variables: 10000 }));
    const courant = mois("2027-01", 10000, 4500, { fixes: 2000, variables: 2500, courant: true });
    // 12 000 $ de frais fixes en moyenne, 25 % de variables : 16 000 $
    assert.deepEqual(seuilDuMois([...passes, courant], 3), { montant: 16000, estime: true });
    // Ses frais fixes dépassent déjà la moyenne : les siens comptent
    assert.equal(seuilDuMois([...passes, { ...courant, totalChargesFixes: 15000 }], 3).montant, 20000);
    // Un mois fini, ou sans historique : ses vrais chiffres
    assert.deepEqual(seuilDuMois([...passes, courant], 1), { montant: 16000, estime: false });
    assert.equal(seuilDuMois([mois("2026-12", 0, 0), courant], 1).estime, false);
  });

  test("Vue d'ensemble : à ce rythme, le mois couvre ses frais vers le…", () => {
    const r = (revenus, seuil, aujourdhui = JOUR) => rythmeDuMois({ revenus, seuil, aujourdhui });
    assert.deepEqual(r(12000, 18000), { etat: "VERS", jour: 18 });
    assert.deepEqual(r(18000, 18000), { etat: "ATTEINT" });
    const manque = r(6000, 18000); // 500 $ par jour, 31 jours
    assert.equal(manque.etat, "MANQUE"); assert.equal(Math.round(manque.montant), 2500);
    assert.equal(r(5000, 18000, "2027-01-02"), null); // trop tôt
    assert.equal(r(0, 18000), null);
    assert.equal(r(5000, null), null);
    assert.equal(r(17999, 18000).jour, 13); // pas encore couvert aujourd'hui : demain
    assert.equal(Math.round(r(14000, 28100, "2027-02-14").montant), 100); // février n'a que 28 jours
  });

  test("Vue d'ensemble : santé financière sur 100, et ses cinq mesures avec leur mot", () => {
    const historique = Array.from({ length: 12 }, () => ({ revenus: 10000, depenses: 7500 }));
    const forte = calculerSanteFinanciere({ historique, soldeBancaire: 22500, clientsARecevoir: 0, fournisseursAPayer: 0 });
    assert.deepEqual([forte.score, forte.label, forte.moisReserve, forte.depenseMensuelle, forte.margePct], [100, "Excellente", 3, 7500, 25]);
    const vide = calculerSanteFinanciere({ historique: [], soldeBancaire: 0, clientsARecevoir: 0, fournisseursAPayer: 0 });
    assert.ok(vide.aucuneDonnee && vide.moisReserve === null);
    const faible = calculerSanteFinanciere({ historique: [{ revenus: 5000, depenses: 6000 }], soldeBancaire: -1000, clientsARecevoir: 0, fournisseursAPayer: 4000 });
    assert.deepEqual([faible.score, faible.label], [0, "À améliorer"]);
    assert.deepEqual([80, 60, 59, 40, 39].map(niveauScore), ["bon", "bon", "moyen", "moyen", "danger"]);
    assert.deepEqual([null, 3, 1, 0.9].map(niveauReserve), [null, "bon", "moyen", "danger"]);
    const mesures = mesuresSante({ sante: forte, retards: { n: 2, total: 1240 }, aRecevoir: 6480, bientot: { n: 1, total: 500 }, aPayer: 500 });
    assert.deepEqual(mesures.map((m) => [m.cle, t(m.dit), t(m.etat), m.niveau]), [
      ["marge", "25,0 %", "bonne", "bon"], ["reserve", "3,0 mois", "confortable", "bon"], ["retards", "1 240 $", "2 factures", "danger"], ["bientot", "500 $", "1 facture", "moyen"], ["dettes", "0 %", "basses", "bon"],
    ]);
    for (const m of [...mesures, ...mesuresSante({ sante: vide, retards: { n: 0, total: 0 }, aRecevoir: 0, bientot: { n: 0, total: 0 }, aPayer: 0 })]) assert.ok(m.part >= 0 && m.part <= 100 && m.etat, m.cle);
  });

  test("Vue d'ensemble : échelles rondes, l'aiguille et les barres n'en sortent jamais", () => {
    for (const [revenus, seuil] of [[0, null], [18240, 27059], [46280, 28438], [3, 900], [980000, 1200000], [90000000, 0]]) {
      const { pas, max } = echelleCadran(revenus, seuil);
      assert.ok(max >= revenus && max >= (seuil || 0) && max / pas <= 5 + 1e-9, `${revenus} ${seuil}`);
    }
    for (const [banque, depense] of [[22500, 7500], [-1200, 7500], [980000, 1000], [0, null]]) { const { pas, max } = echelleBanque(banque, depense); assert.ok(max >= banque && max >= (depense || 0) * 3 && max / pas <= 5 + 1e-9, `${banque} ${depense}`); }
    for (const v of [0, 850, -4310, 98000]) { const { pas, max } = echelleBenefice(v); assert.ok(max >= Math.abs(v) && max / pas <= 2 + 1e-9, String(v)); }
    assert.deepEqual([0, 850, -4310, 9960, 12400, 1250000].map((v) => t(argentCourt(v))), ["0 $", "850 $", "4,3 k$", "10 k$", "12 k$", "1,3 M$"]);
    assert.deepEqual(echelleCadran(18240, 27059), { pas: 10000, max: 40000 });
    assert.deepEqual(echelleGraphique([mois("2026-11", 46280, 32810)]), { pas: 10000, max: 50000 });
    assert.deepEqual(echelleGraphique([mois("2026-11", 0, 0)]), { pas: 500, max: 2000 });
    assert.equal(milliers(18240), "18,2"); assert.equal(milliers(20000, 0), "20");
  });

  test("Vue d'ensemble : sur chaque 100 $, les parts arrivent juste à 100 ; un mois en perte le dit", () => {
    const poste = (numero, montant, typeCharge = "FIXE") => ({ numero, montant, typeCharge });
    const depenses = [poste("5000", 4815, "VARIABLE"), poste("5200", 4860), poste("5210", 690), poste("5230", 2400), poste("5220", 1165)];
    const { parts, manque } = surCent({ depenses, totalRevenus: 18240, totalDepenses: 13930 });
    assert.deepEqual(parts.map((p) => [p.cle, p.montant, p.cent]), [["pieces", 4815, 26], ["paie", 5550, 30], ["frais", 3565, 20], ["reste", 4310, 24]]);
    assert.equal(parts.reduce((s, p) => s + p.cent, 0), 100); assert.equal(manque, 0);
    const perte = surCent({ depenses: [poste("5230", 1500)], totalRevenus: 1000, totalDepenses: 1500 });
    assert.deepEqual([perte.parts.map((p) => p.cle), perte.manque], [["frais"], 50]);
    assert.equal(surCent({ depenses, totalRevenus: 0, totalDepenses: 10 }), null);
    for (let i = 1; i < 60; i += 1) { // tous les arrondis
      const d = [poste("5000", i * 7.3, "VARIABLE"), poste("5200", i * 3.1), poste("5230", i * 2.7)], total = d.reduce((s, p) => s + p.montant, 0);
      assert.equal(surCent({ depenses: d, totalRevenus: 1000, totalDepenses: total }).parts.reduce((s, p) => s + p.cent, 0), 100, `${i}`);
    }
    for (const numero of ["4000", "4050", "5230", "5815", "9999"]) for (const type of ["REVENU", "DEPENSE"]) { const v = visuelPoste({ numero, nom: "Poste maison", type }); assert.ok(v.icone || existsSync(new URL(`../public${imageTravail(v.image)}`, import.meta.url)), numero); }
  });

  test("Vue d'ensemble : sous les cartes, le mois comparé à pareille date ou au mois d'avant", () => {
    const liste = [mois("2026-10", 41730, 30240), mois("2026-11", 46280, 32810), mois("2026-12", 0, 100), mois("2027-01", 18240, 13930, { courant: true })];
    assert.equal(t(noteRevenus(liste, 3, { revenus: 16905 })), "+8 % à pareille date");
    assert.equal(t(noteRevenus(liste, 3, { revenus: 0 })), "aucun à pareille date");
    assert.equal(t(noteRevenus(liste, 1)), "+11 % sur octobre");
    assert.equal(t(noteRevenus(liste, 2)), "−100 % sur novembre");
    assert.equal(noteRevenus([mois("2026-01", 0, 0), mois("2026-02", 0, 0)], 1), "rien ce mois-là");
    assert.equal(t(noteBenefice(liste[3])), "24 % des revenus");
    assert.equal(noteBenefice(liste[2]), "un mois en perte");
  });

  test("Vue d'ensemble : les poinçons actifs prennent la place des pièces (profil)", () => {
    assert.deepEqual(voyantsDuBord(false), VOYANTS);
    assert.deepEqual(voyantsDuBord(true).map((v) => v.id), VOYANTS.map((v) => (v.id === "pieces" ? "actifs" : v.id)));
    assert.equal(poinconsActifs([]), null);
    const deux = poinconsActifs([{ employeId: "a" }, { employeId: "b" }, { employeId: "a" }]);
    assert.deepEqual([deux.n, t(deux.titre)], [2, "2 employés au chrono"]);
    assert.ok(TONS[deux.ton]);
  });

  test("Vue d'ensemble : la liste du jour — l'urgent d'abord, rien quand tout va", () => {
    assert.deepEqual(avisDuJour({}, { aujourdhui: JOUR, maintenant: MAINTENANT }), []);
    const factures = [facture("Annie Ouellet", 33, 427.75), facture("Robert Lemieux", 47, 900, { montantPaye: 87.6 }), facture("Simon Caron", 12, 2000)];
    assert.deepEqual(facturesEnRetard(factures, MAINTENANT).map((f) => f.id), ["Robert Lemieux", "Annie Ouellet"]);
    assert.equal(totalSoldes(factures), 3240.15);
    const payer = [depense("Hydro-Québec", -21, 504.28), depense("Pneus Laurentides", 3, 1137.1), depense("Loyer", 20, 3000)];
    assert.equal(aPayerBientot(payer, MAINTENANT).length, 2);
    const rdv = { nom: "Julie Lapointe", date: new Date(MAINTENANT.getTime() - 25 * 60000).toISOString(), duree: 60 };
    const avis = avisDuJour({
      factures, payer, rdvs: [rdv], prets: [{ vehicule: "2020 Ram 1500", montant: 0 }], pieces: [{ nom: "Batterie 12 V" }], taxes: { tps: 689.12, tvq: 1373.68, mois: 1 }, paie: { jour: "2027-01-14", n: 8, etat: "FAIRE" },
      equipe: [{ nom: "Kevin Côté", oublis: [{ genre: "quart", jour: "2027-01-11", fin: "2027-01-11T22:15:00Z" }] }],
    }, { aujourdhui: JOUR, maintenant: MAINTENANT });
    assert.deepEqual(avis.map((a) => [a.id, a.groupe, t(a.titre)]), [
      ["retards", "URGENT", "2 factures en retard"], ["poincon", "URGENT", "La sortie de Kevin est à vérifier"], ["rdv", "URGENT", "1 client en retard"],
      ["prets", "PREVOIR", "1 bon prêt à facturer"], ["payer", "PREVOIR", "2 factures à payer"], ["pieces", "PREVOIR", "1 pièce à commander"], ["taxes", "PREVOIR", "TPS et TVQ à remettre"], ["paie", "PREVOIR", "Paie de jeudi"],
    ]);
    const de = (id) => avis.find((a) => a.id === id);
    assert.deepEqual([t(de("retards").sous), de("retards").montant], ["Robert Lemieux, 47 jours, et Annie Ouellet", 1240.15]);
    assert.deepEqual([t(de("poincon").sous), t(de("rdv").sous)], ["Oubliée hier, mise à 17 h 15", "Julie Lapointe, attendu à 9 h 55, il y a 25 min"]);
    assert.deepEqual([t(de("payer").sous), t(de("paie").sous)], ["Fournisseurs : 1 échue, l'autre d'ici vendredi", "8 paies à préparer"]);
    for (const a of avis) assert.ok(TONS[a.ton], a.id);
    for (const v of VOYANTS) assert.ok(de(v.id), `voyant ${v.id}`);
    // Un crédit de taxes : rien à remettre
    assert.deepEqual(avisDuJour({ taxes: { tps: -50, tvq: -100, mois: 1 } }, { aujourdhui: JOUR, maintenant: MAINTENANT }), []);
    assert.deepEqual(["2027-01-12", "2027-01-13", "2027-01-14", "2027-01-19"].map((c) => t(dansPeu(c, JOUR))), ["aujourd'hui", "demain", "jeudi", "mardi 19"]);
    assert.deepEqual([-1, -5, 0, 1].map((n) => t(echeanceLisible(depense("x", n, 1), JOUR, MAINTENANT).texte)), ["Échue hier", "Échue depuis 5 jours", "Aujourd'hui", "Demain"]);
  });

  test("Vue d'ensemble : une seule paie versée — la suivante deux semaines plus tard", () => {
    assert.deepEqual(paieSuivante([{ prevue: "2027-01-07", periodeFin: "2027-01-02", n: 8 }], JOUR), { jour: "2027-01-21", n: 8, etat: "FAIRE" });
    assert.equal(paieSuivante([{ prevue: "2026-11-07", periodeFin: "2026-11-02", n: 8 }], JOUR), null);
    assert.equal(paieSuivante([], JOUR), null);
  });

  test("Vue d'ensemble : en réparation — les chronos qui tournent, sinon les bons en cours ; un long chrono se voit", () => {
    const carte = (id, etat, plus) => ({ id, etat, vehicule: "2019 Honda Civic", travail: "Freins", heures: 0, creeLe: ilYA(Number(id)), prevu: null, ...plus });
    const cartes = [carte("3", "COURS"), carte("1", "COURS"), carte("2", "TRAVAIL", { prevu: 3 }), carte("4", "PRET"), carte("5", "ATTENTE")];
    assert.deepEqual(bonsAuTravail(cartes).map((c) => c.id), ["2"]);
    assert.deepEqual(bonsAuTravail(cartes.filter((c) => c.etat !== "TRAVAIL")).map((c) => c.id), ["1", "3"]);
    const debut = (h) => new Date(MAINTENANT.getTime() - h * 3600000).toISOString();
    assert.equal(chronoLong(debut(7.9), MAINTENANT), null);
    assert.deepEqual([8, 10].map((h) => chronoLong(debut(h), MAINTENANT).ton), ["ambre", "rouge"]);
    const [w] = travauxEnCours(cartes, [{ id: "c1", debut: debut(2), nom: "Luc", bonId: "2", travail: "Courroie" }, { id: "c2", debut: debut(9), nom: "Luc", bonId: "2" }, { id: "c3", debut: debut(1), nom: "Dave", bonId: "9" }], MAINTENANT);
    assert.deepEqual([w.id, w.travail, w.noms, w.chronos.length, w.long.ton], ["bon:2", "Courroie", ["Luc"], 2, "ambre"]);
  });

  test("Vue d'ensemble : carte des travaux en cours — bons en attente et en cours, dépôts reçus sur ceux-ci seulement", () => {
    const carte = (id, etat, avantTaxes, plus) => ({ id, etat, numero: `B-${id}`, client: `Client ${id}`, avantTaxes, interne: false, ...plus });
    const cartes = [carte("1", "ATTENTE", 0), carte("2", "PLANIFIE", 100), carte("3", "COURS", 250.5), carte("4", "TRAVAIL", 1000), carte("5", "PRET", 400), carte("6", "COURS", 9000, { interne: true })];
    // Deux dépôts sur le bon 4, un repassé au crédit du client (0), un sur le bon interne et un sur un bon déjà facturé
    const depots = [{ bonId: "4", montant: 500 }, { bonId: "1", montant: 750 }, { bonId: "4", montant: 500.25 }, { bonId: "3", montant: 0 }, { bonId: "6", montant: 80 }, { bonId: "99", montant: 60 }];
    const r = resumeTravaux(cartes, depots);
    assert.deepEqual([r.total, r.attente, r.cours, r.internes], [1750.5, { n: 2, planifies: 1 }, { n: 3, prets: 1 }, 1]);
    assert.equal(r.depots.total, 1750.25);
    assert.deepEqual(r.depots.bons, [{ id: "4", numero: "B-4", client: "Client 4", montant: 1000.25 }, { id: "1", numero: "B-1", client: "Client 1", montant: 750 }]);
    assert.deepEqual(resumeTravaux([], []), { total: 0, attente: { n: 0, planifies: 0 }, cours: { n: 0, prets: 0 }, internes: 0, depots: { total: 0, bons: [] } });
  });

  // Demandes de VR Premium (clients/vr-premium/CLIENT.md) qu'une refonte de page
  // ne doit pas reléguer : la carte sous les chiffres, avant les trois vues ; ses
  // accès de l'Inventaire au-dessus des pièces
  test("VR Premium : la carte des travaux en cours et les accès de l'Inventaire restent en haut de leur page", () => {
    const place = (fichier, ...reperes) => { const texte = readFileSync(new URL(`../${fichier}`, import.meta.url), "utf8"); return reperes.map((r) => texte.indexOf(r)); };
    const enOrdre = (l) => assert.ok(l.every((p, i) => p > 0 && (!i || p > l[i - 1])), l.join(" "));
    enOrdre(place("app/gerant/EnsembleClient.js", 'className="factures-cartes"', "<CarteTravaux", "<VueJour"));
    enOrdre(place("app/secretaire/inventaire/InventaireClient.js", "Rechercher chez nos fournisseurs", 'className="barre-liste"'));
  });
  test("Fournisseurs : « Comptes à payer » est dans le bandeau, à côté de « Commander », pas au bas de la page", () => {
    const texte = readFileSync(new URL("../app/gerant/fournisseurs/FournisseursClient.js", import.meta.url), "utf8"), bandeau = texte.slice(texte.indexOf("<BandeauPhoto"), texte.indexOf("</BandeauPhoto>"));
    assert.ok(bandeau.includes("Commander</Link>") && bandeau.includes("Comptes à payer</Link>"));
  });

  test("Vue d'ensemble : la phrase du bandeau", () => {
    const c = (etat, vehicule = "2019 Honda Civic") => ({ etat, vehicule, creeLe: ilYA(1) }), janvier = { mois: 1 };
    const dit = (o) => t(phraseEnsemble(o));
    assert.equal(dit({ cartes: [c("TRAVAIL"), c("TRAVAIL"), c("PRET")], rythme: { etat: "VERS", jour: 18 }, mois: janvier }), "2 véhicules sont en réparation, 1 est prêt à facturer. À ce rythme, janvier couvre ses frais vers le 18.");
    assert.equal(dit({ cartes: [c("COURS")], vr: true }), "1 VR est en réparation.");
    assert.equal(dit({ cartes: [], rythme: { etat: "ATTEINT" }, mois: janvier }), "Aucun bon ouvert en ce moment. Janvier couvre déjà ses frais.");
    assert.match(dit({ cartes: [c("ATTENTE")], rythme: { etat: "MANQUE", montant: 2500 }, mois: { mois: 10 } }), /1 bon attend\. À ce rythme, il manquerait 2 500 \$ pour couvrir les frais d'octobre\.$/);
  });
}

// ---------- Clients (lib/clientsVisuel.js) ----------
{
  const { etatsDe, clientsEtat, premierClient, estAttendu, arriveeBon, etatTravaux, carteClient, piedCle, phraseClients, quandAttendu, momentRendezVous, dureeRendezVous, vehiculeEtat, vehiculeDuRendezVous, clientDuRendezVous,
    indexParNom, moisEntre, totalDu, totalEnRetard, villesDesClients, cleVille, attendusParJour, relancesParMois, nouveauxClients, visitesDe, rythmeVisites, delaiPaiement, payeParAnnee, repartirPaiements } = clientsV;
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const MAINTENANT = new Date("2026-12-23T15:00:00Z"); // mercredi, 10 h au Québec
  const dans = (n) => new Date(MAINTENANT.getTime() + n * 86400000).toISOString();
  const f = (id, jours, solde) => ({ id, numero: id, dateEmission: dans(-jours), solde });
  const civic = { id: "v1", annee: 2019, marque: "Honda", modele: "Civic", plaque: "F42 KTR" }, f150 = { id: "v2", annee: 2021, marque: "Ford", modele: "F-150", plaque: "FKL 2290" };
  const jean = { id: "j", nom: "Jean Tremblay", cree: "2026-12-02", vehicules: [civic, f150], rdv: { date: "2026-12-28T13:00:00Z", motif: "Freins", vehiculeId: "v2" }, loin: [{ id: "v1", visite: dans(-300), etat: "PRET" }] };
  const cote = { id: "c", nom: "Paysagement Côté", cree: "2025-12-20", vehicules: [f150, civic], bons: [{ id: "b", etat: "COURS", bo: 1, arrivee: dans(-3), vehiculeId: "v1", travaux: [] }], du: [f("FA-1", 43, 842.15), f("FA-2", 19, 397.6)] };
  const roy = { id: "r", nom: "Sylvie Roy", cree: "2025-12-30", du: [f("FA-3", 5, 2000)] };
  const fort = { id: "f", nom: "Patrick Fortin", cree: "2024-02-01", vehicules: [civic], loin: [{ id: "v1", visite: "2026-03-18T15:00:00Z", etat: "SANS_COURRIEL", travail: "Pneus" }] };
  const lent = { id: "l", nom: "Annie Ouellet", cree: "2026-01-01", vehicules: [f150], bons: [{ id: "b2", etat: "ATTENTE", bo: 0, arrivee: dans(-0.1), travaux: [] }] };
  const jour = { id: "z", nom: "Alain Caron", cree: "2023-05-05" };
  const tous = [jour, roy, jean, fort, cote, lent];

  test("clients : la situation de chacun, et le même dans plusieurs colonnes", () => {
    assert.deepEqual(etatsDe(jean), ["ATTENDU"]); // déjà attendu : pas la peine de le relancer
    assert.deepEqual(etatsDe(cote), ["CHEZ", "DOIT"]);
    assert.deepEqual(etatsDe(jour), []);
    assert.deepEqual(clientsEtat(tous, "CHEZ", MAINTENANT).map((c) => c.id), ["c", "l"]); // depuis le plus longtemps
    assert.deepEqual(clientsEtat(tous, "DOIT", MAINTENANT).map((c) => c.id), ["c", "r"]); // en retard avant le plus gros solde
    assert.deepEqual(clientsEtat(tous, "RELANCER", MAINTENANT).map((c) => c.id), ["f"]);
    assert.equal(totalDu(cote), 1239.75);
    assert.equal(totalEnRetard(cote, MAINTENANT), 842.15);
    assert.deepEqual([premierClient(tous, MAINTENANT)].map((p) => [p.client.id, p.etat]), [["j", "ATTENDU"]]);
    assert.deepEqual([premierClient([jour], MAINTENANT)].map((p) => [p.client.id, p.etat]), [["z", "JOUR"]]);
    assert.equal(premierClient([], MAINTENANT), null);
  });

  test("clients : attendu tant que son bon est prévu plus tard, chez nous ensuite", () => {
    assert.equal(estAttendu({ etat: "PLANIFIE", datePrevue: dans(2) }, MAINTENANT), true);
    assert.equal(estAttendu({ etat: "ATTENTE", datePrevue: dans(0.1) }, MAINTENANT), true); // cet après-midi
    assert.equal(estAttendu({ etat: "ATTENTE", datePrevue: dans(-0.1) }, MAINTENANT), false);
    assert.equal(estAttendu({ etat: "ATTENTE", datePrevue: null }, MAINTENANT), false);
    assert.equal(estAttendu({ etat: "TRAVAIL", datePrevue: dans(1) }, MAINTENANT), false); // commencé d'avance : il est là
    assert.equal(arriveeBon({ datePrevue: dans(-1), creeLe: dans(-9) }, MAINTENANT), dans(-1));
    assert.equal(arriveeBon({ datePrevue: dans(1), creeLe: dans(-9) }, MAINTENANT), dans(-9));
    assert.deepEqual(["TRAVAIL", "PRET", "COURS", "ATTENTE"].map((etat) => etatTravaux({ etat, bo: 0 })), ["Au travail", "Prêt", "Commencé", "À commencer"]);
    assert.equal(etatTravaux({ etat: "COURS", bo: 1 }), "Attend une pièce");
  });

  test("clients : ce que disent les cartes, la fiche de la clé et la phrase", () => {
    const carte = (c, e) => { const { gauche, droite, ton } = carteClient(c, e, MAINTENANT); return [t(gauche), t(droite), ton]; };
    assert.deepEqual(carte(jean, "ATTENDU"), ["Freins", "lun. 8 h", undefined]);
    assert.deepEqual(carte(cote, "CHEZ"), ["Attend une pièce", "3 jours", undefined]);
    assert.deepEqual(carte(cote, "DOIT"), ["13 j de retard", "1 240 $", "danger"]);
    assert.deepEqual(carte(roy, "DOIT"), ["du 18 déc.", "2 000 $", undefined]);
    assert.deepEqual(carte(fort, "RELANCER"), ["à appeler", "9 mois", undefined]);
    assert.deepEqual(piedCle(cote.bons[0], MAINTENANT).map(t), ["3 jours", "depuis le 20 déc."]);
    assert.deepEqual(piedCle(lent.bons[0], MAINTENANT).map(t), ["Auj.", "depuis 7 h 36"]);
    assert.equal(phraseClients(tous, { maintenant: MAINTENANT }), "2 clients ont leur véhicule chez nous, 1 est attendu. 1 a un paiement en retard.");
    assert.equal(phraseClients([cote], { vr: true, maintenant: MAINTENANT }), "1 client a son VR chez nous, personne n'est attendu. 1 a un paiement en retard.");
    assert.equal(phraseClients([jour], { maintenant: MAINTENANT }), "Aucun véhicule chez nous, personne n'est attendu. Aucun solde à recevoir.");
    assert.match(phraseClients([]), /^Aucun client/);
    assert.deepEqual(["2026-12-23T20:00:00Z", "2026-12-24T13:30:00Z", "2027-01-12T14:00:00Z"].map((d) => t(quandAttendu(d, MAINTENANT))), ["auj. 15 h", "demain 8 h 30", "12 janv."]);
    assert.equal(t(momentRendezVous(jean.rdv.date)), "Lundi 28 déc. à 8 h");
    assert.deepEqual([45, 60, 90, 180].map((m) => t(dureeRendezVous(m))), ["45 min", "1 h", "1 h 30", "3 h"]);
    assert.equal(moisEntre("2026-03-18T15:00:00Z", "2026-12-17T15:00:00Z"), 8);
    assert.equal(moisEntre("2026-03-18T15:00:00Z", "2026-12-18T15:00:00Z"), 9);
  });

  test("clients : le bon véhicule, et un rendez-vous pris en ligne relié au bon dossier", () => {
    assert.equal(vehiculeEtat(jean, "ATTENDU").id, "v2");
    assert.equal(vehiculeEtat(cote, "CHEZ").id, "v1");
    assert.equal(vehiculeEtat(jour, "JOUR"), null);
    const v = [civic, f150];
    assert.equal(vehiculeDuRendezVous({ plaque: "fkl2290" }, null, v), f150);
    assert.equal(vehiculeDuRendezVous({ annee: 2019, marque: "HONDA", modele: "civic" }, null, v), civic);
    assert.equal(vehiculeDuRendezVous({ annee: 2012, marque: "Honda", modele: "Civic" }, null, v), null); // une autre Civic
    assert.equal(vehiculeDuRendezVous(null, "Ford F-150 rouge", v), f150);
    assert.equal(vehiculeDuRendezVous(null, null, v), null); // lequel ? on ne devine pas
    assert.equal(vehiculeDuRendezVous(null, null, [civic]), civic);
    const a = { id: "a", nom: "Hélène Côté", telephone: "(450) 555-0123", courriel: null }, b = { id: "b", nom: "Hélène Côté", telephone: "450 555-0199", courriel: "helene@courriel.example" };
    const noms = indexParNom([a, b]);
    const pour = (r) => clientDuRendezVous(r, noms)?.id ?? null;
    assert.equal(pour({ clientNom: "COTE Helene", clientTelephone: "1-450-555-0123" }), "a");
    assert.equal(pour({ clientNom: "Hélène Côté", clientCourriel: "Helene@Courriel.example" }), "b");
    assert.equal(pour({ clientNom: "Hélène Côté" }), null); // deux du même nom, rien d'autre
    assert.equal(pour({ clientNom: "Hélène Côté", clientTelephone: "450 555-0123", clientCourriel: "helene@courriel.example" }), null); // les deux conviennent
    assert.equal(pour({ clientNom: "Luc Côté", clientTelephone: "450 555-0123" }), null);
  });

  test("clients : les villes, accents et majuscules confondus, la plus nombreuse d'abord", () => {
    const c = (ville) => ({ ville });
    assert.deepEqual(villesDesClients([c("Oka"), c("Montréal"), c("Montréal"), c("montreal "), c(""), c(null), c("Chambly"), c("Chambly")]).map((v) => [v.nom, v.n]), [["Montréal", 3], ["Chambly", 2], ["Oka", 1]]);
    assert.equal(cleVille("  SAINT-Jérôme "), cleVille("Saint Jerome"));
  });

  test("clients : attendus par jour, à relancer par mois, nouveaux de l'année", () => {
    const jours = attendusParJour(tous, MAINTENANT);
    assert.equal(jours[0].cle, "2026-12-23");
    assert.deepEqual(jours.filter((j) => j.n), [{ cle: "2026-12-28", n: 1 }]);
    assert.equal(jours.length, 10); // deux semaines, sans samedis ni dimanches vides
    assert.ok(attendusParJour([{ rdv: { date: "2026-12-26T15:00:00Z" } }], MAINTENANT).some((j) => j.cle === "2026-12-26" && j.n === 1));
    assert.deepEqual(relancesParMois([fort, jean], 6, MAINTENANT).map((x) => x.n), [0, 0, 0, 1, 0, 0, 0]);
    assert.deepEqual(relancesParMois([{ loin: [{ visite: dans(-700) }] }], 6, MAINTENANT).at(-1), { mois: 12, n: 1, plus: true });
    const cles = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);
    const n = nouveauxClients(tous, cles, MAINTENANT);
    assert.equal(n.annee, 2); // Jean et Annie
    assert.equal(n.avant, 1); // Côté ; Roy est arrivée après le 23 décembre 2025
    assert.deepEqual([n.mois[0], n.mois[11]], [{ cle: "2026-01", n: 1 }, { cle: "2026-12", n: 1 }]);
  });

  test("clients : rythme des visites, délai de paiement et payé par année", () => {
    const midi = (cle) => `${cle}T16:00:00Z`;
    const visites = visitesDe(["2026-06-01", "2026-06-03", "2025-12-01", "2025-06-02", "2024-12-01"].map(midi)); // revenu deux jours plus tard : la même
    assert.deepEqual(visites, ["2024-12-01", "2025-06-02", "2025-12-01", "2026-06-01"]);
    assert.equal(rythmeVisites(visites), "aux 6 mois");
    assert.equal(rythmeVisites(visites.slice(2)), null); // pas assez de visites pour une habitude
    assert.equal(rythmeVisites(["2026-01-01", "2026-01-31", "2026-03-02"]), "chaque mois");
    assert.equal(rythmeVisites(["2026-01-01", "2026-01-15", "2026-01-29"]), "aux 2 semaines");
    assert.equal(rythmeVisites(["2020-01-01", "2022-01-01", "2024-01-01"]), "aux 2 ans");
    const paye = (cle, jours, montant) => ({ statut: "PAYEE", totalAvecTaxes: montant, montantPaye: montant, dateEmission: midi(cle), datePaiement: new Date(Date.parse(midi(cle)) + jours * 86400000).toISOString() });
    const factures = [paye("2026-06-01", 30, 100), paye("2025-06-02", 0, 200), paye("2024-12-01", 28, 50), { statut: "IMPAYEE", totalAvecTaxes: 500, montantPaye: 25, dateEmission: midi("2026-12-01") }, { ...paye("2026-02-01", 0, 999), statut: "ANNULEE" }];
    assert.equal(delaiPaiement(factures), 28);
    assert.equal(delaiPaiement(factures.slice(0, 1)), null);
    assert.deepEqual(payeParAnnee(factures, MAINTENANT), { total: 375, annees: [{ an: 2024, total: 50 }, { an: 2025, total: 200 }, { an: 2026, total: 125 }] });
    assert.deepEqual(payeParAnnee([], MAINTENANT), { total: 0, annees: [] });
  });

  test("clients : un paiement couvre la plus ancienne facture d'abord, le surplus va sur la dernière", () => {
    const deux = [{ id: "a", solde: 842.15 }, { id: "b", solde: 397.6 }];
    const montants = (parts) => parts.map((p) => [p.id, p.paiements.map((x) => x.montant)]);
    assert.deepEqual(montants(repartirPaiements(deux, [{ montant: 1239.75 }])), [["a", [842.15]], ["b", [397.6]]]);
    assert.deepEqual(montants(repartirPaiements(deux, [{ montant: 500 }])), [["a", [500]]]);
    assert.deepEqual(montants(repartirPaiements(deux, [{ montant: 900, modePaiement: "COMPTANT" }, { montant: 400, modePaiement: "INTERAC" }])), [["a", [842.15]], ["b", [57.85, 400]]]);
    assert.deepEqual(repartirPaiements(deux, [{ montant: 900, modePaiement: "COMPTANT" }])[1].paiements, [{ montant: 57.85, modePaiement: "COMPTANT" }]);
    const total = repartirPaiements(deux, [{ montant: 0.1 }, { montant: 1300.2 }]).flatMap((p) => p.paiements).reduce((s, x) => s + x.montant, 0);
    assert.equal(Math.round(total * 100), 130030); // pas un cent de perdu
  });
}

// ---------- Soumissions (lib/soumissionsVisuel.js) ----------
{
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const MAINTENANT = new Date("2026-11-30T15:00:00Z"); // 10 h au Québec
  const jour = (n) => new Date(MAINTENANT.getTime() - n * 86400000).toISOString();
  const taux = { tauxHoraire: 100, tpsTaux: 5, tvqTaux: 9.975 };
  const s = (id, o = {}) => ({ id, client: `Client ${id}`, statut: "EN_ATTENTE", bonId: null, reponseClient: null, reponseLe: null, envoyeeLe: null, factureEnVigueur: false, creeLe: jour(1), montant: 100, ...o });
  const liste = [
    s("001", { creeLe: jour(20) }),
    s("002", { envoyeeLe: jour(10), creeLe: jour(11) }),
    s("003", { envoyeeLe: jour(2), creeLe: jour(3) }),
    s("004", { reponseClient: "APPROUVEE", reponseLe: jour(1), envoyeeLe: jour(9), creeLe: jour(9) }),
    s("005", { reponseClient: "REFUSEE", reponseLe: jour(5), envoyeeLe: jour(6) }),
    s("006", { statut: "ACCEPTEE", bonId: "b6", creeLe: jour(30) }),
    s("007", { statut: "FACTUREE", bonId: "b7", factureEnVigueur: true, creeLe: jour(40) }),
    s("008", { statut: "FACTUREE", bonId: "b8", factureEnVigueur: false, creeLe: jour(200) }),
  ].map((x) => ({ ...x, etat: etatSoumission(x, MAINTENANT) }));
  const cartes = liste.filter((x) => !estAcceptee(x.etat));

  test("soumissions : état et colonne de chacune, à relancer après 7 jours sans réponse", () => {
    assert.deepEqual(liste.map((x) => x.etat), ["A_ENVOYER", "RELANCER", "ENVOYEE", "APPROUVEE", "REFUSEE", "BON", "FACTUREE", "ANNULEE"]);
    assert.deepEqual(COLONNES_SOU, ["A_ENVOYER", "ENVOYEE", "RELANCER", "APPROUVEE"]);
    const envoyee = (n) => etatSoumission(s("x", { envoyeeLe: jour(n) }), MAINTENANT);
    assert.deepEqual([envoyee(0), envoyee(7), envoyee(8)], ["ENVOYEE", "ENVOYEE", "RELANCER"]);
    assert.equal(etatSoumission({ statut: "ENVOYEE", creeLe: jour(1) }, MAINTENANT), "ENVOYEE"); // ancienne valeur
    assert.equal(etatSoumission({ statut: "EN_ATTENTE", bonId: "x" }, MAINTENANT), "BON");
    assert.deepEqual(cartes.filter((x) => dansFiltre(x.etat, "CLIENT")).map((x) => x.id), ["002", "003"]);
    assert.equal(cartes.filter((x) => dansFiltre(x.etat, "")).length, 5);
  });

  test("soumissions : montant taxes incluses, sans les travaux que le client n'a pas retenus", () => {
    const taches = [{ tempsEstime: 1, refusee: false, pieces: [{ prixEstime: 50, qte: 2 }] }, { tempsEstime: 3, refusee: true, pieces: [] }];
    assert.equal(montantSoumission({ taches, reponseClient: "APPROUVEE" }, taux), 229.95); // (1 h × 100 + 2 × 50) × 1,14975
    assert.equal(montantSoumission({ taches: [taches[0]] }, taux), 229.95);
    assert.equal(montantSoumission({}, taux), 0);
  });

  test("soumissions : approuvées d'abord, puis à relancer ; dans une étape, la plus récente en premier", () => {
    assert.deepEqual(trierSoumissions(cartes).map((x) => x.id), ["004", "002", "001", "003", "005"]);
    const deux = [s("a", { etat: "RELANCER", envoyeeLe: jour(40) }), s("b", { etat: "RELANCER", envoyeeLe: jour(9) })];
    assert.deepEqual(trierSoumissions(deux).map((x) => x.id), ["b", "a"]);
  });

  test("soumissions : ce que dit le bas de la carte", () => {
    const pied = (o) => { const r = suiviSoumission(s("x", o), MAINTENANT); return [t(r.texte), r.alerte]; };
    assert.deepEqual(pied({ etat: "A_ENVOYER", creeLe: jour(1) }), ["créée hier", undefined]);
    assert.deepEqual(pied({ etat: "ENVOYEE", envoyeeLe: jour(2) }), ["relance dans 6 j", undefined]);
    assert.deepEqual(pied({ etat: "ENVOYEE", envoyeeLe: jour(7) }), ["relance demain", undefined]);
    assert.deepEqual(pied({ etat: "RELANCER", envoyeeLe: jour(12) }), ["depuis 12 jours", "attention"]);
    assert.deepEqual(pied({ etat: "APPROUVEE", reponseLe: jour(0) }), ["signée ce matin", undefined]);
    assert.deepEqual([0, 3, 7, 12].map((n) => joursAttente(s("x", { etat: "ENVOYEE", envoyeeLe: jour(n) }), MAINTENANT)), [0, 3, 7, 7]);
  });

  test("soumissions : chiffres du haut et taux d'acceptation (90 jours, puis mois par mois)", () => {
    const r = resumeSoumissions(cartes);
    assert.deepEqual([r.A_ENVOYER.n, r.ENVOYEE.n, r.RELANCER.n, r.APPROUVEE.n, r.REFUSEE.n], [1, 1, 1, 1, 1]);
    assert.equal(r.APPROUVEE.total, 100);
    const x = tauxAcceptation(liste, MAINTENANT);
    assert.deepEqual([x.pourcent, x.acceptees, x.sur], [43, 3, 7]); // la 008 a 200 jours ; l'approuvée en ligne compte
    assert.deepEqual(x.mois.map((m) => m.cle), ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
    assert.deepEqual(x.mois.slice(-2).map((m) => [m.acceptees, m.sur, m.pourcent]), [[2, 2, 100], [1, 5, 20]]);
    assert.equal(tauxAcceptation([], MAINTENANT).pourcent, null);
  });

  test("soumissions : phrase de l'en-tête et moyen d'envoi", () => {
    assert.equal(t(phraseSoumissions(cartes)), "1 soumission approuvée à mettre en bon : Client 004, 100 $ · 1 client à relancer.");
    assert.equal(t(phraseSoumissions(cartes, { suite: "à facturer" })), "1 soumission approuvée à facturer : Client 004, 100 $ · 1 client à relancer.");
    assert.equal(phraseSoumissions(cartes.filter((x) => x.etat === "A_ENVOYER")), "1 soumission à envoyer.");
    assert.equal(phraseSoumissions([]), "Aucune soumission en attente.");
    assert.match(phraseSoumissions([], { aucune: true }), /^Aucune soumission encore/);
    assert.deepEqual(["a@b.ca", "texto", "lien", null].map(moyenEnvoi), ["par courriel (a@b.ca)", "par texto", "avec le lien", ""]);
  });
}

// ---------- Feuilles de temps (lib/quartsVisuel.js) ----------
{
  const t = (x) => String(x).replace(/[\u00a0\u202f]/g, " ");
  const jour = (dateStr, o = {}) => ({ dateStr, quarts: [], segments: [], payees: 0, bons: 0, internes: 0, nonAttribue: 0, enCours: false, anomalies: [], ...o });
  const feuille = (nom, role, jours, o = {}) => {
    const reste = jours.flatMap((j) => j.anomalies.filter((a) => !a.verifie)), somme = (cle) => jours.reduce((s, j) => s + j[cle], 0);
    return {
      employe: { id: nom, nom, role }, jours, total: { payees: somme("payees"), bons: somme("bons"), internes: somme("internes"), nonAttribue: 0 },
      heuresSupplementaires: 0, heuresFeries: 0, feries: [], prime: 0, semaines: [], nbAnomalies: reste.length, nbBloquantes: reste.filter((a) => a.bloquante).length, ...o,
    };
  };
  const quart = (id, debut, fin, type = "TRAVAIL") => ({ id, type, debut, fin });
  // deux semaines, du 27 décembre au 9 janvier ; 13 h UTC = 8 h au Québec
  const periode = { debut: "2026-12-27", fin: "2027-01-09" }, an = { dateStr: "2027-01-01", nom: "Jour de l'An", heures: 7.6 };
  const heures = Object.fromEntries(["dim", "lun", "mar", "mer", "jeu", "ven", "sam"].slice(1, 6).map((n) => [n, { ouverture: "08:00", fermeture: "17:00" }]));
  const kevin = feuille("Kevin Côté", "MECANICIEN", [
    jour("2027-01-01"), jour("2027-01-05", { payees: 8, bons: 6, anomalies: [{ id: "k1", code: "COUPURE_FERMEE_AUTO", texte: "Dîner sans fin. À vérifier.", bloquante: false }], quarts: [quart("q5", "2027-01-05T13:00:00Z", "2027-01-05T21:30:00Z")], segments: [quart("k1", "2027-01-05T17:00:00Z", "2027-01-05T21:30:00Z", "DINER")] }),
    jour("2027-01-07", { anomalies: [{ id: "k2", code: "DEPART_OUBLIE", texte: "Départ non pointé.", bloquante: true }], quarts: [quart("k2", "2027-01-07T13:02:00Z", null)] }),
  ], { heuresFeries: 7.6, feries: [an] });
  const nathalie = feuille("Nathalie Roy", "GERANT", [jour("2027-01-04", { payees: 9 }), jour("2027-01-09", { payees: 4 })], { heuresSupplementaires: 5 });
  const luc = feuille("Luc Bergeron", "MECANICIEN", [jour("2027-01-04", { payees: 8, bons: 7, internes: 1 }), jour("2027-01-06", { payees: 13, bons: 6, anomalies: [{ id: "l1", code: "QUART_LONG", texte: "Quart de plus de 12 h. À vérifier.", bloquante: false }] })]);
  const finie = fdt.etatPeriode({ terminee: true, bloquantes: 1 }), encours = fdt.etatPeriode({}), approuvee = fdt.etatPeriode({ verrou: { par: "A" }, terminee: true }), prete = fdt.etatPeriode({ terminee: true });
  const equipe = [nathalie, luc, kevin];

  test("feuilles de temps : l'état de la période et de chaque feuille", () => {
    assert.deepEqual([finie, prete, encours, approuvee].map((e) => e.code), ["A_CORRIGER", "A_APPROUVER", "EN_COURS", "VERROUILLEE"]);
    assert.deepEqual(equipe.map((f) => fdt.etatFeuille(f, finie)), ["PRETE", "VERIFIER", "CORRIGER"]);
    assert.equal(fdt.etatFeuille(nathalie, encours), "COURS");
    assert.equal(fdt.etatFeuille(kevin, approuvee), "APPROUVEE");
    assert.deepEqual(fdt.ordonnerFeuilles(equipe, finie).map((f) => f.employe.nom), ["Kevin Côté", "Luc Bergeron", "Nathalie Roy"]);
    assert.ok(fdt.ORDRE_FEUILLES.every((e) => fdt.ETATS_FEUILLE[e].etampe));
  });

  test("feuilles de temps : ce qu'il reste à régler, dans l'ordre et en clair", () => {
    const p = fdt.problemesFeuille(kevin);
    assert.deepEqual(p.map((x) => [x.geste, t(x.court), x.bloquante]), [["SORTIE", "Sortie de jeudi 7 oubliée", true], ["RETOUR", "Dîner de mardi 5 jamais terminé", false]]);
    assert.equal(p[0].pointage.id, "k2");
    const [long] = fdt.problemesFeuille(luc);
    assert.deepEqual([long.geste, t(long.titre), t(long.action), long.bouton], ["VOIR", "Plus de 12 heures de suite mercredi 6", "Corriger ses heures de mercredi", "Corriger ses heures"]);
    // Vérifié (« C'est correct ») : plus rien à régler
    const verifie = feuille("Luc Bergeron", "MECANICIEN", [jour("2027-01-06", { payees: 13, anomalies: [{ id: "l1", code: "QUART_LONG", texte: "x", bloquante: false, verifie: { par: "A" } }] })]);
    assert.deepEqual([fdt.problemesFeuille(verifie), fdt.etatFeuille(verifie, prete), fdt.caseDuJour(verifie, "2027-01-06", { aujourdhui: "2027-01-12" }).ton], [[], "PRETE", ""]);
  });

  test("feuilles de temps : la sortie oubliée et la fin du dîner, d'un clic", () => {
    const [p] = fdt.problemesFeuille(kevin), chronos = [{ genre: "bon", id: "c1", jour: "2027-01-07", debut: "2027-01-07T17:33:00Z" }, { genre: "bon", id: "c2", jour: "2027-01-06", debut: "2027-01-06T17:33:00Z" }];
    const oubli = fdt.oubliDeSortie(p, heures, chronos);
    assert.deepEqual([oubli.id, oubli.fin, oubli.ferme, oubli.poincons.map((c) => c.id)], ["k2", null, "17:00", ["c1"]]);
    const diner = { type: "DINER", debut: "2027-01-05T17:00:00Z" }; // midi
    assert.deepEqual(fdt.retoursProposes(diner, { diner: { debut: "12:00", fin: "13:00" }, minutes: 30 }), ["12:30", "13:00"]);
    assert.deepEqual(fdt.retoursProposes(diner, { diner: { debut: "12:00", fin: "12:30" }, minutes: 30 }), ["12:30"]);
    assert.deepEqual(fdt.retoursProposes(diner, { minutes: 0 }), ["12:30"]);
    assert.deepEqual(fdt.retoursProposes({ type: "PAUSE", debut: "2027-01-05T15:00:00Z" }, { diner: { debut: "12:00", fin: "13:00" } }), ["10:15"]);
  });

  test("feuilles de temps : les heures à payer comptent le congé férié", () => {
    assert.equal(fdt.heuresAPayer(kevin), 15.6);
    assert.equal(fdt.heuresDuJourAPayer(kevin, kevin.jours[0]), 7.6);
    const tot = fdt.totauxFeuilles(equipe);
    assert.deepEqual([tot.aPayer, tot.payees, tot.feries, tot.sup], [49.6, 42, 7.6, 5]);
    assert.deepEqual([tot.corriger, tot.verifier].map((l) => l.map((f) => f.employe.nom)), [["Kevin Côté"], ["Luc Bergeron"]]);
    assert.equal(fdt.heuresNormalesFaites(nathalie), 8);
    // La part du temps : seulement ceux qui travaillent sur les bons
    assert.deepEqual(fdt.partDuTravail(equipe), { part: 66, siens: [{ id: "Luc Bergeron", nom: "Luc Bergeron", part: 62 }, { id: "Kevin Côté", nom: "Kevin Côté", part: 75 }] });
    assert.equal(fdt.partDuTravail([nathalie]).part, null);
    assert.equal(fdt.partDuTravail(equipe, false).siens.length, 1); // aux tâches internes
  });

  test("feuilles de temps : les jours montrés et leurs cases", () => {
    const s = fdt.semainesMontrees(equipe, periode, heures), options = { aujourdhui: "2027-01-08" };
    assert.deepEqual(s.map((x) => [t(x.titre), t(x.court), x.jours.length]), [["Semaine du 27 décembre", "27 déc. au 2 janv.", 5], ["Semaine du 3 janvier", "3 au 9 janvier", 6]]); // samedi 9 : Nathalie
    assert.equal(fdt.semainesMontrees([], periode).flatMap((x) => x.jours).length, 10); // rien de réglé : lundi au vendredi
    const voir = (f, cle, o) => { const c = fdt.caseDuJour(f, cle, { ...options, ...o }); return [c.ton, t(c.dit)]; };
    assert.deepEqual(voir(kevin, "2027-01-07"), ["rouge", "Oubli"]);
    assert.deepEqual(voir(kevin, "2027-01-07", { verrou: true }), ["libre", "–"]);
    assert.deepEqual(voir(kevin, "2027-01-05"), ["jaune", "8 h"]);
    assert.deepEqual(voir(kevin, "2027-01-01"), ["ferie", "7 h 36"]);
    assert.deepEqual(voir(luc, "2027-01-09"), ["futur", "–"]);
    const carres = fdt.carresFeuille(kevin, s, options);
    assert.equal(carres.colonnes, 6);
    assert.equal(carres.cases.map((c) => c.ton[0] || ".").join(""), "vvvvfv" + "vjvrvv");
    assert.deepEqual(["Marc Roy", "Marie-Christine Bouchard-Lévesque", "Al", "Kevin Paradis (démo)"].map(fdt.nomCourt), ["Marc Roy", "Marie-Christine B.", "Al", "Kevin Paradis"]);
  });

  test("feuilles de temps : la phrase de l'en-tête et la ligne du téléphone", () => {
    const dite = (l, e, o) => t(fdt.phraseFeuilles(l, periode, e, o));
    assert.equal(dite(equipe, finie), "La période est finie : 49 h 36 à payer. Il reste 1 feuille à corriger avant d'approuver, celle de Kevin.");
    assert.equal(dite([nathalie], prete), "Tout est en ordre : 13 h à payer à 1 personne, dont 5 h en plus. Il ne reste qu'à approuver.");
    assert.match(dite([luc, nathalie], encours), /^34 h à payer pour l'instant, à 2 personnes\. Il y a 1 feuille à vérifier, celle de Luc\.$/);
    assert.match(dite(equipe, approuvee, { paie: true }), /^Période approuvée : .* la paie peut se faire\.$/);
    assert.equal(dite([], encours), "Aucun pointage du 27 décembre au 9 janvier.");
    assert.equal(t(fdt.celles([feuille("Émile Roy", "GERANT", []), kevin])), ", celles d'Émile et de Kevin");
    assert.deepEqual(fdt.ligneFeuilles(equipe, finie).map(t), ["49 h 36", "à payer, 1 feuille à corriger"]);
    assert.deepEqual(["2027-01-01", "2027-01-07"].map((d) => t(fdt.jourComplet(d))), ["vendredi 1er janvier", "jeudi 7 janvier"]);
  });

  test("feuilles de temps : la journée heure par heure (heure du Québec)", () => {
    assert.equal(fdt.minutesQuebec("2027-01-05T13:00:00Z"), 8 * 60);
    const j = jour("2027-01-05", { quarts: [quart("q", "2027-01-05T12:30:00Z", "2027-01-05T21:30:00Z")], segments: [quart("d", "2027-01-05T17:00:00Z", "2027-01-05T17:30:00Z", "DINER")] });
    assert.deepEqual(fdt.segmentsJour(j).map((s) => [s.type, s.debut, s.fin, s.ouvert]), [["TRAVAIL", 450, 990, false], ["DINER", 720, 750, false]]);
    assert.deepEqual(fdt.fenetreChronologie([j]), { min: 420, max: 1080 }); // 7 h à 18 h
    const tard = jour("2027-01-06", { quarts: [quart("q2", "2027-01-06T11:10:00Z", null)] }), [s] = fdt.segmentsJour(tard);
    assert.deepEqual([s.ouvert, s.debut], [true, 370]); // sortie oubliée
    assert.deepEqual(fdt.fenetreChronologie([j, tard]), { min: 360, max: 1080 }); // dès 6 h
    const soir = jour("2027-01-06", { quarts: [quart("q3", "2027-01-06T22:00:00Z", "2027-01-07T02:00:00Z")] }); // 17 h à 21 h
    assert.deepEqual(fdt.fenetreChronologie([soir], { heures }), { min: 960, max: 1260 });
    // Sans quart : ses travaux ; un quart de soir s'arrête à minuit
    const travaux = jour("2027-01-06", { selonTaches: true, tranchesTaches: [{ debut: "2027-01-06T13:00:00Z", fin: "2027-01-06T15:00:00Z" }] });
    assert.deepEqual(fdt.segmentsJour(travaux).map((x) => [x.debut, x.fin, x.taches]), [[480, 600, true]]);
    assert.equal(fdt.segmentsJour(jour("2027-01-06", { quarts: [quart("n", "2027-01-07T01:00:00Z", "2027-01-07T07:00:00Z")] }))[0].fin, 1440);
  });

  test("feuilles de temps : les corrections en clair", () => {
    const dite = (o) => { const c = fdt.correctionEnClair({ jour: "2027-01-07", raison: null, ...o }); return [c.quoi, c.avant, c.apres].map((x) => x && t(x)); };
    const q = (de, a, nom = "Travail", j = "2027-01-07") => `${nom} · ${j} ${de} – ${a}`;
    assert.deepEqual(dite({ action: "MODIFICATION", ancienne: q("07:58", "en cours"), nouvelle: q("07:58", "17:00") }), ["Sortie de jeudi 7 janvier", "aucune", "17 h"]);
    assert.deepEqual(dite({ action: "MODIFICATION", ancienne: q("08:30", "17:00"), nouvelle: q("08:00", "17:00") }), ["Arrivée de jeudi 7 janvier", "8 h 30", "8 h"]);
    assert.deepEqual(dite({ action: "MODIFICATION", ancienne: q("08:30", "17:00", "Travail", "2027-01-06"), nouvelle: q("08:00", "16:00") }), ["Travail de jeudi 7 janvier", "mercredi 6, 8 h 30 à 17 h", "8 h à 16 h"]);
    assert.deepEqual(dite({ action: "AJOUT", nouvelle: q("12:00", "12:30", "Dîner") }), ["Dîner de jeudi 7 janvier", "pas poinçonné", "12 h à 12 h 30"]);
    assert.deepEqual(dite({ action: "SUPPRESSION", ancienne: q("10:00", "10:15", "Pause") }), ["Pause de jeudi 7 janvier", "10 h à 10 h 15", "supprimée"]);
    assert.deepEqual(dite({ action: "PRIME", ancienne: "0.00 $", nouvelle: "150.00 $" }), ["Prime", "aucune", "150 $"]);
    assert.deepEqual(dite({ action: "PRIME", ancienne: "150.50 $", nouvelle: "0.00 $" }), ["Prime", "150,50 $", "retirée"]);
    assert.deepEqual(dite({ action: "ACCEPTATION", ancienne: "Quart de plus de 12 h. À vérifier.", nouvelle: "8,00 h payées" }), ["Journée de jeudi 7 janvier", null, "vérifiée, rien de changé"]);
    assert.deepEqual(dite({ action: "ACCEPTATION", quartId: "x", nouvelle: q("08:00", "17:00") }), ["Sortie de jeudi 7 janvier", null, "17 h, confirmée"]);
    assert.deepEqual(dite({ action: "RETRAIT" }), ["Sa feuille à 0 h", null, "retirée du calcul"]);
    assert.deepEqual(dite({ action: "REMISE" }), ["Sa feuille à 0 h", "retirée du calcul", "remise"]);
    assert.deepEqual(dite({ action: "REOUVERTURE" }), ["Période", "approuvée", "rouverte"]);
  });
}

// ---------- Productivité par employés (lib/productiviteVisuel.js) ----------
{
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const heures = Object.fromEntries(["lun", "mar", "mer", "jeu", "ven"].map((j) => [j, { ouverture: "08:00", fermeture: "17:00" }])), diner = { debut: "12:00", fin: "13:00" };
  const params = { heuresAttendues: 8, coutHoraire: 50, tauxHoraireClient: 100 };
  const m = (o) => ({ entrees: [], entreesInternes: [], heuresPoinconnees: 0, heuresInternes: 0, heuresReelles: null, ...o });
  const ali = statsEmploye(m({ entrees: [{}], entreesInternes: [{}], heuresPoinconnees: 6, heuresInternes: 1 }), params);
  const bea = statsEmploye(m({ entrees: [{}], heuresPoinconnees: 4 }), params);
  const cam = statsEmploye(m({}), params);
  const dan = statsEmploye(m({ heuresReelles: 5 }), params); // a travaillé sans poinçonner

  test("productivité : chiffres d'un employé", () => {
    assert.equal(ali.absent, false);
    assert.equal(ali.cout, 400); // 8 h × 50 $
    assert.equal(ali.revenu, 600); // 6 h sur les bons × 100 $
    assert.equal(ali.marge, 200);
    assert.equal(ali.ratio, 87.5); // (6 + 1) ÷ 8
    assert.equal(ali.niveau, "MOYEN");
    assert.equal(ali.nonPoinconne, 1);
    assert.equal(ali.coutInternes, 50);
    assert.equal(bea.niveau, "FAIBLE");
    assert.equal(cam.absent, true);
    assert.equal(cam.cout, 0);
    assert.equal(cam.ratio, null);
    assert.equal(dan.absent, false);
    assert.equal(dan.heuresJour, 5);
    assert.equal(dan.cout, 250);
    assert.equal(niveauRatio(90), "BON");
    assert.equal(niveauRatio(75), "MOYEN");
  });

  test("productivité : la journée en cours ne compte que jusqu'à maintenant", () => {
    // 3 h à venir, 4 h poinçonnées sur 8 : 5 h payées, dont 1 h sans poinçon
    const s = statsEmploye(m({ entrees: [{}], heuresPoinconnees: 4 }), { ...params, reste: 3 });
    assert.deepEqual([s.heuresJour, s.payees, s.nonPoinconne, s.cout, s.ratio], [8, 5, 1, 250, 80]);
    // Déjà tout son temps, ou des heures entrées à la main : rien à retrancher
    assert.equal(statsEmploye(m({ entrees: [{}], heuresPoinconnees: 7 }), { ...params, reste: 3 }).payees, 7);
    assert.equal(statsEmploye(m({ heuresReelles: 5 }), { ...params, reste: 3 }).payees, 5);
    const maintenant = (h) => new Date(`2027-01-12T${h}:00Z`), avenir = (h, jour = "2027-01-12") => heuresAVenir(jour, { heures, diner, aujourdhui: "2027-01-12", maintenant: maintenant(h) });
    assert.equal(avenir("15:00"), 6); // de 10 h à 17 h, moins le dîner
    assert.equal(avenir("17:30"), 4); // 12 h 30 : le reste du dîner, puis 13 h à 17 h
    assert.equal(avenir("23:00"), 0); // après la fermeture
    assert.equal(avenir("15:00", "2027-01-11"), 0); // une journée passée
    // Un poinçon : en marche, jusqu'à maintenant ; oublié, jusqu'à la fermeture
    const fin = (debut, o = {}) => finComptee({ debut, fin: null, ...o }, { heures, aujourdhui: "2027-01-12", maintenant: maintenant("15:00") }).toISOString().slice(5, 16);
    assert.equal(fin("2027-01-12T13:00:00Z"), "01-12T15:00");
    assert.equal(fin("2027-01-11T18:00:00Z"), "01-11T22:00");
    assert.equal(fin("2027-01-11T23:00:00Z"), "01-12T00:00"); // commencé après la fermeture : une heure
    assert.equal(fin("2027-01-09T15:00:00Z"), "01-09T16:00"); // un samedi, fermé
    assert.equal(fin("2027-01-11T18:00:00Z", { fin: "2027-01-11T19:00:00Z" }), "01-11T19:00");
  });

  test("productivité : heures tapées à la main", () => {
    assert.deepEqual(["7,5", "7.5", "7 h 30", "7:30", "8h", "45 min", "0", "24"].map(lireHeures), [7.5, 7.5, 7.5, 7.5, 8, 0.75, 0, 24]);
    assert.deepEqual(["", "abc", "25", "7 h 75", "-2", null].map(lireHeures), [null, null, null, null, null, null]);
  });

  test("productivité : répartition de la journée", () => {
    assert.deepEqual(repartitionJour(ali).map((r) => [r.cle, r.heures, r.pour]), [["BONS", 6, 75], ["INTERNES", 1, 12.5], ["NON_POINCONNE", 1, 12.5]]);
    // Plus d'heures poinçonnées que prévu : la barre se rapporte au plus grand
    const long = statsEmploye(m({ entrees: [{}], heuresPoinconnees: 10 }), params);
    assert.deepEqual(repartitionJour(long).map((r) => [r.cle, r.pour]), [["BONS", 100]]);
  });

  test("productivité : l'équipe et la phrase de l'en-tête", () => {
    const r = resumeEquipe([ali, bea, cam, dan]);
    assert.equal(r.presents, 3);
    assert.equal(r.absents, 1);
    assert.equal(r.revenu, 1000);
    assert.equal(r.cout, 1050);
    assert.equal(r.marge, -50);
    assert.equal(Math.round(r.margePct), -5);
    assert.equal(Math.round(r.ratio), 52); // (7 + 4 + 0) ÷ (8 + 8 + 5)
    assert.equal(heuresMinutes(1.5), "1h30");
    assert.equal(heuresMinutes(2.999), "3h00");
    // Au dollar : 100,40 $ − 60,50 $ s'écrit 100 $ − 61 $ = 39 $
    const s = resumeEquipe([{ ...ali, revenu: 100.4, cout: 60.5 }]);
    assert.deepEqual([s.revenu, s.cout, s.marge], [100, 61, 39]);
    assert.equal(t(phraseJour({ jour: "2027-01-11", aujourdhui: "2027-01-12", resume: r, nbTravail: 0, oublis: 1 })),
      "Lundi 11 janvier : 3 personnes au poste, 10 h sur les bons. 52 % de leur journée est poinçonnée. 1 poinçon est resté ouvert ou trop long.");
    assert.equal(t(phraseJour({ jour: "2027-01-12", aujourdhui: "2027-01-12", resume: r, nbTravail: 2, oublis: 0 })),
      "Aujourd'hui, mardi 12 janvier : 2 personnes au travail sur 3, 10 h sur les bons. 52 % de leur journée est poinçonnée.");
    assert.equal(t(phraseJour({ jour: "2027-01-10", aujourdhui: "2027-01-12", resume: resumeEquipe([cam]), nbTravail: 0, oublis: 0 })), "Dimanche 10 janvier : personne n'a poinçonné.");
    assert.equal(t(phraseJour({ jour: "2027-01-12", aujourdhui: "2027-01-12", resume: resumeEquipe([cam]), nbTravail: 0, oublis: 0 })), "Aujourd'hui, mardi 12 janvier : personne n'a encore poinçonné.");
  });

  // Une journée : Ali au travail (deux bons, l'interne), Béa a fini, Cam absent, Dan sans poinçon, Eve à vérifier
  const x = (id, a, b, bon, o = {}) => ({ id, debut: `2027-01-12T${a}:00.000Z`, fin: b && `2027-01-12T${b}:00.000Z`, jusqua: `2027-01-12T${b || "17:00"}:00.000Z`, heures: 1, marche: !b, genre: bon ? "bon" : "interne", travail: bon ? "Freins" : "Ménage", ...(bon ? { bon: { id: bon, numero: bon } } : { tacheId: "t1" }), ...o });
  const p = (nom, s, o = {}) => ({ id: nom, nom: `${nom} Roy`, ...s, compte: true, entrees: [], taches: [], oublis: [], auTravail: false, ...o });
  const equipe = [
    p("Dan", dan), p("Cam", cam),
    p("Ali", ali, { auTravail: true, entrees: [x("1", "13:00", "15:00", "b1", { heures: 2 }), x("2", "15:30", null, "b2")], taches: [x("3", "15:00", "15:30", null, { heures: 0.5 })] }),
    p("Béa", bea, { entrees: [x("4", "13:30", "15:00", "b2", { heures: 1.5 })] }),
    p("Eve", cam, { oublis: [{}] }),
  ];

  test("productivité : où en est chacun, et l'ordre de la liste", () => {
    assert.deepEqual(equipe.map(etatJour), ["FAIT", "ABSENT", "LA", "FAIT", "VOIR"]);
    assert.deepEqual([nomEtat("FAIT", { ceJour: true }), nomEtat("FAIT"), nomEtat("LA", { ceJour: true })], ["Rien en cours", "A travaillé", "Au travail"]);
    const noms = (tri) => ordonnerJour(equipe, tri).map((e) => e.id).join(" ");
    assert.equal(noms(), "Eve Ali Béa Dan Cam");
    assert.equal(noms("MARGE"), "Ali Béa Dan Cam Eve"); // 200, 0, −250 ; les absents à la fin
    assert.equal(noms("PRESENCE"), "Ali Béa Dan Cam Eve");
    assert.equal(noms("COUT"), "Ali Béa Dan Cam Eve");
  });

  test("productivité : la journée heure par heure, et bon par bon", () => {
    const fenetre = fenetreJour("2027-01-12", heures, equipe);
    assert.deepEqual([fenetre.debut, fenetre.fin], [7, 18]);
    assert.deepEqual(segmentsJour(equipe[2], "2027-01-12", { debut: 8, fin: 18 }).map((s) => [s.id, Math.round(s.a), Math.round(s.b)]), [["1", 0, 20], ["3", 20, 25], ["2", 25, 40]]);
    const { bons, internes } = travauxDuJour(equipe);
    assert.deepEqual(bons.map((g) => [g.bon.id, g.heures, g.lignes.map((l) => l.id).join(), g.gens.map((e) => e.id).join()]), [["b2", 2.5, "4,2", "Béa,Ali"], ["b1", 2, "1", "Ali"]]);
    assert.deepEqual(internes.map((g) => [g.tache.nom, g.heures]), [["Ménage", 0.5]]);
  });

  test("productivité : une couleur par bon et par tâche", () => {
    const bon = (id, no, debut, rang = 1) => ({ genre: "bon", id, bon: { id: `b${no}`, numero: String(no) }, rang, debut: `2027-01-12T${debut}:00Z` });
    const tache = (id, tacheId, debut) => ({ genre: "interne", id, tacheId, debut: `2027-01-12T${debut}:00Z` });
    const de = (personnes) => new Map(colorerJour(personnes).flatMap((p) => [...p.entrees, ...p.taches]).map((x) => [x.id, x.couleur]));
    const ali = { id: "Ali", entrees: [bon("1", 1, "13:00"), bon("2", 1, "14:00", 2), bon("5", 1, "18:00", 3)], taches: [tache("3", "menage", "15:00")] };
    const bea = { id: "Béa", entrees: [bon("4", 2, "13:30"), bon("6", 1, "19:00")], taches: [tache("7", "menage", "16:00"), tache("8", "formation", "17:00")] };
    const c = de([ali, bea]);
    // Le même bon, la même couleur chez tout le monde ; une nuance par tâche
    assert.equal(c.get("1").base, COULEURS_TRAVAUX[0]);
    assert.deepEqual(c.get("6"), c.get("1"));
    assert.equal(new Set(["1", "2", "5"].map((id) => c.get(id).teinte)).size, 3);
    assert.equal(new Set(["1", "2", "5"].map((id) => c.get(id).base)).size, 1);
    // Les autres bons et chaque tâche interne : la leur, dans l'ordre de la journée
    assert.deepEqual(["1", "4", "3", "8"].map((id) => COULEURS_TRAVAUX.indexOf(c.get(id).base)), [0, 1, 2, 3]);
    assert.equal(c.get("7").base, c.get("3").base);
    // Un bon commencé plus tard ne change pas les autres
    const apres = de([ali, { ...bea, entrees: [...bea.entrees, bon("9", 3, "20:00")] }]);
    for (const [id, couleur] of c) assert.deepEqual(apres.get(id), couleur);
    // Une grosse journée : toujours des couleurs, vingt-quatre différentes, jamais de gris
    const grosse = [...de([{ id: "Dan", entrees: Array.from({ length: 24 }, (_, i) => bon(`x${i}`, 100 + i, `${String(i).padStart(2, "0")}:00`)), taches: [] }]).values()];
    assert.equal(new Set(grosse.map((x) => `${x.base}${x.double}`)).size, 24);
    for (const x of COULEURS_TRAVAUX) { const v = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16)); assert.ok(Math.max(...v) - Math.min(...v) > 80, x); }
  });

  test("productivité : les chronomètres du bandeau", () => {
    const [a, b, d, c] = montresJour(equipe);
    assert.deepEqual([a.id, t(a.texte), a.pct, a.marche, a.arcs.map((r) => [r.de, r.a])], ["Ali", "88 %", 87.5, true, [[0, 75], [75, 87.5]]]);
    assert.deepEqual([b.id, t(b.texte), t(b.sous)], ["Béa", "50 %", "4 h"]);
    assert.deepEqual([d.id, t(d.texte), d.arcs.length], ["Dan", "0 %", 0]);
    assert.deepEqual([c.eteint, c.texte], [true, "—"]);
    assert.equal(montresJour([...equipe, ...equipe]).length, 5);
    assert.ok(montresJour(equipe).at(-1).voir);
  });

  test("productivité : où proposer un poinçon ajouté", () => {
    const temps = { heures, aujourdhui: "2027-01-12", maintenant: new Date("2027-01-12T21:00:00Z") };
    assert.deepEqual(trouLibre(equipe[2], "2027-01-12", temps), { debut: "12:00", fin: "16:00" }); // Ali : jusqu'à maintenant
    assert.deepEqual(trouLibre(null, "2027-01-11", temps), { debut: "08:00", fin: "17:00" });
    assert.equal(trouLibre(p("Zoé", ali, { entrees: [x("5", "13:00", "21:00", "b1")] }), "2027-01-12", temps), null);
  });
}

// ---------- Factures (lib/facturesVisuel.js) ----------
{
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const maintenant = new Date("2026-11-30T17:00:00Z");
  const il = (jours) => new Date(maintenant.getTime() - jours * 86400000).toISOString();
  const fac = (id, o) => ({ id, numero: `F-2026-${id}`, statut: "IMPAYEE", totalAvecTaxes: 100, montantPaye: 0, dateEmission: il(2), bon: { id: `b${id}` }, client: `${id} Roy`, ...o });
  const liste = [
    fac("001", { dateEmission: il(3) }), // à payer
    fac("002", { dateEmission: il(45), totalAvecTaxes: 200, montantPaye: 50 }), // en retard, partiel
    fac("003", { dateEmission: il(75), totalAvecTaxes: 300 }),
    fac("004", { dateEmission: il(120), totalAvecTaxes: 400 }),
    fac("005", { totalAvecTaxes: -80 }), // retour à remettre
    fac("006", { statut: "PAYEE", totalAvecTaxes: 150, montantPaye: 150, dateEmission: il(1) }),
    fac("007", { statut: "ANNULEE", totalAvecTaxes: 90, dateEmission: il(5) }),
  ];

  test("factures : état et tranche d'âge", () => {
    assert.deepEqual(liste.map((f) => etatFacture(f, maintenant)), ["A_PAYER", "RETARD", "RETARD", "RETARD", "RETOUR", "PAYEE", "ANNULEE"]);
    assert.deepEqual([0, 30, 31, 60, 61, 90, 91, 400].map(trancheAge), ["J30", "J30", "J60", "J60", "J90", "J90", "PLUS", "PLUS"]);
    assert.equal(soldeFacture(liste[1]), 150);
    assert.equal(ageLisible(0), "aujourd'hui");
    assert.equal(ageLisible(12), "il y a 12 jours");
  });

  test("factures : vues, sous-filtres et groupes par tranche", () => {
    const ids = (l) => l.map((f) => f.id);
    assert.deepEqual(ids(filtrerFactures(liste, { vue: "IMPAYEE" }, maintenant)), ["001", "002", "003", "004", "005"]);
    assert.deepEqual(ids(filtrerFactures(liste, { vue: "IMPAYEE", filtre: "J60" }, maintenant)), ["002"]);
    assert.deepEqual(ids(filtrerFactures(liste, { vue: "IMPAYEE", filtre: "PARTIEL" }, maintenant)), ["002"]);
    assert.deepEqual(ids(filtrerFactures(liste, { vue: "IMPAYEE", filtre: "RETOUR" }, maintenant)), ["005"]);
    assert.deepEqual(ids(filtrerFactures(liste, { vue: "PAYEE" }, maintenant)), ["006"]);
    assert.equal(filtrerFactures(liste, { vue: "TOUTES" }, maintenant).length, 7);
    // La plus vieille tranche d'abord, les retours à la fin
    assert.deepEqual(groupesImpayees(filtrerFactures(liste, { vue: "IMPAYEE" }, maintenant), maintenant).map((g) => [g.cle, ids(g.elements), g.solde]),
      [["PLUS", ["004"], 400], ["J90", ["003"], 300], ["J60", ["002"], 150], ["J30", ["001"], 100], ["RETOUR", ["005"], -80]]);
  });

  test("factures : chiffres du sélecteur et phrase de l'en-tête", () => {
    // Mois passés : 3 payées et 1 annulée, plus les impayées (déjà comptées dans la page)
    const moisAnciens = [{ cle: "2026-10", statuts: { PAYEE: { nombre: 3, total: 600 }, ANNULEE: { nombre: 1, total: 50 }, IMPAYEE: { nombre: 1, total: 200 } } },
      { cle: "2026-09", statuts: { IMPAYEE: { nombre: 1, total: 300 } } }, { cle: "2026-07", statuts: { IMPAYEE: { nombre: 1, total: 400 } } }];
    const r = resumeFactures(liste, moisAnciens, { encaisse: 1234.5, maintenant });
    assert.deepEqual([r.IMPAYEE.n, r.IMPAYEE.total], [5, 950]); // soldes : 100 + 150 + 300 + 400
    assert.deepEqual([r.PAYEE.n, r.PAYEE.total], [4, 750]);
    assert.deepEqual([r.ANNULEE.n, r.ANNULEE.total], [2, 140]);
    assert.equal(r.TOUTES.n, 4 + 7); // ce mois-ci (001, 005, 006, 007) et les mois passés, tous statuts
    assert.deepEqual([r.retard.n, r.retard.total, r.partiel, r.retour.n, r.retour.total], [3, 850, 1, 1, 80]);
    assert.deepEqual(Object.values(r.tranches).map((x) => x.n), [1, 1, 1, 1]);
    // Qui relancer en premier : la plus ancienne ; sinon la prochaine échéance
    const premiere = ordonnerImpayees(liste, maintenant)[0];
    assert.equal(t(phraseFactures(r, premiere, "Julie Côté", maintenant)),
      `À relancer en premier : Julie Côté, 400 $ en retard de ${joursRetard(premiere, maintenant)} jours · 1 retour à remettre au client.`);
    const seule = [liste[0]];
    assert.match(t(phraseFactures(resumeFactures(seule, [], { maintenant }), seule[0], "Jean Roy", maintenant)), /^Aucune facture en retard. Prochaine échéance : Jean Roy, 100 \$ le \d+ décembre\.$/);
    assert.equal(phraseFactures(resumeFactures([liste[5]], [], { maintenant }), undefined, "", maintenant), "Toutes les factures sont payées.");
    assert.equal(phraseFactures(resumeFactures([], [], { maintenant }), undefined, "", maintenant), "Aucune facture pour le moment.");
  });

  test("factures : échéance à 30 jours, en jours du calendrier", () => {
    const ids = (l) => l.map((x) => x.id);
    // Émise le 31 octobre à 22 h (déjà le 1er novembre à Londres)
    const f = { statut: "IMPAYEE", totalAvecTaxes: 10, montantPaye: 0, dateEmission: new Date("2026-11-01T02:00:00Z") };
    assert.equal(echeanceFacture(f).toISOString().slice(0, 10), "2026-11-30");
    const le = (jour) => new Date(`${jour}T23:30:00-05:00`);
    assert.deepEqual([joursRetard(f, le("2026-11-30")), etatFacture(f, le("2026-11-30"))], [0, "A_PAYER"]);
    assert.deepEqual([joursRetard(f, le("2026-12-01")), etatFacture(f, le("2026-12-01"))], [1, "RETARD"]);
    // La liste de travail : la plus ancienne d'abord, le retour à la fin ; « En retard » filtre toutes les tranches de plus de 30 jours
    assert.deepEqual(ids(ordonnerImpayees(filtrerFactures(liste, { vue: "IMPAYEE" }, maintenant), maintenant)), ["004", "003", "002", "001", "005"]);
    assert.deepEqual(ids(filtrerFactures(liste, { vue: "IMPAYEE", filtre: "RETARD" }, maintenant)).sort(), ["002", "003", "004"]);
  });

  test("factures : douze derniers mois et variation", () => {
    const mois = (cle, total) => ({ cle, statuts: { PAYEE: { nombre: 1, total }, ANNULEE: { nombre: 1, total: 999 } } });
    const a = facturationAnnee(liste, [mois("2026-10", 600), mois("2026-02", 400), mois("2025-11", 5000)], maintenant);
    const novembre = resumeFactures(liste, [], { maintenant }).moisCourant.total;
    assert.deepEqual([a.mois.length, a.mois[0].cle, a.mois[11]], [12, "2025-12", { cle: "2026-11", total: novembre }]);
    assert.equal(a.total, 1000 + novembre); // sans les annulées ni novembre 2025
    assert.equal(a.moyenne, Math.round((a.total / 10) * 100) / 100); // depuis février, premier mois facturé
    assert.deepEqual(facturationAnnee([], [], maintenant).moyenne, 0);
    assert.deepEqual([variation(150, 100), variation(50, 100), variation(50, 0)], [50, -50, null]);
  });
}

{
  // Aperçu d'une facture : mêmes lignes que la facture imprimée
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const piece = (nom, numero, qte, prix, plus = {}) => ({ piece: { nom, numero }, qte, prix, ...plus });
  const tache = (description, plus = {}) => ({ description, categorieRevenu: "MAIN_OEUVRE", pieces: [], entreesTemps: [], ...plus });
  const facture = { tauxHoraireUtilise: 100, totalMaterielAtelier: 0, totalFacture: 0, tpsMontant: 0, tvqMontant: 0, totalAvecTaxes: 0 };
  const somme = (lignes) => Math.round(lignes.reduce((s, l) => s + (l.montant || 0), 0) * 100) / 100;
  const vue = (lignes) => lignes.map((l) => [l.titre || l.libelle, l.qte, l.montant === undefined ? undefined : Math.round(l.montant * 100) / 100].filter((x) => x !== undefined));
  const freins = tache("Freins avant", { entreesTemps: [{ debut: "2026-11-30T14:00:00Z", fin: "2026-11-30T15:30:00Z" }, { debut: "2026-11-30T16:00:00Z", fin: null }], notes: "Disques usés", pieces: [piece("Plaquettes", "PF-1", 2, 40)] });
  const pose = tache("Pose de pneus", { categorieRevenu: "PIECES", factureQte: 4, facturePrixUnitaire: 25 });

  test("aperçu de facture : travaux, notes, pièces et prix fixes", () => {
    const lignes = lignesFacture({ problemes: [freins, pose] }, { ...facture, totalMaterielAtelier: 12.5 }, {});
    assert.deepEqual(vue(lignes).map((l) => l.map((x) => (typeof x === "string" ? t(x) : x))), [["Freins avant", "1h30", 150], ["Disques usés"], ["PF-1 — Plaquettes", "2", 80], ["Pose de pneus", "4", 100], [lignes.at(-1).titre, 12.5]]);
    assert.equal(lignes[1].note, true);
    assert.equal(somme(lignes), 342.5); // le sous-total de la facture
  });

  test("aperçu de facture : pièces dans leur section (comptoir, réglage)", () => {
    const vente = tache("Vente au comptoir", { pieces: [piece("Filtre", "FH-1", 1, 12.99)] });
    assert.deepEqual(vue(lignesFacture({ comptoir: true, problemes: [vente] }, facture, {})), [["Pièces"], ["FH-1 — Filtre", "1", 12.99]]);
    assert.deepEqual(vue(lignesFacture({ problemes: [freins] }, facture, { piecesEnHautDuBon: true })).map((l) => l[0]), ["Freins avant", "Disques usés", "Pièces", "PF-1 — Plaquettes"]);
  });

  test("aperçu de facture : retour, escompte et taxes", () => {
    const retour = lignesFacture({ problemes: [tache("Retour", { pieces: [piece("Alternateur", "ALT-1", -1, 200, { retourDeId: "x", retourFacture: "FAC-002", defectueuse: true })] })] }, facture, {});
    assert.equal(retour[1].libelle, "Retour : ALT-1 — Alternateur (facture FAC-002) — défectueuse");
    assert.equal(retour[1].montant, -200);
    const x = totauxFacture({ escomptePourcent: 10 }, { ...facture, totalFacture: 90, escompteApplique: 10, tpsMontant: 4.5, tvqMontant: 8.98, totalAvecTaxes: 103.48 });
    assert.deepEqual([x.sousTotal, x.escompte.montant, x.taxes, x.total], [100, 10, true, 103.48]);
    const interne = totauxFacture({ vehiculeVenteId: "v" }, { ...facture, totalFacture: 90, totalAvecTaxes: 90 });
    assert.deepEqual([interne.sousTotal, interne.escompte, interne.taxes], [90, null, false]);
  });
}

{
  test("ordre des tâches : monter et descendre", () => {
    const ids = ["a", "b", "c"];
    assert.deepEqual(deplacerTache(ids, "c", -1), ["a", "c", "b"]);
    assert.deepEqual(deplacerTache(ids, "a", 1), ["b", "a", "c"]);
    assert.equal(deplacerTache(ids, "a", -1), ids); // déjà en haut
    assert.equal(deplacerTache(ids, "c", 1), ids); // déjà en bas
    assert.equal(deplacerTache(ids, "z", 1), ids);
    assert.deepEqual(ids, ["a", "b", "c"]); // liste d'origine intacte
    assert.deepEqual(ORDRE_TACHES, [{ ordre: { sort: "asc", nulls: "last" } }, { id: "asc" }]);
  });

  test("ordre des tâches : les lignes de pièces gardent leur place", () => {
    const estTache = (id) => id.startsWith("t");
    assert.deepEqual(ordreDesLignes(["p1", "t1", "t2", "p2", "t3"], ["t3", "t1", "t2"], estTache),
      [{ id: "p1", ordre: 1 }, { id: "t3", ordre: 2 }, { id: "t1", ordre: 3 }, { id: "p2", ordre: 4 }, { id: "t2", ordre: 5 }]);
    // Numéros qui se suivent : 1, 2, 3…
    assert.deepEqual(ordreDesLignes(["t1", "t2"], ["t2", "t1"], estTache).map((l) => l.ordre), [1, 2]);
    // Liste qui ne correspond plus aux tâches du bon : refusée
    assert.equal(ordreDesLignes(["t1", "t2"], ["t1"], estTache), null);
    assert.equal(ordreDesLignes(["t1", "t2"], ["t1", "t1"], estTache), null);
    assert.equal(ordreDesLignes(["t1", "t2"], ["t1", "t9"], estTache), null);
    assert.equal(ordreDesLignes(["t1", "p1"], ["t1", "p1"], estTache), null);
  });
}

{
  const t = (x) => x.replace(/\u00a0/g, " ");
  const maintenant = new Date("2026-11-30T15:00:00Z");
  const jour = (j) => new Date(maintenant.getTime() - j * 86400000);
  const f = (id, nom) => ({ fournisseurId: id, fournisseur: { nom } });
  const commandes = [
    { id: "c1", numero: "CMD-001", statut: "BROUILLON", creeLe: jour(1), ...f("f1", "Pièces VR Plus"), lignes: [{ qteCommandee: 2, qteRecue: 0, coutUnitaire: 10 }] },
    { id: "c2", numero: "CMD-002", statut: "ENVOYEE", creeLe: jour(12), dateEnvoi: jour(10), ...f("f1", "Pièces VR Plus"), lignes: [{ qteCommandee: 4, qteRecue: 0, coutUnitaire: 25 }] },
    { id: "c3", numero: "CMD-003", statut: "ENVOYEE", creeLe: jour(2), dateEnvoi: jour(2), ...f("f2", "Dometic"), lignes: [{ qteCommandee: 1, qteRecue: 0, coutUnitaire: 300 }, { qteCommandee: 3, qteRecue: 0, coutUnitaire: 5 }] },
    { id: "c4", numero: "CMD-004", statut: "RECUE_PARTIELLE", creeLe: jour(5), dateEnvoi: jour(4), ...f("f2", "Dometic"), lignes: [{ qteCommandee: 6, qteRecue: 4, coutUnitaire: 10 }] },
    { id: "c5", numero: "CMD-005", statut: "RECUE", creeLe: jour(20), dateEnvoi: jour(19), ...f("f3", "Atwood"), lignes: [{ qteCommandee: 2, qteRecue: 2, coutUnitaire: 50 }] },
    { id: "c6", numero: "CMD-006", statut: "ANNULEE", creeLe: jour(30), ...f("f3", "Atwood"), lignes: [] },
  ];

  test("commandes : totaux, reste à recevoir, relance", () => {
    assert.equal(totalCommande(commandes[2]), 315);
    assert.equal(resteARecevoir(commandes[3]), 2);
    assert.equal(joursDepuis(jour(10), maintenant), 10);
    assert.equal(aRelancerCommande(commandes[1], maintenant), true); // passée il y a 10 jours
    assert.equal(aRelancerCommande(commandes[2], maintenant), false); // il y a 2 jours
    assert.equal(aRelancerCommande(commandes[0], maintenant), false); // brouillon
    assert.equal(aRelancerCommande(commandes[4], maintenant), false); // reçue
    assert.equal(texteDepuis(commandes[0], maintenant), "Brouillon commencé hier");
    assert.equal(texteDepuis(commandes[1], maintenant), "Passée il y a 10 jours");
    // Avec le délai habituel du fournisseur, c'est lui qui décide
    assert.equal(aRelancerCommande({ ...commandes[1], retard: 0, relance: false }, maintenant), false);
    assert.equal(aRelancerCommande({ ...commandes[2], retard: 1, relance: false }, maintenant), true);
    assert.equal(aRelancerCommande({ ...commandes[4], retard: 1 }, maintenant), false);
  });

  test("commandes : filtres et ordre de la liste", () => {
    const ids = (l) => l.map((c) => c.id);
    // En cours : reçue en partie, puis en route (la plus ancienne d'abord), puis brouillons
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "encours" }, maintenant)), ["c4", "c2", "c3", "c1"]);
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "encours", etat: "RELANCER" }, maintenant)), ["c2"]);
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "encours", etat: "BROUILLON" }, maintenant)), ["c1"]);
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "encours", etat: "ROUTE" }, maintenant)), ["c4", "c2", "c3"]);
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "encours", fournisseurId: "f2" }, maintenant)), ["c4", "c3"]);
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "recues" }, maintenant)), ["c5"]);
    assert.deepEqual(ids(filtrerCommandes(commandes, { vue: "toutes" }, maintenant)), ["c4", "c2", "c3", "c1", "c5", "c6"]);
  });

  test("commandes : chiffres et phrase de l'en-tête", () => {
    const r = resumeCommandes(commandes, { aCommander: 5, maintenant });
    assert.deepEqual(r.vues.encours, { n: 4, total: 495 });
    assert.deepEqual(r.vues.recues, { n: 1, total: 100 });
    assert.deepEqual([r.relancer.n, r.enRoute.n, r.piecesEnRoute], [1, 3, 10]);
    assert.deepEqual(CHOIX_LISTE.map((x) => `${x.nom} ${nombreChoix(r, x)}`), ["En cours 4", "À envoyer 1", "En route 3", "À relancer 1", "Reçue en partie 1", "Reçues 1", "Annulées 1", "Toutes 6"]);
    assert.equal(phraseCommandes(r), "3 commandes en route (10 pièces attendues), dont 1 à relancer. 1 commande à envoyer et 5 pièces à commander.");
    assert.equal(phraseCommandes(resumeCommandes([], { maintenant })), "Aucune livraison attendue. Rien à commander.");
  });

  test("commandes : colonnes, cartes et recherche", () => {
    assert.deepEqual(commandes.map(colonneCommande), ["BROUILLON", "ROUTE", "ROUTE", "ROUTE", "RECUE", null]);
    const carte = (c) => { const x = carteCommande(c, maintenant); return `${x.gauche} | ${t(x.droite)}${x.alerte ? " !" : ""}`; };
    assert.equal(carte(commandes[0]), "2 pièces | 20 $");
    assert.equal(carte({ ...commandes[0], lignes: [] }), "aucune pièce | ");
    assert.equal(carte(commandes[1]), "4 pièces | À relancer !");
    assert.equal(carte(commandes[3]), "4 sur 6 reçues | 60 $");
    const mots = motsCommande({ ...commandes[0], note: "Urgent", lignes: [{ piece: { nom: "Auvent", numero: "AV-1" }, numeroFournisseur: "DOM-9" }], bons: [{ numero: "0042" }] }).join(" ");
    for (const m of ["CMD-001", "Urgent", "Auvent", "AV-1", "DOM-9", "bon 0042"]) assert.ok(mots.includes(m), m);
  });

  test("commandes : pièces à commander, par fournisseur", () => {
    const p = (id, fournisseurId, o = {}) => ({ id, nom: id, fournisseurId, reste: 1, qteMin: 2, qte: 2, coutant: 10, prix: [], raison: "SEUIL", joursRestants: null, parMois: 0, ...o });
    const pieces = [p("a", "f1"), p("b", "f2", { reste: 0, prix: [{ id: "f2", cout: 4 }, { id: "f1", cout: 5 }] }), p("c", null), p("d", "f1", { qte: 1 })];
    const vus = (chez) => groupesACommander(pieces, chez, { f1: "A", f2: "B" }).map((g) => `${g.fournisseurId} ${g.pieces.map((x) => x.id).join("")} ${g.total} ${g.epuisees}`);
    // Celui qui a une pièce épuisée d'abord ; sans fournisseur à la fin
    assert.deepEqual(vus({}), ["f2 b 8 1", "f1 ad 30 0", "null c 20 0"]);
    // Déplacée chez un autre : à son prix à lui
    assert.deepEqual(vus({ b: "f1", c: "f2" }), ["f1 abd 40 1", "f2 c 20 0"]);
    assert.deepEqual(raisonCommander(pieces[0]), { texte: "reste 1, minimum 2", alerte: false });
    assert.deepEqual(raisonCommander(pieces[1]), { texte: "épuisée", alerte: true });
    assert.deepEqual(raisonCommander(p("e", "f1", { raison: "VENTES", joursRestants: 3, parMois: 9 })), { texte: "reste 1, pour 3 jours", alerte: true });
    assert.deepEqual(raisonCommander(p("e", "f1", { reste: 0, joursRestants: 0, parMois: 4.2 })), { texte: "épuisée, 4 vendues par mois", alerte: true });
  });

  test("commande : étapes et phrase de la fiche", () => {
    const etats = (s) => etapesCommande(s).map((e) => `${e.cle}:${e.etat}`).join(" ");
    assert.equal(etats("ENVOYEE"), "BROUILLON:fait ENVOYEE:actuel RECUE_PARTIELLE:a-venir RECUE:a-venir");
    assert.equal(etats("RECUE"), "BROUILLON:fait ENVOYEE:fait RECUE_PARTIELLE:fait RECUE:actuel");
    assert.equal(etats("ANNULEE"), "BROUILLON:fait ANNULEE:actuel");
    const p = (c, o = {}) => t(phraseCommande(c, { maintenant, ...o }));
    assert.equal(p(commandes[0]), "Brouillon chez Pièces VR Plus : 2 pièces (20,00 $ avant taxes), à passer chez le fournisseur.");
    assert.equal(p({ ...commandes[0], lignes: [] }), "Brouillon vide : ajoute les pièces à commander chez Pièces VR Plus.");
    assert.equal(p(commandes[1]), "Passée chez Pièces VR Plus il y a 10 jours : 4 pièces attendues (100,00 $ avant taxes). À relancer : toujours pas reçue.");
    assert.equal(p(commandes[3], { reception: { n: 1, total: 45.99 } }), "4 pièces sur 6 reçues de Dometic, 2 encore attendues. 1 réception (45,99 $ taxes incluses).");
    assert.equal(p(commandes[4], { reception: { n: 2, total: 114.98 } }), "Tout est reçu : 2 pièces de Atwood. 2 réceptions (114,98 $ taxes incluses).");
    assert.equal(p({ ...commandes[3], statut: "RECUE" }), "Close sans le reste : 4 pièces sur 6 de Dometic.");
    assert.equal(p(commandes[5]), "Commande annulée chez Atwood.");
  });
}

{
  const jour = (j) => new Date(Date.UTC(2026, 10, 30) - j * 86400000);
  const travaux = preparerHistorique([
    { id: "1", bonId: "b1", description: "Changement d'huile et filtre", heures: 0.8, date: jour(5), marque: "Ford" },
    { id: "2", bonId: "b2", description: "Chgt huile + filtre", heures: 1.0, date: jour(10), marque: "Ford" },
    { id: "3", bonId: "b3", description: "Changement huile filtre", heures: 1.2, date: jour(20), marque: "Ford" },
    { id: "4", bonId: "b4", description: "Changement d'huile et filtre", heures: 1.0, date: jour(30), marque: "Jayco" },
    { id: "5", bonId: "b5", description: "Remplacement plaquettes de frein avant", heures: 1.5, date: jour(3), marque: "Ford" },
    { id: "6", bonId: "b6", description: "Plaquettes frein AV", heures: 2.1, date: jour(40), marque: "Ford" },
    { id: "7", bonId: "b7", description: "Remplacer batterie", heures: 0.4, date: jour(8), marque: "Ford" },
    { id: "8", bonId: "b8", description: "Hivernisation VR", heures: 2, date: jour(60), marque: "Jayco" },
    { id: "9", bonId: "b9", description: "Hivernisation roulotte", heures: 2.5, date: jour(61), marque: "Jayco" },
    { id: "10", bonId: "b10", description: "Hivernisation", heures: 3, date: jour(62), marque: "Jayco" },
    { id: "11", bonId: "b11", description: "Poinçon oublié", heures: 0.01, date: jour(1) }, // écarté : trop court
    { id: "12", bonId: "b12", description: "Nettoyage", heures: 80, date: jour(1) }, // écarté : aberrant
  ]);

  test("barème : mots-clés et ressemblance", () => {
    assert.deepEqual([...motsCles("Changement d'huile et filtre")], ["remplacer", "huile", "filtre"]);
    assert.deepEqual([...motsCles("Chgt huile + filtre")], ["remplacer", "huile", "filtre"]);
    assert.deepEqual([...motsCles("Plaquettes frein AV")], ["plaquette", "frein", "avant"]);
    assert.ok(ressemblance(motsCles("Changement d'huile"), motsCles("Vidange huile")) >= 0.6);
    assert.ok(ressemblance(motsCles("Hivernisation VR"), motsCles("Hivernisation roulotte")) >= 0.6);
    assert.ok(ressemblance(motsCles("Remplacer batterie"), motsCles("Remplacer pneus")) < 0.6);
    assert.equal(travaux.length, 10); // poinçon oublié et temps aberrant écartés
  });

  test("barème : temps estimé d'un travail", () => {
    const e = estimerTemps("Changement huile et filtre", travaux);
    assert.deepEqual([e.suffisant, e.n, e.mediane, e.bas, e.haut, e.propose], [true, 4, 1, 0.95, 1.05, 1]);
    assert.equal(e.exemples[0].description, "Changement d'huile et filtre"); // le plus récent d'abord
    // Sur ce véhicule : 3 Ford parmi les 4
    assert.deepEqual(estimerTemps("Changement huile filtre", travaux, { marque: "ford" }).marque, { nom: "ford", n: 3, mediane: 1, propose: 1 });
    // Le bon lui-même est écarté : il n'en reste que 3
    assert.equal(estimerTemps("Changement huile filtre", travaux, { sauf: "b1" }).n, 3);
    assert.deepEqual(estimerTemps("Plaquettes de frein avant", travaux), { suffisant: false, n: 2 });
    assert.equal(estimerTemps("Installation d'un panneau solaire", travaux), null);
    assert.equal(estimerTemps("", travaux), null);
    assert.equal(estimerTemps("Hivernisation roulotte", travaux).propose, 2.5);
  });

  test("barème : types de travaux, lisibilité, écart", () => {
    const types = typesDeTravaux(travaux);
    assert.deepEqual(types.map((t) => [t.libelle, t.n, t.variantes]), [["Changement d'huile et filtre", 4, 3], ["Hivernisation", 3, 3]]);
    assert.equal(heuresLisibles(0.5), "30 min");
    assert.equal(heuresLisibles(1.25), "1,25 h");
    assert.equal(heuresLisibles(1.06), "1,05 h");
    assert.equal(heuresLisibles(0.9), "55 min");
    assert.equal(fourchetteLisible(0.9, 1.06), "de 0,9 à 1,05 h");
    assert.equal(fourchetteLisible(0.33, 0.6), "de 20 à 35 min");
    assert.equal(fourchetteLisible(0.375, 0.45), "environ 25 min");
    assert.equal(auQuart(0.1), 0.25);
    assert.equal(auQuart(1.12), 1);
    const e = estimerTemps("Changement huile et filtre", travaux);
    assert.equal(ecartEstime(1, e), "proche");
    assert.equal(ecartEstime(0.5, e), "bas");
    assert.equal(ecartEstime(2, e), "haut");
    assert.equal(ecartEstime(0, e), null);
  });
}

// ---------- Rentabilité par période (lib/rentabiliteVisuel.js) ----------
{
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const d = (id, nom, revenu, cout, o = {}) => ({ employe: { id, nom, role: "MECANICIEN" }, revenuGenere: revenu, coutReel: cout, marge: revenu - cout, heuresPayees: cout / 50, heuresFacturables: revenu / 100, heuresInternes: 0, coutInternes: 0, heuresEstimees: 0, ...o });
  const donnees = [d("a", "Ali Roy", 2000, 1000, { heuresEstimees: 2 }), d("b", "Béa Roy", 800, 700, { heuresInternes: 3, coutInternes: 150 }), d("c", "Cam Roy", 300, 800)];

  test("rentabilité : totaux de l'équipe et niveaux", () => {
    const r = resumeRentabilite(donnees);
    assert.deepEqual([r.n, r.revenu, r.cout, r.marge, Math.round(r.taux), r.niveau, r.rentables], [3, 3100, 2500, 600, 19, "MOYEN", 2]);
    assert.deepEqual([r.heuresInternes, r.coutInternes, r.heuresEstimees], [3, 150, 2]);
    assert.deepEqual([r.heuresFacturables, r.heuresPayees], [31, 50]);
    assert.deepEqual([25, 20, 5, 0, -3, null].map(niveauRentabilite), ["BON", "BON", "MOYEN", "MOYEN", "PERTE", "AUCUN"]);
    assert.deepEqual([resumeRentabilite([]).taux, resumeRentabilite([]).niveau], [null, "AUCUN"]);
    const ordre = (tri) => ordonnerRentabilite(donnees, tri).map((x) => x.employe.id).join("");
    assert.deepEqual([ordre(), ordre("COUT"), ordre("TAUX"), ordre("REVENU")], ["abc", "acb", "abc", "abc"]);
  });

  test("rentabilité : les chronomètres du bandeau", () => {
    assert.deepEqual(montresPeriode(donnees).map((x) => [x.id, t(x.texte), x.sous, x.pct, x.arcs.map((r) => [r.de, r.a])]), [
      ["a", "50 %", "Rentable", 50, [[0, 50]]], ["b", "13 %", "Juste", 12.5, [[0, 12.5]]],
      ["c", "−167 %", "À perte", -50, [[-50, 0]]], // l'aiguille s'arrête à −50 %
    ]);
  });

  test("rentabilité : la période d'avant et d'après, de la même sorte", () => {
    const v = (debut, fin, sens, aujourdhui = "2027-01-12") => { const r = periodeVoisine({ debut, fin }, sens, aujourdhui); return r && `${r.debut} ${r.fin}`; };
    assert.equal(v("2027-01-01", "2027-01-12", -1), "2026-12-01 2026-12-31"); // le mois en cours
    assert.equal(v("2026-12-01", "2026-12-31", 1), "2027-01-01 2027-01-12");
    assert.equal(v("2027-01-01", "2027-01-12", 1), null);
    assert.equal(v("2026-01-01", "2026-12-31", -1), "2025-01-01 2025-12-31");
    assert.equal(v("2026-10-01", "2026-12-31", -1), "2026-07-01 2026-09-30"); // un trimestre
    assert.equal(v("2027-01-11", "2027-01-12", -1), "2027-01-04 2027-01-10"); // la semaine en cours
    assert.equal(v("2026-12-03", "2026-12-05", -1), "2026-11-30 2026-12-02"); // trois jours
  });

  test("rentabilité : la période en morceaux", () => {
    const m = (a, b) => tranchesPeriode(a, b).map((x) => [x.genre, x.debut, x.fin, t(x.nom)]);
    assert.deepEqual(m("2027-01-11", "2027-01-12"), [["JOUR", "2027-01-11", "2027-01-11", "Lundi 11 janvier"], ["JOUR", "2027-01-12", "2027-01-12", "Mardi 12 janvier"]]);
    assert.deepEqual(m("2026-12-01", "2026-12-31").map((x) => x[3]), ["1er au 6 déc.", "7 au 13 déc.", "14 au 20 déc.", "21 au 27 déc.", "28 au 31 déc."]);
    const an = m("2026-10-15", "2027-02-10");
    assert.deepEqual([an.length, an[0], an.at(-1)], [5, ["MOIS", "2026-10-15", "2026-10-31", "Octobre 2026"], ["MOIS", "2027-02-01", "2027-02-10", "Février 2027"]]);
  });

  test("rentabilité : périodes rapides et phrase", () => {
    const p = Object.fromEntries(periodesRapides("2026-12-01").map((x) => [x.cle, [x.debut, x.fin]])); // mardi
    assert.deepEqual(p, {
      semaine: ["2026-11-30", "2026-12-01"], mois: ["2026-12-01", "2026-12-01"], "mois-passe": ["2026-11-01", "2026-11-30"],
      trimestre: ["2026-10-01", "2026-12-01"], annee: ["2026-01-01", "2026-12-01"],
    });
    assert.equal(periodesRapides("2026-01-15").find((x) => x.cle === "mois-passe").debut, "2025-12-01");
    const dite = (debut, fin) => t(periodeDite({ debut, fin }, "2026-12-01"));
    assert.deepEqual([dite("2026-11-01", "2026-11-30"), dite("2026-10-28", "2026-11-03"), dite("2025-12-29", "2025-12-31"), dite("2025-01-01", "2025-12-31"), dite("2026-11-05", "2026-11-05")],
      ["1er au 30 novembre", "28 oct. au 3 nov.", "29 au 31 décembre 2025", "Toute l'année 2025", "jeudi 5 novembre"]);
    const phrase = (l, debut = "2026-11-01", fin = "2026-11-30") => t(phraseRentabilite({ debut, fin, resume: resumeRentabilite(l), aujourdhui: "2026-12-01" }).map((x) => x.montant ?? x).join(""));
    assert.equal(phrase(donnees), "Du 1er au 30 novembre : 3 personnes sur les bons, 3 100 $ de revenu pour 2 500 $ de temps payé. Il reste 600 $, soit 19 % du revenu.");
    assert.equal(phrase([donnees[2]], "2026-11-05", "2026-11-05"), "Jeudi 5 novembre : 1 personne sur les bons, 300 $ de revenu pour 800 $ de temps payé. Il manque 500 $.");
    assert.equal(phrase([], "2025-12-29", "2026-01-01"), "Du 29 décembre 2025 au 1er janvier : aucune heure poinçonnée sur un bon.");
  });
}

test("facture comptoir : services et main-d'œuvre à prix fixe", () => {
  // Ligne « Vente au comptoir » (pièces), main-d'œuvre 1,5 h × 90 $, remorquage 1 × 125 $, pièce hors inventaire 2 × 10 $
  const problemes = [
    { categorieRevenu: "MAIN_OEUVRE", pieces: [{ qte: 1, prix: 40 }], entreesTemps: [] },
    { categorieRevenu: "4000", factureQte: 1.5, facturePrixUnitaire: 90, pieces: [], entreesTemps: [] },
    { categorieRevenu: "4050", factureQte: 1, facturePrixUnitaire: 125, pieces: [], entreesTemps: [] },
    { categorieRevenu: "4010", factureQte: 2, facturePrixUnitaire: 10, pieces: [], entreesTemps: [] },
  ];
  assert.deepEqual(totauxLignesFixes(problemes), { pieces: 20, mainOeuvre: 135, heuresMainOeuvre: 1.5, autres: 125 });
  assert.deepEqual(problemes.map(estLigneService), [false, true, true, false]);
  assert.deepEqual(problemes.map(estLigneMainOeuvreFixe), [false, true, false, false]);
  // 40 + 20 (pièces) + 135 (main-d'œuvre) + 125 (remorquage) ; le taux du bon ne touche pas la ligne fixe
  assert.equal(totalAvantTaxesBon({ problemes }, 195), 320);

  assert.deepEqual(lireLigneService({ description: " Remorquage ", poste: "4050", qte: "1", prix: "125,50" }),
    { data: { description: "Remorquage", categorieRevenu: "4050", factureQte: 1, facturePrixUnitaire: 125.5 } });
  assert.deepEqual(lireLigneService({ description: "Pose", poste: "4000", qte: "0,75", prix: "95" }).data.factureQte, 0.75);
  assert.equal(lireLigneService({ description: "", poste: "4050", qte: 1, prix: 1 }).erreur, "Description requise.");
  assert.equal(lireLigneService({ description: "X", poste: "4010", qte: 1, prix: 1 }).erreur, "Choisis un poste.");
  assert.equal(lireLigneService({ description: "X", poste: "MAIN_OEUVRE", qte: 1, prix: 1 }).erreur, "Choisis un poste.");
  assert.equal(lireLigneService({ description: "X", poste: "4000", qte: "0", prix: 1 }).erreur, "Nombre d'heures invalide.");
  assert.equal(lireLigneService({ description: "X", poste: "4050", qte: "abc", prix: 1 }).erreur, "Quantité invalide.");
  assert.equal(lireLigneService({ description: "X", poste: "4050", qte: 1, prix: "-1" }).erreur, "Prix unitaire invalide.");

  // Impression : la « Vente au comptoir » vide n'est pas imprimée
  assert.equal(ligneComptoirVide(problemes[0], false), true);
  assert.equal(ligneComptoirVide(problemes[0], true), false); // ses pièces sont imprimées sous elle
  assert.equal(ligneComptoirVide({ ...problemes[0], notes: "Garantie 90 jours" }, false), false);
  assert.equal(ligneComptoirVide(problemes[1], false), false);
});

// ---------- Pièces vendues en fraction (lib/quantites.js) ----------

test("quantités au dixième pour une pièce vendue en fraction, entières sinon", () => {
  // Sans virgule flottante qui traîne
  assert.equal(arrondirQte(12 - 0.1 - 0.1), 11.8);
  assert.equal(arrondirQte(0.1 + 0.2), 0.3);
  assert.equal(arrondirQte(5), 5);
  // Pièce à l'unité : nombres entiers de 1 à 999
  assert.equal(lireQte("2"), 2);
  assert.equal(lireQte(3), 3);
  assert.equal(lireQte("0.5"), null);
  assert.equal(lireQte("0"), null);
  assert.equal(lireQte("1000"), null);
  assert.equal(lireQte("abc"), null);
  // Pièce vendue en fraction : au dixième, au moins 0,1, virgule acceptée
  assert.equal(lireQte("0,5", true), 0.5);
  assert.equal(lireQte("4.5", true), 4.5);
  assert.equal(lireQte(2, true), 2);
  assert.equal(lireQte("0.1", true), 0.1);
  assert.equal(lireQte("0.05", true), null); // pas au dixième
  assert.equal(lireQte("0.25", true), null);
  assert.equal(lireQte("0", true), null);
  // Saisie invalide : le minimum de la pièce
  assert.equal(qteOuMinimum("", false), 1);
  assert.equal(qteOuMinimum("", true), 0.1);
  assert.equal(qteOuMinimum("0,5", true), 0.5);
  assert.equal(qteOuMinimum("0,5", false), 1);
  // Affichage à la française
  assert.equal(formaterQte(0.5), "0,5");
  assert.equal(formaterQte(11.5), "11,5");
  assert.equal(formaterQte(3), "3");
  assert.equal(formaterQte(11.799999999), "11,8");
  assert.equal(formaterQte(1200), "1\u00a0200");
  assert.equal(formaterQte(1.25, { decimalesMax: 2 }), "1,25");
  assert.equal(formaterQte(-0.5, { pdf: true }), "-0,5");
  // Stock suffisant, à l'abri des imprécisions
  assert.equal(stockSuffit(0.30000000000000004, 0.3), true);
  assert.equal(stockSuffit(0.29999999999999993, 0.3), true);
  assert.equal(stockSuffit(0.2, 0.3), false);
});

test("montant d'une ligne arrondi au cent : lignes et total concordent", () => {
  assert.equal(montantLigne(2.5, 16.99), 42.48); // 42,475
  assert.equal(montantLigne(0.7, 16.99), 11.89); // 11,893
  assert.equal(montantLigne(3, 12.99), 38.97);
  assert.equal(montantLigne(0.5, 13.99), 7); // 6,995
  assert.equal(montantLigne(-2.5, 16.99), -42.48); // retour
  assert.equal(montantLigne(1, 0), 0);
  // La facture additionne les lignes arrondies
  const bon = { problemes: [{ categorieRevenu: "MAIN_OEUVRE", entreesTemps: [], pieces: [{ qte: 2.5, prix: 16.99 }, { qte: 0.7, prix: 16.99 }] }] };
  assert.equal(Math.round(totalAvantTaxesBon(bon, 100) * 100) / 100, 54.37);
  assert.equal(totalAvantTaxesBon(bon, 100), 42.48 + 11.89);
  // Ligne fixe (pièce hors inventaire, service) aussi
  const fixe = { problemes: [{ categorieRevenu: "4010", factureQte: 4.5, facturePrixUnitaire: 10.99, pieces: [], entreesTemps: [] }] };
  assert.equal(totauxLignesFixes(fixe.problemes).pieces, 49.46); // 49,455
});

test("kits avec une pièce vendue en fraction (4,5 L d'huile)", () => {
  const huile = { id: "h", nom: "Huile 5W-30 (litre)", fraction: true };
  const filtre = { id: "f", nom: "Filtre à huile", fraction: false };
  const { lignes } = validerComposantsKit([{ pieceId: "h", qte: "4,5" }, { pieceId: "f", qte: "1" }], [huile, filtre]);
  assert.deepEqual(lignes.map((l) => l.qte), [4.5, 1]);
  assert.match(validerComposantsKit([{ pieceId: "f", qte: "0.5" }], [filtre]).erreur, /nombre entier/);
  assert.match(validerComposantsKit([{ pieceId: "h", qte: "0.05" }], [huile]).erreur, /au dixième/);
  // 20 L en stock : 4 kits de 4,5 L ; 4,5 L : 1 kit (pas 0,99999)
  assert.equal(kitsDisponibles([{ pieceId: "h", qte: 4.5, piece: { qte: 20 } }, { pieceId: "f", qte: 1, piece: { qte: 10 } }]), 4);
  assert.equal(kitsDisponibles([{ pieceId: "h", qte: 0.3, piece: { qte: 0.30000000000000004 } }]), 1);
  assert.equal(kitsDisponibles([{ pieceId: "h", qte: 0.3, piece: { qte: 0.6 } }]), 2);
  assert.equal(libelleContenuKit({ composants: [{ nom: "Huile", qte: 4.5 }], heures: 0 }), "Huile ×4,5");
});

test("commandes au fournisseur en unités entières même avec un stock au dixième", () => {
  assert.equal(quantiteSuggeree({ qte: 1.5, qteMin: 2, qteMax: 6 }), 5); // 4,5 → 5 tubes
  assert.equal(quantiteSuggeree({ qte: 0.5, qteMin: 1, qteMax: null }), 2); // 1,5 → 2
  assert.equal(quantiteSuggeree({ qte: 2.5, qteMin: 2, qteMax: 6 }), 0);
  const s = suggestionReappro({ qte: 1.5, qteMin: 2, qteMax: null }, { vendu: 30, jours: 90 });
  assert.ok(Number.isInteger(s.qte));
});

test("inspection sommaire de VR Premium : grilles du profil", () => {
  const cles = ["sommaire-mecanique", "sommaire-maison"];
  // Modèle de base : rien de changé
  assert.deepEqual(grillesParDefaut("vr").map((g) => g.cle), ["vr", "rapide"]);
  // Profil : ses grilles en tête, avec leur mention
  const grilles = grillesParDefaut("vr", cles);
  assert.deepEqual(grilles.map((g) => g.cle), [...cles, "vr", "rapide"]);
  const [meca, maison] = grilles;
  assert.equal(meca.titre, "Inspection sommaire — Aspect mécanique");
  assert.equal(meca.sections.length, 9);
  assert.equal(nbPointsGrille(meca), 45);
  assert.equal(maison.sections.length, 11);
  assert.equal(nbPointsGrille(maison), 46);
  assert.match(maison.mention, /thermographie infrarouge/);
  assert.equal(meca.mention, undefined);
  // Unités offertes dans l'éditeur, et grilles valides telles quelles (mention gardée)
  for (const g of grilles) for (const s of g.sections) for (const pt of s.points) assert.ok(UNITES_MESURE.includes(pt.unite), pt.libelle);
  const { grilles: normalisees, erreur } = normaliserGrilles(grilles);
  assert.equal(erreur, undefined);
  assert.equal(normalisees[1].mention, maison.mention);
  assert.equal(normaliserGrilles([{ ...meca, mention: "   " }]).grilles[0].mention, undefined);
  assert.equal(pointsDeGrille(meca).find((pt) => pt.libelle === "Pneus avant").unite, "%");
  // Clé inconnue ignorée
  assert.deepEqual(grillesDuProfil(["inconnue"]), []);
  assert.ok(GRILLES_PROFIL["sommaire-maison"]);
});

test("grilles du profil ajoutées une fois aux grilles déjà modifiées par le garage", () => {
  const cles = ["sommaire-mecanique", "sommaire-maison"];
  const garage = grillesParDefaut("vr").map((g) => ({ ...g, titre: `${g.titre} (garage)` }));
  // Jamais vues : ajoutées en tête
  assert.deepEqual(completerAvecProfil(garage, cles, []).map((g) => g.cle), [...cles, "vr", "rapide"]);
  // Déjà là (modifiées) : gardées telles quelles, pas en double
  const avecMaison = [{ ...grillesDuProfil(["sommaire-maison"])[0], titre: "Maison (modifiée)" }, ...garage];
  const r = completerAvecProfil(avecMaison, cles, []);
  assert.deepEqual(r.map((g) => g.cle), ["sommaire-mecanique", "sommaire-maison", "vr", "rapide"]);
  assert.equal(r[1].titre, "Maison (modifiée)");
  // Vues puis retirées par le garage : ne reviennent pas
  assert.deepEqual(completerAvecProfil(garage, cles, cles).map((g) => g.cle), ["vr", "rapide"]);
});

test("noms des états d'un point selon le profil (Bon, À prévoir, Majeur, N/A)", () => {
  const base = etatsPoint(null);
  assert.equal(base.OK.libelle, "OK");
  assert.equal(base.URGENT.libelleClient, "À faire maintenant");
  const vr = etatsPoint({ OK: { libelle: "Bon", libelleClient: "Bon" }, URGENT: { libelle: "Majeur", libelleClient: "Majeur" } });
  assert.equal(vr.OK.libelle, "Bon");
  assert.equal(vr.URGENT.libelleClient, "Majeur");
  assert.equal(vr.URGENT.couleur, base.URGENT.couleur);
  assert.equal(vr.SURVEILLER.libelle, "À surveiller");
});

test("facture comptoir : main-d'œuvre au coûtant horaire des Paramètres", () => {
  assert.equal(coutLigneMainOeuvre({ categorieRevenu: "4000", factureQte: 2.5, facturePrixUnitaire: 125 }, 95), 237.5);
  assert.equal(coutLigneMainOeuvre({ categorieRevenu: "4000", factureQte: 1 / 3 }, 95), 31.67);
  assert.equal(coutLigneMainOeuvre({ categorieRevenu: "4000" }, "80"), 80);
  assert.equal(coutLigneMainOeuvre({ categorieRevenu: "4050", factureQte: 1, facturePrixUnitaire: 150 }, 95), null);
});


// ---------- Poinçons oubliés acceptés (lib/poinconsOublies.js) ----------
test("poinçons oubliés : suspects, puis acceptés tels quels ou corrigés", () => {
  // Heures d'hiver au Québec : UTC − 5
  const q = (jourHeure) => new Date(`${jourHeure}:00-05:00`);
  const maintenant = q("2026-12-08T17:30");
  const court = { debut: q("2026-12-08T08:00"), fin: q("2026-12-08T16:00") };
  const long = { debut: q("2026-12-07T07:00"), fin: q("2026-12-07T18:30") }; // 11 h 30
  const deuxJours = { debut: q("2026-12-07T15:00"), fin: q("2026-12-08T09:00") };
  const ouvert = { debut: q("2026-12-08T07:00"), fin: null }; // 10 h 30 à 17 h 30
  assert.equal(estPoinconSuspect(court, maintenant), false);
  assert.equal(estPoinconSuspect(long, maintenant), true);
  assert.equal(estPoinconSuspect(deuxJours, maintenant), true);
  assert.equal(estPoinconSuspect(ouvert, maintenant), true);

  // « C'est correct » sur un poinçon terminé : accepté tel quel
  const longAccepte = { ...long, ...intervalleAccepte(long, maintenant) };
  assert.equal(estPoinconAccepte(longAccepte, maintenant), true);
  assert.equal(estPoinconSuspect(longAccepte, maintenant), false);
  // … mais allongé ensuite (fin plus tard ou début plus tôt), il revient
  assert.equal(estPoinconSuspect({ ...longAccepte, fin: q("2026-12-07T20:00") }, maintenant), true);
  assert.equal(estPoinconSuspect({ ...longAccepte, debut: q("2026-12-07T06:00") }, maintenant), true);
  // raccourci, il reste accepté
  assert.equal(estPoinconSuspect({ ...longAccepte, fin: q("2026-12-07T18:00") }, maintenant), false);

  // « C'est correct » sur un poinçon encore ouvert : jusqu'à la fin de la journée
  const ouvertAccepte = { ...ouvert, ...intervalleAccepte(ouvert, maintenant) };
  assert.equal(estPoinconSuspect(ouvertAccepte, maintenant), false);
  assert.equal(estPoinconSuspect(ouvertAccepte, q("2026-12-08T23:30")), false);
  assert.equal(estPoinconSuspect({ ...ouvertAccepte, fin: q("2026-12-08T19:00") }, maintenant), false); // arrêté ce soir
  assert.equal(estPoinconSuspect(ouvertAccepte, q("2026-12-09T08:00")), true); // encore ouvert le lendemain
  assert.equal(estPoinconSuspect({ ...ouvertAccepte, fin: q("2026-12-09T01:00") }, q("2026-12-09T08:00")), true);

  // « Corriger » avec une fin encore longue (soirée de travail) : ne revient plus
  const corrige = { ...deuxJours, fin: q("2026-12-08T01:00"), accepteDebut: deuxJours.debut, accepteFin: q("2026-12-08T01:00") };
  assert.equal(estPoinconSuspect(corrige, maintenant), false);
  // sans acceptation, rien ne change
  assert.equal(estPoinconAccepte(long, maintenant), false);
});

test("page d'arrivée : celle du rôle si elle est permise, sinon la première section permise, jamais une page refusée", () => {
  assert.equal(choisirAccueil("/immobilier", ["/gerant/fournisseurs", "/immobilier"]), "/immobilier");
  assert.equal(choisirAccueil("/immobilier", ["/gerant/fournisseurs", "/gerant/comptabilite"]), "/gerant/fournisseurs");
  assert.equal(choisirAccueil("/secretaire", ["/immobilier"]), "/immobilier"); // secrétaire sans les bons du garage
  assert.equal(choisirAccueil("/mecanicien", []), "/mon-compte"); // aucune section : Mon compte, ouvert à tous
  // module inactif par défaut (« actif » requis) ou actif par défaut
  const section = (cle) => SECTIONS_EMPRUNTABLES.find((x) => x.cle === cle);
  assert.equal(moduleActif(section("immobilier"), {}), false);
  assert.equal(moduleActif(section("immobilier"), { module_immobilier: "actif" }), true);
  assert.equal(moduleActif(section("comptabilite"), {}), true);
  assert.equal(moduleActif(section("comptabilite"), { module_comptabilite: "inactif" }), false);
  assert.equal(moduleActif(section("operations"), {}), true);
});

test("feuilles de temps et paie : le signe de chacun, et ce qui ne va plus entre les deux", () => {
  const t = (x) => String(x).replace(/[\u00a0\u202f]/g, " ");
  const f = (nom) => ({ employe: { id: nom, nom }, jours: [], total: { payees: 80, bons: 0, internes: 0, nonAttribue: 0 }, heuresSupplementaires: 0, heuresFeries: 0, feries: [], prime: 0, semaines: [], nbAnomalies: 0, nbBloquantes: 0 });
  const equipe = [f("Marc Dufour"), f("Julie Caron"), f("Sara Nguyen"), f("Luc Bergeron")], vide = { etat: "FAITE", le: "2027-01-12", numero: "PAIE-012", versement: "2027-01-14", payes: [], traiter: [], refaire: [], oublies: [], ecarts: [] };
  const approuvee = fdt.etatPeriode({ verrou: { par: "A" }, terminee: true }), prete = fdt.etatPeriode({ terminee: true }), periode = { debut: "2026-12-27", fin: "2027-01-09" };
  const marc = { employeId: "Marc Dufour", paye: 87, maintenant: 88.5 }, luc = { employeId: "Luc Bergeron", paye: 80, maintenant: 80, prime: { avant: 0, maintenant: 75 } };
  const signe = { ...vide, payes: ["Marc Dufour", "Julie Caron", "Luc Bergeron"], oublies: ["Sara Nguyen"], ecarts: [marc, luc] };
  const signees = fdt.signerFeuilles(equipe, signe), etats = (l, e) => l.map((x) => fdt.etatFeuille(x, e));

  assert.equal(fdt.signerFeuilles(equipe, null), equipe);
  assert.deepEqual(etats(signees, approuvee), ["REVOIR", "PAYEE", "REVOIR", "REVOIR"]);
  assert.deepEqual(etats(signees, prete), ["REVOIR", "PRETE", "REVOIR", "REVOIR"]); // rouverte : payée ne se dit qu'approuvée
  assert.equal(fdt.etatFeuille({ ...signees[0], nbBloquantes: 1 }, prete), "CORRIGER"); // l'oubli passe d'abord
  assert.deepEqual(signees.map((x) => fdt.paieEnClair(x.paie)).map((x) => x && t(x)), ["1 h 30 de plus que sa paie", null, "Pas dans la paie de cette période", "Sa prime a changé depuis sa paie"]);
  assert.equal(t(fdt.phraseARevoir(signees)), "Les heures de Marc ont changé depuis : 1 h 30 de plus que sa paie. La prime de Luc a changé aussi. Sara n'est pas dans cette paie.");
  assert.equal(fdt.phraseARevoir(fdt.signerFeuilles(equipe, vide)), "");
  assert.match(t(fdt.phraseFeuilles(signees, periode, approuvee, { signe })), /^Paie faite le 12 janvier\. Il y a 3 feuilles à revoir/);
  assert.match(t(fdt.phraseFeuilles(fdt.signerFeuilles(equipe, vide), periode, approuvee, { signe: vide })), /^Paie faite le 12 janvier : 320 h, à 4 personnes\./);
  assert.deepEqual(fdt.ligneFeuilles(signees, approuvee, signe).slice(0, 2).map(t), ["320 h", "paie faite, 3 feuilles à revoir"]);
  // annulée ou refaite : cela passe avant l'écart de l'ancienne paie
  assert.equal(fdt.signerFeuilles(equipe, { ...signe, refaire: ["Marc Dufour"] })[0].paie.code, "REFAIRE");
  assert.equal(fdt.signerFeuilles(equipe, { ...vide, traiter: ["Marc Dufour"] })[0].paie.code, "TRAITER");
  // sans l'accès « Paie », la prime a changé, mais aucun montant ne se lit
  const sans = fdt.ecartEnClair({ ...luc, prime: {} });
  assert.equal(sans.court, "Sa prime a changé depuis sa paie"); assert.doesNotMatch(sans.texte, /\$/);
  assert.match(t(fdt.ecartEnClair(luc).texte), /75 \$ ; dans sa paie : aucune/);
  // « C'est réglé » se lit au journal
  assert.equal(t(fdt.texteReglee(marc)), "88 h 30 à sa feuille, 87 h dans sa paie");
  assert.equal(fdt.correctionEnClair({ action: "PAIE_REGLEE", jour: "2026-12-27", nouvelle: "x" }).apres, "écart réglé");
});

test("nouveau bon : la phrase du bandeau dit ce qu'il reste à faire", async () => {
  const { phraseNouveauBon: dire } = await import("../lib/bonsVisuel.js");
  const b = { client: "", vehicule: "", travaux: [], prevu: "aujourd'hui" };
  assert.match(dire(b), /^Le client, son véhicule, les travaux/);
  assert.equal(dire({ ...b, travaux: ["Freins"] }), "1 ligne de travaux. Il reste à choisir le client.");
  assert.equal(dire({ ...b, client: "Luc", vehicule: "2019 Honda Civic" }), "Pour Luc, 2019 Honda Civic. Il reste à écrire les travaux.");
  assert.equal(dire({ ...b, client: "Luc", travaux: ["Freins"] }), "Prêt à créer pour Luc : un travail, prévu aujourd'hui.");
  assert.match(dire({ ...b, client: "Luc", travaux: ["a", "b"], prevu: "demain" }), /2 travaux, prévu demain\.$/);
  assert.match(dire(b, true), /choisis d'abord le client/);
});

test("nouvelle soumission et nouveau rendez-vous : la phrase du bandeau", async () => {
  const { phraseNouvelleSoumission: s } = await import("../lib/soumissionsVisuel.js"), { phraseNouveauRdv: r } = await import("../lib/calendrierVisuel.js");
  const net = (t) => t.replace(/[\u00a0\u202f]/g, " ");
  assert.match(s({ client: "", taches: 0, total: 0 }), /^Le client, son véhicule/);
  assert.equal(net(s({ client: "", taches: 1, total: 20 })), "1 tâche, 20,00 $ avec les taxes. Il reste à choisir le client.");
  assert.equal(s({ client: "Luc", taches: 0, total: 0 }), "Pour Luc. Il reste à écrire les travaux.");
  assert.equal(net(s({ client: "Luc", taches: 2, total: 660.53 })), "Prête à créer pour Luc : 2 tâches, 660,53 $ avec les taxes.");
  assert.equal(net(s({ client: "Luc", taches: 2, total: 660.53, existante: true })), "Pour Luc : 2 tâches, 660,53 $ avec les taxes.");
  const j = "2027-01-12", b = { client: "Luc", motif: "Pneus", jour: "2027-01-15", heure: "09:30" };
  assert.match(r({ ...b, client: "", motif: "" }, j), /^Le client, le motif/);
  assert.equal(r({ ...b, client: "" }, j), "Il reste à choisir le client.");
  assert.equal(r({ ...b, motif: "" }, j), "Pour Luc. Il reste à écrire le motif.");
  assert.equal(r({ ...b, jour: "" }, j), "Pour Luc. Il reste à choisir la date et l'heure.");
  assert.equal(net(r(b, j)), "Prêt à créer pour Luc : vendredi 15 janvier à 9 h 30.");
});

test("fiche d'une pièce : la phrase du bandeau et ses voisines", () => {
  const p = { actif: true, qte: 12, qteMin: 5, emplacement: "A-03-02" };
  assert.equal(phrasePiece(p), "12 en stock, emplacement A-03-02.");
  assert.equal(phrasePiece({ ...p, qte: 3, etat: "COMMANDER", suggestion: { qte: 8 } }), "3 en stock, emplacement A-03-02. 8 à commander, le minimum est de 5.");
  assert.equal(phrasePiece({ ...p, qte: 0, etat: "COMMANDER", suggestion: { qte: 6 }, attendue: { envoyee: 2, brouillon: 0 } }), "Épuisée. 2 en route. 6 à commander.");
  assert.equal(phrasePiece({ ...p, qte: 0, etat: "ROUTE", attendue: { envoyee: 0, brouillon: 4 } }), "Épuisée. 4 dans une commande à envoyer.");
  assert.equal(phrasePiece({ ...p, emplacement: null, etat: "RECUE", recue: { qte: 10 } }), "12 en stock, dont 10 reçues cette semaine.");
  assert.equal(phrasePiece({ ...p, etat: "DORT", sansVente: { mois: 9, jamais: false } }), "12 en stock, emplacement A-03-02. Aucune vente depuis 9 mois.");
  assert.match(phrasePiece({ ...p, actif: false }), /^Pièce désactivée/);
  const autre = (id, plus) => ({ id, nom: id, actif: true, categorie: "FILTRE", emplacement: null, ...plus });
  const autres = [autre("meme-rayon"), autre("autre", { categorie: "PNEU" }), autre("voisine", { categorie: "PNEU", emplacement: "a-03-04" }), autre("inactive", { actif: false }), autre("kit", { estKit: true })];
  assert.deepEqual(voisinesPiece({ id: "x", categorie: "FILTRE", emplacement: "A-03-02" }, autres).map((v) => v.id), ["voisine", "meme-rayon"]);
});

test("fiche d'un employé : la phrase du bandeau et le prénom de chacun", async () => {
  const { phraseFiche, avecPrenoms } = await import("../lib/employesVisuel.js");
  const net = (t) => t.replace(/[\u00a0\u202f]/g, " "), quand = "2027-01-12T15:00:00Z";
  const ctx = { aujourdhui: "2027-01-12", semaine: ["2027-01-11", "2027-01-12"], temps: { charge: quand, maintenant: new Date(quand) }, pointage: true, quarts: true, nomsRoles: { MECANICIEN: "Mécanicien" } };
  const e = { actif: true, role: "MECANICIEN", assignation: "Pneus", dernier: "2027-01-11", journee: [], prevus: [], oublis: [], jours: { "2027-01-11": { h: 7.5, b: 5 } } };
  assert.equal(net(phraseFiche(e, ctx)), "Pas au poste, dernier poinçon hier. 7 h 30 cette semaine.");
  assert.equal(net(phraseFiche({ ...e, journee: [{ genre: "bon", debut: "2027-01-12T14:00:00Z", fin: null, travail: "Freins", vehicule: "Kia Forte", bon: { numero: "1195" } }] }, ctx)), "Freins, bon 1195, Kia Forte. 7 h 30 cette semaine.");
  assert.equal(net(phraseFiche({ ...e, dernier: null, jours: {} }, ctx)), "Aucun poinçon, depuis plus d'une semaine. Aucune heure cette semaine.");
  assert.match(phraseFiche({ ...e, oublis: [{ genre: "quart", jour: "2027-01-11", debut: "2027-01-11T13:00:00Z", fin: null, poincons: [] }] }, ctx), /Sortie d'hier oubliée\.$/);
  assert.equal(phraseFiche(e, { ...ctx, pointage: false }), "Mécanicien, Pneus");
  assert.match(phraseFiche({ ...e, actif: false }, ctx), /^Compte désactivé/);
  assert.deepEqual(avecPrenoms([{ nom: "Marc Roy", actif: true }, { nom: "Marc Dufour", actif: true }, { nom: "Luc Roy", actif: true }]).map((x) => x.prenom), ["Marc R.", "Marc D.", "Luc"]);
});

test("notifications : chaque type a son genre, l'avis sans son émoji et ce que fait son bouton", async () => {
  const { TYPES_NOTIFICATIONS, modulesDesTypes, typesOfferts } = await import("../lib/typesNotifications.js");
  const N = await import("../lib/notificationsVisuel.js");
  for (const type of Object.keys(TYPES_NOTIFICATIONS)) {
    const v = N.visuelAvis(type);
    assert.ok(v.court !== "Avis" && v.un && v.plusieurs && v.couleur, type);
    assert.match(N.pourquoi(type), /^Cet avis va (à : |aux ).+\.$/, type);
  }
  assert.equal(N.visuelAvis("ANCIEN_TYPE").icone, "cloche");
  // Tous les modules dont dépend un type sont lus par la page
  const modules = modulesDesTypes();
  assert.ok(["module_paie", "module_quarts", "module_immobilier"].every((m) => modules.includes(m)));
  const contexte = (actifs) => ({ sectionPresente: () => true, modules: Object.fromEntries(actifs.map((m) => [m, "actif"])) });
  assert.ok(typesOfferts(contexte(["module_paie", "module_quarts"])).includes("PAIE_A_REVOIR"));
  assert.ok(!typesOfferts(contexte(["module_paie"])).includes("PAIE_A_REVOIR"));

  assert.equal(N.titreAvis({ titre: "📦 Pièces reçues — bon #12" }), "Pièces reçues — bon #12");
  assert.equal(N.titreAvis({ titre: "⏰ 🍽️ Début du dîner" }), "Début du dîner");
  assert.equal(N.titreAvis({ titre: "3 pièces sous le seuil" }), "3 pièces sous le seuil");
  assert.equal(N.titreAvis({ titre: "#4 approuvée" }), "#4 approuvée");
  const urgent = { titre: "🚨 URGENT — Réparation R-004 demandée par Léa" };
  assert.ok(N.estUrgent(urgent) && !N.estUrgent({ titre: "Urgences du jour" }));
  assert.equal(N.titreAvis(urgent), "Réparation R-004 demandée par Léa");
  assert.deepEqual(N.lignesAvis({ corps: "Marie Roy · Kia Forte\nFreins" }), ["Marie Roy", "Kia Forte", "Freins"]);
  assert.deepEqual(N.lignesAvis({ corps: null }), []);
  assert.equal(N.actionAvis("/bons/abc"), "Ouvrir le bon");
  assert.equal(N.actionAvis("/immobilier/baux/abc"), "Voir le bail");
  assert.equal(N.actionAvis("/immobilier?memo=abc"), "Ouvrir le mémo");
  assert.equal(N.actionAvis("/ailleurs"), "Ouvrir");
  assert.equal(N.actionAvis(null), null);
  assert.equal(N.pourquoi("BON_TERMINE", ["Gérant", "Secrétaire"]), "Cet avis va aux rôles cochés : Gérant, Secrétaire.");
  assert.equal(N.pourquoi("STOCK_BAS", []), "Cet avis ne va à aucun rôle pour l'instant.");
});

test("notifications : avis au babillard, phrase, sept derniers jours et appareils", async () => {
  const N = await import("../lib/notificationsVisuel.js");
  const net = (t) => t.replace(/[\u00a0\u202f]/g, " "), maintenant = new Date("2027-01-12T15:00:00Z"); // 10 h au Québec
  const a = (id, type, creeLe, plus) => ({ id, type, titre: id, lue: false, creeLe, ...plus });
  const avis = [
    a("1", "TEXTO_RECU", "2027-01-12T14:30:00Z"), a("2", "TEXTO_RECU", "2027-01-12T13:05:00Z"), a("3", "BON_TERMINE", "2027-01-11T20:00:00Z", { lue: true }),
    a("4", "DEMANDE_IMMO", "2027-01-11T14:00:00Z", { titre: "🚨 URGENT — Fuite" }), a("5", "STOCK_BAS", "2027-01-12T02:00:00Z"),
  ];
  assert.deepEqual(N.avisPressants(avis).map((n) => n.id), ["4", "1", "2", "5"]);
  assert.equal(net(N.phraseAvis(avis, { maintenant })), "4 avis pas encore lus : 2 textos, une demande de locataire et du stock bas. Un est urgent.");
  assert.match(N.phraseAvis(avis, { total: 9, maintenant }), /^9 avis pas encore lus : .+ et 5 autres\./);
  assert.equal(N.phraseAvis(avis.slice(0, 1), { maintenant }), "Un avis pas encore lu : un texto.");
  assert.equal(net(N.phraseAvis([avis[2]], { maintenant })), "Tout est lu. Dernier avis hier à 15 h.");
  assert.match(N.phraseAvis([], { maintenant }), /^Rien au babillard/);
  assert.equal(net(N.quandCourt(avis[1].creeLe, maintenant)), "8 h 05");
  assert.equal(N.quandCourt(avis[4].creeLe, maintenant), "hier"); // 21 h la veille au Québec
  const jours = N.recusParJour(avis, maintenant);
  assert.deepEqual(jours.map((j) => j.total), [0, 0, 0, 0, 0, 3, 2]);
  assert.equal(jours.at(-1).cle, "2027-01-12");
  assert.equal(N.nomAppareil("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Version/17.0 Safari/604.1"), "iPhone, Safari");
  assert.equal(N.nomAppareil("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537 Edg/120"), "Windows, Edge");
  assert.equal(N.nomAppareil(null), "Appareil inconnu");
});

test("notifications cédulées : prochain départ, fréquence et destinataires", async () => {
  const N = await import("../lib/notificationsVisuel.js");
  const net = (t) => t.replace(/[\u00a0\u202f]/g, " "), vendredi = new Date("2027-01-15T15:30:00Z"); // 10 h 30
  const c = (plus) => ({ titre: "Break", heure: "10:00", frequence: "SEMAINE", jours: [], date: null, actif: true, tous: true, roles: [], employeIds: [], dernierEnvoi: null, ...plus });
  const quand = (x) => { const p = N.prochainDepart(c(x), vendredi); return p && net(N.texteDepart(p, vendredi)); };
  assert.equal(quand({}), "lundi 18 janvier à 10 h"); // passé aujourd'hui, pas la fin de semaine
  assert.equal(quand({ heure: "12:15" }), "aujourd'hui à 12 h 15");
  assert.equal(quand({ frequence: "QUOTIDIEN" }), "demain à 10 h");
  assert.equal(quand({ frequence: "JOURS", jours: ["ven"] }), "vendredi 22 janvier à 10 h");
  assert.equal(quand({ frequence: "UNE_FOIS", date: "2027-01-15" }), null);
  assert.equal(quand({ frequence: "UNE_FOIS", date: "2027-02-02" }), "mardi 2 février à 10 h");
  assert.equal(quand({ actif: false }), null);
  const p = N.prochaineCedulee([c({ id: "a" }), c({ id: "b", heure: "15:00" }), c({ id: "c", heure: "11:00", actif: false })], vendredi);
  assert.equal(p.cedulee.id, "b");
  assert.equal(N.prochaineCedulee([], vendredi), null);
  assert.deepEqual(N.departsDeLaSemaine([c({}), c({ frequence: "QUOTIDIEN" })], vendredi).map((j) => j.total), [2, 1, 1, 2, 2, 2, 2]);
  assert.equal(N.frequenceCedulee(c({ frequence: "JOURS", jours: ["ven", "lun"] }), vendredi), "Lun, Ven");
  assert.equal(N.frequenceCedulee(c({ frequence: "UNE_FOIS", date: "2027-01-16" }), vendredi), "Une seule fois, demain");
  const gens = { roles: [{ cle: "GERANT", nom: "Gérant" }], equipe: [{ id: "1", nom: "Léa Roy" }] };
  assert.equal(N.destinatairesCedulee(c({ tous: false, roles: ["GERANT"], employeIds: ["1"] }), gens), "Gérant, Léa Roy");
  assert.match(N.destinatairesCedulee(c({ tous: false, employeIds: ["parti"] }), gens), /^Personne/);
});

test("rappels d'entretien : un client, un courriel ; ce que les rappels ont donné", async () => {
  const R = await import("../lib/rappelsVisuel.js");
  const midi = new Date("2027-01-15T17:00:00Z");
  const v = (id, client, derniereVisite, etat = "PRET") => ({ id, client: { id: client, nom: client }, derniereVisite, etat });
  const clients = R.parClient([v("v1", "Roy", "2025-07-15T15:00:00Z"), v("v2", "Lavoie", "2026-06-10T15:00:00Z", "SANS_COURRIEL"), v("v3", "Roy", "2026-07-01T15:00:00Z")]);
  assert.deepEqual(clients.map((c) => [c.nom, c.vehicules.length, R.vueDuClient(c)]), [["Roy", 2, "RELANCER"], ["Lavoie", 1, "JOINDRE"]]);
  assert.equal(R.moisSansVisite(clients[0], midi), 18);
  assert.deepEqual([R.textePlusDe(7), R.textePlusDe(12), R.textePlusDe(18), R.textePlusDe(30)], ["7 mois", "1 an", "1 an et 6 mois", "2 ans"]);
  // Chaque client dans une seule tranche, selon le délai réglé
  const tranches = R.tranchesAttente(clients, 6, midi);
  assert.deepEqual(tranches.map((t) => [t.titre, t.total]), [["6 à 8 mois", 1], ["9 à 11 mois", 0], ["12 à 17 mois", 0], ["18 mois et plus", 1]]);
  const bilan = R.resultatRappels([{ le: "2027-01-03T15:00:00Z", visite: { id: "b" } }, { le: "2026-12-03T15:00:00Z", rdv: { id: "r" } }, { le: "2026-12-04T15:00:00Z" }]);
  assert.deepEqual(bilan, { total: 3, revenus: 2, attente: 1, taux: 67 });
  assert.equal(R.resultatRappels([]).taux, null);
  assert.deepEqual(R.rappelsParMois([{ le: "2027-01-03T15:00:00Z" }, { le: "2026-12-03T15:00:00Z" }, { le: "2027-01-01T02:00:00Z" }], midi).map((m) => m.total), [0, 0, 0, 0, 2, 1]); // le 31 au soir, au Québec
  const phrase = (plus) => R.phraseRappels({ prets: [clients[0]], autres: [], delai: 6, auto: false, courriel: true, maintenant: midi, ...plus });
  assert.equal(phrase({}), "Un rappel prêt à envoyer : Roy, aucune visite depuis 1 an et 6 mois.");
  assert.match(phrase({ auto: true }), /^Un rappel partira tout seul en journée/);
  assert.match(phrase({ prets: clients }), /^2 rappels prêts à envoyer\. Le plus ancien : Roy/);
  assert.match(phrase({ courriel: false }), /pas configurés/);
  assert.match(phrase({ prets: [], autres: [clients[1]] }), /^1 client à appeler/);
  assert.match(phrase({ prets: [] }), /^Tout le monde est revenu/);
  assert.deepEqual(R.texteEnvoi({ envoyes: 2, echecs: [] }), { texte: "2 rappels envoyés.", alerte: false });
  assert.deepEqual(R.texteEnvoi({ envoyes: 0, echecs: [{ a: "Roy" }] }), { texte: "Aucun rappel envoyé. Refusé : Roy.", alerte: true });
});

test("textos : où en est une conversation, les plus pressantes, la semaine", async () => {
  const T = await import("../lib/textosVisuel.js");
  const midi = new Date("2027-01-15T17:00:00Z");
  const c = (clientNom, direction, statut, nonLus = 0) => ({ clientNom, telephone: "+14505550123", nonLus, dernier: { direction, statut, creeLe: "2027-01-15T15:12:00Z" } });
  const tous = [c("Livré", "SORTANT", "LIVRE"), c("Échec", "SORTANT", "ECHEC"), c("Lu", "ENTRANT", "RECU"), c("À lire", "ENTRANT", "RECU", 2), c("Envoyé", "SORTANT", "ENVOYE")];
  assert.deepEqual(tous.map(T.etatConversation), ["LIVRE", "ECHEC", "RECU", "A_LIRE", "ENVOYE"]);
  assert.deepEqual(T.conversationsPressantes(tous).map((x) => x.clientNom), ["À lire", "Échec", "Livré", "Lu", "Envoyé"]);
  assert.match(T.nomConversation(c(null, "ENTRANT", "RECU")), /450.+555.+0123/);
  assert.match(T.phraseTextos(tous, { nonLus: 2, maintenant: midi }), /^2 réponses à lire, la dernière de À lire \(.+\)\. Le texto à Échec n'est pas parti\.$/);
  assert.equal(T.phraseTextos([tous[0]], { nonLus: 0, maintenant: midi }), "Toutes les réponses sont lues.");
  const s = T.semaineTextos([{ direction: "ENTRANT", creeLe: "2027-01-15T15:00:00Z" }, { direction: "SORTANT", creeLe: "2027-01-14T15:00:00Z", employeNom: "Léa" }, { direction: "SORTANT", creeLe: "2027-01-14T15:00:00Z" }, { direction: "SORTANT", creeLe: "2026-12-01T15:00:00Z" }], midi);
  assert.deepEqual([s.recus.total, s.envoyes.total, s.envoyes.tousSeuls], [1, 2, 1]);
  assert.equal(T.noteEnvoyes(s.envoyes), "dont 1 automatique");
});

test("jobs en déplacement et mes tâches : panneaux, étapes, prochain geste", async () => {
  const D = await import("../lib/deplacementsVisuel.js");
  const midi = new Date("2027-01-15T17:00:00Z");
  const e = (id, bon, nom, statut, plus) => ({ id, statut, avisPar: [], employe: { nom }, bon: { id: bon, client: { nom: `Client ${bon}` } }, envoyeLe: "2027-01-15T13:00:00Z", vuLe: null, termineLe: null, ...plus });
  const envois = [e("1", "a", "Léa Roy", "ENVOYE"), e("2", "b", "Marc Côté", "EN_ROUTE"), e("3", "b", "Ali Ben", "VU"), e("4", "c", "Léa Roy", "TERMINE", { termineLe: "2027-01-15T14:00:00Z" })];
  // Un panneau par bon en cours, celui sur la route d'abord, avec toute l'équipe
  assert.deepEqual(D.panneauxDeRoute(envois).map((p) => [p.bon.id, p.equipe]), [["b", ["Marc", "Ali"]], ["a", ["Léa"]]]);
  assert.match(D.phraseDeplacements(envois, midi).replace(/[\u00a0\u202f]/g, " "), /^Marc Côté est en déplacement\. Léa Roy n'a pas encore vu le bon envoyé à 8 h/);
  assert.match(D.phraseDeplacements([], midi), /^Personne en déplacement/);
  assert.equal(D.nomEtape(envois[0]), "Pas avisé");
  assert.equal(D.nomEtape({ ...envois[0], smsStatut: "ENVOYE" }), "Pas encore vu");
  const n = D.chiffresDeplacements(envois, midi);
  assert.deepEqual([n.pasVus, n.vus, n.enRoute, n.surPlace, n.termines, n.parJour.at(-1).total], [1, 1, 1, 0, 1, 1]);
  assert.deepEqual(D.etapesEnvoi(envois[1], midi).map((x) => [x.fait, x.ici]), [[true, false], [true, false], [false, true], [false, false], [false, false]]);
  assert.ok(D.etapesEnvoi(envois[3], midi).every((x) => x.fait && !x.ici));
  assert.equal(D.itineraire({}), null);
  assert.match(D.itineraire({ adresse: "12, rue Foch", ville: "Chambly" }), /destination=12%2C%20rue%20Foch%2C%20Chambly$/);
  // Celui qu'il fait déjà, puis les plus tôt ; les finis n'y sont pas
  const taches = D.ordonnerTaches([e("x", "a", "L", "VU"), e("y", "b", "L", "VU", { bon: { id: "b", client: { nom: "Tôt" }, datePrevue: "2027-01-16T14:00:00Z" } }), e("z", "c", "L", "SUR_PLACE"), envois[3]]);
  assert.deepEqual(taches.map((t) => t.id), ["z", "y", "x"]);
  assert.equal(D.phraseTaches(taches), "Tu es chez Client c. 2 autres ensuite.");
  assert.equal(D.phraseTaches([], 1), "Tout est fait : 1 job terminée aujourd'hui.");
  assert.deepEqual(["ENVOYE", "VU", "EN_ROUTE", "SUR_PLACE"].map((s) => D.PROCHAINE[s].statut), ["EN_ROUTE", "EN_ROUTE", "SUR_PLACE", "TERMINE"]);
});

test("véhicules à vendre : état, profit, durée en stock, chiffres", async () => {
  const V = await import("../lib/vehiculesVenteVisuel.js");
  const net = (t) => t.replace(/[\u00a0\u202f]/g, " "), midi = new Date("2027-01-15T17:00:00Z");
  const v = (id, plus) => ({ id, numero: id, prixDemande: 0, coutant: 10000, bonsOuverts: 0, dateAchat: "2026-12-15T12:00:00Z", creeLe: "2026-12-15T12:00:00Z", vente: null, vehicule: { marque: "Jayco", modele: id, annee: 2019 }, ...plus });
  const vente = (statut, plus) => ({ statut, prixVente: 25000, coutantVehicule: 20000, dateEmission: "2027-01-10T12:00:00Z", client: { nom: "Roy" }, ...plus });
  const tous = [v("A", { prixDemande: 12500 }), v("B", { bonsOuverts: 1, prixDemande: 9000 }), v("C", { dateAchat: "2026-05-01T12:00:00Z" }), v("D", { vente: vente("PAYEE") }), v("E", { vente: vente("IMPAYEE") }), v("F", { vente: vente("PAYEE", { dateEmission: "2025-06-01T12:00:00Z" }) })];
  assert.deepEqual(tous.map(V.etatVente), ["A_VENDRE", "PREPARER", "SANS_PRIX", "VENDU", "A_ENCAISSER", "VENDU"]);
  assert.deepEqual([V.profitDe(tous[0]), V.margeDe(tous[0]), V.profitDe(tous[1]), V.profitDe(tous[2]), V.profitDe(tous[3])], [2500, 20, -1000, null, 5000]);
  assert.equal(V.joursEnStock(tous[0], midi), 31);
  assert.equal(V.joursEnStock(tous[3], midi), 26); // jusqu'à la vente
  assert.deepEqual([V.dort(tous[0], midi), V.dort(tous[2], midi), V.dort(tous[3], midi)], [false, true, false]);
  assert.deepEqual([0, 1, 12, 150, 800].map(V.texteDuree), ["aujourd'hui", "1 jour", "12 jours", "5 mois", "2 ans"]);
  assert.deepEqual(V.ordonnerVehicules(tous).map((x) => x.id), ["C", "A", "B", "E", "D", "F"]);
  assert.deepEqual([V.prixPancarte(tous[0]), V.prixPancarte(tous[2]), V.prixPancarte(tous[3])].map(net), ["12 500 $", "Prix à mettre", "Vendu"]);
  const n = V.chiffresVente(tous, midi);
  assert.deepEqual([n.stock, n.prepare, n.coutant, n.profit, n.avecPrix, n.vendus, n.profitAnnee], [3, 1, 30000, 1500, 2, 2, 10000]);
  assert.deepEqual(n.ages.map((a) => a.total), [20000, 0, 10000]);
  assert.equal(n.ages.reduce((s, a) => s + a.nb, 0), n.stock);
  assert.equal(n.mois.at(-1).total, 2);
  assert.equal(net(V.phraseVehicules(tous, midi)), "3 véhicules en stock, 30 000 $ de coûtant. La vente à Roy est à encaisser.");
  assert.match(net(V.phraseVehicules(tous.slice(0, 3), midi)), /2019 Jayco C n'a pas encore de prix\.$/);
  assert.equal(V.phraseVehicules([], midi), "Aucun véhicule en stock.");
  assert.equal(net(V.phraseVehicule(tous[0], midi)), "En stock depuis 31 jours. Au prix demandé, il resterait 2 500 $ de profit.");
  assert.equal(net(V.phraseVehicule({ ...tous[1], bonsOuverts: 0 }, midi)), "En stock depuis 31 jours. Au prix demandé, il partirait à perte de 1 000 $.");
  assert.match(net(V.phraseVehicule(tous[4], midi)), /^Vendu à Roy le .+, 5 000 \$ de profit\. Reste à encaisser\.$/);
});

const R = await import("../lib/reglagesVisuel.js");
const { dateCourte, dateHeure } = await import("../lib/datesCourtes.js");
test("Paramètres et Administrateur : la semaine et les phrases", () => {
  const t = (x) => x.replace(/[\u00a0\u202f]/g, " ");
  const h = (o, f) => ({ ouverture: o, fermeture: f }), jour = h("08:00", "17:00");
  const semaine = { lun: jour, mar: jour, mer: jour, jeu: jour, ven: h("08:00", "12:30"), sam: null, dim: null };
  assert.equal(R.heureLisible("08:00"), "8 h");
  assert.equal(R.heureLisible("17:30"), "17 h 30");
  assert.equal(R.heureLisible(""), "");
  assert.equal(R.joursOuverts(semaine), "du lundi au vendredi");
  assert.equal(R.joursOuverts({ lun: jour, mer: jour }), "lundi et mercredi");
  assert.equal(R.joursOuverts({ sam: jour }), "le samedi");
  assert.equal(R.joursOuverts({}), "aucun jour");
  assert.equal(R.heuresCourantes(semaine), "8 h à 17 h");
  assert.equal(R.heuresCourantes({}), "");
  assert.equal(t(R.phraseParametres({ atelier: true, ouverture: true, taux: 120, heures: semaine, taxes: true })), "Tu factures 120,00 $ l'heure et c'est ouvert du lundi au vendredi.");
  assert.equal(t(R.phraseParametres({ cout: 30, heuresSemaine: 37.5, heures: semaine })), "Le taux de paie par défaut est de 30,00 $ l'heure et la semaine compte 37,5 h. Les numéros de taxes restent à inscrire.");
  assert.match(R.phraseAdministrateur({ verrouille: true, entreprise: "Essai" }), /verrouillé.*Essai/);
  assert.equal(R.heuresMinutes(1.5), "1 h 30");
  assert.equal(R.heuresMinutes(0.25), "15 min");
  assert.equal(R.heuresMinutes(2), "2 h");
  assert.equal(R.motsGrille({ sections: [{ titre: "Freins" }, { titre: " " }, { titre: "Pneus" }] }), "Freins, Pneus");
});

test("dates courtes : au jour, à l'heure du Québec", () => {
  assert.equal(dateCourte("2026-12-01"), "1er déc. 2026");
  assert.equal(dateCourte("2026-12-31T00:00:00.000Z"), "31 déc. 2026"); // une date sans heure
  assert.equal(dateCourte("2027-01-01T03:00:00.000Z"), "31 déc. 2026"); // 22 h au Québec
  assert.equal(dateCourte(null), "");
  assert.match(dateHeure("2026-12-12T19:05:00Z"), /^12 déc\. 2026/);
  assert.equal(dateHeure(null), "");
});

console.log(`\n${reussis} test${reussis > 1 ? "s" : ""} réussi${reussis > 1 ? "s" : ""}${process.exitCode ? " — des tests ont échoué" : ""}.`);
