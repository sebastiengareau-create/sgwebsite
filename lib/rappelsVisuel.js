// Rappels d'entretien (/secretaire/clients/rappels) : les clients à relancer,
// ceux à joindre autrement que par courriel, ceux déjà rappelés et ce que les
// rappels ont donné. Calculs et textes seulement, vérifiés par
// npm run test:garage ; données : lib/tableauRappels.js.
import { pluriel } from "./bonsVisuel";
import { moisEntre } from "./clientsVisuel";
import { cleMoisQuebec } from "./regroupementDates";

const VERT = "#2f8f4f", AMBRE = "#d98b1c", ORANGE = "#c8641b", ROUGE = "#c0392b", BLEU = "#2563a8", GRIS = "#8a94a3";

// Où en est un client à relancer
export const ETATS_RAPPEL = {
  PRET: { nom: "Courriel prêt", icone: "courriel", classe: "attente", couleur: BLEU },
  SANS_COURRIEL: { nom: "Pas de courriel", icone: "telephone", classe: "attente", couleur: AMBRE },
  DESABONNE: { nom: "Désabonné", icone: "bloque", classe: "retard", couleur: ROUGE },
};
export const VUES_RAPPELS = {
  RELANCER: { nom: "À relancer", vide: "Personne à relancer pour l'instant." },
  JOINDRE: { nom: "À appeler", vide: "Tout le monde a un courriel à son dossier." },
  RAPPELES: { nom: "Déjà rappelés", vide: "Aucun rappel envoyé dans la dernière année." },
};
export const vueDuClient = (c) => (c.etat === "PRET" ? "RELANCER" : "JOINDRE");

// Un seul courriel par client : ses véhicules ensemble, celui vu il y a le plus
// longtemps d'abord. vehicules : ceux de vehiculesARelancer (déjà dans cet ordre)
export function parClient(vehicules) {
  const clients = new Map();
  for (const { client, etat, ...v } of vehicules) {
    if (!clients.has(client.id)) clients.set(client.id, { ...client, etat, vehicules: [] });
    clients.get(client.id).vehicules.push(v);
  }
  return [...clients.values()];
}

export const moisSansVisite = (c, maintenant = new Date()) => moisEntre(c.vehicules[0].derniereVisite, maintenant);
export const textePlusDe = (mois) => (mois >= 24 ? `${Math.floor(mois / 12)} ans` : mois >= 12 ? (mois === 12 ? "1 an" : `1 an et ${mois - 12} mois`) : `${mois} mois`);

// Depuis combien de temps ils ne sont pas venus, d'après le délai réglé
export function tranchesAttente(clients, delai, maintenant = new Date()) {
  const bornes = [delai, delai + 3, delai + 6, delai + 12], couleurs = [VERT, AMBRE, ORANGE, ROUGE];
  return bornes.map((debut, i) => {
    const fin = bornes[i + 1] ?? Infinity;
    return {
      cle: String(debut), couleur: couleurs[i], titre: fin === Infinity ? `${debut} mois et plus` : `${debut} à ${fin - 1} mois`,
      total: clients.filter((c) => { const m = moisSansVisite(c, maintenant); return (m >= debut || i === 0) && m < fin; }).length,
    };
  });
}

// ---------- Ce que les rappels ont donné ----------
// rappeles : [{ id, client, vehicule, le (dernier rappel), visite, rdv }] ;
// visite : son premier bon depuis ; rdv : son prochain rendez-vous
export const estRevenu = (r) => !!(r.visite || r.rdv);
export function resultatRappels(rappeles) {
  const revenus = rappeles.filter(estRevenu).length;
  return { total: rappeles.length, revenus, attente: rappeles.length - revenus, taux: rappeles.length ? Math.round((revenus / rappeles.length) * 100) : null };
}
// Les six derniers mois, celui-ci en dernier
export function rappelsParMois(rappeles, maintenant = new Date(), nb = 6) {
  const [an, mois] = cleMoisQuebec(maintenant).split("-").map(Number);
  return Array.from({ length: nb }, (_, i) => {
    const jour = new Date(Date.UTC(an, mois - nb + i, 1, 12)), cle = jour.toISOString().slice(0, 7);
    return { cle, total: rappeles.filter((r) => cleMoisQuebec(r.le) === cle).length, nom: new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "UTC" }).format(jour) };
  });
}

// ---------- Les textes ----------
export function phraseRappels({ prets, autres, delai, auto, courriel, maintenant = new Date() }) {
  if (!prets.length && !autres.length) return `Tout le monde est revenu depuis ${delai} mois, ou a déjà reçu son rappel.`;
  if (!courriel) return `${pluriel(prets.length + autres.length, "client")} à relancer. Les courriels ne sont pas configurés ici : un appel fera l'affaire.`;
  const premier = prets[0] || autres[0];
  const depuis = `Le plus ancien : ${premier.nom}, aucune visite depuis ${textePlusDe(moisSansVisite(premier, maintenant))}.`;
  if (!prets.length) return `${pluriel(autres.length, "client")} à appeler : aucun courriel à envoyer. ${depuis}`;
  if (prets.length === 1) return `Un rappel ${auto ? "partira tout seul en journée" : "prêt à envoyer"} : ${premier.nom}, aucune visite depuis ${textePlusDe(moisSansVisite(premier, maintenant))}.`;
  return auto ? `${prets.length} rappels partiront tout seuls en journée. ${depuis}` : `${prets.length} rappels prêts à envoyer. ${depuis}`;
}

export function texteEnvoi({ envoyes, echecs }) {
  const partis = envoyes ? `${pluriel(envoyes, "rappel")} ${envoyes > 1 ? "envoyés" : "envoyé"}.` : "Aucun rappel envoyé.";
  return { texte: echecs.length ? `${partis} Refusé${echecs.length > 1 ? "s" : ""} : ${echecs.map((e) => e.a).join(", ")}.` : partis, alerte: echecs.length > 0 || !envoyes };
}

export const COULEURS_RAPPELS = { BLEU, VERT, AMBRE, GRIS };
