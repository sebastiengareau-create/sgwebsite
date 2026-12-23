// Parc des installations (installation kontrolshop, module Abonnements) :
// calculs purs, sans base ni réseau — partagés par le serveur
// (lib/parcInstallations.js, lib/sante.js) et les écrans
// (app/abonnements/parc), vérifiés par npm run test:abonnements.
//
// Chaque installation d'un client répond à /api/sante (lib/sante.js) : en
// ligne ou non, et, avec son jeton (variable JETON_SANTE de son projet
// Railway), la version qui roule, sa base de données, sa dernière
// sauvegarde, ses utilisateurs, ses modules et ses plantages. kontrolshop compare ensuite
// la version qui roule à main sur GitHub : modifications en attente.

// Modules de l'Administrateur → Modules, avec leur état quand rien n'est
// inscrit dans la base (defaut) — le même que app/gerant/administrateur.
// section : retirée du profil (sectionsRetirees), le module n'est pas offert.
export const MODULES_PARC = [
  { code: "calendrier", label: "Calendrier", defaut: true, section: "calendrier" },
  { code: "comptabilite", label: "Comptabilité", defaut: true },
  { code: "paie", label: "Paie", defaut: false },
  { code: "inspection", label: "Inspection numérique", defaut: true, section: "operations" },
  { code: "paiement_en_ligne", label: "Paiement en ligne", defaut: false },
  { code: "textos", label: "Textos automatiques", defaut: false },
  { code: "portail_client", label: "Portail client", defaut: true, section: "clients" },
  { code: "pneus", label: "Entreposage de pneus", defaut: false, section: "pneus" },
  { code: "productivite", label: "Productivité", defaut: true, section: "operations" },
  { code: "quarts", label: "Pointage de quart", defaut: false },
  { code: "notifications", label: "Notifications", defaut: true },
  { code: "double_verification", label: "Double vérification", defaut: false },
  { code: "documents", label: "Documents", defaut: false },
  { code: "jobs_deplacement", label: "Jobs en déplacement", defaut: false, section: "jobs-deplacement" },
  { code: "elevage", label: "Élevage", defaut: false },
  { code: "elevage_comptabilite", label: "Élevage relié à la comptabilité", defaut: false },
  { code: "copropriete", label: "Copropriété", defaut: false },
  { code: "copropriete_comptabilite", label: "Copropriété reliée à la comptabilité", defaut: false },
  { code: "immobilier", label: "Immobilier", defaut: false },
  { code: "immobilier_comptabilite", label: "Immobilier relié à la comptabilité", defaut: false },
  { code: "abonnements", label: "Abonnements", defaut: false },
  { code: "abonnements_comptabilite", label: "Abonnements reliés à la comptabilité", defaut: false },
];

// Modules actifs d'une installation, d'après ses réglages ({ module_paie:
// "actif", … }) et les sections retirées de son profil
export function modulesActifs(parametres = {}, sectionsRetirees = []) {
  return MODULES_PARC.filter((m) => {
    if (m.section && sectionsRetirees.includes(m.section)) return false;
    const v = parametres[`module_${m.code}`];
    return m.defaut ? v !== "inactif" : v === "actif";
  }).map((m) => m.code);
}

export const libelleModule = (code) => MODULES_PARC.find((m) => m.code === code)?.label || code;

// Fréquence de vérification d'une installation : une démo en veille
// (Serverless) qu'on interroge chaque heure ne dort presque plus
export const SURVEILLANCES = [
  { code: "HEURE", label: "Chaque heure" },
  { code: "JOUR", label: "Une fois par jour (démo en veille)" },
  { code: "MANUELLE", label: "À la demande seulement" },
];
const HEURE_MS = 3600000;

// Installation à vérifier maintenant (planificateur, chaque heure) ?
export function aVerifier(inst, maintenant = new Date()) {
  if (!adresseSante(inst)) return false;
  const surveillance = inst.surveillance || "HEURE";
  if (surveillance === "MANUELLE") return false;
  const le = inst.sante?.le ? Date.parse(inst.sante.le) : 0;
  const ecart = maintenant.getTime() - le;
  // Un peu moins que l'intervalle : la vérification de l'heure suivante ne
  // doit pas sauter une installation vérifiée à quelques secondes près
  return surveillance === "JOUR" ? ecart >= 23 * HEURE_MS : ecart >= 50 * 60000;
}

// Adresse interrogée : la première adresse Railway inscrite (https://…),
// sans la barre finale ; null si aucune adresse web
export function adresseSante(inst) {
  for (const a of [inst?.adresseRailway, inst?.adresseRailway2]) {
    const v = String(a || "").trim();
    if (/^https?:\/\/[^\s/]+/i.test(v)) return v.replace(/\/+$/, "");
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(v)) return `https://${v.replace(/\/+$/, "")}`;
  }
  return null;
}

// Branche Git suivie : celle inscrite sur la fiche, sinon celle que
// l'installation dit rouler (RAILWAY_GIT_BRANCH)
export const brancheDe = (inst) => String(inst?.branche || "").trim() || inst?.sante?.details?.version?.branche || null;

// Nom de branche accepté (client/vr-premium, main…)
export const brancheValide = (b) => /^[A-Za-z0-9._/-]{1,100}$/.test(b) && !b.includes("..") && !b.startsWith("/") && !b.endsWith("/");

// « il y a 3 h », « il y a 2 jours »
export function ilYa(iso, maintenant = new Date()) {
  if (!iso) return "";
  const min = Math.max(0, Math.round((maintenant.getTime() - Date.parse(iso)) / 60000));
  if (min < 2) return "à l'instant";
  if (min < 60) return `il y a ${min} min`;
  const h = Math.round(min / 60);
  if (h < 36) return `il y a ${h} h`;
  const j = Math.round(h / 24);
  return `il y a ${j} jour${j > 1 ? "s" : ""}`;
}

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// Une panne doit durer au moins deux vérifications (près d'une heure) avant
// d'être signalée : une démo qui se réveille de sa veille, ou un
// redéploiement de quelques minutes, ne donnent pas d'alerte
export const MINUTES_PANNE = 50;

// État de la connexion : HORS_LIGNE (injoignable), INATTENDU (répond, mais
// pas à /api/sante), BASE (en ligne, base de données injoignable),
// SANS_JETON (en ligne, détails à configurer),
// EN_LIGNE, INCONNU (jamais vérifiée), A_CONFIGURER (sans adresse)
export function etatConnexion(inst, maintenant = new Date()) {
  if (!adresseSante(inst)) return { code: "A_CONFIGURER", label: "Adresse web à inscrire", niveau: "neutre" };
  const s = inst.sante;
  if (!s?.le) return { code: "INCONNU", label: "Pas encore vérifiée", niveau: "neutre" };
  if (!s.joint) {
    const depuis = inst.horsLigneDepuis ? new Date(inst.horsLigneDepuis).toISOString() : s.le;
    const confirme = maintenant.getTime() - Date.parse(depuis) >= MINUTES_PANNE * 60000;
    return { code: "HORS_LIGNE", label: `Hors ligne${confirme ? ` depuis ${ilYa(depuis, maintenant).replace("il y a ", "")}` : " (à confirmer)"}`, niveau: confirme ? "danger" : "attention", confirme, detail: s.erreur || null };
  }
  if (s.inattendu) return { code: "INATTENDU", label: "Répond, mais pas à /api/sante : version d'avant le parc (à mettre à jour) ou adresse à vérifier", niveau: "attention" };
  if (s.base === false) return { code: "BASE", label: "En ligne, mais sa base de données ne répond pas", niveau: "danger", confirme: true };
  if (!s.details) {
    const absent = s.jeton === "absent";
    return {
      code: "SANS_JETON", niveau: "attention",
      label: absent ? "En ligne — JETON_SANTE à ajouter dans son projet Railway" : s.jetonEnvoye ? "En ligne — jeton refusé (pas le même que dans Railway)" : "En ligne — jeton de santé à générer sur la fiche",
    };
  }
  return { code: "EN_LIGNE", label: "En ligne", niveau: "ok" };
}

// Version : A_JOUR, EN_RETARD (N modifications de main pas encore
// appliquées), DEPLOIEMENT (sa branche a avancé, mais c'est encore
// l'ancienne version qui roule), INCONNUE
export function etatVersion(inst, maintenant = new Date()) {
  const commit = inst?.sante?.details?.version?.commit || null;
  const g = inst?.sante?.github || null;
  const branche = brancheDe(inst);
  if (!g || g.erreur || (!commit && !g.branche?.sha)) {
    return { code: "INCONNUE", label: commit ? `Version ${commit.slice(0, 7)}` : "Version inconnue", niveau: "neutre", commit, branche, enAttente: null, modifications: [], erreur: g?.erreur || null };
  }
  const enAttente = Number.isInteger(g.enAttente) ? g.enAttente : null;
  const modifications = Array.isArray(g.modifications) ? g.modifications : [];
  const base = { commit, branche, enAttente, modifications, mainDate: g.main?.date || null };
  if (commit && g.branche?.sha && g.branche.sha !== commit) {
    const depuis = g.branche.ecartDepuis || null;
    const long = depuis && maintenant.getTime() - Date.parse(depuis) >= MINUTES_PANNE * 60000;
    return {
      ...base, code: "DEPLOIEMENT", niveau: long ? "danger" : "attention", bloque: Boolean(long),
      label: long ? `Déploiement en échec ? ${branche || "Sa branche"} a avancé ${ilYa(depuis, maintenant)}, l'ancienne version roule encore` : "Déploiement en cours : sa branche a avancé",
    };
  }
  if (enAttente === 0) return { ...base, code: "A_JOUR", label: "À jour", niveau: "ok" };
  if (enAttente > 0) return { ...base, code: "EN_RETARD", label: `${pluriel(enAttente, "modification", "modifications")} en attente`, niveau: "info" };
  return { ...base, code: "INCONNUE", label: "Version inconnue", niveau: "neutre" };
}

// Sauvegarde automatique quotidienne (Administrateur → Sauvegarde) :
// INACTIVE (aucun courriel inscrit), JAMAIS, ECHEC, EN_RETARD (plus de 48 h),
// OK ; null sans les détails de l'installation
export const HEURES_SAUVEGARDE = 48;
export function etatSauvegarde(inst, maintenant = new Date()) {
  const s = inst?.sante?.details?.sauvegarde;
  if (!s) return null;
  if (!s.active) return { code: "INACTIVE", label: "Sauvegarde automatique pas configurée", niveau: "attention" };
  if (!s.le) return { code: "JAMAIS", label: "Aucune sauvegarde encore", niveau: "attention" };
  if (s.ok === false) return { code: "ECHEC", label: `Sauvegarde en échec ${ilYa(s.le, maintenant)}${s.message ? ` : ${String(s.message).slice(0, 140)}` : ""}`, niveau: "danger" };
  if (maintenant.getTime() - Date.parse(s.le) > HEURES_SAUVEGARDE * HEURE_MS) return { code: "EN_RETARD", label: `Dernière sauvegarde ${ilYa(s.le, maintenant)}`, niveau: "danger" };
  return { code: "OK", label: `Sauvegardée ${ilYa(s.le, maintenant)}`, niveau: "ok" };
}

// Migrations de la base : ECHEC (une migration a planté au démarrage),
// EN_ATTENTE (pas encore appliquées), OK ; null sans les détails
export function etatMigrations(inst) {
  const m = inst?.sante?.details?.base?.migrations;
  if (!m) return null;
  if (m.echouees > 0) return { code: "ECHEC", label: `Migration en échec : ${m.derniereEchouee || "voir les journaux Railway"}`, niveau: "danger" };
  if (m.enAttente > 0) return { code: "EN_ATTENTE", label: `${pluriel(m.enAttente, "migration", "migrations")} pas encore appliquée${m.enAttente > 1 ? "s" : ""}`, niveau: "attention" };
  return { code: "OK", label: `Base à jour (${pluriel(m.appliquees || 0, "migration", "migrations")})`, niveau: "ok" };
}

// Plantages de la version qui roule (lib/plantages.js) : RECENTS (depuis 48 h),
// ANCIENS (7 derniers jours), AUCUN ; null sans les détails de
// l'installation, ou d'une version d'avant ce suivi
export const HEURES_PLANTAGE = 48;
const plantageRecent = (p, maintenant) => maintenant.getTime() - Date.parse(p.dernierLe) <= HEURES_PLANTAGE * HEURE_MS;
export function etatPlantages(inst, maintenant = new Date()) {
  const liste = inst?.sante?.details?.plantages;
  if (!Array.isArray(liste)) return null;
  if (!liste.length) return { code: "AUCUN", label: "Aucun plantage", niveau: "ok", liste };
  const nb = liste.reduce((t, p) => t + p.nb, 0);
  const dernier = liste.map((p) => p.dernierLe).sort().at(-1);
  const recent = liste.some((p) => plantageRecent(p, maintenant));
  return { code: recent ? "RECENTS" : "ANCIENS", label: `${pluriel(nb, "plantage", "plantages")}, le dernier ${ilYa(dernier, maintenant)}`, niveau: recent ? "danger" : "attention", liste };
}

// Ce qui demande une action, pour la liste « À faire », la carte de
// l'installation et la cloche (cloche : true — une seule fois par
// situation). cle : stable tant que la situation dure.
export function alertesInstallation(inst, maintenant = new Date()) {
  const nom = inst.nom || inst.client?.nom || "Installation";
  const id = inst.clientId || inst.id;
  const a = [];
  const c = etatConnexion(inst, maintenant);
  if (c.code === "HORS_LIGNE" && c.confirme) a.push({ cle: `${id}:hors-ligne`, niveau: "danger", cloche: true, texte: `${nom} : ${c.label.toLowerCase()}` });
  if (c.code === "BASE") a.push({ cle: `${id}:base`, niveau: "danger", cloche: true, texte: `${nom} : sa base de données ne répond pas` });
  if (c.code === "SANS_JETON") a.push({ cle: `${id}:jeton`, niveau: "attention", cloche: false, texte: `${nom} : ${c.label.replace(/^En ligne — /, "")}` });
  if (c.code === "INATTENDU") a.push({ cle: `${id}:inattendu`, niveau: "attention", cloche: false, texte: `${nom} : répond, mais pas à /api/sante (mise à jour à appliquer, ou adresse à vérifier)` });
  const m = etatMigrations(inst);
  if (m?.code === "ECHEC") a.push({ cle: `${id}:migration`, niveau: "danger", cloche: true, texte: `${nom} : ${m.label.toLowerCase()}` });
  const s = etatSauvegarde(inst, maintenant);
  if (s && (s.code === "ECHEC" || s.code === "EN_RETARD")) a.push({ cle: `${id}:sauvegarde`, niveau: "danger", cloche: true, texte: `${nom} : ${s.label.charAt(0).toLowerCase()}${s.label.slice(1)}` });
  if (s && (s.code === "INACTIVE" || s.code === "JAMAIS")) a.push({ cle: `${id}:sauvegarde-config`, niveau: "attention", cloche: false, texte: `${nom} : ${s.label.charAt(0).toLowerCase()}${s.label.slice(1)}` });
  const v = etatVersion(inst, maintenant);
  if (v.code === "DEPLOIEMENT" && v.bloque) a.push({ cle: `${id}:deploiement`, niveau: "danger", cloche: true, texte: `${nom} : ${v.label.charAt(0).toLowerCase()}${v.label.slice(1)}` });
  // Un par sorte de plantage, les 5 premiers. Notre propre installation
  // (locale) s'avise elle-même tout de suite (lib/plantages.js)
  for (const p of (etatPlantages(inst, maintenant)?.liste || []).filter((x) => plantageRecent(x, maintenant)).slice(0, 5)) {
    a.push({ cle: `${id}:plantage:${p.empreinte}`, niveau: "danger", cloche: !inst.locale, texte: `${nom} : la page ${p.page} plante (${p.nb} fois, ${ilYa(p.dernierLe, maintenant)})` });
  }
  return a;
}

// Avis à envoyer dans la cloche : les alertes de cloche pas encore
// signalées, et les pannes réglées depuis (« de retour en ligne »).
// signalees : { [cle]: iso } déjà envoyées. Retourne aussi les clés à
// garder : une situation réglée puis revenue est signalée de nouveau.
export function avisDuParc(alertes, signalees = {}, maintenant = new Date()) {
  const actuelles = alertes.filter((x) => x.cloche);
  const nouvelles = actuelles.filter((x) => !signalees[x.cle]);
  const cles = new Set(actuelles.map((x) => x.cle));
  const reglees = Object.keys(signalees).filter((k) => !cles.has(k) && /:(hors-ligne|base)$/.test(k));
  const garder = Object.fromEntries(actuelles.map((x) => [x.cle, signalees[x.cle] || maintenant.toISOString()]));
  return { nouvelles, reglees, garder };
}

// Ordre des cartes : les problèmes d'abord, puis les versions en retard
const RANG = { danger: 0, attention: 1, info: 2, neutre: 3, ok: 4 };
export function niveauInstallation(inst, maintenant = new Date()) {
  const niveaux = [etatConnexion(inst, maintenant).niveau, etatVersion(inst, maintenant).niveau, etatSauvegarde(inst, maintenant)?.niveau, etatMigrations(inst)?.niveau, etatPlantages(inst, maintenant)?.niveau].filter(Boolean);
  return niveaux.sort((x, y) => RANG[x] - RANG[y])[0] || "neutre";
}
export function trierParc(installations, maintenant = new Date()) {
  return [...installations].sort((x, y) => RANG[niveauInstallation(x, maintenant)] - RANG[niveauInstallation(y, maintenant)] || String(x.nom || x.client?.nom || "").localeCompare(String(y.nom || y.client?.nom || ""), "fr"));
}

// Chiffres du parc, en tête de la page et au tableau de bord
export function resumeParc(installations, maintenant = new Date()) {
  const r = { total: installations.length, enLigne: 0, horsLigne: 0, aJour: 0, enRetard: 0, modifications: 0, sauvegardes: 0, aConfigurer: 0, alertes: 0 };
  for (const inst of installations) {
    const c = etatConnexion(inst, maintenant);
    if (["EN_LIGNE", "SANS_JETON", "BASE", "INATTENDU"].includes(c.code)) r.enLigne++;
    if (c.code === "HORS_LIGNE") r.horsLigne++;
    if (["A_CONFIGURER", "INCONNU", "SANS_JETON", "INATTENDU"].includes(c.code)) r.aConfigurer++;
    const v = etatVersion(inst, maintenant);
    if (v.code === "A_JOUR") r.aJour++;
    if (v.code === "EN_RETARD" || v.code === "DEPLOIEMENT") { r.enRetard++; r.modifications = Math.max(r.modifications, v.enAttente || 0); }
    const s = etatSauvegarde(inst, maintenant);
    if (s && ["ECHEC", "EN_RETARD"].includes(s.code)) r.sauvegardes++;
    r.alertes += alertesInstallation(inst, maintenant).filter((x) => x.niveau === "danger").length;
  }
  return r;
}

// Phrase en tête de la page du parc
export function phraseParc(r) {
  if (!r.total) return "Aucune installation inscrite : ajoute l'adresse web de chaque client dans sa fiche (section Installation).";
  const morceaux = [`${pluriel(r.total, "installation", "installations")}`];
  morceaux.push(r.horsLigne ? `${r.enLigne} en ligne, ${r.horsLigne} hors ligne` : `${r.enLigne === r.total ? "toutes" : r.enLigne} en ligne`);
  if (r.aJour || r.enRetard) morceaux.push(r.enRetard ? `${r.aJour} à jour, ${r.enRetard} en retard` : "toutes à jour");
  return morceaux.join(" · ") + ".";
}

// Résultat d'une réponse de /api/sante (statut HTTP et corps JSON déjà lus,
// ou l'erreur réseau) → ce qui est gardé sur l'installation
export function lireReponseSante({ statut = null, corps = null, erreur = null, jetonEnvoye = false, le = new Date().toISOString() }) {
  if (erreur || !statut) return { le, joint: false, erreur: String(erreur || "Pas de réponse").slice(0, 200), jetonEnvoye };
  const json = corps && typeof corps === "object" ? corps : null;
  if (!json || json.logiciel !== "kontrolshop") {
    // Erreur du serveur (Railway : appli arrêtée ou plantée) : hors ligne.
    // Autre réponse (page introuvable) : elle répond, mais pas à /api/sante —
    // une version d'avant le parc, ou une adresse qui n'est pas la sienne
    if (statut >= 500) return { le, joint: false, statut, erreur: `Erreur du serveur (HTTP ${statut})`, jetonEnvoye };
    return { le, joint: true, inattendu: true, statut, erreur: `HTTP ${statut} sans réponse de santé`, jetonEnvoye };
  }
  return {
    le, joint: true, statut, jetonEnvoye,
    base: json.base?.ok !== false,
    jeton: json.jeton || null,
    details: json.details && typeof json.details === "object" ? json.details : null,
  };
}
