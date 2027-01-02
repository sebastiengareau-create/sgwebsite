// Immobilier — module « Immobilier » (Administrateur → Modules), inactif tant
// que le super-administrateur ne l'active pas. Pour le propriétaire d'un ou
// de plusieurs immeubles locatifs :
//
//   1. Immeubles et logements : fiche de chaque immeuble (achat, évaluation,
//      hypothèque), ses logements et locaux, vacants ou loués.
//   2. Locataires et baux : colocataires, loyer, services inclus, échéance,
//      avis de modification selon les délais du TAL, renouvellement.
//   3. Loyers : loyers du mois générés pour chaque bail en cours (au prorata
//      d'un mois partiel), paiements, retards (à recevoir jusqu'à l'échéance,
//      en retard ensuite — comptesDesBaux) et relevé de chaque bail ;
//      inscription automatique et rappels : lib/immobilierAuto.js.
//   4. Dépenses et rendement : taxes, assurance, intérêts… par immeuble ;
//      revenus perçus moins dépenses et réparations.
//   5. Réparations : signalées par un locataire ou prévues, entrepreneur,
//      coûts, photos.
//   6. Documents : baux signés, avis, états des lieux, assurances (avec date
//      d'expiration), comptes de taxes…
//
// Autonome par défaut : rien n'est relié aux clients ni aux autres modules.
// En option (Immobilier → Comptabilité, lib/immobilierCompta.js), loyers,
// paiements, dépenses et réparations vont aux livres, aux fournisseurs et
// aux comptes à payer. Accès « Immobilier » dans Administrateur → Rôles et
// accès. Listes et calculs sans base de données : lib/immobilierCalculs.js.
// Les outils génériques (validation, fichiers) sont ceux de la copropriété.
import crypto from "crypto";
import { NextResponse } from "next/server";
import { prisma } from "./prisma";
import { lireParametre } from "@/lib/parametres";
import { aAccesSection, obtenirSession } from "./auth";
import { prochainNumero, creerAvecNumero } from "./numerotation";
import { normaliser } from "./copropriete";
import { normaliserFicheAdresse } from "./adresse";
import { synchroniserComptaImmo } from "./immobilierCompta";
import { adressePublique } from "./adressePublique";
import { MODELES_DEPART, MAX_MODELE, SIGNATURES_MODELE, CATEGORIES_MODELE, validerModele } from "./modelesImmo";
import {
  TYPES_IMMEUBLE, TYPES_LOGEMENT, STATUTS_BAIL, REPONSES_AVIS, TYPES_CHARGE, MODES_PAIEMENT, CATEGORIES_DEPENSE,
  CATEGORIES_REPARATION, PRIORITES, STATUTS_REPARATION, CATEGORIES_DOCUMENTS, SERVICES_BAIL, CHAUFFAGES, ANIMAUX, FUMEUR, loyerDuMois, periodeLisible, libelle, etatCompte, TYPES_ENTRETIEN,
  CATEGORIE_BAIL_TAL, JOURS_CONSERVATION_TAL, estReconduction, loyerPlusBas12Mois, POSTES_REPARATION, dateLisible, filtreCoutsReparations, dateCoutReparation,
} from "./immobilierCalculs";
import { VERSION_TEXTE_AVIS } from "./avisModificationTexte";
import { formulaireBailValide, MESSAGE_FORMULAIRE_ECHU } from "./bailTal";

export { messageErreurPrisma, preparerFichierCopro as preparerFichier, reponseFichier } from "./copropriete";

export const CLE_MODULE = "module_immobilier";

export async function immobilierActif() {
  return (await lireParametre(CLE_MODULE)) === "actif";
}

export async function peutGererImmo(session) {
  return (await immobilierActif()) && (await aAccesSection(session, "immobilier"));
}

// Pour les routes d'API : la session si elle peut gérer l'immobilier, sinon null
export async function sessionImmo() {
  const session = await obtenirSession();
  return (await peutGererImmo(session)) ? session : null;
}

export const refus = () => NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
export const erreur = (texte, status = 400) => NextResponse.json({ erreur: texte }, { status });

// ---------- Validation des champs reçus (voir normaliser, lib/copropriete.js) ----------

const T = {
  texte: (max = 200) => ({ genre: "texte", max }),
  long: () => ({ genre: "texte", max: 8000 }),
  date: () => ({ genre: "date" }),
  montant: () => ({ genre: "montant" }),
  decimal: (min, max) => ({ genre: "decimal", min, max }),
  entier: (min, max) => ({ genre: "entier", min, max }),
  choix: (liste, { vide = false } = {}) => ({ genre: "choix", liste, vide }),
  id: () => ({ genre: "id" }),
};

const courrielInvalide = (c) => c && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

export const SPECS = {
  immeuble: {
    champs: {
      nom: T.texte(120), adresse: T.texte(300), ville: T.texte(120), province: T.texte(40), codePostal: T.texte(12), type: T.choix(TYPES_IMMEUBLE),
      anneeConstruction: T.entier(1700, 2100), entrepreneur: T.texte(160), dateAchat: T.date(), prixAchat: T.montant(), evaluationMunicipale: T.montant(),
      valeurEstimee: T.montant(), soldeHypotheque: T.montant(), notes: T.long(),
    },
    noms: { prixAchat: "Prix d'achat", evaluationMunicipale: "Évaluation municipale", valeurEstimee: "Valeur estimée", soldeHypotheque: "Solde de l'hypothèque", anneeConstruction: "Année de construction" },
    requis: [["nom", "Indique le nom de l'immeuble (ou son adresse)."]],
    apres: (d) => normaliserFicheAdresse(d),
  },
  logement: {
    champs: {
      immeubleId: T.id(), numero: T.texte(40), type: T.choix(TYPES_LOGEMENT), pieces: T.texte(20), etage: T.texte(20),
      superficie: T.decimal(0, 1e6), loyerVise: T.montant(), numeroLogementRq: T.texte(30), adresseCivique: T.texte(200), notes: T.long(),
    },
    noms: { superficie: "Superficie", loyerVise: "Loyer visé", numeroLogementRq: "Numéro de logement (relevé 31)" },
    requis: [["immeubleId", "Choisis l'immeuble."], ["numero", "Indique le numéro du logement."]],
  },
  locataire: {
    champs: { avisCourriel: { genre: "bool" }, nom: T.texte(160), courriel: T.texte(200), telephone: T.texte(40), telephone2: T.texte(40), contactUrgence: T.texte(300), notes: T.long(),
      adresse: T.texte(200), appartement: T.texte(20), ville: T.texte(120), province: T.texte(40), codePostal: T.texte(12) },
    requis: [["nom", "Indique le nom du locataire."]],
    apres: (d) => normaliserFicheAdresse(d),
    verifier: (d) => (courrielInvalide(d.courriel) ? "Courriel invalide." : null),
  },
  bail: {
    champs: {
      logementId: T.id(), dateDebut: T.date(), dateFin: T.date(), loyer: T.montant(), jourPaiement: T.entier(1, 28), services: T.texte(500),
      statut: T.choix(STATUTS_BAIL), nouveauLoyer: T.montant(), avisEnvoyeLe: T.date(), reponseAvis: T.choix(REPONSES_AVIS, { vide: true }),
      terminaisonLe: T.date(), notes: T.long(),
      // Mentions du bail complet (sections B à G du formulaire du TAL)
      accessoires: T.texte(500), stationnementExterieur: T.entier(0, 99), stationnementExterieurEmplacement: T.texte(160),
      stationnementInterieur: T.entier(0, 99), stationnementInterieurEmplacement: T.texte(160), usageMixte: { genre: "bool" }, modePaiement: T.choix(MODES_PAIEMENT, { vide: true }), lieuPaiement: T.texte(300),
      chequesPostdates: { genre: "bool" }, premierPaiementLe: T.date(), chauffage: T.choix(CHAUFFAGES, { vide: true }), animaux: T.choix(ANIMAUX, { vide: true }),
      fumeur: T.choix(FUMEUR, { vide: true }), assuranceResponsabilite: { genre: "bool" }, reglementRemisLe: T.date(), travauxPromis: T.texte(2000),
      conditions: T.long(), immeubleNeuf: { genre: "bool" }, hausseMaximaleF: T.texte(300), loyerAncien: T.montant(), loyerAncienNote: T.texte(500), caution: T.texte(300),
    },
    noms: {
      dateDebut: "Début du bail", dateFin: "Fin du bail", loyer: "Loyer", jourPaiement: "Jour du paiement", nouveauLoyer: "Nouveau loyer", avisEnvoyeLe: "Date de l'avis", terminaisonLe: "Date de départ",
      modePaiement: "Mode de paiement", premierPaiementLe: "Premier paiement", chauffage: "Chauffage", animaux: "Animaux", fumeur: "Usage du tabac", reglementRemisLe: "Remise du règlement",
      loyerAncien: "Loyer le plus bas des 12 derniers mois",
    },
    requis: [["logementId", "Choisis le logement."], ["dateDebut", "Indique le début du bail."], ["loyer", "Indique le loyer mensuel."]],
    apres: (d) => {
      if ("jourPaiement" in d && d.jourPaiement === null) d.jourPaiement = 1;
      if (d.services) d.services = d.services.split(",").map((s) => s.trim()).filter((s) => SERVICES_BAIL.some((x) => x.code === s)).join(",") || null;
    },
    verifier: (d) => (d.dateDebut && d.dateFin && d.dateFin < d.dateDebut ? "La fin du bail précède son début." : null),
  },
  charge: {
    champs: { bailId: T.id(), date: T.date(), type: T.choix(TYPES_CHARGE), description: T.texte(300), montant: T.decimal(-1e7, 1e7) },
    noms: { montant: "Montant" },
    requis: [["bailId", "Choisis le bail."], ["date", "Indique la date."], ["montant", "Indique le montant."]],
  },
  paiement: {
    champs: { bailId: T.id(), date: T.date(), montant: T.montant(), mode: T.choix(MODES_PAIEMENT, { vide: true }), reference: T.texte(80), note: T.texte(500) },
    noms: { montant: "Montant" },
    requis: [["bailId", "Choisis le bail."], ["date", "Indique la date."], ["montant", "Indique le montant."]],
    verifier: (d) => (d.montant === 0 ? "Le montant doit être plus grand que zéro." : null),
  },
  depense: {
    champs: { immeubleId: T.id(), date: T.date(), categorie: T.choix(CATEGORIES_DEPENSE), description: T.texte(300), montant: T.montant(), tps: T.montant(), tvq: T.montant(), payeA: T.texte(160), reference: T.texte(80), fournisseurId: T.id() },
    noms: { montant: "Montant", tps: "TPS", tvq: "TVQ" },
    verifier: (d) => ((d.tps || 0) + (d.tvq || 0) > 0 && d.montant != null && (d.tps || 0) + (d.tvq || 0) >= d.montant ? "Les taxes dépassent le montant de la dépense." : null),
    requis: [["immeubleId", "Choisis l'immeuble."], ["date", "Indique la date."], ["categorie", "Choisis la catégorie."], ["montant", "Indique le montant."]],
  },
  entretien: {
    champs: {
      immeubleId: T.id(), titre: T.texte(200), type: T.choix(TYPES_ENTRETIEN), categorie: T.choix(CATEGORIES_REPARATION, { vide: true }), frequenceMois: T.entier(1, 120),
      prochaineDate: T.date(), derniereDate: T.date(), entrepreneur: T.texte(160), telephoneEntrepreneur: T.texte(40), coutEstime: T.montant(),
      obligatoire: { genre: "bool" }, dansLogements: { genre: "bool" }, actif: { genre: "bool" }, description: T.long(),
    },
    noms: { frequenceMois: "Fréquence (mois)", prochaineDate: "Prochaine date", derniereDate: "Dernière fois", coutEstime: "Coût estimé" },
    requis: [["titre", "Décris l'entretien en quelques mots."], ["immeubleId", "Choisis l'immeuble."], ["prochaineDate", "Indique la prochaine date."], ["frequenceMois", "Indique aux combien de mois il revient."]],
  },
  reparation: {
    champs: {
      reponse: T.long(),
      titre: T.texte(200), description: T.long(), categorie: T.choix(CATEGORIES_REPARATION, { vide: true }), priorite: T.choix(PRIORITES),
      statut: T.choix(STATUTS_REPARATION), immeubleId: T.id(), logementId: T.id(), locataireId: T.id(), signalePar: T.texte(160),
      entrepreneur: T.texte(160), telephoneEntrepreneur: T.texte(40), datePrevue: T.date(), dateFin: T.date(),
      coutEstime: T.montant(), coutReel: T.montant(), tps: T.montant(), tvq: T.montant(), numeroFacture: T.texte(80), notes: T.long(), immobilisation: { genre: "bool" }, fournisseurId: T.id(),
      poste: T.choix(POSTES_REPARATION, { vide: true }), dateFacture: T.date(), conditions: T.texte(4000),
    },
    noms: { coutEstime: "Coût estimé", coutReel: "Coût réel", datePrevue: "Date prévue", dateFin: "Date de fin" },
    requis: [["titre", "Décris la réparation en quelques mots."], ["immeubleId", "Choisis l'immeuble."]],
  },
  document: {
    champs: {
      visibleLocataire: { genre: "bool" },
      titre: T.texte(200), categorie: T.choix(CATEGORIES_DOCUMENTS), date: T.date(), expireLe: T.date(), description: T.texte(1000),
      immeubleId: T.id(), logementId: T.id(), bailId: T.id(), locataireId: T.id(),
    },
    noms: { expireLe: "Date d'expiration" },
    requis: [["titre", "Indique le titre du document."], ["categorie", "Choisis la catégorie."]],
  },
};

// Normalise selon SPECS[nom] ; creation = vérifie aussi les champs requis
export function normaliserModele(nom, entree, { creation = false } = {}) {
  const s = SPECS[nom];
  const r = normaliser(s.champs, entree, s.noms);
  if (r.erreur) return r;
  for (const [champ, message] of s.requis || []) {
    const vide = r.data[champ] == null || r.data[champ] === "";
    if (creation ? vide : champ in r.data && vide) return { erreur: message };
  }
  s.apres?.(r.data);
  const probleme = s.verifier?.(r.data);
  return probleme ? { erreur: probleme } : r;
}

// ---------- Numérotation ----------

export const prochainNumeroReparation = () => prochainNumero(prisma.reparationImmo, "numero", "RP");

// Fournisseurs à choisir pour « Payé à » d'une dépense et l'entrepreneur
// d'une réparation (app/components/ChoixFournisseur.js) : les actifs, et
// ceux déjà choisis (un id ou une liste) même s'ils ne le sont plus
export function fournisseursAChoisir(dejaChoisis) {
  const ids = [dejaChoisis].flat().filter(Boolean);
  return prisma.fournisseur.findMany({
    where: { OR: [{ actif: true }, ...(ids.length ? [{ id: { in: ids } }] : [])] },
    select: { id: true, nom: true },
    orderBy: { nom: "asc" },
  });
}

// Fournisseur choisi : son nom va dans
// le champ texte (champ : « payeA » ou « entrepreneur »). → { erreur } ou rien
export async function appliquerFournisseur(data, champ) {
  if (!data.fournisseurId) return;
  const f = await prisma.fournisseur.findUnique({ where: { id: data.fournisseurId }, select: { nom: true } });
  if (!f) return { erreur: "Fournisseur introuvable." };
  data[champ] = f.nom;
}

export function creerReparation(data) {
  return creerAvecNumero(prochainNumeroReparation, (numero) => prisma.reparationImmo.create({ data: { ...data, numero } }));
}

// ---------- Loyers ----------

// Génère le loyer du mois (« 2026-11 ») de chaque bail en cours qui couvre ce
// mois, au prorata s'il commence ou finit en cours de mois. Un bail qui a
// déjà son loyer de ce mois n'est pas facturé deux fois. → { creees, total }
export async function genererLoyers(periode, creePar) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(periode || "")) return { erreur: "Mois invalide." };
  const [a, m] = periode.split("-").map(Number);
  const debutMois = new Date(Date.UTC(a, m - 1, 1, 12));
  const finMois = new Date(Date.UTC(a, m, 0, 12));
  const baux = await prisma.bailImmo.findMany({
    where: { statut: "ACTIF", dateDebut: { lte: finMois }, OR: [{ dateFin: null }, { dateFin: { gte: debutMois } }] },
  });
  const mois = periodeLisible(periode);
  const data = [];
  for (const b of baux) {
    const montant = loyerDuMois(b, periode);
    if (montant <= 0) continue;
    const jour = Math.min(b.jourPaiement || 1, new Date(Date.UTC(a, m, 0)).getUTCDate());
    data.push({
      bailId: b.id, date: new Date(Date.UTC(a, m - 1, jour, 12)), periode, type: "LOYER",
      description: `Loyer — ${mois}${montant !== b.loyer ? " (au prorata)" : ""}`, montant, creePar,
    });
  }
  const { count } = await prisma.chargeImmo.createMany({ data, skipDuplicates: true });
  if (count > 0) await synchroniserComptaImmo({ creePar });
  return { creees: count, baux: baux.length };
}

// ---------- Bail officiel du TAL (lib/bailTal.js) ----------

const BAIL_PRECEDENT = { id: true, logementId: true, dateDebut: true, dateFin: true, terminaisonLe: true, loyer: true, locataires: { select: { id: true } } };

// Baux en cours (tableau de bord) : { [bailId]: { residentiel, depose,
// reconduction } } — pour le rappel « Bail officiel du TAL à signer et
// déposer » (aSurveillerBail). baux : [{ id, logementId, dateDebut,
// locataires: [{ id }], logement: { type } }]
export async function etatsBailOfficiel(baux) {
  const ids = baux.map((b) => b.id);
  if (ids.length === 0) return {};
  // Bail déposé, ou formulaire rempli par l'appli une fois signé
  const deposes = new Set((await prisma.documentImmo.findMany({ where: { bailId: { in: ids }, categorie: CATEGORIE_BAIL_TAL, OR: [{ genre: null }, { signeLe: { not: null } }] }, select: { bailId: true } })).map((d) => d.bailId));
  // Reconduction : seulement pour les nouveaux baux de logement encore sans bail officiel
  const limite = Date.now() - (JOURS_CONSERVATION_TAL + 1) * 86400000;
  const candidats = baux.filter((b) => b.logement?.type === "LOGEMENT" && !deposes.has(b.id) && new Date(b.dateDebut).getTime() >= limite);
  const precedents = candidats.length
    ? await prisma.bailImmo.findMany({ where: { logementId: { in: [...new Set(candidats.map((b) => b.logementId))] } }, select: BAIL_PRECEDENT, orderBy: { dateDebut: "desc" } })
    : [];
  const etats = {};
  for (const b of baux) {
    const precedent = candidats.includes(b) ? precedents.find((p) => p.logementId === b.logementId && new Date(p.dateDebut) < new Date(b.dateDebut)) : null;
    etats[b.id] = { residentiel: b.logement?.type === "LOGEMENT", depose: deposes.has(b.id), reconduction: Boolean(precedent && estReconduction(b, precedent)) };
  }
  return etats;
}

// Fiche d'un bail : son bail officiel déposé, ou celui du bail d'origine
// s'il est une reconduction (en remontant les reconductions), et le loyer le
// plus bas des 12 mois précédents (section G)
// → { residentiel, nouveau, document, reconduction, origine: { id, dateDebut, document }, loyerAncien }
export async function bailOfficielDe(bail) {
  const champsDoc = { id: true, titre: true, date: true, creeLe: true, signeLe: true, visibleLocataire: true, nom: true, typeMime: true, genre: true, signatures: { select: { statut: true } } };
  const [document, anterieurs] = await Promise.all([
    prisma.documentImmo.findFirst({ where: { bailId: bail.id, categorie: CATEGORIE_BAIL_TAL }, select: champsDoc, orderBy: [{ date: "desc" }, { creeLe: "desc" }] }),
    prisma.bailImmo.findMany({
      where: { logementId: bail.logementId, dateDebut: { lt: new Date(bail.dateDebut) } },
      select: { ...BAIL_PRECEDENT, documents: { where: { categorie: CATEGORIE_BAIL_TAL }, select: champsDoc, orderBy: [{ date: "desc" }, { creeLe: "desc" }], take: 1 } },
      orderBy: { dateDebut: "desc" },
    }),
  ]);
  // Remonte les reconductions jusqu'au bail d'origine
  let courant = bail;
  let origine = null;
  for (const p of anterieurs) {
    if (new Date(p.dateDebut) >= new Date(courant.dateDebut)) continue;
    if (!estReconduction(courant, p)) break;
    origine = p;
    courant = p;
    if (p.documents[0]) break;
  }
  return {
    residentiel: bail.logement?.type === "LOGEMENT",
    // Nouveau bail en cours (ou à venir) : à remplir et signer sur la plateforme
    nouveau: bail.statut === "ACTIF" && new Date(bail.dateDebut).getTime() >= Date.now() - (JOURS_CONSERVATION_TAL + 1) * 86400000,
    document,
    reconduction: Boolean(origine),
    origine: origine && { id: origine.id, dateDebut: origine.dateDebut, document: origine.documents[0] || null },
    loyerAncien: loyerPlusBas12Mois(bail, anterieurs),
  };
}

// Comptes des baux (where : filtre sur les charges et paiements, ex.
// { bail: { logementId } }) : { [bailId]: etatCompte() } — solde, montant en
// retard (échéance passée), à recevoir, jours de retard
export async function comptesDesBaux(where = {}, maintenant = new Date()) {
  const [charges, paiements] = await Promise.all([
    prisma.chargeImmo.findMany({ where, select: { bailId: true, date: true, montant: true } }),
    prisma.paiementImmo.groupBy({ by: ["bailId"], where, _sum: { montant: true } }),
  ]);
  const parBail = {};
  const de = (id) => (parBail[id] ||= { charges: [], paiements: [] });
  for (const c of charges) de(c.bailId).charges.push(c);
  for (const p of paiements) de(p.bailId).paiements.push({ montant: p._sum.montant || 0 });
  return Object.fromEntries(Object.entries(parBail).map(([id, x]) => [id, etatCompte(x, maintenant)]));
}

// Soldes seuls, tirés des comptes : { [bailId]: solde }
export const soldesDe = (comptes) => Object.fromEntries(Object.entries(comptes).map(([id, c]) => [id, c.solde]));

// Locataires d'un bail reçus du formulaire : locataireIds (déjà inscrits) et,
// au besoin, nouveauLocataire { nom, telephone, courriel } créé ici.
// → { ids } ou { erreur }
export async function locatairesDuBail(body) {
  const ids = [...new Set((Array.isArray(body.locataireIds) ? body.locataireIds : []).filter((x) => typeof x === "string" && x))];
  if (ids.length > 0 && (await prisma.locataireImmo.count({ where: { id: { in: ids } } })) !== ids.length) return { erreur: "Locataire introuvable." };
  const nouveau = body.nouveauLocataire;
  if (nouveau && String(nouveau.nom || "").trim()) {
    const r = normaliserModele("locataire", nouveau, { creation: true });
    if (r.erreur) return r;
    const l = await prisma.locataireImmo.create({ data: r.data, select: { id: true } });
    ids.push(l.id);
  }
  return { ids };
}

// Revenus et dépenses d'une année par immeuble (voir rendement(),
// lib/immobilierCalculs.js) : loyers facturés et perçus, dépenses, factures
// des réparations de l'année (filtreCoutsReparations)
export async function donneesRendement(annee) {
  const du = new Date(Date.UTC(annee, 0, 1));
  const au = new Date(Date.UTC(annee + 1, 0, 1));
  const viaBail = { bail: { select: { logement: { select: { immeubleId: true } } } } };
  const [charges, paiements, depenses, reparations] = await Promise.all([
    prisma.chargeImmo.findMany({ where: { date: { gte: du, lt: au } }, select: { montant: true, ...viaBail } }),
    prisma.paiementImmo.findMany({ where: { date: { gte: du, lt: au } }, select: { montant: true, ...viaBail } }),
    prisma.depenseImmo.findMany({ where: { date: { gte: du, lt: au } }, select: { immeubleId: true, montant: true, categorie: true } }),
    prisma.reparationImmo.findMany({
      where: filtreCoutsReparations({ gte: du, lt: au }),
      select: { id: true, immeubleId: true, coutReel: true, numero: true, titre: true, statut: true, categorie: true, poste: true, immobilisation: true, entrepreneur: true, numeroFacture: true, dateFacture: true, dateFin: true, creeLe: true },
    }),
  ]);
  const aplatir = (x) => ({ montant: x.montant, immeubleId: x.bail.logement.immeubleId });
  return { charges: charges.map(aplatir), paiements: paiements.map(aplatir), depenses, reparations: reparations.map((r) => ({ ...r, date: dateCoutReparation(r) })) };
}

// ---------- Documents générés (lib/pdfImmobilier.js) ----------

const INCLURE_BAIL = {
  logement: { include: { immeuble: true } },
  locataires: { orderBy: { nom: "asc" } },
  charges: { orderBy: { date: "asc" } },
  paiements: { orderBy: { date: "asc" } },
};
export const bailComplet = (id) => prisma.bailImmo.findUnique({ where: { id }, include: INCLURE_BAIL });

const dateValide = (v) => /^\d{4}-\d{2}-\d{2}/.test(v || "");
const aMidi = (v) => new Date(`${String(v).slice(0, 10)}T12:00:00Z`);
const montant = (v) => Number(String(v ?? "").replace(",", ".").replace(/\s/g, ""));

// Marque des valeurs d'un document préparées par le serveur (calcul de
// hausse, lib/immobilierHausses.js ; état des lieux, lib/etatsLieux.js) : une
// requête du navigateur ne peut pas la porter
export const VALEURS_SERVEUR = Symbol("valeurs préparées par le serveur");

// Vérifie les valeurs propres à chaque document → { valeurs } ou { erreur }
function valeursDocument(type, bail, v) {
  const aujourdhui = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(new Date());
  const r = { ...v, dateAvis: aMidi(dateValide(v.dateAvis) ? v.dateAvis : aujourdhui) };
  switch (type) {
    case "AVIS_MODIFICATION":
      if (bail.statut !== "ACTIF") return { erreur: "Ce bail n'est plus en cours." };
      if (!bail.dateFin) return { erreur: "Bail à durée indéterminée : l'avis de modification se rédige à la main pour l'instant." };
      r.nouveauLoyer = montant(v.nouveauLoyer ?? bail.nouveauLoyer);
      if (!(r.nouveauLoyer > 0)) return { erreur: "Indique le nouveau loyer proposé." };
      if (v.duree && !(Number(v.duree) >= 1 && Number(v.duree) <= 120)) return { erreur: "Durée invalide (1 à 120 mois)." };
      r.autresModifications = String(v.autresModifications || "").slice(0, 1000);
      r.servicesPersonne = String(v.servicesPersonne || "").trim().slice(0, 200);
      r.texteObligatoire = VERSION_TEXTE_AVIS;
      break;
    case "AVIS_REPRISE":
      if (!String(v.beneficiaire || "").trim()) return { erreur: "Indique la personne qui habitera le logement." };
      if (!dateValide(v.dateReprise)) return { erreur: "Indique la date de la reprise." };
      r.dateReprise = aMidi(v.dateReprise);
      r.beneficiaire = String(v.beneficiaire).slice(0, 160);
      r.lien = String(v.lien || "").slice(0, 120);
      break;
    case "AVIS_ACCES":
      if (!dateValide(v.dateAcces)) return { erreur: "Indique la date de la visite." };
      r.dateAcces = aMidi(v.dateAcces);
      r.heure = String(v.heure || "").slice(0, 40);
      r.details = String(v.details || "").slice(0, 600);
      break;
    case "RAPPEL_RETARD":
    case "MISE_EN_DEMEURE":
      if (etatCompte(bail).enRetard <= 0.005) return { erreur: "Ce bail n'a aucun montant en retard (un loyer pas encore échu n'est pas en retard)." };
      r.delaiJours = Math.min(Math.max(Number(v.delaiJours) || 10, 1), 60);
      break;
    case "ETAT_LIEUX":
      r.moment = v.moment === "SORTIE" ? "SORTIE" : "ENTREE";
      r.dateVisite = dateValide(v.dateVisite) ? aMidi(v.dateVisite) : r.dateAvis;
      break;
    case "FICHE_BAIL":
      break;
    case "BIENVENUE":
      // Texte court : la lettre tient sur une page (lettreBienvenue)
      for (const [k, max] of Object.entries(MAX_BIENVENUE)) r[k] = String(v[k] ?? "").replace(/\s+/g, " ").trim().slice(0, max);
      r.portail = bail.locataires.some((l) => l.jetonPortail);
      break;
    case "CALCUL_HAUSSE":
      if (!v[VALEURS_SERVEUR] || !v.calcul) return { erreur: "Le calcul de la hausse se fait dans Immeuble → Hausses de loyer." };
      break;
    case "ETAT_LIEUX_NUMERIQUE":
      if (!v[VALEURS_SERVEUR] || !Array.isArray(v.pieces)) return { erreur: "L'état des lieux numérique se remplit depuis la fiche du bail (États des lieux)." };
      r.moment = v.moment === "SORTIE" ? "SORTIE" : "ENTREE";
      break;
    case "MODELE": {
      // Lettre faite d'un modèle (lib/modelesImmo.js) : le texte rempli et
      // relu à l'écran arrive tel quel
      const texte = String(v.texte || "").replace(/\r\n?/g, "\n").replace(/\s+$/, "").slice(0, MAX_MODELE.contenu);
      if (!texte.trim()) return { erreur: "Le texte de la lettre est vide." };
      r.texte = texte;
      r.titre = String(v.titre || "").replace(/\s+/g, " ").trim().slice(0, 150) || "Lettre";
      r.signature = SIGNATURES_MODELE.some((s) => s.code === v.signature) ? v.signature : "AUCUNE";
      r.categorie = CATEGORIES_MODELE.includes(v.categorie) ? v.categorie : "AVIS";
      if (v.faireSigner && r.signature === "AUCUNE") return { erreur: "Ce modèle n'est pas à faire signer." };
      if (v.faireSigner && bail.locataires.length === 0) return { erreur: "Inscris au moins un locataire au bail." };
      break;
    }
    case "BAIL_LOGEMENT":
    case "BAIL_FORMULAIRE":
      if (bail.locataires.length === 0) return { erreur: "Inscris au moins un locataire au bail." };
      if (type === "BAIL_FORMULAIRE" && bail.logement?.type !== "LOGEMENT") return { erreur: "Le formulaire de bail de logement ne sert que pour un logement." };
      // Un bail signé en ligne aujourd'hui est conclu aujourd'hui
      if (type === "BAIL_FORMULAIRE" && (!formulaireBailValide(r.dateAvis) || (v.faireSigner && !formulaireBailValide(aujourdhui)))) return { erreur: MESSAGE_FORMULAIRE_ECHU };
      r.lieu = String(v.lieu || "").slice(0, 120);
      break;
    default:
      return { erreur: "Type de document inconnu." };
  }
  return { valeurs: r };
}

const TITRES_DOCUMENTS = {
  MODELE: (v, bail) => `${v.titre} — ${bail.locataires.map((l) => l.nom).join(", ") || "locataire"}`.slice(0, 200),
  BIENVENUE: (v, bail) => `Lettre de bienvenue — ${bail.locataires.map((l) => l.nom).join(", ") || "locataire"}`.slice(0, 200),
  AVIS_MODIFICATION: (v) => `Avis de modification du bail — nouveau loyer de ${v.nouveauLoyer.toFixed(2).replace(".", ",")} $`,
  AVIS_REPRISE: () => "Avis de reprise du logement",
  AVIS_ACCES: (v) => `Avis d'accès au logement — ${v.dateAcces.toISOString().slice(0, 10)}`,
  RAPPEL_RETARD: () => "Rappel — loyer en retard",
  MISE_EN_DEMEURE: () => "Mise en demeure — loyer impayé",
  ETAT_LIEUX: (v) => `État des lieux — ${v.moment === "SORTIE" ? "sortie" : "entrée"}`,
  FICHE_BAIL: () => "Fiche de bail (pour remplir le formulaire du TAL)",
  ETAT_LIEUX_NUMERIQUE: (v) => `État des lieux — ${v.moment === "SORTIE" ? "sortie" : "entrée"} du ${v.dateAvis.toISOString().slice(0, 10)}`,
  CALCUL_HAUSSE: (v) => `Calcul de la hausse de loyer — nouveau loyer de ${v.calcul.nouveauLoyer.toFixed(2).replace(".", ",")} $`,
  BAIL_FORMULAIRE: (v, bail) => `Bail de logement (formulaire obligatoire) — ${bail.locataires.map((l) => l.nom).join(", ")}`.slice(0, 200),
  BAIL_LOGEMENT: (v, bail) => `Bail de logement — ${bail.dateFin ? `${bail.dateDebut.toISOString().slice(0, 10)} au ${bail.dateFin.toISOString().slice(0, 10)}` : `depuis le ${bail.dateDebut.toISOString().slice(0, 10)}`}`,
};

// Instantané (JSON) des données qui ont produit un document → objets avec
// leurs dates, pour le reproduire à l'identique (lib/signatureImmo.js)
const DATE_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
export const revivreInstantane = (x) => JSON.parse(JSON.stringify(x), (k, v) => (typeof v === "string" && DATE_ISO.test(v) ? new Date(v) : v));

// Génère le PDF et le range dans les documents du bail. L'avis de
// modification note aussi, au besoin, le nouveau loyer et la date d'envoi sur
// le bail. → { id } ou { erreur }
export async function genererDocumentBail(bailId, type, entree, creePar) {
  const { TYPES_DOCUMENTS_GENERES } = await import("./pdfImmobilier");
  const def = TYPES_DOCUMENTS_GENERES[type];
  if (!def) return { erreur: "Type de document inconnu." };
  const bail = await bailComplet(bailId);
  if (!bail) return { erreur: "Bail introuvable." };
  const r = valeursDocument(type, bail, entree || {});
  if (r.erreur) return r;
  // Formulaire de bail, section G : loyer le plus bas des 12 mois précédents,
  // d'après les baux du logement, s'il n'est pas inscrit dans le bail
  if (type === "BAIL_FORMULAIRE" && bail.loyerAncien == null && !bail.immeubleNeuf) {
    const anterieurs = await prisma.bailImmo.findMany({ where: { logementId: bail.logementId, dateDebut: { lt: bail.dateDebut } }, select: { id: true, dateDebut: true, dateFin: true, terminaisonLe: true, loyer: true } });
    r.valeurs.loyerAncienCalcule = loyerPlusBas12Mois(bail, anterieurs)?.montant ?? null;
  }
  const { infosLocateur: obtenirInfosEntreprise } = await import("./locateurImmo");
  const entreprise = await obtenirInfosEntreprise();
  // Formulaire de bail : la fiche du locateur (section A), gardée dans l'instantané
  if (type === "BAIL_FORMULAIRE") r.valeurs.locateur = await (await import("./locateurImmo")).lireLocateur(entreprise);
  const donnees = await def.fonction(bail, entreprise, r.valeurs);
  const titre = TITRES_DOCUMENTS[type](r.valeurs, bail);
  if (type === "BIENVENUE") await retenirBienvenue(bail.logement.immeubleId, r.valeurs);
  // Document à faire signer : on garde de quoi le reproduire avec les
  // signatures (sans le compte, inutile à ces documents)
  const instantane = def.signature ? JSON.parse(JSON.stringify({
    bail: { ...bail, charges: [], paiements: [], locataires: bail.locataires.map(({ id, nom, courriel, telephone, telephone2, adresse, appartement, ville, codePostal }) => ({ id, nom, courriel, telephone, telephone2, adresse, appartement, ville, codePostal })) },
    entreprise, valeurs: r.valeurs,
  })) : undefined;
  const nom = `${titre.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80)}.pdf`;
  const doc = await prisma.documentImmo.create({
    data: {
      titre, categorie: type === "MODELE" ? r.valeurs.categorie : def.categorie, date: r.valeurs.dateAvis,
      description: type === "MODELE" ? "Généré par l'appli à partir d'un modèle de lettre." : `Généré par l'appli — ${def.label.toLowerCase()}.`,
      immeubleId: bail.logement.immeubleId, logementId: bail.logementId, bailId: bail.id,
      locataireId: bail.locataires.length === 1 ? bail.locataires[0].id : null,
      nom, typeMime: "application/pdf", taille: donnees.length, donnees, creePar, visibleLocataire: Boolean(def.locataire),
      genre: type, instantane,
    },
    select: { id: true },
  });
  if (type === "AVIS_MODIFICATION" && entree.marquerEnvoye !== false) {
    await prisma.bailImmo.update({ where: { id: bail.id }, data: { nouveauLoyer: r.valeurs.nouveauLoyer, avisEnvoyeLe: r.valeurs.dateAvis, reponseAvis: null } });
  }
  // Le locateur signe aussi : bail, ou modèle « à faire signer par les deux parties »
  return { id: doc.id, locateurSigne: type === "BAIL_LOGEMENT" || type === "BAIL_FORMULAIRE" || (type === "MODELE" && r.valeurs.signature === "PARTIES") };
}

// ---------- Modèles de lettres (lib/modelesImmo.js) ----------
//
// Réglage immo_modeles : [{ id, nom, contenu, note, signature, categorie }].
// Tant qu'il n'existe pas, les modèles de départ sont offerts ; la première
// modification les y inscrit, et un modèle supprimé ne revient pas
// (sauf par « Rétablir les modèles de départ »).

const CLE_MODELES = "immo_modeles";

export async function lireModelesImmo() {
  const brut = (await prisma.parametre.findUnique({ where: { cle: CLE_MODELES } }))?.valeur;
  if (!brut) return MODELES_DEPART;
  try {
    const liste = JSON.parse(brut);
    return Array.isArray(liste) ? liste : MODELES_DEPART;
  } catch {
    return MODELES_DEPART;
  }
}

async function ecrireModelesImmo(liste) {
  const valeur = JSON.stringify(liste);
  await prisma.parametre.upsert({ where: { cle: CLE_MODELES }, update: { valeur }, create: { cle: CLE_MODELES, valeur } });
}

// Ajoute ou remplace un modèle (même id) → { modele } ou { erreur }
export async function enregistrerModeleImmo(entree) {
  const r = validerModele(entree);
  if (r.erreur) return r;
  const liste = await lireModelesImmo();
  if (!liste.some((m) => m.id === r.modele.id) && liste.length >= 100) return { erreur: "Maximum de 100 modèles." };
  await ecrireModelesImmo(liste.some((m) => m.id === r.modele.id) ? liste.map((m) => (m.id === r.modele.id ? r.modele : m)) : [...liste, r.modele]);
  return r;
}

export async function supprimerModeleImmo(id) {
  await ecrireModelesImmo((await lireModelesImmo()).filter((m) => m.id !== id));
}

// Remet les modèles de départ qui manquent (supprimés), sans toucher aux autres
export async function retablirModelesImmo() {
  const liste = await lireModelesImmo();
  const manquants = MODELES_DEPART.filter((d) => !liste.some((m) => m.id === d.id));
  await ecrireModelesImmo([...liste, ...manquants]);
  return manquants.length;
}

// ---------- Lettre de bienvenue ----------
//
// Ce qui vaut pour tout l'immeuble (urgence, déchets, espaces communs) est
// retenu à chaque lettre et proposé pour la suivante du même immeuble
// (réglage immo_bienvenue : { [immeubleId]: { urgence, dechets, espaces } }).

export const MAX_BIENVENUE = { remiseCles: 160, personneRessource: 160, urgence: 220, stationnement: 160, dechets: 200, espaces: 220, mot: 420 };
const CLE_BIENVENUE = "immo_bienvenue";
const CHAMPS_IMMEUBLE_BIENVENUE = ["urgence", "dechets", "espaces"];

async function lireBienvenue() {
  try {
    return JSON.parse((await prisma.parametre.findUnique({ where: { cle: CLE_BIENVENUE } }))?.valeur || "{}") || {};
  } catch {
    return {};
  }
}

export async function bienvenueImmeuble(immeubleId) {
  return (await lireBienvenue())[immeubleId] || {};
}

async function retenirBienvenue(immeubleId, v) {
  const tout = await lireBienvenue();
  tout[immeubleId] = Object.fromEntries(CHAMPS_IMMEUBLE_BIENVENUE.map((k) => [k, v[k] || ""]));
  const valeur = JSON.stringify(tout);
  await prisma.parametre.upsert({ where: { cle: CLE_BIENVENUE }, update: { valeur }, create: { cle: CLE_BIENVENUE, valeur } });
}

// ---------- Portail des locataires ----------
//
// /portail-locataire/<jeton> : espace sécurisé par un lien secret propre à
// chaque locataire — son logement et son bail, son compte et ses reçus, les
// documents qui lui sont permis, ses demandes de réparation et leur suivi,
// et sa réponse à un avis de modification du bail.

export function nouveauJeton() {
  return crypto.randomBytes(24).toString("base64url");
}

// base : l'adresse de l'appli (adresseDeLaRequete() quand une personne
// ouvre ou envoie le lien, lib/adressePublique.js)
export function lienPortailLocataire(jeton, base = adressePublique()) {
  return `${base}/portail-locataire/${jeton}`;
}

// Locataire d'un lien de portail, si le module est actif → ou null
export async function locataireParJeton(jeton) {
  if (!jeton || typeof jeton !== "string" || jeton.length < 20) return null;
  if (!(await immobilierActif())) return null;
  return prisma.locataireImmo.findUnique({ where: { jetonPortail: jeton } });
}

// Baux de ce locataire (en cours d'abord) avec ce qu'il faut pour les filtres
export function bauxDuLocataire(locataireId) {
  return prisma.bailImmo.findMany({
    where: { locataires: { some: { id: locataireId } } },
    select: { id: true, statut: true, logementId: true, logement: { select: { immeubleId: true } } },
  });
}

// Filtre Prisma des documents qu'un locataire peut voir : marqués visibles,
// et rattachés à lui, à un de ses baux, à son logement actuel, ou à tout son
// immeuble (règlement de l'immeuble, avis à tous)
export function filtreDocumentsLocataire(locataireId, baux) {
  const actifs = baux.filter((b) => b.statut === "ACTIF");
  return {
    visibleLocataire: true,
    OR: [
      { locataireId },
      { bailId: { in: baux.map((b) => b.id) } },
      { logementId: { in: actifs.map((b) => b.logementId) }, bailId: null, locataireId: null },
      { immeubleId: { in: actifs.map((b) => b.logement.immeubleId) }, logementId: null, bailId: null, locataireId: null },
    ],
  };
}

// Réparations qu'il voit : celles qu'il a signalées, et celles de son logement actuel
export function filtreReparationsLocataire(locataireId, baux) {
  return { OR: [{ locataireId }, { logementId: { in: baux.filter((b) => b.statut === "ACTIF").map((b) => b.logementId) } }] };
}

async function envoyerCourrielImmo({ a, sujet, lignes }) {
  if (!process.env.RESEND_API_KEY) throw new Error("L'envoi de courriel n'est pas configuré (RESEND_API_KEY manquant).");
  const { Resend } = await import("resend");
  const { infosLocateur: obtenirInfosEntreprise } = await import("./locateurImmo");
  const { nomEntreprise } = await obtenirInfosEntreprise();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const de = process.env.RESEND_FROM_EMAIL || "onboarding@resend.dev";
  const { error } = await resend.emails.send({ from: `${nomEntreprise} <${de}>`, to: a, subject: sujet, text: lignes.join("\n") });
  if (error) throw new Error(error.message || JSON.stringify(error));
}

// Lien du portail envoyé au locataire. Lance une erreur si l'envoi échoue.
export async function envoyerLienPortailLocataire(locataire, base) {
  const { infosLocateur: obtenirInfosEntreprise } = await import("./locateurImmo");
  const { nomEntreprise, telephone } = await obtenirInfosEntreprise();
  await envoyerCourrielImmo({
    a: locataire.courriel,
    sujet: `Votre espace locataire — ${nomEntreprise}`,
    lignes: [
      `Bonjour ${locataire.nom},`,
      "",
      "Voici le lien de votre espace locataire. Vous y trouverez votre bail et votre compte de loyer (avec vos reçus), les documents qui vous concernent, et vous pourrez y faire une demande de réparation et en suivre la progression.",
      "",
      lienPortailLocataire(locataire.jetonPortail, base),
      "",
      "Ce lien vous est personnel : ne le partagez pas.",
      ...(telephone ? ["", `Pour toute question : ${telephone}`] : []),
      "",
      nomEntreprise,
    ],
  });
}

// Suite d'un changement d'une réparation (à la main ou tout seul) : le
// locataire qui l'a demandée est avisé quand l'état, la date prévue ou la
// réponse changent
export async function suiteReparation(r, avant) {
  if (!r.locataireId) return;
  const messages = [];
  if (r.statut !== avant.statut) messages.push(`Nouvel état : ${libelle(STATUTS_REPARATION, r.statut)}.`);
  if (r.datePrevue && String(r.datePrevue) !== String(avant.datePrevue)) messages.push(`Travaux prévus le ${dateLisible(r.datePrevue)}.`);
  if (r.reponse && r.reponse !== avant.reponse) messages.push(r.reponse);
  if (messages.length > 0) await aviserLocataireReparation(r.id, messages.join("\n\n"));
}

// Statut qui suit tout seul (lib/taxesTravaux.js) : réparations planifiées
// dont le jour prévu est venu → en cours. Appelé chaque heure
// (planificateur). → nombre de réparations avancées
export async function avancerReparations() {
  const { statutAutomatique, STATUTS_AUTO } = await import("./taxesTravaux");
  const candidats = await prisma.reparationImmo.findMany({ where: { statut: { in: ["NOUVELLE", "PLANIFIEE"] }, OR: [{ datePrevue: { not: null } }, { bonEnvoyeLe: { not: null } }] } });
  let n = 0;
  for (const r of candidats) {
    const statut = statutAutomatique(r, STATUTS_AUTO.immo);
    if (statut === r.statut) continue;
    const fait = await prisma.reparationImmo.updateMany({ where: { id: r.id, statut: r.statut }, data: { statut } });
    if (fait.count === 0) continue;
    await suiteReparation({ ...r, statut }, r);
    n++;
  }
  return n;
}

// Avis de progression d'une réparation au locataire qui l'a demandée (s'il a
// un courriel et accepte les avis). Ne lance jamais d'erreur. → true si envoyé
export async function aviserLocataireReparation(reparationId, message) {
  try {
    if (!process.env.RESEND_API_KEY) return false;
    const r = await prisma.reparationImmo.findUnique({ where: { id: reparationId }, include: { locataire: true } });
    const l = r?.locataire;
    if (!l?.courriel || !l.avisCourriel) return false;
    const { infosLocateur: obtenirInfosEntreprise } = await import("./locateurImmo");
    const { nomEntreprise, telephone } = await obtenirInfosEntreprise();
    await envoyerCourrielImmo({
      a: l.courriel,
      sujet: `Votre demande ${r.numero} — ${libelle(STATUTS_REPARATION, r.statut)}`,
      lignes: [
        `Bonjour ${l.nom},`, "", `Du nouveau pour votre demande ${r.numero} : « ${r.titre} ».`, "", message, "",
        `État : ${libelle(STATUTS_REPARATION, r.statut)}`,
        ...(l.jetonPortail ? ["", "Suivre la demande dans votre espace locataire :", lienPortailLocataire(l.jetonPortail)] : []),
        ...(telephone ? ["", `Pour toute question : ${telephone}`] : []),
        "", nomEntreprise,
      ],
    });
    return true;
  } catch (e) {
    console.error("Avis de réparation non envoyé :", e.message || e);
    return false;
  }
}
