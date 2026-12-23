// Démarre le vérificateur de sauvegarde automatique une seule fois, au
// démarrage du serveur — voir lib/planificateurSauvegarde.js.
async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    // Sans SESSION_SECRET, les sessions sont signées avec une valeur connue
    // de quiconque lit le code : n'importe qui pourrait se fabriquer un accès.
    if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
      console.error("⚠️  SESSION_SECRET n'est pas défini : les sessions ne sont pas protégées. Ajoute cette variable dans Railway (voir GUIDE-NOUVEAU-CLIENT.md).");
    }
    // Démos des déclinaisons : modules et accès de départ du profil
    // (reglagesDemarrage, lib/client.js), si la base ne les a pas encore
    const { appliquerReglagesDemarrage } = require("./lib/reglagesDemarrage");
    await appliquerReglagesDemarrage();
    const { demarrerPlanificateurSauvegarde } = require("./lib/planificateurSauvegarde");
    demarrerPlanificateurSauvegarde();
  }
}

// Page ou route d'API qui plante : notée sans donnée personnelle, lue par le
// parc des installations de kontrolshop (lib/plantages.js). Sans attendre
// l'écriture : la page d'erreur ne doit pas tarder.
async function onRequestError(erreur, requete, contexte) {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  try {
    const { noterErreurServeur } = await import("./lib/plantages");
    noterErreurServeur(erreur, contexte);
  } catch (e) {
    console.error("Plantage non noté :", e?.message || e);
  }
}

module.exports = { register, onRequestError };
