// Assemblées des copropriétaires (Copropriété → Assemblées) — côté serveur.
// Calculs purs (voix, quorum, majorités, délais) : lib/assembleesCalculs.js ;
// PDF (avis de convocation avec procuration, procès-verbal) : lib/pdfCopro.js.
//
//  - une assemblée réunit toute la copropriété ou un bâtiment (batimentId) ;
//    les unités convoquées sont celles de ce bâtiment, ou toutes ;
//  - l'avis de convocation part par courriel à chaque copropriétaire actuel
//    (une fois par personne, même s'il a plusieurs unités) et se range dans
//    les documents, catégorie « Avis et communications », visible au portail ;
//    l'assemblée est alors « Convoquée » (aussi à la main : avis remis en
//    main propre ou par la poste) ;
//  - registre des présences et votes gardés dans l'assemblée (presences,
//    votes de chaque point) ; le retard des charges qui prive du droit de
//    vote est figé quand l'assemblée est tenue (presences[uniteId].compte) ;
//  - le procès-verbal se range dans les documents, catégorie « Procès-verbaux
//    des assemblées », visible au portail, et l'assemblée est « Tenue ».
import { prisma } from "./prisma";
import { obtenirInfosEntreprise } from "./config";
import { envoyerDocumentPdf, courrielConfigure, courrielValide } from "./courrielDocuments";
import { convocationAssembleePdf, procesVerbalAssembleePdf } from "./pdfCopro";
import { comptesDesUnites, nouveauJeton, lienPortail } from "./copropriete";
import { corps } from "./coproprieteDocuments";
import { libelleUnite, dateLisible } from "./coproprieteCalculs";
import {
  TYPES_ASSEMBLEE, STATUTS_ASSEMBLEE, PRESENCES, CHOIX_VOTE, MAJORITES, ORDRE_DU_JOUR_ANNUELLE, ORDRE_DU_JOUR_EXTRAORDINAIRE,
  electeurs, dateAssemblee, joursAvant, aFaireAssemblee, presencesEffectives, votesEffectifs, etatDistance, peutVoterADistance,
} from "./assembleesCalculs";

const trouver = (liste, code) => liste.some((x) => x.code === code);
const texte = (v, max) => String(v ?? "").trim().slice(0, max) || null;
const HEURE = /^([01]?\d|2[0-3]):[0-5]\d$/;
const heure = (v) => {
  const t = String(v ?? "").trim();
  if (!t) return { valeur: null };
  return HEURE.test(t) ? { valeur: t.padStart(5, "0") } : { erreur: "Heure invalide (ex. 19:00)." };
};
const numeroNaturel = (a, b) => String(a).localeCompare(String(b), "fr", { numeric: true });

// ---------- Validation ----------

// Champs modifiables d'une assemblée → { data } ou { erreur }
async function validerAssemblee(entree, { creation = false } = {}) {
  const data = {};
  if (entree.type !== undefined || creation) {
    const type = entree.type || "ANNUELLE";
    if (!trouver(TYPES_ASSEMBLEE, type)) return { erreur: "Type d'assemblée invalide." };
    data.type = type;
  }
  if (entree.titre !== undefined || creation) {
    data.titre = texte(entree.titre, 200);
    if (!data.titre && !creation) return { erreur: "Indique le titre de l'assemblée." };
  }
  if (entree.date !== undefined || creation) {
    if (!/^\d{4}-\d{2}-\d{2}/.test(entree.date || "")) return { erreur: "Indique la date de l'assemblée." };
    data.date = new Date(`${String(entree.date).slice(0, 10)}T12:00:00Z`);
  }
  for (const champ of ["heure", "ouverteA", "leveeA"]) {
    if (entree[champ] === undefined) continue;
    const h = heure(entree[champ]);
    if (h.erreur) return { erreur: h.erreur };
    data[champ] = h.valeur;
  }
  if (entree.lieu !== undefined) data.lieu = texte(entree.lieu, 300);
  if (entree.voteDistance !== undefined) data.voteDistance = Boolean(entree.voteDistance);
  if (entree.lienVisio !== undefined) {
    data.lienVisio = texte(entree.lienVisio, 500);
    if (data.lienVisio && !/^https:\/\/[^\s]+$/i.test(data.lienVisio)) return { erreur: "Le lien de la réunion doit commencer par https://" };
  }
  if (entree.president !== undefined) data.president = texte(entree.president, 120);
  if (entree.secretaire !== undefined) data.secretaire = texte(entree.secretaire, 120);
  if (entree.notes !== undefined) data.notes = texte(entree.notes, 8000);
  if (entree.statut !== undefined) {
    if (!trouver(STATUTS_ASSEMBLEE, entree.statut)) return { erreur: "Statut invalide." };
    data.statut = entree.statut;
  }
  if (entree.batimentId !== undefined) {
    if (!entree.batimentId) data.batimentId = null;
    else {
      const b = await prisma.batimentCopro.findUnique({ where: { id: String(entree.batimentId) }, select: { id: true } });
      if (!b) return { erreur: "Bâtiment introuvable." };
      data.batimentId = b.id;
    }
  }
  return { data };
}

// Une ligne du registre : { presence, mandataire, voteRetabli } (le reste est ignoré)
function lignePresence(x = {}) {
  const presence = trouver(PRESENCES, x.presence) ? x.presence : "ABSENT";
  const ligne = { presence };
  if (presence === "PROCURATION" && x.mandataire) ligne.mandataire = String(x.mandataire).trim().slice(0, 120);
  if (x.voteRetabli) ligne.voteRetabli = true;
  return ligne;
}

// Votes d'un point : { [uniteId]: "POUR" | "CONTRE" | "ABSTENTION" }, sans le reste
function nettoyerVotes(votes, idsUnites) {
  const ok = {};
  if (!votes || typeof votes !== "object") return ok;
  for (const [id, choix] of Object.entries(votes)) {
    if (idsUnites.has(id) && trouver(CHOIX_VOTE, choix)) ok[id] = choix;
  }
  return ok;
}

function validerPoint(entree, { creation = false } = {}) {
  const data = {};
  if (entree.titre !== undefined || creation) {
    data.titre = texte(entree.titre, 200);
    if (!data.titre) return { erreur: "Indique le titre du point." };
  }
  if (entree.description !== undefined) data.description = texte(entree.description, 4000);
  if (entree.decision !== undefined) data.decision = texte(entree.decision, 8000);
  if (entree.vote !== undefined) data.vote = Boolean(entree.vote);
  if (entree.voteOuvert !== undefined) data.voteOuvert = Boolean(entree.voteOuvert);
  if (entree.majorite !== undefined) {
    if (!trouver(MAJORITES, entree.majorite)) return { erreur: "Majorité invalide." };
    data.majorite = entree.majorite;
  }
  return { data };
}

// ---------- Lecture ----------

// Unités convoquées : celles du bâtiment, ou toutes → [{ id, numero,
// quotePart, libelle, batiment, proprietaires: [{ id, nom, courriel }] }],
// par bâtiment puis par numéro
export async function unitesConvoquees(batimentId = null) {
  const unites = await prisma.uniteCopro.findMany({
    where: batimentId ? { batimentId } : {},
    select: {
      id: true, numero: true, quotePart: true, batimentId: true, batiment: { select: { nom: true } },
      proprietes: { where: { dateFin: null }, select: { coproprietaire: { select: { id: true, nom: true, courriel: true } } } },
    },
  });
  const plusieurs = new Set(unites.map((u) => u.batimentId || "")).size > 1;
  return unites
    .sort((a, b) => (a.batiment?.nom || "").localeCompare(b.batiment?.nom || "", "fr") || numeroNaturel(a.numero, b.numero))
    .map((u) => {
      const vus = new Set();
      const proprietaires = u.proprietes.map((p) => p.coproprietaire).filter((c) => !vus.has(c.id) && vus.add(c.id));
      return { id: u.id, numero: u.numero, quotePart: u.quotePart, batiment: u.batiment, libelle: libelleUnite(u, plusieurs), proprietaires };
    });
}

// Comptes des unités le jour de l'assemblée (aujourd'hui tant qu'elle est à
// venir) : charges et paiements inscrits jusqu'à ce jour-là
async function comptesAuJour(unites, a, maintenant = new Date()) {
  const where = { uniteId: { in: unites.map((u) => u.id) } };
  const fin = new Date(`${new Date(a.date).toISOString().slice(0, 10)}T23:59:59Z`);
  return fin < maintenant ? comptesDesUnites({ ...where, date: { lte: fin } }, fin) : comptesDesUnites(where, maintenant);
}

const INCLURE = {
  batiment: { select: { id: true, nom: true } },
  points: { orderBy: [{ ordre: "asc" }, { id: "asc" }], include: { votesDistance: { select: { uniteId: true, choix: true, nom: true, modifieLe: true } } } },
  participations: { select: { uniteId: true, nom: true, creeLe: true } },
};

// Points avec leurs votes effectifs (en salle, remplacés par le vote à
// distance de la même unité) : votes, votesSalle (le registre de la salle),
// distance ({ [uniteId]: { choix, nom, le } }) et nbDistance
function pointsEffectifs(points) {
  return points.map(({ votesDistance = [], ...p }) => ({
    ...p,
    votesSalle: p.votes || {},
    votes: votesEffectifs(p.votes, votesDistance),
    distance: Object.fromEntries(votesDistance.map((v) => [v.uniteId, { choix: v.choix, nom: v.nom, le: v.modifieLe }])),
    nbDistance: votesDistance.length,
  }));
}

// L'assemblée, ses points, les unités convoquées et les électeurs (voix,
// présence, droit de vote) → { a, points, unites, liste, comptes } ou null.
// a.presences et les votes des points sont les registres effectifs (salle et
// distance) ; a.presencesSalle et point.votesSalle, ceux de la salle seule.
export async function chargerAssemblee(id) {
  const brute = await prisma.assembleeCopro.findUnique({ where: { id }, include: INCLURE });
  if (!brute) return null;
  const { participations = [], ...reste } = brute;
  const a = {
    ...reste, presencesSalle: brute.presences || {}, presences: presencesEffectives(brute.presences, participations),
    distance: Object.fromEntries(participations.map((p) => [p.uniteId, { nom: p.nom, le: p.creeLe }])),
    points: pointsEffectifs(brute.points),
  };
  const unites = await unitesConvoquees(a.batimentId);
  const presences = a.presences || {};
  let comptes = await comptesAuJour(unites, a);
  // Assemblée tenue : le retard de chacun tel qu'il était ce jour-là
  if (a.statut === "TENUE") comptes = Object.fromEntries(unites.map((u) => [u.id, presences[u.id]?.compte || comptes[u.id]]));
  const liste = electeurs(unites, presences, comptes);
  // Le retard de chaque unité (droit de vote), pour les calculs de l'écran
  const retards = Object.fromEntries(Object.entries(comptes).filter(([, c]) => c).map(([id, c]) => [id, { enRetard: c.enRetard || 0, joursRetard: c.joursRetard || 0 }]));
  return { a, points: a.points, unites, liste, comptes: retards };
}

// Liste des assemblées, les prochaines d'abord (les plus proches en tête),
// puis les passées (les plus récentes en tête), avec leur « À faire »
export async function listeAssemblees(maintenant = new Date()) {
  const toutes = await prisma.assembleeCopro.findMany({
    include: { batiment: { select: { id: true, nom: true } }, _count: { select: { points: true } }, points: { where: { vote: true }, select: { id: true } } },
    orderBy: { date: "desc" },
  });
  const avec = toutes.map(({ points, _count, ...a }) => ({
    ...a, nbPoints: _count.points, nbVotes: points.length, reste: joursAvant(a, maintenant),
    aFaire: aFaireAssemblee(a, { nbPoints: _count.points, maintenant }),
  }));
  const aVenir = avec.filter((a) => a.reste >= 0 && a.statut !== "TENUE" && a.statut !== "ANNULEE").sort((x, y) => x.reste - y.reste);
  return [...aVenir, ...avec.filter((a) => !aVenir.includes(a))];
}

// Assemblées pas encore tenues ni annulées, la plus proche d'abord, avec
// leur « À faire » (tableau de bord, avis aux gestionnaires)
export async function assembleesOuvertes(maintenant = new Date()) {
  const ouvertes = await prisma.assembleeCopro.findMany({
    where: { statut: { in: ["PREPARATION", "CONVOQUEE"] } },
    select: { id: true, titre: true, type: true, date: true, heure: true, lieu: true, statut: true, convoqueeLe: true, batiment: { select: { nom: true } }, _count: { select: { points: true } } },
    orderBy: { date: "asc" },
  });
  return ouvertes.map(({ _count, ...a }) => ({ ...a, nbPoints: _count.points, reste: joursAvant(a, maintenant), aFaire: aFaireAssemblee(a, { nbPoints: _count.points, maintenant }) }));
}

// « À faire » des assemblées : [{ id, titre, date, cle, niveau, quoi, detail }]
export async function aFaireDesAssemblees(maintenant = new Date()) {
  return (await assembleesOuvertes(maintenant)).flatMap((a) => a.aFaire.map((x) => ({ ...x, id: a.id, titre: a.titre, date: a.date })));
}

// ---------- Création et modification ----------

// Ordre du jour de départ selon le type
const departOrdreDuJour = (type) => (type === "EXTRAORDINAIRE" ? ORDRE_DU_JOUR_EXTRAORDINAIRE : ORDRE_DU_JOUR_ANNUELLE)
  .map(([titre, vote, majorite, description], i) => ({ ordre: i + 1, titre, vote: Boolean(vote), majorite: majorite || "SIMPLE", description: description || null }));

// → { assemblee } ou { erreur }
export async function creerAssemblee(entree, creePar) {
  const v = await validerAssemblee(entree, { creation: true });
  if (v.erreur) return v;
  const data = v.data;
  const type = TYPES_ASSEMBLEE.find((t) => t.code === data.type);
  if (!data.titre) data.titre = `${type.label} ${data.date.getUTCFullYear()}`;
  const assemblee = await prisma.assembleeCopro.create({
    data: { ...data, creePar: creePar || null, points: entree.ordreDuJour === false ? undefined : { create: departOrdreDuJour(data.type) } },
    select: { id: true },
  });
  return { assemblee };
}

// Le retard de chaque unité convoquée, figé dans le registre quand
// l'assemblée est tenue (le droit de vote ne change plus après coup)
async function presencesFigees(a) {
  const unites = await unitesConvoquees(a.batimentId);
  const comptes = await comptesAuJour(unites, a);
  const participations = await prisma.participationDistanceCopro.findMany({ where: { assembleeId: a.id }, select: { uniteId: true } });
  const presences = presencesEffectives(a.presences, participations);
  for (const u of unites) {
    const c = comptes[u.id];
    presences[u.id] = { ...lignePresence(presences[u.id]), compte: { enRetard: c?.enRetard || 0, joursRetard: c?.joursRetard || 0 } };
  }
  return presences;
}

// entree : champs de l'assemblée, et au besoin
//   presence : { uniteId, presence, mandataire, voteRetabli } (une ligne du registre)
//   presences : { [uniteId]: {...} } (tout le registre, ex. « tous absents »)
// → { ok } ou { erreur }
export async function modifierAssemblee(id, entree) {
  const a = await prisma.assembleeCopro.findUnique({ where: { id } });
  if (!a) return { erreur: "Assemblée introuvable.", status: 404 };
  const v = await validerAssemblee(entree);
  if (v.erreur) return v;
  const data = v.data;
  const unites = entree.presence || entree.presences || data.batimentId !== undefined ? await unitesConvoquees(data.batimentId !== undefined ? data.batimentId : a.batimentId) : null;
  const ids = new Set((unites || []).map((u) => u.id));
  // Une unité inscrite à distance remise « Absent » (ou tout le registre
  // remis à zéro) : son inscription à distance est retirée
  if (entree.presences && typeof entree.presences === "object") {
    await prisma.participationDistanceCopro.deleteMany({ where: { assembleeId: id, uniteId: { notIn: Object.keys(entree.presences) } } });
  } else if (entree.presence?.uniteId && (entree.presence.presence || "ABSENT") === "ABSENT") {
    await prisma.participationDistanceCopro.deleteMany({ where: { assembleeId: id, uniteId: entree.presence.uniteId } });
  }
  if (entree.voteDistance === false || data.statut === "ANNULEE") await prisma.pointAssembleeCopro.updateMany({ where: { assembleeId: id }, data: { voteOuvert: false } });
  if (entree.presences && typeof entree.presences === "object") {
    const actuelles = a.presences || {};
    data.presences = Object.fromEntries(Object.entries(entree.presences).filter(([uid]) => ids.has(uid))
      .map(([uid, x]) => [uid, { ...lignePresence(x), ...(actuelles[uid]?.compte ? { compte: actuelles[uid].compte } : {}) }]));
  } else if (entree.presence?.uniteId) {
    if (!ids.has(entree.presence.uniteId)) return { erreur: "Cette unité n'est pas convoquée à l'assemblée." };
    const actuelles = a.presences || {};
    data.presences = { ...actuelles, [entree.presence.uniteId]: { ...lignePresence(entree.presence), ...(actuelles[entree.presence.uniteId]?.compte ? { compte: actuelles[entree.presence.uniteId].compte } : {}) } };
  }
  // Convoquée à la main (avis remis en main propre ou par la poste)
  if (data.statut === "CONVOQUEE" && !a.convoqueeLe) {
    data.convoqueeLe = new Date();
    data.convoqueeA = texte(entree.convoqueeA, 300) || "Avis remis en main propre ou par la poste";
  }
  // Tenue : le retard de chacun est figé ; rouverte : il redevient celui du jour
  if (data.statut === "TENUE" && a.statut !== "TENUE") {
    data.presences = await presencesFigees({ ...a, ...data });
    await prisma.pointAssembleeCopro.updateMany({ where: { assembleeId: id }, data: { voteOuvert: false } });
  }
  await prisma.assembleeCopro.update({ where: { id }, data });
  return { ok: true };
}

export async function supprimerAssemblee(id) {
  const a = await prisma.assembleeCopro.findUnique({ where: { id }, select: { id: true } });
  if (!a) return { erreur: "Assemblée introuvable.", status: 404 };
  await prisma.assembleeCopro.delete({ where: { id } });
  return { ok: true };
}

// ---------- Points de l'ordre du jour ----------

export async function ajouterPoint(assembleeId, entree) {
  const a = await prisma.assembleeCopro.findUnique({ where: { id: assembleeId }, select: { id: true } });
  if (!a) return { erreur: "Assemblée introuvable.", status: 404 };
  const v = validerPoint(entree, { creation: true });
  if (v.erreur) return v;
  // Avant la levée de l'assemblée (le dernier point), s'il y en a une
  const points = await prisma.pointAssembleeCopro.findMany({ where: { assembleeId }, orderBy: [{ ordre: "asc" }, { id: "asc" }], select: { id: true, titre: true } });
  const derniere = points.length && /^lev[ée]e de l'assembl[ée]e/i.test(points[points.length - 1].titre) ? points.length - 1 : points.length;
  const ordre = [...points.slice(0, derniere).map((p) => p.id), "nouveau", ...points.slice(derniere).map((p) => p.id)];
  const point = await prisma.$transaction(async (tx) => {
    const cree = await tx.pointAssembleeCopro.create({ data: { ...v.data, assembleeId, ordre: derniere + 1 } });
    for (const [i, pid] of ordre.entries()) if (pid !== "nouveau") await tx.pointAssembleeCopro.update({ where: { id: pid }, data: { ordre: i + 1 } });
    return cree;
  });
  return { point };
}

// entree : champs du point, votes (tous les votes du point) et au besoin
// deplacer : "haut" | "bas"
export async function modifierPoint(assembleeId, pointId, entree) {
  const point = await prisma.pointAssembleeCopro.findFirst({ where: { id: pointId, assembleeId }, include: { assemblee: { select: { batimentId: true, voteDistance: true, statut: true } } } });
  if (!point) return { erreur: "Point introuvable.", status: 404 };
  const v = validerPoint(entree);
  if (v.erreur) return v;
  const data = v.data;
  if (data.voteOuvert) {
    if (!point.assemblee.voteDistance) return { erreur: "Le vote à distance n'est pas permis pour cette assemblée (Renseignements)." };
    if (point.assemblee.statut !== "CONVOQUEE") return { erreur: "Le vote à distance s'ouvre pendant une assemblée convoquée et pas encore tenue." };
    if (!point.vote && data.vote !== true) return { erreur: "Ce point n'est pas soumis au vote." };
  }
  if (data.vote === false) data.voteOuvert = false;
  // « Effacer les votes » efface aussi ceux exprimés à distance
  if (entree.effacerDistance) await prisma.voteDistanceCopro.deleteMany({ where: { pointId } });
  if (entree.votes !== undefined) {
    const unites = await unitesConvoquees(point.assemblee.batimentId);
    data.votes = nettoyerVotes(entree.votes, new Set(unites.map((u) => u.id)));
  }
  if (entree.deplacer === "haut" || entree.deplacer === "bas") {
    const points = await prisma.pointAssembleeCopro.findMany({ where: { assembleeId }, orderBy: [{ ordre: "asc" }, { id: "asc" }], select: { id: true } });
    const ids = points.map((p) => p.id);
    const i = ids.indexOf(pointId);
    const j = entree.deplacer === "haut" ? i - 1 : i + 1;
    if (j >= 0 && j < ids.length) [ids[i], ids[j]] = [ids[j], ids[i]];
    await prisma.$transaction(ids.map((pid, k) => prisma.pointAssembleeCopro.update({ where: { id: pid }, data: { ordre: k + 1 } })));
  }
  if (Object.keys(data).length) await prisma.pointAssembleeCopro.update({ where: { id: pointId }, data });
  return { ok: true };
}

export async function supprimerPoint(assembleeId, pointId) {
  const point = await prisma.pointAssembleeCopro.findFirst({ where: { id: pointId, assembleeId }, select: { id: true } });
  if (!point) return { erreur: "Point introuvable.", status: 404 };
  await prisma.pointAssembleeCopro.delete({ where: { id: pointId } });
  return { ok: true };
}

// ---------- Avis de convocation ----------

const nomFichier = (prefixe, a) => `${prefixe}-${new Date(a.date).toISOString().slice(0, 10)}.pdf`;

// → { pdf, nomFichier, a, points, entreprise } ou null
export async function convocation(id) {
  const a = await prisma.assembleeCopro.findUnique({ where: { id }, include: INCLURE });
  if (!a) return null;
  const entreprise = await obtenirInfosEntreprise();
  const pdf = await convocationAssembleePdf(a, a.points, entreprise);
  return { pdf, nomFichier: nomFichier("Avis-de-convocation", a), a, points: a.points, entreprise };
}

// L'avis rangé dans les documents (remplace celui déjà rangé pour cette assemblée)
async function rangerConvocation(r, { description, creePar }) {
  const titre = `Avis de convocation — ${r.a.titre}`;
  const data = {
    titre, categorie: "AVIS", date: new Date(), description, visibilite: "COPROPRIETAIRES", batimentId: r.a.batimentId || null,
    nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf, creePar: creePar || null,
  };
  const deja = await prisma.documentCopro.findFirst({ where: { titre, categorie: "AVIS" }, select: { id: true } });
  return deja
    ? prisma.documentCopro.update({ where: { id: deja.id }, data, select: { id: true } })
    : prisma.documentCopro.create({ data, select: { id: true } });
}

// Avis envoyé par courriel à chaque copropriétaire actuel des unités
// convoquées (une fois par personne), rangé dans les documents ; l'assemblée
// devient « Convoquée » → { envoyes, a: [courriels], echecs, sansCourriel, documentId } ou { erreur }
export async function envoyerConvocation(id, { creePar, base } = {}) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const r = await convocation(id);
  if (!r) return { erreur: "Assemblée introuvable.", status: 404 };
  if (r.a.statut === "TENUE" || r.a.statut === "ANNULEE") return { erreur: "Cette assemblée est déjà tenue ou annulée." };
  if (r.points.length === 0) return { erreur: "Prépare d'abord l'ordre du jour : il accompagne l'avis." };
  if (joursAvant(r.a) < 0) return { erreur: "La date de cette assemblée est passée." };
  const unites = await unitesConvoquees(r.a.batimentId);
  const gens = new Map();
  for (const u of unites) for (const c of u.proprietaires) {
    const g = gens.get(c.id) || { ...c, unites: [] };
    g.unites.push(u.libelle.replace(/^Unité /, ""));
    gens.set(c.id, g);
  }
  const cibles = [...gens.values()].filter((c) => courrielValide(c.courriel));
  if (cibles.length === 0) return { erreur: "Aucun copropriétaire convoqué n'a de courriel valide." };
  // Vote à distance : chacun reçoit le lien de son espace copropriétaire,
  // ouvert au besoin (c'est là qu'il participera et votera)
  const jetons = new Map();
  if (r.a.voteDistance) {
    const fiches = await prisma.coproprietaireCopro.findMany({ where: { id: { in: cibles.map((c) => c.id) } }, select: { id: true, jetonPortail: true } });
    for (const f of fiches) {
      let jeton = f.jetonPortail;
      if (!jeton) {
        jeton = nouveauJeton();
        await prisma.coproprietaireCopro.update({ where: { id: f.id }, data: { jetonPortail: jeton } });
      }
      jetons.set(f.id, jeton);
    }
  }
  const envoyes = [];
  const echecs = [];
  for (const [i, c] of cibles.entries()) {
    if (i > 0) await new Promise((ok) => setTimeout(ok, 600)); // limite de Resend : 2 envois par seconde
    try {
      await envoyerDocumentPdf({
        a: c.courriel, entreprise: r.entreprise, pdf: r.pdf, nomFichier: r.nomFichier,
        sujet: `Avis de convocation — ${r.a.titre} (${dateAssemblee(r.a)})`,
        texte: corps(c.nom, r.entreprise, [
          `Vous êtes convoqué(e) à l'assemblée « ${r.a.titre} », qui se tiendra le ${dateAssemblee(r.a)}${r.a.lieu ? `, ${r.a.lieu}` : ""}. L'avis de convocation et l'ordre du jour sont joints à ce courriel (unité${c.unites.length > 1 ? "s" : ""} ${c.unites.join(", ")}).`,
          ...(jetons.has(c.id) ? [`Vous pouvez aussi participer et voter à distance, le jour de l'assemblée, depuis votre espace copropriétaire : ${lienPortail(jetons.get(c.id), base)} (ce lien vous est personnel : ne le partagez pas).`] : []),
          "Si vous ne pouvez pas être présent, vous pouvez vous faire représenter : la procuration est à la dernière page de l'avis.",
        ]),
      });
      envoyes.push(c.courriel);
    } catch (e) {
      echecs.push({ a: c.courriel, erreur: String(e.message || e).slice(0, 300) });
    }
  }
  const sansCourriel = [...gens.values()].filter((c) => !courrielValide(c.courriel)).map((c) => c.nom);
  if (envoyes.length === 0) return { envoyes: 0, a: [], echecs, sansCourriel };
  const resume = `${envoyes.length} copropriétaire${envoyes.length > 1 ? "s" : ""} par courriel${sansCourriel.length ? ` · ${sansCourriel.length} sans courriel (à remettre en main propre ou par la poste)` : ""}`;
  const document = await rangerConvocation(r, { description: `Envoyé par courriel le ${dateLisible(new Date())} : ${resume}.`, creePar });
  await prisma.assembleeCopro.update({
    where: { id },
    data: { convoqueeLe: new Date(), convoqueeA: resume, ...(r.a.statut === "PREPARATION" ? { statut: "CONVOQUEE" } : {}) },
  });
  return { envoyes: envoyes.length, a: envoyes, echecs, sansCourriel, documentId: document.id };
}

// Convoquée sans courriel : l'avis est rangé dans les documents et
// l'assemblée devient « Convoquée » → { ok, documentId } ou { erreur }
export async function marquerConvoquee(id, { creePar, comment } = {}) {
  const r = await convocation(id);
  if (!r) return { erreur: "Assemblée introuvable.", status: 404 };
  if (r.points.length === 0) return { erreur: "Prépare d'abord l'ordre du jour : il accompagne l'avis." };
  const resume = texte(comment, 300) || "Avis remis en main propre ou par la poste";
  const document = await rangerConvocation(r, { description: `${resume} (${dateLisible(new Date())}).`, creePar });
  await prisma.assembleeCopro.update({
    where: { id },
    data: { convoqueeLe: new Date(), convoqueeA: resume, ...(r.a.statut === "PREPARATION" ? { statut: "CONVOQUEE" } : {}) },
  });
  return { ok: true, documentId: document.id };
}

// ---------- Procès-verbal ----------

// → { pdf, nomFichier, ...chargerAssemblee } ou null
export async function procesVerbal(id) {
  const c = await chargerAssemblee(id);
  if (!c) return null;
  const entreprise = await obtenirInfosEntreprise();
  const pdf = await procesVerbalAssembleePdf(c.a, c.points, c.liste, entreprise);
  return { pdf, nomFichier: nomFichier("Proces-verbal", c.a), entreprise, ...c };
}

// Procès-verbal rangé dans les documents (remplace le précédent), visible
// au portail ; l'assemblée devient « Tenue » → { ok, documentId } ou { erreur }
export async function rangerProcesVerbal(id, { creePar } = {}) {
  const a = await prisma.assembleeCopro.findUnique({ where: { id } });
  if (!a) return { erreur: "Assemblée introuvable.", status: 404 };
  if (a.statut === "ANNULEE") return { erreur: "Cette assemblée est annulée." };
  if (joursAvant(a) > 0) return { erreur: "L'assemblée n'a pas encore eu lieu." };
  // Tenue d'abord : le droit de vote est figé, puis le PV le reprend
  if (a.statut !== "TENUE") {
    await prisma.assembleeCopro.update({ where: { id }, data: { statut: "TENUE", presences: await presencesFigees(a) } });
    await prisma.pointAssembleeCopro.updateMany({ where: { assembleeId: id }, data: { voteOuvert: false } });
  }
  const r = await procesVerbal(id);
  const data = {
    titre: `Procès-verbal — ${r.a.titre}`, categorie: "PV_ASSEMBLEE", date: r.a.date, visibilite: "COPROPRIETAIRES", batimentId: r.a.batimentId || null,
    description: `${dateAssemblee(r.a)}${r.a.lieu ? ` · ${r.a.lieu}` : ""}`.slice(0, 500),
    nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf, creePar: creePar || null,
  };
  const deja = a.pvDocumentId ? await prisma.documentCopro.findUnique({ where: { id: a.pvDocumentId }, select: { id: true } }) : null;
  const document = deja
    ? await prisma.documentCopro.update({ where: { id: deja.id }, data, select: { id: true } })
    : await prisma.documentCopro.create({ data, select: { id: true } });
  await prisma.assembleeCopro.update({ where: { id }, data: { pvDocumentId: document.id } });
  return { ok: true, documentId: document.id };
}

// ---------- Portail du copropriétaire : participer et voter à distance ----------

// Les assemblées où le copropriétaire est convoqué (une de ses unités
// actuelles), convoquées et pas encore passées, ou tenues aujourd'hui → [{
//   id, titre, type, date, heure, lieu, lienVisio, voteDistance, distance:
//   { ouvert, raison }, inscrit, unites: [{ uniteId, libelle, presence,
//   mandataire, prive, voix }], points: [{ id, titre, description, vote,
//   majorite, voteOuvert, mesVotes: { [uniteId]: choix }, permis:
//   { [uniteId]: { ok, raison } } }] }]
export async function assembleesDuPortail(coproprietaireId, maintenant = new Date()) {
  const proprietes = await prisma.proprieteCopro.findMany({ where: { coproprietaireId, dateFin: null }, select: { uniteId: true, unite: { select: { batimentId: true } } } });
  if (proprietes.length === 0) return [];
  const mesUnites = new Set(proprietes.map((p) => p.uniteId));
  const batiments = [...new Set(proprietes.map((p) => p.unite.batimentId).filter(Boolean))];
  const hier = new Date(maintenant.getTime() - 2 * 86400000);
  const candidates = await prisma.assembleeCopro.findMany({
    where: { statut: { in: ["CONVOQUEE", "TENUE"] }, date: { gte: hier }, OR: [{ batimentId: null }, { batimentId: { in: batiments } }] },
    select: { id: true, statut: true, date: true },
    orderBy: { date: "asc" },
  });
  const resultat = [];
  for (const cand of candidates) {
    const reste = joursAvant(cand, maintenant);
    if (reste < 0 || (cand.statut === "TENUE" && reste !== 0)) continue;
    const c = await chargerAssemblee(cand.id);
    const miennes = c.liste.filter((e) => mesUnites.has(e.uniteId));
    if (miennes.length === 0) continue;
    const a = c.a;
    resultat.push({
      id: a.id, titre: a.titre, type: a.type, date: a.date, heure: a.heure, lieu: a.lieu, statut: a.statut,
      lienVisio: a.voteDistance ? a.lienVisio : null, voteDistance: a.voteDistance, distance: etatDistance(a, maintenant),
      inscrit: miennes.some((e) => a.distance?.[e.uniteId]),
      unites: miennes.map((e) => ({ uniteId: e.uniteId, libelle: e.libelle, presence: e.presence, mandataire: e.mandataire, prive: e.prive, voix: e.voix })),
      points: c.points.map((p) => ({
        id: p.id, titre: p.titre, description: p.description, vote: p.vote, majorite: p.majorite, voteOuvert: p.voteOuvert,
        mesVotes: Object.fromEntries(miennes.filter((e) => p.distance?.[e.uniteId]).map((e) => [e.uniteId, p.distance[e.uniteId].choix])),
        permis: p.vote ? Object.fromEntries(miennes.map((e) => [e.uniteId, peutVoterADistance(a, p, e, maintenant)])) : {},
      })),
    });
  }
  return resultat;
}

// « Je participe à distance » : ses unités convoquées sont inscrites, le jour
// de l'assemblée → { ok, unites } ou { erreur }
export async function participerADistance(coproprietaire, assembleeId, { ip, maintenant = new Date() } = {}) {
  const a = await prisma.assembleeCopro.findUnique({ where: { id: String(assembleeId || "") }, select: { id: true, statut: true, date: true, voteDistance: true, batimentId: true } });
  if (!a) return { erreur: "Assemblée introuvable.", status: 404 };
  const e = etatDistance(a, maintenant);
  if (!e.ouvert) return { erreur: e.raison };
  const mesUnites = new Set(await unitesDe(coproprietaire.id));
  const convoquees = (await unitesConvoquees(a.batimentId)).filter((u) => mesUnites.has(u.id));
  if (convoquees.length === 0) return { erreur: "Aucune de vos unités n'est convoquée à cette assemblée." };
  await prisma.participationDistanceCopro.createMany({
    data: convoquees.map((u) => ({ assembleeId: a.id, uniteId: u.id, coproprietaireId: coproprietaire.id, nom: coproprietaire.nom, ip: ip || null })),
    skipDuplicates: true,
  });
  return { ok: true, unites: convoquees.length };
}

// Vote à distance d'un point pour une ou plusieurs de ses unités.
// votes : { [uniteId]: "POUR" | "CONTRE" | "ABSTENTION" } → { ok, enregistres } ou { erreur }
export async function voterADistance(coproprietaire, assembleeId, pointId, votes, { ip, maintenant = new Date() } = {}) {
  const c = await chargerAssemblee(String(assembleeId || ""));
  if (!c) return { erreur: "Assemblée introuvable.", status: 404 };
  const point = c.points.find((p) => p.id === pointId);
  if (!point) return { erreur: "Point introuvable.", status: 404 };
  const mesUnites = new Set(await unitesDe(coproprietaire.id));
  const entrees = Object.entries(votes && typeof votes === "object" ? votes : {});
  if (entrees.length === 0) return { erreur: "Choisissez Pour, Contre ou Abstention." };
  const aEnregistrer = [];
  for (const [uniteId, choix] of entrees) {
    if (!CHOIX_VOTE.some((x) => x.code === choix)) return { erreur: "Vote invalide." };
    if (!mesUnites.has(uniteId)) return { erreur: "Cette unité n'est pas à votre nom." };
    const permis = peutVoterADistance(c.a, point, c.liste.find((e) => e.uniteId === uniteId), maintenant);
    if (!permis.ok) return { erreur: permis.raison };
    aEnregistrer.push({ uniteId, choix });
  }
  await prisma.$transaction(aEnregistrer.map(({ uniteId, choix }) => prisma.voteDistanceCopro.upsert({
    where: { pointId_uniteId: { pointId, uniteId } },
    create: { pointId, uniteId, choix, coproprietaireId: coproprietaire.id, nom: coproprietaire.nom, ip: ip || null },
    update: { choix, coproprietaireId: coproprietaire.id, nom: coproprietaire.nom, ip: ip || null },
  })));
  return { ok: true, enregistres: aEnregistrer.length };
}

async function unitesDe(coproprietaireId) {
  const p = await prisma.proprieteCopro.findMany({ where: { coproprietaireId, dateFin: null }, select: { uniteId: true } });
  return p.map((x) => x.uniteId);
}
