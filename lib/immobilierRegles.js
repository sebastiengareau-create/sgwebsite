// Automatisations programmables du module Immobilier : « Quand … alors … ».
//
// Le propriétaire compose ses propres règles dans Immobilier →
// Automatisations : un déclencheur (un bail signé est déposé, un bail est
// créé, un paiement est inscrit), une action (lettre de bienvenue, accès à
// l'espace locataire, reçu de loyer, avis dans la cloche) et, pour un bail,
// le moment (tout de suite, ou N jours avant son début).
//
//   - Le déclencheur est appelé là où l'événement se produit (dépôt d'un
//     document, signatures complètes, création d'un bail, paiement inscrit :
//     declencherImmo). Une erreur n'empêche jamais l'événement lui-même.
//   - Une action à faire plus tard attend dans la file ; la vérification du
//     jour (lib/immobilierAuto.js) fait celles dont le moment est venu.
//   - Chaque règle agit une seule fois par bail ou par paiement (faits) ; ce
//     qu'elle a fait est gardé au journal, affiché dans Automatisations.
//
// Tout est dans la table Parametre (aucune migration).

import crypto from "crypto";
import { prisma } from "./prisma";
import { DECLENCHEURS, ACTIONS, verifierRegle } from "./immobilierReglesDefs";

export { DECLENCHEURS, ACTIONS, SUGGESTIONS, phraseRegle, verifierRegle } from "./immobilierReglesDefs";

const CLE_REGLES = "immo_regles"; // JSON [{ id, declencheur, action, moment, jours, envoyer, actif, creeLe }]
const CLE_ATTENTE = "immo_regles_attente"; // JSON [{ regleId, cible, le }] : actions à faire plus tard
const CLE_FAITS = "immo_regles_faits"; // « regleId:cible » séparés par des virgules (les 3000 derniers)
const CLE_JOURNAL = "immo_regles_journal"; // JSON [{ le, regleId, texte, ok }] (les 60 derniers)
const AUTEUR = "Automatisation";
const MAX_REGLES = 30;

const trouver = (liste, code) => liste.find((x) => x.code === code);

async function lire(cle) {
  return (await prisma.parametre.findUnique({ where: { cle } }))?.valeur;
}
async function ecrire(cle, valeur) {
  await prisma.parametre.upsert({ where: { cle }, update: { valeur }, create: { cle, valeur } });
}
function json(texte, defaut) {
  try { return texte ? JSON.parse(texte) : defaut; } catch { return defaut; }
}

export async function lireRegles() {
  const regles = json(await lire(CLE_REGLES), []);
  return Array.isArray(regles) ? regles : [];
}

export async function journalRegles() {
  return json(await lire(CLE_JOURNAL), []);
}

export async function attenteRegles() {
  return json(await lire(CLE_ATTENTE), []);
}

// { action: "ajouter", regle } | { action: "basculer", id } | { action: "supprimer", id }
export async function modifierRegles(entree = {}) {
  const regles = await lireRegles();
  if (entree.action === "ajouter") {
    if (regles.length >= MAX_REGLES) return { erreur: `Au plus ${MAX_REGLES} automatisations.` };
    const r = verifierRegle(entree.regle);
    if (r.erreur) return r;
    const pareille = regles.find((x) => x.declencheur === r.regle.declencheur && x.action === r.regle.action);
    if (pareille) return { erreur: "Cette automatisation existe déjà : modifie-la ou retire-la d'abord." };
    regles.push({ id: crypto.randomBytes(6).toString("hex"), ...r.regle, actif: true, creeLe: new Date().toISOString() });
  } else if (entree.action === "basculer" || entree.action === "supprimer") {
    const i = regles.findIndex((x) => x.id === entree.id);
    if (i < 0) return { erreur: "Automatisation introuvable." };
    if (entree.action === "basculer") regles[i].actif = !regles[i].actif;
    else regles.splice(i, 1);
    // Une règle retirée ou arrêtée n'a plus rien en attente
    if (entree.action === "supprimer" || !regles[i]?.actif) {
      await ecrire(CLE_ATTENTE, JSON.stringify((await attenteRegles()).filter((x) => x.regleId !== entree.id)));
    }
  } else {
    return { erreur: "Action inconnue." };
  }
  await ecrire(CLE_REGLES, JSON.stringify(regles));
  return { regles };
}

async function noter(regle, texte, ok = true) {
  const journal = await journalRegles();
  journal.unshift({ le: new Date().toISOString(), regleId: regle.id, texte, ok });
  await ecrire(CLE_JOURNAL, JSON.stringify(journal.slice(0, 60)));
}

async function dejaFait(cle) {
  return ((await lire(CLE_FAITS)) || "").split(",").includes(cle);
}
async function marquerFait(cle) {
  const faits = ((await lire(CLE_FAITS)) || "").split(",").filter(Boolean);
  faits.push(cle);
  await ecrire(CLE_FAITS, faits.slice(-3000).join(","));
}

const libelleBail = (bail) => `${bail.logement.immeuble.nom}, ${bail.logement.numero ? `logement ${bail.logement.numero}` : "logement"} (${bail.locataires.map((l) => l.nom).join(", ")})`;

// Fait l'action d'une règle pour un bail ou un paiement → { ok, texte }
async function executer(regle, cible) {
  const { bailComplet, genererDocumentBail, bienvenueImmeuble, envoyerLienPortailLocataire, nouveauJeton } = await import("./immobilier");
  const { courrielConfigure, envoyerDocument, envoyerRecu } = await import("./immobilierCourriel");
  const { courrielValide } = await import("./courrielDocuments");
  const { adressePublique } = await import("./adressePublique");

  if (regle.action === "RECU_PAIEMENT") {
    if (!courrielConfigure()) return { ok: false, texte: "Reçu non envoyé : l'envoi de courriel n'est pas configuré" };
    const r = await envoyerRecu(cible, AUTEUR);
    if (r.erreur) return { ok: false, texte: `Reçu non envoyé : ${r.erreur}` };
    return { ok: !r.echecs?.length, texte: `Reçu de loyer envoyé par courriel${r.envoyes ? ` (${r.envoyes} locataire${r.envoyes > 1 ? "s" : ""})` : ""}` };
  }

  const bail = await bailComplet(cible);
  if (!bail) return { ok: false, texte: "Bail introuvable (retiré entre-temps)" };
  const qui = libelleBail(bail);

  if (regle.action === "AVISER") {
    const { notifier } = await import("./notifications");
    const d = trouver(DECLENCHEURS, regle.declencheur);
    await notifier("IMMO_A_SURVEILLER", { titre: `🏘️ ${d?.court || "Immobilier"} — ${bail.logement.immeuble.nom}`, corps: qui, url: `/immobilier/baux/${bail.id}`, tag: `immo-regle-${regle.id}-${bail.id}` });
    return { ok: true, texte: `Avis dans la cloche — ${qui}` };
  }

  if (regle.action === "LIEN_PORTAIL") {
    if (!courrielConfigure()) return { ok: false, texte: `Espace locataire : l'envoi de courriel n'est pas configuré — ${qui}` };
    const envoyes = [];
    const sans = [];
    for (const l of bail.locataires) {
      let jeton = l.jetonPortail;
      if (!jeton) {
        jeton = nouveauJeton();
        await prisma.locataireImmo.update({ where: { id: l.id }, data: { jetonPortail: jeton } });
      }
      if (!courrielValide(l.courriel)) { sans.push(l.nom); continue; }
      await envoyerLienPortailLocataire({ ...l, jetonPortail: jeton }, adressePublique());
      envoyes.push(l.nom);
      await new Promise((ok) => setTimeout(ok, 600)); // limite du service de courriel
    }
    return { ok: sans.length === 0, texte: `Espace locataire ouvert${envoyes.length ? `, lien envoyé à ${envoyes.join(", ")}` : ""}${sans.length ? ` — sans courriel : ${sans.join(", ")}` : ""} — ${bail.logement.immeuble.nom}` };
  }

  if (regle.action === "LETTRE_BIENVENUE") {
    // Déjà préparée à la main pour ce bail : rien de plus
    const existante = await prisma.documentImmo.findFirst({ where: { bailId: bail.id, genre: "BIENVENUE" }, select: { id: true } });
    if (existante) return { ok: true, texte: `Lettre de bienvenue déjà au dossier — ${qui}` };
    const debut = new Intl.DateTimeFormat("fr-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(bail.dateDebut)).replace(/^1 /, "1er ");
    const valeurs = { ...(await bienvenueImmeuble(bail.logement.immeubleId)), remiseCles: `Le ${debut} — heure et lieu à convenir` };
    const r = await genererDocumentBail(bail.id, "BIENVENUE", valeurs, AUTEUR);
    if (r.erreur) return { ok: false, texte: `Lettre de bienvenue : ${r.erreur} — ${qui}` };
    if (!regle.envoyer) return { ok: true, texte: `Lettre de bienvenue préparée (documents du bail et espace locataire) — ${qui}` };
    if (!courrielConfigure()) return { ok: false, texte: `Lettre de bienvenue préparée, pas envoyée : l'envoi de courriel n'est pas configuré — ${qui}` };
    const e = await envoyerDocument(r.id, AUTEUR);
    if (e.erreur) return { ok: false, texte: `Lettre de bienvenue préparée, pas envoyée : ${e.erreur} — ${qui}` };
    return { ok: true, texte: `Lettre de bienvenue envoyée par courriel — ${qui}` };
  }
  return { ok: false, texte: "Action inconnue" };
}

async function executerEtNoter(regle, cible) {
  const cle = `${regle.id}:${cible}`;
  if (await dejaFait(cle)) return null;
  await marquerFait(cle); // noté avant : rien n'est fait deux fois, même si deux événements se suivent
  let r;
  try {
    r = await executer(regle, cible);
  } catch (e) {
    r = { ok: false, texte: `Erreur : ${String(e.message || e).slice(0, 200)}` };
  }
  await noter(regle, r.texte, r.ok);
  return r;
}

// L'événement s'est produit : chaque règle active de ce déclencheur agit tout
// de suite, ou attend son moment. contexte : { bailId } ou { paiementId }.
// Ne lance jamais d'erreur : l'événement lui-même ne doit pas échouer.
export async function declencherImmo(declencheur, contexte = {}) {
  try {
    const regles = (await lireRegles())
      .filter((r) => r.actif && r.declencheur === declencheur)
      .sort((a, b) => (trouver(ACTIONS, a.action)?.ordre || 9) - (trouver(ACTIONS, b.action)?.ordre || 9));
    if (regles.length === 0) return [];
    const cible = declencheur === "PAIEMENT_RECU" ? contexte.paiementId : contexte.bailId;
    if (!cible) return [];
    let debut = null;
    if (regles.some((r) => r.moment === "AVANT_DEBUT")) {
      debut = (await prisma.bailImmo.findUnique({ where: { id: cible }, select: { dateDebut: true } }))?.dateDebut;
    }
    const resultats = [];
    for (const r of regles) {
      const le = r.moment === "AVANT_DEBUT" && debut ? new Date(new Date(debut).getTime() - r.jours * 86400000) : null;
      if (le && le > new Date()) {
        const attente = await attenteRegles();
        if (!attente.some((x) => x.regleId === r.id && x.cible === cible)) {
          attente.push({ regleId: r.id, cible, le: le.toISOString() });
          await ecrire(CLE_ATTENTE, JSON.stringify(attente));
          await noter(r, `Prévu le ${new Intl.DateTimeFormat("fr-CA", { dateStyle: "long", timeZone: "UTC" }).format(le)} : ${trouver(ACTIONS, r.action)?.court.toLowerCase()}`, true);
        }
        continue;
      }
      const x = await executerEtNoter(r, cible);
      if (x) resultats.push(x);
    }
    return resultats;
  } catch (e) {
    console.error(`Automatisation « ${declencheur} » :`, e.message || e);
    return [];
  }
}

// Vérification du jour : les actions dont le moment est venu → textes faits
export async function traiterAttenteRegles() {
  const attente = await attenteRegles();
  if (attente.length === 0) return [];
  const regles = await lireRegles();
  const maintenant = new Date();
  const dues = attente.filter((x) => new Date(x.le) <= maintenant);
  if (dues.length === 0) return [];
  await ecrire(CLE_ATTENTE, JSON.stringify(attente.filter((x) => new Date(x.le) > maintenant)));
  const textes = [];
  for (const x of dues) {
    const r = regles.find((y) => y.id === x.regleId && y.actif);
    if (!r) continue;
    const res = await executerEtNoter(r, x.cible);
    if (res) textes.push(res.texte);
  }
  return textes;
}
