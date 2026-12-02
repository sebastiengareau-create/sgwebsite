// Visuel de l'accueil des Soumissions, sans base de données : l'état de
// chaque soumission (en attente : approuvée en ligne, envoyée, à envoyer,
// refusée ; acceptée : bon créé, facturée, facture annulée), le choix
// En attente / Acceptées / Toutes et ses sous-filtres, les fiches des deux
// tableaux de l'en-tête (app/secretaire/operations/soumissions/
// TableauSoumissions.js) et la phrase. Vérifié par npm run test:garage.

import { argent } from "./format";
import { numeroCourt } from "./bonsVisuel";
import { montantLigne } from "./quantites";

export const RELANCE_JOURS = 7; // envoyée sans réponse depuis plus longtemps : à relancer

// État d'une soumission : à quelle vue elle appartient, son libellé et sa couleur
export const ETATS_SOUMISSION = {
  APPROUVEE: { vue: "ATTENTE", court: "Approuvée en ligne", libelle: "Approuvée en ligne par le client — à accepter", couleur: "#2f9e57", icone: "✍️" },
  ENVOYEE: { vue: "ATTENTE", court: "Envoyée", libelle: "Envoyée au client, en attente de sa réponse", couleur: "#3b74c9", icone: "📧" },
  A_ENVOYER: { vue: "ATTENTE", court: "À envoyer", libelle: "Pas encore envoyée au client", couleur: "#d08a12", icone: "📝" },
  REFUSEE: { vue: "ATTENTE", court: "Refusée", libelle: "Refusée par le client", couleur: "#d64545", icone: "✕" },
  BON: { vue: "ACCEPTEE", court: "Bon créé", libelle: "Acceptée — bon de commande créé", couleur: "#2f9e57", icone: "🔧" },
  FACTUREE: { vue: "ACCEPTEE", court: "Facturée", libelle: "Acceptée et facturée", couleur: "#1d7a49", icone: "🧾" },
  ANNULEE: { vue: "ACCEPTEE", court: "Facture annulée", libelle: "Facture annulée — peut revenir en attente", couleur: "#8a8f98", icone: "↩" },
};

// Les trois vues du sélecteur, et les sous-filtres de chacune
export const VUES_SOUMISSIONS = {
  ATTENTE: { libelle: "En attente", icone: "⏳", couleur: "#d08a12", filtres: ["APPROUVEE", "RELANCER", "ENVOYEE", "A_ENVOYER", "REFUSEE"] },
  ACCEPTEE: { libelle: "Acceptées", icone: "✅", couleur: "#2f9e57", filtres: ["BON", "FACTUREE", "ANNULEE"] },
  TOUTES: { libelle: "Toutes", icone: "📋", couleur: null, filtres: [] },
};
export const FILTRE_RELANCER = { court: "À relancer", libelle: `Envoyée depuis plus de ${RELANCE_JOURS} jours, sans réponse`, couleur: "#c9701a", icone: "⏰" };

// soumission : { statut, bonId, reponseClient, envoyeeLe, factureEnVigueur }
export function etatSoumission(s) {
  if (s.statut === "FACTUREE") return s.factureEnVigueur ? "FACTUREE" : "ANNULEE";
  if (s.statut === "ACCEPTEE" || s.bonId) return "BON";
  if (s.statut === "REFUSEE" || s.reponseClient === "REFUSEE") return "REFUSEE"; // REFUSEE : ancienne valeur
  if (s.reponseClient === "APPROUVEE") return "APPROUVEE";
  if (s.envoyeeLe || s.statut === "ENVOYEE") return "ENVOYEE"; // ENVOYEE : ancienne valeur
  return "A_ENVOYER";
}
export const vueDe = (s) => ETATS_SOUMISSION[etatSoumission(s)].vue;

const JOUR = 86400000;
export const joursDepuis = (date, maintenant = new Date()) => (date ? Math.max(0, Math.floor((new Date(maintenant) - new Date(date)) / JOUR)) : null);

// Envoyée sans réponse depuis plus de RELANCE_JOURS jours
export const aRelancer = (s, maintenant = new Date()) => etatSoumission(s) === "ENVOYEE" && joursDepuis(s.envoyeeLe || s.creeLe, maintenant) > RELANCE_JOURS;

// Total estimé, taxes incluses (heures × taux + pièces), comme la liste
export function montantSoumission(s, { tauxHoraire = 0, tpsTaux = 0, tvqTaux = 0 } = {}) {
  const temps = (s.taches || []).reduce((t, x) => t + (Number(x.tempsEstime) || 0), 0);
  const pieces = (s.taches || []).reduce((t, x) => t + (x.pieces || []).reduce((p, y) => p + montantLigne(Number(y.qte) || 0, Number(y.prixEstime) || 0), 0), 0);
  return Math.round((temps * tauxHoraire + pieces) * (1 + (tpsTaux + tvqTaux) / 100) * 100) / 100;
}

// Filtre de la liste : vue (ATTENTE, ACCEPTEE, TOUTES) et sous-filtre
// (code d'état, ou RELANCER) ; vide : toute la vue
export function filtrerSoumissions(liste, { vue = "ATTENTE", filtre = "" } = {}, maintenant = new Date()) {
  return liste.filter((s) => {
    if (vue !== "TOUTES" && vueDe(s) !== vue) return false;
    if (!filtre) return true;
    if (filtre === "RELANCER") return aRelancer(s, maintenant);
    return etatSoumission(s) === filtre;
  });
}

// Ordre d'une vue : en attente, celles approuvées en ligne d'abord, puis à
// relancer, envoyées, à envoyer et refusées (les plus anciennes d'abord dans
// chaque groupe, elles attendent depuis plus longtemps) ; acceptées : les
// plus récentes d'abord
const RANG_ATTENTE = { APPROUVEE: 0, ENVOYEE: 2, A_ENVOYER: 3, REFUSEE: 4 };
export function trierSoumissions(liste, vue, maintenant = new Date()) {
  const date = (s) => new Date(s.creeLe).getTime();
  if (vue !== "ATTENTE") return [...liste].sort((a, b) => date(b) - date(a));
  const rang = (s) => (aRelancer(s, maintenant) ? 1 : RANG_ATTENTE[etatSoumission(s)] ?? 5);
  return [...liste].sort((a, b) => rang(a) - rang(b) || date(a) - date(b));
}

// Chiffres de l'en-tête et du sélecteur : nombre et total de chaque vue,
// nombre par état, à relancer, et le taux d'acceptation des 90 derniers jours
export function resumeSoumissions(liste, taux, maintenant = new Date()) {
  const r = { ATTENTE: { n: 0, total: 0 }, ACCEPTEE: { n: 0, total: 0 }, TOUTES: { n: liste.length, total: 0 }, etats: {}, relancer: 0, taux: null };
  let recentes = 0;
  let accepteesRecentes = 0;
  for (const s of liste) {
    const etat = etatSoumission(s);
    const vue = ETATS_SOUMISSION[etat].vue;
    const montant = montantSoumission(s, taux);
    r[vue].n += 1;
    r[vue].total += montant;
    r.TOUTES.total += montant;
    r.etats[etat] = (r.etats[etat] || 0) + 1;
    if (aRelancer(s, maintenant)) r.relancer += 1;
    if (joursDepuis(s.creeLe, maintenant) <= 90) {
      recentes += 1;
      if (vue === "ACCEPTEE") accepteesRecentes += 1;
    }
  }
  for (const v of ["ATTENTE", "ACCEPTEE", "TOUTES"]) r[v].total = Math.round(r[v].total * 100) / 100;
  r.taux = recentes ? { pourcent: Math.round((accepteesRecentes / recentes) * 100), sur: recentes } : null;
  return r;
}

// Phrase de l'en-tête
export function phraseSoumissions(r) {
  if (!r.TOUTES.n) return "Aucune soumission encore : crée la première pour donner un estimé avant les travaux.";
  const morceaux = [];
  if (r.ATTENTE.n) {
    const approuvees = r.etats.APPROUVEE || 0;
    morceaux.push(`${r.ATTENTE.n} soumission${r.ATTENTE.n > 1 ? "s" : ""} en attente (${argent(r.ATTENTE.total, 0)})${approuvees ? `, dont ${approuvees} approuvée${approuvees > 1 ? "s" : ""} en ligne à accepter` : ""}`);
  } else {
    morceaux.push("Aucune soumission en attente");
  }
  if (r.ACCEPTEE.n) morceaux.push(`${r.ACCEPTEE.n} acceptée${r.ACCEPTEE.n > 1 ? "s" : ""} (${argent(r.ACCEPTEE.total, 0)})`);
  return `${morceaux.join(" · ")}.`;
}

// Fiches des deux tableaux de l'en-tête : [{ id, court, client, montant,
// etat, relancer, texte }], dans l'ordre de leur vue
export function fichesTableaux(liste, taux, maintenant = new Date()) {
  const fiche = (s) => {
    const etat = etatSoumission(s);
    const montant = montantSoumission(s, taux);
    const relancer = aRelancer(s, maintenant);
    const client = String(s.clientNom || "").trim();
    return {
      id: s.id, court: numeroCourt(s.numero), client: client.split(/\s+/)[0] || "", montant, etat, relancer,
      texte: [`Soumission ${s.numero}`, client, argent(montant), relancer ? FILTRE_RELANCER.court.toLowerCase() : ETATS_SOUMISSION[etat].court.toLowerCase()].filter(Boolean).join(" · "),
    };
  };
  return {
    ATTENTE: trierSoumissions(liste.filter((s) => vueDe(s) === "ATTENTE"), "ATTENTE", maintenant).map(fiche),
    ACCEPTEE: trierSoumissions(liste.filter((s) => vueDe(s) === "ACCEPTEE"), "ACCEPTEE", maintenant).map(fiche),
  };
}

// « Il y a 3 jours », « aujourd'hui », « hier »
export function depuisLisible(jours) {
  if (jours === null || jours === undefined) return "";
  if (jours === 0) return "aujourd'hui";
  if (jours === 1) return "hier";
  return `il y a ${jours} jours`;
}
