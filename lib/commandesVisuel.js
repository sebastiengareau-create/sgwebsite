// Commandes de pièces (/secretaire/inventaire/commandes), sans base de
// données : l'état de chaque commande au fournisseur, les colonnes du tableau
// (à commander, à envoyer, en route, reçues), les choix de la liste, les
// pièces à commander regroupées par fournisseur, les textes, et les étapes de
// la fiche. Les faits viennent de lib/tableauCommandes.js ; le délai des
// livraisons, de lib/fournisseurVisuel.js. Vérifié par npm run test:garage.

import { dateFacture } from "./facturesVisuel";
import { argent } from "./format";

// Une commande passée qui n'est toujours pas (entièrement) reçue après ce
// nombre de jours est « à relancer », quand on ne connaît pas le délai habituel
// du fournisseur
export const JOURS_RELANCE = 7;

// États d'une commande (STATUTS_COMMANDE de lib/commandesFournisseurs.js donne
// les mêmes, pour les bons). classe : sa pastille (.facture-statut)
export const ETATS_COMMANDE = {
  BROUILLON: { court: "À envoyer", libelle: "Pas encore commandée chez le fournisseur", couleur: "#7c5cd6", icone: "document", classe: "relance" },
  ENVOYEE: { court: "En route", libelle: "Commande passée, marchandise attendue", couleur: "#3b74c9", icone: "camion", classe: "retour" },
  RECUE_PARTIELLE: { court: "Reçue en partie", libelle: "Une partie est reçue, le reste est attendu", couleur: "#3b74c9", icone: "boite", classe: "attente" },
  RECUE: { court: "Reçue", libelle: "Tout est reçu", couleur: "#2f8f4f", icone: "crochet", classe: "payee" },
  ANNULEE: { court: "Annulée", libelle: "Commande annulée", couleur: "#7c838c", icone: "bloque", classe: "annulee" },
};

// Le tableau : une carte par fournisseur chez qui commander, puis une par
// commande
export const COLONNES_COMMANDES = {
  COMMANDER: { nom: "À commander", bref: "Commander", icone: "panier", couleur: "#d08a12", somme: "à commander", aide: "Pièces à leur minimum ou bientôt épuisées, pas encore commandées", vide: "Rien à commander" },
  BROUILLON: { nom: "À envoyer", icone: "document", couleur: ETATS_COMMANDE.BROUILLON.couleur, somme: "pas encore commandés", aide: "Commandes préparées, pas encore passées chez le fournisseur", vide: "Aucune commande en préparation" },
  ROUTE: { nom: "En route", icone: "camion", couleur: ETATS_COMMANDE.ENVOYEE.couleur, somme: "attendus", aide: "Commandes passées, pas encore reçues au complet", vide: "Aucune livraison attendue" },
  RECUE: { nom: "Reçues", icone: "crochet", couleur: ETATS_COMMANDE.RECUE.couleur, somme: "commandés", aide: "Tout est reçu", vide: "Aucune commande reçue encore" },
};
export const ORDRE_COLONNES = Object.keys(COLONNES_COMMANDES);
export const MAX_COLONNE = 12; // cartes par colonne ; les autres dans la liste
export const MAX_RECUES = 8;
export const colonneCommande = (c) => (estEnAttente(c) ? "ROUTE" : COLONNES_COMMANDES[c.statut] ? c.statut : null);

// Groupes de commandes (?vue= de la page et du PDF)
export const VUES_COMMANDES = {
  encours: { libelle: "En cours", statuts: ["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"] },
  recues: { libelle: "Reçues", statuts: ["RECUE"] },
  annulees: { libelle: "Annulées", statuts: ["ANNULEE"] },
  toutes: { libelle: "Toutes", statuts: null },
};
export const ORDRE_VUES = Object.keys(VUES_COMMANDES);

// Parmi celles en cours (?etat=)
export const FILTRES_EN_COURS = {
  BROUILLON: ETATS_COMMANDE.BROUILLON,
  ROUTE: { ...ETATS_COMMANDE.ENVOYEE, libelle: COLONNES_COMMANDES.ROUTE.aide },
  RELANCER: { court: "À relancer", libelle: "En retard sur le délai habituel du fournisseur", couleur: "#d64545", icone: "alerte" },
  RECUE_PARTIELLE: ETATS_COMMANDE.RECUE_PARTIELLE,
  ENVOYEE: ETATS_COMMANDE.ENVOYEE,
};

// Les choix de la liste, dans l'ordre des pastilles : { vue, etat, nom, couleur }
export const CHOIX_LISTE = [
  { vue: "encours", etat: "", nom: "En cours", couleur: "#d08a12" },
  ...["BROUILLON", "ROUTE", "RELANCER", "RECUE_PARTIELLE"].map((etat) => ({ vue: "encours", etat, nom: FILTRES_EN_COURS[etat].court, couleur: FILTRES_EN_COURS[etat].couleur })),
  { vue: "recues", etat: "", nom: "Reçues", couleur: ETATS_COMMANDE.RECUE.couleur },
  { vue: "annulees", etat: "", nom: "Annulées", couleur: ETATS_COMMANDE.ANNULEE.couleur },
  { vue: "toutes", etat: "", nom: "Toutes", couleur: "#64748b" },
];

const r2 = (n) => Math.round(n * 100) / 100;
const lignes = (c) => c.lignes || [];

// Total prévu (avant taxes), pièces commandées, pièces encore attendues
export const totalCommande = (c) => r2(lignes(c).reduce((s, l) => s + l.qteCommandee * l.coutUnitaire, 0));
export const piecesCommandees = (c) => lignes(c).reduce((s, l) => s + l.qteCommandee, 0);
export const piecesRecues = (c) => lignes(c).reduce((s, l) => s + Math.min(l.qteRecue || 0, l.qteCommandee), 0);
export const resteARecevoir = (c) => lignes(c).reduce((s, l) => s + Math.max(0, l.qteCommandee - (l.qteRecue || 0)), 0);

const JOUR_QC = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" });
const jourQuebec = (d) => JOUR_QC.format(new Date(d));

// Jours écoulés depuis une date, en journées civiles du Québec
export function joursDepuis(date, maintenant = new Date()) {
  if (!date) return null;
  const debut = new Date(`${jourQuebec(date)}T12:00:00Z`);
  const aujourdhui = new Date(`${jourQuebec(maintenant)}T12:00:00Z`);
  return Math.max(0, Math.round((aujourdhui - debut) / 86400000));
}

export const estEnAttente = (c) => c.statut === "ENVOYEE" || c.statut === "RECUE_PARTIELLE";

// Passée chez le fournisseur, et plus longue que d'habitude chez lui (retard,
// relance : suiviLivraison, lib/fournisseurVisuel.js) ; sans ce suivi, depuis
// JOURS_RELANCE jours ou plus
export function aRelancer(c, maintenant = new Date()) {
  if (!estEnAttente(c)) return false;
  if (c.retard !== undefined) return c.retard > 0 || !!c.relance;
  return (joursDepuis(c.dateEnvoi || c.creeLe, maintenant) ?? 0) >= JOURS_RELANCE;
}

// « Passée il y a 3 jours », « Brouillon depuis aujourd'hui », « Créée le … »
const DATE_COURTE = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Toronto" });
const ilYa = (j) => (j === 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} jours`);
export function texteDepuis(c, maintenant = new Date()) {
  if (c.statut === "BROUILLON") return `Brouillon commencé ${ilYa(joursDepuis(c.creeLe, maintenant))}`;
  if (estEnAttente(c)) return `Passée ${ilYa(joursDepuis(c.dateEnvoi || c.creeLe, maintenant))}`;
  return `${c.statut === "ANNULEE" ? "Créée" : "Passée"} le ${DATE_COURTE.format(new Date(c.dateEnvoi || c.creeLe))}`;
}

// Ordre de la liste : en cours — reçues en partie, puis en route (les plus
// anciennes d'abord, donc les relances en tête), puis les brouillons (les
// plus récents d'abord) ; autres vues — les plus récentes d'abord
const RANG_EN_COURS = { RECUE_PARTIELLE: 0, ENVOYEE: 1, BROUILLON: 2 };
const date = (c) => new Date(c.dateEnvoi || c.creeLe).getTime();
export function trierCommandes(a, b) {
  const ra = RANG_EN_COURS[a.statut] ?? 3;
  const rb = RANG_EN_COURS[b.statut] ?? 3;
  if (ra !== rb) return ra - rb;
  if (ra <= 1) return date(a) - date(b);
  return date(b) - date(a);
}

// Filtre de la liste : vue, sous-filtre des en cours (état ou RELANCER),
// fournisseur
export function filtrerCommandes(liste, { vue = "encours", etat = "", fournisseurId = "" } = {}, maintenant = new Date()) {
  const statuts = (VUES_COMMANDES[vue] || VUES_COMMANDES.encours).statuts;
  return liste
    .filter((c) => (!statuts || statuts.includes(c.statut))
      && (!fournisseurId || c.fournisseurId === fournisseurId)
      && (!etat || (etat === "RELANCER" ? aRelancer(c, maintenant) : etat === "ROUTE" ? estEnAttente(c) : c.statut === etat)))
    .sort(trierCommandes);
}

// Combien, et pour combien : par vue, par état, à relancer. aCommander : pièces
// à commander, pas encore dans une commande
export function resumeCommandes(commandes, { aCommander = 0, maintenant = new Date() } = {}) {
  const compte = (liste) => ({ n: liste.length, total: r2(liste.reduce((s, c) => s + totalCommande(c), 0)) });
  const attendues = commandes.filter(estEnAttente);
  return {
    vues: Object.fromEntries(ORDRE_VUES.map((v) => [v, compte(commandes.filter((c) => !VUES_COMMANDES[v].statuts || VUES_COMMANDES[v].statuts.includes(c.statut)))])),
    etats: Object.fromEntries(Object.keys(ETATS_COMMANDE).map((e) => [e, compte(commandes.filter((c) => c.statut === e))])),
    enRoute: compte(attendues),
    relancer: compte(attendues.filter((c) => aRelancer(c, maintenant))),
    piecesEnRoute: attendues.reduce((s, c) => s + resteARecevoir(c), 0),
    aCommander,
  };
}
// Le nombre d'un choix de la liste (CHOIX_LISTE)
export const nombreChoix = (r, { vue, etat }) => (!etat ? r.vues[vue] : etat === "ROUTE" ? r.enRoute : etat === "RELANCER" ? r.relancer : r.etats[etat]).n;

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const es = (n) => (n > 1 ? "s" : "");

// Phrase de l'en-tête
export function phraseCommandes(r) {
  const n = r.enRoute.n, faire = [r.etats.BROUILLON.n && `${pluriel(r.etats.BROUILLON.n, "commande")} à envoyer`, r.aCommander && `${pluriel(r.aCommander, "pièce")} à commander`].filter(Boolean);
  const route = n ? `${pluriel(n, "commande")} en route (${pluriel(r.piecesEnRoute, "pièce")} attendue${es(r.piecesEnRoute)})${r.relancer.n ? `, dont ${r.relancer.n} à relancer` : ""}.` : "Aucune livraison attendue.";
  return `${route} ${faire.length ? `${faire.join(" et ")}.` : "Rien à commander."}`;
}

// Les pièces à commander, par fournisseur ; celles sans fournisseur à la fin.
// suggestions : lib/tableauCommandes.js ; chez : { pieceId: fournisseurId }
// choisis à l'écran à la place de celui proposé ; noms : { id: nom }
// → [{ id, fournisseurId, pieces, total, epuisees }], les plus pressants d'abord
export function groupesACommander(suggestions, chez = {}, noms = {}) {
  const groupes = new Map();
  for (const p of suggestions) {
    const fournisseurId = p.id in chez ? chez[p.id] : p.fournisseurId;
    const cle = fournisseurId || "";
    if (!groupes.has(cle)) groupes.set(cle, { id: `chez-${cle || "personne"}`, fournisseurId: fournisseurId || null, pieces: [] });
    groupes.get(cle).pieces.push({ ...p, cout: coutChez(p, fournisseurId) });
  }
  return [...groupes.values()].map((g) => ({ ...g, total: totalPieces(g.pieces), epuisees: g.pieces.filter((p) => p.reste <= 0).length }))
    .sort((a, b) => !a.fournisseurId - !b.fournisseurId || (b.epuisees > 0) - (a.epuisees > 0) || b.total - a.total || (noms[a.fournisseurId] || "").localeCompare(noms[b.fournisseurId] || "", "fr"));
}
// Son dernier prix chez ce fournisseur, sinon le coût moyen de la pièce
export const coutChez = (p, fournisseurId) => p.prix.find((x) => x.id === fournisseurId)?.cout ?? p.coutant;
export const totalPieces = (pieces) => r2(pieces.reduce((t, p) => t + p.qte * p.cout, 0));

// Pourquoi la commander : ce qui reste, et pour combien de jours au rythme des
// ventes → { texte, alerte }
export function raisonCommander(p) {
  if (p.reste <= 0) return { texte: p.joursRestants !== null && p.parMois > 0 ? `épuisée, ${pluriel(Math.round(p.parMois) || 1, "vendue")} par mois` : "épuisée", alerte: true };
  const reste = `reste ${String(p.reste).replace(".", ",")}`;
  if (p.raison === "VENTES" && p.joursRestants !== null) return { texte: `${reste}, pour ${p.joursRestants < 1 ? "moins d'un jour" : pluriel(p.joursRestants, "jour")}`, alerte: p.joursRestants <= 3 };
  return { texte: `${reste}, minimum ${String(p.qteMin).replace(".", ",")}`, alerte: false };
}

// Ce qui se cherche dans une commande
export const motsCommande = (c) => [c.numero, c.fournisseur?.nom, c.note, ...lignes(c).flatMap((l) => [l.piece?.nom, l.piece?.numero, l.numeroFournisseur]), ...(c.bons || []).map((b) => `bon ${b.numero}`)];

// Au bas de sa carte : à gauche, et à droite (alerte : en rouge)
export function carteCommande(c, maintenant = new Date()) {
  const pieces = piecesCommandees(c), recues = piecesRecues(c), total = argent(totalCommande(c), 0);
  if (c.statut === "BROUILLON") return pieces ? { gauche: pluriel(pieces, "pièce"), droite: total } : { gauche: "aucune pièce", ton: "attention", droite: "" };
  if (estEnAttente(c)) return { gauche: recues ? `${recues} sur ${pieces} reçues` : pluriel(pieces, "pièce"), ton: recues ? "attention" : undefined, droite: aRelancer(c, maintenant) ? "À relancer" : total, alerte: aRelancer(c, maintenant) };
  if (c.statut === "RECUE") return { gauche: c.recueLe ? `reçue le ${dateFacture(c.recueLe, maintenant)}` : pluriel(pieces, "pièce"), droite: total };
  return { gauche: "annulée", droite: total };
}

// ---------- Fiche d'une commande ----------

// Étapes du ruban de la fiche : [{ cle, libelle, etat: "fait" | "actuel" |
// "a-venir" }] ; une commande annulée ne garde que le brouillon et son
// annulation
export function etapesCommande(statut) {
  if (statut === "ANNULEE") {
    return [
      { cle: "BROUILLON", libelle: "Brouillon", etat: "fait" },
      { cle: "ANNULEE", libelle: "Annulée", etat: "actuel" },
    ];
  }
  const ordre = ["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE", "RECUE"];
  const libelles = { BROUILLON: "Brouillon", ENVOYEE: "Passée", RECUE_PARTIELLE: "Reçue en partie", RECUE: "Reçue" };
  const i = Math.max(0, ordre.indexOf(statut));
  return ordre.map((cle, k) => ({ cle, libelle: libelles[cle], etat: k < i ? "fait" : k === i ? "actuel" : "a-venir" }));
}

// Phrase de l'en-tête de la fiche. reception : { n, total } des factures
// du fournisseur créées aux réceptions (taxes incluses)
export function phraseCommande(c, { reception = { n: 0, total: 0 }, maintenant = new Date() } = {}) {
  const nom = String(c.fournisseur?.nom || "le fournisseur").trim();
  const pieces = piecesCommandees(c);
  const total = argent(totalCommande(c));
  const depuis = joursDepuis(c.dateEnvoi || c.creeLe, maintenant);
  const quand = depuis === 0 ? "aujourd'hui" : depuis === 1 ? "hier" : `il y a ${depuis} jours`;
  const factures = reception.n ? `${pluriel(reception.n, "réception")} (${argent(reception.total)} taxes incluses)` : "";
  switch (c.statut) {
    case "BROUILLON":
      return pieces
        ? `Brouillon chez ${nom} : ${pluriel(pieces, "pièce")} (${total} avant taxes), à passer chez le fournisseur.`
        : `Brouillon vide : ajoute les pièces à commander chez ${nom}.`;
    case "ENVOYEE":
      return `Passée chez ${nom} ${quand} : ${pluriel(pieces, "pièce")} attendue${pieces > 1 ? "s" : ""} (${total} avant taxes).${aRelancer(c, maintenant) ? " À relancer : toujours pas reçue." : ""}`;
    case "RECUE_PARTIELLE": {
      const reste = resteARecevoir(c);
      return `${piecesRecues(c)} pièce${piecesRecues(c) > 1 ? "s" : ""} sur ${pieces} reçue${piecesRecues(c) > 1 ? "s" : ""} de ${nom}, ${reste} encore attendue${reste > 1 ? "s" : ""}.${factures ? ` ${factures}.` : ""}${aRelancer(c, maintenant) ? " À relancer." : ""}`;
    }
    case "RECUE":
      return `${resteARecevoir(c) ? `Close sans le reste : ${pluriel(piecesRecues(c), "pièce")} sur ${pieces} de ${nom}` : `Tout est reçu : ${pluriel(pieces, "pièce")} de ${nom}`}.${factures ? ` ${factures}.` : ""}`;
    case "ANNULEE":
      return `Commande annulée chez ${nom}.`;
    default:
      return "";
  }
}
