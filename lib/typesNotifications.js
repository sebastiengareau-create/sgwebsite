// Raisons pour lesquelles un employé reçoit une notification — sans
// dépendance au serveur, donc utilisables aussi dans le navigateur (page
// Notifications). L'envoi lui-même : voir lib/notifications.js.
//
// Chaque avis va :
//  - aux personnes concernées (concerne) — l'employé à qui le bon est
//    envoyé, ceux qui ont travaillé sur le bon… ;
//  - et/ou aux rôles choisis (parRole) dans Notifications → « Qui reçoit
//    quoi », par le niveau 4 seulement — rolesDefaut tant que rien n'y est
//    changé.
// Le niveau 4 peut aussi couper un type pour lui-même, sauf s'il est
// obligatoire ; les autres reçoivent tout ce qui leur est destiné, sans voir
// ces choix.
//
// offertSi : quand ce type d'avis a un sens dans l'installation — sections
// présentes (pas dans sectionsRetirees du profil), modules actifs et, au
// besoin, un réglage du profil (profil : « parcInstallations »). Une liste
// de conditions : offert dès que l'une d'elles l'est. Sans lui, toujours
// offert (message du gérant, notifications cédulées). La page
// Notifications ne montre que les types offerts : l'Immobilier n'y voit pas
// les bons, soumissions et pièces du garage (typesOfferts).

const TYPES_NOTIFICATIONS = {
  BON_ENVOYE: {
    icone: "🚐",
    label: "Bon qui m'est envoyé",
    description: "Un bon t'est envoyé (Jobs en déplacement).",
    concerne: "L'employé à qui le bon est envoyé",
    obligatoire: true,
    offertSi: { sections: ["jobs-deplacement"], modules: { module_jobs_deplacement: "actif" } },
  },
  BON_MODIFIE: {
    icone: "🔧",
    label: "Tâche ajoutée à un bon",
    description: "Une tâche est ajoutée à un bon sur lequel tu as travaillé ou qui t'est envoyé.",
    concerne: "Les employés qui ont du temps sur le bon ou à qui il est envoyé",
    offertSi: { sections: ["operations"] },
  },
  PIECES_RECUES: {
    icone: "📦",
    label: "Pièces reçues pour un bon",
    description: "Une commande de pièces est reçue avec des pièces qu'un bon attendait.",
    concerne: "Les employés qui ont du temps sur le bon ou à qui il est envoyé",
    parRole: true,
    rolesDefaut: [],
    offertSi: { sections: ["operations", "inventaire"] },
  },
  BON_TERMINE: {
    icone: "✅",
    label: "Job terminée — bon à facturer",
    description: "Un employé marque terminé un bon qui lui a été envoyé.",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { sections: ["jobs-deplacement"], modules: { module_jobs_deplacement: "actif" } },
  },
  RENDEZVOUS_WEB: {
    icone: "📅",
    label: "Rendez-vous pris en ligne",
    description: "Un client réserve un rendez-vous sur le site, ou l'annule.",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { sections: ["calendrier"], modules: { module_calendrier: "!inactif" } },
  },
  SOUMISSION_REPONSE: {
    icone: "✍️",
    label: "Soumission approuvée ou refusée en ligne",
    description: "Un client approuve (et signe) ou refuse sa soumission depuis le lien reçu.",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { sections: ["operations"] },
  },
  INSPECTION_REPONSE: {
    icone: "🔎",
    label: "Rapport d'inspection approuvé ou refusé en ligne",
    description: "Un client approuve (et signe) des travaux recommandés de son rapport d'inspection, ou répond « pas maintenant ».",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { sections: ["operations"], modules: { module_inspection: "!inactif" } },
  },
  PAIEMENT_EN_LIGNE: {
    icone: "💳",
    label: "Paiement en ligne reçu",
    description: "Un client paie une facture ou verse un dépôt en ligne (Stripe), ou un copropriétaire paie ses charges communes depuis son portail — ou un paiement reçu doit être traité à la main.",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { modules: { module_paiement_en_ligne: "actif" } },
  },
  TEXTO_RECU: {
    icone: "💬",
    label: "Texto reçu d'un client",
    description: "Un client répond par texto (module Textos automatiques) ; la conversation s'ouvre dans la page Textos.",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    // Clients du garage, ou réponses aux textos de facture des Abonnements
    offertSi: [
      { sections: ["clients"], modules: { module_textos: "actif" } },
      { sections: ["abonnements"], modules: { module_textos: "actif", module_abonnements: "actif" } },
    ],
  },
  STOCK_BAS: {
    icone: "📉",
    label: "Pièces sous le seuil",
    description: "Une pièce tombe à son seuil minimum ou sous lui, sans rien en commande pour la remonter.",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { sections: ["inventaire"] },
  },
  COMPTE_A_PAYER: {
    icone: "💵",
    label: "Compte à payer bientôt dû",
    description: "Une facture fournisseur impayée arrive à échéance dans 3 jours ou moins.",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { modules: { module_comptabilite: "!inactif" } },
  },
  PAIE_A_REVOIR: {
    icone: "🕒",
    label: "Heures changées après la paie",
    description: "Une feuille de temps est corrigée après une paie déjà faite : la paie de cette personne ne correspond plus à ses heures.",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { sections: ["paie", "employes"], modules: { module_paie: "actif", module_quarts: "actif" } },
  },
  DEMANDE_COPRO: {
    icone: "🏢",
    label: "Demande d'un copropriétaire",
    description: "Un copropriétaire fait une demande de réparation ou signale un problème depuis son portail (module Copropriété).",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { modules: { module_copropriete: "actif" } },
  },
  DEMANDE_IMMO: {
    icone: "🏘️",
    label: "Demande d'un locataire",
    description: "Un locataire fait une demande de réparation ou répond à un avis de modification du bail depuis son portail (module Immobilier).",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { modules: { module_immobilier: "actif" } },
  },
  IMMO_CANDIDAT: {
    icone: "📌",
    label: "Demande de location",
    description: "Un candidat envoie une demande depuis l'annonce d'un logement à louer (module Immobilier, À louer).",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { modules: { module_immobilier: "actif" } },
  },
  ABONNEMENTS: {
    icone: "🔁",
    label: "Abonnements : factures et ententes",
    description: "Module Abonnements : factures émises toutes seules et envoyées, facture en retard (une fois par facture), rappel envoyé au client, lettre d'entente signée ou refusée en ligne.",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { modules: { module_abonnements: "actif" } },
  },
  PARC_INSTALLATIONS: {
    icone: "🛰️",
    label: "Parc des installations",
    description: "Installation de kontrolshop (Abonnements → Parc) : l'appli d'un client hors ligne depuis près d'une heure, sa base de données qui ne répond pas, une migration en échec, une sauvegarde automatique en échec ou en retard, un déploiement resté bloqué, une page qui plante — une fois par situation — et le retour en ligne.",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { modules: { module_abonnements: "actif" }, profil: "parcInstallations" },
  },
  IMMO_A_SURVEILLER: {
    icone: "🏘️",
    label: "Immobilier : baux et loyers à surveiller",
    description: "Une fois par jour au plus (module Immobilier, Automatisations) : période d'avis de modification qui s'ouvre ou finit bientôt, avis sans réponse, refus à porter au TAL, bail échu ou à renouveler, loyer en retard de plus de trois semaines, entretien préventif en retard ou à venir, assurance ou contrat qui expire — et ce que les automatisations ont fait (loyers inscrits, rappels envoyés).",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { modules: { module_immobilier: "actif" } },
  },
  COPRO_A_SURVEILLER: {
    icone: "🏢",
    label: "Copropriété : cotisations et entretien à surveiller",
    description: "Une fois par jour au plus (module Copropriété, Automatisations) : unité en retard de plus d'un mois, budget à adopter pour le mois, entretien préventif ou inspection en retard ou dans 14 jours — et ce que les automatisations ont fait (cotisations générées, avis de retard envoyés).",
    parRole: true,
    rolesDefaut: ["GERANT", "NIVEAU4"],
    offertSi: { modules: { module_copropriete: "actif" } },
  },
  PAIEMENT_INTERAC: {
    icone: "💸",
    label: "Virement Interac à confirmer",
    description: "Un copropriétaire, un locataire ou un client des Abonnements déclare avoir envoyé un virement Interac : à confirmer quand l'argent est déposé (Copropriété → Comptes à recevoir, Immobilier → Loyers, fiche de la facture des Abonnements).",
    parRole: true,
    rolesDefaut: ["SECRETAIRE", "GERANT", "NIVEAU4"],
    offertSi: { unModuleParmi: { module_immobilier: "actif", module_copropriete: "actif", module_abonnements: "actif" } },
  },
  MEMO_RAPPEL: {
    icone: "📌",
    label: "Rappel d'un mémo (Immobilier, Copropriété)",
    description: "Le jour du rappel d'un mémo interne : rappeler un locataire ou un copropriétaire, vérifier une entente, faire un suivi.",
    concerne: "L'administrateur responsable du rappel (sinon l'auteur du mémo)",
    obligatoire: true,
    offertSi: { unModuleParmi: { module_immobilier: "actif", module_copropriete: "actif" } },
  },
  MESSAGE: {
    icone: "📣",
    label: "Message du gérant",
    description: "Un message envoyé à la main par un gérant.",
    concerne: "Les employés choisis à l'envoi",
    obligatoire: true,
  },
  POINCON_OUBLIE: {
    icone: "⏱️",
    label: "Poinçon oublié",
    description: "Une heure après la fermeture, l'employé encore poinçonné reçoit un rappel d'arrêter son poinçon.",
    concerne: "L'employé encore poinçonné",
    obligatoire: true,
    offertSi: { sections: ["horodateur"] },
  },
  RAPPEL_CEDULE: {
    icone: "⏰",
    label: "Notification cédulée",
    description: "Un rappel envoyé tout seul à l'heure choisie (ex. début et fin du break ou du dîner).",
    concerne: "Les employés choisis dans la notification cédulée",
    obligatoire: true,
  },
};

// Valeur attendue d'un module : "actif" (inactif par défaut) ou "!inactif"
// (actif par défaut, tant qu'on ne l'a pas mis à « inactif »)
function moduleConforme(modules, cle, attendu) {
  const v = modules[cle];
  return attendu === "!inactif" ? v !== "inactif" : v === attendu;
}

// Le type est-il offert ? sectionPresente(cle) : la section n'est pas
// retirée de l'installation ; modules : { module_x: "actif" | "inactif" | … }
function typeOffert(type, contexte) {
  if (!TYPES_NOTIFICATIONS[type]) return false;
  const c = TYPES_NOTIFICATIONS[type].offertSi;
  if (!c) return true;
  return (Array.isArray(c) ? c : [c]).some((condition) => conditionRemplie(condition, contexte));
}

function conditionRemplie(c, { sectionPresente, modules }) {
  if ((c.sections || []).some((s) => !sectionPresente(s))) return false;
  if (Object.entries(c.modules || {}).some(([cle, v]) => !moduleConforme(modules, cle, v))) return false;
  if (c.unModuleParmi && !Object.entries(c.unModuleParmi).some(([cle, v]) => moduleConforme(modules, cle, v))) return false;
  // Réglage du profil requis (ex. parcInstallations : kontrolshop seulement)
  if (c.profil && !require("./client").CLIENT[c.profil]) return false;
  return true;
}

// Clés des types offerts dans cette installation, dans l'ordre de la liste
function typesOfferts(contexte) {
  return Object.keys(TYPES_NOTIFICATIONS).filter((t) => typeOffert(t, contexte));
}

// Modules dont dépend au moins un type : les réglages à lire pour typesOfferts
function modulesDesTypes() {
  const conditions = Object.values(TYPES_NOTIFICATIONS).flatMap((t) => t.offertSi || []);
  return [...new Set(conditions.flatMap((c) => Object.keys({ ...c.modules, ...c.unModuleParmi })))];
}

// Notifications cédulées (voir lib/notificationsCedulees.js)
const FREQUENCES_CEDULEES = {
  QUOTIDIEN: "Chaque jour",
  SEMAINE: "Du lundi au vendredi",
  JOURS: "Jours choisis",
  UNE_FOIS: "Une seule fois",
};
const JOURS_SEMAINE = { lun: "Lun", mar: "Mar", mer: "Mer", jeu: "Jeu", ven: "Ven", sam: "Sam", dim: "Dim" };

module.exports = { TYPES_NOTIFICATIONS, FREQUENCES_CEDULEES, JOURS_SEMAINE, typeOffert, typesOfferts, modulesDesTypes };
