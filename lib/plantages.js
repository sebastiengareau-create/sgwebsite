// Plantages de l'installation, notés dans sa base (réglage
// journal_plantages) : erreurs du serveur (onRequestError, instrumentation.js)
// et pages plantées dans le navigateur (app/error.js, /api/plantages).
// Lus par le parc des installations de kontrolshop avec sa santé
// (lib/sante.js) ; sans donnée personnelle (lib/plantagesCalculs.js).
// Ne lance jamais d'erreur : noter un plantage ne doit pas en causer un autre.

import { prisma } from "./prisma";
import { CLIENT } from "./client";
import { aIgnorer, ajouterPlantage, empreintePlantage, nettoyerMessage, pageDeLaRoute, plantagesRecents } from "./plantagesCalculs";

const CLE = "journal_plantages";
const INTERVALLE_ECRITURE_MS = 60 * 1000;
const commitEnLigne = () => process.env.RAILWAY_GIT_COMMIT_SHA || null;

async function lireJournal() {
  const p = await prisma.parametre.findUnique({ where: { cle: CLE } });
  try {
    return p ? JSON.parse(p.valeur) : [];
  } catch {
    return [];
  }
}

// Une page qui plante en boucle n'écrit qu'une fois par minute : les
// suivants sont comptés en mémoire, puis ajoutés à la prochaine écriture
const attente = new Map(); // empreinte → { nb, ecritLe }
let file = Promise.resolve(); // une écriture à la fois

async function ecrire(plantage, nb) {
  const { journal, nouveau } = ajouterPlantage(await lireJournal(), plantage, { commit: commitEnLigne(), nb });
  const valeur = JSON.stringify(journal);
  await prisma.parametre.upsert({ where: { cle: CLE }, update: { valeur }, create: { cle: CLE, valeur } });
  // Notre propre installation : avisée tout de suite (celles des clients le
  // sont par le parc, à sa prochaine vérification)
  if (nouveau && CLIENT.parcInstallations) {
    const { notifier } = await import("./notifications");
    await notifier("PARC_INSTALLATIONS", {
      titre: "Un plantage dans cette appli",
      corps: `${plantage.page} — ${plantage.type}${plantage.message ? ` : ${plantage.message}` : ""}`,
      url: "/abonnements/parc", tag: "plantage",
    });
  }
}

function noter(plantage) {
  const cle = empreintePlantage(plantage);
  const a = attente.get(cle) || { nb: 0, ecritLe: 0 };
  a.nb += 1;
  attente.set(cle, a);
  if (attente.size > 200) attente.delete(attente.keys().next().value);
  if (Date.now() - a.ecritLe < INTERVALLE_ECRITURE_MS) return file;
  const nb = a.nb;
  a.nb = 0;
  a.ecritLe = Date.now();
  file = file.then(() => ecrire(plantage, nb)).catch((e) => console.error("Plantage non noté :", e?.message || e));
  return file;
}

// Erreur du serveur captée par Next (page ou route d'API)
export function noterErreurServeur(erreur, contexte = {}) {
  if (aIgnorer(erreur)) return undefined;
  return noter({
    page: pageDeLaRoute(contexte.routePath), origine: "serveur",
    type: [erreur.name || "Error", erreur.code].filter(Boolean).join(" ").slice(0, 60),
    message: nettoyerMessage(erreur.message),
  });
}

// Page plantée dans le navigateur ; page déjà sans identifiant (pageDuChemin)
export function noterErreurNavigateur({ page, type, message }) {
  return noter({ page, origine: "navigateur", type: String(type || "Error").replace(/[^\w ]/g, "").slice(0, 60) || "Error", message: nettoyerMessage(message) });
}

// Pour /api/sante : plantages de la version qui roule, 7 derniers jours
export async function lirePlantages() {
  return plantagesRecents(await lireJournal(), commitEnLigne()).slice(0, 10).map(({ commit, ...p }) => p);
}
