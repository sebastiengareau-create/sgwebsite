// Santé de l'installation, lue par kontrolshop (parc des installations,
// lib/parcInstallations.js) à /api/sante.
//
//   - Sans jeton : seulement que l'appli répond et si sa base de données
//     répond — de quoi savoir qu'elle est en ligne, rien de plus.
//   - Avec le jeton de l'installation (variable JETON_SANTE de son projet
//     Railway, en en-tête « Authorization: Bearer … ») : la version qui
//     roule (commit et branche que Railway a déployés), ses migrations, sa
//     dernière sauvegarde automatique, le nombre d'utilisateurs actifs, ses
//     modules et ses plantages des 7 derniers jours (lib/plantages.js). Jamais de nom de client, de montant ni de courriel.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { prisma } from "./prisma";
import { CLIENT } from "./client";
import { modulesActifs, MODULES_PARC } from "./parcCalculs";
import { lirePlantages } from "./plantages";

// Démarrage du serveur (pas du premier appel à ce module)
const DEMARRE_LE = new Date(Date.now() - process.uptime() * 1000).toISOString();

// Jeton reçu comparé à JETON_SANTE en temps constant ; « absent » si
// l'installation n'en a pas, « refuse » s'il ne concorde pas
export function verifierJetonSante(entete) {
  const attendu = String(process.env.JETON_SANTE || "").trim();
  const recu = String(entete || "").replace(/^Bearer\s+/i, "").trim();
  if (!attendu) return "absent";
  if (!recu) return null;
  const a = crypto.createHash("sha256").update(attendu).digest();
  const b = crypto.createHash("sha256").update(recu).digest();
  return crypto.timingSafeEqual(a, b) ? "ok" : "refuse";
}

async function baseRepond() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

// Migrations : appliquées, échouées (une migration commencée sans finir ni
// être annulée), et celles du code pas encore appliquées
async function etatMigrations() {
  const lignes = await prisma.$queryRaw`SELECT migration_name, finished_at, rolled_back_at FROM "_prisma_migrations" ORDER BY started_at`;
  const appliquees = lignes.filter((l) => l.finished_at && !l.rolled_back_at);
  const echouees = lignes.filter((l) => !l.finished_at && !l.rolled_back_at);
  let enAttente = null;
  try {
    const dossier = path.join(process.cwd(), "prisma", "migrations");
    const faites = new Set(appliquees.map((l) => l.migration_name));
    enAttente = fs.readdirSync(dossier, { withFileTypes: true }).filter((d) => d.isDirectory() && !faites.has(d.name)).length;
  } catch {
    // Dossier des migrations absent du déploiement : inconnu
  }
  return {
    appliquees: appliquees.length,
    derniere: appliquees.at(-1)?.migration_name || null,
    echouees: echouees.length,
    derniereEchouee: echouees.at(-1)?.migration_name || null,
    enAttente,
  };
}

// Dernière sauvegarde automatique (lib/planificateurSauvegarde.js)
async function etatSauvegarde() {
  const p = await prisma.parametre.findMany({ where: { cle: { in: ["sauvegarde_auto_courriel", "sauvegarde_auto_dernier_resultat"] } } });
  const dict = Object.fromEntries(p.map((x) => [x.cle, x.valeur]));
  let dernier = null;
  try {
    dernier = dict.sauvegarde_auto_dernier_resultat ? JSON.parse(dict.sauvegarde_auto_dernier_resultat) : null;
  } catch {
    dernier = null;
  }
  return {
    active: Boolean(String(dict.sauvegarde_auto_courriel || "").trim()),
    le: dernier?.le || null,
    ok: typeof dernier?.ok === "boolean" ? dernier.ok : null,
    // Le message dit seulement où elle est partie ou pourquoi elle a échoué :
    // l'adresse de courriel en est retirée
    message: dernier?.message ? String(dernier.message).replace(/[^\s@]+@[^\s@]+/g, "…").slice(0, 200) : null,
  };
}

async function details() {
  const [migrations, sauvegarde, utilisateurs, parametres, plantages] = await Promise.all([
    etatMigrations().catch(() => null),
    etatSauvegarde().catch(() => null),
    prisma.user.count({ where: { actif: true } }).catch(() => null),
    prisma.parametre.findMany({ where: { cle: { in: MODULES_PARC.map((m) => `module_${m.code}`) } } }).catch(() => []),
    lirePlantages().catch(() => null),
  ]);
  const message = String(process.env.RAILWAY_GIT_COMMIT_MESSAGE || "").split("\n")[0].slice(0, 200) || null;
  return {
    profil: CLIENT.id,
    version: {
      commit: process.env.RAILWAY_GIT_COMMIT_SHA || null,
      branche: process.env.RAILWAY_GIT_BRANCH || null,
      message,
      demarreLe: DEMARRE_LE,
    },
    base: { migrations },
    sauvegarde,
    utilisateurs,
    modules: modulesActifs(Object.fromEntries(parametres.map((p) => [p.cle, p.valeur])), CLIENT.sectionsRetirees || []),
    plantages,
    le: new Date().toISOString(),
  };
}

// Corps et statut de la réponse de /api/sante
export async function reponseSante(entete) {
  const base = await baseRepond();
  const jeton = verifierJetonSante(entete);
  const corps = { logiciel: "kontrolshop", ok: base, base: { ok: base } };
  if (jeton === "absent" || jeton === "refuse") corps.jeton = jeton;
  if (jeton === "ok" && base) corps.details = await details();
  return { corps, statut: base ? 200 : 503 };
}
