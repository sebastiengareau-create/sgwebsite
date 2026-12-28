// Visuel de l'accueil des Bons de commande, sans base de données : l'état de
// chaque bon ouvert et sa colonne au tableau, ce que dit sa carte (temps
// fait, avis au client, attente), les planchettes du bandeau et la phrase de
// l'en-tête. Les cartes viennent de bonsOuverts (lib/tableauBons.js).
// Vérifié par npm run test:garage.

import { argent } from "./format";
import { cleJourQuebec, bonEstAVenir } from "./regroupementDates";
import { etatFacture, soldeFacture } from "./facturesVisuel";

// État d'un bon : sa couleur est la même au tableau, dans la liste et sur les
// planchettes.
export const ETATS_BON = {
  PLANIFIE: { libelle: "Planifié", icone: "calendrier", couleur: "#8238cf" },
  ATTENTE: { libelle: "En attente", icone: "horloge", couleur: "#d07c00" },
  COURS: { libelle: "En cours", icone: "outils", couleur: "#1a5fdc" },
  TRAVAIL: { libelle: "Au travail", icone: "outils", couleur: "#1a5fdc" },
  PRET: { libelle: "Prêt", icone: "crochet", couleur: "#5c9e0a" },
  FACTURE: { libelle: "Facturé", icone: "document", couleur: "#0a8a3c" },
};
// Étape d'un bon ouvert (pastilles de la liste, planchettes, aperçu) :
// TRAVAIL (un chrono tourne) fait partie de « En cours »
export const ETAPES = ["PLANIFIE", "ATTENTE", "COURS", "PRET"];
export const etapeDe = (etat) => (etat === "TRAVAIL" ? "COURS" : etat);
// Colonnes du tableau : la dernière montre les bons facturés depuis sept
// jours. Un bon prêt ne le reste pas longtemps : il attend sa facture en haut
// de « En cours », marqué « Prêt à facturer »
export const COLONNES = ["PLANIFIE", "ATTENTE", "COURS", "FACTURE"];
export const colonneDe = (etat) => (etat === "TRAVAIL" || etat === "PRET" ? "COURS" : etat);
// Colonne Facturé : les bons des sept derniers jours, MAX_FACTURES au plus — mais
// jamais plus courte que les autres colonnes ; la suite dans la vue Facturés
export const MAX_FACTURES = 8;
// Cartes à y montrer d'abord : autant que la colonne la plus fournie.
// nombres : cartes des autres colonnes ; recents : facturés depuis sept jours
export const nbFacturesMontrees = (nombres, recents) => Math.max(0, ...nombres, Math.min(MAX_FACTURES, recents));
// Puis, ses cartes étant souvent plus petites, celles qui manquent pour
// descendre aussi bas (bas : de sa dernière carte ; cible : de la plus longue
// des autres colonnes ; pas : hauteur d'une carte et l'espace qui la suit)
export const nbCartesManquantes = ({ bas, cible, pas }) => (pas > 0 && cible > bas ? Math.ceil((cible - bas) / pas) : 0);

// « Planifié » : pas commencé, prévu un autre jour. chrono : un chrono tourne
export function etatBon(b, { chrono = false, aujourdhui } = {}) {
  if (b.statut === "TERMINE") return "FACTURE";
  if (chrono) return "TRAVAIL";
  if (b.pretLe) return "PRET";
  if (b.statut === "EN_COURS") return "COURS";
  return bonEstAVenir(b, aujourdhui) ? "PLANIFIE" : "ATTENTE";
}

// « 2026-114 » → « 114 » ; un numéro sans tiret reste entier
export const numeroCourt = (numero) => String(numero || "").split("-").pop();

// Depuis quand le client attend : la date prévue si elle est passée, sinon la
// création du bon ; prêt : depuis qu'il l'est
export const depuisQuand = (c) => new Date(c.etat === "PRET" ? c.pretLe : c.datePrevue || c.creeLe);

// Ordre de travail : prêts à facturer, au travail, en cours, en attente, puis planifiés ;
// dans chaque groupe, le plus ancien d'abord (planifiés : le plus proche)
const RANG = { PRET: 0, TRAVAIL: 1, COURS: 2, ATTENTE: 3, PLANIFIE: 4 };
export const trierBons = (cartes) => [...cartes].sort((a, b) => RANG[a.etat] - RANG[b.etat] || depuisQuand(a) - depuisQuand(b));

// Les bons sur les planchettes du bandeau, quand il y en a plus que de
// planchettes : un de chaque étape d'abord (tour à tour), pour que la
// situation se voie d'un coup d'œil ; l'ordre reste celui de trierBons
export function choisirPlanchettes(cartes, max) {
  const vus = {};
  const tours = cartes.map((c) => {
    const etape = etapeDe(c.etat);
    vus[etape] = (vus[etape] || 0) + 1;
    return { c, tour: vus[etape] };
  });
  const choisies = new Set(tours.sort((a, b) => a.tour - b.tour).slice(0, max).map(({ c }) => c));
  return cartes.filter((c) => choisies.has(c));
}

// ---------- Heures et dates lisibles (espaces insécables) ----------
const N = "\u00a0";
const FUSEAU = "America/Toronto";
const HEURE = new Intl.DateTimeFormat("fr-CA", { hour: "numeric", minute: "2-digit", hourCycle: "h23", timeZone: FUSEAU });
const JOUR = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "short", timeZone: FUSEAU });
// « 8 h 10 », « 13 h »
export function heureBon(date) {
  const p = Object.fromEntries(HEURE.formatToParts(new Date(date)).map((x) => [x.type, x.value]));
  return `${Number(p.hour)}${N}h${p.minute === "00" ? "" : `${N}${p.minute}`}`;
}
export const jourBon = (date) => JOUR.format(new Date(date)).replace(/ /g, N);
// « 1 h 24 », « 0 h 05 »
export function duree(heures) {
  const minutes = Math.max(0, Math.round(heures * 60));
  return `${Math.floor(minutes / 60)}${N}h${N}${String(minutes % 60).padStart(2, "0")}`;
}
const joursEntre = (a, b) => Math.round((Date.parse(`${cleJourQuebec(b)}T12:00:00Z`) - Date.parse(`${cleJourQuebec(a)}T12:00:00Z`)) / 86400000);
// « ce matin », « hier », « le 22 déc. »
export function momentLisible(date, maintenant = new Date()) {
  const jours = joursEntre(date, maintenant);
  const heure = parseInt(heureBon(date), 10);
  return jours <= 0 ? (heure < 12 ? "ce matin" : heure < 18 ? "cet après-midi" : "ce soir") : jours === 1 ? "hier" : `le ${jourBon(date)}`;
}
// « depuis ce matin », « depuis hier », « depuis 5 jours » — pas « depuis
// 8 h 10 », qui se lirait aussi comme une durée
export function depuisLisible(date, maintenant = new Date()) {
  const jours = joursEntre(date, maintenant);
  return `depuis ${jours <= 1 ? momentLisible(date, maintenant) : `${jours}${N}jours`}`;
}
// « à 10 h 42 » aujourd'hui, sinon « le 22 déc. »
export const quandLisible = (date, maintenant = new Date()) => (joursEntre(date, maintenant) === 0 ? `à ${heureBon(date)}` : `le ${jourBon(date)}`);

// « aujourd'hui », « demain », « jeudi » (d'ici six jours), « le 22 déc. »
const SEMAINE = new Intl.DateTimeFormat("fr-CA", { weekday: "long", timeZone: FUSEAU });
export function jourPrevu(date, maintenant = new Date()) {
  const jours = joursEntre(maintenant, date);
  return { "-1": "hier", 0: "aujourd'hui", 1: "demain" }[jours] || (jours > 1 && jours < 7 ? SEMAINE.format(new Date(date)) : `le ${jourBon(date)}`);
}

// Heures poinçonnées sur un bon, chronos en marche compris. fait : heures
// terminées ; actifs : débuts des chronos qui tournent
export const heuresFaites = (c, maintenant = new Date()) => (c.fait || 0) + (c.actifs || []).reduce((s, debut) => s + Math.max(0, new Date(maintenant) - new Date(debut)) / 3600000, 0);

// État de la facture au bas de la carte d'un bon facturé : [texte, alerte]
const PAIEMENT = { PAYEE: ["payée"], A_PAYER: ["à payer"], RETARD: ["en retard", "danger"], RETOUR: ["à remettre", "attention"], ANNULEE: ["annulée"] };

// Au bas d'une carte : { texte, alerte } — quand il est prévu, depuis quand il
// attend, le temps fait (sur le temps prévu s'il est connu), l'avis au client,
// ou la date et le paiement de sa facture
export function piedCarte(c, maintenant = new Date()) {
  if (c.etat === "FACTURE") {
    const [suite, alerte] = PAIEMENT[c.facture ? etatFacture(c.facture, maintenant) : null] || [];
    return { texte: [jourBon(c.date), suite].filter(Boolean).join(" · "), alerte: alerte || null };
  }
  if (c.etat === "PLANIFIE") return { texte: `${jourBon(c.datePrevue)}, ${heureBon(c.datePrevue)}` };
  if (c.etat === "PRET") {
    if (c.avisLe) return { texte: `avisé ${quandLisible(c.avisLe, maintenant)}` };
    return c.interne || c.comptoir ? { texte: `prêt ${quandLisible(c.pretLe, maintenant)}` } : { texte: "client à aviser", alerte: "attention" };
  }
  if (c.etat === "ATTENTE") {
    const date = depuisQuand(c);
    return { texte: joursEntre(date, maintenant) <= 0 ? `${c.datePrevue ? "prévu" : "créé"} à ${heureBon(date)}` : depuisLisible(date, maintenant) };
  }
  const fait = heuresFaites(c, maintenant);
  if (c.prevu) return { texte: `${duree(fait)} / ${duree(c.prevu)}`, alerte: fait > c.prevu ? "danger" : null };
  return { texte: fait > 0 ? duree(fait) : "pas encore de temps" };
}

export const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
export const noms = (liste) => (liste.length <= 2 ? liste.join(" et ") : `${liste.slice(0, 2).join(", ")} et ${liste.length - 2} autre${liste.length > 3 ? "s" : ""}`);

// Phrase de l'en-tête : les bons prêts à facturer, puis le client qui attend
// depuis le plus longtemps
export function phraseBons(cartes, maintenant = new Date()) {
  if (!cartes.length) return "Aucun bon ouvert : crée le prochain avec « Nouveau bon ».";
  const prets = cartes.filter((c) => c.etat === "PRET");
  const attente = trierBons(cartes.filter((c) => c.etat === "ATTENTE" && depuisQuand(c) <= new Date(maintenant)));
  const cours = cartes.filter((c) => etapeDe(c.etat) === "COURS").length;
  const morceaux = [];
  if (prets.length) morceaux.push(`${pluriel(prets.length, "bon")} prêt${prets.length > 1 ? "s" : ""} à facturer : ${noms(prets.map((c) => c.client))}, ${argent(prets.reduce((s, c) => s + c.montant, 0), 0)}`);
  else if (cours) morceaux.push(`${pluriel(cours, "bon")} en cours, aucun prêt à facturer`);
  if (attente.length) morceaux.push(`${attente[0].client} attend ${depuisLisible(depuisQuand(attente[0]), maintenant)}`);
  if (!morceaux.length) morceaux.push(`${pluriel(cartes.length, "bon")} ouvert${cartes.length > 1 ? "s" : ""}, aucun en attente`);
  return `${morceaux.join(" · ")}.`;
}

// Phrase de l'en-tête du nouveau bon (app/secretaire/nouveau) : ce qui manque
// pour le créer, puis ce qui le sera. bon : { client, vehicule, travaux, prevu }
export function phraseNouveauBon({ client, travaux, vehicule, prevu }, comptoir = false) {
  if (comptoir) return client ? `Pour ${client}. Les pièces et les services s'ajoutent juste après.` : "Une vente sans véhicule : choisis d'abord le client.";
  if (!client && !travaux.length) return "Le client, son véhicule, les travaux : le bon s'écrit à mesure sur la planchette.";
  if (!client) return `${pluriel(travaux.length, "ligne")} de travaux. Il reste à choisir le client.`;
  if (!travaux.length) return `Pour ${client}${vehicule ? `, ${vehicule}` : ""}. Il reste à écrire les travaux.`;
  return `Prêt à créer pour ${client} : ${travaux.length > 1 ? `${travaux.length} travaux` : "un travail"}, prévu ${prevu}.`;
}

// Chiffres des cartes du haut : travaux ouverts (tout sauf prêts), prêts
export function resumeBons(cartes) {
  const r = { ouverts: { n: 0, total: 0, travail: 0 }, prets: { n: 0, total: 0, aviser: 0 }, etapes: Object.fromEntries(ETAPES.map((e) => [e, { n: 0, total: 0 }])) };
  for (const c of cartes) {
    const etape = r.etapes[etapeDe(c.etat)];
    etape.n += 1;
    etape.total += c.montant;
    if (c.etat === "PRET") {
      r.prets.n += 1;
      r.prets.total += c.montant;
      if (piedCarte(c).alerte) r.prets.aviser += 1;
    } else {
      r.ouverts.n += 1;
      r.ouverts.total += c.montant;
      if (c.etat === "TRAVAIL") r.ouverts.travail += 1;
    }
  }
  return r;
}

// Un mois abrégé finit déjà par un point : « Facturé le 8 janv. Il reste… »
const phrases = (...p) => p.filter(Boolean).join(" ").replace(/\.\.(?!\.)/g, ".");

// Phrase en tête de la fiche d'un bon (app/bons/BandeauBon.js) : où en sont les
// travaux, puis pour quand il est prévu, l'avis au client ou ce qui reste à
// encaisser. b : { etat, comptoir, interne, qui, depuis (début du chrono en
// marche), fait (heures), datePrevue, pretLe, avisLe, facture }
export function phraseFicheBon(b, maintenant = new Date()) {
  if (b.etat === "FACTURE") {
    const solde = b.facture ? soldeFacture(b.facture) : 0;
    const suite = { PAYEE: "La facture est payée.", ANNULEE: "La facture est annulée.", RETOUR: `Il y a ${argent(-solde)} à remettre au client.` }[b.facture && etatFacture(b.facture, maintenant)]
      || (b.facture ? `Il reste ${argent(solde)} à encaisser.` : "");
    return phrases(`Facturé ${jourPrevu(b.facture?.dateEmission || maintenant, maintenant)}.`, suite);
  }
  if (b.comptoir) return "Ajoute les pièces, les services et la main-d'œuvre, puis émets la facture.";
  if (b.etat === "PRET") return phrases(`Travaux terminés ${depuisLisible(b.pretLe, maintenant)}.`, b.interne ? "" : b.avisLe ? `Client avisé ${quandLisible(b.avisLe, maintenant)}.` : "Client pas encore avisé.");
  const ici = b.etat === "TRAVAIL" ? `${noms(b.qui)} y ${b.qui.length > 1 ? "travaillent" : `travaille depuis ${duree(heuresFaites({ actifs: [b.depuis] }, maintenant))}`}.`
    : b.fait > 0 ? `${duree(b.fait)} de travail inscrites, personne dessus en ce moment.` : "Pas encore commencé.";
  if (!b.datePrevue) return ici;
  const passe = cleJourQuebec(b.datePrevue) < cleJourQuebec(maintenant);
  return phrases(ici, `${passe ? "Il était prévu" : "Prévu"} pour ${jourPrevu(b.datePrevue, maintenant)}.`);
}

// Le compte montré à côté d'un bon : { sousTotal, escompte, tps, tvq, total,
// prevu }. Travaux pas finis (definitif : false) et total prévu connu : ce
// total réparti entre le sous-total, escompte déduit, et les taxes — les
// montants montrés s'additionnent au cent. totaux : apercuDuBon.
export function compteBon(totaux, definitif) {
  const { sousTotal, escompte, tps, tvq, total, estime, taxes, tauxTps, tauxTvq } = totaux;
  if (definitif || estime == null) return { sousTotal, escompte, tps, tvq, total, prevu: false };
  const cents = (n) => Math.round(n * 100) / 100;
  const fin = cents(estime);
  const avant = taxes ? cents(estime / (1 + (tauxTps + tauxTvq) / 100)) : fin;
  const partTps = taxes ? cents((avant * tauxTps) / 100) : 0;
  return { sousTotal: avant, escompte: null, tps: partTps, tvq: cents(fin - avant - partTps), total: fin, prevu: true };
}
