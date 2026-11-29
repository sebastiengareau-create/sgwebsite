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
