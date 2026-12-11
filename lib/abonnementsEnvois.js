// Documents envoyés aux clients des Abonnements, et bibliothèque de PDF
// explicatifs (menu Documents).
//
//   - Journal (EnvoiAbo) : chaque courriel parti vers un client — facture,
//     rappel, entente à signer, copie signée, lettre de bienvenue, document
//     de la bibliothèque — avec la preuve que le PDF a été produit (nom,
//     taille, empreinte SHA-256, copie du PDF) et l'identifiant du courriel
//     chez Resend, ou l'erreur s'il a été refusé. Paraît sur la fiche du
//     client (documentsDuClient, lib/abonnementsCalculs.js).
//   - Bibliothèque (DocumentAbo) : PDF ajoutés dans Abonnements → Documents
//     (marche à suivre, guide…), envoyés d'un coup à un ou plusieurs clients.

import crypto from "node:crypto";
import { prisma } from "./prisma";
import { obtenirInfosEntreprise } from "./config";
import { courrielConfigure, courrielValide, envoyerDocumentPdf } from "./courrielDocuments";
import { documentsDuClient } from "./abonnementsCalculs";

export const TAILLE_MAX_DOCUMENT = 15 * 1024 * 1024; // un PDF de la bibliothèque
export const TAILLE_MAX_ENVOI = 30 * 1024 * 1024; // pièces jointes d'un courriel (Resend : 40 Mo)

export const empreinteDe = (donnees) => crypto.createHash("sha256").update(Buffer.from(donnees)).digest("hex");
const texte = (v, max) => (String(v ?? "").trim() ? String(v).trim().slice(0, max) : null);

// Inscrit un envoi au journal. pdf : le PDF joint (sa taille et son
// empreinte sont notées ; sa copie gardée sauf garderPdf: false). Ne lance
// jamais d'erreur : un journal manqué n'annule pas un courriel parti.
export async function journaliserEnvoi({
  clientId, abonnementId = null, type, titre, sujet = null, a, pdf = null, nomFichier = null, garderPdf = true,
  factureId = null, ententeId = null, documentId = null, envoyePar = null, idCourriel = null, erreur = null,
}) {
  if (!clientId || !a) return null;
  const donnees = pdf ? Buffer.from(pdf) : null;
  return prisma.envoiAbo.create({
    data: {
      clientId, abonnementId, type, titre: String(titre).slice(0, 300), sujet: texte(sujet, 300), a: String(a).slice(0, 200),
      statut: erreur ? "ECHEC" : "ENVOYE", erreur: erreur ? String(erreur).slice(0, 500) : null, idCourriel,
      nomFichier: donnees ? nomFichier : null, taille: donnees ? donnees.length : null, empreinte: donnees ? empreinteDe(donnees) : null,
      pdf: donnees && garderPdf ? donnees : null, factureId, ententeId, documentId, envoyePar,
    },
    select: { id: true },
  }).catch((e) => {
    console.error("Journal des envois (Abonnements) :", e.message || e);
    return null;
  });
}

// Envoie un courriel avec ses PDF et l'inscrit au journal (réussi ou non).
// journal : champs de journaliserEnvoi (sans a, sujet, pdf). Lance l'erreur
// de Resend après l'avoir notée, comme envoyerDocumentPdf.
export async function envoyerEtJournaliser({ a, sujet, texte: corps, entreprise, pdf, nomFichier, journal }) {
  try {
    const { id } = await envoyerDocumentPdf({ a, sujet, texte: corps, entreprise, pdf, nomFichier });
    await journaliserEnvoi({ ...journal, a, sujet, pdf, nomFichier, idCourriel: id });
    return { id };
  } catch (e) {
    await journaliserEnvoi({ ...journal, a, sujet, pdf, nomFichier, erreur: e.message || String(e) });
    throw e;
  }
}

// ---------- Fiche du client ----------

// Ce qui a été envoyé au client, pour sa fiche
export async function documentsClient(clientId) {
  const [envois, factures, abonnements] = await Promise.all([
    prisma.envoiAbo.findMany({
      where: { clientId }, orderBy: { envoyeLe: "desc" }, take: 300,
      select: {
        id: true, type: true, titre: true, a: true, statut: true, erreur: true, envoyeLe: true, nomFichier: true, taille: true, empreinte: true,
        factureId: true, ententeId: true, documentId: true, abonnementId: true, envoyePar: true, pdf: false,
      },
    }),
    prisma.factureAbonnement.findMany({ where: { clientId }, select: { id: true, numero: true, envoyeeLe: true, envoyeeA: true, rappelEnvoyeLe: true } }),
    prisma.abonnement.findMany({
      where: { clientId },
      select: {
        id: true,
        ententes: { select: { id: true, titre: true, abonnementId: true, statut: true, demandeLe: true, reponduLe: true, courriel: true, empreinte: true, empreinteSignee: true } },
        acces: { select: { abonnementId: true, envoyeeLe: true, envoyeeA: true, envoyeePar: true } },
      },
    }),
  ]);
  // Les envois qui ont gardé une copie du PDF (sans charger les copies)
  const avecPdf = new Set((await prisma.envoiAbo.findMany({ where: { clientId, pdf: { not: null } }, select: { id: true } })).map((x) => x.id));
  return documentsDuClient({
    envois: envois.map((e) => ({ ...e, aPdf: avecPdf.has(e.id) })),
    factures,
    ententes: abonnements.flatMap((x) => x.ententes),
    acces: abonnements.map((x) => x.acces).filter(Boolean).map((x) => ({ ...x, envoyePar: x.envoyeePar })),
  });
}

// ---------- Bibliothèque ----------

export async function listerDocuments() {
  const docs = await prisma.documentAbo.findMany({
    orderBy: { creeLe: "desc" },
    select: {
      id: true, titre: true, description: true, nomFichier: true, taille: true, empreinte: true, creePar: true, creeLe: true,
      envois: { where: { statut: "ENVOYE" }, orderBy: { envoyeLe: "desc" }, select: { id: true, envoyeLe: true, a: true, client: { select: { id: true, nom: true } } } },
    },
  });
  return docs;
}

// Fichier reçu (FormData) → { donnees, nomFichier } ou { erreur }
async function lireFichierPdf(fichier) {
  if (!fichier || typeof fichier === "string" || typeof fichier.arrayBuffer !== "function") return { erreur: "Choisissez un fichier PDF." };
  const donnees = Buffer.from(await fichier.arrayBuffer());
  if (!donnees.length) return { erreur: "Le fichier est vide." };
  if (donnees.length > TAILLE_MAX_DOCUMENT) return { erreur: "Fichier trop volumineux (15 Mo maximum)." };
  if (donnees.subarray(0, 5).toString("latin1") !== "%PDF-") return { erreur: "Ce fichier n'est pas un PDF." };
  const nom = String(fichier.name || "document.pdf").replace(/[\\/:*?"<>|\r\n]+/g, "-").trim().slice(0, 150) || "document.pdf";
  return { donnees, nomFichier: /\.pdf$/i.test(nom) ? nom : `${nom}.pdf` };
}

// formulaire : FormData { fichier, titre, description } → { document } ou { erreur }
export async function ajouterDocument(formulaire, creePar) {
  const f = await lireFichierPdf(formulaire?.get("fichier"));
  if (f.erreur) return f;
  const titre = texte(formulaire.get("titre"), 200) || f.nomFichier.replace(/\.pdf$/i, "").replace(/[-_]+/g, " ");
  const document = await prisma.documentAbo.create({
    data: { titre, description: texte(formulaire.get("description"), 1000), nomFichier: f.nomFichier, taille: f.donnees.length, empreinte: empreinteDe(f.donnees), donnees: f.donnees, creePar },
    select: { id: true },
  });
  return { document };
}

// { titre, description } ou FormData avec un nouveau fichier (remplace le PDF)
export async function modifierDocument(id, entree) {
  const doc = await prisma.documentAbo.findUnique({ where: { id }, select: { id: true } });
  if (!doc) return { erreur: "Document introuvable.", status: 404 };
  const lire = (c) => (typeof entree?.get === "function" ? entree.get(c) : entree?.[c]);
  const data = {};
  if (lire("titre") !== undefined && lire("titre") !== null) {
    data.titre = texte(lire("titre"), 200);
    if (!data.titre) return { erreur: "Le titre est obligatoire." };
  }
  if (lire("description") !== undefined && lire("description") !== null) data.description = texte(lire("description"), 1000);
  const fichier = lire("fichier");
  if (fichier && typeof fichier !== "string") {
    const f = await lireFichierPdf(fichier);
    if (f.erreur) return f;
    Object.assign(data, { nomFichier: f.nomFichier, taille: f.donnees.length, empreinte: empreinteDe(f.donnees), donnees: f.donnees });
  }
  await prisma.documentAbo.update({ where: { id }, data });
  return { ok: true };
}

// Le journal garde le titre et l'empreinte de ce qui a été envoyé
export async function supprimerDocument(id) {
  const r = await prisma.documentAbo.deleteMany({ where: { id } });
  return r.count ? { ok: true } : { erreur: "Document introuvable.", status: 404 };
}

// Courriel où envoyer à un client : le sien, sinon le courriel de
// facturation d'un de ses abonnements
async function courrielClient(clientId) {
  const c = await prisma.client.findUnique({
    where: { id: clientId },
    select: { id: true, nom: true, courriel: true, abonnements: { orderBy: [{ statut: "asc" }, { creeLe: "desc" }], select: { id: true, statut: true, contactNom: true, contactCourriel: true } } },
  });
  if (!c) return null;
  const abo = c.abonnements.find((x) => x.statut === "ACTIF") || c.abonnements[0] || null;
  const a = [abo?.contactCourriel, c.courriel].find(courrielValide) || null;
  return { client: c, abonnement: abo, a, contact: abo?.contactNom || c.nom };
}

// Envoie des documents de la bibliothèque à des clients : un courriel par
// client, avec tous les documents choisis en pièces jointes.
// entree : { documentIds, clientIds, message, a (un seul client : autre courriel) }
// → { envoyes: [{ clientId, nom, a }], echecs: [{ clientId, nom, erreur }] } ou { erreur }
export async function envoyerDocuments(entree, envoyePar) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const documentIds = [...new Set((Array.isArray(entree?.documentIds) ? entree.documentIds : []).map(String))].slice(0, 20);
  const clientIds = [...new Set((Array.isArray(entree?.clientIds) ? entree.clientIds : []).map(String))].slice(0, 200);
  if (!documentIds.length) return { erreur: "Choisissez au moins un document." };
  if (!clientIds.length) return { erreur: "Choisissez au moins un client." };
  const autre = texte(entree.a, 200);
  if (autre && (!courrielValide(autre) || clientIds.length > 1)) return { erreur: clientIds.length > 1 ? "Un autre courriel ne se donne que pour un seul client." : "Courriel invalide." };
  const docs = await prisma.documentAbo.findMany({ where: { id: { in: documentIds } } });
  if (docs.length !== documentIds.length) return { erreur: "Un des documents n'existe plus." };
  const ordre = documentIds.map((id) => docs.find((d) => d.id === id));
  if (ordre.reduce((t, d) => t + d.taille, 0) > TAILLE_MAX_ENVOI) return { erreur: "Ces documents dépassent 30 Mo ensemble : envoyez-les en deux fois." };
  const message = texte(entree.message, 3000);
  const entreprise = await obtenirInfosEntreprise();
  const envoyes = [];
  const echecs = [];
  for (const [i, clientId] of clientIds.entries()) {
    const dest = await courrielClient(clientId);
    if (!dest) { echecs.push({ clientId, nom: "?", erreur: "Client introuvable." }); continue; }
    const a = autre || dest.a;
    if (!a) { echecs.push({ clientId, nom: dest.client.nom, erreur: "Aucun courriel valide (fiche du client ou courriel de facturation)." }); continue; }
    if (i > 0) await new Promise((ok) => setTimeout(ok, 600)); // limite de Resend : 2 envois par seconde
    const plusieurs = ordre.length > 1;
    const sujet = plusieurs ? `Documents — ${entreprise.nomEntreprise}` : `${ordre[0].titre} — ${entreprise.nomEntreprise}`;
    const corps = [
      `Bonjour ${dest.contact},`, "",
      plusieurs ? "Vous trouverez ci-joints les documents suivants :" : `Vous trouverez ci-joint le document « ${ordre[0].titre} ».`,
      ...(plusieurs ? ordre.map((d) => `- ${d.titre}`) : []),
      ...(message ? ["", message] : []),
      "", "Pour toute question, répondez simplement à ce courriel" + (entreprise.telephone ? ` ou appelez au ${entreprise.telephone}.` : "."),
      "", ...[entreprise.personneResponsable, entreprise.nomEntreprise].filter(Boolean),
    ].join("\n");
    const journal = (d, extra) => journaliserEnvoi({
      clientId, abonnementId: dest.abonnement?.id || null, type: "DOCUMENT", titre: d.titre, sujet, a, pdf: d.donnees, nomFichier: d.nomFichier, garderPdf: false, documentId: d.id, envoyePar, ...extra,
    });
    try {
      const { id } = await envoyerDocumentPdf({ a, sujet, texte: corps, entreprise, pieces: ordre.map((d) => ({ pdf: d.donnees, nomFichier: d.nomFichier })) });
      for (const d of ordre) await journal(d, { idCourriel: id });
      envoyes.push({ clientId, nom: dest.client.nom, a });
    } catch (e) {
      for (const d of ordre) await journal(d, { erreur: e.message || String(e) });
      echecs.push({ clientId, nom: dest.client.nom, erreur: e.message || String(e) });
    }
  }
  return { envoyes, echecs };
}

// Nom de fichier pour l'en-tête HTTP (lettres sans accents, sans guillemets)
export const nomFichierHttp = (nom) => String(nom || "document.pdf").normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\]/g, "").trim() || "document.pdf";
