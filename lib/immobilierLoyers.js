// Loyers de l'Immobilier : encaissement de plusieurs comptes d'un coup
// (Loyers du mois → cocher, « Payés »), relances d'un retard (rappel par
// courriel, rappel ou mise en demeure en PDF) et rappel groupé aux comptes
// en retard qui n'en ont pas encore eu.

import { prisma } from "./prisma";
import { comptesDesBaux } from "./immobilier";
import { periodeImmoBloquee, synchroniserComptaImmo } from "./immobilierCompta";
import { envoyerReleve, courrielConfigure } from "./immobilierCourriel";
import { MODES_PAIEMENT } from "./immobilierCalculs";

const MAX_LOT = 200;
const arrondi2 = (x) => Math.round(x * 100) / 100;
const dateValide = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00Z`).getTime());

// Paiements de plusieurs baux, tous à la même date : liste [{ bailId,
// montant, mode }]. Tout ou rien. → { crees, ids, avertissement } ou { erreur }
export async function inscrirePaiementsLot(liste, { date, creePar }) {
  if (!Array.isArray(liste) || liste.length === 0) return { erreur: "Coche au moins un compte." };
  if (liste.length > MAX_LOT) return { erreur: `${MAX_LOT} comptes au plus à la fois.` };
  if (!dateValide(date)) return { erreur: "Date invalide." };
  const jour = new Date(`${date}T12:00:00Z`);
  const lignes = [];
  const vus = new Set();
  for (const x of liste) {
    const bailId = typeof x?.bailId === "string" ? x.bailId : "";
    const montant = arrondi2(Number(x?.montant));
    if (!bailId || vus.has(bailId)) return { erreur: "Compte en double ou introuvable." };
    if (!(montant > 0 && montant <= 1000000)) return { erreur: "Montant invalide." };
    const mode = MODES_PAIEMENT.some((m) => m.code === x.mode) ? x.mode : "VIREMENT";
    vus.add(bailId);
    lignes.push({ bailId, montant, mode });
  }
  if ((await prisma.bailImmo.count({ where: { id: { in: [...vus] } } })) !== vus.size) return { erreur: "Bail introuvable." };
  const bloquee = await periodeImmoBloquee({ anciennes: [], nouvelles: [jour] });
  if (bloquee) return { erreur: bloquee, statut: 423 };
  const crees = await prisma.$transaction(lignes.map((l) => prisma.paiementImmo.create({ data: { ...l, date: jour, creePar }, select: { id: true } })));
  // Automatisations « un paiement de loyer est inscrit » (reçu par courriel…)
  const { declencherImmo } = await import("./immobilierRegles");
  for (const p of crees) await declencherImmo("PAIEMENT_RECU", { paiementId: p.id });
  const r = await synchroniserComptaImmo({ creePar });
  return { crees: crees.length, ids: crees.map((p) => p.id), ...(r?.erreurs?.length ? { avertissement: `Comptabilité : ${r.erreurs.join(" · ")}` } : {}) };
}

// ---------- Relances d'un retard ----------

const GENRES_RELANCE = { RAPPEL_RETARD: "Rappel", MISE_EN_DEMEURE: "Mise en demeure" };

// Relances faites depuis le début du retard de chaque bail : { [bailId]:
// [{ quoi, le, courriel }] }, la plus récente d'abord. quoi : « Rappel » ou
// « Mise en demeure » ; courriel : envoyée par courriel (sinon PDF préparé,
// remis en main propre ou par la poste). comptes : { [bailId]: etatCompte }
export async function relancesDesBaux(comptes) {
  const dus = Object.entries(comptes).filter(([, c]) => c.enRetard > 0.005 && c.depuis);
  if (dus.length === 0) return {};
  const ids = dus.map(([id]) => id);
  const depuisDe = Object.fromEntries(dus.map(([id, c]) => [id, new Date(c.depuis)]));
  const plusAncien = new Date(Math.min(...Object.values(depuisDe).map((d) => d.getTime())));
  const [envois, documents] = await Promise.all([
    prisma.envoiImmo.findMany({ where: { bailId: { in: ids }, erreur: null, date: { gte: plusAncien }, OR: [{ type: "RAPPEL" }, { documentId: { not: null } }] }, select: { bailId: true, type: true, date: true, documentId: true } }),
    prisma.documentImmo.findMany({ where: { bailId: { in: ids }, genre: { in: Object.keys(GENRES_RELANCE) }, creeLe: { gte: plusAncien } }, select: { id: true, bailId: true, genre: true, creeLe: true } }),
  ]);
  const envoyes = new Set(envois.filter((e) => e.documentId).map((e) => e.documentId));
  const parBail = {};
  const ajouter = (bailId, quoi, le, courriel) => {
    if (new Date(le) < depuisDe[bailId]) return;
    (parBail[bailId] ||= []).push({ quoi, le: new Date(le).toISOString(), courriel });
  };
  for (const e of envois) if (e.type === "RAPPEL") ajouter(e.bailId, "Rappel", e.date, true);
  for (const d of documents) ajouter(d.bailId, GENRES_RELANCE[d.genre], d.creeLe, envoyes.has(d.id));
  for (const l of Object.values(parBail)) l.sort((a, b) => b.le.localeCompare(a.le));
  return parBail;
}

// Rappel par courriel (relevé de compte joint) à chaque bail en retard qui
// n'a eu aucune relance depuis le début de son retard → { baux, envoyes,
// sansCourriel }
export async function envoyerRappelsSansRelance(envoyePar) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const comptes = await comptesDesBaux();
  const relances = await relancesDesBaux(comptes);
  const ids = Object.entries(comptes).filter(([id, c]) => c.enRetard > 0.005 && !relances[id]?.length).map(([id]) => id);
  let baux = 0;
  let envoyes = 0;
  let sansCourriel = 0;
  for (const [i, id] of ids.entries()) {
    if (i > 0) await new Promise((ok) => setTimeout(ok, 600)); // limite de Resend : 2 envois par seconde
    const r = await envoyerReleve(id, envoyePar, { rappel: true });
    if (r.erreur) { sansCourriel += 1; continue; }
    if (r.envoyes > 0) baux += 1;
    envoyes += r.envoyes;
  }
  return { baux, envoyes, sansCourriel };
}
