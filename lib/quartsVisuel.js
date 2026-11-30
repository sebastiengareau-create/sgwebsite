// Visuel des feuilles de temps (module Pointage de quart), sans base de
// données : l'état de la période, le ruban de ses jours, les cartes du
// râtelier de l'en-tête (app/gerant/feuilles-temps/HorodateurMural.js), la
// phrase et la chronologie d'une journée (travail, dîner, pause).
// Vérifié par npm run test:garage.

const FUSEAU = "America/Toronto";
export const SEMAINE_NORMALE = 40;

export const COULEURS_QUART = { TRAVAIL: "#2f9e57", DINER: "#d08a12", PAUSE: "#3b74c9" };
export const LIBELLES_QUART = { TRAVAIL: "Travail", DINER: "Dîner", PAUSE: "Pause" };

const decaler = (dateStr, jours) => new Date(new Date(`${dateStr}T12:00:00Z`).getTime() + jours * 86400000).toISOString().slice(0, 10);
export const joursDeLaPeriode = (debut, fin) => {
  const out = [];
  for (let d = debut; d <= fin; d = decaler(d, 1)) out.push(d);
  return out;
};
const r2 = (n) => Math.round(n * 100) / 100;
export const heuresLisibles = (n) => `${(Number(n) || 0).toLocaleString("fr-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} h`;
const JOUR_COURT = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: "UTC" });
const jourCourt = (d) => JOUR_COURT.format(new Date(`${d}T12:00:00Z`));
const LETTRES = ["D", "L", "M", "M", "J", "V", "S"];

// État de la période : approuvée (verrouillée), à corriger ou à approuver
// (terminée), ou en cours
export function etatPeriode({ verrou = null, terminee = false, bloquantes = 0 }) {
  if (verrou) return { code: "VERROUILLEE", libelle: "Approuvée et verrouillée", court: "Approuvée", couleur: "#2f9e57", icone: "🔒" };
  if (terminee && bloquantes > 0) return { code: "A_CORRIGER", libelle: "À corriger avant d'approuver", court: "À corriger", couleur: "#d64545", icone: "⚠️" };
  if (terminee) return { code: "A_APPROUVER", libelle: "Terminée, à approuver", court: "À approuver", couleur: "#d08a12", icone: "✍️" };
  return { code: "EN_COURS", libelle: "Période en cours", court: "En cours", couleur: "#3b74c9", icone: "🕒" };
}

// Totaux de la période, toutes feuilles : payées, sur bons, internes,
// supplémentaires, anomalies
export function totauxFeuilles(feuilles) {
  const t = feuilles.reduce((s, f) => ({
    payees: s.payees + f.total.payees, bons: s.bons + f.total.bons, internes: s.internes + f.total.internes,
    sup: s.sup + f.heuresSupplementaires, feries: s.feries + (f.heuresFeries || 0),
    anomalies: s.anomalies + f.nbAnomalies, bloquantes: s.bloquantes + f.nbBloquantes,
  }), { payees: 0, bons: 0, internes: 0, sup: 0, feries: 0, anomalies: 0, bloquantes: 0 });
  for (const k of ["payees", "bons", "internes", "sup", "feries"]) t[k] = r2(t[k]);
  t.efficacite = t.payees > 0 ? t.bons / t.payees : null;
  t.enCours = feuilles.filter((f) => f.jours.some((j) => j.enCours)).length;
  return t;
}

// Ruban des jours de la période, toute l'équipe (ou un employé : feuilles
// d'un seul) : [{ dateStr, lettre, numero, heures, employes, anomalies,
// bloquantes, enCours, finDeSemaine, aujourdhui, futur, ratio }]
export function rubanJours(feuilles, { debut, fin }, aujourdhui) {
  const jours = joursDeLaPeriode(debut, fin).map((dateStr) => {
    const dow = new Date(`${dateStr}T12:00:00Z`).getUTCDay();
    let heures = 0;
    let employes = 0;
    let anomalies = 0;
    let bloquantes = 0;
    let enCours = false;
    for (const f of feuilles) {
      const j = f.jours.find((x) => x.dateStr === dateStr);
      if (!j) continue;
      heures += j.payees;
      if (j.payees > 0 || j.enCours) employes += 1;
      anomalies += j.anomalies.length;
      bloquantes += j.anomalies.filter((a) => a.bloquante).length;
      enCours = enCours || j.enCours;
    }
    return {
      dateStr, lettre: LETTRES[dow], numero: Number(dateStr.slice(8, 10)), heures: r2(heures), employes, anomalies, bloquantes, enCours,
      finDeSemaine: dow === 0 || dow === 6, aujourdhui: dateStr === aujourdhui, futur: dateStr > aujourdhui,
    };
  });
  const max = Math.max(0, ...jours.map((j) => j.heures));
  return jours.map((j) => ({ ...j, ratio: max > 0 ? j.heures / max : 0 }));
}

// Heures normales de la période : 40 h par semaine (au prorata des jours)
export const heuresNormales = (debut, fin) => r2((joursDeLaPeriode(debut, fin).length / 7) * SEMAINE_NORMALE);

// Cartes du râtelier : une par employé (dans l'ordre des feuilles)
// → [{ id, nom, prenom, role, payees, sup, anomalies, bloquantes, enCours, ratio }]
export function cartesPointage(feuilles, normales) {
  return feuilles.map((f) => ({
    id: f.employe.id, nom: f.employe.nom, prenom: String(f.employe.nom || "").trim().split(/\s+/)[0] || "", role: f.employe.role,
    payees: r2(f.total.payees), sup: r2(f.heuresSupplementaires), anomalies: f.nbAnomalies, bloquantes: f.nbBloquantes,
    enCours: f.jours.some((j) => j.enCours), ratio: normales > 0 ? Math.min(1.25, f.total.payees / normales) : 0,
  }));
}

// Phrase de l'en-tête
export function phraseFeuilles({ debut, fin, totaux, nbEmployes, etat }) {
  const periode = `Du ${jourCourt(debut)} au ${jourCourt(fin)}`;
  if (!nbEmployes) return `${periode} : aucun pointage pour l'instant.`;
  const morceaux = [`${periode} : ${heuresLisibles(totaux.payees)} payées à ${nbEmployes} employé${nbEmployes > 1 ? "s" : ""}${totaux.sup > 0 ? `, dont ${heuresLisibles(totaux.sup)} supplémentaires` : ""}`];
  if (totaux.anomalies > 0) morceaux.push(`${totaux.anomalies} anomalie${totaux.anomalies > 1 ? "s" : ""}${totaux.bloquantes > 0 ? ` (${totaux.bloquantes} à corriger)` : " à vérifier"}`);
  morceaux.push(etat.code === "VERROUILLEE" ? "approuvée" : etat.code === "EN_COURS" ? "en cours" : "à approuver");
  return `${morceaux.join(" · ")}.`;
}

// Minutes depuis minuit, heure du Québec
const HEURE = new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU, hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export function minutesQuebec(instant) {
  const [h, m] = HEURE.format(new Date(instant)).split(":").map(Number);
  return (h % 24) * 60 + m;
}

// Chronologie d'une journée : [{ id, type, debut, fin, ouvert }] en minutes
// (heure du Québec) ; un quart encore ouvert va jusqu'à maintenant s'il est
// en cours, sinon il est marqué ouvert (départ non pointé)
export function segmentsJour(jour, maintenant = new Date()) {
  const fin = (x) => (x.fin ? minutesQuebec(x.fin) : jour.enCours ? minutesQuebec(maintenant) : null);
  return [...(jour.quarts || []), ...(jour.segments || [])]
    .map((x) => {
      const d = minutesQuebec(x.debut);
      const f = fin(x);
      return { id: x.id, type: x.type, debut: d, fin: f == null ? Math.min(d + 45, 24 * 60) : Math.max(f, d), ouvert: !x.fin };
    })
    .sort((a, b) => (a.type === "TRAVAIL" ? 0 : 1) - (b.type === "TRAVAIL" ? 0 : 1) || a.debut - b.debut);
}

// Fenêtre commune des chronologies d'un employé, en heures pleines : de
// 7 h à 18 h au moins, élargie à ses pointages
export function fenetreChronologie(jours, maintenant = new Date()) {
  let min = 7 * 60;
  let max = 18 * 60;
  for (const j of jours) {
    for (const s of segmentsJour(j, maintenant)) {
      min = Math.min(min, s.debut);
      max = Math.max(max, s.fin);
    }
  }
  return { min: Math.floor(min / 60) * 60, max: Math.min(24 * 60, Math.ceil(max / 60) * 60) };
}
