// Visuel de l'accueil de la Paie, sans base de données : le compte à
// rebours de la prochaine paie (calendrier de l'en-tête,
// app/gerant/paie/BureauPaie.js) et la phrase de l'en-tête.

import { argent } from "./format";

const JOUR = new Intl.DateTimeFormat("fr-CA", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const JOUR_LONG = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

// Prochaine paie (« YYYY-MM-DD ») vue d'aujourd'hui : { jours, grand, petit,
// texte } pour le calendrier, ou null sans paie prévue
export function prochainePaieVue(dateStr, aujourdhui) {
  if (!dateStr) return null;
  const [a, m, j] = dateStr.split("-").map(Number);
  const [a2, m2, j2] = aujourdhui.split("-").map(Number);
  const jours = Math.round((Date.UTC(a, m - 1, j) - Date.UTC(a2, m2 - 1, j2)) / 86400000);
  const date = new Date(Date.UTC(a, m - 1, j, 12));
  const petit = JOUR.format(date);
  const longue = JOUR_LONG.format(date);
  if (jours === 0) return { jours, grand: "Aujourd'hui", petit, texte: "La paie est versée aujourd'hui" };
  if (jours === 1) return { jours, grand: "Demain", petit, texte: `Prochaine paie demain, ${longue}` };
  return { jours, grand: `J-${jours}`, petit, texte: `Prochaine paie ${longue}, dans ${jours} jours` };
}

// Phrase de l'en-tête : la prochaine paie, un lot à finir, le dernier versé
// dernierLot : { numero, statut, totalNet, nbEmployes } ; brouillons : nombre
export function phrasePaie({ prochaine, dernierLot, brouillons = 0, nbEmployes = 0 }) {
  const morceaux = [];
  if (prochaine) morceaux.push(prochaine.texte);
  if (brouillons > 0) morceaux.push(`${brouillons} lot${brouillons > 1 ? "s" : ""} en brouillon à comptabiliser`);
  if (dernierLot && dernierLot.statut === "COMPTABILISEE") {
    morceaux.push(`dernier lot #${dernierLot.numero} : ${argent(dernierLot.totalNet)} versés à ${dernierLot.nbEmployes} employé${dernierLot.nbEmployes > 1 ? "s" : ""}`);
  }
  if (!morceaux.length) return nbEmployes ? `${nbEmployes} employé${nbEmployes > 1 ? "s" : ""} actif${nbEmployes > 1 ? "s" : ""} · aucun lot de paie encore : calcule la première paie.` : "Aucun employé actif : ajoute le premier pour calculer sa paie.";
  const phrase = morceaux.join(" · ");
  return `${phrase[0].toUpperCase()}${phrase.slice(1)}.`;
}
