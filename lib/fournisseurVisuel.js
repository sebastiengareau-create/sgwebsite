// Fournisseurs, sans base de données : ce qu'il y a à faire chez chacun — à
// commander, livraison en route, à payer — pour l'accueil
// (/gerant/fournisseurs), quand sa livraison devrait arriver d'après son délai
// habituel, et les textes ; sa couleur, ses achats par année et la phrase de
// sa fiche. Les faits viennent de lib/tableauFournisseurs.js. Client et
// serveur. Vérifié par npm run test:comptabilite.

import { jourBon, noms, pluriel } from "./bonsVisuel";
import { JOURS_RELANCE, joursDepuis } from "./commandesVisuel";
import { joursAvant, trierParUrgence } from "./comptesAPayerVisuel";
import { dateFacture, variation } from "./facturesVisuel";
import { argent, nombre } from "./format";
import { graine } from "./immobilierVisuel";
import { ajouterJoursOuvrables, joursOuvrablesEntre } from "./joursFeries";
import { cleJourQuebec } from "./regroupementDates";

// Couleur d'un fournisseur, tirée de son identifiant : la même sur sa fiche,
// ses commandes et ses factures
const COULEURS = ["#2f6fbf", "#2f9e57", "#c2410c", "#8b5cf6", "#0e9aa7", "#b45309", "#be185d"];
export function couleurFournisseur(id) {
  const alea = graine(`fournisseur-${id}`);
  return COULEURS[Math.floor(alea() * COULEURS.length)];
}

// Adresse de son logo (lib/logoFournisseur.js) ; le : sa date, pour recharger
// l'image quand il change
export const urlLogo = (f) => `/api/fournisseurs/${f.id}/logo?v=${encodeURIComponent(f.logoLe)}`;

// ---------- Ce qu'il y a à faire ----------
// Les colonnes du tableau. Une carte est une chose à faire : le même
// fournisseur peut être dans plusieurs. classe : sa pastille (.facture-statut)
export const ETATS_FOURNISSEUR = {
  COMMANDER: { nom: "À commander", bref: "Commander", icone: "panier", couleur: "#d08a12", classe: "attente", somme: "à commander", aide: "Des pièces sous leur minimum, ou une commande pas encore envoyée", vide: "Rien à commander" },
  ROUTE: { nom: "En route", icone: "camion", couleur: "#3b74c9", classe: "retour", somme: "de marchandise", aide: "Commandes envoyées, pas encore reçues au complet", vide: "Aucune livraison attendue" },
  RETARD: { nom: "En retard", icone: "alerte", couleur: "#d64545", classe: "retard", somme: "à payer", aide: "Au moins une facture passée d'échéance", vide: "Rien en retard" },
  PAYER: { nom: "À payer", icone: "banque", couleur: "#d64545", classe: "attente", somme: "à payer", aide: "Factures pas encore payées", vide: "Rien à payer" },
  JOUR: { nom: "À jour", icone: "crochet", couleur: "#2f8f4f", classe: "payee", somme: "achetés", aide: "Rien à faire chez eux pour l'instant", vide: "Personne pour l'instant" },
};
// Sans Inventaire (immobilier, copropriété, ferme…), rien à commander ni à
// recevoir : les retards ont leur colonne
export const ordreEtats = (stock) => (stock ? ["COMMANDER", "ROUTE", "PAYER", "JOUR"] : ["RETARD", "PAYER", "JOUR"]);
export const MAX_COLONNE = 12; // cartes par colonne ; les autres dans la liste
export const MAX_A_JOUR = 8;

// Ce qu'ils vendent (vignetteFournisseur, lib/visuelBon.js). Sans Inventaire,
// ils sont plutôt regroupés par poste de dépense, dans ces mêmes couleurs.
const COULEURS_GENRES = ["#3b74c9", "#2f9e57", "#d08a12", "#8b5cf6", "#0e9aa7", "#a16207"];
export const GENRE_AUTRE = "#64748b";
export const RAYONS_FOURNISSEUR = {
  PIECES: { nom: "Pièces", couleur: COULEURS_GENRES[0] },
  PNEUS: { nom: "Pneus", couleur: COULEURS_GENRES[1] },
  PRODUITS: { nom: "Huiles et produits", couleur: COULEURS_GENRES[2] },
  PROPANE: { nom: "Propane", couleur: COULEURS_GENRES[4] },
  OUTILS: { nom: "Outils", couleur: COULEURS_GENRES[3] },
  SERVICES: { nom: "Services et frais", couleur: GENRE_AUTRE },
  AUCUN: { nom: "Sans facture", couleur: GENRE_AUTRE },
};
// Genres présents, le plus courant d'abord (les gris à la fin) :
// [{ cle, nom, couleur, n }]
const A_LA_FIN = ["SERVICES", "AUCUN"];
export function genresFournisseurs(fournisseurs) {
  const comptes = new Map();
  for (const f of fournisseurs) comptes.set(f.genre, (comptes.get(f.genre) || 0) + 1);
  return [...comptes].sort((a, b) => A_LA_FIN.indexOf(a[0]) - A_LA_FIN.indexOf(b[0]) || b[1] - a[1] || a[0].localeCompare(b[0], "fr"))
    .map(([cle, n], i) => ({ cle, n, ...(RAYONS_FOURNISSEUR[cle] || { nom: cle, couleur: COULEURS_GENRES[i] || GENRE_AUTRE }) }));
}

const r2 = (n) => Math.round(n * 100) / 100;
const somme = (liste, valeur) => r2(liste.reduce((t, x) => t + valeur(x), 0));
const estEchue = (d, maintenant) => (joursAvant(d.dateEcheance, maintenant) ?? 0) < 0;
export const facturesEchues = (f, maintenant) => f.payer.filter((d) => estEchue(d, maintenant));
export const totalCommande = (c) => somme(c.lignes, (l) => l.reste * l.cout);
export const piecesCommande = (c) => c.lignes.reduce((n, l) => n + l.reste, 0);
export const totalLignes = (lignes) => somme(lignes, (l) => l.qte * l.cout);
export const totalFactures = (factures) => somme(factures, (d) => d.montant);

export function valeurEtat(f, etat) {
  if (etat === "COMMANDER") return r2(totalLignes(f.commander) + somme(f.brouillons, (b) => b.total));
  if (etat === "ROUTE") return somme(f.route, totalCommande);
  return etat === "JOUR" ? f.annee : totalFactures(f.payer);
}

const EST = {
  COMMANDER: (f) => f.commander.length + f.brouillons.length > 0,
  ROUTE: (f) => f.route.length > 0,
  RETARD: (f, maintenant) => facturesEchues(f, maintenant).length > 0,
  PAYER: (f, maintenant, stock) => f.payer.length > 0 && (stock || !facturesEchues(f, maintenant).length),
  JOUR: (f) => f.actif && !f.commander.length && !f.brouillons.length && !f.route.length && !f.payer.length,
};
export const etatsDe = (f, stock, maintenant = new Date()) => ordreEtats(stock).filter((e) => EST[e](f, maintenant, stock));

// Ordre dans une colonne : pièces épuisées, puis les plus grosses commandes ;
// livraisons en retard, puis les prochaines ; factures les plus en retard ;
// plus gros achats de l'année
const epuisees = (f) => f.commander.filter((l) => l.reste <= 0).length;
const parLivraison = (a, b) => b.retard - a.retard || b.relance - a.relance || (a.attendue || "9").localeCompare(b.attendue || "9") || new Date(a.le) - new Date(b.le);
const COMPARER = {
  COMMANDER: (a, b) => (epuisees(b) > 0) - (epuisees(a) > 0) || valeurEtat(b, "COMMANDER") - valeurEtat(a, "COMMANDER"),
  ROUTE: (a, b) => parLivraison(a.route[0], b.route[0]),
  RETARD: (a, b) => trierParUrgence(a.payer[0], b.payer[0]),
  PAYER: (a, b) => trierParUrgence(a.payer[0], b.payer[0]),
  JOUR: (a, b) => b.annee - a.annee || new Date(b.dernier || 0) - new Date(a.dernier || 0),
};
const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true });
export const fournisseursEtat = (fournisseurs, etat, stock, maintenant = new Date()) => fournisseurs.filter((f) => EST[etat](f, maintenant, stock)).sort((a, b) => COMPARER[etat](a, b) || parNom(a, b));

// Celui à montrer à l'ouverture : le plus pressant → { fournisseur, etat }
export function premierFournisseur(fournisseurs, stock, maintenant = new Date()) {
  for (const etat of ordreEtats(stock)) {
    const fournisseur = fournisseursEtat(fournisseurs, etat, stock, maintenant)[0];
    if (fournisseur) return { fournisseur, etat };
  }
  return fournisseurs[0] ? { fournisseur: fournisseurs[0], etat: "JOUR" } : null;
}

// Sans l'Inventaire, ceux du bandeau : à payer d'abord (en retard, puis les
// prochains), puis les plus gros achats de l'année → [{ fournisseur, etat }]
export const premiersFournisseurs = (fournisseurs, maintenant = new Date()) => ordreEtats(false)
  .flatMap((etat) => fournisseursEtat(fournisseurs, etat, false, maintenant).filter((f) => etat !== "JOUR" || f.annee > 0).map((fournisseur) => ({ fournisseur, etat })));

// ---------- Livraisons ----------
const RECEPTIONS_MIN = 2; // une seule livraison ne fait pas une habitude
const RECEPTIONS_MAX = 12;

// Délai habituel d'un fournisseur, en jours ouvrables, d'après ses dernières
// livraisons : [{ envoyee, recue }] (« AAAA-MM-JJ »), la plus récente d'abord.
// null sans assez d'historique
export function delaiHabituel(livraisons) {
  const delais = livraisons.slice(0, RECEPTIONS_MAX).map((l) => joursOuvrablesEntre(l.envoyee, l.recue)).sort((a, b) => a - b);
  if (delais.length < RECEPTIONS_MIN) return null;
  return Math.max(1, delais[Math.floor(delais.length / 2)]);
}

// Où en est une commande envoyée le `le`, d'après ce délai — l'appli ne connaît
// pas la date promise. Dates en « AAAA-MM-JJ ».
// → { jours : ouvrables depuis l'envoi, attendue, retard : jours ouvrables de
//   trop, relance : sans délai connu, envoyée depuis longtemps }
export function suiviLivraison(le, delai, aujourdhui) {
  const jours = joursOuvrablesEntre(le, aujourdhui);
  if (!delai) return { jours, attendue: null, retard: 0, relance: joursDepuis(`${le}T12:00:00Z`, `${aujourdhui}T12:00:00Z`) >= JOURS_RELANCE };
  return { jours, attendue: ajouterJoursOuvrables(le, delai), retard: Math.max(0, jours - delai), relance: false };
}
export const trierLivraisons = (route) => [...route].sort(parLivraison);

// Toutes les commandes en route, la plus en retard d'abord : [{ …, fournisseur }]
export const livraisons = (fournisseurs) => fournisseurs.flatMap((f) => f.route.map((c) => ({ ...c, fournisseur: f }))).sort(parLivraison);

const midi = (jour) => new Date(`${jour}T12:00:00Z`);
const JOUR_SEMAINE = new Intl.DateTimeFormat("fr-CA", { weekday: "long", timeZone: "UTC" });
const enTete = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);
const joursDici = (jour, aujourdhui) => Math.round((midi(jour) - midi(aujourdhui)) / 86400000);

// « Aujourd'hui », « Demain », « Lundi 28 », « 11 janv. »
export function quandAttendue(jour, aujourdhui) {
  const n = joursDici(jour, aujourdhui);
  if (n === 0) return "Aujourd'hui";
  if (n === 1) return "Demain";
  return n > 7 || n < 0 ? jourBon(midi(jour)) : `${enTete(JOUR_SEMAINE.format(midi(jour)))} ${Number(jour.slice(8))}`;
}

// Sur la porte de son camion : [en gros, en petit], et tard : en rouge
export function porteCamion(c, aujourdhui) {
  if (c.retard > 0) return { pied: ["En retard", `attendue le ${jourBon(midi(c.attendue))}`], tard: true };
  if (c.relance) return { pied: ["À relancer", `envoyée le ${jourBon(c.le)}`], tard: true };
  return { pied: c.attendue ? [quandAttendue(c.attendue, aujourdhui), "attendue"] : [enTete(jourBon(c.le)), "envoyée le"], tard: false };
}

// Ses camions au bandeau : une livraison en route, ou son compte (à payer, en
// retard, ou achats de l'année)
export function camionLivraison(c, nom, aujourdhui) {
  const { pied, tard } = porteCamion(c, aujourdhui), pieces = nbPieces(piecesCommande(c));
  return { id: c.id, genre: `camion${tard ? " tard" : ""}`, entete: c.numero, numero: pieces, pied, nom, texte: `${nom} · ${c.numero} · ${pieces} · ${tard ? pied.join(", ") : [...pied].reverse().join(" ")}` };
}
export function camionCompte(f, etat, maintenant = new Date()) {
  const du = etat === "PAYER" || etat === "RETARD", tard = etat === "RETARD";
  const liste = tard ? facturesEchues(f, maintenant) : f.payer;
  const pied = [argent(du ? totalFactures(liste) : f.annee, 0), tard ? "en retard" : du ? "à payer" : `achetés en ${cleJourQuebec(maintenant).slice(0, 4)}`];
  return { id: f.id, genre: `camion${tard ? " tard" : ""}`, entete: f.numero, numero: du ? pluriel(liste.length, "facture") : "", pied, nom: f.nom, texte: `${f.nom} · ${pied.join(" ")}` };
}

// Dans l'aperçu : où en est la livraison → { texte, alerte }
export function texteLivraison(c, aujourdhui) {
  if (c.retard > 0) return { texte: `${pluriel(c.retard, "jour")} de plus que d'habitude`, alerte: true };
  if (c.relance) return { texte: "Rien reçu depuis : à relancer", alerte: true };
  if (!c.attendue) return { texte: "Pas encore de délai connu", alerte: false };
  const n = joursDici(c.attendue, aujourdhui), jour = quandAttendue(c.attendue, aujourdhui).toLowerCase();
  return { texte: `Attendue ${n > 7 ? `le ${jour}` : jour}`, alerte: false };
}

// Barre du temps d'une livraison, en % : { part, limite } — limite : le délai
// habituel, quand il est dépassé. null sans délai connu
export function jaugeLivraison(c, delai) {
  if (!delai) return null;
  const haut = Math.max(c.jours, delai);
  return { part: Math.max(6, Math.round((c.jours / haut) * 100)), limite: c.jours > delai ? Math.round((delai / haut) * 100) : null };
}

// ---------- Textes ----------
const s = (n) => (n > 1 ? "s" : "");
export const nbPieces = (n) => `${nombre(n, 0)} pièce${s(n)}`;

// Carte du tableau : sous le nom, puis au bas à gauche (ton : sa couleur) et à
// droite (alerte : en rouge)
export function carteFournisseur(f, etat, maintenant = new Date()) {
  const total = argent(valeurEtat(f, etat), 0);
  if (etat === "COMMANDER") {
    const vides = epuisees(f), n = f.commander.length;
    if (!n) return { sous: f.brouillons[0].numero, gauche: "à envoyer", ton: "attention", droite: total };
    return { sous: nbPieces(n), gauche: vides ? `${vides} épuisée${s(vides)}` : "sous le minimum", ton: vides ? "danger" : undefined, droite: total };
  }
  if (etat === "ROUTE") {
    const [c] = f.route, tard = c.retard > 0;
    const pieces = nbPieces(f.route.reduce((n, x) => n + piecesCommande(x), 0));
    return {
      sous: f.route.length > 1 ? `${f.route.length} commandes` : c.numero, gauche: c.attendue ? pieces : `depuis le ${jourBon(c.le)}`,
      droite: tard ? "En retard" : c.relance ? "À relancer" : c.attendue ? jourBon(midi(c.attendue)) : pieces, alerte: tard || c.relance,
    };
  }
  if (etat === "JOUR") return { sous: f.ville || "", gauche: f.dernier ? `achat ${dateFacture(f.dernier, maintenant)}` : "aucun achat", droite: f.annee > 0 ? total : "" };
  const jours = joursAvant(f.payer[0].dateEcheance, maintenant);
  const gauche = jours === null ? "sans échéance" : jours < 0 ? `${-jours} j de retard` : jours === 0 ? "due aujourd'hui" : `avant le ${jourBon(f.payer[0].dateEcheance)}`;
  return { sous: pluriel(f.payer.length, "facture"), gauche, ton: jours !== null && jours < 0 ? "danger" : undefined, droite: total };
}

// Pastille de l'aperçu pour la chose montrée
export function etatApercu(f, etat, maintenant = new Date()) {
  if (!f.actif && etat === "JOUR") return { texte: "Désactivé", classe: "annulee", icone: "bloque", couleur: "#7c838c" };
  const e = ETATS_FOURNISSEUR[etat];
  if (etat === "ROUTE" && f.route[0].retard > 0) return { ...e, texte: "Livraison en retard", classe: "retard", icone: "alerte" };
  if ((etat === "PAYER" || etat === "RETARD") && facturesEchues(f, maintenant).length) return { ...e, texte: "Paiement en retard", classe: "retard", icone: "alerte" };
  return { ...e, texte: e.nom };
}

export function phraseFournisseurs(fournisseurs, stock, maintenant = new Date()) {
  const actifs = fournisseurs.filter((f) => f.actif).length;
  if (!fournisseurs.length) return "Aucun fournisseur encore : ajoute le premier.";
  const tard = fournisseurs.filter((f) => facturesEchues(f, maintenant).length);
  const du = somme(fournisseurs, (f) => totalFactures(f.payer));
  const payer = tard.length > 2 ? `${tard.length} fournisseurs à payer sans tarder.`
    : tard.length ? `${noms(tard.map((f) => f.nom))} : à payer sans tarder.`
    : du > 0.005 ? `${argent(du, 0)} à payer, rien en retard.` : "Rien à payer.";
  if (!stock) return `${pluriel(actifs, "fournisseur")}. ${payer}`;
  const route = livraisons(fournisseurs), enRetard = route.filter((c) => c.retard > 0).length;
  if (!route.length) return `Aucune livraison attendue. ${payer}`;
  return `${pluriel(route.length, "livraison")} attendue${s(route.length)}${enRetard ? `, dont ${enRetard} en retard` : ""}. ${payer}`;
}

// Achats de l'année à côté de ceux de l'an dernier à la même date
export function comparaisonAnnee(annee, avant) {
  const v = variation(annee, avant);
  return v === null ? null : { v, texte: v === 0 ? "autant" : `${Math.abs(v)} % de ${v > 0 ? "plus" : "moins"}`, signe: `${v > 0 ? "+" : v < 0 ? "−" : ""} ${Math.abs(v)} %`.trim() };
}
// Sa part de tous les achats de l'année : « 12 % », « moins de 1 % »
export function partAchats(annee, total) {
  if (!(annee > 0) || !(total > 0)) return null;
  const part = Math.round((annee / total) * 100);
  return part < 1 ? "moins de 1 %" : `${part} %`;
}

// ---------- Fiche ----------
const ANNEE = new Intl.DateTimeFormat("fr-CA", { year: "numeric", timeZone: "America/Toronto" });
export const anneeFacture = (d) => ANNEE.format(new Date(d));

// Achats par année, la plus récente d'abord : [{ annee, nb, total }]
// depenses : [{ dateFacture, montant }] — toutes ses factures
export function achatsParAnnee(depenses) {
  const parAnnee = new Map();
  for (const d of depenses) {
    const a = anneeFacture(d.dateFacture);
    const v = parAnnee.get(a) || { annee: a, nb: 0, total: 0 };
    v.nb += 1;
    v.total += d.montant || 0;
    parAnnee.set(a, v);
  }
  return [...parAnnee.values()].sort((x, y) => y.annee.localeCompare(x.annee));
}

const factures = (n) => `${n} facture${n > 1 ? "s" : ""}`;

// Phrase de l'en-tête : ce qu'on lui doit, ce qui est en retard, et les
// commandes en route
export function phraseFournisseur({ soldeDu = 0, nbImpayees = 0, enRetard = 0, nbEnRetard = 0, achatsAnnee = 0, enRoute = 0 }) {
  let phrase;
  if (nbEnRetard > 0) phrase = `${argent(soldeDu)} à payer, dont ${argent(enRetard)} en retard (${factures(nbEnRetard)}).`;
  else if (nbImpayees > 0) phrase = `${argent(soldeDu)} à payer (${factures(nbImpayees)}), rien en retard.`;
  else phrase = `Compte à jour · ${argent(achatsAnnee)} d'achats depuis le 1er janvier.`;
  if (enRoute > 0) phrase += ` ${enRoute} commande${enRoute > 1 ? "s" : ""} en route.`;
  return phrase;
}
