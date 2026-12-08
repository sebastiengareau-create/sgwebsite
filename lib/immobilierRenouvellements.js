// Saison des renouvellements (Immobilier → Baux) : tous les baux qui
// approchent de leur fin, en lot — nouveaux loyers proposés, avis de
// modification préparés et envoyés, réponses inscrites (dont « réputé
// accepté » après le délai d'un mois), puis les baux suivants créés.
// Les calculs (étapes, loyer suggéré) sont dans lib/immobilierCalculs.js.

import { prisma } from "./prisma";
import { genererDocumentBail, normaliserModele } from "./immobilier";
import { envoyerDocument, courrielConfigure } from "./immobilierCourriel";
import { demanderSignatures } from "./signatureImmo";
import { lirePourcentagesInscrits } from "./immobilierHausses";
import { etapeRenouvellement, datesRenouvellement, dureeMois } from "./immobilierCalculs";

const MAX_LOT = 100;
// « 1 040,50 » → 1040.5 ; invalide → NaN
const montantValide = (v) => {
  const n = Number(String(v ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
};
const pause = () => new Promise((ok) => setTimeout(ok, 600)); // limite de Resend : 2 envois par seconde

const SELECT_BAIL = {
  id: true, statut: true, dateDebut: true, dateFin: true, loyer: true, jourPaiement: true, nouveauLoyer: true, avisEnvoyeLe: true, reponseAvis: true, reponseAvisLe: true,
  logement: { select: { id: true, numero: true, type: true, immeuble: { select: { id: true, nom: true } } } },
  locataires: { select: { id: true, nom: true, courriel: true, jetonPortail: true }, orderBy: { nom: "asc" } },
};

// Tous les baux en cours à durée fixe, le pourcentage de base inscrit, et le
// dernier avis de modification de chaque bail (lien vers le PDF)
export async function donneesBaux() {
  const [baux, inscrits] = await Promise.all([
    prisma.bailImmo.findMany({ where: { statut: "ACTIF" }, select: SELECT_BAIL, orderBy: { dateFin: "asc" } }),
    lirePourcentagesInscrits(),
  ]);
  const avis = await prisma.documentImmo.findMany({
    where: { bailId: { in: baux.map((b) => b.id) }, genre: "AVIS_MODIFICATION" },
    select: { id: true, bailId: true, creeLe: true, signatures: { select: { statut: true } } }, orderBy: { creeLe: "desc" },
  });
  const avisDe = {};
  for (const d of avis) if (!avisDe[d.bailId]) avisDe[d.bailId] = { id: d.id, le: d.creeLe, signature: d.signatures.length > 0 };
  return { baux, inscrits, avisDe };
}

async function baux(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return { erreur: "Coche au moins un bail." };
  if (ids.length > MAX_LOT) return { erreur: `${MAX_LOT} baux au plus à la fois.` };
  const liste = await prisma.bailImmo.findMany({ where: { id: { in: ids.filter((x) => typeof x === "string") } }, select: { ...SELECT_BAIL, jourPaiement: true } });
  if (liste.length !== new Set(ids).size) return { erreur: "Bail introuvable." };
  return { liste };
}

// Nouveaux loyers proposés : [{ bailId, nouveauLoyer }] (vide : retiré) —
// seulement pour les baux dont l'avis n'est pas encore parti
export async function enregistrerNouveauxLoyers(entrees) {
  if (!Array.isArray(entrees)) return { erreur: "Rien à enregistrer." };
  const r = await baux(entrees.map((e) => e?.bailId));
  if (r.erreur) return r;
  const maj = [];
  for (const e of entrees) {
    const b = r.liste.find((x) => x.id === e.bailId);
    if (b.avisEnvoyeLe) return { erreur: `L'avis est déjà parti pour ${b.logement.immeuble.nom}, logement ${b.logement.numero} : le nouveau loyer se change dans la fiche du bail.` };
    const vide = e.nouveauLoyer === "" || e.nouveauLoyer == null;
    const montant = vide ? null : montantValide(e.nouveauLoyer);
    if (!vide && !(montant > 0)) return { erreur: `Nouveau loyer invalide pour le logement ${b.logement.numero}.` };
    maj.push(prisma.bailImmo.update({ where: { id: b.id }, data: { nouveauLoyer: montant } }));
  }
  await prisma.$transaction(maj);
  return { enregistres: maj.length };
}

// Avis de modification de plusieurs baux, préparés (PDF rangé dans les
// documents du bail, date d'envoi notée au bail) puis, selon mode :
//   SIGNATURE — par courriel, avec la réponse à signer en ligne ;
//   COURRIEL  — par courriel, PDF joint (réponse au portail ou par écrit) ;
//   PDF       — seulement préparés, à imprimer et poster ou remettre.
// Seulement les baux dont la période d'avis est ouverte, avec un nouveau loyer.
// → { prepares, envoyes, resultats: [{ bailId, ok, texte }] }
export async function envoyerAvisLot(ids, { mode = "PDF", creePar } = {}) {
  if (!["SIGNATURE", "COURRIEL", "PDF"].includes(mode)) return { erreur: "Mode d'envoi inconnu." };
  if (mode !== "PDF" && !courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY) : choisis « PDF à imprimer »." };
  const r = await baux(ids);
  if (r.erreur) return r;
  for (const b of r.liste) {
    const e = etapeRenouvellement(b);
    const nom = `${b.logement.immeuble.nom}, logement ${b.logement.numero}`;
    if (e?.code !== "A_ENVOYER") return { erreur: `${nom} : la période d'avis n'est pas ouverte (ou l'avis est déjà parti).` };
    if (!(b.nouveauLoyer > 0)) return { erreur: `${nom} : inscris d'abord le nouveau loyer proposé.` };
  }
  const resultats = [];
  let prepares = 0;
  let envoyes = 0;
  for (const [i, b] of r.liste.entries()) {
    if (i > 0 && mode !== "PDF") await pause();
    const g = await genererDocumentBail(b.id, "AVIS_MODIFICATION", { nouveauLoyer: b.nouveauLoyer, duree: String(dureeMois(b) || 12), autresModifications: "" }, creePar);
    if (g.erreur) { resultats.push({ bailId: b.id, ok: false, texte: g.erreur }); continue; }
    prepares += 1;
    if (mode === "PDF") { resultats.push({ bailId: b.id, ok: true, documentId: g.id, texte: "Avis prêt à imprimer" }); continue; }
    const avecCourriel = b.locataires.filter((l) => l.courriel);
    if (avecCourriel.length === 0) { resultats.push({ bailId: b.id, ok: false, documentId: g.id, texte: "Aucun locataire avec courriel : avis prêt à imprimer" }); continue; }
    const envoi = mode === "SIGNATURE"
      ? await demanderSignatures(g.id, { locataireIds: b.locataires.map((l) => l.id), locateur: false, envoyer: true, creePar })
      : await envoyerDocument(g.id, creePar);
    if (envoi?.erreur) resultats.push({ bailId: b.id, ok: false, documentId: g.id, texte: envoi.erreur });
    else { envoyes += 1; resultats.push({ bailId: b.id, ok: true, documentId: g.id, texte: mode === "SIGNATURE" ? "Envoyé, réponse à signer en ligne" : "Envoyé par courriel" }); }
  }
  return { prepares, envoyes, resultats };
}

// Réponse inscrite à la main pour plusieurs baux : { ids, reponse } — ou
// reponse « REPUTE » : « Accepte » pour les baux dont le délai de réponse est
// passé sans réponse (le silence vaut acceptation)
export async function inscrireReponses(ids, reponse) {
  const r = await baux(ids);
  if (r.erreur) return r;
  const code = reponse === "REPUTE" ? "ACCEPTE" : reponse;
  if (!["ACCEPTE", "REFUSE", "QUITTE"].includes(code)) return { erreur: "Réponse inconnue." };
  for (const b of r.liste) {
    if (!b.avisEnvoyeLe) return { erreur: `Aucun avis envoyé pour le logement ${b.logement.numero}.` };
    if (reponse === "REPUTE" && etapeRenouvellement(b)?.code !== "REPUTE") return { erreur: `Le logement ${b.logement.numero} n'est pas sans réponse après le délai d'un mois.` };
  }
  await prisma.bailImmo.updateMany({ where: { id: { in: r.liste.map((b) => b.id) } }, data: { reponseAvis: code } });
  return { inscrites: r.liste.length };
}

// ---------- Renouvellement d'un bail ----------

// Mentions du bail qui suivent au bail suivant ; la section G (loyer
// antérieur) ne vise qu'un nouveau locataire et ne suit pas
const MENTIONS_SUIVENT = [
  "accessoires", "usageMixte", "modePaiement", "lieuPaiement", "chequesPostdates", "chauffage", "animaux", "fumeur", "assuranceResponsabilite",
  "reglementRemisLe", "conditions", "immeubleNeuf", "hausseMaximaleF", "caution",
];

// Le bail actuel passe à « Terminé » et un nouveau bail commence le lendemain
// de sa fin, avec les mêmes locataires, services et jour de paiement. entree :
// { loyer, dateDebut, dateFin } (par défaut : nouveau loyer proposé, même
// durée). → { id } ou { erreur, statut }
export async function renouvelerBail(id, entree = {}) {
  const bail = await prisma.bailImmo.findUnique({ where: { id }, include: { locataires: { select: { id: true } } } });
  if (!bail) return { erreur: "Bail introuvable.", statut: 404 };
  if (bail.statut !== "ACTIF") return { erreur: "Seul un bail en cours se renouvelle." };
  if (!bail.dateFin) return { erreur: "Un bail à durée indéterminée ne se renouvelle pas : modifie son loyer." };
  const defaut = datesRenouvellement(bail);
  const r = normaliserModele("bail", {
    logementId: bail.logementId,
    dateDebut: entree.dateDebut || defaut.dateDebut.toISOString(),
    dateFin: entree.dateFin === "" ? "" : entree.dateFin || defaut.dateFin.toISOString(),
    loyer: entree.loyer ?? bail.nouveauLoyer ?? bail.loyer,
  }, { creation: true });
  if (r.erreur) return r;
  const nouveau = await prisma.$transaction(async (tx) => {
    await tx.bailImmo.update({ where: { id }, data: { statut: "TERMINE" } });
    return tx.bailImmo.create({
      data: {
        ...r.data, jourPaiement: bail.jourPaiement, services: bail.services,
        ...Object.fromEntries(MENTIONS_SUIVENT.map((k) => [k, bail[k]])),
        notes: `Renouvellement du bail précédent (loyer de ${bail.loyer.toFixed(2).replace(".", ",")} $).`,
        locataires: { connect: bail.locataires },
      },
    });
  });
  return { id: nouveau.id };
}

// Renouvelle plusieurs baux, chacun à son loyer suivant (nouveau loyer
// accepté ou réputé accepté, sinon le loyer actuel) → { renouveles, erreurs }
export async function renouvelerLot(ids) {
  const r = await baux(ids);
  if (r.erreur) return r;
  for (const b of r.liste) {
    const e = etapeRenouvellement(b);
    if (!e?.renouvelable) return { erreur: `Le logement ${b.logement.numero} (${b.logement.immeuble.nom}) n'est pas encore à renouveler, ou son locataire quitte.` };
  }
  let renouveles = 0;
  const erreurs = [];
  for (const b of r.liste) {
    const x = await renouvelerBail(b.id, { loyer: etapeRenouvellement(b).loyerSuivant });
    if (x.erreur) erreurs.push(`Logement ${b.logement.numero} : ${x.erreur}`);
    else renouveles += 1;
  }
  return { renouveles, erreurs };
}
