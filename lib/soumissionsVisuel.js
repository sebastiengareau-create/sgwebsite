// Visuel de l'accueil des Soumissions, sans base de données : l'état de
// chaque soumission et sa colonne au tableau, ce que dit sa carte (relance
// dans 4 jours, signée ce matin), les chiffres du haut, le taux d'acceptation
// et la phrase de l'en-tête. Les cartes viennent de lib/tableauSoumissions.js.
// Vérifié par npm run test:garage.

import { argent } from "./format";
import { tachesRetenues, totauxTaches } from "./approbationCalculs";
import { jourBon, momentLisible, noms, pluriel, quandLisible } from "./bonsVisuel";
import { joursDepuis } from "./facturesVisuel";
import { cleMoisQuebec } from "./regroupementDates";

export const RELANCE_JOURS = 7; // envoyée sans réponse depuis plus longtemps : à relancer

// État d'une soumission : au singulier (libelle) et en tête de colonne (titre)
export const ETATS_SOUMISSION = {
  A_ENVOYER: { libelle: "À envoyer", titre: "À envoyer", icone: "crayon", couleur: "#8a6bbd" },
  ENVOYEE: { libelle: "Envoyée", titre: "Envoyées", icone: "courriel", couleur: "#3b74c9" },
  RELANCER: { libelle: "À relancer", titre: "À relancer", icone: "cloche", couleur: "#c98a0c" },
  APPROUVEE: { libelle: "Approuvée", titre: "Approuvées", icone: "crochet", couleur: "#2f8f4f" },
  REFUSEE: { libelle: "Refusée", titre: "Refusées", icone: "bloque", couleur: "#c2453b" },
  // Acceptées : devenues un bon (ou directement une facture)
  BON: { libelle: "Bon créé", icone: "outils", couleur: "#3b74c9" },
  FACTUREE: { libelle: "Facturée", icone: "document", couleur: "#1f8582" },
  ANNULEE: { libelle: "Facture annulée", icone: "bloque", couleur: "#6b7280" },
};
export const COLONNES = ["A_ENVOYER", "ENVOYEE", "RELANCER", "APPROUVEE"];
export const ETAPES = [...COLONNES, "REFUSEE"]; // pastilles de la liste
export const MAX_COLONNE = 12; // cartes par colonne ; les autres dans la liste

// Filtre de la liste : une étape, ou CLIENT (chez le client, à relancer ou non)
export const dansFiltre = (etat, filtre) => !filtre || (filtre === "CLIENT" ? etat === "ENVOYEE" || etat === "RELANCER" : etat === filtre);

// s : { statut, bonId, reponseClient, envoyeeLe, creeLe, factureEnVigueur }
export function etatSoumission(s, maintenant = new Date()) {
  if (s.statut === "ACCEPTEE" || s.statut === "FACTUREE" || s.bonId) return s.factureEnVigueur ? "FACTUREE" : s.statut === "FACTUREE" ? "ANNULEE" : "BON";
  if (s.statut === "REFUSEE" || s.reponseClient === "REFUSEE") return "REFUSEE"; // REFUSEE : ancienne valeur
  if (s.reponseClient === "APPROUVEE") return "APPROUVEE";
  if (!s.envoyeeLe && s.statut !== "ENVOYEE") return "A_ENVOYER"; // ENVOYEE : ancienne valeur
  return joursDepuis(s.envoyeeLe || s.creeLe, maintenant) > RELANCE_JOURS ? "RELANCER" : "ENVOYEE";
}
export const estAcceptee = (etat) => etat === "BON" || etat === "FACTUREE" || etat === "ANNULEE";

// Total estimé, taxes incluses — approuvée en ligne : les travaux retenus par
// le client seulement, comme le bon qui en naîtra
export const montantSoumission = (s, { tauxHoraire = 0, tpsTaux = 0, tvqTaux = 0 } = {}) =>
  Math.round(totauxTaches(tachesRetenues({ ...s, taches: s.taches || [] }), { tauxHoraire, tpsTaux, tvqTaux }).total * 100) / 100;

// Depuis quand elle est à cette étape
const dateEtape = (c) => new Date((c.etat === "APPROUVEE" || c.etat === "REFUSEE" ? c.reponseLe : c.etat === "A_ENVOYER" ? null : c.envoyeeLe) || c.creeLe);

// Dans une colonne, la plus récente d'abord : les vieilles sans réponse
// restent en bas. À l'aperçu et dans la liste : approuvées, à relancer,
// à envoyer, envoyées, refusées
const RANG = { APPROUVEE: 0, RELANCER: 1, A_ENVOYER: 2, ENVOYEE: 3, REFUSEE: 4 };
export const trierSoumissions = (cartes) => [...cartes].sort((a, b) => RANG[a.etat] - RANG[b.etat] || dateEtape(b) - dateEtape(a));

// Au bas d'une carte : { texte, alerte }
export function suiviSoumission(c, maintenant = new Date()) {
  const date = dateEtape(c);
  if (c.etat === "A_ENVOYER") return { texte: joursDepuis(date, maintenant) ? `créée ${momentLisible(date, maintenant)}` : `créée ${quandLisible(date, maintenant)}` };
  if (c.etat === "APPROUVEE") return { texte: `signée ${momentLisible(date, maintenant)}` };
  if (c.etat === "REFUSEE") return { texte: `refusée ${momentLisible(date, maintenant)}` };
  if (estAcceptee(c.etat)) return { texte: `créée le ${jourBon(c.creeLe)}` };
  const jours = joursDepuis(date, maintenant);
  if (c.etat === "RELANCER") return { texte: `depuis ${jours}\u00a0jours`, alerte: "attention" };
  const reste = RELANCE_JOURS + 1 - jours;
  return { texte: reste <= 1 ? "relance demain" : `relance dans ${reste}\u00a0j` };
}
// Jours d'attente déjà passés, sur RELANCE_JOURS (barre d'une carte envoyée)
export const joursAttente = (c, maintenant = new Date()) => Math.min(RELANCE_JOURS, joursDepuis(dateEtape(c), maintenant));

// Chiffres du haut : nombre et total de chaque étape
export function resumeSoumissions(cartes) {
  const r = Object.fromEntries(ETAPES.map((e) => [e, { n: 0, total: 0 }]));
  for (const c of cartes) {
    r[c.etat].n += 1;
    r[c.etat].total += c.montant;
  }
  return r;
}

// Taux d'acceptation : parmi les soumissions créées depuis 90 jours, celles
// que le client a acceptées (bon créé, facturée ou approuvée en ligne), et le
// même taux mois par mois, le mois en cours en dernier.
// soumissions : { statut, bonId, reponseClient, creeLe } depuis nbMois mois
export function tauxAcceptation(soumissions, maintenant = new Date(), nbMois = 6) {
  const oui = (s) => s.statut === "ACCEPTEE" || s.statut === "FACTUREE" || !!s.bonId || s.reponseClient === "APPROUVEE";
  const compter = (liste) => {
    const acceptees = liste.filter(oui).length;
    return { sur: liste.length, acceptees, pourcent: liste.length ? Math.round((acceptees / liste.length) * 100) : null };
  };
  const [an, mois] = cleMoisQuebec(maintenant).split("-").map(Number);
  const cles = Array.from({ length: nbMois }, (_, i) => new Date(Date.UTC(an, mois - nbMois + i, 1)).toISOString().slice(0, 7));
  return {
    ...compter(soumissions.filter((s) => joursDepuis(s.creeLe, maintenant) <= 90)),
    mois: cles.map((cle) => ({ cle, ...compter(soumissions.filter((s) => cleMoisQuebec(s.creeLe) === cle)) })),
  };
}

// Phrase de l'en-tête : celles à mettre en bon (ou à facturer), puis les
// clients à relancer. aucune : pas une seule soumission, même acceptée
export function phraseSoumissions(cartes, { aucune = false, suite = "à mettre en bon" } = {}) {
  if (aucune) return "Aucune soumission encore : crée la première pour donner ton prix avant les travaux.";
  const de = (etat) => cartes.filter((c) => c.etat === etat);
  const approuvees = de("APPROUVEE"), relancer = de("RELANCER").length, envoyees = de("ENVOYEE").length, aEnvoyer = de("A_ENVOYER").length;
  const morceaux = [];
  if (approuvees.length) morceaux.push(`${pluriel(approuvees.length, "soumission")} approuvée${approuvees.length > 1 ? "s" : ""} ${suite} : ${noms(approuvees.map((c) => c.client))}, ${argent(approuvees.reduce((s, c) => s + c.montant, 0), 0)}`);
  if (relancer) morceaux.push(`${pluriel(relancer, "client")} à relancer`);
  else if (envoyees) morceaux.push(`${pluriel(envoyees, "soumission")} chez le client, aucune à relancer`);
  if (!approuvees.length && aEnvoyer) morceaux.push(`${pluriel(aEnvoyer, morceaux.length ? "autre" : "soumission")} à envoyer`);
  if (!morceaux.length) morceaux.push("Aucune soumission en attente");
  return `${morceaux.join(" · ")}.`;
}

// Phrase de l'en-tête d'une soumission qu'on écrit : ce qui manque, puis le
// total. s : { client, taches : nombre, total : taxes comprises, existante }
export function phraseNouvelleSoumission({ client, taches, total, existante }) {
  if (!client && !taches) return "Le client, son véhicule, les travaux : le total se calcule à mesure.";
  if (!client) return `${pluriel(taches, "tâche")}, ${argent(total)} avec les taxes. Il reste à choisir le client.`;
  if (!taches) return `Pour ${client}. Il reste à écrire les travaux.`;
  return `${existante ? "Pour" : "Prête à créer pour"} ${client} : ${pluriel(taches, "tâche")}, ${argent(total)} avec les taxes.`;
}

// Comment le client l'a reçue : « par courriel (a@b.ca) », « par texto »
export function moyenEnvoi(envoyeeA) {
  if (!envoyeeA) return "";
  if (envoyeeA.includes("@")) return `par courriel (${envoyeeA})`;
  return envoyeeA === "texto" ? "par texto" : "avec le lien";
}
