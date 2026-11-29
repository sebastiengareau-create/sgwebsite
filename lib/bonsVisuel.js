// Visuel de l'accueil des Bons de commande / Factures, sans base de
// données : les fiches accrochées au rail du comptoir (un bon ouvert par
// fiche, app/secretaire/ComptoirBons.js) et la phrase de l'en-tête.

import { argent } from "./format";

// État d'une fiche, et sa couleur (les mêmes que les compteurs et la liste)
export const ETATS_FICHE = {
  TRAVAIL: { libelle: "Chrono en marche", couleur: "#3b74c9" },
  COURS: { libelle: "En cours", couleur: "#3b74c9" },
  PRET: { libelle: "Prêt, client avisé", couleur: "#2f9e57" },
  ATTENTE: { libelle: "En attente", couleur: "#d08a12" },
  PLANIFIE: { libelle: "Planifié", couleur: "#9a7fc7" },
};
const RANG = { TRAVAIL: 0, COURS: 1, PRET: 2, ATTENTE: 3, PLANIFIE: 4 };

// « 2026-114 » → « 114 » ; un numéro sans tiret reste entier
export const numeroCourt = (numero) => String(numero || "").split("-").pop();

// Fiches du rail : les bons ouverts (en attente ou en cours), chrono en
// marche d'abord, puis en cours, prêts, en attente et planifiés (par date
// prévue). bons : [{ id, numero, statut, avisPretLe, datePrevue, client }] ;
// enChrono : Set des bons dont un chrono tourne ; finAujourdhui : Date
export function fichesDuRail(bons, enChrono = new Set(), finAujourdhui = new Date()) {
  return bons
    .filter((b) => b.statut === "EN_ATTENTE" || b.statut === "EN_COURS")
    .map((b) => {
      const etat = enChrono.has(b.id) ? "TRAVAIL"
        : b.avisPretLe ? "PRET"
        : b.statut === "EN_COURS" ? "COURS"
        : b.datePrevue && new Date(b.datePrevue) > finAujourdhui ? "PLANIFIE" : "ATTENTE";
      const client = (b.clientNomAffiche || "").trim() || b.client?.nom || "";
      return {
        id: b.id, numero: b.numero, court: numeroCourt(b.numero), etat,
        client: client.split(/\s+/)[0] || "",
        datePrevue: b.datePrevue || null,
        texte: [`Bon ${b.numero}`, client, ETATS_FICHE[etat].libelle.toLowerCase()].filter(Boolean).join(" · "),
      };
    })
    .sort((a, b) => RANG[a.etat] - RANG[b.etat] || (a.etat === "PLANIFIE" ? new Date(a.datePrevue) - new Date(b.datePrevue) : 0));
}

// Phrase de l'en-tête : les bons ouverts et la facturation du jour
export function phraseComptoir({ fiches, factureAujourdhui = 0 }) {
  const n = fiches.length;
  const enCours = fiches.filter((f) => f.etat === "TRAVAIL" || f.etat === "COURS").length;
  const prets = fiches.filter((f) => f.etat === "PRET").length;
  const facture = factureAujourdhui > 0.005 ? `${argent(factureAujourdhui)} facturés aujourd'hui` : "rien de facturé aujourd'hui pour l'instant";
  if (!n) return `Aucun bon ouvert · ${facture}.`;
  const details = [enCours && `${enCours} en cours`, prets && `${prets} prêt${prets > 1 ? "s" : ""} à facturer`].filter(Boolean).join(", ");
  return `${n} bon${n > 1 ? "s" : ""} ouvert${n > 1 ? "s" : ""}${details ? ` (${details})` : ""} · ${facture}.`;
}
