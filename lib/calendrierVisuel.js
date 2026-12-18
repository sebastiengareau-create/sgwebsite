// Visuel du calendrier des rendez-vous, sans base de données : les places
// réservées du jour dans le stationnement de l'atelier (en-tête du
// calendrier, app/secretaire/calendrier/StationnementDuJour.js) et la phrase
// de l'en-tête.

const FUSEAU = "America/Toronto";

// Heure d'un rendez-vous au Québec : « 9 h 00 », « 14 h 30 »
export function heureRdv(date) {
  const parties = new Intl.DateTimeFormat("en-US", { timeZone: FUSEAU, hourCycle: "h23", hour: "numeric", minute: "2-digit" }).formatToParts(new Date(date));
  const h = parties.find((p) => p.type === "hour").value;
  const m = parties.find((p) => p.type === "minute").value;
  return `${Number(h)} h ${m}`;
}

// « Denis Ouellet » → « Denis O. » ; un seul mot reste entier
export function nomCourt(nom) {
  const mots = String(nom || "").trim().split(/\s+/).filter(Boolean);
  if (mots.length < 2) return mots[0] || "Client";
  return `${mots[0]} ${mots[mots.length - 1][0].toUpperCase()}.`;
}

// Service demandé, sans le courriel ni la remarque ajoutés au motif
export const motifCourt = (motif) => String(motif || "").split(" — ")[0].split(" (")[0].trim();

// Places réservées d'un jour, dans l'ordre des heures, sans les annulés.
// État de chaque place : ARRIVE (bon créé : le véhicule est à l'atelier),
// ATTENDU (l'heure est passée, pas encore de bon), A_VENIR. La clé du
// véhicule est celle du bon (même dessin et même couleur que dans
// l'atelier), sinon celle du rendez-vous.
// rdvs : [{ id, date, statut, bonId, clientNom, motif, bon: { vehiculeId } }]
export function placesDuJour(rdvs, maintenant = new Date()) {
  return rdvs
    .filter((r) => r.statut !== "ANNULE")
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((r) => {
      const etat = r.bonId ? "ARRIVE" : new Date(r.date) <= maintenant ? "ATTENDU" : "A_VENIR";
      return {
        id: r.id, etat, heure: heureRdv(r.date), nom: nomCourt(r.clientNom), motif: motifCourt(r.motif),
        cle: r.bon?.vehiculeId || r.bonId || r.id,
        texte: [heureRdv(r.date), r.clientNom, motifCourt(r.motif), { ARRIVE: "bon créé", ATTENDU: "attendu, pas encore de bon", A_VENIR: "à venir" }[etat]].filter(Boolean).join(" · "),
      };
    });
}

const JOUR_LONG = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

// Phrase de l'en-tête pour le jour affiché ("YYYY-MM-DD") : aujourd'hui, le
// prochain rendez-vous ; un autre jour, son nombre de rendez-vous
export function phraseJour({ jour, aujourdhui, places, rdvs = [] }) {
  const n = places.length;
  const compte = `${n} rendez-vous`;
  if (jour !== aujourdhui) {
    const nom = JOUR_LONG.format(new Date(`${jour}T12:00:00Z`));
    const Nom = nom[0].toUpperCase() + nom.slice(1);
    return n ? `${Nom} : ${compte}.` : `${Nom} : aucun rendez-vous.`;
  }
  if (!n) return "Aucun rendez-vous aujourd'hui.";
  const prochain = places.find((p) => p.etat === "A_VENIR");
  if (!prochain) return `Aujourd'hui : ${compte}, tous passés.`;
  const r = rdvs.find((x) => x.id === prochain.id);
  return `Aujourd'hui : ${compte} · le prochain à ${prochain.heure}, ${r?.clientNom || prochain.nom}${prochain.motif ? ` (${prochain.motif})` : ""}.`;
}

// ---------- Blocs de la grille (vue Semaine et Par mécanicien) ----------

// « 9 h 00 – 10 h 30 » : début et fin d'un rendez-vous
export function plageRdv(date, dureeMinutes = 60) {
  const fin = new Date(new Date(date).getTime() + (Number(dureeMinutes) || 0) * 60000);
  return `${heureRdv(date)} – ${heureRdv(fin)}`;
}

// Où en est le bon d'un rendez-vous, pour le bloc de la grille et sa fiche.
// bon : { numero, statut, pretLe, facture: { statut }, chronos: [prénoms] }
export const ETATS_BON_RDV = {
  SANS_BON: { libelle: "Pas de bon", couleur: "#64748b" },
  EN_ATTENTE: { libelle: "En attente", couleur: "#d08a12" },
  EN_COURS: { libelle: "En cours", couleur: "#2f6fbf" },
  AU_TRAVAIL: { libelle: "Au travail", couleur: "#1f8f4e" },
  PRET: { libelle: "Prêt", couleur: "#0e9f8e" },
  FACTURE: { libelle: "Facturé", couleur: "#7c4dbd" },
  PAYE: { libelle: "Payé", couleur: "#475569" },
};
export function etatBonRdv(rdv) {
  const bon = rdv?.bon;
  if (!rdv?.bonId || !bon) return { cle: "SANS_BON", ...ETATS_BON_RDV.SANS_BON };
  const facture = bon.facture && bon.facture.statut !== "ANNULEE" ? bon.facture : null;
  const cle = facture ? (facture.statut === "PAYEE" ? "PAYE" : "FACTURE")
    : bon.chronos?.length ? "AU_TRAVAIL"
    : bon.pretLe ? "PRET"
    : bon.statut === "EN_COURS" ? "EN_COURS"
    : "EN_ATTENTE";
  return { cle, ...ETATS_BON_RDV[cle] };
}

// Rôle d'un employé qui n'est pas mécanicien, dans le choix de l'employé
// assigné : « secrétaire », « gérant »…
const ROLES_COURTS = { MECANICIEN: "mécanicien", SECRETAIRE: "secrétaire", GERANT: "gérant", NIVEAU4: "administration", DEVELOPPEUR: "développeur" };
export const libelleRoleCourt = (role) => ROLES_COURTS[role] || String(role || "").toLowerCase();

// Initiales d'un employé : « Guillaume Roy » → « GR »
export function initiales(nom) {
  const mots = String(nom || "").trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return "?";
  return (mots[0][0] + (mots.length > 1 ? mots[mots.length - 1][0] : "")).toUpperCase();
}

// Colonnes de la vue « Par mécanicien » : les mécaniciens actifs d'abord,
// puis les autres employés qui ont un rendez-vous assigné cette semaine,
// et « Non assigné » en tête s'il y en a (ou s'il n'y a aucun employé).
// employes : [{ id, nom, role }] ; rdvs : [{ employeId, statut }]
export function colonnesEmployes(employes, rdvs) {
  const actifs = rdvs.filter((r) => r.statut !== "ANNULE");
  const compte = (id) => actifs.filter((r) => (r.employeId || null) === id).length;
  const assignes = new Set(actifs.map((r) => r.employeId).filter(Boolean));
  const colonnes = employes
    .filter((e) => e.role === "MECANICIEN" || assignes.has(e.id))
    .sort((a, b) => (a.role === "MECANICIEN" ? 0 : 1) - (b.role === "MECANICIEN" ? 0 : 1) || a.nom.localeCompare(b.nom, "fr"))
    .map((e) => ({ id: e.id, nom: e.nom, role: e.role, nb: compte(e.id) }));
  const nbSans = compte(null);
  if (nbSans > 0 || colonnes.length === 0) colonnes.unshift({ id: null, nom: "Non assigné", role: null, nb: nbSans });
  return colonnes;
}

const enHeures = (s) => { const [h, m] = s.split(":").map(Number); return h + m / 60; };

// Dîner d'un jour ouvert, en heures décimales, borné aux heures
// d'ouverture : { debut, fin } ou null (jour fermé, pas de dîner, ou dîner
// hors des heures d'ouverture). diner : { debut: "12:00", fin: "13:00" }
export function dinerDuJour(heures, diner) {
  if (!heures || !diner) return null;
  const debut = Math.max(enHeures(diner.debut), enHeures(heures.ouverture));
  const fin = Math.min(enHeures(diner.fin), enHeures(heures.fermeture));
  return fin > debut ? { debut, fin } : null;
}

// Part (0 à 100) des heures d'ouverture d'un jour, dîner retiré, réservée
// par des rendez-vous (annulés exclus), chevauchements comptés une fois.
// heures : { ouverture: "08:00", fermeture: "17:00" } ou null (fermé)
export function occupationJour(rdvs, heures, diner = null) {
  if (!heures) return 0;
  const ouverture = enHeures(heures.ouverture);
  const fermeture = enHeures(heures.fermeture);
  if (fermeture <= ouverture) return 0;
  const pause = dinerDuJour(heures, diner);
  const heureQc = (d) => {
    const p = new Intl.DateTimeFormat("en-US", { timeZone: FUSEAU, hourCycle: "h23", hour: "numeric", minute: "numeric" }).formatToParts(new Date(d));
    return Number(p.find((x) => x.type === "hour").value) + Number(p.find((x) => x.type === "minute").value) / 60;
  };
  const bandes = rdvs
    .filter((r) => r.statut !== "ANNULE")
    .map((r) => { const d = heureQc(r.date); return [Math.max(d, ouverture), Math.min(d + (r.dureeMinutes || 60) / 60, fermeture)]; })
    // Le dîner ne compte ni dans le réservé ni dans le disponible
    .flatMap(([d, f]) => (pause && d < pause.fin && f > pause.debut ? [[d, pause.debut], [pause.fin, f]] : [[d, f]]))
    .filter(([d, f]) => f > d)
    .sort((a, b) => a[0] - b[0]);
  let total = 0, finCourante = -1;
  for (const [d, f] of bandes) {
    if (f <= finCourante) continue;
    total += f - Math.max(d, finCourante);
    finCourante = f;
  }
  const disponible = fermeture - ouverture - (pause ? pause.fin - pause.debut : 0);
  return disponible > 0 ? Math.round((total / disponible) * 100) : 0;
}

// ---------- Glisser-déposer d'un rendez-vous dans la grille ----------

// Un rendez-vous se déplace tant que son bon n'est pas facturé (ni annulé)
export function rdvDeplacable(rdv) {
  if (!rdv || rdv.statut === "ANNULE") return false;
  const cle = etatBonRdv(rdv).cle;
  return cle !== "FACTURE" && cle !== "PAYE";
}

// Heure de début (heures décimales) où tombe un bloc lâché : y est le haut
// du bloc dans la colonne (px), arrondi au pas (15 min) et borné pour que
// le rendez-vous tienne dans la grille.
export function heureDepot({ y, debutGrille, finGrille, hauteurHeure, dureeMinutes = 60, pasMinutes = 15 }) {
  const brute = debutGrille + y / hauteurHeure;
  const pas = pasMinutes / 60;
  const arrondie = Math.round(brute / pas) * pas;
  const max = finGrille - Math.max(pas, (Number(dureeMinutes) || 60) / 60);
  return Math.min(Math.max(arrondie, debutGrille), Math.max(debutGrille, max));
}

// « 2026-12-21T09:45:00 » : date et heure locales (Québec) à envoyer à
// l'API, d'un jour « YYYY-MM-DD » et d'une heure décimale
export function dateLocaleDepot(jour, heure) {
  const minutes = Math.round(heure * 60);
  const hh = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mm = String(minutes % 60).padStart(2, "0");
  return `${jour}T${hh}:${mm}:00`;
}

// « 9 h 45 » d'une heure décimale
export function libelleHeure(heure) {
  const minutes = Math.round(heure * 60);
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}
