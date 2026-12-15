// Module Abonnements (Administrateur → Modules : « module_abonnements »,
// inactif par défaut ; section « abonnements » de Rôles et accès) :
// facturation récurrente d'un forfait adapté à chaque client.
//
//   - Abonnement : un client, des lignes (forfait de base, options,
//     utilisateurs…), mensuel ou annuel, jour de facturation, date de début
//     (et de fin au besoin), délai de paiement. Statut actif, suspendu
//     (plus de factures) ou terminé.
//   - Facture d'une période (facturerPeriode) : numéro FA-001, lignes
//     figées, première période partielle au prorata des jours, taxes
//     seulement si l'entreprise les perçoit (réglage « taxes » : un petit
//     fournisseur, moins de 30 000 $ de revenus par année, n'est pas tenu de
//     s'inscrire à la TPS et à la TVQ). La prochaine période avance d'autant.
//     Facture ponctuelle d'un client aussi (frais d'installation…).
//   - Paiements (virement, comptant…), en une ou plusieurs fois ; la facture
//     est payée quand le solde tombe à zéro. Reçu en PDF.
//   - Envoi de la facture par courriel avec le PDF (lib/pdfAbonnements.js).
//   - Automatisations (lib/abonnementsAuto.js) et lettre d'entente signée en
//     ligne (plus bas, et /entente/<jeton>).
//   - Dépenses engagées pour des clients (hébergement, services en ligne…),
//     chacune répartie entre un ou plusieurs clients : rentabilité par
//     client, et factures du fournisseur aux comptes à payer avec le lien
//     comptable (plus bas, « Dépenses »).
//   - Lien avec la comptabilité (lib/abonnementsCompta.js), option du forfait.
//
// Calculs sans base de données : lib/abonnementsCalculs.js. Réglages du
// module : Parametre « abo_reglages » (JSON, REGLAGES_DEFAUT).

import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { obtenirSession, aAccesSection } from "./auth";
import { lireParametre, lireParametres } from "./parametres";
import { prochainNumero, creerAvecNumero, prochainNumeroClient } from "./numerotation";
import { normaliserFicheAdresse } from "./adresse";
import { obtenirInfosEntreprise } from "./config";
import { courrielConfigure, courrielValide } from "./courrielDocuments";
import { chiffrer, dechiffrer } from "./chiffrement";
import { notifier } from "./notifications";
import { envoyerEtJournaliser } from "./abonnementsEnvois";
import { adressePublique } from "./adressePublique";
import { numeroE164 } from "./textos";
import { synchroniserComptaAbo, periodeAboBloquee, lienComptaAboActif } from "./abonnementsCompta";
import { fournisseurNomme } from "./lienCompta";
import {
  FREQUENCES, STATUTS_ABONNEMENT, MODES_PAIEMENT, trouver, arrondi, jourISO, jourValide, dateMidi, ajouterJours, aujourdhuiQuebec,
  periodeAFacturer, periodeDue, lignesPeriode, moisAvanceValide, MOIS_AVANCE_MAX, totaux, montantLigne, statutSelonPaiements, lireMontant, jourFacturationValide,
  soldeFacture, nomPeriode, libellePeriode, argent, dateLongue, CATEGORIES_DEPENSE_ABO, verifierParts, coutDepense, libellePaiementEnLigne,
} from "./abonnementsCalculs";
import { MODELE_ENTENTE, texteEntente, MODELE_BIENVENUE, texteBienvenue, adresseAppli } from "./ententeAbonnement";

// ---------- Accès ----------

export async function abonnementsActif() {
  return (await lireParametre("module_abonnements")) === "actif";
}

export async function peutGererAbonnements(session) {
  return !!session && (await abonnementsActif()) && (await aAccesSection(session, "abonnements"));
}

// Pour les routes d'API : la session si elle peut gérer les abonnements, sinon null
export async function sessionAbonnements() {
  const session = await obtenirSession();
  return (await peutGererAbonnements(session)) ? session : null;
}

export const refus = () => NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
export const erreur = (texte, status = 400) => NextResponse.json({ erreur: texte }, { status });

// ---------- Réglages ----------

const CLE_REGLAGES = "abo_reglages";
export const REGLAGES_DEFAUT = {
  taxes: false, // l'entreprise perçoit la TPS et la TVQ (inscrite aux fichiers)
  delaiPaiement: 15,
  jourFacturation: 1,
  modalites: "", // modes de paiement imprimés sur la facture : « Virement Interac à … »
  piedFacture: "Merci de votre confiance !",
  modeleEntente: "", // vide : MODELE_ENTENTE (lib/ententeAbonnement.js)
  modeleBienvenue: "", // vide : MODELE_BIENVENUE (lettre de bienvenue avec les accès)
};

const json = (t, defaut) => {
  try { return t ? JSON.parse(t) : defaut; } catch { return defaut; }
};

export async function lireReglagesAbo() {
  const r = { ...REGLAGES_DEFAUT, ...json(await lireParametre(CLE_REGLAGES), {}) };
  return {
    taxes: r.taxes === true,
    delaiPaiement: Number.isInteger(r.delaiPaiement) ? r.delaiPaiement : REGLAGES_DEFAUT.delaiPaiement,
    jourFacturation: jourFacturationValide(r.jourFacturation) ? Number(r.jourFacturation) : 1,
    modalites: String(r.modalites || ""),
    piedFacture: String(r.piedFacture ?? REGLAGES_DEFAUT.piedFacture),
    modeleEntente: String(r.modeleEntente || ""),
    modeleBienvenue: String(r.modeleBienvenue || ""),
  };
}

export async function enregistrerReglagesAbo(entree) {
  const r = await lireReglagesAbo();
  if (entree.taxes !== undefined) r.taxes = entree.taxes === true;
  if (entree.delaiPaiement !== undefined) {
    const d = Number(entree.delaiPaiement);
    if (!Number.isInteger(d) || d < 0 || d > 120) return { erreur: "Délai de paiement : de 0 à 120 jours." };
    r.delaiPaiement = d;
  }
  if (entree.jourFacturation !== undefined) {
    if (!jourFacturationValide(entree.jourFacturation)) return { erreur: "Jour de facturation : de 1 à 28." };
    r.jourFacturation = Number(entree.jourFacturation);
  }
  if (entree.modalites !== undefined) r.modalites = String(entree.modalites || "").slice(0, 600);
  if (entree.piedFacture !== undefined) r.piedFacture = String(entree.piedFacture || "").slice(0, 600);
  if (entree.modeleEntente !== undefined) r.modeleEntente = String(entree.modeleEntente || "").trim() === MODELE_ENTENTE.trim() ? "" : String(entree.modeleEntente || "").slice(0, 20000);
  if (entree.modeleBienvenue !== undefined) r.modeleBienvenue = String(entree.modeleBienvenue || "").replace(/\r\n?/g, "\n").trim() === MODELE_BIENVENUE.trim() ? "" : String(entree.modeleBienvenue || "").slice(0, 8000);
  await prisma.parametre.upsert({ where: { cle: CLE_REGLAGES }, update: { valeur: JSON.stringify(r) }, create: { cle: CLE_REGLAGES, valeur: JSON.stringify(r) } });
  return { reglages: r };
}

// Taux à appliquer à une nouvelle facture : ceux des Paramètres (TPS 5 %,
// TVQ 9,975 % par défaut) si l'entreprise perçoit les taxes, sinon 0
export async function tauxTaxes(reglages) {
  const r = reglages || (await lireReglagesAbo());
  if (!r.taxes) return { tps: 0, tvq: 0 };
  const dict = await lireParametres(["tps_taux", "tvq_taux"]);
  return { tps: Number(dict.tps_taux || 5), tvq: Number(dict.tvq_taux || 9.975) };
}

// ---------- Validation ----------

const texte = (v, max = 200) => {
  const t = String(v ?? "").trim();
  return t ? t.slice(0, max) : null;
};

// Lignes reçues [{ description, quantite, prixUnitaire }] → lignes propres ou { erreur }
export function normaliserLignes(lignes, { obligatoire = true } = {}) {
  if (!Array.isArray(lignes)) return { erreur: "Lignes manquantes." };
  const propres = [];
  for (const l of lignes) {
    const description = texte(l?.description, 300);
    const quantite = l?.quantite === "" || l?.quantite == null ? 1 : lireMontant(l.quantite);
    const prix = lireMontant(l?.prixUnitaire);
    if (!description && (Number.isNaN(prix) || prix === 0)) continue; // ligne vide
    if (!description) return { erreur: "Chaque ligne a besoin d'une description." };
    if (Number.isNaN(prix)) return { erreur: `Prix illisible pour « ${description} ».` };
    if (Number.isNaN(quantite) || quantite <= 0 || quantite > 100000) return { erreur: `Quantité invalide pour « ${description} ».` };
    if (Math.abs(prix) > 1000000) return { erreur: `Prix trop élevé pour « ${description} ».` };
    propres.push({ ordre: propres.length, description, quantite: arrondi(quantite), prixUnitaire: arrondi(prix) });
  }
  if (obligatoire && propres.length === 0) return { erreur: "Ajoutez au moins une ligne au forfait." };
  return { lignes: propres };
}

// Corps reçu → données de l'abonnement, ou { erreur }
function normaliserAbonnement(b, { existant } = {}) {
  const data = {};
  if (b.clientId !== undefined) data.clientId = String(b.clientId || "");
  if (b.titre !== undefined) {
    data.titre = texte(b.titre, 200);
    if (!data.titre) return { erreur: "Donnez un titre à l'abonnement (ex. « Forfait mensuel »)." };
  }
  if (b.contactNom !== undefined) data.contactNom = texte(b.contactNom, 120);
  if (b.contactCourriel !== undefined) {
    data.contactCourriel = texte(b.contactCourriel, 200);
    if (data.contactCourriel && !courrielValide(data.contactCourriel)) return { erreur: "Courriel de facturation invalide." };
  }
  // Cellulaire où texter les factures (module Textos automatiques)
  if (b.contactTelephone !== undefined) {
    data.contactTelephone = texte(b.contactTelephone, 40);
    if (data.contactTelephone && !numeroE164(data.contactTelephone)) return { erreur: "Cellulaire pour les textos : un numéro à 10 chiffres (ex. 514 555-1234)." };
  }
  if (b.frequence !== undefined) {
    if (!trouver(FREQUENCES, b.frequence)) return { erreur: "Fréquence invalide." };
    data.frequence = b.frequence;
  }
  if (b.jourFacturation !== undefined) {
    if (!jourFacturationValide(b.jourFacturation)) return { erreur: "Jour de facturation : de 1 à 28." };
    data.jourFacturation = Number(b.jourFacturation);
  }
  if (b.dateDebut !== undefined) {
    if (!jourValide(b.dateDebut)) return { erreur: "Date de début invalide." };
    data.dateDebut = dateMidi(b.dateDebut);
  }
  if (b.dateFin !== undefined) {
    if (b.dateFin && !jourValide(b.dateFin)) return { erreur: "Date de fin invalide." };
    data.dateFin = b.dateFin ? dateMidi(b.dateFin) : null;
  }
  if (b.proratiser !== undefined) data.proratiser = b.proratiser === true;
  if (b.moisAvance !== undefined) {
    const n = b.moisAvance === "" || b.moisAvance === null || b.moisAvance === false ? 0 : Number(b.moisAvance);
    if (!moisAvanceValide(n)) return { erreur: `Mois payés d'avance : de 2 à ${MOIS_AVANCE_MAX}.` };
    data.moisAvance = n;
  }
  if (b.delaiPaiement !== undefined) {
    const d = Number(b.delaiPaiement);
    if (!Number.isInteger(d) || d < 0 || d > 120) return { erreur: "Délai de paiement : de 0 à 120 jours." };
    data.delaiPaiement = d;
  }
  if (b.statut !== undefined) {
    if (!trouver(STATUTS_ABONNEMENT, b.statut)) return { erreur: "Statut invalide." };
    data.statut = b.statut;
  }
  if (b.note !== undefined) data.note = texte(b.note, 1000);
  if (b.notesInternes !== undefined) data.notesInternes = texte(b.notesInternes, 4000);
  const debut = data.dateDebut || existant?.dateDebut;
  const fin = data.dateFin !== undefined ? data.dateFin : existant?.dateFin;
  if (debut && fin && jourISO(fin) < jourISO(debut)) return { erreur: "La date de fin vient avant la date de début." };
  // L'avance d'un nouveau contrat ne s'applique qu'à un abonnement mensuel
  if ((data.frequence || existant?.frequence) === "ANNUEL" && (data.moisAvance ?? existant?.moisAvance)) data.moisAvance = 0;
  return { data };
}

// Livres à jour après un changement → avertissement à afficher, ou null
async function synchroniser(creePar, options = {}) {
  const r = await synchroniserComptaAbo({ creePar, ...options });
  return r?.erreurs?.length ? `Enregistré, mais la comptabilité signale : ${r.erreurs.join(" ; ")}` : null;
}

// ---------- Clients ----------

const CHAMPS_CLIENT = { nom: 160, telephone: 40, courriel: 200, adresse: 200, ville: 120, province: 40, codePostal: 20 };

export function normaliserClient(b) {
  const data = {};
  for (const [c, max] of Object.entries(CHAMPS_CLIENT)) if (b[c] !== undefined) data[c] = texte(b[c], max);
  if (data.nom === null) return { erreur: "Le nom du client est obligatoire." };
  if (data.courriel && !courrielValide(data.courriel)) return { erreur: "Courriel invalide." };
  return { data: normaliserFicheAdresse(data) };
}

// Où roule l'installation du client : le projet Railway, deux adresses Railway, le logiciel et
// la base de données (noms et adresses seulement — jamais un mot de passe)
const CHAMPS_INSTALLATION = { projetRailway: 300, adresseRailway: 300, adresseRailway2: 300, logiciel: 200, baseDonnees: 300 };

export async function enregistrerInstallation(clientId, b) {
  const data = {};
  for (const [c, max] of Object.entries(CHAMPS_INSTALLATION)) data[c] = texte(b?.[c], max);
  if (Object.values(data).some((v) => v && /postgres(ql)?:\/\/[^\s:@/]+:[^\s@/]+@/i.test(v))) return { erreur: "N'inscris pas le mot de passe de la base : son nom ou son adresse sans le mot de passe suffit." };
  await prisma.installationClientAbo.upsert({ where: { clientId }, update: data, create: { clientId, ...data } });
  return { ok: true };
}

export async function creerClient(b) {
  const { data, erreur: e } = normaliserClient(b);
  if (e) return { erreur: e };
  if (!data.nom) return { erreur: "Le nom du client est obligatoire." };
  const client = await creerAvecNumero(prochainNumeroClient, (numero) => prisma.client.create({ data: { ...data, numero } }));
  return { client };
}

// Supprime un client et tout ce qu'il a dans les Abonnements : abonnements
// (et ententes), factures et paiements — retirés des livres à la
// synchronisation qui suit — et sa part des dépenses, qui passe aux frais
// généraux (la facture du fournisseur reste). Refusé s'il a un historique au
// garage (bons, factures de vente, crédit) ou si une de ses factures ou un
// de ses paiements tombe dans une période verrouillée ou fermée.
export async function supprimerClientAbo(id, creePar) {
  const client = await prisma.client.findUnique({
    where: { id },
    select: {
      nom: true,
      _count: { select: { bons: true, facturesVente: true, credits: true } },
      facturesAbonnement: { select: { dateEmission: true, paiements: { select: { date: true } } } },
    },
  });
  if (!client) return { erreur: "Client introuvable.", status: 404 };
  const c = client._count;
  if (c.bons || c.facturesVente || c.credits) {
    return { erreur: "Ce client a un historique au garage (bons de travail, factures ou crédit) : il ne peut pas être supprimé d'ici.", status: 409 };
  }
  const dates = client.facturesAbonnement.flatMap((f) => [f.dateEmission, ...f.paiements.map((p) => p.date)]);
  const bloque = await periodeAboBloquee({ anciennes: dates });
  if (bloque) return { erreur: bloque, status: 423 };
  // Prélèvement automatique : pas pendant un débit, sinon annulé chez Stripe
  const abos = (await prisma.abonnement.findMany({ where: { clientId: id }, select: { id: true } })).map((a) => a.id);
  if (abos.length && (await prisma.debitBancaire.count({ where: { statut: "EN_COURS", prelevement: { module: "ABO", abonnementId: { in: abos } } } }))) {
    return { erreur: "Un prélèvement bancaire de ce client est en cours : attends que Stripe le confirme (quelques jours ouvrables) avant de le supprimer.", status: 409 };
  }
  const { annulerPrelevementsAbonnements } = await import("./prelevements");
  await annulerPrelevementsAbonnements(abos, creePar);
  await prisma.$transaction(async (tx) => {
    await tx.partDepenseAbonnement.deleteMany({ where: { clientId: id } });
    await tx.factureAbonnement.deleteMany({ where: { clientId: id } }); // lignes et paiements suivent
    await tx.abonnement.deleteMany({ where: { clientId: id } }); // lignes et ententes suivent
    await tx.client.delete({ where: { id } });
  });
  return { ok: true, avertissement: await synchroniser(creePar) };
}

// ---------- Abonnements ----------

export async function creerAbonnement(b, creePar) {
  let clientId = b.clientId;
  if (!clientId && b.nouveauClient) {
    const r = await creerClient(b.nouveauClient);
    if (r.erreur) return r;
    clientId = r.client.id;
  }
  if (!clientId || !(await prisma.client.findUnique({ where: { id: clientId } }))) return { erreur: "Choisissez le client." };
  const reglages = await lireReglagesAbo();
  const { data, erreur: e } = normaliserAbonnement({
    frequence: "MENSUEL", jourFacturation: reglages.jourFacturation, delaiPaiement: reglages.delaiPaiement, proratiser: true, dateDebut: aujourdhuiQuebec(),
    ...b, clientId,
  });
  if (e) return { erreur: e };
  if (!data.titre) return { erreur: "Donnez un titre à l'abonnement (ex. « Forfait mensuel »)." };
  const l = normaliserLignes(b.lignes || []);
  if (l.erreur) return l;
  // Client déjà en service : la première période à facturer ici peut être
  // plus tard que le début (les périodes passées ont été facturées ailleurs)
  let prochaine = data.dateDebut;
  if (b.prochaineFacturation) {
    if (!jourValide(b.prochaineFacturation)) return { erreur: "Date de la première facture invalide." };
    if (b.prochaineFacturation < jourISO(data.dateDebut)) return { erreur: "La première période facturée ne peut pas commencer avant le début du service." };
    prochaine = dateMidi(b.prochaineFacturation);
    // Client déjà en service : ce n'est pas un nouveau contrat
    if (jourISO(prochaine) !== jourISO(data.dateDebut)) data.moisAvance = 0;
  }
  const abonnement = await prisma.abonnement.create({
    data: { ...data, statut: "ACTIF", prochaineFacturation: prochaine, creePar, lignes: { create: l.lignes } },
  });
  return { abonnement };
}

export async function modifierAbonnement(id, b) {
  const existant = await prisma.abonnement.findUnique({ where: { id }, include: { _count: { select: { factures: true } } } });
  if (!existant) return { erreur: "Abonnement introuvable.", status: 404 };
  const { data, erreur: e } = normaliserAbonnement(b, { existant });
  if (e) return { erreur: e };
  delete data.clientId; // le client d'un abonnement ne change pas
  if (data.moisAvance !== undefined && data.moisAvance !== existant.moisAvance && existant._count.factures > 0) {
    return { erreur: "La première facture est déjà émise : les mois payés d'avance ne peuvent plus changer." };
  }
  let lignes = null;
  if (b.lignes !== undefined) {
    const l = normaliserLignes(b.lignes);
    if (l.erreur) return l;
    lignes = l.lignes;
  }
  // Pas encore de facture : la date de début (ou le jour de facturation)
  // fixe encore la première période. Sinon, la prochaine période peut être
  // déplacée à la main (« prochaineFacturation »).
  if (existant._count.factures === 0 && data.dateDebut) data.prochaineFacturation = data.dateDebut;
  if (b.prochaineFacturation !== undefined) {
    if (!jourValide(b.prochaineFacturation)) return { erreur: "Date de la prochaine facture invalide." };
    data.prochaineFacturation = dateMidi(b.prochaineFacturation);
  }
  const abonnement = await prisma.$transaction(async (tx) => {
    if (lignes) {
      await tx.ligneAbonnement.deleteMany({ where: { abonnementId: id } });
      await tx.ligneAbonnement.createMany({ data: lignes.map((x) => ({ ...x, abonnementId: id })) });
    }
    return tx.abonnement.update({ where: { id }, data });
  });
  return { abonnement };
}

// Un abonnement sans facture se supprime ; sinon on le termine
export async function supprimerAbonnement(id) {
  const n = await prisma.factureAbonnement.count({ where: { abonnementId: id } });
  if (n > 0) return { erreur: "Cet abonnement a déjà des factures : mettez-le plutôt « Terminé »." };
  await prisma.abonnement.delete({ where: { id } });
  return { ok: true };
}

// ---------- Factures ----------

const prochainNumeroFactureAbo = () => prochainNumero(prisma.factureAbonnement, "numero", "FA");

// Crée une facture (lignes déjà prêtes avec leur montant) → facture
async function creerFacture({ clientId, abonnementId = null, lignes, dateEmission, delai, periodeDebut = null, periodeFin = null, note = null, creePar, tx = null, apresCreation }) {
  const taxes = await tauxTaxes();
  const t = totaux(lignes, taxes);
  const emission = jourISO(dateEmission);
  return creerAvecNumero(prochainNumeroFactureAbo, (numero) => prisma.$transaction(async (db) => {
    const facture = await db.factureAbonnement.create({
      data: {
        numero, clientId, abonnementId,
        dateEmission: dateMidi(emission), dateEcheance: dateMidi(ajouterJours(emission, Number(delai) || 0)),
        periodeDebut: periodeDebut ? dateMidi(periodeDebut) : null, periodeFin: periodeFin ? dateMidi(periodeFin) : null,
        sousTotal: t.sousTotal, tpsTaux: t.tpsTaux, tvqTaux: t.tvqTaux, tpsMontant: t.tpsMontant, tvqMontant: t.tvqMontant, total: t.total,
        statut: statutSelonPaiements(t.total, 0), note, creePar,
        lignes: { create: lignes.map((l, i) => ({ ordre: i, description: l.description, quantite: l.quantite, prixUnitaire: l.prixUnitaire, montant: l.montant ?? montantLigne(l) })) },
      },
    });
    if (apresCreation) await apresCreation(db, facture);
    return facture;
  }));
}

// Facture la prochaine période d'un abonnement et avance la suivante →
// { facture } ou { erreur }. date : date d'émission (aujourd'hui par
// défaut ; jamais avant le début de la période facturée).
export async function facturerPeriode(abonnementId, { creePar = "Abonnements", forcer = false, synchro = true } = {}) {
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId }, include: { lignes: { orderBy: { ordre: "asc" } } } });
  if (!abo) return { erreur: "Abonnement introuvable." };
  if (abo.statut !== "ACTIF") return { erreur: "Cet abonnement n'est pas actif." };
  const debut = jourISO(abo.prochaineFacturation);
  if (abo.dateFin && debut > jourISO(abo.dateFin)) return { erreur: "Le service est terminé : il n'y a plus de période à facturer." };
  if (!forcer && !periodeDue(abo, aujourdhuiQuebec())) return { erreur: "La prochaine période n'est pas encore commencée." };
  const periode = periodeAFacturer(debut, abo);
  const lignes = lignesPeriode(abo.lignes, periode);
  if (lignes.length === 0) return { erreur: "Le forfait n'a aucune ligne à facturer." };
  // Facture émise le jour de début de la période, ou aujourd'hui si on
  // facture d'avance (« Facturer maintenant ») ou en retard (rattrapage)
  const aujourdhui = aujourdhuiQuebec();
  const emission = debut > aujourdhui ? aujourdhui : debut;
  const avant = abo.prochaineFacturation;
  try {
    const facture = await creerFacture({
      clientId: abo.clientId, abonnementId: abo.id, lignes, dateEmission: emission, delai: abo.delaiPaiement,
      periodeDebut: periode.debut, periodeFin: periode.fin, note: abo.note, creePar,
      // Avance seulement si personne d'autre ne l'a fait entretemps (pas de double facture)
      apresCreation: async (db) => {
        const r = await db.abonnement.updateMany({ where: { id: abo.id, prochaineFacturation: avant }, data: { prochaineFacturation: dateMidi(periode.prochaine) } });
        if (r.count !== 1) throw new Error("DEJA_FACTUREE");
      },
    });
    const avertissement = synchro ? await synchroniser(creePar) : null;
    return { facture, periode, avertissement };
  } catch (e) {
    if (e.message === "DEJA_FACTUREE") return { erreur: "Cette période vient d'être facturée." };
    throw e;
  }
}

// Toutes les périodes commencées des abonnements actifs (rattrapage de 12
// périodes au plus par abonnement) → [{ facture, abonnement }]
export async function facturerDus({ creePar = "Automatisation" } = {}) {
  const aujourdhui = aujourdhuiQuebec();
  const abonnements = await prisma.abonnement.findMany({ where: { statut: "ACTIF", prochaineFacturation: { lte: dateMidi(aujourdhui) } }, select: { id: true } });
  const faites = [];
  const erreurs = [];
  for (const { id } of abonnements) {
    for (let i = 0; i < 12; i++) {
      const abo = await prisma.abonnement.findUnique({ where: { id }, include: { client: { select: { nom: true } } } });
      if (!periodeDue(abo, aujourdhui)) break;
      const r = await facturerPeriode(id, { creePar, synchro: false });
      if (r.erreur) {
        erreurs.push(`${abo.client.nom} — ${abo.titre} : ${r.erreur}`);
        break;
      }
      faites.push({ facture: r.facture, abonnement: abo });
    }
  }
  if (faites.length) await synchroniser(creePar);
  return { faites, erreurs };
}

// Facture ponctuelle d'un client (sans abonnement, ou rattachée à un abonnement)
export async function creerFacturePonctuelle(b, creePar) {
  const client = b.clientId ? await prisma.client.findUnique({ where: { id: b.clientId } }) : null;
  if (!client) return { erreur: "Choisissez le client." };
  const l = normaliserLignes(b.lignes || []);
  if (l.erreur) return l;
  if (b.dateEmission && !jourValide(b.dateEmission)) return { erreur: "Date de la facture invalide." };
  const reglages = await lireReglagesAbo();
  const delai = b.delaiPaiement === undefined || b.delaiPaiement === "" ? reglages.delaiPaiement : Number(b.delaiPaiement);
  if (!Number.isInteger(delai) || delai < 0 || delai > 120) return { erreur: "Délai de paiement : de 0 à 120 jours." };
  const abonnementId = b.abonnementId && (await prisma.abonnement.findFirst({ where: { id: b.abonnementId, clientId: client.id } })) ? b.abonnementId : null;
  const facture = await creerFacture({
    clientId: client.id, abonnementId, lignes: l.lignes.map((x) => ({ ...x, montant: montantLigne(x) })),
    dateEmission: b.dateEmission || aujourdhuiQuebec(), delai, note: texte(b.note, 1000), creePar,
  });
  return { facture, avertissement: await synchroniser(creePar) };
}

// Montant payé et statut recalculés d'après les paiements
async function recalculer(factureId, db = prisma) {
  const f = await db.factureAbonnement.findUnique({ where: { id: factureId }, include: { paiements: true } });
  if (!f) return null;
  const paye = arrondi(f.paiements.reduce((s, p) => s + p.montant, 0));
  const statut = f.statut === "ANNULEE" ? "ANNULEE" : statutSelonPaiements(f.total, paye);
  return db.factureAbonnement.update({ where: { id: factureId }, data: { montantPaye: paye, statut } });
}

// Paiement reçu : { date, montant (le solde par défaut), mode, reference, note, compteTresorerieId }
export async function ajouterPaiement(factureId, b, creePar) {
  const f = await prisma.factureAbonnement.findUnique({ where: { id: factureId } });
  if (!f) return { erreur: "Facture introuvable.", status: 404 };
  if (f.statut === "ANNULEE") return { erreur: "Cette facture est annulée." };
  const solde = soldeFacture(f);
  const montant = b.montant === undefined || b.montant === "" ? solde : arrondi(lireMontant(b.montant));
  if (Number.isNaN(montant) || montant <= 0) return { erreur: "Montant invalide." };
  if (montant > solde + 0.005) return { erreur: `Le montant dépasse le solde de la facture (${argent(solde)}).` };
  const date = b.date || aujourdhuiQuebec();
  if (!jourValide(date)) return { erreur: "Date du paiement invalide." };
  if (!trouver(MODES_PAIEMENT, b.mode)) return { erreur: "Choisissez le mode de paiement." };
  if (b.compteTresorerieId && !(await prisma.compteTresorerie.findUnique({ where: { id: b.compteTresorerieId } }))) return { erreur: "Compte introuvable." };
  const paiement = await prisma.$transaction(async (db) => {
    const p = await db.paiementAbonnement.create({
      data: { factureId, date: dateMidi(date), montant, mode: b.mode, reference: texte(b.reference, 120), note: texte(b.note, 500), compteTresorerieId: b.compteTresorerieId || null, creePar },
    });
    await recalculer(factureId, db);
    return p;
  });
  return { paiement, avertissement: await synchroniser(creePar) };
}

export async function supprimerPaiement(paiementId, creePar) {
  const p = await prisma.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { erreur: "Paiement introuvable.", status: 404 };
  await prisma.$transaction(async (db) => {
    await db.paiementAbonnement.delete({ where: { id: paiementId } });
    await recalculer(p.factureId, db);
  });
  return { ok: true, avertissement: await synchroniser(creePar) };
}

// Annule une facture (sans paiement). La facture garde son numéro ; si
// c'était la dernière période facturée de son abonnement, la période peut
// être refacturée (reculer : la prochaine facture repart de son début).
export async function annulerFacture(factureId, { motif, reculer = false }, creePar) {
  const f = await prisma.factureAbonnement.findUnique({ where: { id: factureId }, include: { _count: { select: { paiements: true } } } });
  if (!f) return { erreur: "Facture introuvable.", status: 404 };
  if (f.statut === "ANNULEE") return { erreur: "Cette facture est déjà annulée." };
  if (f._count.paiements > 0) return { erreur: "Retirez d'abord les paiements de cette facture." };
  await prisma.$transaction(async (db) => {
    await db.factureAbonnement.update({ where: { id: factureId }, data: { statut: "ANNULEE", annuleeLe: new Date(), motifAnnulation: texte(motif, 500) } });
    if (reculer && f.abonnementId && f.periodeDebut && f.periodeFin) {
      // Seulement si la prochaine période suit directement celle-ci
      await db.abonnement.updateMany({
        where: { id: f.abonnementId, prochaineFacturation: dateMidi(ajouterJours(jourISO(f.periodeFin), 1)) },
        data: { prochaineFacturation: f.periodeDebut },
      });
    }
  });
  return { ok: true, avertissement: await synchroniser(creePar) };
}

// ---------- Courriels ----------

// Adresse où envoyer les factures d'un client : celle de l'abonnement, sinon la sienne
export const courrielFacturation = (facture) => [facture.abonnement?.contactCourriel, facture.client?.courriel].find(courrielValide) || null;

export const INCLURE_FACTURE = {
  client: true,
  abonnement: { select: { id: true, titre: true, contactNom: true, contactCourriel: true, contactTelephone: true, frequence: true } },
  lignes: { orderBy: { ordre: "asc" } },
  paiements: { orderBy: { date: "asc" } },
};

function signature(entreprise) {
  return [entreprise.personneResponsable || entreprise.nomEntreprise, ...(entreprise.personneResponsable ? [entreprise.nomEntreprise] : [])];
}

// Envoie la facture en PDF au client. rappel : courriel de rappel de retard.
// → { ok, a } ou { erreur }
export async function envoyerFacture(factureId, { envoyePar = "Abonnements", rappel = false } = {}) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const f = await prisma.factureAbonnement.findUnique({ where: { id: factureId }, include: INCLURE_FACTURE });
  if (!f) return { erreur: "Facture introuvable." };
  if (f.statut === "ANNULEE") return { erreur: "Cette facture est annulée." };
  const a = courrielFacturation(f);
  if (!a) return { erreur: "Ce client n'a pas de courriel valide (fiche du client ou courriel de facturation de l'abonnement)." };
  const [entreprise, reglages] = await Promise.all([obtenirInfosEntreprise(), lireReglagesAbo()]);
  const { pdfFactureAbonnement } = await import("./pdfAbonnements");
  const { lienPaiementAbo, modesEnLigneAbo } = await import("./paiementEnLigne");
  const { etatPrelevementDeFacture } = await import("./prelevements");
  const lienCarte = await lienPaiementAbo(f.id);
  const quoiLien = libellePaiementEnLigne(await modesEnLigneAbo());
  // Prélèvement automatique prévu à l'échéance : rien à payer d'ici
  const prelevement = await etatPrelevementDeFacture(f).catch(() => null);
  const automatique = !rappel && prelevement?.code === "PREVU";
  const pdf = await pdfFactureAbonnement(f, entreprise, reglages, { lienCarte, quoiLien, prelevement });
  const solde = soldeFacture(f);
  const carte = lienCarte && !automatique ? ["", `Pour payer en ligne ${quoiLien}, en toute sécurité : ${lienCarte}`] : [];
  const quoi = f.periodeDebut ? ` pour ${nomPeriode(jourISO(f.periodeDebut), f.periodeFin && jourISO(f.periodeFin))}` : "";
  const bonjour = `Bonjour ${f.abonnement?.contactNom || f.client.nom},`;
  const lignes = rappel
    ? [
      bonjour, "",
      `Sauf erreur de notre part, la facture ${f.numero}${quoi} est échue depuis le ${dateLongue(jourISO(f.dateEcheance))} et un solde de ${argent(solde)} reste à payer. Vous la trouverez ci-jointe.`,
      ...carte,
      ...(reglages.modalites ? ["", `${lienCarte ? "Ou encore" : "Pour payer"} : ${reglages.modalites}`] : []),
      "", "Si le paiement a déjà été fait, merci de ne pas tenir compte de ce rappel.",
    ]
    : [
      bonjour, "",
      automatique
        ? `Voici la facture ${f.numero}${quoi} : ${argent(f.total)}. Elle sera prélevée automatiquement dans votre compte de banque${prelevement.banque ? ` (${prelevement.banque})` : ""} le ${dateLongue(prelevement.date)}, selon votre accord de débit préautorisé : vous n'avez rien à faire.`
        : `Voici la facture ${f.numero}${quoi} : ${argent(f.total)}, payable d'ici le ${dateLongue(jourISO(f.dateEcheance))}.`,
      ...(solde < f.total - 0.005 && solde > 0.005 ? [`Solde à ${automatique ? "prélever" : "payer"} : ${argent(solde)}.`] : []),
      ...carte,
      ...(reglages.modalites && !automatique ? ["", `${lienCarte ? "Ou encore" : "Pour payer"} : ${reglages.modalites}`] : []),
    ];
  const corps = [...lignes, "", "Pour toute question, répondez simplement à ce courriel" + (entreprise.telephone ? ` ou appelez au ${entreprise.telephone}.` : "."), "", ...signature(entreprise)].join("\n");
  const sujet = rappel ? `Rappel — facture ${f.numero} (${entreprise.nomEntreprise})` : `Facture ${f.numero} — ${entreprise.nomEntreprise}`;
  await envoyerEtJournaliser({
    a, sujet, texte: corps, entreprise, pdf, nomFichier: `facture-${f.numero}.pdf`,
    journal: { clientId: f.clientId, abonnementId: f.abonnementId, type: rappel ? "RAPPEL" : "FACTURE", titre: rappel ? `Rappel — facture ${f.numero}` : `Facture ${f.numero}`, factureId: f.id, envoyePar },
  });
  await prisma.factureAbonnement.update({ where: { id: f.id }, data: rappel ? { rappelEnvoyeLe: new Date() } : { envoyeeLe: new Date(), envoyeeA: a } });
  return { ok: true, a, envoyePar };
}

// Reçu d'un paiement par courriel (paiement par carte en ligne) → { ok, a } ou { erreur }
export async function envoyerRecuAbo(paiementId, { envoyePar = "Abonnements" } = {}) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const p = await prisma.paiementAbonnement.findUnique({ where: { id: paiementId } });
  if (!p) return { erreur: "Paiement introuvable." };
  const f = await prisma.factureAbonnement.findUnique({ where: { id: p.factureId }, include: INCLURE_FACTURE });
  const a = courrielFacturation(f);
  if (!a) return { erreur: "Ce client n'a pas de courriel valide." };
  const entreprise = await obtenirInfosEntreprise();
  const { pdfRecuAbonnement } = await import("./pdfAbonnements");
  const pdf = await pdfRecuAbonnement(f, p, entreprise);
  const solde = soldeFacture(f);
  const corps = [
    `Bonjour ${f.abonnement?.contactNom || f.client.nom},`, "",
    `Merci ! Nous avons bien reçu votre paiement de ${argent(p.montant)} pour la facture ${f.numero}. Votre reçu est joint.`,
    solde > 0.005 ? `Solde restant : ${argent(solde)}.` : "La facture est maintenant payée en entier.",
    "", ...signature(entreprise),
  ].join("\n");
  await envoyerEtJournaliser({
    a, sujet: `Reçu — facture ${f.numero} (${entreprise.nomEntreprise})`, texte: corps, entreprise, pdf, nomFichier: `recu-${f.numero}.pdf`,
    journal: { clientId: f.clientId, abonnementId: f.abonnementId, type: "RECU", titre: `Reçu — facture ${f.numero}`, factureId: f.id, envoyePar },
  });
  return { ok: true, a };
}

// ---------- Lettre d'entente ----------

export const lienEntente = (jeton, base = adressePublique()) => `${base}/entente/${jeton}`;
export const empreinteDe = (donnees) => crypto.createHash("sha256").update(Buffer.from(donnees)).digest("hex");
export const TAILLE_MAX_SIGNATURE = 300 * 1024;

// Prépare la lettre d'entente d'un abonnement (texte du modèle des
// réglages, ou texte donné, et son PDF) → { entente }
export async function preparerEntente(abonnementId, { contenu, creePar } = {}) {
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId }, include: { client: true, lignes: { orderBy: { ordre: "asc" } } } });
  if (!abo) return { erreur: "Abonnement introuvable." };
  const [entreprise, reglages] = await Promise.all([obtenirInfosEntreprise(), lireReglagesAbo()]);
  const texteLettre = String(contenu || "").trim() || texteEntente(reglages.modeleEntente || MODELE_ENTENTE, { entreprise, client: abo.client, abonnement: abo, reglages });
  const titre = `Entente de service — ${abo.client.nom}`;
  const { pdfEntente } = await import("./pdfAbonnements");
  const pdf = await pdfEntente({ titre, contenu: texteLettre, entreprise, client: abo.client, abonnement: abo });
  // Une seule entente en préparation à la fois : le brouillon est remplacé
  await prisma.ententeAbonnement.deleteMany({ where: { abonnementId, statut: "BROUILLON" } });
  const entente = await prisma.ententeAbonnement.create({
    data: { abonnementId, titre, contenu: texteLettre.slice(0, 30000), pdf, empreinte: empreinteDe(pdf), signataireNom: abo.contactNom || abo.client.nom, courriel: abo.contactCourriel || abo.client.courriel || null, creePar },
  });
  return { entente };
}

// Signature du fournisseur d'une entente (pour pdfEntente) ou null
const signatureFournisseur = (e) => (e?.fournisseurSignature ? { nom: e.fournisseurNom, signature: e.fournisseurSignature, le: e.fournisseurSigneLe } : null);

// Le fournisseur signe l'entente avant de l'envoyer : sa signature
// s'imprime dans sa case et le PDF présenté au client est refait (avec sa
// nouvelle empreinte). corps : { nom, signature (data URL PNG) |
// maSignature (la signature enregistrée de la personne connectée),
// consentement, retenir (enregistrer la signature tracée) }. Seulement en
// préparation : une fois envoyée, l'entente ne change plus.
export async function signerEntenteFournisseur(ententeId, corps, session, origine = {}) {
  const e = await prisma.ententeAbonnement.findUnique({ where: { id: ententeId }, include: { abonnement: { include: { client: true, lignes: { orderBy: { ordre: "asc" } } } } } });
  if (!e) return { erreur: "Entente introuvable." };
  if (e.statut !== "BROUILLON") return { erreur: "L'entente a déjà été envoyée : elle ne peut plus être signée de notre côté. Préparez-en une nouvelle au besoin." };
  if (!corps?.consentement) return { erreur: "Cochez la case de consentement à la signature électronique." };
  const { lireMaSignature, enregistrerMaSignature } = await import("./signatureImmo");
  let nom = texte(corps.nom, 120);
  let sig = String(corps.signature || "");
  if (corps.maSignature) {
    const m = await lireMaSignature(session?.id);
    if (!m) return { erreur: "Aucune signature enregistrée : tracez-la dans la case." };
    sig = m.image;
    nom = nom || m.nom;
  }
  if (!nom) return { erreur: "Entrez le nom de la personne qui signe." };
  if (!sig.startsWith("data:image/png;base64,") || sig.length > TAILLE_MAX_SIGNATURE) return { erreur: "Signez dans la case." };
  if (corps.retenir && !corps.maSignature && session?.id) await enregistrerMaSignature(session.id, { image: sig, nom });
  const maintenant = new Date();
  const entreprise = await obtenirInfosEntreprise();
  const { pdfEntente } = await import("./pdfAbonnements");
  const pdf = await pdfEntente({ titre: e.titre, contenu: e.contenu, entreprise, client: e.abonnement.client, abonnement: e.abonnement, fournisseur: { nom, signature: sig, le: maintenant } });
  const r = await prisma.ententeAbonnement.updateMany({
    where: { id: e.id, statut: "BROUILLON" },
    data: { pdf, empreinte: empreinteDe(pdf), fournisseurNom: nom, fournisseurSignature: sig, fournisseurSigneLe: maintenant, fournisseurSignePar: session?.nom || null, fournisseurIp: origine.ip || null },
  });
  if (!r.count) return { erreur: "L'entente a déjà été envoyée." };
  return { ok: true };
}

// Retire la signature du fournisseur d'une entente en préparation
export async function retirerSignatureFournisseur(ententeId) {
  const e = await prisma.ententeAbonnement.findUnique({ where: { id: ententeId }, include: { abonnement: { include: { client: true, lignes: { orderBy: { ordre: "asc" } } } } } });
  if (!e) return { erreur: "Entente introuvable." };
  if (e.statut !== "BROUILLON") return { erreur: "L'entente a déjà été envoyée." };
  const entreprise = await obtenirInfosEntreprise();
  const { pdfEntente } = await import("./pdfAbonnements");
  const pdf = await pdfEntente({ titre: e.titre, contenu: e.contenu, entreprise, client: e.abonnement.client, abonnement: e.abonnement });
  await prisma.ententeAbonnement.update({ where: { id: e.id }, data: { pdf, empreinte: empreinteDe(pdf), fournisseurNom: null, fournisseurSignature: null, fournisseurSigneLe: null, fournisseurSignePar: null, fournisseurIp: null } });
  return { ok: true };
}

// Envoie le lien de signature au client → { ok, lien, envoye }
export async function envoyerEntente(ententeId, { nom, courriel, message, envoyePar, base } = {}) {
  const e = await prisma.ententeAbonnement.findUnique({ where: { id: ententeId }, include: { abonnement: { include: { client: true } } } });
  if (!e) return { erreur: "Entente introuvable." };
  if (!["BROUILLON", "ENVOYEE"].includes(e.statut)) return { erreur: "Cette entente n'attend plus de signature." };
  const signataire = texte(nom, 120) || e.signataireNom || e.abonnement.client.nom;
  const a = texte(courriel, 200) || e.courriel;
  if (a && !courrielValide(a)) return { erreur: "Courriel invalide." };
  // Les autres ententes en attente de cet abonnement sont remplacées par celle-ci
  await prisma.ententeAbonnement.updateMany({ where: { abonnementId: e.abonnementId, statut: "ENVOYEE", id: { not: e.id } }, data: { statut: "ANNULEE", jeton: null } });
  const jeton = e.jeton || crypto.randomBytes(24).toString("base64url");
  await prisma.ententeAbonnement.update({ where: { id: e.id }, data: { statut: "ENVOYEE", jeton, signataireNom: signataire, courriel: a || null, demandeLe: e.demandeLe || new Date() } });
  const lien = lienEntente(jeton, base);
  let envoye = false;
  if (a && courrielConfigure()) {
    const entreprise = await obtenirInfosEntreprise();
    const corps = [
      `Bonjour ${signataire},`, "",
      `Voici l'entente de service de votre abonnement « ${e.abonnement.titre} » avec ${entreprise.nomEntreprise}. Vous pouvez la lire et la signer en ligne, au doigt ou à la souris, à l'adresse suivante :`,
      lien,
      ...(texte(message, 1000) ? ["", texte(message, 1000)] : []),
      "", "L'entente est aussi jointe à ce courriel en PDF.",
      "", "Pour toute question, répondez simplement à ce courriel" + (entreprise.telephone ? ` ou appelez au ${entreprise.telephone}.` : "."),
      "", ...signature(entreprise),
    ].join("\n");
    await envoyerEtJournaliser({
      a, sujet: `Entente de service à signer — ${entreprise.nomEntreprise}`, texte: corps, entreprise, pdf: Buffer.from(e.pdf), nomFichier: "entente-de-service.pdf",
      journal: { clientId: e.abonnement.clientId, abonnementId: e.abonnementId, type: "ENTENTE", titre: e.titre, ententeId: e.id, envoyePar },
    });
    envoye = true;
  }
  return { ok: true, lien, envoye, a, envoyePar };
}

export async function ententeParJeton(jeton) {
  if (!jeton || typeof jeton !== "string" || jeton.length < 20) return null;
  if (!(await abonnementsActif())) return null;
  return prisma.ententeAbonnement.findUnique({ where: { jeton }, include: { abonnement: { include: { client: true } } } });
}

// Réponse du client par le lien : { action: "SIGNER" | "REFUSER", nom, signature, consentement, note }
export async function repondreEntente(jeton, corps, origine) {
  const e = await ententeParJeton(jeton);
  if (!e) return { erreur: "Ce lien n'est plus valide.", status: 404 };
  if (e.statut !== "ENVOYEE") return { erreur: e.statut === "SIGNEE" ? "Cette entente est déjà signée." : e.statut === "REFUSEE" ? "Vous avez déjà répondu." : "Cette demande a été annulée.", status: 409 };
  if (empreinteDe(e.pdf) !== e.empreinte) return { erreur: "L'entente a changé depuis la demande : communiquez avec nous.", status: 409 };
  const note = texte(corps.note, 1000);
  const maintenant = new Date();
  const url = `/abonnements/${e.abonnementId}`;
  if (corps.action === "REFUSER") {
    const r = await prisma.ententeAbonnement.updateMany({ where: { id: e.id, statut: "ENVOYEE" }, data: { statut: "REFUSEE", reponduLe: maintenant, note, ...origine } });
    if (!r.count) return { erreur: "Vous avez déjà répondu.", status: 409 };
    await notifier("ABONNEMENTS", { titre: `Entente refusée — ${e.abonnement.client.nom}`, corps: note || e.titre, url, tag: `entente-${e.id}` });
    return { ok: true };
  }
  if (corps.action !== "SIGNER") return { erreur: "Réponse invalide.", status: 400 };
  const nom = texte(corps.nom, 120);
  const sig = String(corps.signature || "");
  if (!nom) return { erreur: "Entrez votre nom.", status: 400 };
  if (!sig.startsWith("data:image/png;base64,") || sig.length > TAILLE_MAX_SIGNATURE) return { erreur: "Signez dans la case.", status: 400 };
  if (!corps.consentement) return { erreur: "Cochez la case de consentement à la signature électronique.", status: 400 };
  const signee = { ...e, statut: "SIGNEE", reponduLe: maintenant, nomInscrit: nom, signature: sig, note, ...origine };
  const entreprise = await obtenirInfosEntreprise();
  const { pdfEntente } = await import("./pdfAbonnements");
  const abo = await prisma.abonnement.findUnique({ where: { id: e.abonnementId }, include: { client: true, lignes: true } });
  const pdfSigne = await pdfEntente({ titre: e.titre, contenu: e.contenu, entreprise, client: abo.client, abonnement: abo, fournisseur: signatureFournisseur(e), signee });
  const empreinteSignee = empreinteDe(pdfSigne);
  // Une seule réponse, même si le bouton part deux fois
  const r = await prisma.ententeAbonnement.updateMany({
    where: { id: e.id, statut: "ENVOYEE" },
    data: { statut: "SIGNEE", reponduLe: maintenant, nomInscrit: nom, signature: sig, note, ...origine, pdfSigne, empreinteSignee },
  });
  if (!r.count) return { erreur: "Cette entente est déjà signée.", status: 409 };
  await notifier("ABONNEMENTS", { titre: `Entente signée — ${e.abonnement.client.nom}`, corps: `${nom} a signé « ${e.titre} »`, url, tag: `entente-${e.id}` });
  // Copie signée au client
  if (e.courriel && courrielConfigure()) {
    const corpsCourriel = [
      `Bonjour ${nom},`, "",
      `Merci ! Voici votre copie signée de l'entente de service, avec son certificat de signature. Conservez-la avec vos documents.`,
      "", `Empreinte SHA-256 de la copie signée : ${empreinteSignee}`,
      "", ...signature(entreprise),
    ].join("\n");
    await envoyerEtJournaliser({
      a: e.courriel, sujet: `Copie signée : ${e.titre}`, texte: corpsCourriel, entreprise, pdf: pdfSigne, nomFichier: "entente-de-service-signee.pdf",
      journal: { clientId: e.abonnement.clientId, abonnementId: e.abonnementId, type: "ENTENTE_SIGNEE", titre: `${e.titre} (signée)`, ententeId: e.id, envoyePar: "Envoi automatique" },
    })
      .catch((err) => console.error("Copie signée de l'entente non envoyée :", err.message || err));
  }
  // Lettre de bienvenue avec les accès, si elle est prévue sur l'abonnement
  await bienvenueApresSignature(e.abonnementId).catch((err) => console.error("Lettre de bienvenue :", err.message || err));
  return { ok: true };
}

export { nomPeriode, libellePeriode };

// ---------- Accès à l'appli et lettre de bienvenue ----------
//
// AccesAbonnement : adresse web de l'appli du client, son nom d'utilisateur
// et le mot de passe créé pour lui (chiffré, effacé dès l'envoi de la
// lettre). La lettre (texte type des Réglages, lib/ententeAbonnement.js)
// part par courriel quand l'entente revient signée, si « envoiAuto », ou
// sur demande.

// Ce que l'écran peut montrer : jamais le mot de passe lui-même
export function accesPourEcran(acces) {
  if (!acces) return { adresse: "", utilisateur: "", motDePasseInscrit: false, envoiAuto: false, envoyeeLe: null, envoyeeA: null, envoyeePar: null };
  const { motDePasse, adresse, utilisateur, envoiAuto, envoyeeLe, envoyeeA, envoyeePar } = acces;
  return { adresse: adresse || "", utilisateur: utilisateur || "", motDePasseInscrit: Boolean(motDePasse), envoiAuto, envoyeeLe, envoyeeA, envoyeePar };
}

// b : { adresse, utilisateur, motDePasse (vide : inchangé), effacerMotDePasse, envoiAuto }
export async function enregistrerAcces(abonnementId, b = {}) {
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId }, select: { id: true } });
  if (!abo) return { erreur: "Abonnement introuvable.", status: 404 };
  const data = {};
  if (b.adresse !== undefined) {
    data.adresse = String(b.adresse || "").trim() ? adresseAppli(b.adresse) : null;
    if (String(b.adresse || "").trim() && !data.adresse) return { erreur: "Adresse web illisible (ex. https://client.up.railway.app)." };
    if (data.adresse && data.adresse.length > 300) return { erreur: "Adresse web trop longue." };
  }
  if (b.utilisateur !== undefined) data.utilisateur = texte(b.utilisateur, 120);
  if (b.motDePasse) {
    const mdp = String(b.motDePasse);
    if (mdp.length > 200) return { erreur: "Mot de passe trop long." };
    data.motDePasse = chiffrer(mdp);
  } else if (b.effacerMotDePasse) data.motDePasse = null;
  if (b.envoiAuto !== undefined) data.envoiAuto = b.envoiAuto === true;
  const acces = await prisma.accesAbonnement.upsert({ where: { abonnementId }, update: data, create: { abonnementId, ...data } });
  return { acces: accesPourEcran(acces) };
}

// Ce qui remplace le mot de passe dans la lettre en PDF
const MOT_DE_PASSE_PDF = "(indiqué dans le courriel qui accompagne cette lettre)";

// Envoie la lettre de bienvenue par courriel, avec la lettre en PDF jointe
// et inscrite au journal des documents du client → { ok, a } ou { erreur }
export async function envoyerBienvenue(abonnementId, { envoyePar = null } = {}) {
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId }, include: { client: true, acces: true } });
  if (!abo) return { erreur: "Abonnement introuvable.", status: 404 };
  const acces = abo.acces;
  if (!acces?.adresse) return { erreur: "Inscrivez l'adresse web de l'appli du client." };
  if (!acces.utilisateur) return { erreur: "Inscrivez son nom d'utilisateur." };
  if (!acces.motDePasse) return { erreur: acces.envoyeeLe ? "Le mot de passe a été effacé après l'envoi précédent : inscrivez-le de nouveau pour renvoyer la lettre." : "Inscrivez son mot de passe." };
  const motDePasse = dechiffrer(acces.motDePasse);
  if (motDePasse == null) return { erreur: "Le mot de passe inscrit ne peut plus être lu : inscrivez-le de nouveau." };
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const a = [abo.contactCourriel, abo.client.courriel].find(courrielValide);
  if (!a) return { erreur: "Aucun courriel valide pour ce client (courriel de facturation ou fiche du client)." };
  const [entreprise, reglages] = await Promise.all([obtenirInfosEntreprise(), lireReglagesAbo()]);
  const modele = reglages.modeleBienvenue || MODELE_BIENVENUE;
  const { sujet, corps } = texteBienvenue(modele, { entreprise, client: abo.client, abonnement: abo, acces, motDePasse });
  // La lettre en PDF, à garder : le mot de passe n'y est pas (seulement dans
  // le courriel), pour que la copie conservée au dossier n'en contienne aucun
  const pourPdf = texteBienvenue(modele, { entreprise, client: abo.client, abonnement: abo, acces, motDePasse: MOT_DE_PASSE_PDF });
  const { pdfLettre } = await import("./pdfAbonnements");
  const pdf = await pdfLettre({ titre: "Lettre de bienvenue", sujet: pourPdf.sujet, corps: pourPdf.corps, entreprise, client: abo.client });
  try {
    await envoyerEtJournaliser({
      a, sujet, texte: `${corps}\n\nP.-S. Votre lettre de bienvenue est aussi jointe en PDF, à garder (sans le mot de passe, pour votre sécurité).`, entreprise, pdf, nomFichier: "lettre-de-bienvenue.pdf",
      journal: { clientId: abo.clientId, abonnementId: abo.id, type: "BIENVENUE", titre: "Lettre de bienvenue", envoyePar },
    });
  } catch (e) {
    return { erreur: `Courriel refusé : ${e.message || e}` };
  }
  // Envoyé : le mot de passe n'est plus gardé
  await prisma.accesAbonnement.update({ where: { id: acces.id }, data: { envoyeeLe: new Date(), envoyeeA: a, envoyeePar: envoyePar, motDePasse: null } });
  return { ok: true, a };
}

// Entente signée : la lettre part si elle est prévue et pas déjà envoyée ;
// sinon, ce qui manque est signalé dans la cloche
async function bienvenueApresSignature(abonnementId) {
  const acces = await prisma.accesAbonnement.findUnique({ where: { abonnementId } });
  if (!acces?.envoiAuto || acces.envoyeeLe) return;
  await new Promise((ok) => setTimeout(ok, 600)); // après la copie signée : limite de Resend, 2 envois par seconde
  const r = await envoyerBienvenue(abonnementId, { envoyePar: "Envoi automatique" });
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId }, select: { client: { select: { nom: true } } } });
  await notifier("ABONNEMENTS", r.ok
    ? { titre: `Lettre de bienvenue envoyée — ${abo?.client.nom}`, corps: `Accès à son appli envoyés à ${r.a}`, url: `/abonnements/${abonnementId}`, tag: `bienvenue-${abonnementId}` }
    : { titre: `Lettre de bienvenue non envoyée — ${abo?.client.nom}`, corps: r.erreur, url: `/abonnements/${abonnementId}`, tag: `bienvenue-${abonnementId}` });
}

// Adresse IP et navigateur de la requête (preuve de la signature)
export function origineRequete(request) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || null;
  return { ip: ip ? ip.slice(0, 60) : null, navigateur: (request.headers.get("user-agent") || "").slice(0, 300) || null };
}

// Réponse PDF à ouvrir dans le navigateur
export function reponsePdf(pdf, nomFichier, { telecharger = false } = {}) {
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename="${nomFichier}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

// ---------- Dépenses ----------
//
// Une dépense = une facture d'un fournisseur (taxes comprises), répartie
// entre des clients ; le reste va aux frais généraux. Le fournisseur est
// choisi dans la liste des fournisseurs, ou nommé : sa fiche est alors
// retrouvée par son nom, ou créée. Avec le lien comptable, la facture va
// aux comptes à payer (« déjà payée » à la saisie : payée tout de suite).

// Corps reçu → { data, parts } ou { erreur }
async function lireDepense(b, existant) {
  const { taxes } = await lireReglagesAbo();
  const data = {};
  const jour = b.date !== undefined ? b.date : existant && jourISO(existant.date);
  if (!jourValide(jour)) return { erreur: "Date de la facture invalide." };
  data.date = dateMidi(jour);
  const categorie = b.categorie ?? existant?.categorie;
  if (!trouver(CATEGORIES_DEPENSE_ABO, categorie)) return { erreur: "Choisis une catégorie." };
  data.categorie = categorie;
  data.description = texte(b.description ?? existant?.description, 200);
  if (!data.description) return { erreur: "Décris la dépense (ex. « Hébergement Railway — novembre »)." };
  const montant = arrondi(lireMontant(b.montant ?? existant?.montant));
  if (!(montant > 0)) return { erreur: "Montant de la facture invalide." };
  data.montant = montant;
  const taxe = (v) => (v === "" || v == null ? 0 : arrondi(lireMontant(v)));
  data.tpsPayee = taxes ? taxe(b.tpsPayee ?? existant?.tpsPayee) : 0;
  data.tvqPayee = taxes ? taxe(b.tvqPayee ?? existant?.tvqPayee) : 0;
  if ([data.tpsPayee, data.tvqPayee].some((x) => Number.isNaN(x) || x < 0)) return { erreur: "TPS ou TVQ invalide." };
  if (data.tpsPayee + data.tvqPayee >= montant) return { erreur: "Les taxes dépassent le montant de la facture." };
  data.reference = texte(b.reference !== undefined ? b.reference : existant?.reference, 80);
  data.note = texte(b.note !== undefined ? b.note : existant?.note, 1000);

  // Fournisseur : choisi, ou nommé (fiche retrouvée ou créée)
  const fid = b.fournisseurId !== undefined ? b.fournisseurId : existant?.fournisseurId;
  const nom = texte(b.payeA !== undefined ? b.payeA : existant?.payeA, 160);
  if (fid) {
    const f = await prisma.fournisseur.findUnique({ where: { id: fid }, select: { id: true, nom: true } });
    if (!f) return { erreur: "Fournisseur introuvable." };
    data.fournisseurId = f.id;
    data.payeA = f.nom;
  } else if (nom) {
    data.fournisseurId = await fournisseurNomme(nom, nom);
    data.payeA = nom;
  } else {
    return { erreur: "Choisis ou nomme le fournisseur." };
  }

  const v = verifierParts(coutDepense(data), b.parts !== undefined ? b.parts : existant?.parts || []);
  if (v.erreur) return { erreur: v.erreur };
  const ids = v.parts.map((p) => p.clientId);
  if (ids.length && (await prisma.client.count({ where: { id: { in: ids } } })) !== ids.length) return { erreur: "Client introuvable." };
  return { data, parts: v.parts };
}

export async function creerDepense(b, creePar) {
  const r = await lireDepense(b);
  if (r.erreur) return r;
  const bloquee = await periodeAboBloquee({ nouvelles: [r.data.date] });
  if (bloquee) return { erreur: bloquee, status: 423 };
  const depense = await prisma.depenseAbonnement.create({ data: { ...r.data, creePar, parts: { create: r.parts } } });
  // « Déjà payée » : la facture est payée tout de suite aux comptes à payer
  const payer = b.payee === true ? { [depense.id]: { mode: typeof b.modePaiement === "string" ? b.modePaiement : null } } : {};
  return { depense, avertissement: await synchroniser(creePar, { payer }) };
}

export async function modifierDepense(id, b, creePar) {
  const existant = await prisma.depenseAbonnement.findUnique({ where: { id }, include: { parts: true } });
  if (!existant) return { erreur: "Dépense introuvable.", status: 404 };
  const r = await lireDepense(b, existant);
  if (r.erreur) return r;
  const bloquee = await periodeAboBloquee({ anciennes: [existant.date], nouvelles: [r.data.date] });
  if (bloquee) return { erreur: bloquee, status: 423 };
  await prisma.$transaction([
    prisma.partDepenseAbonnement.deleteMany({ where: { depenseId: id } }),
    prisma.depenseAbonnement.update({ where: { id }, data: { ...r.data, parts: { create: r.parts } } }),
  ]);
  return { ok: true, avertissement: await synchroniser(creePar) };
}

export async function supprimerDepense(id, creePar) {
  const existant = await prisma.depenseAbonnement.findUnique({ where: { id } });
  if (!existant) return { erreur: "Dépense introuvable.", status: 404 };
  const bloquee = await periodeAboBloquee({ anciennes: [existant.date] });
  if (bloquee) return { erreur: bloquee, status: 423 };
  await prisma.depenseAbonnement.delete({ where: { id } });
  return { ok: true, avertissement: await synchroniser(creePar) };
}

// Dépenses (les plus récentes d'abord) avec leurs parts, et le statut de
// leur facture aux comptes à payer ; clientId : seulement celles où il a une part
export async function listerDepenses({ clientId } = {}) {
  const depenses = await prisma.depenseAbonnement.findMany({
    where: clientId ? { parts: { some: { clientId } } } : undefined,
    orderBy: [{ date: "desc" }, { creeLe: "desc" }],
    include: { parts: { include: { client: { select: { id: true, nom: true } } } }, fournisseur: { select: { id: true, nom: true } } },
  });
  const factures = depenses.length
    ? await prisma.depense.findMany({ where: { origine: "ABO_DEPENSE", origineId: { in: depenses.map((d) => d.id) } }, select: { origineId: true, statut: true } })
    : [];
  const statut = Object.fromEntries(factures.map((f) => [f.origineId, f.statut]));
  return depenses.map((d) => ({ ...d, statutFacture: statut[d.id] || null }));
}

// Ce qu'il faut aux formulaires de dépenses : les clients des abonnements
// (actif : un abonnement actif), les fournisseurs actifs, les taxes perçues
// et le lien comptable
export async function contexteDepenses() {
  const [clients, fournisseurs, reglages, lienActif] = await Promise.all([
    prisma.client.findMany({
      where: { OR: [{ abonnements: { some: {} } }, { facturesAbonnement: { some: {} } }, { partsDepenseAbonnement: { some: {} } }] },
      orderBy: { nom: "asc" },
      select: { id: true, nom: true, abonnements: { where: { statut: "ACTIF" }, select: { id: true }, take: 1 } },
    }),
    prisma.fournisseur.findMany({ where: { actif: true }, orderBy: { nom: "asc" }, select: { id: true, nom: true } }),
    lireReglagesAbo(),
    lienComptaAboActif(),
  ]);
  return {
    clients: clients.map((c) => ({ id: c.id, nom: c.nom, actif: c.abonnements.length > 0 })),
    fournisseurs,
    taxes: !!reglages.taxes,
    lienActif,
  };
}
