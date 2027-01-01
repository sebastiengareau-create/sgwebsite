// Page Notifications (/notifications), sans base de données : le genre de chaque
// avis (sa couleur et son icône), son titre sans émoji, ce que fait son bouton,
// les avis épinglés au babillard de l'en-tête, la phrase, et la prochaine
// notification cédulée. Les types d'avis : lib/typesNotifications.js. Client et
// serveur. Vérifié par npm run test:garage.

import { pluriel } from "./bonsVisuel";
import { enHeures, heureDecimale, libelleHeure } from "./calendrierVisuel";
import { cleJourQuebec, dateCourteQuebec, decalerCle, libelleJour } from "./regroupementDates";
import { FREQUENCES_CEDULEES, JOURS_SEMAINE, TYPES_NOTIFICATIONS } from "./typesNotifications";

const BLEU = "#3b74c9", VIOLET = "#7c5cc4", VERT = "#2f9e57", AMBRE = "#d08a12", ROUGE = "#c23a32", TURQUOISE = "#1f8a8c", GRIS = "#64748b";
const minuscule = (t) => t.charAt(0).toLowerCase() + t.slice(1);
const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// Les genres d'avis, dans l'ordre des pastilles
export const FAMILLES = {
  CLIENTS: { nom: "Clients", couleur: VIOLET },
  ATELIER: { nom: "Bons et pièces", couleur: BLEU },
  LOGEMENTS: { nom: "Immobilier", couleur: TURQUOISE },
  COPRO: { nom: "Copropriété", couleur: TURQUOISE },
  ARGENT: { nom: "Argent", couleur: VERT },
  EQUIPE: { nom: "Équipe et rappels", couleur: AMBRE },
  PARC: { nom: "Installations", couleur: GRIS },
};

// court : sur le papier du babillard ; un, plusieurs : dans la phrase
const VISUELS = {
  BON_ENVOYE: { famille: "ATELIER", icone: "camion", court: "Bon à faire", un: "un bon à faire", plusieurs: "bons à faire" },
  BON_MODIFIE: { famille: "ATELIER", icone: "outils", court: "Tâche ajoutée", un: "une tâche ajoutée", plusieurs: "tâches ajoutées" },
  PIECES_RECUES: { famille: "ATELIER", icone: "boite", court: "Pièces reçues", un: "des pièces reçues", plusieurs: "arrivages de pièces" },
  BON_TERMINE: { famille: "ATELIER", icone: "crochet", court: "À facturer", un: "un bon à facturer", plusieurs: "bons à facturer" },
  STOCK_BAS: { famille: "ATELIER", icone: "etiquette", court: "Stock bas", un: "du stock bas", plusieurs: "avis de stock bas" },
  RENDEZVOUS_WEB: { famille: "CLIENTS", icone: "calendrier", court: "Rendez-vous", un: "un rendez-vous en ligne", plusieurs: "rendez-vous en ligne" },
  SOUMISSION_REPONSE: { famille: "CLIENTS", icone: "document", court: "Soumission", un: "une réponse à une soumission", plusieurs: "réponses à des soumissions" },
  INSPECTION_REPONSE: { famille: "CLIENTS", icone: "loupe", court: "Inspection", un: "une réponse à une inspection", plusieurs: "réponses à des inspections" },
  TEXTO_RECU: { famille: "CLIENTS", icone: "bulle", court: "Texto", un: "un texto", plusieurs: "textos" },
  PAIEMENT_EN_LIGNE: { famille: "ARGENT", icone: "carte", court: "Paiement", un: "un paiement en ligne", plusieurs: "paiements en ligne" },
  PAIEMENT_INTERAC: { famille: "ARGENT", icone: "echange", court: "Interac", un: "un virement à confirmer", plusieurs: "virements à confirmer" },
  COMPTE_A_PAYER: { famille: "ARGENT", icone: "monnaie", court: "À payer", un: "un compte à payer", plusieurs: "avis de comptes à payer" },
  ABONNEMENTS: { famille: "ARGENT", icone: "echange", court: "Abonnements", un: "un avis des abonnements", plusieurs: "avis des abonnements" },
  PAIE_A_REVOIR: { famille: "EQUIPE", icone: "horloge", court: "Paie à revoir", un: "une paie à revoir", plusieurs: "paies à revoir" },
  DEMANDE_IMMO: { famille: "LOGEMENTS", icone: "maison", court: "Locataire", un: "une demande de locataire", plusieurs: "demandes de locataires" },
  IMMO_CANDIDAT: { famille: "LOGEMENTS", icone: "cle", court: "Location", un: "une demande de location", plusieurs: "demandes de location" },
  IMMO_A_SURVEILLER: { famille: "LOGEMENTS", icone: "immeuble", court: "À surveiller", un: "un avis de l'immobilier", plusieurs: "avis de l'immobilier" },
  DEMANDE_COPRO: { famille: "COPRO", icone: "maison", court: "Copropriétaire", un: "une demande de copropriétaire", plusieurs: "demandes de copropriétaires" },
  COPRO_A_SURVEILLER: { famille: "COPRO", icone: "immeuble", court: "À surveiller", un: "un avis de la copropriété", plusieurs: "avis de la copropriété" },
  MEMO_RAPPEL: { famille: "EQUIPE", icone: "epingle", court: "Mémo", un: "un rappel de mémo", plusieurs: "rappels de mémos" },
  MESSAGE: { famille: "EQUIPE", icone: "courriel", court: "Message", un: "un message", plusieurs: "messages" },
  POINCON_OUBLIE: { famille: "EQUIPE", icone: "horloge", court: "Poinçon", un: "un poinçon oublié", plusieurs: "poinçons oubliés" },
  RAPPEL_CEDULE: { famille: "EQUIPE", icone: "horloge", court: "Rappel", un: "un rappel", plusieurs: "rappels" },
  PARC_INSTALLATIONS: { famille: "PARC", icone: "globe", court: "Installations", un: "une alerte du parc", plusieurs: "alertes du parc" },
};
const AUTRE = { famille: "EQUIPE", icone: "cloche", court: "Avis", un: "un avis", plusieurs: "avis" };

export function visuelAvis(type) {
  const v = VISUELS[type] || AUTRE;
  return { ...v, couleur: FAMILLES[v.famille].couleur, label: TYPES_NOTIFICATIONS[type]?.label || "Avis" };
}

// « 🚨 URGENT — Réparation R-004 demandée par Léa » → le titre sans l'émoji du
// début (l'icône le dit déjà) ni le mot « urgent », mis à part
const EMOJI = /^(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}]\uFE0F?(?:\u200D\p{Extended_Pictographic}\uFE0F?)*\s*)+/u;
export const sansEmoji = (texte) => String(texte || "").replace(EMOJI, "").trim();
export const estUrgent = (n) => /^URGENT\b/.test(sansEmoji(n.titre));
export const titreAvis = (n) => majuscule(sansEmoji(n.titre).replace(/^URGENT\s*[—:-]\s*/, "")) || "Avis";

// Le texte tel quel, sans « ? » ni « $ » seuls au début d'une ligne
export const texteAvis = (n) => String(n.corps || "").trim().replace(/ (?=[?!:;»$%])/g, "\u00a0").replace(/« /g, "«\u00a0");
// Le même en lignes courtes : « Marie Roy · Kia Forte · Freins »
export const lignesAvis = (n) => texteAvis(n).split(/\n| · /).map((l) => l.trim()).filter(Boolean);

// Ce que fait le bouton de l'avis, d'après la page qu'il ouvre ; la première
// adresse qui commence pareil l'emporte
const ACTIONS = [
  ["/bons/", "Ouvrir le bon"],
  ["/textos", "Lire et répondre"],
  ["/secretaire/operations/soumissions", "Voir la soumission"],
  ["/secretaire/calendrier", "Voir le rendez-vous"],
  ["/secretaire/inventaire", "Voir l'inventaire"],
  ["/gerant/comptabilite/comptes-a-payer", "Voir les comptes à payer"],
  ["/gerant/paie", "Voir la paie"],
  ["/mes-taches", "Voir mes tâches"],
  ["/mecanicien", "Ouvrir l'horodateur"],
  ["/immobilier?memo", "Ouvrir le mémo"], ["/immobilier/memos", "Ouvrir le mémo"], ["/copropriete?memo", "Ouvrir le mémo"], ["/copropriete/memos", "Ouvrir le mémo"],
  ["/immobilier/reparations/", "Voir la réparation"],
  ["/immobilier/baux/", "Voir le bail"],
  ["/immobilier/location/", "Voir la demande"],
  ["/immobilier/loyers", "Voir les loyers"],
  ["/immobilier", "Ouvrir l'Immobilier"],
  ["/copropriete/demandes/", "Voir la demande"],
  ["/copropriete/unites/", "Voir l'unité"],
  ["/copropriete/finances", "Voir les comptes à recevoir"],
  ["/copropriete", "Ouvrir la Copropriété"],
  ["/abonnements/factures/", "Voir la facture"],
  ["/abonnements/parc", "Voir le parc"],
  ["/abonnements", "Ouvrir les Abonnements"],
];
export const actionAvis = (url) => (url ? ACTIONS.find(([debut]) => url.startsWith(debut))?.[1] || "Ouvrir" : null);

// À qui va ce genre d'avis, et donc pourquoi on l'a reçu ; roles : les noms des
// rôles cochés (niveau 4), ou null
export function pourquoi(type, roles = null) {
  const t = TYPES_NOTIFICATIONS[type];
  if (!t) return null;
  if (!t.concerne && roles && !roles.length) return "Cet avis ne va à aucun rôle pour l'instant.";
  const morceaux = [];
  if (t.concerne) morceaux.push(minuscule(t.concerne));
  if (t.parRole) morceaux.push(roles ? (roles.length ? `aux rôles cochés : ${roles.join(", ")}` : "") : "aux rôles choisis par l'administrateur");
  return `Cet avis va ${/^(aux|à)/.test(morceaux[0]) ? "" : "à : "}${morceaux.filter(Boolean).join(", et ")}.`;
}

// ---------- Quand ----------

export const heureCourte = (instant) => libelleHeure(Math.floor(heureDecimale(instant) * 60 + 1e-6) / 60);

// Aujourd'hui : l'heure ; hier ; sinon la date courte
export function quandCourt(date, maintenant = new Date()) {
  const cle = cleJourQuebec(date), aujourdhui = cleJourQuebec(maintenant);
  if (cle === aujourdhui) return heureCourte(date);
  return cle === decalerCle(aujourdhui, -1) ? "hier" : dateCourteQuebec(date);
}

// « aujourd'hui à 8 h 12 », « hier à 16 h », « mardi 5 janvier à 9 h »
export function quandLong(date, maintenant = new Date()) {
  return `${minuscule(libelleJour(cleJourQuebec(date), cleJourQuebec(maintenant)))} à ${heureCourte(date)}`;
}

// ---------- L'en-tête ----------

// Les avis à épingler : pas lus, les urgents d'abord, puis les plus récents
export const avisPressants = (avis) => avis.filter((n) => !n.lue)
  .sort((a, b) => estUrgent(b) - estUrgent(a) || new Date(b.creeLe) - new Date(a.creeLe));

// « 5 avis pas encore lus : 2 textos, un bon à facturer et 2 autres. »
// total : tous ceux pas lus, même au-delà de la liste
export function phraseAvis(avis, { total = avis.filter((n) => !n.lue).length, maintenant = new Date() } = {}) {
  if (!avis.length) return "Rien au babillard pour l'instant : ce qui te concerne s'y épinglera tout seul.";
  const nonLus = avisPressants(avis);
  if (!total) return `Tout est lu. Dernier avis ${quandLong(avis[0].creeLe, maintenant)}.`;
  const parType = new Map();
  for (const n of nonLus) parType.set(n.type, (parType.get(n.type) || 0) + 1);
  const groupes = [...parType].sort((a, b) => b[1] - a[1]);
  const montres = groupes.length > 3 ? groupes.slice(0, 2) : groupes;
  const noms = montres.map(([type, n]) => (n === 1 ? visuelAvis(type).un : `${n} ${visuelAvis(type).plusieurs}`));
  const reste = total - montres.reduce((s, [, n]) => s + n, 0);
  if (reste > 0) noms.push(pluriel(reste, "autre"));
  const liste = noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}` : noms[0];
  const urgents = nonLus.filter(estUrgent).length;
  const debut = total === 1 ? `Un avis pas encore lu : ${liste}.` : `${total} avis pas encore lus : ${liste}.`;
  return urgents ? `${debut} ${urgents === 1 ? "Un est urgent" : `${urgents} sont urgents`}.` : debut;
}

// Les sept derniers jours, du plus ancien à aujourd'hui : { cle, total, titre }
export function recusParJour(avis, maintenant = new Date(), jours = 7) {
  const aujourdhui = cleJourQuebec(maintenant);
  const comptes = new Map();
  for (const n of avis) { const cle = cleJourQuebec(n.creeLe); comptes.set(cle, (comptes.get(cle) || 0) + 1); }
  return Array.from({ length: jours }, (_, i) => decalerCle(aujourdhui, i - jours + 1))
    .map((cle) => ({ cle, total: comptes.get(cle) || 0, titre: `${libelleJour(cle, aujourdhui)} : ${comptes.get(cle) || "aucun"}` }));
}

// ---------- Notifications cédulées ----------

const jourDeCle = (cle) => ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"][new Date(`${cle}T12:00:00Z`).getUTCDay()];

// Part-elle ce jour-là ? (même règle que l'envoi, lib/notificationsCedulees.js)
export function cedulePrevue(c, cle) {
  const jour = jourDeCle(cle);
  if (c.frequence === "QUOTIDIEN") return true;
  if (c.frequence === "SEMAINE") return !["sam", "dim"].includes(jour);
  if (c.frequence === "JOURS") return c.jours.includes(jour);
  return c.frequence === "UNE_FOIS" && c.date === cle;
}

export const ceduleEnvoyee = (c) => c.frequence === "UNE_FOIS" && !c.actif && !!c.dernierEnvoi;

// Son prochain départ : { cle, heure }, ou null (en pause, déjà partie)
export function prochainDepart(c, maintenant = new Date()) {
  if (!c.actif) return null;
  const aujourdhui = cleJourQuebec(maintenant), ici = heureDecimale(maintenant);
  if (c.frequence === "UNE_FOIS") return c.date > aujourdhui || (c.date === aujourdhui && enHeures(c.heure) > ici) ? { cle: c.date, heure: c.heure } : null;
  for (let d = 0; d < 8; d++) {
    const cle = decalerCle(aujourdhui, d);
    if (cedulePrevue(c, cle) && (d > 0 || enHeures(c.heure) > ici)) return { cle, heure: c.heure };
  }
  return null;
}

// La prochaine de toutes : { cedulee, cle, heure }, ou null
export function prochaineCedulee(cedulees, maintenant = new Date()) {
  return cedulees.map((cedulee) => ({ cedulee, ...prochainDepart(cedulee, maintenant) })).filter((p) => p.cle)
    .sort((a, b) => `${a.cle} ${a.heure}`.localeCompare(`${b.cle} ${b.heure}`))[0] || null;
}

export const heureCedulee = (c) => libelleHeure(enHeures(c.heure));
// « aujourd'hui à 10 h », « demain à 12 h »
export const texteDepart = (p, maintenant = new Date()) => `${minuscule(libelleJour(p.cle, cleJourQuebec(maintenant)))} à ${heureCedulee(p)}`;

export function frequenceCedulee(c, maintenant = new Date()) {
  if (c.frequence === "JOURS") return Object.keys(JOURS_SEMAINE).filter((j) => c.jours.includes(j)).map((j) => JOURS_SEMAINE[j]).join(", ");
  if (c.frequence === "UNE_FOIS") return `Une seule fois, ${minuscule(libelleJour(c.date, cleJourQuebec(maintenant)))}`;
  return FREQUENCES_CEDULEES[c.frequence];
}

// À qui elle va ; roles : [{ cle, nom }], equipe : [{ id, nom }]
export function destinatairesCedulee(c, { roles, equipe }) {
  if (c.tous) return "Toute l'équipe";
  return [...roles.filter((r) => c.roles.includes(r.cle)), ...equipe.filter((e) => c.employeIds.includes(e.id))].map((x) => x.nom).join(", ") || "Personne (employés retirés)";
}

// Combien partent chaque jour d'ici une semaine, aujourd'hui compris
export function departsDeLaSemaine(cedulees, maintenant = new Date()) {
  const aujourdhui = cleJourQuebec(maintenant);
  return Array.from({ length: 7 }, (_, d) => decalerCle(aujourdhui, d)).map((cle) => {
    const total = cedulees.filter((c) => c.actif && cedulePrevue(c, cle)).length;
    return { cle, total, titre: `${libelleJour(cle, aujourdhui)} : ${total || "aucune"}` };
  });
}

// ---------- Les téléphones ----------

// Nom court d'un appareil d'après ce que le navigateur a envoyé à l'activation
// (navigator.userAgent) : « iPhone, Safari »
export function nomAppareil(ua) {
  if (!ua) return "Appareil inconnu";
  const systeme = /iPhone/.test(ua) ? "iPhone" : /iPad/.test(ua) ? "iPad" : /Android/.test(ua) ? "Android"
    : /Windows/.test(ua) ? "Windows" : /Macintosh|Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Appareil";
  const navigateur = /EdgA?\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox|FxiOS/.test(ua) ? "Firefox"
    : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : null;
  return navigateur ? `${systeme}, ${navigateur}` : systeme;
}
export const estTelephone = (ua) => /iPhone|iPad|Android/.test(ua || "");

export const COULEURS = { BLEU, VIOLET, VERT, AMBRE, ROUGE, GRIS };
