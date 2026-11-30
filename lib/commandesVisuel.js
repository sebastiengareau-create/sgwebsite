// Visuel des Commandes de pièces (/secretaire/inventaire/commandes), sans
// base de données : l'état de chaque commande au fournisseur (à passer, en
// route, reçue en partie, reçue, annulée), les camions du quai de réception
// de l'en-tête (app/secretaire/inventaire/commandes/QuaiReception.js), le
// choix En cours / Reçues / Annulées / Toutes, ses sous-filtres et la
// phrase. Vérifié par npm run test:garage.

import { argent } from "./format";

// Une commande passée qui n'est toujours pas (entièrement) reçue après ce
// nombre de jours est « à relancer » chez le fournisseur
export const JOURS_RELANCE = 7;

// États d'une commande, dans l'ordre du quai (STATUTS_COMMANDE de
// lib/commandesFournisseurs.js donne les mêmes, pour la fiche)
export const ETATS_COMMANDE = {
  BROUILLON: { court: "À passer", libelle: "Brouillon : pas encore commandée chez le fournisseur", couleur: "#7c838c", icone: "📝" },
  ENVOYEE: { court: "En route", libelle: "Commande passée, marchandise attendue", couleur: "#3b74c9", icone: "🚚" },
  RECUE_PARTIELLE: { court: "Reçue en partie", libelle: "Une partie est reçue, le reste est attendu", couleur: "#d08a12", icone: "📦" },
  RECUE: { court: "Reçue", libelle: "Tout est reçu", couleur: "#2f9e57", icone: "✅" },
  ANNULEE: { court: "Annulée", libelle: "Commande annulée", couleur: "#d64545", icone: "✕" },
};
export const COULEUR_RELANCE = "#e0662a";

// Le choix de la liste (gardé dans l'adresse ?vue=)
export const VUES_COMMANDES = {
  encours: { libelle: "En cours", icone: "🚚", couleur: "#3b74c9", statuts: ["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"] },
  recues: { libelle: "Reçues", icone: "✅", couleur: "#2f9e57", statuts: ["RECUE"] },
  annulees: { libelle: "Annulées", icone: "✕", couleur: "#d64545", statuts: ["ANNULEE"] },
  toutes: { libelle: "Toutes", icone: "📋", couleur: null, statuts: null },
};
export const ORDRE_VUES = ["encours", "recues", "annulees", "toutes"];

// Sous-filtres des commandes en cours
export const FILTRES_EN_COURS = {
  BROUILLON: { ...ETATS_COMMANDE.BROUILLON },
  ENVOYEE: { ...ETATS_COMMANDE.ENVOYEE },
  RECUE_PARTIELLE: { ...ETATS_COMMANDE.RECUE_PARTIELLE },
  RELANCER: { court: "À relancer", libelle: `Passée depuis ${JOURS_RELANCE} jours ou plus, pas encore reçue au complet`, couleur: COULEUR_RELANCE, icone: "⏰" },
};
export const ORDRE_FILTRES_EN_COURS = ["RECUE_PARTIELLE", "ENVOYEE", "RELANCER", "BROUILLON"];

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

// Passée chez le fournisseur depuis JOURS_RELANCE jours ou plus, pas encore
// reçue au complet
export function aRelancer(c, maintenant = new Date()) {
  if (!estEnAttente(c)) return false;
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
      && (!etat || (etat === "RELANCER" ? aRelancer(c, maintenant) : c.statut === etat)))
    .sort(trierCommandes);
}

// Chiffres de l'en-tête et du sélecteur. recuesMois : { n, total } des
// réceptions de ce mois-ci (factures du fournisseur, taxes incluses) ;
// aReappro : pièces à réapprovisionner
export function resumeCommandes(commandes, { recuesMois = { n: 0, total: 0 }, aReappro = 0, maintenant = new Date() } = {}) {
  const r = {
    vues: Object.fromEntries(ORDRE_VUES.map((v) => [v, { n: 0, total: 0 }])),
    etats: Object.fromEntries(Object.keys(ETATS_COMMANDE).map((e) => [e, { n: 0, total: 0 }])),
    relancer: { n: 0, total: 0 },
    piecesEnRoute: 0, fournisseursEnRoute: 0,
    recuesMois: { n: recuesMois.n || 0, total: r2(recuesMois.total || 0) },
    aReappro,
  };
  const fournisseurs = new Set();
  for (const c of commandes) {
    const total = totalCommande(c);
    for (const v of ORDRE_VUES) {
      const statuts = VUES_COMMANDES[v].statuts;
      if (!statuts || statuts.includes(c.statut)) { r.vues[v].n += 1; r.vues[v].total += total; }
    }
    if (r.etats[c.statut]) { r.etats[c.statut].n += 1; r.etats[c.statut].total += total; }
    if (estEnAttente(c)) {
      r.piecesEnRoute += resteARecevoir(c);
      fournisseurs.add(c.fournisseurId);
      if (aRelancer(c, maintenant)) { r.relancer.n += 1; r.relancer.total += total; }
    }
  }
  r.fournisseursEnRoute = fournisseurs.size;
  for (const v of ORDRE_VUES) r.vues[v].total = r2(r.vues[v].total);
  for (const e of Object.keys(r.etats)) r.etats[e].total = r2(r.etats[e].total);
  r.relancer.total = r2(r.relancer.total);
  return r;
}

const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const MOIS = new Intl.DateTimeFormat("fr-CA", { month: "long", timeZone: "America/Toronto" });

// Phrase de l'en-tête
export function phraseCommandes(r, maintenant = new Date()) {
  const morceaux = [];
  const enRoute = r.etats.ENVOYEE.n + r.etats.RECUE_PARTIELLE.n;
  if (enRoute) {
    morceaux.push(`${pluriel(enRoute, "commande")} en route chez ${pluriel(r.fournisseursEnRoute, "fournisseur")} (${pluriel(r.piecesEnRoute, "pièce")} attendue${r.piecesEnRoute > 1 ? "s" : ""})`
      + (r.relancer.n ? `, dont ${r.relancer.n} à relancer` : ""));
  } else {
    morceaux.push("Aucune marchandise attendue");
  }
  if (r.etats.BROUILLON.n) morceaux.push(`${pluriel(r.etats.BROUILLON.n, "brouillon")} à passer`);
  if (r.aReappro) morceaux.push(`${pluriel(r.aReappro, "pièce")} à réapprovisionner`);
  if (r.recuesMois.n) morceaux.push(`${pluriel(r.recuesMois.n, "réception")} en ${MOIS.format(new Date(maintenant))}`);
  return `${morceaux.join(" · ")}.`;
}

// Camions et fiches du quai de réception : en route (passées, rien de reçu
// — les plus anciennes d'abord), au quai (reçues en partie), et les
// brouillons à passer (les plus récents d'abord) :
// { enRoute: [fiche], auQuai: [fiche], brouillons: [fiche] } ;
// fiche : { id, numero, court, fournisseurId, fournisseur, total, pieces,
// reste, jours, relancer, texte }
export function quaiReception(commandes, maintenant = new Date()) {
  const fiche = (c) => {
    const nom = String(c.fournisseur?.nom || "").trim();
    const jours = joursDepuis(c.statut === "BROUILLON" ? c.creeLe : c.dateEnvoi || c.creeLe, maintenant);
    const relancer = aRelancer(c, maintenant);
    const reste = resteARecevoir(c);
    const pieces = piecesCommandees(c);
    const etat = ETATS_COMMANDE[c.statut]?.court || c.statut;
    return {
      id: c.id, numero: c.numero, court: numeroCourt(c.numero), fournisseurId: c.fournisseurId, fournisseur: nom,
      total: totalCommande(c), pieces, reste, jours, relancer,
      texte: [
        `${c.numero} · ${nom}`, etat,
        c.statut === "RECUE_PARTIELLE" ? `${pieces - reste} sur ${pieces} pièces reçues` : pluriel(pieces, "pièce"),
        argent(totalCommande(c)), texteDepuis(c, maintenant).toLowerCase(), relancer && "à relancer",
      ].filter(Boolean).join(" · "),
    };
  };
  const par = (statut) => commandes.filter((c) => c.statut === statut).sort(trierCommandes).map(fiche);
  return { enRoute: par("ENVOYEE"), auQuai: par("RECUE_PARTIELLE"), brouillons: par("BROUILLON") };
}

// « CMD-012 » → « 012 » (le numéro sur la porte du camion)
export function numeroCourt(numero) {
  const m = String(numero || "").match(/(\d+)\s*$/);
  return m ? m[1] : String(numero || "");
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
      return `${piecesRecues(c)} pièce${piecesRecues(c) > 1 ? "s" : ""} sur ${pieces} reçue${piecesRecues(c) > 1 ? "s" : ""} de ${nom} ; ${reste} encore attendue${reste > 1 ? "s" : ""}${factures ? ` · ${factures}` : ""}.${aRelancer(c, maintenant) ? " À relancer." : ""}`;
    }
    case "RECUE":
      return `Tout est reçu : ${pluriel(pieces, "pièce")} de ${nom}${factures ? ` · ${factures}` : ""}.`;
    case "ANNULEE":
      return `Commande annulée chez ${nom}.`;
    default:
      return "";
  }
}
