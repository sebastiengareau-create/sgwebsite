// Calendrier des rendez-vous, sans base de données : où en est chacun (attendu,
// en retard, arrivé, prêt…), les heures prises et libres d'une journée, la
// prochaine place libre, la disposition des blocs dans la grille, les panneaux
// « Réservé » du bandeau et la phrase de l'en-tête. Les rendez-vous viennent
// de lib/tableauCalendrier.js. Client et serveur. Vérifié par
// npm run test:garage.

import { heureBon, jourBon, pluriel } from "./bonsVisuel";
import { cleJourQuebec, decalerCle } from "./regroupementDates";

const FUSEAU = "America/Toronto";
const espace = (texte) => texte.replace(/ /g, "\u00a0");
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);
const minutesEntre = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);
const parDate = (a, b) => new Date(a.date) - new Date(b.date);

// ---------- Où en est un rendez-vous ----------
// Mêmes couleurs que les Bons (ETATS_BON) ; classe : .facture-statut
export const ETATS_RDV = {
  RETARD: { libelle: "En retard", icone: "alerte", couleur: "#d64545", classe: "retard" },
  PLANIFIE: { libelle: "Planifié", icone: "calendrier", couleur: "#8238cf", classe: "planifie" },
  ATTENTE: { libelle: "En attente", icone: "horloge", couleur: "#d07c00", classe: "attente" },
  COURS: { libelle: "En cours", icone: "outils", couleur: "#1a5fdc", classe: "retour" },
  PRET: { libelle: "Prêt", icone: "crochet", couleur: "#5c9e0a", classe: "payee" },
  FACTURE: { libelle: "Facturé", icone: "document", couleur: "#0a8a3c", classe: "payee" },
  SANS_BON: { libelle: "Sans bon", icone: "horloge", couleur: "#7b8494", classe: "annulee" },
  ANNULE: { libelle: "Annulé", icone: "bloque", couleur: "#7b8494", classe: "annulee" },
};
export const LEGENDE = ["RETARD", "PLANIFIE", "ATTENTE", "COURS", "PRET", "FACTURE"];
const ARRIVES = ["ATTENTE", "COURS", "PRET", "FACTURE"];
const GRACE = 5; // minutes avant de parler de retard

// État du bon d'un rendez-vous. bon : { statut, pretLe, facture: { statut },
// chronos : ceux qui y travaillent }. Facture annulée : le bon reprend son état.
export function etatBonRdv(bon) {
  if (bon.facture && bon.facture.statut !== "ANNULEE") return "FACTURE";
  if (bon.chronos?.length) return "COURS";
  if (bon.pretLe || bon.statut === "TERMINE") return "PRET";
  return bon.statut === "EN_COURS" ? "COURS" : "ATTENTE";
}

// r : { date, duree, annule, source, bon: { etat, ouvert } }. En retard : de
// l'heure prévue jusqu'à la fin de sa place (une heure au moins) ; ensuite,
// « Sans bon » : on ne sait pas si le client est venu. Un bon créé d'avance
// n'est pas une arrivée ; un bon ouvert le jour même à partir du rendez-vous,
// oui.
export function etatRdv(r, maintenant = new Date()) {
  if (r.annule) return "ANNULE";
  const passe = minutesEntre(r.date, maintenant);
  if (r.bon) {
    const venu = passe >= 0 || (r.source !== "BON" && cleJourQuebec(r.bon.ouvert) === cleJourQuebec(r.date));
    return r.bon.etat === "ATTENTE" && !venu ? "PLANIFIE" : r.bon.etat;
  }
  if (passe < GRACE) return "PLANIFIE";
  return passe < Math.max(60, r.duree) ? "RETARD" : "SANS_BON";
}
export const estArrive = (etat) => ARRIVES.includes(etat);
export const minutesRetard = (r, maintenant = new Date()) => (etatRdv(r, maintenant) === "RETARD" ? minutesEntre(r.date, maintenant) : 0);

// Il se déplace tant que son bon n'est pas facturé
export const rdvDeplacable = (r) => !!r && !r.annule && r.bon?.etat !== "FACTURE";

// « Pneus d'hiver — vibration (à droite) » : le service seul, puis ce que le
// client a ajouté (sans son courriel, que d'anciennes réservations y mettaient)
export const motifCourt = (motif) => String(motif || "").split(" — ")[0].split(" (")[0].trim();
export const remarqueMotif = (motif) => String(motif || "").slice(motifCourt(motif).length).split(" — ")
  .map((t) => t.trim().replace(/^\((.*)\)$/, "$1")).filter((t) => t && !/^\S+@\S+$/.test(t)).join(". ");

// ---------- Heures et jours ----------
const HEURE = new Intl.DateTimeFormat("en-US", { timeZone: FUSEAU, hourCycle: "h23", hour: "numeric", minute: "numeric" });
// Heure décimale au Québec : 9 h 30 → 9.5
export function heureDecimale(date) {
  const p = Object.fromEntries(HEURE.formatToParts(new Date(date)).map((x) => [x.type, x.value]));
  return Number(p.hour) + Number(p.minute) / 60;
}
export const enHeures = (texte) => { const [h, m] = texte.split(":").map(Number); return h + m / 60; };
// 9.25 → « 9 h 15 » ; 13 → « 13 h »
export function libelleHeure(heure) {
  const minutes = Math.round(heure * 60), m = minutes % 60;
  return espace(`${Math.floor(minutes / 60)} h${m ? ` ${String(m).padStart(2, "0")}` : ""}`);
}
// Une durée, en heures : 0.5 → « 30 min », 1.5 → « 1 h 30 »
export const libelleDuree = (heures) => (heures > 0 && heures < 1 ? espace(`${Math.round(heures * 60)} min`) : libelleHeure(heures));

const enDate = (cle) => new Date(`${cle}T12:00:00Z`);
function format(options) {
  const f = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", ...options });
  return (cle) => f.format(enDate(cle));
}
const SEMAINE = format({ weekday: "long" }), MOIS = format({ month: "long" });
export const jourCourt = format({ weekday: "short" }); // « lun. »
export const numeroJour = (cle) => Number(cle.slice(8));
const quantieme = (cle) => (numeroJour(cle) === 1 ? "1er" : numeroJour(cle));
const JOUR_MOIS = (cle) => `${quantieme(cle)} ${MOIS(cle)}`; // « 1er février »
export const nomJour = (cle) => majuscule(SEMAINE(cle));
export const jourLong = (cle) => `${nomJour(cle)} ${JOUR_MOIS(cle)}`; // « Mardi 12 janvier »
const joursEntre = (a, b) => Math.round((enDate(b) - enDate(a)) / 86400000);

export const lundi = (cle) => decalerCle(cle, -((enDate(cle).getUTCDay() + 6) % 7));
export const joursDes = (cle, n) => Array.from({ length: n }, (_, i) => decalerCle(cle, i));
export const semaineDe = (cle) => joursDes(lundi(cle), 7);
// Les semaines complètes qui couvrent le mois d'un jour
export function semainesDuMois(cle) {
  const [an, mois] = cle.split("-").map(Number);
  const fin = new Date(Date.UTC(an, mois, 0, 12)).toISOString().slice(0, 10);
  const semaines = [];
  for (let j = lundi(`${cle.slice(0, 7)}-01`); j <= fin; j = decalerCle(j, 7)) semaines.push(semaineDe(j));
  return semaines;
}
// Le premier jour ouvert à partir d'un jour : lui-même, ou le lundi si on est
// fermé la fin de semaine
export const prochainJourOuvert = (cle, heures) => joursDes(cle, 7).find((j) => heuresDuJour(heures, j)) || cle;
export function decalerMois(cle, delta) {
  const [an, mois] = cle.split("-").map(Number);
  return new Date(Date.UTC(an, mois - 1 + delta, 1, 12)).toISOString().slice(0, 10);
}
// « 11 au 15 janvier », « 28 décembre au 2 janvier » ; avec l'année si ce
// n'est pas celle d'aujourd'hui
export function libelleSemaine(jours, aujourdhui = cleJourQuebec(new Date())) {
  const [a, b] = [jours[0], jours[jours.length - 1]], an = b.slice(0, 4) === aujourdhui.slice(0, 4) ? "" : ` ${b.slice(0, 4)}`;
  return a === b ? `${JOUR_MOIS(a)}${an}` : `${MOIS(a) === MOIS(b) ? quantieme(a) : JOUR_MOIS(a)} au ${JOUR_MOIS(b)}${an}`;
}
// « Aujourd'hui », « Demain », « Jeudi 14 », puis « 21 janv. »
export function jourProche(cle, aujourdhui) {
  const jours = joursEntre(aujourdhui, cle);
  return jours === 0 ? "Aujourd'hui" : jours === 1 ? "Demain" : jours > 0 && jours < 7 ? espace(`${nomJour(cle)} ${quantieme(cle)}`) : jourBon(enDate(cle));
}
// « Aujourd'hui, mardi 12 janvier », « Vendredi 15 janvier » ; avec l'année si
// ce n'est pas celle d'aujourd'hui
export function jourTitre(cle, aujourdhui) {
  const jours = joursEntre(aujourdhui, cle), titre = `${nomJour(cle)} ${libelleSemaine([cle], aujourdhui)}`;
  return jours === 0 || jours === 1 ? `${jours ? "Demain" : "Aujourd'hui"}, ${titre.charAt(0).toLowerCase()}${titre.slice(1)}` : titre;
}
// Un moment passé : « aujourd'hui à 9 h », « hier à 17 h », « le 6 janv. »
export function momentPasse(date, maintenant = new Date()) {
  const jours = joursEntre(cleJourQuebec(date), cleJourQuebec(maintenant));
  return jours <= 1 ? `${jours === 1 ? "hier" : "aujourd'hui"} à ${heureBon(date)}` : `le ${jourBon(date)}`;
}

// Heures d'ouverture d'un jour ; null : fermé. heures : { lun: { ouverture,
// fermeture } | null, … }
const CLES = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
// Une date d'adresse (?date=) : « AAAA-MM-JJ », un jour qui existe
export const estJour = (texte) => /^\d{4}-\d{2}-\d{2}$/.test(texte) && !Number.isNaN(Date.parse(texte));
export const heuresDuJour = (heures, cle) => heures[CLES[enDate(cle).getUTCDay()]] || null;

// Dîner d'un jour ouvert, en heures décimales, borné aux heures d'ouverture ;
// null : jour fermé, pas de dîner, ou dîner hors des heures d'ouverture
export function dinerDuJour(heures, diner) {
  if (!heures || !diner) return null;
  const debut = Math.max(enHeures(diner.debut), enHeures(heures.ouverture)), fin = Math.min(enHeures(diner.fin), enHeures(heures.fermeture));
  return fin > debut ? { debut, fin } : null;
}
// La part d'une période bloquée qui tombe ce jour-là, en heures ; null : aucune
export function portionDuJour(periode, cle) {
  const [a, b] = [cleJourQuebec(periode.debut), cleJourQuebec(periode.fin)];
  if (a > cle || b < cle) return null;
  const debut = a < cle ? 0 : heureDecimale(periode.debut), fin = b > cle ? 24 : heureDecimale(periode.fin);
  return fin > debut ? { debut, fin } : null;
}
// « Vendredi 15 janvier, 13 h à 17 h », « Du 21 décembre au 4 janvier »
export function libellePeriode({ debut, fin }) {
  const dernier = new Date(new Date(fin).getTime() - 60000); // minuit : la veille au soir
  const [a, b] = [cleJourQuebec(debut), cleJourQuebec(dernier)];
  const entieres = heureDecimale(debut) === 0 && heureDecimale(dernier) > 23.9;
  if (a === b) return entieres ? `${jourLong(a)}, toute la journée` : `${jourLong(a)}, ${heureBon(debut)} à ${heureBon(fin)}`;
  return entieres ? `Du ${JOUR_MOIS(a)} au ${JOUR_MOIS(b)}` : `Du ${JOUR_MOIS(a)} à ${heureBon(debut)} au ${JOUR_MOIS(b)} à ${heureBon(fin)}`;
}

// ---------- Heures prises et places libres ----------
// regles : { heures, diner, periodes : bloquées, places : rendez-vous à la
// fois, intervalle : minutes entre deux débuts possibles }

// Le rendez-vous avec son jour et ses heures décimales, pour la grille et les
// calculs
export function situer(r) {
  const debut = heureDecimale(r.date);
  return { ...r, jour: cleJourQuebec(r.date), debut, fin: debut + r.duree / 60 };
}
const chevauche = (a, b) => a.debut < b.fin && b.debut < a.fin;

// Les moments ouverts d'une journée, sans le dîner ni les périodes bloquées :
// [{ debut, fin }]
export function plagesOuvertes(cle, { heures, diner, periodes = [] }) {
  const h = heuresDuJour(heures, cle);
  if (!h) return [];
  const retirer = [dinerDuJour(h, diner), ...periodes.map((p) => portionDuJour(p, cle))].filter(Boolean);
  return retirer.reduce(
    (plages, r) => plages.flatMap((p) => (chevauche(p, r) ? [{ debut: p.debut, fin: r.debut }, { debut: r.fin, fin: p.fin }].filter((x) => x.fin > x.debut) : [p])),
    [{ debut: enHeures(h.ouverture), fin: enHeures(h.fermeture) }],
  );
}

// Une journée, en heures : ce qu'on peut prendre (heures ouvertes × places),
// ce qui est pris, ce qui reste libre à partir de maintenant, et la part prise
// (0 à 100). rdvs : ceux de ce jour
const PAS = 0.25;
export function journee(cle, rdvs, regles, maintenant = new Date()) {
  const plages = plagesOuvertes(cle, regles), aujourdhui = cleJourQuebec(maintenant);
  const des = cle < aujourdhui ? 24 : cle > aujourdhui ? 0 : heureDecimale(maintenant);
  let total = 0, prises = 0, libres = 0;
  for (const { debut, fin } of plages) {
    for (let t = debut; t < fin - 0.001; t += PAS) {
      const part = Math.min(PAS, fin - t), milieu = t + part / 2;
      const occupees = Math.min(regles.places, rdvs.filter((r) => r.debut < milieu && r.fin > milieu).length);
      total += regles.places * part;
      prises += occupees * part;
      if (t >= des) libres += (regles.places - occupees) * part;
    }
  }
  return { ouvert: plages.length > 0, total, prises, libres, part: total ? Math.round((prises / total) * 100) : 0 };
}

// Heures d'un mécanicien ce jour-là, sur les heures ouvertes ; les
// chevauchements comptent une fois
export function chargeEmploye(cle, rdvs, regles) {
  let prises = 0, jusqua = 0;
  for (const r of [...rdvs].sort((a, b) => a.debut - b.debut)) {
    prises += Math.max(0, r.fin - Math.max(r.debut, jusqua));
    jusqua = Math.max(jusqua, r.fin);
  }
  return { prises, total: plagesOuvertes(cle, regles).reduce((s, p) => s + p.fin - p.debut, 0) };
}

// Prochaines places libres, une par jour, la plus proche d'abord :
// [{ jour, debut, fin, employeId }] ; fin : tant que ça reste libre, jusqu'à
// deux heures. Mêmes règles que le site de réservation
// (lib/disponibilites.js) : dans les heures ouvertes, et moins de rendez-vous
// qu'il y a de places.
// jours : où chercher ; parJour : Map jour → ses rendez-vous ; mecaniciens :
// [{ id }], pour proposer le moins occupé ; duree : en heures ; employeId :
// avec lui seulement
const PLACE_MAX = 2;
export function placesLibres({ jours, parJour, regles, mecaniciens = [], duree = 1, employeId = null, max = 1, maintenant = new Date() }) {
  const aujourdhui = cleJourQuebec(maintenant), pas = (regles.intervalle || 30) / 60;
  function premiere(jour) {
    const ouvre = heuresDuJour(regles.heures, jour);
    if (!ouvre || jour < aujourdhui) return null;
    const des = jour === aujourdhui ? heureDecimale(maintenant) : 0;
    const rdvs = parJour.get(jour) || [];
    const libre = (creneau, id) => {
      const pris = rdvs.filter((r) => chevauche(r, creneau));
      return pris.length < regles.places && !(id && pris.some((r) => r.employeId === id));
    };
    const heures = (id) => rdvs.reduce((s, r) => (r.employeId === id ? s + r.fin - r.debut : s), 0);
    const parCharge = [...mecaniciens].sort((a, b) => heures(a.id) - heures(b.id));
    for (const plage of plagesOuvertes(jour, regles)) {
      for (let t = enHeures(ouvre.ouverture); t + duree <= plage.fin + 0.001; t += pas) {
        if (t < plage.debut - 0.001 || t < des || !libre({ debut: t, fin: t + duree }, employeId)) continue;
        const qui = employeId || parCharge.find((m) => libre({ debut: t, fin: t + duree }, m.id))?.id || null;
        let fin = t + duree;
        while (fin + pas <= Math.min(plage.fin, t + PLACE_MAX) + 0.001 && libre({ debut: fin, fin: fin + pas }, qui)) fin += pas;
        return { jour, debut: t, fin, employeId: qui };
      }
    }
    return null;
  }
  const places = [];
  for (const jour of jours) {
    if (places.length >= max) break;
    const place = premiere(jour);
    if (place) places.push(place);
  }
  return places;
}

// ---------- La grille ----------
// Première et dernière heure montrées : celles d'ouverture des jours affichés,
// élargies au besoin pour un rendez-vous hors des heures
export function bornesGrille(jours, heures, rdvs = []) {
  const ouverts = jours.map((j) => heuresDuJour(heures, j)).filter(Boolean);
  const debuts = [...ouverts.map((h) => enHeures(h.ouverture)), ...rdvs.map((r) => r.debut)], fins = [...ouverts.map((h) => enHeures(h.fermeture)), ...rdvs.map((r) => r.fin)];
  if (!debuts.length) return { debut: 8, fin: 17 };
  return { debut: Math.floor(Math.min(...debuts)), fin: Math.min(24, Math.ceil(Math.max(...fins))) };
}

// Rendez-vous qui se chevauchent : côte à côte. → { places : Map id → {
// couloir, sur : combien de couloirs }, max }. minimum : hauteur du plus petit
// bloc, en heures
export function disposerCouloirs(liste, minimum = 0) {
  const places = new Map();
  let groupe = [], fins = [], jusqua = 0, max = 1;
  const fermer = () => {
    for (const id of groupe) places.get(id).sur = fins.length;
    max = Math.max(max, fins.length);
    groupe = [];
    fins = [];
  };
  for (const r of [...liste].sort((a, b) => a.debut - b.debut || b.fin - a.fin)) {
    const fin = Math.max(r.fin, r.debut + minimum);
    if (groupe.length && r.debut >= jusqua) fermer();
    let couloir = fins.findIndex((f) => f <= r.debut);
    if (couloir < 0) couloir = fins.length;
    fins[couloir] = fin;
    jusqua = groupe.length ? Math.max(jusqua, fin) : fin;
    places.set(r.id, { couloir, sur: 1 });
    groupe.push(r.id);
  }
  fermer();
  return { places, max };
}

// Heure où tombe un bloc lâché : y est le haut du bloc dans la colonne (px),
// arrondi au quart d'heure et borné pour que le rendez-vous tienne dans la
// grille
export function heureDepot({ y, debutGrille, finGrille, hauteurHeure, dureeMinutes = 60, pasMinutes = 15 }) {
  const pas = pasMinutes / 60;
  const arrondie = Math.round((debutGrille + y / hauteurHeure) / pas) * pas;
  const max = finGrille - Math.max(pas, (Number(dureeMinutes) || 60) / 60);
  return Math.min(Math.max(arrondie, debutGrille), Math.max(debutGrille, max));
}
// « 2026-12-21T09:45:00 » : date et heure locales (Québec) à envoyer à l'API
export function dateLocaleDepot(jour, heure) {
  const minutes = Math.round(heure * 60);
  return `${jour}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}:00`;
}

// ---------- L'équipe ----------
// Rôle d'un employé qui n'est pas mécanicien, dans le choix de l'employé
// assigné : « secrétaire », « gérant »…
const ROLES_COURTS = { MECANICIEN: "mécanicien", SECRETAIRE: "secrétaire", GERANT: "gérant", NIVEAU4: "administration", DEVELOPPEUR: "développeur" };
export const libelleRoleCourt = (role) => ROLES_COURTS[role] || String(role || "").toLowerCase();

const TEINTES = ["#3b74c9", "#c2611f", "#2f8f4f", "#8a4f9e", "#1f8582", "#b8456b", "#6f7a1f", "#4d5a72"];
export const SANS_EMPLOYE = "#7b8494";
// Les mécaniciens, puis les autres employés qui ont un rendez-vous assigné :
// [{ id, nom, prenom, lettre, teinte, mecanicien }]. Deux mêmes prénoms gardent
// l'initiale du nom ; chacun sa teinte, dans l'ordre des noms.
export function equipeCalendrier(employes, rdvs = []) {
  const assignes = new Set(rdvs.map((r) => r.employeId).filter(Boolean));
  const rang = (e) => (e.role === "MECANICIEN" ? 0 : 1);
  const mots = (e) => e.nom.trim().split(/\s+/);
  const equipe = employes.filter((e) => e.role === "MECANICIEN" || assignes.has(e.id)).sort((a, b) => rang(a) - rang(b) || a.nom.localeCompare(b.nom, "fr"));
  return equipe.map((e, i) => {
    const [prenom, ...suite] = mots(e), pareils = equipe.filter((x) => mots(x)[0] === prenom).length > 1;
    return {
      id: e.id, nom: e.nom, prenom: pareils && suite.length ? `${prenom} ${suite[suite.length - 1][0]}.` : prenom, lettre: prenom.charAt(0).toUpperCase() || "?",
      teinte: TEINTES[i % TEINTES.length], mecanicien: e.role === "MECANICIEN",
    };
  });
}

// ---------- Ce qui ressort ----------
// rdvs : situés (situer)

// La prochaine journée, après aujourd'hui et d'ici une semaine, où des clients
// sont attendus : { jour, attendus, aRappeler : ceux sans rappel }
export function prochaineJournee(rdvs, maintenant = new Date()) {
  const aujourdhui = cleJourQuebec(maintenant), limite = decalerCle(aujourdhui, 7);
  const aVenir = rdvs.filter((r) => r.jour > aujourdhui && r.jour <= limite && etatRdv(r, maintenant) === "PLANIFIE").sort(parDate);
  const jour = aVenir[0]?.jour || null, attendus = aVenir.filter((r) => r.jour === jour);
  return { jour, attendus, aRappeler: attendus.filter((r) => !r.rappel) };
}

// Celui de l'aperçu, tant qu'on n'en a pas choisi : le premier en retard,
// sinon le prochain attendu, sinon le dernier passé
export function premierRdv(rdvs, maintenant = new Date()) {
  const actifs = rdvs.filter((r) => !r.annule).sort(parDate), etat = (r) => etatRdv(r, maintenant);
  return actifs.find((r) => etat(r) === "RETARD") || actifs.find((r) => etat(r) === "PLANIFIE") || actifs.filter((r) => new Date(r.date) <= maintenant).pop() || null;
}

// Les rendez-vous d'aujourd'hui, par situation, chacun dans l'ordre des heures
function dujour(rdvs, maintenant) {
  const aujourdhui = cleJourQuebec(maintenant), siens = rdvs.filter((r) => r.jour === aujourdhui && !r.annule).sort(parDate);
  const en = (etats) => siens.filter((r) => etats.includes(etatRdv(r, maintenant)));
  return { aujourdhui, tous: siens, arrives: en(ARRIVES), retards: en(["RETARD"]), planifies: en(["PLANIFIE"]) };
}

// Les panneaux « Réservé » : les clients qu'on attend aujourd'hui, ceux en
// retard d'abord ; plus personne : ceux de la prochaine journée.
// → [{ r, tard, pied }]
export function panneaux(rdvs, maintenant = new Date(), max = 4) {
  const { aujourdhui, retards, planifies } = dujour(rdvs, maintenant);
  const tard = retards.map((r) => ({ r, tard: true, pied: `${libelleDuree(minutesRetard(r, maintenant) / 60)} de retard` }));
  const attendus = planifies.map((r) => {
    const dans = minutesEntre(maintenant, r.date);
    return { r, tard: false, pied: dans <= 0 ? "Maintenant" : dans < 60 ? `Dans ${espace(`${dans} min`)}` : motifCourt(r.motif) };
  });
  const suivants = () => prochaineJournee(rdvs, maintenant).attendus.map((r) => ({ r, tard: false, pied: jourProche(r.jour, aujourdhui) }));
  return (tard.length + attendus.length ? [...tard, ...attendus] : suivants()).slice(0, max);
}

// Phrase de l'en-tête d'un rendez-vous qu'on donne : ce qui manque, puis quand.
// jour : « AAAA-MM-JJ », heure : « HH:MM »
export function phraseNouveauRdv({ client, motif, jour, heure }, aujourdhui = cleJourQuebec(new Date())) {
  if (!client && !motif) return "Le client, le motif et une case libre : le panneau s'écrit à mesure.";
  if (!client) return "Il reste à choisir le client.";
  if (!motif) return `Pour ${client}. Il reste à écrire le motif.`;
  if (!jour || !heure) return `Pour ${client}. Il reste à choisir la date et l'heure.`;
  const quand = jourTitre(jour, aujourdhui);
  return `Prêt à créer pour ${client} : ${quand.charAt(0).toLowerCase()}${quand.slice(1)} à ${libelleHeure(enHeures(heure))}.`;
}

// « 3 véhicules sont arrivés, 9 sont attendus. Karine Bouchard a 20 minutes de
// retard. » vr : on parle de VR
export function phraseCalendrier(rdvs, { vr = false, maintenant = new Date() } = {}) {
  const { aujourdhui, tous, arrives, retards, planifies } = dujour(rdvs, maintenant);
  const attendus = retards.length + planifies.length, suivante = prochaineJournee(rdvs, maintenant);
  const ensuite = suivante.jour
    ? `${tous.length ? "Ensuite" : "Le prochain"} : ${suivante.attendus[0].nom}, ${jourProche(suivante.jour, aujourdhui).toLowerCase()} à ${heureBon(suivante.attendus[0].date)}.`
    : "Personne d'attendu dans les sept prochains jours.";
  if (!tous.length) return `Aucun rendez-vous aujourd'hui. ${ensuite}`;

  const n = arrives.length, venus = n > 1 ? `${n} ${vr ? "VR" : "véhicules"} sont arrivés` : `1 ${vr ? "VR" : "véhicule"} est arrivé`;
  let compte;
  if (n && attendus) compte = `${venus}, ${attendus > 1 ? `${attendus} sont attendus` : "1 est attendu"}.`;
  else if (attendus) compte = attendus > 1 ? `${attendus} clients sont attendus aujourd'hui.` : "Un client est attendu aujourd'hui.";
  else if (n) compte = `${venus} aujourd'hui, plus personne d'attendu.`;
  else compte = `${tous.length} rendez-vous aujourd'hui, plus personne d'attendu.`;

  if (!retards.length) return `${compte} ${planifies.length ? `Prochain : ${planifies[0].nom} à ${heureBon(planifies[0].date)}.` : ensuite}`;
  const minutes = minutesRetard(retards[0], maintenant), duree = minutes < 60 ? espace(pluriel(minutes, "minute")) : libelleHeure(minutes / 60);
  return `${compte} ${retards.length > 1 ? `${retards.length} sont en retard, dont ${retards[0].nom} de ${duree}.` : `${retards[0].nom} a ${duree} de retard.`}`;
}
