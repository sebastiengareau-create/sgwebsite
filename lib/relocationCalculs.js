// Relocation des logements (Immobilier → À louer) : calculs sans accès à la
// base, donc utilisables aussi dans le navigateur et vérifiés par
// npm run test:immobilier. Le serveur est dans lib/relocation.js.

import { TYPES_LOGEMENT, SERVICES_BAIL, ANIMAUX, FUMEUR, ajouterMois, jourQuebec, bailActuel, bailSuivant, nomLogement, libelle, servicesListe } from "./immobilierCalculs";

const JOUR = 86400000;
const jourDe = (d) => Math.floor(new Date(d).getTime() / JOUR);
// Jour (nombre de jours depuis 1970) → date à midi UTC, comme les dates enregistrées
const dateDuJour = (j) => new Date(j * JOUR + 12 * 3600000);

export const STATUTS_ANNONCE = [
  { code: "BROUILLON", label: "Brouillon", couleur: "#8A8579" },
  { code: "PUBLIEE", label: "En ligne", couleur: "#6FA96B" },
  { code: "LOUEE", label: "Louée", couleur: "#7c5cc4" },
  { code: "RETIREE", label: "Retirée", couleur: "#8A8579" },
];

export const STATUTS_CANDIDAT = [
  { code: "NOUVEAU", label: "Nouvelle demande", couleur: "#3b7bd8", icone: "🆕" },
  { code: "VISITE", label: "Visite prévue", couleur: "#D98A2B", icone: "🗓️" },
  { code: "RETENU", label: "Retenu", couleur: "#6FA96B", icone: "✅" },
  { code: "REFUSE", label: "Refusé", couleur: "#C2453B", icone: "✕" },
  { code: "DESISTE", label: "Désisté", couleur: "#8A8579", icone: "↩︎" },
];

// Statuts d'un candidat encore à l'étude (ni retenu, ni écarté)
export const CANDIDAT_OUVERT = ["NOUVEAU", "VISITE"];

export const MAX_PHOTOS_ANNONCE = 8;

// Logements à relouer : vacants, ou dont le locataire quitte (réponse
// « Quitte » à l'avis de modification, ou date de départ inscrite) ; sans
// annonce en cours (brouillon ou en ligne) ni bail suivant déjà signé.
// Stationnements et rangements exclus. → [{ logement, raison, libreLe, bail }], les plus tôt libres d'abord
export function logementsALouer(logements, maintenant = new Date()) {
  const auj = jourQuebec(maintenant);
  const liste = [];
  for (const l of logements) {
    if (!["LOGEMENT", "COMMERCIAL"].includes(l.type)) continue;
    if ((l.annonces || []).some((a) => ["BROUILLON", "PUBLIEE"].includes(a.statut))) continue;
    if (bailSuivant(l, maintenant)) continue;
    const bail = bailActuel(l, maintenant);
    if (!bail) {
      liste.push({ logement: l, raison: "VACANT", libreLe: dateDuJour(auj), bail: null });
      continue;
    }
    const depart = bail.terminaisonLe || (bail.reponseAvis === "QUITTE" ? bail.dateFin : null);
    if (!depart) continue;
    const libre = Math.max(auj, jourDe(depart) + 1);
    liste.push({ logement: l, raison: bail.terminaisonLe ? "DEPART" : "QUITTE", libreLe: dateDuJour(libre), bail });
  }
  return liste.sort((a, b) => a.libreLe - b.libreLe);
}

// Pourquoi le logement est à louer, en mots
export function raisonALouer(x) {
  if (x.raison === "VACANT") return "Vacant";
  if (x.raison === "QUITTE") return "Le locataire quitte à la fin du bail";
  return "Le locataire part";
}

// Valeurs de départ d'une annonce : titre, loyer (loyer visé du logement,
// sinon le nouveau loyer proposé ou le loyer du dernier bail), date de
// disponibilité, services, animaux et stationnement du dernier bail.
export function annonceParDefaut(logement, { immeuble, dernierBail, libreLe } = {}, maintenant = new Date()) {
  const type = TYPES_LOGEMENT.find((t) => t.code === logement.type);
  const quoi = logement.type === "COMMERCIAL" ? "Local commercial" : logement.pieces ? `${logement.pieces}` : type?.label || "Logement";
  const ou = immeuble?.ville || immeuble?.nom || "";
  const places = (dernierBail?.stationnementExterieur || 0) + (dernierBail?.stationnementInterieur || 0);
  return {
    titre: `${quoi} à louer${ou ? ` — ${ou}` : ""}`.slice(0, 120),
    loyer: logement.loyerVise || dernierBail?.nouveauLoyer || dernierBail?.loyer || null,
    disponibleLe: libreLe || dateDuJour(jourQuebec(maintenant)),
    dureeMois: 12,
    services: dernierBail?.services || null,
    animaux: dernierBail?.animaux || null,
    fumeur: dernierBail?.fumeur || null,
    stationnement: places > 0 ? `${places} place${places > 1 ? "s" : ""}${dernierBail?.stationnementInterieur ? " (dont intérieure)" : ""}` : null,
  };
}

// « Libre dès maintenant » ou « Libre le 1er juillet 2027 »
export function disponibiliteLisible(disponibleLe, maintenant = new Date()) {
  if (!disponibleLe || jourDe(disponibleLe) <= jourQuebec(maintenant)) return "Libre dès maintenant";
  const d = new Date(disponibleLe);
  const jour = d.getUTCDate();
  const mois = new Intl.DateTimeFormat("fr-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(d);
  return `Libre le ${jour === 1 ? "1er" : jour} ${mois}`;
}

// Faits de l'annonce en puces lisibles, pour la page publique
export function faitsAnnonce(a, logement) {
  return [
    logement?.pieces && { icone: "🚪", texte: logement.pieces },
    logement?.superficie && { icone: "📐", texte: `${Math.round(logement.superficie)} pi²` },
    logement?.etage && { icone: "🏢", texte: /^\d+$/.test(String(logement.etage)) ? `${logement.etage}${logement.etage === "1" ? "er" : "e"} étage` : logement.etage },
    a.stationnement && { icone: "🅿️", texte: `Stationnement : ${a.stationnement}` },
    a.animaux && { icone: "🐾", texte: `Animaux : ${libelle(ANIMAUX, a.animaux).toLowerCase()}` },
    a.fumeur && { icone: "🚭", texte: libelle(FUMEUR, a.fumeur) },
    a.dureeMois && { icone: "📜", texte: `Bail de ${a.dureeMois} mois` },
  ].filter(Boolean);
}

export const servicesAnnonce = (services) => servicesListe(services).map((c) => libelle(SERVICES_BAIL, c));

// ---------- Demande d'un candidat ----------

const COURRIEL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const texte = (v, max) => {
  const t = String(v ?? "").trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : null;
};
const texteLong = (v, max) => {
  const t = String(v ?? "").trim();
  return t ? t.slice(0, max) : null;
};
// « 2027-07-01 » → date à midi UTC ; invalide → undefined ; vide → null
function dateDe(v) {
  if (v == null || v === "") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v));
  if (!m) return undefined;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
  return d.getUTCMonth() === Number(m[2]) - 1 ? d : undefined;
}

// Demande reçue de la page publique → { data } ou { erreur } (ou { robot }
// si la case piège, invisible aux personnes, est remplie). Seulement ce qui
// sert à choisir un locataire : ni NAS, ni numéro de permis, ni dépôt. La
// date de naissance n'est gardée qu'avec le consentement à la vérification
// de crédit.
export function validerDemande(entree = {}, maintenant = new Date()) {
  if (String(entree.site || "").trim()) return { robot: true };
  const nom = texte(entree.nom, 120);
  if (!nom || nom.length < 2) return { erreur: "Indiquez votre nom." };
  const courriel = texte(entree.courriel, 160)?.toLowerCase() || null;
  if (courriel && !COURRIEL.test(courriel)) return { erreur: "Ce courriel ne semble pas valide." };
  const telephone = texte(entree.telephone, 40);
  if (telephone && String(telephone).replace(/\D/g, "").length < 10) return { erreur: "Indiquez un numéro de téléphone à 10 chiffres." };
  if (!courriel && !telephone) return { erreur: "Indiquez un courriel ou un téléphone pour qu'on vous réponde." };
  let occupants = null;
  if (entree.occupants !== "" && entree.occupants != null) {
    occupants = Number(entree.occupants);
    if (!Number.isInteger(occupants) || occupants < 1 || occupants > 20) return { erreur: "Nombre d'occupants invalide." };
  }
  const emmenagementLe = dateDe(entree.emmenagementLe);
  if (emmenagementLe === undefined) return { erreur: "Date d'emménagement invalide." };
  const consentementCredit = entree.consentementCredit === true;
  let dateNaissance = null;
  if (consentementCredit) {
    dateNaissance = dateDe(entree.dateNaissance);
    if (!dateNaissance) return { erreur: "Pour la vérification de crédit, indiquez votre date de naissance." };
    const age = (maintenant - dateNaissance) / (365.25 * JOUR);
    if (age < 18 || age > 120) return { erreur: "Date de naissance invalide." };
  }
  return {
    data: {
      nom, courriel, telephone, occupants, emmenagementLe, consentementCredit, dateNaissance,
      adresseActuelle: texte(entree.adresseActuelle, 300),
      locateurActuel: texte(entree.locateurActuel, 300),
      animaux: texte(entree.animaux, 200),
      message: texteLong(entree.message, 2000),
    },
  };
}

// Candidats dans l'ordre de travail : nouvelles demandes (les plus
// anciennes d'abord), visites (la plus proche d'abord), retenu, puis écartés
export function ordreCandidats(candidats) {
  const rang = (c) => ["NOUVEAU", "VISITE", "RETENU", "REFUSE", "DESISTE"].indexOf(c.statut);
  return [...candidats].sort((a, b) => rang(a) - rang(b)
    || (a.statut === "VISITE" ? new Date(a.visiteLe || 8.64e15) - new Date(b.visiteLe || 8.64e15) : 0)
    || new Date(a.creeLe) - new Date(b.creeLe));
}

// Nombre de candidats par statut, et « à traiter » (nouvelles demandes)
export function resumeCandidats(candidats = []) {
  const par = Object.fromEntries(STATUTS_CANDIDAT.map((s) => [s.code, 0]));
  for (const c of candidats) par[c.statut] = (par[c.statut] || 0) + 1;
  return { total: candidats.length, parStatut: par, aTraiter: par.NOUVEAU, visites: par.VISITE };
}

// Dates du bail du candidat retenu : début à la disponibilité (ou demain si
// elle est passée), fin après la durée de l'annonce, la veille du même jour
// → { dateDebut, dateFin }
export function datesNouveauBail(annonce, maintenant = new Date()) {
  const auj = jourQuebec(maintenant);
  const debut = annonce.disponibleLe && jourDe(annonce.disponibleLe) > auj ? jourDe(annonce.disponibleLe) : auj;
  const dateDebut = dateDuJour(debut);
  const duree = Math.max(1, Number(annonce.dureeMois) || 12);
  return { dateDebut, dateFin: new Date(ajouterMois(dateDebut, duree).getTime() - JOUR) };
}

// Nom de l'annonce pour la gestion : « Les Jardins · Logement 202 »
export const nomAnnonce = (a) => [a.logement?.immeuble?.nom, nomLogement(a.logement)].filter(Boolean).join(" · ");
