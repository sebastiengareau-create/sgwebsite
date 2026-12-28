// Clients, sans base de données : la situation de chacun — attendu, chez nous,
// à recevoir, à relancer — pour l'accueil (/secretaire/clients), l'ordre des
// colonnes, ce que disent les cartes, les villes, et les habitudes d'un client
// (rythme de ses visites, délai de ses paiements). Les faits viennent de
// lib/tableauClients.js. Client et serveur. Vérifié par npm run test:garage.

import { heureBon, jourBon, pluriel } from "./bonsVisuel";
import { dateFacture, joursDepuis, joursRetard } from "./facturesVisuel";
import { argent } from "./format";
import { normaliserRecherche } from "./recherche";
import { cleJourQuebec, decalerCle } from "./regroupementDates";

// Les colonnes du tableau. Une carte est une situation : le même client peut
// être dans plusieurs. pastille : ce qui est écrit dans la liste et l'aperçu ;
// classe : sa couleur (.facture-statut)
export const ETATS_CLIENT = {
  ATTENDU: { nom: "Attendus", pastille: "Attendu", icone: "calendrier", couleur: "#3b74c9", classe: "retour", aide: "Un rendez-vous à venir, ou un bon prévu un autre jour", vide: "Personne d'attendu" },
  CHEZ: { nom: "Chez nous", pastille: "Chez nous", icone: "cle", couleur: "#d08a12", classe: "attente", aide: "Un bon de travail ouvert : on a les clés", vide: "Aucun véhicule chez nous" },
  DOIT: { nom: "À recevoir", pastille: "Solde à recevoir", icone: "banque", couleur: "#d64545", classe: "attente", aide: "Au moins une facture pas encore payée", vide: "Rien à recevoir" },
  RELANCER: { nom: "À relancer", pastille: "À relancer", icone: "cloche", couleur: "#7c5cd6", classe: "relance", aide: "Un véhicule pas revenu depuis longtemps, sans rappel ni rendez-vous", vide: "Personne à relancer" },
  JOUR: { nom: "À jour", pastille: "À jour", icone: "crochet", couleur: "#2f8f4f", classe: "payee" },
};
export const ORDRE_ETATS = ["ATTENDU", "CHEZ", "DOIT", "RELANCER"];
export const maxColonne = (etat) => (etat === "RELANCER" ? 6 : 12); // cartes par colonne ; les autres dans la liste (à relancer : rien ne presse)

const r2 = (n) => Math.round(n * 100) / 100;
const somme = (liste, valeur) => r2(liste.reduce((t, x) => t + valeur(x), 0));
const joursEntre = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
const espace = (texte) => texte.replace(/ /g, "\u00a0");

// ---------- La situation d'un client ----------
// c : { rdv : son prochain rendez-vous, bons : ses bons ouverts, du : ses
// factures impayées (la plus ancienne d'abord), loin : ses véhicules à
// relancer (le plus ancien d'abord) } ; ce qui est vide n'y est pas.
// Déjà attendu : pas la peine de le relancer
const EST = {
  ATTENDU: (c) => !!c.rdv,
  CHEZ: (c) => !!c.bons?.length,
  DOIT: (c) => !!c.du?.length,
  RELANCER: (c) => !!c.loin?.length && !c.rdv,
};
export const etatsDe = (c) => ORDRE_ETATS.filter((e) => EST[e](c));

export const totalDu = (c) => somme(c.du || [], (f) => f.solde);
export const facturesEnRetard = (c, maintenant = new Date()) => (c.du || []).filter((f) => joursRetard(f, maintenant) > 0);
export const totalEnRetard = (c, maintenant) => somme(facturesEnRetard(c, maintenant), (f) => f.solde);
export const plusGrandRetard = (c, maintenant = new Date()) => Math.max(0, ...(c.du || []).map((f) => joursRetard(f, maintenant)));
export const moisSans = (c, maintenant = new Date()) => (c.loin?.length ? moisEntre(c.loin[0].visite, maintenant) : 0);
// Mois complets entre deux dates (jours du Québec)
export function moisEntre(a, b) {
  const [de, au] = [cleJourQuebec(a), cleJourQuebec(b)].map((cle) => cle.split("-").map(Number));
  return Math.max(0, (au[0] - de[0]) * 12 + au[1] - de[1] - (au[2] < de[2] ? 1 : 0));
}

// Un bon planifié un autre jour, ou plus tard aujourd'hui : le client est
// attendu, son véhicule n'est pas encore là
export const estAttendu = (bon, maintenant = new Date()) => bon.etat === "PLANIFIE" || (bon.etat === "ATTENTE" && !!bon.datePrevue && new Date(bon.datePrevue) > new Date(maintenant));
// Depuis quand le véhicule est là : la date prévue du bon, sinon sa création
// (aussi quand le travail a commencé avant la date prévue)
export const arriveeBon = (bon, maintenant = new Date()) => (bon.datePrevue && new Date(bon.datePrevue) <= new Date(maintenant) ? bon.datePrevue : bon.creeLe);
export const joursChezNous = (bon, maintenant = new Date()) => joursDepuis(bon.arrivee, maintenant);

// Où en est son bon, en deux mots
export const etatTravaux = (bon) => (bon.etat === "TRAVAIL" ? "Au travail" : bon.etat === "PRET" ? "Prêt" : bon.bo > 0 ? "Attend une pièce" : bon.etat === "COURS" ? "Commencé" : "À commencer");

// Ordre dans une colonne : le prochain attendu ; chez nous depuis le plus
// longtemps ; le plus en retard, puis le plus gros solde ; le plus longtemps
// sans visite
const date = (d) => new Date(d).getTime();
const COMPARER = {
  ATTENDU: (a, b) => date(a.rdv.date) - date(b.rdv.date),
  CHEZ: (a, b) => date(a.bons[0].arrivee) - date(b.bons[0].arrivee),
  DOIT: (a, b, m) => totalEnRetard(b, m) - totalEnRetard(a, m) || totalDu(b) - totalDu(a),
  RELANCER: (a, b) => date(a.loin[0].visite) - date(b.loin[0].visite),
};
export const parNom = (a, b) => a.nom.localeCompare(b.nom, "fr", { numeric: true, sensitivity: "base" });
export const clientsEtat = (clients, etat, maintenant = new Date()) => clients.filter(EST[etat]).sort((a, b) => COMPARER[etat](a, b, maintenant) || parNom(a, b));

// Celui à montrer à l'ouverture : le premier attendu, sinon le premier de la
// colonne suivante → { client, etat }
export function premierClient(clients, maintenant = new Date()) {
  for (const etat of ORDRE_ETATS) {
    const [client] = clientsEtat(clients, etat, maintenant);
    if (client) return { client, etat };
  }
  return clients.length ? { client: [...clients].sort(parNom)[0], etat: "JOUR" } : null;
}

// ---------- Véhicules ----------
// « Honda Civic » ; court : pour les cartes étroites d'un atelier de VR, le
// modèle seul (« Jay Flight 28BHS »)
export const nomVehicule = (v) => [v?.marque, v?.modele].filter(Boolean).join(" ") || v?.plaque || "";
export const nomCourtVehicule = (v, vr) => (vr && v?.modele) || nomVehicule(v);
const leur = (c, id) => c.vehicules?.find((v) => v.id === id) || null;
// Le véhicule dont il est question : celui du rendez-vous, du bon, de la
// facture la plus ancienne, ou celui à relancer ; sinon le premier du dossier
export function vehiculeEtat(c, etat) {
  const premier = c.vehicules?.[0] || null;
  if (etat === "ATTENDU" && c.rdv) return leur(c, c.rdv.vehiculeId) || c.rdv.vehicule || premier;
  if (etat === "CHEZ" && c.bons?.length) return leur(c, c.bons[0].vehiculeId) || premier;
  if (etat === "DOIT" && c.du?.length) return leur(c, c.du[0].vehiculeId) || premier;
  if (etat === "RELANCER" && c.loin?.length) return leur(c, c.loin[0].id) || premier;
  return premier;
}

// Le véhicule d'un rendez-vous parmi ceux du dossier : même NIV ou même
// plaque, sinon même marque et même modèle ; un seul véhicule au dossier et
// rien d'écrit au rendez-vous : celui-là
export function vehiculeDuRendezVous(details, info, vehicules) {
  if (!details && !info) return vehicules.length === 1 ? vehicules[0] : null;
  const pareil = (a, b) => !!a && !!b && normaliserRecherche(a).replace(/ /g, "") === normaliserRecherche(b).replace(/ /g, "");
  return vehicules.find((v) => pareil(v.niv, details?.niv) || pareil(v.plaque, details?.plaque))
    || vehicules.find((v) => details && pareil(nomVehicule(v), nomVehicule(details)) && (!details.annee || !v.annee || details.annee === v.annee))
    || (!details && vehicules.find((v) => v.modele && normaliserRecherche(info).includes(normaliserRecherche(v.modele)))) || null;
}

// À qui est un rendez-vous pris en ligne : le client du même nom qui a le même
// téléphone ou le même courriel. Au moindre doute, personne.
const cleNom = (nom) => normaliserRecherche(nom).split(" ").filter(Boolean).sort().join(" ");
const cleTel = (tel) => String(tel || "").replace(/\D/g, "").slice(-10);
const cleCourriel = (courriel) => String(courriel || "").trim().toLowerCase();
export function clientDuRendezVous(rdv, parNomClient) {
  const tel = cleTel(rdv.clientTelephone), courriel = cleCourriel(rdv.clientCourriel);
  const siens = (parNomClient.get(cleNom(rdv.clientNom)) || []).filter((c) => (tel.length >= 7 && cleTel(c.telephone) === tel) || (courriel && cleCourriel(c.courriel) === courriel));
  return siens.length === 1 ? siens[0] : null;
}
export function indexParNom(clients) {
  const index = new Map();
  for (const c of clients) index.set(cleNom(c.nom), [...(index.get(cleNom(c.nom)) || []), c]);
  return index;
}

// ---------- Ce que disent les cartes ----------
const FUSEAU = "America/Toronto";
const SEMAINE = new Intl.DateTimeFormat("fr-CA", { weekday: "short", timeZone: FUSEAU });
const JOUR_LONG = new Intl.DateTimeFormat("fr-CA", { weekday: "long", day: "numeric", month: "short", timeZone: FUSEAU });
const majuscule = (texte) => texte.charAt(0).toUpperCase() + texte.slice(1);

// « auj. 8 h », « demain 8 h », « lun. 8 h », puis « 12 janv. »
export function quandAttendu(le, maintenant = new Date()) {
  const jours = joursEntre(cleJourQuebec(maintenant), cleJourQuebec(le));
  if (jours > 6 || jours < 0) return jourBon(le);
  return espace(`${jours === 0 ? "auj." : jours === 1 ? "demain" : SEMAINE.format(new Date(le))} ${heureBon(le)}`);
}
// « Lundi 28 déc. à 8 h »
export const momentRendezVous = (le) => `${majuscule(espace(JOUR_LONG.format(new Date(le))))} à ${heureBon(le)}`;
// « 1 h 30 », « 2 h », « 45 min »
export function dureeRendezVous(minutes) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return espace(h ? `${h} h${m ? ` ${String(m).padStart(2, "0")}` : ""}` : `${m} min`);
}
const jours = (n) => (n > 0 ? espace(pluriel(n, "jour")) : "auj.");

// Au bas d'une carte : { gauche, droite, ton } — ton : « danger » en retard
export function carteClient(c, etat, maintenant = new Date()) {
  if (etat === "ATTENDU") return { gauche: c.rdv.motif, droite: quandAttendu(c.rdv.date, maintenant) };
  if (etat === "CHEZ") return { gauche: etatTravaux(c.bons[0]), droite: jours(joursChezNous(c.bons[0], maintenant)) };
  if (etat === "DOIT") {
    const retard = plusGrandRetard(c, maintenant);
    return { gauche: retard ? espace(`${retard} j de retard`) : `du ${dateFacture(c.du[0].dateEmission, maintenant)}`, droite: argent(totalDu(c), 0), ton: retard ? "danger" : undefined };
  }
  return { gauche: c.loin[0].etat === "PRET" ? c.loin[0].travail || "dernière visite" : "à appeler", droite: espace(`${moisSans(c, maintenant)} mois`) };
}

// Ce qui est écrit sur la fiche à côté de ses clés, au tableau du bandeau :
// [depuis combien de jours, depuis quand]
export function piedCle(bon, maintenant = new Date()) {
  const n = joursChezNous(bon, maintenant);
  return n > 0 ? [jours(n), `depuis le ${jourBon(bon.arrivee)}`] : ["Auj.", espace(`depuis ${heureBon(bon.arrivee)}`)];
}

// ---------- Sa fiche ----------
// Les clés de ses véhicules au bandeau, celui dont on parle d'abord. dernieres :
// { [vehiculeId]: sa dernière visite } → [{ v, bon, pied : [en gros, en petit] }]
export function clesDuClient(c, dernieres = {}, maintenant = new Date()) {
  const rang = (v) => (c.bons?.some((b) => b.vehiculeId === v.id) ? 0 : c.rdv?.vehiculeId === v.id ? 1 : 2);
  return [...(c.vehicules || [])].sort((a, b) => rang(a) - rang(b) || date(dernieres[b.id] || 0) - date(dernieres[a.id] || 0)).map((v) => {
    const bon = c.bons?.find((b) => b.vehiculeId === v.id);
    if (bon) return { v, bon, pied: piedCle(bon, maintenant) };
    if (c.rdv?.vehiculeId === v.id) return { v, pied: [majuscule(quandAttendu(c.rdv.date, maintenant)), "attendu"] };
    const mois = dernieres[v.id] ? moisEntre(dernieres[v.id], maintenant) : null;
    return { v, pied: mois === null ? ["Au dossier", "aucune visite"] : [mois ? espace(`${mois} mois`) : "Ce mois-ci", `vu le ${dateFacture(dernieres[v.id], maintenant)}`] };
  });
}
// Où il en est, ce qu'il doit, depuis quand il est client. depuis : l'année ;
// derniere : le jour de sa dernière visite
export function phraseClient(c, { depuis, derniere, vr = false, maintenant = new Date() }) {
  const [bon] = c.bons || [];
  const nom = (v) => nomCourtVehicule(v, vr) || (vr ? "Son VR" : "Son véhicule");
  const ou = bon ? `${nom(vehiculeEtat(c, "CHEZ"))} chez nous${joursChezNous(bon, maintenant) > 0 ? ` depuis ${pluriel(joursChezNous(bon, maintenant), "jour")}` : " depuis aujourd'hui"} : ${etatTravaux(bon).toLowerCase()}.`
    : c.rdv ? `Attendu ${/^\d/.test(quandAttendu(c.rdv.date, maintenant)) ? "le " : ""}${quandAttendu(c.rdv.date, maintenant)}.`
      : derniere ? `Dernière visite le ${dateFacture(derniere, maintenant)}.` : "Aucune visite encore.";
  const du = totalDu(c), tard = totalEnRetard(c, maintenant);
  const compte = du > 0 ? `${argent(du)} à recevoir${tard > 0 ? (tard < du - 0.005 ? `, dont ${argent(tard)} en retard` : ", en retard") : ""}.` : "Compte à jour.";
  return `${ou} ${compte} Client depuis ${depuis}.`;
}

// Phrase de l'en-tête : qui a ses clés chez nous, qui s'en vient, qui doit de
// l'argent depuis trop longtemps
export function phraseClients(clients, { vr = false, maintenant = new Date() } = {}) {
  if (!clients.length) return "Aucun client encore : ajoute le premier, ou démarre un bon de travail.";
  const n = (etat) => clients.filter(EST[etat]).length;
  const chez = n("CHEZ"), attendus = n("ATTENDU"), tard = clients.filter((c) => facturesEnRetard(c, maintenant).length).length, doivent = n("DOIT");
  const leurs = vr ? "VR" : "véhicule";
  const ici = chez ? `${pluriel(chez, "client")} ${chez > 1 ? "ont leur" : "a son"} ${leurs} chez nous` : `Aucun ${leurs} chez nous`;
  const venir = attendus ? `${attendus} ${attendus > 1 ? "sont attendus" : "est attendu"}` : "personne n'est attendu";
  const paiements = tard ? `${tard} ${tard > 1 ? "ont" : "a"} un paiement en retard` : doivent ? "Aucun paiement en retard" : "Aucun solde à recevoir";
  return `${ici}, ${venir}. ${paiements}.`;
}

// ---------- Chiffres des quatre cartes ----------
// Attendus par jour sur deux semaines, à partir d'aujourd'hui ; samedis et
// dimanches seulement s'il y a quelqu'un → [{ cle, n }]
const DEUX_SEMAINES = 14;
export function attendusParJour(clients, maintenant = new Date()) {
  const comptes = new Map();
  for (const c of clients) if (c.rdv) comptes.set(cleJourQuebec(c.rdv.date), (comptes.get(cleJourQuebec(c.rdv.date)) || 0) + 1);
  const debut = cleJourQuebec(maintenant);
  return Array.from({ length: DEUX_SEMAINES }, (_, i) => decalerCle(debut, i)).map((cle) => ({ cle, n: comptes.get(cle) || 0 }))
    .filter(({ cle, n }) => n || ![0, 6].includes(new Date(`${cle}T12:00:00Z`).getUTCDay()));
}
// À relancer, par nombre de mois sans visite, les plus vieux ensemble :
// [{ mois, n, plus }]
export function relancesParMois(clients, delai, maintenant = new Date(), nb = 7) {
  const tranches = Array.from({ length: nb }, (_, i) => ({ mois: delai + i, n: 0, plus: i === nb - 1 }));
  for (const c of clients) if (EST.RELANCER(c)) tranches[Math.min(nb - 1, Math.max(0, moisSans(c, maintenant) - delai))].n += 1;
  return tranches;
}
// Nouveaux clients (leur entrée au dossier), mois par mois ; cles : douze
// « AAAA-MM », la dernière est ce mois-ci. annee : depuis le 1er janvier ;
// avant : l'an dernier, à la même date
export function nouveauxClients(clients, cles, maintenant = new Date()) {
  const aujourdhui = cleJourQuebec(maintenant);
  const an = aujourdhui.slice(0, 4), dernier = String(Number(an) - 1);
  const parMois = new Map(cles.map((cle) => [cle, 0]));
  let annee = 0, avant = 0;
  for (const { cree } of clients) {
    if (parMois.has(cree.slice(0, 7))) parMois.set(cree.slice(0, 7), parMois.get(cree.slice(0, 7)) + 1);
    if (cree.startsWith(an)) annee += 1;
    else if (cree.startsWith(dernier) && cree.slice(4) <= aujourdhui.slice(4)) avant += 1;
  }
  return { mois: cles.map((cle) => ({ cle, n: parMois.get(cle) })), annee, avant };
}

// ---------- Villes ----------
// Clé d'une ville : sans accents, ni majuscules, ni ponctuation
export const cleVille = (ville) => normaliserRecherche(ville);
// Les villes des clients, la plus nombreuse d'abord (à égalité, par nom) :
// [{ cle, nom, n }] ; le nom : l'écriture la plus fréquente au dossier
export function villesDesClients(clients) {
  const villes = new Map();
  for (const c of clients) {
    const cle = cleVille(c.ville);
    if (!cle) continue;
    const v = villes.get(cle) || { cle, n: 0, noms: new Map() };
    const nom = c.ville.trim();
    v.n += 1;
    v.noms.set(nom, (v.noms.get(nom) || 0) + 1);
    villes.set(cle, v);
  }
  return [...villes.values()].map(({ cle, n, noms }) => ({ cle, n, nom: [...noms].sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr"));
}

// ---------- Ses habitudes ----------
const mediane = (liste) => [...liste].sort((a, b) => a - b)[Math.floor(liste.length / 2)];
const RETOUR = 7; // revenu dans la semaine : la même visite

// Ses visites, d'après ses bons : [dates] → les jours, un par visite
export function visitesDe(dates) {
  const visites = [];
  for (const cle of [...new Set(dates.map(cleJourQuebec))].sort()) if (!visites.length || joursEntre(visites[visites.length - 1], cle) > RETOUR) visites.push(cle);
  return visites;
}
// « aux 5 mois », « aux 3 semaines » ; null à moins de trois visites
export function rythmeVisites(visites) {
  if (visites.length < 3) return null;
  const ecart = mediane(visites.slice(1).map((cle, i) => joursEntre(visites[i], cle)));
  const mois = Math.round(ecart / 30.44);
  return mois >= 24 ? `aux ${Math.round(mois / 12)} ans` : mois > 1 ? `aux ${mois} mois` : ecart >= 27 ? "chaque mois" : `aux ${Math.max(2, Math.round(ecart / 7))} semaines`;
}
// Jours entre la facture et son paiement, d'habitude : la médiane de ses douze
// dernières factures payées ; null à moins de deux
export function delaiPaiement(factures) {
  const payees = factures.filter((f) => f.statut === "PAYEE" && f.datePaiement && f.totalAvecTaxes > 0).sort((a, b) => date(b.dateEmission) - date(a.dateEmission)).slice(0, 12);
  return payees.length < 2 ? null : mediane(payees.map((f) => joursDepuis(f.dateEmission, f.datePaiement)));
}
// Payé par année, de la première facture à cette année (huit au plus) :
// { total, annees : [{ an, total }] }
export function payeParAnnee(factures, maintenant = new Date(), max = 8) {
  const an = Number(cleJourQuebec(maintenant).slice(0, 4)), totaux = new Map();
  for (const f of factures) {
    if (f.statut === "ANNULEE") continue;
    const annee = Number(cleJourQuebec(f.dateEmission).slice(0, 4));
    totaux.set(annee, (totaux.get(annee) || 0) + (f.statut === "PAYEE" ? f.totalAvecTaxes : f.montantPaye || 0));
  }
  const connues = [...totaux].filter(([, total]) => total > 0.005).map(([annee]) => annee);
  const premiere = Math.max(an - max + 1, Math.min(an, ...connues));
  return { total: r2([...totaux.values()].reduce((s, n) => s + n, 0)), annees: connues.length ? Array.from({ length: an - premiere + 1 }, (_, i) => ({ an: premiere + i, total: r2(Math.max(0, totaux.get(premiere + i) || 0)) })) : [] };
}

// ---------- Encaisser plusieurs factures d'un coup ----------
// Ce que le client donne ([{ montant, modePaiement… }]) couvre ses factures
// l'une après l'autre, la plus ancienne d'abord ; ce qui reste va sur la
// dernière (gardé en crédit). factures : [{ id, solde }] → [{ id, paiements }]
export function repartirPaiements(factures, paiements) {
  const restes = paiements.map((p) => ({ ...p, montant: r2(Number(p.montant) || 0) }));
  const parts = factures.map((f, i) => {
    const derniere = i === factures.length - 1;
    let solde = r2(f.solde);
    const siens = [];
    for (const p of restes) {
      const montant = derniere ? p.montant : r2(Math.min(p.montant, solde));
      if (montant <= 0) continue;
      siens.push({ ...p, montant });
      p.montant = r2(p.montant - montant);
      solde = r2(solde - montant);
    }
    return { id: f.id, paiements: siens };
  });
  return parts.filter((p) => p.paiements.length);
}
