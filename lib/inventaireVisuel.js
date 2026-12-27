// Inventaire (/secretaire/inventaire) : où en est chaque pièce — à commander,
// en route, reçue ces derniers jours, sans vente depuis longtemps —, sa jauge
// de stock et les textes de la page, sans base de données. Client et serveur.
// Les faits (commandes, mouvements, ventes) viennent de
// lib/tableauInventaire.js. Vérifié par npm run test:garage.

import { nombre } from "./format";
import { arrondirQte, formaterQte } from "./quantites";
import { suggestionReappro, suggestionSuivie } from "./reapprovisionnement";

// Couleurs des catégories, dans l'ordre de la liste des catégories ; au-delà,
// gris ardoise (le nom de la catégorie est toujours écrit à côté).
export const COULEURS_CATEGORIES = ["#3b74c9", "#2f9e57", "#d08a12", "#8b5cf6", "#0e9aa7", "#a16207"];
export const COULEUR_AUTRE = "#64748b";

export function couleurCategorie(code, categories) {
  const i = categories.findIndex((c) => c.code === code);
  return i >= 0 && i < COULEURS_CATEGORIES.length ? COULEURS_CATEGORIES[i] : COULEUR_AUTRE;
}

// Les quatre colonnes du tableau. Une pièce n'est que dans une seule, la
// première qui s'applique ; la plupart ne sont dans aucune (assez de stock).
export const ETATS_PIECE = {
  COMMANDER: { nom: "À commander", bref: "Commander", seule: "À commander", icone: "alerte", couleur: "#d64545", classe: "retard", somme: "à commander", aide: "Au minimum ou en dessous, ou bientôt épuisées au rythme des ventes, et pas assez en route", vide: "Rien à commander" },
  ROUTE: { nom: "En commande", bref: "En route", seule: "En commande", icone: "panier", couleur: "#3b74c9", classe: "retour", somme: "en route", aide: "Commandées chez un fournisseur, pas encore reçues", vide: "Aucune commande en route" },
  RECUE: { nom: "Reçues", seule: "Reçue", icone: "boite", couleur: "#2f8f4f", classe: "payee", somme: "à ranger", aide: "Arrivées ces 7 derniers jours", vide: "Aucun arrivage cette semaine" },
  DORT: { nom: "Dorment", seule: "Dort", icone: "horloge", couleur: "#7c838c", classe: "annulee", somme: "immobilisés", aide: "En stock, mais aucune vente depuis 6 mois", vide: "Rien ne dort" },
};
export const ORDRE_ETATS = Object.keys(ETATS_PIECE);
export const MAX_COLONNE = 12; // cartes par colonne ; les autres dans la liste
export const JOURS_RECUE = 7;
export const MOIS_SANS_VENTE = 6;

const JOUR = 86400000;
const MOIS = 30.4375 * JOUR;
const moisDepuis = (date, maintenant) => Math.floor((new Date(maintenant) - new Date(date)) / MOIS);
const auPlusTard = (...dates) => dates.filter(Boolean).map((d) => new Date(d)).sort((a, b) => b - a)[0] || null;

// Où en est une pièce, d'après ses faits :
//   attendue : { envoyee, brouillon } quantités en commande ; recue : reçue
//   ces JOURS_RECUE derniers jours ; vendu, jours : ventes récentes
//   (lib/reapprovisionnement.js) ; derniereVente, derniereReception,
//   premierMouvement : dates, ou null
// → { etat, suggestion, sansVente } — etat : null pour une pièce qui a assez
//   de stock ; suggestion : à commander ; sansVente : { mois, jamais }
export function situationPiece(piece, faits = {}, maintenant = new Date()) {
  const { attendue = {}, recue = 0, vendu = 0, jours, derniereVente = null, derniereReception = null, premierMouvement = null } = faits;
  if (!piece.actif) return { etat: null, suggestion: null, sansVente: null };
  const enCommande = (attendue.envoyee || 0) + (attendue.brouillon || 0);
  const suggestion = suggestionSuivie(piece, { enCommande, vendu, jours });
  // Sans vente depuis longtemps : une pièce rachetée ou créée il y a peu a
  // droit à ses six mois
  const depuis = auPlusTard(derniereVente || premierMouvement, derniereReception);
  const dort = piece.qte > 0 && !!depuis && moisDepuis(depuis, maintenant) >= MOIS_SANS_VENTE;
  return {
    etat: suggestion ? "COMMANDER" : enCommande > 0 ? "ROUTE" : recue > 0 ? "RECUE" : dort ? "DORT" : null,
    suggestion,
    sansVente: dort ? { mois: moisDepuis(derniereVente || premierMouvement, maintenant), jamais: !derniereVente } : null,
  };
}

// Quantité à proposer pour une pièce qu'on commande sans qu'elle soit
// « à commander » : jusqu'à son maximum, sinon une seule
export function quantiteACommander(piece, enCommande = 0) {
  if (piece.suggestion) return piece.suggestion.qte;
  const plein = (piece.qteMax || 0) - piece.qte - enCommande;
  return suggestionReappro(piece, { enCommande })?.qte || Math.max(1, Math.ceil(plein - 1e-9));
}

const attendue = (p) => (p.attendue?.envoyee || 0) + (p.attendue?.brouillon || 0);

// Valeur au coûtant de ce que la colonne compte : à commander, en route, reçu
// ou immobilisé
export function valeurEtat(p, etat = p.etat) {
  if (etat === "COMMANDER") return (p.suggestion?.qte || 0) * (p.suggestion?.cout ?? p.coutant);
  if (etat === "ROUTE") return p.attendue?.valeur || 0;
  if (etat === "RECUE") return (p.recue?.qte || 0) * p.coutant;
  return Math.max(0, p.qte) * p.coutant;
}
export const totalEtat = (pieces, etat) => pieces.reduce((s, p) => s + valeurEtat(p, etat), 0);

// Ordre dans une colonne : épuisées puis bientôt épuisées ; commandes à
// envoyer puis les plus anciennes ; dernières arrivées ; plus gros montants
const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true });
const urgence = (p) => (p.qte <= 0 ? -1 : p.qteMin > 0 ? p.qte / p.qteMin : 1);
const COMPARER = {
  COMMANDER: (a, b) => urgence(a) - urgence(b) || (a.suggestion.joursRestants ?? 9999) - (b.suggestion.joursRestants ?? 9999),
  ROUTE: (a, b) => (b.attendue.brouillon > 0) - (a.attendue.brouillon > 0) || new Date(a.attendue.le || 0) - new Date(b.attendue.le || 0),
  RECUE: (a, b) => new Date(b.recue.le) - new Date(a.recue.le),
  DORT: (a, b) => valeurEtat(b) - valeurEtat(a),
};
export const piecesEtat = (pieces, etat) => pieces.filter((p) => p.etat === etat).sort((a, b) => COMPARER[etat](a, b) || parNom(a, b));

// ---------- Textes ----------
const s = (n) => (n > 1 ? "s" : "");
export const nbPieces = (n) => `${nombre(n, 0)} pièce${s(n)}`;
export const texteReste = (p) => (p.qte > 0 ? `Reste ${formaterQte(p.qte)}` : p.qte < 0 ? `${formaterQte(p.qte)} en stock` : "Épuisée");

export function phraseInventaire(pieces) {
  if (!pieces.length) return "Aucune pièce encore : ajoute la première, ou scanne une boîte.";
  const commander = pieces.filter((p) => p.etat === "COMMANDER");
  const route = pieces.filter((p) => p.etat === "ROUTE").length;
  const epuisees = commander.filter((p) => p.qte <= 0).length;
  if (!commander.length) return `Rien à commander pour l'instant.${route ? ` ${nbPieces(route)} ${route > 1 ? "sont" : "est"} en commande.` : " Toutes les pièces suivies ont assez de stock."}`;
  const suite = route ? ` ${nombre(route, 0)} autre${s(route)} ${route > 1 ? "sont" : "est"} déjà en commande.` : "";
  return `${nbPieces(commander.length)} à commander${epuisees ? `, dont ${nombre(epuisees, 0)} épuisée${s(epuisees)}` : ""}.${suite}`;
}

// La phrase de sa fiche : ce qu'il en reste et ce qu'il y a à faire
export function phrasePiece(p) {
  if (!p.actif) return "Pièce désactivée : elle n'est plus offerte sur les bons ni les commandes.";
  const { envoyee = 0, brouillon = 0 } = p.attendue || {}, ou = p.emplacement ? `, emplacement ${p.emplacement}` : "";
  const reste = p.qte > 0 ? `${formaterQte(p.qte)} en stock${ou}` : p.qte < 0 ? `${formaterQte(p.qte)} en stock` : "Épuisée";
  const route = envoyee ? ` ${nombre(envoyee, 0)} en route.` : brouillon ? ` ${nombre(brouillon, 0)} dans une commande à envoyer.` : "";
  if (p.etat === "COMMANDER") return `${reste}.${route} ${nombre(p.suggestion.qte, 0)} à commander${p.qte > 0 && p.qteMin > 0 && p.qte <= p.qteMin ? `, le minimum est de ${p.qteMin}` : ""}.`;
  if (p.etat === "RECUE") return `${reste}, dont ${formaterQte(p.recue.qte)} reçue${s(p.recue.qte)} cette semaine.`;
  if (p.etat === "DORT") return `${reste}. ${p.sansVente.jamais ? "Jamais vendue" : "Aucune vente"} depuis ${p.sansVente.mois} mois.`;
  return `${reste}.${route}`;
}

// Deux pièces près d'elle, pour le bandeau de sa fiche : la même tablette
// d'abord (« A-03 » de « A-03-02 »), sinon la même catégorie
export function voisinesPiece(piece, autres, nb = 2) {
  const tablette = (p) => (p.emplacement || "").toUpperCase().replace(/-[^-]*$/, "");
  const rang = (p) => (tablette(piece) && tablette(p) === tablette(piece) ? 0 : p.categorie === piece.categorie ? 1 : 2);
  return autres.filter((p) => p.actif && !p.estKit && p.id !== piece.id && rang(p) < 2).sort((a, b) => rang(a) - rang(b) || (a.emplacement || "~").localeCompare(b.emplacement || "~", "fr", { numeric: true }) || parNom(a, b)).slice(0, nb);
}

// Bas d'une carte du tableau : { gauche, droite, ton } — ton : danger,
// attention ou succes (couleur de l'écriture à gauche), alerte : à droite
export function basCarte(p, argent) {
  if (p.etat === "COMMANDER") {
    const rapide = p.suggestion.joursRestants !== null && p.suggestion.joursRestants < 14 && p.qte > p.qteMin;
    const gauche = rapide ? `encore ${p.suggestion.joursRestants || "moins d'un"} jour${s(p.suggestion.joursRestants)}` : attendue(p) ? `${nombre(attendue(p), 0)} en route` : p.qteMin > 0 ? `minimum ${p.qteMin}` : p.suggestion.vendu >= 2 ? "se vend bien" : "sans minimum";
    return { gauche, droite: texteReste(p), alerte: true };
  }
  if (p.etat === "ROUTE") {
    const { envoyee = 0, brouillon = 0 } = p.attendue;
    return envoyee ? { gauche: p.qte > 0 ? `reste ${formaterQte(p.qte)}` : "épuisée", droite: `+ ${nombre(envoyee, 0)} en route` } : { gauche: "pas envoyée", ton: "attention", droite: `+ ${nombre(brouillon, 0)}` };
  }
  if (p.etat === "RECUE") return { gauche: p.emplacement ? `ranger : ${p.emplacement}` : "à ranger", ton: "succes", droite: `+ ${formaterQte(p.recue.qte)}` };
  if (p.etat === "DORT") return { gauche: p.sansVente.jamais ? "jamais vendue" : `depuis ${p.sansVente.mois} mois`, droite: argent(valeurEtat(p), 0) };
  return { gauche: "", droite: "" };
}

// Pastille d'état de l'aperçu
export function etatApercu(p) {
  if (!p.actif) return { texte: "Désactivée", classe: "annulee", icone: "bloque", couleur: "#7c838c" };
  const e = ETATS_PIECE[p.etat];
  if (e) return { ...e, texte: p.etat === "DORT" ? (p.sansVente.jamais ? "Jamais vendue" : `${p.sansVente.mois} mois sans vente`) : p.etat === "ROUTE" && !p.attendue.envoyee ? "Commande à envoyer" : e.seule };
  return p.qte > 0 ? { texte: "En stock", classe: "payee", icone: "crochet", couleur: "#2f8f4f" } : { texte: "Épuisée", classe: "annulee", icone: "boite", couleur: "#7c838c" };
}

// Couleur de la jauge dans la liste : rouge à commander, bleu en route, vert
export const couleurJauge = (p) => ETATS_PIECE[p.etat === "COMMANDER" || p.etat === "ROUTE" ? p.etat : "RECUE"].couleur;

// Jauge : le stock, ce qui est en route et le minimum, en pourcentage
export function jaugeStock(p) {
  const route = attendue(p);
  const haut = Math.max(p.qteMax || 0, Math.max(0, p.qte) + route, p.qteMin * 1.25, 1);
  const pc = (n) => Math.round(Math.min(100, Math.max(0, (n / haut) * 100)) * 10) / 10;
  return { stock: pc(p.qte), route: Math.min(pc(route), 100 - pc(p.qte)), min: p.qteMin > 0 ? pc(p.qteMin) : null, haut: arrondirQte(haut) };
}

// À côté du stock, dans l'aperçu
export function texteStock(p, { dateCourte, argent }) {
  const { envoyee = 0, brouillon = 0, le } = p.attendue || {};
  if (envoyee) return `+ ${nombre(envoyee, 0)} commandée${s(envoyee)}${le ? ` le ${dateCourte(le)}` : ""}`;
  if (brouillon) return `+ ${nombre(brouillon, 0)} dans une commande à envoyer`;
  if (p.etat === "COMMANDER") return p.qteMax > p.qteMin && p.suggestion.qte === Math.ceil(p.qteMax - p.qte) ? `${nombre(p.suggestion.qte, 0)} de plus pour faire le plein` : `${nombre(p.suggestion.qte, 0)} à commander`;
  if (p.recue) return `+ ${formaterQte(p.recue.qte)} reçue${s(p.recue.qte)} le ${dateCourte(p.recue.le)}`;
  return p.qte > 0 ? `${argent(p.qte * p.coutant, p.qte * p.coutant >= 100 ? 0 : 2)} au coûtant` : "";
}

// Rythme des ventes : { titre, suite }. rythme : { vendu, jours } (période de
// lib/reapprovisionnement.js) ; mois : [{ qte }], six mois
export function texteRythme(p, { vendu = 0, jours = 90 }, mois) {
  const six = arrondirQte(mois.reduce((t, m) => t + m.qte, 0));
  if (p.sansVente) return p.sansVente.jamais ? { titre: "Jamais vendue", suite: `depuis ${p.sansVente.mois} mois.` } : { titre: "Aucune vente", suite: `depuis ${p.sansVente.mois} mois.` };
  if (vendu < 2) return six > 0 ? { titre: `${formaterQte(six)} vendue${s(six)}`, suite: "en six mois." } : { titre: "Aucune vente", suite: "ces six derniers mois." };
  const parMois = (vendu / jours) * 30;
  const titre = `Environ ${parMois >= 10 ? nombre(parMois, 0) : formaterQte(parMois)} par mois`;
  if (p.qte <= 0) return { titre, suite: "Il n'en reste plus." };
  const reste = p.qte / (vendu / jours);
  const duree = reste < 1 ? "moins d'un jour" : reste < 21 ? `${Math.round(reste)} jour${s(Math.round(reste))}` : reste < 60 ? `${Math.round(reste / 7)} semaines` : reste < 730 ? `${Math.round(reste / 30)} mois` : "plus de deux ans";
  return { titre, suite: `Il en reste pour environ ${duree}.`.replace("environ moins", "moins").replace("environ plus", "plus") };
}

// Marge sur le prix de vente, en % (null sans prix ou sans coûtant)
export const margePiece = (prix, coutant) => (prix > 0 && coutant > 0 ? Math.round((1 - coutant / prix) * 100) : null);

// Phrase après « Commander » : ce qui a été préparé
export const texteCommandee = (lignes, commande) => `${lignes > 1 ? `${lignes} pièces ajoutées` : "Ajoutée"} à la commande ${commande.numero}, pas encore envoyée au fournisseur.`;

// Pièce montrée à l'ouverture de la page : la plus pressante, sinon la première
export const premierePiece = (pieces) => ORDRE_ETATS.map((e) => piecesEtat(pieces, e)[0]).find(Boolean) || pieces.find((p) => p.actif) || null;
