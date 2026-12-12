// Paiement par virement Interac (Copropriété, Immobilier et factures des
// Abonnements) — côté serveur.
// Calculs purs : lib/interacCalculs.js. Écrans : app/components/ReglagesInterac.js
// (Automatisations), app/components/DeclarationsInterac.js (Comptes à
// recevoir, Loyers) et les portails.
//
//  - réglage par module (copro_interac, immo_interac) : actif, courriel où
//    envoyer les virements, bénéficiaire, instructions ;
//  - au portail : « J'ai envoyé un virement Interac » — montant, date,
//    référence, message → DeclarationInterac « à confirmer », avis dans la
//    cloche (type PAIEMENT_INTERAC) ;
//  - le gestionnaire confirme quand l'argent est déposé : le paiement
//    s'inscrit au compte de l'unité ou du bail (mode Virement / Interac),
//    aux livres si le module est relié à la comptabilité, et le reçu part par
//    courriel ; ou il refuse avec un motif, vu au portail.
//  - Abonnements (module « ABO », réglage abo_interac) : le client déclare
//    son virement sur la page de paiement de sa facture (/payer-facture/<jeton>) ;
//    confirmé sur la fiche de la facture ou au tableau de bord, le paiement
//    s'inscrit sur la facture (mode Virement Interac) avec son reçu.
import { prisma } from "./prisma";
import { notifier } from "./notifications";
import { argent } from "./format";
import { REGLAGES_INTERAC_DEFAUT, EN_ATTENTE_MAX, validerReglagesInterac, validerDeclaration, doublonDeclaration } from "./interacCalculs";

const CLES = { COPRO: "copro_interac", IMMO: "immo_interac", ABO: "abo_interac" };
const NOTE = "Virement Interac déclaré au portail, confirmé à la réception";

function module_(m) {
  if (!CLES[m]) throw new Error("Module inconnu.");
  return m;
}

export async function lireReglagesInterac(m) {
  const v = (await prisma.parametre.findUnique({ where: { cle: CLES[module_(m)] } }))?.valeur;
  let r = {};
  try { r = v ? JSON.parse(v) : {}; } catch { r = {}; }
  return { ...REGLAGES_INTERAC_DEFAUT, ...r, actif: r.actif === true };
}

export async function enregistrerReglagesInterac(m, entree) {
  const v = validerReglagesInterac(entree || {}, await lireReglagesInterac(m));
  if (v.erreur) return v;
  const valeur = JSON.stringify(v.reglages);
  await prisma.parametre.upsert({ where: { cle: CLES[m] }, update: { valeur }, create: { cle: CLES[m], valeur } });
  return { ok: true, reglages: v.reglages };
}

// Ce que le portail montre : les réglages publics, ou null si inactif
export async function interacDuPortail(m) {
  const r = await lireReglagesInterac(m);
  return r.actif && r.courriel ? { courriel: r.courriel, beneficiaire: r.beneficiaire, instructions: r.instructions } : null;
}

const CHAMPS_PORTAIL = { id: true, uniteId: true, bailId: true, factureAboId: true, montant: true, dateEnvoi: true, reference: true, statut: true, motif: true, creeLe: true, traiteLe: true };

// Déclarations de ce copropriétaire ou locataire des 120 derniers jours
export function declarationsDuPortail({ coproprietaireId, locataireId }) {
  const depuis = new Date(Date.now() - 120 * 86400000);
  return prisma.declarationInterac.findMany({
    where: coproprietaireId ? { module: "COPRO", coproprietaireId, creeLe: { gte: depuis } } : { module: "IMMO", locataireId, creeLe: { gte: depuis } },
    select: CHAMPS_PORTAIL, orderBy: { creeLe: "desc" }, take: 20,
  });
}

async function enregistrer(m, cible, personne, entree, { ip }) {
  if (!(await interacDuPortail(m))) return { erreur: "Le paiement par Interac n'est pas offert." };
  const v = validerDeclaration(entree);
  if (v.erreur) return v;
  const existantes = await prisma.declarationInterac.findMany({ where: { module: m, ...cible }, select: { statut: true, montant: true, dateEnvoi: true }, orderBy: { creeLe: "desc" }, take: 30 });
  if (doublonDeclaration(v.data, existantes)) return { erreur: "Ce virement est déjà déclaré." };
  if (existantes.filter((d) => d.statut === "EN_ATTENTE").length >= EN_ATTENTE_MAX) return { erreur: "Plusieurs virements attendent déjà d'être confirmés : écrivez au gestionnaire." };
  const d = await prisma.declarationInterac.create({
    data: { module: m, ...cible, ...personne, ...v.data, ip: ip ? String(ip).slice(0, 60) : null },
    select: { id: true },
  });
  return { ok: true, id: d.id, data: v.data };
}

// Au portail du copropriétaire : une unité qui est à lui
export async function declarerInteracCopro(c, entree, { ip } = {}) {
  const p = await prisma.proprieteCopro.findFirst({
    where: { coproprietaireId: c.id, uniteId: String(entree?.uniteId || ""), dateFin: null },
    select: { unite: { select: { id: true, numero: true, batiment: { select: { nom: true } } } } },
  });
  if (!p) return { erreur: "Cette unité n'est pas à votre nom." };
  const r = await enregistrer("COPRO", { uniteId: p.unite.id, coproprietaireId: c.id }, { nom: c.nom, courriel: c.courriel || null }, entree, { ip });
  if (r.ok) {
    await notifier("PAIEMENT_INTERAC", {
      titre: `💸 Virement Interac à confirmer — unité ${p.unite.numero}`,
      corps: `${c.nom} déclare ${argent(r.data.montant)} envoyé le ${r.data.dateEnvoi.toISOString().slice(0, 10)}${r.data.reference ? ` (réf. ${r.data.reference})` : ""}.`,
      url: "/copropriete/finances?onglet=SOLDES", tag: `interac-${r.id}`,
    }).catch(() => null);
  }
  return r;
}

// À l'espace locataire : un bail de ce locataire
export async function declarerInteracImmo(l, entree, { ip } = {}) {
  const { nomLogement } = await import("./immobilierCalculs");
  const bail = await prisma.bailImmo.findFirst({
    where: { id: String(entree?.bailId || ""), locataires: { some: { id: l.id } } },
    select: { id: true, logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } } },
  });
  if (!bail) return { erreur: "Ce bail n'est pas à votre nom." };
  const r = await enregistrer("IMMO", { bailId: bail.id, locataireId: l.id }, { nom: l.nom, courriel: l.courriel || null }, entree, { ip });
  if (r.ok) {
    await notifier("PAIEMENT_INTERAC", {
      titre: `💸 Virement Interac à confirmer — ${nomLogement(bail.logement)}, ${bail.logement.immeuble.nom}`,
      corps: `${l.nom} déclare ${argent(r.data.montant)} envoyé le ${r.data.dateEnvoi.toISOString().slice(0, 10)}${r.data.reference ? ` (réf. ${r.data.reference})` : ""}.`,
      url: "/immobilier/loyers", tag: `interac-${r.id}`,
    }).catch(() => null);
  }
  return r;
}

// Sur la page de paiement d'une facture des Abonnements (lien secret de la
// facture) : f = facture lue par son jeton (factureAboParJeton)
export async function declarerInteracAbo(f, entree, { ip } = {}) {
  if (!f || f.statut !== "IMPAYEE") return { erreur: "Cette facture n'est plus à payer." };
  const courriel = [f.abonnement?.contactCourriel, f.client?.courriel].find((c) => /.+@.+\..+/.test(c || "")) || null;
  const nom = f.abonnement?.contactNom || f.client?.nom || "Client";
  const r = await enregistrer("ABO", { factureAboId: f.id }, { nom, courriel }, entree, { ip });
  if (r.ok) {
    await notifier("PAIEMENT_INTERAC", {
      titre: `💸 Virement Interac à confirmer — facture ${f.numero}`,
      corps: `${f.client?.nom || nom} déclare ${argent(r.data.montant)} envoyé le ${r.data.dateEnvoi.toISOString().slice(0, 10)}${r.data.reference ? ` (réf. ${r.data.reference})` : ""}.`,
      url: `/abonnements/factures/${f.id}`, tag: `interac-${r.id}`,
    }).catch(() => null);
  }
  return r;
}

// Déclarations d'une facture des Abonnements, pour sa page de paiement
export function declarationsDeLaFacture(factureAboId) {
  return prisma.declarationInterac.findMany({ where: { module: "ABO", factureAboId }, select: CHAMPS_PORTAIL, orderBy: { creeLe: "desc" }, take: 20 });
}

// Pour le gestionnaire : à confirmer, et les 15 dernières traitées
//   filtre : ex. { factureAboId } pour la fiche d'une facture
export async function declarationsGestion(m, filtre = {}) {
  const [attente, traitees] = await Promise.all([
    prisma.declarationInterac.findMany({ where: { module: module_(m), statut: "EN_ATTENTE", ...filtre }, orderBy: { creeLe: "asc" } }),
    prisma.declarationInterac.findMany({ where: { module: m, statut: { not: "EN_ATTENTE" }, ...filtre }, orderBy: { traiteLe: "desc" }, take: 15 }),
  ]);
  const toutes = [...attente, ...traitees];
  const lieux = {};
  if (m === "COPRO") {
    const { libelleUnite } = await import("./coproprieteCalculs");
    const unites = await prisma.uniteCopro.findMany({ where: { id: { in: toutes.map((d) => d.uniteId).filter(Boolean) } }, select: { id: true, numero: true, batiment: { select: { nom: true } } } });
    const plusieurs = (await prisma.batimentCopro.count()) > 1;
    for (const u of unites) lieux[u.id] = { libelle: libelleUnite(u, plusieurs), href: `/copropriete/unites/${u.id}` };
  } else if (m === "ABO") {
    const factures = await prisma.factureAbonnement.findMany({ where: { id: { in: toutes.map((d) => d.factureAboId).filter(Boolean) } }, select: { id: true, numero: true, client: { select: { nom: true } } } });
    for (const f of factures) lieux[f.id] = { libelle: `Facture ${f.numero} · ${f.client.nom}`, href: `/abonnements/factures/${f.id}` };
  } else {
    const { nomLogement } = await import("./immobilierCalculs");
    const baux = await prisma.bailImmo.findMany({ where: { id: { in: toutes.map((d) => d.bailId).filter(Boolean) } }, select: { id: true, logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } } } });
    for (const b of baux) lieux[b.id] = { libelle: `${nomLogement(b.logement)}, ${b.logement.immeuble.nom}`, href: `/immobilier/baux/${b.id}` };
  }
  const avecLieu = (d) => ({ ...d, lieu: lieux[d.uniteId || d.bailId || d.factureAboId] || { libelle: "Compte retiré", href: null } });
  return { attente: attente.map(avecLieu), traitees: traitees.map(avecLieu) };
}

// Confirmer (l'argent est déposé) → { ok, paiementId } ou { erreur }
//   corrections : { montant, date, reference } reçus vraiment
export async function confirmerDeclaration(id, { creePar, montant, date, reference } = {}) {
  const d = await prisma.declarationInterac.findUnique({ where: { id } });
  if (!d) return { erreur: "Déclaration introuvable.", status: 404 };
  if (d.statut !== "EN_ATTENTE") return { erreur: "Ce virement est déjà traité." };
  const recu = montant === undefined || montant === null || montant === "" ? d.montant : Math.round(Number(String(montant).replace(",", ".")) * 100) / 100;
  if (!(recu > 0)) return { erreur: "Montant reçu invalide." };
  const le = date ? new Date(`${String(date).slice(0, 10)}T12:00:00Z`) : new Date();
  if (Number.isNaN(le.getTime())) return { erreur: "Date invalide." };
  const ref = (reference !== undefined ? String(reference || "").trim().slice(0, 60) : d.reference) || null;

  // Une seule confirmation, même avec deux clics
  const pris = await prisma.declarationInterac.updateMany({ where: { id, statut: "EN_ATTENTE" }, data: { statut: "CONFIRMEE", traitePar: creePar || null, traiteLe: new Date() } });
  if (pris.count === 0) return { erreur: "Ce virement est déjà traité." };
  try {
    const inscrire = d.module === "COPRO" ? inscrireCopro : d.module === "ABO" ? inscrireAbo : inscrireImmo;
    const paiementId = await inscrire(d, { montant: recu, date: le, reference: ref, creePar });
    await prisma.declarationInterac.update({ where: { id }, data: { paiementId } });
    return { ok: true, paiementId };
  } catch (e) {
    await prisma.declarationInterac.update({ where: { id }, data: { statut: "EN_ATTENTE", traitePar: null, traiteLe: null } });
    return { erreur: e.message || "Le paiement n'a pas pu être inscrit." };
  }
}

async function inscrireCopro(d, { montant, date, reference, creePar }) {
  const { periodeCoproBloquee, synchroniserComptaCopro } = await import("./coproprieteCompta");
  const unite = await prisma.uniteCopro.findUnique({ where: { id: d.uniteId || "" }, select: { id: true } });
  if (!unite) throw new Error("L'unité n'existe plus.");
  const bloquee = await periodeCoproBloquee({ anciennes: [], nouvelles: [date] });
  if (bloquee) throw new Error(bloquee);
  const p = await prisma.paiementCopro.create({ data: { uniteId: unite.id, date, montant, mode: "VIREMENT", reference, note: NOTE, creePar: creePar || null } });
  await synchroniserComptaCopro({ creePar }).catch((e) => console.error("Virement Interac non synchronisé aux livres :", e.message));
  const { envoyerRecuPaiement } = await import("./coproprieteDocuments");
  await envoyerRecuPaiement(p.id).catch(() => null);
  return p.id;
}

async function inscrireImmo(d, { montant, date, reference, creePar }) {
  const { periodeImmoBloquee, synchroniserComptaImmo } = await import("./immobilierCompta");
  const bail = await prisma.bailImmo.findUnique({ where: { id: d.bailId || "" }, select: { id: true } });
  if (!bail) throw new Error("Le bail n'existe plus.");
  const bloquee = await periodeImmoBloquee({ anciennes: [], nouvelles: [date] });
  if (bloquee) throw new Error(bloquee);
  const p = await prisma.paiementImmo.create({ data: { bailId: bail.id, date, montant, mode: "VIREMENT", reference, note: NOTE, creePar: creePar || null } });
  await synchroniserComptaImmo({ creePar }).catch((e) => console.error("Virement Interac non synchronisé aux livres :", e.message));
  // Comme un paiement inscrit à la main : automatisations, sinon le reçu
  const { declencherImmo, lireRegles } = await import("./immobilierRegles");
  const recuParRegle = (await lireRegles()).some((r) => r.actif && r.declencheur === "PAIEMENT_RECU" && r.action === "RECU_PAIEMENT");
  await declencherImmo("PAIEMENT_RECU", { paiementId: p.id }).catch(() => null);
  if (!recuParRegle) {
    const { envoyerRecu } = await import("./immobilierCourriel");
    await envoyerRecu(p.id, creePar).catch(() => null);
  }
  return p.id;
}

async function inscrireAbo(d, { montant, date, reference, creePar }) {
  const { ajouterPaiement, envoyerRecuAbo } = await import("./abonnements");
  const r = await ajouterPaiement(d.factureAboId || "", {
    montant, date: date.toISOString().slice(0, 10), mode: "INTERAC", reference,
    note: "Virement Interac déclaré sur la page de paiement, confirmé à la réception",
  }, creePar || null);
  if (r.erreur) throw new Error(r.erreur);
  await envoyerRecuAbo(r.paiement.id, { envoyePar: creePar || null }).catch((e) => console.error("Reçu du virement Interac :", e.message || e));
  return r.paiement.id;
}

// Refuser (rien n'est arrivé) : le motif paraît au portail
export async function refuserDeclaration(id, { creePar, motif } = {}) {
  const texte = String(motif || "").trim().slice(0, 300);
  if (!texte) return { erreur: "Indique pourquoi (ex. aucun virement reçu à cette date)." };
  const r = await prisma.declarationInterac.updateMany({ where: { id, statut: "EN_ATTENTE" }, data: { statut: "REFUSEE", motif: texte, traitePar: creePar || null, traiteLe: new Date() } });
  if (r.count === 0) return { erreur: "Ce virement est déjà traité." };
  return { ok: true };
}

// Module d'une déclaration (pour vérifier l'accès du gestionnaire)
export async function moduleDeclaration(id) {
  return (await prisma.declarationInterac.findUnique({ where: { id }, select: { module: true } }))?.module || null;
}
