// Clés d'accès (passkeys, WebAuthn) : connexion sans mot de passe, par
// Face ID, l'empreinte ou le NIP de l'appareil (iPhone, Android, ordinateur).
//
// - Chaque utilisateur crée les siennes dans Mon compte (/mon-compte) : une
//   par appareil, ou une seule si son trousseau la synchronise (iCloud,
//   Google). La clé publique seulement est gardée ici ; la clé privée ne
//   quitte jamais l'appareil.
// - À la connexion, « Se connecter avec une clé d'accès » : l'appareil
//   propose les clés de ce domaine, l'utilisateur confirme (visage,
//   empreinte, NIP) et la session s'ouvre. La vérification de l'appareil
//   vaut la double vérification : pas de code par courriel.
// - Une clé est liée au domaine de l'installation (rpId) : créée sur
//   l'adresse Railway, elle ne sert pas sur un domaine personnalisé, et
//   inversement.
// - Un compte désactivé ne se connecte plus, clé ou pas ; supprimer
//   l'employé supprime ses clés.
import crypto from "crypto";
import {
  generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { prisma } from "./prisma";

const SECRET = process.env.SESSION_SECRET || "dev-secret-change-me";
export const COOKIE_DEFI = "garage_defi_cle";
const DUREE_DEFI_MS = 5 * 60 * 1000;
export const MAX_CLES = 10;

// ---------- Défi signé, gardé dans un témoin le temps de la cérémonie ----------

const hmac = (texte) => crypto.createHmac("sha256", SECRET).update(texte).digest("base64url");

export function scellerDefi(defi, userId = null) {
  const corps = Buffer.from(JSON.stringify({ d: defi, u: userId, exp: Date.now() + DUREE_DEFI_MS })).toString("base64url");
  return `${corps}.${hmac(`cle:${corps}`)}`;
}

export function lireDefi(jeton) {
  const [corps, signature] = String(jeton || "").split(".");
  if (!corps || !signature) return null;
  const attendu = hmac(`cle:${corps}`);
  if (attendu.length !== signature.length || !crypto.timingSafeEqual(Buffer.from(attendu), Buffer.from(signature))) return null;
  try {
    const v = JSON.parse(Buffer.from(corps, "base64url").toString());
    return v.exp > Date.now() ? v : null;
  } catch {
    return null;
  }
}

// ---------- Domaine et origine de la requête ----------

// → { rpID, origine } d'après l'adresse par laquelle on utilise l'appli
export function domaineRequete(request) {
  const hote = (request.headers.get("x-forwarded-host") || request.headers.get("host") || "").split(",")[0].trim().toLowerCase();
  if (!/^[a-z0-9.-]+(:\d+)?$/.test(hote)) return null;
  const rpID = hote.replace(/:\d+$/, "");
  const local = rpID === "localhost" || rpID === "127.0.0.1";
  let proto = (request.headers.get("x-forwarded-proto") || "").split(",")[0].trim().toLowerCase();
  if (proto !== "http" && proto !== "https") proto = local ? "http" : "https";
  return { rpID, origine: `${proto}://${hote}` };
}

// Nom proposé pour la clé, d'après le navigateur
export function nomAppareil(agent = "") {
  const a = String(agent);
  if (/iPhone/i.test(a)) return "iPhone";
  if (/iPad/i.test(a)) return "iPad";
  if (/Android/i.test(a)) return /Mobile/i.test(a) ? "Téléphone Android" : "Tablette Android";
  if (/Macintosh|Mac OS X/i.test(a)) return "Mac";
  if (/Windows/i.test(a)) return "Ordinateur Windows";
  if (/CrOS/i.test(a)) return "Chromebook";
  if (/Linux/i.test(a)) return "Ordinateur Linux";
  return "Appareil";
}

// ---------- Création d'une clé (personne connectée) ----------

export async function listerCles(userId) {
  return prisma.cleAcces.findMany({
    where: { userId }, orderBy: { creeLe: "asc" },
    select: { id: true, nom: true, rpId: true, synchronisee: true, creeLe: true, utiliseeLe: true },
  });
}

// → { options, defi } ou { erreur }
export async function optionsCreation(session, request) {
  if (!session || session.role === "DEVELOPPEUR") return { erreur: "L'accès développeur n'a pas de clé d'accès." };
  const domaine = domaineRequete(request);
  if (!domaine) return { erreur: "Adresse de l'appli illisible." };
  const utilisateur = await prisma.user.findUnique({ where: { id: session.id }, select: { id: true, nom: true, courriel: true, actif: true } });
  if (!utilisateur?.actif) return { erreur: "Compte introuvable." };
  const cles = await prisma.cleAcces.findMany({ where: { userId: utilisateur.id }, select: { credentialId: true, transports: true, rpId: true } });
  if (cles.length >= MAX_CLES) return { erreur: `Tu as déjà ${MAX_CLES} clés d'accès : supprimes-en une d'abord.` };
  const { obtenirInfosEntreprise } = await import("./config");
  const entreprise = await obtenirInfosEntreprise();
  const options = await generateRegistrationOptions({
    rpName: entreprise.nomEntreprise || "kontrolshop",
    rpID: domaine.rpID,
    userName: utilisateur.courriel,
    userDisplayName: utilisateur.nom,
    userID: new TextEncoder().encode(utilisateur.id),
    attestationType: "none",
    // Une seule clé par appareil (ou par trousseau synchronisé)
    excludeCredentials: cles.filter((c) => c.rpId === domaine.rpID).map((c) => ({ id: c.credentialId, transports: c.transports ? c.transports.split(",") : undefined })),
    authenticatorSelection: { residentKey: "required", userVerification: "required" },
  });
  return { options, defi: scellerDefi(options.challenge, utilisateur.id) };
}

// → { ok, cle } ou { erreur }
export async function enregistrerCle(session, request, { reponse, nom }, jetonDefi) {
  const defi = lireDefi(jetonDefi);
  if (!defi || !session || defi.u !== session.id) return { erreur: "La demande a expiré. Recommence." };
  const domaine = domaineRequete(request);
  if (!domaine) return { erreur: "Adresse de l'appli illisible." };
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response: reponse, expectedChallenge: defi.d, expectedOrigin: domaine.origine, expectedRPID: domaine.rpID, requireUserVerification: true,
    });
  } catch (e) {
    return { erreur: `Clé refusée : ${e.message}` };
  }
  if (!verification.verified || !verification.registrationInfo) return { erreur: "Clé refusée." };
  const { credential, credentialBackedUp } = verification.registrationInfo;
  if (await prisma.cleAcces.findUnique({ where: { credentialId: credential.id } })) return { erreur: "Cette clé est déjà enregistrée." };
  const cle = await prisma.cleAcces.create({
    data: {
      userId: session.id,
      credentialId: credential.id,
      clePublique: Buffer.from(credential.publicKey),
      compteur: credential.counter || 0,
      transports: (reponse?.response?.transports || credential.transports || []).join(",") || null,
      nom: String(nom || "").trim().slice(0, 60) || nomAppareil(request.headers.get("user-agent")),
      rpId: domaine.rpID,
      synchronisee: Boolean(credentialBackedUp),
    },
    select: { id: true, nom: true },
  });
  return { ok: true, cle };
}

export async function renommerCle(userId, id, nom) {
  const n = String(nom || "").trim().slice(0, 60);
  if (!n) return { erreur: "Donne un nom à la clé." };
  const r = await prisma.cleAcces.updateMany({ where: { id, userId }, data: { nom: n } });
  return r.count ? { ok: true } : { erreur: "Clé introuvable." };
}

export async function supprimerCle(userId, id) {
  const r = await prisma.cleAcces.deleteMany({ where: { id, userId } });
  return r.count ? { ok: true } : { erreur: "Clé introuvable." };
}

// ---------- Connexion ----------

// L'appareil propose lui-même les clés de ce domaine (clés « découvrables »)
export async function optionsConnexion(request) {
  const domaine = domaineRequete(request);
  if (!domaine) return { erreur: "Adresse de l'appli illisible." };
  const options = await generateAuthenticationOptions({ rpID: domaine.rpID, userVerification: "required" });
  return { options, defi: scellerDefi(options.challenge) };
}

// → { utilisateur } (actif, avec ce qu'il faut pour ouvrir la session) ou { erreur }
export async function verifierConnexion(request, reponse, jetonDefi) {
  const defi = lireDefi(jetonDefi);
  if (!defi) return { erreur: "La demande a expiré. Réessaie." };
  const domaine = domaineRequete(request);
  if (!domaine) return { erreur: "Adresse de l'appli illisible." };
  const id = typeof reponse?.id === "string" ? reponse.id : "";
  const cle = id ? await prisma.cleAcces.findUnique({ where: { credentialId: id }, include: { user: { select: { id: true, nom: true, role: true, actif: true } } } }) : null;
  if (!cle) return { erreur: "Cette clé d'accès n'est pas reconnue ici. Elle a peut-être été supprimée : connecte-toi avec ton mot de passe." };
  if (!cle.user.actif) return { erreur: "Ce compte est désactivé." };
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response: reponse, expectedChallenge: defi.d, expectedOrigin: domaine.origine, expectedRPID: domaine.rpID,
      credential: { id: cle.credentialId, publicKey: new Uint8Array(cle.clePublique), counter: cle.compteur, transports: cle.transports ? cle.transports.split(",") : undefined },
      requireUserVerification: true,
    });
  } catch (e) {
    return { erreur: `Clé refusée : ${e.message}` };
  }
  if (!verification.verified) return { erreur: "Clé refusée." };
  await prisma.cleAcces.update({ where: { id: cle.id }, data: { compteur: verification.authenticationInfo.newCounter, utiliseeLe: new Date() } });
  return { utilisateur: cle.user };
}
