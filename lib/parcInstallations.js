// Parc des installations (installation kontrolshop, réglage
// parcInstallations du profil) : la santé de l'appli de chaque client.
//
//   1. Sondage : GET <adresse Railway>/api/sante (lib/sante.js), avec son
//      jeton (JETON_SANTE de son projet Railway, gardé chiffré sur la fiche)
//      → en ligne, base de données, version qui roule, migrations,
//      sauvegarde, utilisateurs et modules.
//   2. GitHub : la version qui roule comparée à main du dépôt
//      (GITHUB_DEPOT, sinon le dépôt que Railway a déployé ; GITHUB_TOKEN
//      pour un dépôt privé, droit de lecture du contenu) → modifications en
//      attente, et sa branche client/<id> qui aurait avancé sans que la
//      nouvelle version roule (déploiement bloqué).
//   3. Alertes dans la cloche (type PARC_INSTALLATIONS), une fois par
//      situation (lib/parcCalculs.js, avisDuParc), et le retour en ligne.
//
// Chaque heure par le planificateur (lib/planificateurSauvegarde.js), selon
// la fréquence de chaque installation, ou « Vérifier maintenant ».

import crypto from "node:crypto";
import { prisma } from "./prisma";
import { chiffrer, dechiffrer } from "./chiffrement";
import { notifier } from "./notifications";
import { lireParametre } from "./parametres";
import { CLIENT } from "./client";
import { aVerifier, adresseSante, brancheValide, lireReponseSante, alertesInstallation, avisDuParc, SURVEILLANCES } from "./parcCalculs";

const DELAI_SANTE_MS = 20000; // une démo en veille met quelques secondes à se réveiller
const DELAI_GITHUB_MS = 15000;
const EN_PARALLELE = 4;
export const BRANCHE_PRINCIPALE = "main";

export const parcOffert = () => Boolean(CLIENT.parcInstallations);

// ---------- Jeton de santé ----------

export const nouveauJeton = () => crypto.randomBytes(24).toString("base64url");

// Crée (ou remplace) le jeton de l'installation et le retourne en clair, à
// copier dans la variable JETON_SANTE de son projet Railway
export async function genererJetonSante(clientId) {
  const jeton = nouveauJeton();
  await prisma.installationClientAbo.upsert({
    where: { clientId },
    update: { jetonSante: chiffrer(jeton) },
    create: { clientId, jetonSante: chiffrer(jeton) },
  });
  return jeton;
}

// Jeton en clair (bouton « Afficher ») ; null s'il n'y en a pas ou s'il ne
// se déchiffre plus (SESSION_SECRET changé : à générer de nouveau)
export async function lireJetonSante(clientId) {
  const inst = await prisma.installationClientAbo.findUnique({ where: { clientId }, select: { jetonSante: true } });
  return inst?.jetonSante ? dechiffrer(inst.jetonSante) : null;
}

export async function retirerJetonSante(clientId) {
  await prisma.installationClientAbo.updateMany({ where: { clientId }, data: { jetonSante: null } });
}

// Branche suivie et fréquence de vérification (fiche du client)
export function normaliserSuivi(b) {
  const data = {};
  if (b?.branche !== undefined) {
    const v = String(b.branche || "").trim();
    if (v && !brancheValide(v)) return { erreur: "Nom de branche invalide (ex. client/vr-premium)." };
    data.branche = v || null;
  }
  if (b?.surveillance !== undefined) {
    if (!SURVEILLANCES.some((s) => s.code === b.surveillance)) return { erreur: "Fréquence de vérification invalide." };
    data.surveillance = b.surveillance;
  }
  return { data };
}

// ---------- Sondage ----------

async function sonder(inst) {
  const adresse = adresseSante(inst);
  const jeton = inst.jetonSante ? dechiffrer(inst.jetonSante) : null;
  try {
    const res = await fetch(`${adresse}/api/sante`, {
      headers: { Accept: "application/json", "User-Agent": "kontrolshop-parc", ...(jeton && { Authorization: `Bearer ${jeton}` }) },
      signal: AbortSignal.timeout(DELAI_SANTE_MS),
      cache: "no-store",
    });
    const corps = await res.json().catch(() => null);
    return lireReponseSante({ statut: res.status, corps, jetonEnvoye: Boolean(jeton) });
  } catch (e) {
    const code = e?.cause?.code;
    const erreur = e?.name === "TimeoutError" ? `Pas de réponse en ${DELAI_SANTE_MS / 1000} secondes`
      : code === "ENOTFOUND" ? "Adresse introuvable"
      : code === "ECONNREFUSED" ? "Connexion refusée"
      : code === "ECONNRESET" ? "Connexion coupée"
      : /certificate|CERT_|SSL/i.test(`${code} ${e?.cause?.message}`) ? "Certificat HTTPS refusé"
      : e?.message || String(e);
    return lireReponseSante({ erreur, jetonEnvoye: Boolean(jeton) });
  }
}

// ---------- GitHub ----------

// propriétaire/dépôt : GITHUB_DEPOT, sinon le dépôt que Railway a déployé
// pour cette installation (même code pour tous les clients)
export function depotGithub() {
  const d = String(process.env.GITHUB_DEPOT || "").trim();
  if (/^[\w.-]+\/[\w.-]+$/.test(d)) return d;
  const o = process.env.RAILWAY_GIT_REPO_OWNER;
  const n = process.env.RAILWAY_GIT_REPO_NAME;
  return o && n ? `${o}/${n}` : null;
}

async function github(chemin, { absentNul = false } = {}) {
  const depot = depotGithub();
  if (!depot) throw new Error("Dépôt GitHub inconnu : ajoute GITHUB_DEPOT (propriétaire/dépôt) dans Railway.");
  const res = await fetch(`https://api.github.com/repos/${depot}/${chemin}`, {
    headers: {
      Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "kontrolshop-parc",
      ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }),
    },
    signal: AbortSignal.timeout(DELAI_GITHUB_MS),
    cache: "no-store",
  });
  if (res.status === 404 && absentNul) return null;
  // Limite de demandes atteinte (60 par heure sans jeton, 5 000 avec)
  if ([403, 429].includes(res.status) && res.headers.get("x-ratelimit-remaining") === "0") {
    const reprise = Number(res.headers.get("x-ratelimit-reset")) * 1000;
    const heure = reprise ? new Date(reprise).toLocaleTimeString("fr-CA", { hour: "2-digit", minute: "2-digit", timeZone: "America/Toronto" }) : null;
    throw new Error(`GitHub limite le nombre de demandes${heure ? ` jusqu'à ${heure}` : ""}${process.env.GITHUB_TOKEN ? "" : " : ajoute GITHUB_TOKEN dans Railway pour en avoir assez"}.`);
  }
  if ([401, 403, 404].includes(res.status)) {
    throw new Error(process.env.GITHUB_TOKEN
      ? `GitHub refuse l'accès (HTTP ${res.status}) : vérifie GITHUB_TOKEN (lecture du contenu de ${depot}) et GITHUB_DEPOT.`
      : `GitHub : ajoute GITHUB_TOKEN dans Railway (lecture du contenu de ${depot}) pour voir les modifications en attente.`);
  }
  if (!res.ok) throw new Error(`GitHub : HTTP ${res.status}`);
  return res.json();
}

const cheminRef = (branche) => `git/ref/heads/${branche.split("/").map(encodeURIComponent).join("/")}`;

async function shaBranche(branche, cache) {
  if (!(branche in cache.refs)) cache.refs[branche] = github(cheminRef(branche), { absentNul: true }).then((r) => r?.object?.sha || null);
  return cache.refs[branche];
}

// Comparaison de la version qui roule (ou de sa branche) avec main
async function githubPour(inst, sante, cache, le) {
  const commit = sante.details?.version?.commit || null;
  const branche = String(inst.branche || "").trim() || sante.details?.version?.branche || null;
  const ancien = inst.sante?.github || null;
  const res = { le };
  if (cache.erreur) return { ...res, erreur: cache.erreur };
  try {
    const main = await shaBranche(BRANCHE_PRINCIPALE, cache);
    if (!main) throw new Error(`Branche ${BRANCHE_PRINCIPALE} introuvable sur GitHub.`);
    res.main = { sha: main };
    const brancheSha = branche && brancheValide(branche) ? await shaBranche(branche, cache) : null;
    if (branche) {
      res.branche = { nom: branche, sha: brancheSha };
      // Sa branche a avancé, mais l'ancienne version roule encore : depuis
      // quand (gardé tant que c'est la même version de la branche)
      if (commit && brancheSha && brancheSha !== commit) {
        res.branche.ecartDepuis = ancien?.branche?.sha === brancheSha && ancien.branche.ecartDepuis ? ancien.branche.ecartDepuis : le;
      }
    }
    const base = commit || brancheSha;
    if (base) {
      res.base = base;
      if (ancien && !ancien.erreur && ancien.base === base && ancien.main?.sha === main && Number.isInteger(ancien.enAttente)) {
        res.enAttente = ancien.enAttente;
        res.modifications = ancien.modifications || [];
      } else {
        const cle = `${base}...${main}`;
        if (!cache.comparaisons[cle]) cache.comparaisons[cle] = github(`compare/${base}...${main}`);
        const cmp = await cache.comparaisons[cle];
        res.enAttente = Number(cmp.ahead_by) || 0;
        // Les plus récentes d'abord ; première ligne du message seulement
        res.modifications = (cmp.commits || []).slice(-40).reverse().map((c) => ({
          sha: String(c.sha).slice(0, 7),
          message: String(c.commit?.message || "").split("\n")[0].slice(0, 160),
          date: c.commit?.committer?.date || c.commit?.author?.date || null,
        }));
      }
    }
  } catch (e) {
    res.erreur = e?.name === "TimeoutError" ? "GitHub ne répond pas." : e?.message || String(e);
    // Un refus de GitHub vaut pour toutes les installations de ce tour
    if (/GITHUB_TOKEN|GITHUB_DEPOT|Dépôt GitHub/.test(res.erreur)) cache.erreur = res.erreur;
  }
  return res;
}

// ---------- Vérification ----------

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// Vérifie les installations dues (ou toutes, forcer ; ou celle d'un client),
// garde le résultat et avise dans la cloche. Retourne { verifiees, lignes }.
export async function verifierParc({ forcer = false, clientId = null } = {}) {
  const installations = await prisma.installationClientAbo.findMany({
    where: clientId ? { clientId } : {},
    include: { client: { select: { nom: true } } },
  });
  const maintenant = new Date();
  const choisies = installations.filter((i) => adresseSante(i) && (forcer || aVerifier(i, maintenant)));
  if (!choisies.length) return { verifiees: 0, lignes: [] };

  // Sondages, quelques-uns à la fois
  const santes = new Map();
  for (let i = 0; i < choisies.length; i += EN_PARALLELE) {
    const lot = choisies.slice(i, i + EN_PARALLELE);
    const resultats = await Promise.all(lot.map((inst) => sonder(inst)));
    lot.forEach((inst, k) => santes.set(inst.id, resultats[k]));
  }

  // GitHub, l'un après l'autre : les mêmes branches et versions ne sont
  // demandées qu'une fois
  const cache = { refs: {}, comparaisons: {}, erreur: null };
  const le = maintenant.toISOString();
  const nouvelles = [];
  const reglees = [];
  const lignes = [];
  for (const inst of choisies) {
    const sante = santes.get(inst.id);
    sante.github = await githubPour(inst, sante, cache, le);
    const horsLigneDepuis = sante.joint ? null : inst.horsLigneDepuis || maintenant;
    const apres = { ...inst, nom: inst.client.nom, sante, horsLigneDepuis, locale: sante.details?.profil === CLIENT.id };
    const avis = avisDuParc(alertesInstallation(apres, maintenant), inst.alertes || {}, maintenant);
    nouvelles.push(...avis.nouvelles);
    if (avis.reglees.length) reglees.push(inst.client.nom);
    await prisma.installationClientAbo.update({
      where: { id: inst.id },
      data: { sante, horsLigneDepuis, alertes: avis.garder },
    });
    lignes.push(`${inst.client.nom} : ${sante.joint ? "répond" : `hors ligne (${sante.erreur})`}`);
  }

  if (nouvelles.length || reglees.length) {
    const textes = [...nouvelles.map((x) => x.texte), ...reglees.map((nom) => `✅ ${nom} : de retour en ligne`)];
    await notifier("PARC_INSTALLATIONS", {
      titre: nouvelles.length ? `🛰️ Parc : ${pluriel(nouvelles.length, "alerte", "alertes")}` : "🛰️ Parc : de retour en ligne",
      corps: textes.slice(0, 6).join(" · ") + (textes.length > 6 ? ` (+${textes.length - 6})` : ""),
      url: "/abonnements/parc",
      tag: "parc-installations",
    });
  }
  return { verifiees: choisies.length, lignes };
}

// Planificateur (chaque heure) : seulement là où le parc est offert et le
// module Abonnements actif
export async function verifierParcPlanifie() {
  if (!parcOffert()) return null;
  if ((await lireParametre("module_abonnements")) !== "actif") return null;
  return verifierParc();
}

// ---------- Lecture pour les écrans ----------

const CHAMPS_ECRAN = {
  id: true, clientId: true, projetRailway: true, adresseRailway: true, adresseRailway2: true, logiciel: true, baseDonnees: true,
  branche: true, surveillance: true, jetonSante: true, sante: true, horsLigneDepuis: true,
};

// Installation pour l'écran : jamais le jeton, seulement s'il y en a un
export function installationPourEcran(inst) {
  if (!inst) return null;
  const { jetonSante, ...reste } = inst;
  return { ...reste, jetonConfigure: Boolean(jetonSante) };
}

// Toutes les installations, avec le client et ses abonnements actifs
export async function lireParc() {
  const installations = await prisma.installationClientAbo.findMany({
    select: { ...CHAMPS_ECRAN, client: { select: { id: true, nom: true, abonnements: { where: { statut: "ACTIF" }, select: { id: true, titre: true } } } } },
  });
  return installations.map((i) => ({ ...installationPourEcran(i), nom: i.client.nom }));
}

export async function lireInstallation(clientId) {
  const inst = await prisma.installationClientAbo.findUnique({ where: { clientId }, select: CHAMPS_ECRAN });
  return installationPourEcran(inst);
}

// Lien vers la comparaison de sa version avec main sur GitHub
export function lienComparaison(inst) {
  const depot = depotGithub();
  const base = inst?.sante?.github?.base;
  return depot && base ? `https://github.com/${depot}/compare/${base}...${BRANCHE_PRINCIPALE}` : null;
}
