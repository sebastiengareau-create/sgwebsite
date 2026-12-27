// Le serveur (Railway) tourne en UTC, pas en heure du Québec — sans ces
// fonctions, "aujourd'hui" et les limites d'une journée changeraient environ
// 4-5h trop tôt (dès 20h au Québec, le serveur pense déjà être le lendemain).

const FUSEAU = "America/Toronto"; // même fuseau que Montréal/Québec

// Retourne la date du jour au Québec, format "YYYY-MM-DD"
function dateAujourdhuiQuebec() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

// Calcule le décalage actuel du Québec par rapport à UTC (-4 en été, -5 en hiver)
function decalageHeuresQuebec(dateReference) {
  const partie = new Intl.DateTimeFormat("en-US", {
    timeZone: FUSEAU, timeZoneName: "shortOffset",
  }).formatToParts(dateReference).find((p) => p.type === "timeZoneName")?.value || "GMT-5";
  return parseInt(partie.replace("GMT", ""), 10) || -5;
}

// Pour une date "YYYY-MM-DD" (comprise comme une journée civile au Québec),
// retourne les vrais instants UTC de son début et sa fin — pour interroger
// correctement la base de données peu importe la saison (heure d'été/hiver)
function limitesJourQuebec(dateStr) {
  const [an, mois, jour] = dateStr.split("-").map(Number);
  const decalage = decalageHeuresQuebec(new Date(Date.UTC(an, mois - 1, jour, 12)));
  const debut = new Date(Date.UTC(an, mois - 1, jour, -decalage, 0, 0, 0));
  const fin = new Date(Date.UTC(an, mois - 1, jour, -decalage + 24, 0, 0, -1));
  return { debut, fin };
}

// Convertit une date + heure exprimées en heure du Québec (ex. envoyées par
// un système externe comme le site de réservation en ligne) vers le bon
// instant UTC à stocker en base de données.
function dateHeureQuebecVersUTC(dateStr, heureStr) {
  const [an, mois, jour] = dateStr.split("-").map(Number);
  const [h, m] = heureStr.split(":").map(Number);
  const decalage = decalageHeuresQuebec(new Date(Date.UTC(an, mois - 1, jour, 12)));
  return new Date(Date.UTC(an, mois - 1, jour, h - decalage, m, 0));
}

// Même chose, mais à partir d'un champ <input type="datetime-local">
// (format "YYYY-MM-DDTHH:MM") — utilisé partout où le gérant/secrétaire
// entre une heure manuellement (ex. attribuer du temps à un employé)
function dateHeureLocaleVersUTC(datetimeLocalStr) {
  const [datePart, heurePart] = datetimeLocalStr.split("T");
  return dateHeureQuebecVersUTC(datePart, heurePart);
}

// Pour une année + un mois (1-12), retourne les vrais instants UTC de son
// début et sa fin, en heure du Québec — même logique que limitesJourQuebec
// mais pour un mois complet (utilisé par la fermeture de période).
function limitesMoisQuebec(annee, mois) {
  const dernierJour = new Date(Date.UTC(annee, mois, 0)).getUTCDate();
  const { debut } = limitesJourQuebec(`${annee}-${String(mois).padStart(2, "0")}-01`);
  const { fin } = limitesJourQuebec(`${annee}-${String(mois).padStart(2, "0")}-${String(dernierJour).padStart(2, "0")}`);
  return { debut, fin };
}

// Clé courte ("lun".."dim", même convention que Parametre "heures_XXX") du
// jour de semaine d'une date, en heure du Québec.
function jourSemaineQuebec(date) {
  const jourAnglais = new Intl.DateTimeFormat("en-US", { timeZone: FUSEAU, weekday: "short" }).format(new Date(date));
  return { Sun: "dim", Mon: "lun", Tue: "mar", Wed: "mer", Thu: "jeu", Fri: "ven", Sat: "sam" }[jourAnglais];
}

// "YYYY-MM-DD" du jour calendaire réel d'une date en heure du Québec, peu
// importe l'heure UTC de stockage — utilisé pour regrouper des entrées de
// temps par jour travaillé.
function dateQuebecStr(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(date));
}

// Le jour écrit dans un champ date (« 2027-01-01 ») → Date à midi UTC : le même
// jour partout au Québec. (À minuit UTC, on est encore la veille au soir : un
// achat du 1er tombait dans le mois d'avant.) null si ce jour n'existe pas.
function lireJour(texte) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(texte || ""))) return null;
  const date = new Date(`${texte}T12:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === texte ? date : null;
}

// L'inverse : le jour que la personne avait écrit. Les dates enregistrées avant
// lireJour sont à minuit UTC pile : leur jour est celui de l'heure UTC.
function jourEcrit(date) {
  const iso = new Date(date).toISOString();
  return iso.endsWith("T00:00:00.000Z") ? iso.slice(0, 10) : dateQuebecStr(date);
}

// Liste chaque jour calendaire (Québec) entre deux instants inclusivement,
// avec son jour de semaine — utilisé pour calculer les heures d'ouverture
// attendues sur une période de paie (voir lib/paie.js).
function joursCalendairesQuebec(debut, fin) {
  const jours = [];
  let curseurStr = dateQuebecStr(debut);
  const finStr = dateQuebecStr(fin);
  let curseur = new Date(`${curseurStr}T12:00:00Z`); // midi UTC : jamais près d'un changement d'heure d'été/hiver
  while (curseurStr <= finStr) {
    jours.push({ dateStr: curseurStr, jour: jourSemaineQuebec(curseur) });
    curseur = new Date(curseur.getTime() + 86400000);
    curseurStr = dateQuebecStr(curseur);
  }
  return jours;
}

module.exports = { dateAujourdhuiQuebec, limitesJourQuebec, limitesMoisQuebec, dateHeureQuebecVersUTC, dateHeureLocaleVersUTC, jourSemaineQuebec, dateQuebecStr, lireJour, jourEcrit, joursCalendairesQuebec, FUSEAU };
