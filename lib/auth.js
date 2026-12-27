const bcrypt = require("bcryptjs");
const { cookies } = require("next/headers");
const { cache } = require("react");
const { lireParametre, lireParametres } = require("./parametres");
const { CLIENT } = require("./client");

const SECRET = process.env.SESSION_SECRET || "dev-secret-change-me";
const COOKIE_NAME = "garage_session";
const encoder = new TextEncoder();

// ---------- Mots de passe ----------

async function hashPassword(motDePasse) {
  return bcrypt.hash(motDePasse, 10);
}

async function verifyPassword(motDePasse, hash) {
  return bcrypt.compare(motDePasse, hash);
}

// ---------- Jeton de session signé ----------
// Utilise l'API Web Crypto (globalThis.crypto) plutôt que le module Node
// "crypto" : ça fonctionne autant dans les pages normales que dans le
// middleware (qui tourne dans un environnement limité, "Edge Runtime",
// où le module Node "crypto" n'est pas disponible).

async function signer(payload) {
  const cle = await crypto.subtle.importKey(
    "raw", encoder.encode(SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", cle, encoder.encode(payload));
  return Buffer.from(signature).toString("hex");
}

// Comparaison en temps constant : le temps de réponse ne révèle pas combien
// de caractères d'une signature devinée sont bons.
function memeSignature(a, b) {
  if (a.length !== b.length) return false;
  let ecart = 0;
  for (let i = 0; i < a.length; i++) ecart |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return ecart === 0;
}

async function creerJetonSession({ id, role, nom }) {
  const payload = Buffer.from(JSON.stringify({ id, role, nom })).toString("base64url");
  const signature = await signer(payload);
  return `${payload}.${signature}`;
}

async function verifierJeton(jeton) {
  if (!jeton) return null;
  const [payload, signature] = jeton.split(".");
  if (!payload || !signature) return null;
  const attendu = await signer(payload);
  if (!memeSignature(attendu, signature)) return null; // jeton falsifié
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString());
  } catch {
    return null;
  }
}

// ---------- Session côté serveur (App Router) ----------

// Fiche de la personne connectée, lue une seule fois par requête : la
// session (compte actif, rôle), la mise en page (thème, taille du texte) et
// l'en-tête (super-administrateur) s'en servent tous.
const lireUtilisateurSession = cache((id) => {
  const { prisma } = require("./prisma");
  return prisma.user.findUnique({
    where: { id },
    select: { actif: true, derniereActivite: true, role: true, nom: true, theme: true, tailleTexte: true, estSuperAdmin: true },
  });
});

// Mémorisée le temps d'une requête (React cache) : la mise en page, l'en-tête
// et la page la demandent chacun — une seule lecture de la base suffit.
const obtenirSession = cache(async () => {
  const store = await cookies();
  const jeton = store.get(COOKIE_NAME)?.value;
  const session = await verifierJeton(jeton);
  if (!session) return session;
  if (session.role === "DEVELOPPEUR") {
    prechargerParametres(session.role);
    return session;
  }
  // Revérifié à chaque appel (pas seulement à la connexion) : un employé
  // désactivé pendant qu'il est déjà connecté perd l'accès immédiatement,
  // pas seulement à sa prochaine tentative de connexion.
  const { prisma } = require("./prisma");
  const utilisateur = await lireUtilisateurSession(session.id);
  if (!utilisateur || !utilisateur.actif) return null;
  // Présence (qui est en ligne, voir lib/presence.js) : notée au plus une
  // fois aux 2 minutes, sans attendre — n'alourdit pas chaque requête
  const maintenant = new Date();
  if (!utilisateur.derniereActivite || maintenant - utilisateur.derniereActivite > 2 * 60 * 1000) {
    prisma.user.update({ where: { id: session.id }, data: { derniereActivite: maintenant } }).catch(() => {});
  }
  // Rôle et nom de la fiche, pas ceux figés dans le jeton à la connexion :
  // un changement de rôle (ex. gérant → mécanicien) s'applique tout de
  // suite, sans attendre que la personne se reconnecte.
  prechargerParametres(utilisateur.role);
  return { ...session, role: utilisateur.role, nom: utilisateur.nom };
});

// Réglages que presque chaque page demande (verrou, accès et nom du rôle,
// modules actifs, infos de l'entreprise) : lus d'avance en une seule requête,
// sans attendre — ceux qui les demandent ensuite les trouvent en mémoire
// (lib/parametres.js).
const CLES_MODULES = ["module_calendrier", "module_comptabilite", "module_paie", "module_jobs_deplacement", "module_notifications", "module_elevage", "module_copropriete", "module_immobilier", "module_productivite", "module_documents", "module_quarts", "module_inspection", "module_pneus", "module_paiement_en_ligne", "module_textos", "module_portail_client", "module_abonnements"];
function prechargerParametres(role) {
  const { CLES_PARAMETRE } = require("./config");
  lireParametres([
    "compte_verrouille", "theme_developpeur", "taille_texte_developpeur",
    `role_defaut_${role}`, `nom_role_${role}`,
    ...CLES_MODULES, ...Object.values(CLES_PARAMETRE),
  ]).catch(() => {});
}

// Thème, taille du texte et super-administrateur de la personne connectée
// (null pour le développeur, qui n'a pas de fiche employé)
async function obtenirFicheSession(session) {
  if (!session?.id || session.role === "DEVELOPPEUR") return null;
  return lireUtilisateurSession(session.id);
}

// Rôles autorisés à voir une page. GERANT et DEVELOPPEUR ont toujours accès
// à tout — DEVELOPPEUR est un accès à part, jamais lié à un compte employé
// (voir estGerantOuDev), donc jamais supprimable par un gérant de garage.
function estAutorise(session, rolesPermis) {
  if (!session) return false;
  if (session.role === "GERANT" || session.role === "DEVELOPPEUR") return true;
  return rolesPermis.includes(session.role);
}

// Vrai pour un gérant normal, le niveau 4 (accès complet garanti, voir
// NIVEAU_ROLE), ou le développeur — pratique partout où le code vérifiait
// seulement `role === "GERANT"` jusqu'ici.
// Vrai seulement pour l'accès développeur (jamais un compte employé) — réservé
// aux outils de mise en place comme les imports de données.
function estDeveloppeur(session) {
  return session?.role === "DEVELOPPEUR";
}

function estGerantOuDev(session) {
  return session?.role === "GERANT" || session?.role === "NIVEAU4" || session?.role === "DEVELOPPEUR";
}

// Défauts codés en dur, utilisés seulement si jamais configurés autrement
// dans Administrateur — préserve le comportement actuel tant que personne
// n'a touché aux réglages. GERANT reçoit toutes les sections par défaut : il
// était auparavant un accès total non configurable (voir aAccesSection),
// donc son passage au système configurable ne doit rien retirer tant que
// personne ne va explicitement décocher quelque chose dans Rôles et accès.
const TOUTES_SECTIONS = ["operations", "calendrier", "clients", "fournisseurs", "inventaire", "comptabilite", "paie", "employes", "documents", "vue-ensemble", "jobs-temps-reel", "jobs-deplacement", "horodateur", "parametres", "notifications", "elevage", "copropriete", "immobilier", "pneus", "abonnements"];
const DEFAUTS_INITIAUX_ROLE = {
  GERANT: TOUTES_SECTIONS,
  SECRETAIRE: ["operations", "calendrier", "clients", "inventaire", "documents", "elevage", "copropriete", "immobilier", "pneus", "abonnements"],
  // MECANICIEN avait toujours accès à l'horodateur sans exception — reste
  // vrai par défaut ici, mais devient décochable comme le reste.
  // Entreposage de pneus : le mécanicien sort et range les jeux (étiquettes à QR)
  MECANICIEN: ["horodateur", "pneus"],
};

// Hiérarchie numérique des rôles employés (le développeur est à part,
// toujours au-dessus — voir estGerantOuDev, il n'a pas de "niveau" ici et
// n'est jamais un rôle stocké sur un User) : sert à empêcher un employé avec
// accès délégué à "employes" (ex: une secrétaire) de modifier ou supprimer
// la fiche de quelqu'un d'un niveau de sécurité supérieur au sien (rôle,
// mot de passe, activation…), ou de s'assigner/assigner à quelqu'un d'autre
// un rôle plus élevé que le sien.
const NIVEAU_ROLE = { MECANICIEN: 1, SECRETAIRE: 2, GERANT: 3, NIVEAU4: 4 };
const ROLES_VALIDES = Object.keys(NIVEAU_ROLE); // rôles assignables à un employé, du plus bas au plus haut niveau

function niveauRole(role) {
  return NIVEAU_ROLE[role] || 0;
}

// Vrai seulement pour le niveau 4 ou le développeur — plus étroit que
// estGerantOuDev. Sert uniquement à la hiérarchie de gestion des employés
// (app/api/utilisateurs) : même un GERANT (niveau 3) ne doit pas pouvoir
// modifier/supprimer la fiche de quelqu'un d'un niveau supérieur au sien
// (ici, niveau 4) — sinon on retombe dans le même bug qu'une secrétaire
// pouvant toucher un gérant, juste décalé d'un cran.
function estNiveauMaxOuDev(session) {
  return session?.role === "NIVEAU4" || session?.role === "DEVELOPPEUR";
}

// Rôles et accès (Paramètres) : voir et modifier les sections de chaque rôle
// et leurs noms — développeur, niveau 4 ou super-administrateur
async function peutGererRoles(session) {
  if (!session) return false;
  if (session.role === "DEVELOPPEUR" || session.role === "NIVEAU4") return true;
  if (!session.id) return false;
  const { prisma } = require("./prisma");
  const moi = await prisma.user.findUnique({ where: { id: session.id }, select: { estSuperAdmin: true } });
  return !!moi?.estSuperAdmin;
}

// Menu Administrateur : développeur ou super-administrateur seulement.
// Vérifié en base — un retrait de ce statut prend effet tout de suite.
async function estAdministrateur(session) {
  if (!session) return false;
  if (session.role === "DEVELOPPEUR") return true;
  if (!session.id) return false;
  const { prisma } = require("./prisma");
  const moi = await prisma.user.findUnique({ where: { id: session.id }, select: { estSuperAdmin: true } });
  return !!moi?.estSuperAdmin;
}

function parseListe(valeur) {
  return (valeur || "").split(",").map((s) => s.trim()).filter(Boolean);
}

// Vérifie l'accès à une section précise (ex: "comptabilite", "operations").
// Vrai si : niveau 4/développeur (accès total, non configurable), OU la
// section fait partie des défauts configurables de son rôle (voir
// Paramètres → Rôles et accès) — GERANT y est inclus comme les autres
// rôles depuis l'ajout du niveau 4, mais démarre avec tout activé par
// défaut (voir DEFAUTS_INITIAUX_ROLE) tant que rien n'est décoché.
async function aAccesSection(session, cle) {
  // Sections retirées de cette installation (réglage sectionsRetirees du
  // profil, ex. celles du garage chez un propriétaire d'immeubles) : pour
  // tout le monde, développeur compris — menu, pages et Rôles et accès
  if ((CLIENT.sectionsRetirees || []).includes(cle)) return false;
  if (estNiveauMaxOuDev(session)) return true;
  if (!session?.role) return false;
  return (await sectionsDuRole(session.role)).includes(cle);
}

// Sections permises à un rôle — mémorisées le temps d'une requête : l'en-tête
// vérifie chaque section du menu, une seule lecture de la base suffit.
const sectionsDuRole = cache(async (role) => {
  const valeur = await lireParametre(`role_defaut_${role}`);
  return valeur !== undefined ? parseListe(valeur) : (DEFAUTS_INITIAUX_ROLE[role] || []);
});

// Retourne le nom d'affichage d'un rôle — le nom personnalisé s'il a été
// changé dans Administrateur (ex: "Mécanicien" renommé "Plombier"), sinon
// le nom standard.
async function nomAffichageRole(role) {
  const NOMS_STANDARD = { GERANT: "Gérant", SECRETAIRE: "Secrétaire", MECANICIEN: "Mécanicien", NIVEAU4: "Niveau 4", DEVELOPPEUR: "Développeur" };
  if (role === "DEVELOPPEUR") return NOMS_STANDARD.DEVELOPPEUR;
  return (await lireParametre(`nom_role_${role}`)) || NOMS_STANDARD[role] || role;
}

module.exports = {
  COOKIE_NAME,
  hashPassword,
  verifyPassword,
  creerJetonSession,
  verifierJeton,
  obtenirSession,
  obtenirFicheSession,
  CLES_MODULES,
  estAutorise,
  estDeveloppeur,
  estGerantOuDev,
  estNiveauMaxOuDev,
  peutGererRoles,
  estAdministrateur,
  NIVEAU_ROLE,
  ROLES_VALIDES,
  niveauRole,
  aAccesSection,
  nomAffichageRole,
  DEFAUTS_INITIAUX_ROLE,
};
