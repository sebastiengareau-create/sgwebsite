// Prélèvement bancaire préautorisé (DPA) de la Copropriété, de
// l'Immobilier et des Abonnements, avec Stripe (« acss_debit », débit
// préautorisé canadien). Calculs purs : lib/prelevementCalculs.js. Exige le
// module Paiement en ligne (Stripe configuré) et le réglage du module
// (copro_prelevement, immo_prelevement, abo_prelevement), activé dans ses
// Automatisations (Abonnements : Réglages).
//
//  1. Adhésion, au portail : « 🏦 Adhérer au prélèvement automatique »
//     ouvre la page de Stripe (Checkout, mode « setup ») où le copropriétaire
//     ou le locataire entre son compte de banque, le vérifie (instantanément,
//     sinon par microdépôts en 1 ou 2 jours) et signe l'accord de DPA
//     (calendrier « interval », usage personnel). Stripe lui envoie la
//     confirmation de l'accord, puis un avis à chaque débit (règle H1 de
//     Paiements Canada).
//  2. Chaque mois, le jour de l'échéance (cotisation, ou jour de paiement du
//     bail), le planificateur prélève les charges du mois moins ce qui est
//     payé d'avance (montantAPrelever) : un PaymentIntent par mois, « en
//     cours » quelques jours ouvrables.
//  3. Stripe confirme (payment_intent.succeeded) : le paiement s'inscrit au
//     compte (mode Prélèvement préautorisé), aux livres si le module y est
//     relié, avec le reçu ; frais de Stripe en dépense. Refusé
//     (payment_intent.payment_failed) : avis au gestionnaire, le montant
//     reste dû.
//  Un seul prélèvement actif par unité ou par bail ; le titulaire l'annule au
//  portail, le gestionnaire dans Comptes à recevoir ou Loyers (le moyen de
//  paiement est retiré chez Stripe : plus aucun débit).
//
// Abonnements (module « ABO ») : le client adhère depuis la page de paiement
// d'une facture (/payer-facture/<jeton>) ou par le lien d'adhésion de son
// abonnement (/prelevement-abonnement/<jeton>, copié ou envoyé depuis la
// fiche de l'abonnement) ; accord « entreprise » (business). Ensuite, chaque
// facture de l'abonnement est prélevée à son échéance, une fois
// (facturesAPrelever) — une facture échue avant l'adhésion se prélève d'un
// clic sur sa fiche (« Prélever maintenant ») ; un débit refusé aussi.
// Reçu : paiement inscrit sur la facture (mode Prélèvement préautorisé,
// compte « Paiements en ligne (Stripe) »), reçu par courriel, aux livres si
// les Abonnements y sont reliés, frais de Stripe en frais bancaires.
import { prisma } from "./prisma";
import { notifier } from "./notifications";
import { argent } from "./format";
import { adressePublique } from "./adressePublique";
import crypto from "crypto";
import { appelStripe, fraisStripe, paiementEnLigneActif, inscrireCopro, inscrireImmo, inscrireAbo, comptabiliserFraisStripe } from "./paiementEnLigne";
import { montantAPrelever, prelevementDu, descriptionMandat, banqueLisible, typeTransaction, facturesAPrelever, periodeDebit, etatPrelevementFacture } from "./prelevementCalculs";

const CLES = { COPRO: "copro_prelevement", IMMO: "immo_prelevement", ABO: "abo_prelevement" };
// Le compte que couvre une adhésion : son unité, son bail ou son abonnement
const cibleDe = (p) => (p.uniteId ? { uniteId: p.uniteId } : p.bailId ? { bailId: p.bailId } : { abonnementId: p.abonnementId });
const OUVERTS = ["OUVERT", "VERIFICATION", "ACTIF"];
const jourQuebec = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto" }).format(d);
const heureQuebec = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Toronto", hour: "numeric", hourCycle: "h23" }).format(new Date()));

// ---------- Réglages ----------

export async function lireReglagesPrelevement(m) {
  const v = (await prisma.parametre.findUnique({ where: { cle: CLES[m] } }))?.valeur;
  let r = {};
  try { r = v ? JSON.parse(v) : {}; } catch { r = {}; }
  return { actif: r.actif === true };
}

export async function enregistrerReglagesPrelevement(m, entree) {
  if (!CLES[m]) return { erreur: "Module inconnu." };
  if (entree.actif === true && !(await paiementEnLigneActif())) return { erreur: "Active d'abord le paiement en ligne (Stripe) dans Administrateur → Modules." };
  const valeur = JSON.stringify({ actif: entree.actif === true });
  await prisma.parametre.upsert({ where: { cle: CLES[m] }, update: { valeur }, create: { cle: CLES[m], valeur } });
  return { ok: true };
}

// Offert au portail : réglage du module et Stripe prêt
export async function prelevementOffert(m) {
  return (await lireReglagesPrelevement(m)).actif && (await paiementEnLigneActif());
}

// ---------- Portail ----------

const CHAMPS_PORTAIL = { id: true, uniteId: true, bailId: true, coproprietaireId: true, locataireId: true, nom: true, statut: true, banque: true, activeLe: true, creeLe: true, debits: { orderBy: { creeLe: "desc" }, take: 6, select: { id: true, periode: true, montant: true, statut: true, creeLe: true } } };

// Prélèvements des unités de ce copropriétaire (le sien ou celui d'un
// copropriétaire de la même unité) ou des baux de ce locataire, en
// vérification ou actifs ; « sien » : il peut l'annuler
export async function prelevementsDuPortail({ coproprietaireId, locataireId }) {
  let where;
  if (coproprietaireId) {
    const unites = (await prisma.proprieteCopro.findMany({ where: { coproprietaireId, dateFin: null }, select: { uniteId: true } })).map((p) => p.uniteId);
    where = { module: "COPRO", uniteId: { in: unites } };
  } else {
    const baux = (await prisma.bailImmo.findMany({ where: { locataires: { some: { id: locataireId } } }, select: { id: true } })).map((b) => b.id);
    where = { module: "IMMO", bailId: { in: baux } };
  }
  const liste = await prisma.prelevementBancaire.findMany({
    where: { ...where, statut: { in: ["VERIFICATION", "ACTIF"] } },
    select: CHAMPS_PORTAIL, orderBy: { creeLe: "desc" },
  });
  return liste.map(({ coproprietaireId: c, locataireId: l, ...p }) => ({ ...p, sien: coproprietaireId ? c === coproprietaireId : l === locataireId }));
}

async function ouvrirAdhesion({ module, cible, titulaire, personne, lieu, retour }) {
  if (!(await prelevementOffert(module))) throw new Error("Le prélèvement automatique n'est pas offert.");
  const deja = await prisma.prelevementBancaire.findFirst({ where: { module, ...cible, statut: { in: ["ACTIF", "VERIFICATION"] } }, select: { statut: true } });
  if (deja) throw new Error(deja.statut === "ACTIF" ? "Le prélèvement automatique est déjà actif pour ce compte." : "Une adhésion attend la vérification du compte de banque.");
  const client = await appelStripe("POST", "customers", { name: personne.nom.slice(0, 200), email: personne.courriel || undefined, metadata: { kontrolshop: "1", module } });
  const session = await appelStripe("POST", "checkout/sessions", {
    mode: "setup",
    locale: "fr-CA",
    customer: client.id,
    payment_method_types: ["acss_debit"],
    payment_method_options: {
      acss_debit: {
        currency: "cad",
        mandate_options: { payment_schedule: "interval", interval_description: descriptionMandat(module, lieu).slice(0, 500), transaction_type: typeTransaction(module) },
      },
    },
    success_url: `${retour}?prelevement=reussi`,
    cancel_url: `${retour}?prelevement=annule`,
    metadata: { kontrolshop: "1", type: "PRELEVEMENT", module },
  });
  await prisma.prelevementBancaire.create({ data: { module, ...cible, ...titulaire, nom: personne.nom, courriel: personne.courriel || null, sessionId: session.id, customerId: client.id } });
  return session.url;
}

// Au portail du copropriétaire : une unité qui est à lui → adresse de la page de Stripe
export async function adhererCopro(jeton, uniteId) {
  const { coproprietaireParJeton } = await import("./copropriete");
  const c = await coproprietaireParJeton(jeton);
  if (!c) throw new Error("Ce lien n'est plus valide.");
  const p = await prisma.proprieteCopro.findFirst({
    where: { coproprietaireId: c.id, uniteId: String(uniteId || ""), dateFin: null },
    select: { unite: { select: { id: true, numero: true, batiment: { select: { nom: true } } } } },
  });
  if (!p) throw new Error("Cette unité n'est pas à votre nom.");
  const lieu = `l'unité ${p.unite.numero}${p.unite.batiment?.nom ? `, ${p.unite.batiment.nom}` : ""}`;
  return ouvrirAdhesion({ module: "COPRO", cible: { uniteId: p.unite.id }, titulaire: { coproprietaireId: c.id }, personne: c, lieu, retour: `${adressePublique()}/portail-copro/${jeton}` });
}

// À l'espace locataire : un bail de ce locataire
export async function adhererImmo(jeton, bailId) {
  const { locataireParJeton } = await import("./immobilier");
  const { nomLogement } = await import("./immobilierCalculs");
  const l = await locataireParJeton(jeton);
  if (!l) throw new Error("Ce lien n'est plus valide.");
  const bail = await prisma.bailImmo.findFirst({
    where: { id: String(bailId || ""), statut: "ACTIF", locataires: { some: { id: l.id } } },
    select: { id: true, logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } } },
  });
  if (!bail) throw new Error("Ce bail n'est pas à votre nom, ou il n'est plus en cours.");
  const lieu = `${nomLogement(bail.logement)}, ${bail.logement.immeuble.nom}`;
  return ouvrirAdhesion({ module: "IMMO", cible: { bailId: bail.id }, titulaire: { locataireId: l.id }, personne: l, lieu, retour: `${adressePublique()}/portail-locataire/${jeton}` });
}

// ---------- Abonnements : adhésion ----------

const INCLURE_ABO = { id: true, titre: true, statut: true, contactNom: true, contactCourriel: true, jetonPrelevement: true, client: { select: { id: true, nom: true, courriel: true } } };

async function adhererAbo(abo, retour) {
  if (!abo) throw new Error("Ce lien n'est plus valide.");
  if (abo.statut !== "ACTIF") throw new Error("Cet abonnement n'est plus actif : communiquez avec nous.");
  const courriel = [abo.contactCourriel, abo.client.courriel].find((c) => /.+@.+\..+/.test(c || "")) || null;
  return ouvrirAdhesion({
    module: "ABO", cible: { abonnementId: abo.id }, titulaire: { clientId: abo.client.id },
    personne: { nom: abo.client.nom, courriel }, lieu: `l'abonnement « ${abo.titre} » de ${abo.client.nom}`, retour,
  });
}

// Depuis la page de paiement d'une facture : l'abonnement de cette facture
export async function adhererAboParFacture(jetonFacture) {
  const f = jetonFacture ? await prisma.factureAbonnement.findUnique({ where: { jetonPaiement: String(jetonFacture) }, select: { statut: true, abonnement: { select: INCLURE_ABO } } }) : null;
  if (!f || f.statut === "ANNULEE" || !f.abonnement) throw new Error("Ce lien n'est plus valide.");
  return adhererAbo(f.abonnement, `${adressePublique()}/payer-facture/${jetonFacture}`);
}

// Depuis le lien d'adhésion de l'abonnement
export async function adhererAboParLien(jeton) {
  const abo = await abonnementParJetonPrelevement(jeton);
  return adhererAbo(abo, `${adressePublique()}/prelevement-abonnement/${jeton}`);
}

export async function abonnementParJetonPrelevement(jeton) {
  return jeton ? prisma.abonnement.findUnique({ where: { jetonPrelevement: String(jeton) }, select: { ...INCLURE_ABO, frequence: true, lignes: { select: { quantite: true, prixUnitaire: true } } } }) : null;
}

// Lien d'adhésion de l'abonnement, créé au premier besoin
export async function lienAdhesionAbo(abonnementId, base = adressePublique()) {
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId || "" }, select: { id: true, jetonPrelevement: true } });
  if (!abo) return null;
  let jeton = abo.jetonPrelevement;
  if (!jeton) {
    jeton = crypto.randomBytes(24).toString("base64url");
    await prisma.abonnement.update({ where: { id: abo.id }, data: { jetonPrelevement: jeton } });
  }
  return `${base}/prelevement-abonnement/${jeton}`;
}

// Adhésion de l'abonnement (en vérification ou active), pour les pages du
// client : sans les identifiants de Stripe ; « sien » : il peut l'annuler
export async function prelevementAboPublic(abonnementId) {
  if (!abonnementId) return null;
  const p = await prisma.prelevementBancaire.findFirst({
    where: { module: "ABO", abonnementId, statut: { in: ["VERIFICATION", "ACTIF"] } },
    orderBy: { creeLe: "desc" },
    select: { id: true, nom: true, statut: true, banque: true, activeLe: true, creeLe: true, debits: { where: { montant: { gt: 0 } }, orderBy: { creeLe: "desc" }, take: 6, select: { id: true, periode: true, montant: true, statut: true, creeLe: true } } },
  });
  return p ? { ...p, sien: true } : null;
}

// Le client annule depuis sa page (facture ou lien d'adhésion de cet abonnement)
export async function annulerPrelevementAbo(abonnementId, id, par) {
  return annulerPrelevement(id, { par, verifier: (p) => p.module === "ABO" && p.abonnementId === abonnementId });
}

// Invitation à adhérer, par courriel au contact de facturation
export async function envoyerInvitationPrelevement(abonnementId, { envoyePar = "Abonnements", base } = {}) {
  if (!process.env.RESEND_API_KEY) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  if (!(await prelevementOffert("ABO"))) return { erreur: "Active d'abord le prélèvement automatique dans Abonnements → Réglages." };
  const abo = await prisma.abonnement.findUnique({ where: { id: abonnementId || "" }, select: INCLURE_ABO });
  if (!abo) return { erreur: "Abonnement introuvable.", status: 404 };
  if (abo.statut !== "ACTIF") return { erreur: "Cet abonnement n'est pas actif." };
  const a = [abo.contactCourriel, abo.client.courriel].find((c) => /.+@.+\..+/.test(c || ""));
  if (!a) return { erreur: "Ce client n'a pas de courriel valide (fiche du client ou courriel de facturation de l'abonnement)." };
  const lien = await lienAdhesionAbo(abo.id, base);
  const { obtenirInfosEntreprise } = await import("./config");
  const { envoyerEtJournaliser } = await import("./abonnementsEnvois");
  const entreprise = await obtenirInfosEntreprise();
  const signature = [entreprise.personneResponsable || entreprise.nomEntreprise, ...(entreprise.personneResponsable ? [entreprise.nomEntreprise] : [])];
  const corps = [
    `Bonjour ${abo.contactNom || abo.client.nom},`, "",
    `Pour ne plus avoir à penser au paiement de votre abonnement « ${abo.titre} », vous pouvez adhérer au prélèvement automatique : chaque facture sera prélevée dans votre compte de banque à sa date d'échéance.`,
    "", `Pour adhérer, en quelques minutes : ${lien}`, "",
    "Vous entrez votre compte de banque sur la page sécurisée de Stripe, notre service de paiement, et signez en ligne l'accord de débit préautorisé. Stripe vous en envoie la confirmation, puis un avis avant chaque prélèvement. Vous pouvez l'annuler en tout temps.",
    "", "Pour toute question, répondez simplement à ce courriel" + (entreprise.telephone ? ` ou appelez au ${entreprise.telephone}.` : "."), "", ...signature,
  ].join("\n");
  await envoyerEtJournaliser({
    a, sujet: `Prélèvement automatique de votre abonnement — ${entreprise.nomEntreprise}`, texte: corps, entreprise,
    journal: { clientId: abo.client.id, abonnementId: abo.id, type: "PRELEVEMENT", titre: "Invitation au prélèvement automatique", envoyePar },
  });
  return { ok: true, a };
}

// Annuler (titulaire au portail, ou gestionnaire) : retiré chez Stripe, plus aucun débit
export async function annulerPrelevement(id, { par, verifier } = {}) {
  const p = await prisma.prelevementBancaire.findUnique({ where: { id: String(id || "") } });
  if (!p || (verifier && !verifier(p))) return { erreur: "Prélèvement introuvable.", status: 404 };
  if (!OUVERTS.includes(p.statut)) return { erreur: "Ce prélèvement n'est plus actif." };
  await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { statut: "ANNULE", annuleLe: new Date(), annulePar: par || null } });
  if (p.paymentMethodId) {
    await appelStripe("POST", `payment_methods/${encodeURIComponent(p.paymentMethodId)}/detach`).catch((e) => console.error("Moyen de paiement non retiré chez Stripe :", e.message));
  }
  return { ok: true };
}

// ---------- Avis de Stripe ----------

const EVENEMENTS = ["setup_intent.succeeded", "setup_intent.setup_failed", "payment_intent.succeeded", "payment_intent.payment_failed"];

export async function estAvisPrelevement(evenement) {
  const o = evenement?.data?.object;
  if (!o?.id) return false;
  if (evenement.type?.startsWith("checkout.session.")) return o.mode === "setup" && o.metadata?.type === "PRELEVEMENT";
  if (!EVENEMENTS.includes(evenement.type)) return false;
  if (evenement.type.startsWith("setup_intent.")) return Boolean(await prisma.prelevementBancaire.findFirst({ where: { setupIntentId: o.id }, select: { id: true } }));
  return Boolean(await prisma.debitBancaire.findUnique({ where: { paymentIntentId: o.id }, select: { id: true } }));
}

// Moyen de paiement et accord d'une adhésion, d'après son SetupIntent
async function majAdhesion(p, setupIntentId) {
  const si = await appelStripe("GET", `setup_intents/${encodeURIComponent(setupIntentId)}?expand[]=payment_method`);
  const pm = si.payment_method && typeof si.payment_method === "object" ? si.payment_method : null;
  const data = { setupIntentId: si.id, paymentMethodId: pm?.id || (typeof si.payment_method === "string" ? si.payment_method : p.paymentMethodId), mandatId: typeof si.mandate === "string" ? si.mandate : si.mandate?.id || p.mandatId, banque: banqueLisible(pm) || p.banque };
  if (si.status === "succeeded") {
    // Une adhésion active remplace l'ancienne de la même unité ou du même bail
    const autres = await prisma.prelevementBancaire.findMany({ where: { id: { not: p.id }, module: p.module, statut: "ACTIF", ...cibleDe(p) }, select: { id: true } });
    for (const a of autres) await annulerPrelevement(a.id, { par: "Nouvelle adhésion" });
    await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { ...data, statut: "ACTIF", activeLe: new Date(), erreur: null } });
    await aviser(p, `🏦 Prélèvement automatique activé — ${p.nom}`, data.banque || "Compte de banque vérifié");
  } else if (si.status === "requires_action" || si.status === "processing") {
    await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { ...data, statut: "VERIFICATION" } });
  } else {
    await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { ...data, statut: "ECHEC", erreur: si.last_setup_error?.message?.slice(0, 300) || null } });
  }
}

const URL_MODULE = { COPRO: () => "/copropriete/finances?onglet=SOLDES", IMMO: () => "/immobilier/loyers", ABO: (p) => `/abonnements/${p.abonnementId}` };
async function aviser(p, titre, corps, url) {
  await notifier("PAIEMENT_EN_LIGNE", { titre, corps, url: url || URL_MODULE[p.module](p), tag: `prelevement-${p.id}` }).catch(() => null);
}

export async function traiterAvisPrelevement(evenement) {
  const o = evenement.data.object;
  if (evenement.type.startsWith("checkout.session.")) {
    const p = await prisma.prelevementBancaire.findUnique({ where: { sessionId: o.id } });
    if (!p) return { ignore: true };
    if (evenement.type === "checkout.session.expired") {
      if (p.statut === "OUVERT") await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { statut: "EXPIRE" } });
      return { expire: true };
    }
    if (evenement.type !== "checkout.session.completed" || p.statut !== "OUVERT") return { deja: true };
    const si = typeof o.setup_intent === "string" ? o.setup_intent : o.setup_intent?.id;
    if (!si) return { ignore: true };
    await majAdhesion(p, si);
    return { adhesion: true };
  }
  if (evenement.type.startsWith("setup_intent.")) {
    const p = await prisma.prelevementBancaire.findFirst({ where: { setupIntentId: o.id } });
    if (!p || !["OUVERT", "VERIFICATION"].includes(p.statut)) return { deja: true };
    await majAdhesion(p, o.id);
    return { adhesion: true };
  }
  // Résultat d'un débit
  const d = await prisma.debitBancaire.findUnique({ where: { paymentIntentId: o.id }, include: { prelevement: true } });
  if (!d || d.statut !== "EN_COURS") return { deja: true };
  if (evenement.type === "payment_intent.payment_failed") {
    const erreur = (o.last_payment_error?.message || "Refusé par la banque").slice(0, 300);
    const { count } = await prisma.debitBancaire.updateMany({ where: { id: d.id, statut: "EN_COURS" }, data: { statut: "ECHOUE", erreur, regleLe: new Date() } });
    const abo = d.prelevement.module === "ABO";
    if (count) await aviser(d.prelevement, `⚠️ Prélèvement refusé : ${argent(d.montant)} — ${d.prelevement.nom}`, `${erreur}. ${abo ? `La facture ${d.periode.replace(/ \(\d+\)$/, "")} reste à payer : « Prélever maintenant » sur sa fiche pour réessayer.` : "Le montant reste dû au compte."}`, abo && d.factureAboId ? `/abonnements/factures/${d.factureAboId}` : null);
    return { echec: true };
  }
  const { count } = await prisma.debitBancaire.updateMany({ where: { id: d.id, statut: "EN_COURS" }, data: { statut: "REUSSI", regleLe: new Date() } });
  if (!count) return { deja: true };
  const montant = Math.round((o.amount_received ?? o.amount ?? d.montant * 100)) / 100;
  const frais = await fraisStripe(o.id);
  const commun = { montant, reference: `Stripe ${o.id}`, frais, mode: "PREAUTORISE", note: "Prélèvement bancaire préautorisé", quoi: "prélèvement bancaire" };
  try {
    if (d.prelevement.module === "ABO") {
      const r = await inscrireAbo({ factureAboId: d.factureAboId }, commun);
      await prisma.debitBancaire.update({ where: { id: d.id }, data: { paiementId: r.paiementAboId || null, frais } });
      await comptabiliserFraisStripe({ frais, montant, libelle: r.libelle, sourceId: d.id });
      return { inscrit: true };
    }
    const r = d.prelevement.module === "COPRO"
      ? await inscrireCopro({ uniteCoproId: d.prelevement.uniteId }, commun)
      : await inscrireImmo({ bailImmoId: d.prelevement.bailId }, commun);
    await prisma.debitBancaire.update({ where: { id: d.id }, data: { paiementId: r.paiementCoproId || r.paiementImmoId || null, frais } });
  } catch (e) {
    await prisma.debitBancaire.update({ where: { id: d.id }, data: { frais, erreur: `Reçu, mais pas inscrit : ${String(e.message || e).slice(0, 250)}` } });
    await aviser(d.prelevement, `Prélèvement reçu à inscrire : ${argent(montant)}`, `Reçu par Stripe, mais pas inscrit tout seul : ${e.message}`, d.factureAboId ? `/abonnements/factures/${d.factureAboId}` : null);
  }
  return { inscrit: true };
}

// ---------- Prélèvements du mois ----------

// Charges du mois échues de chaque adhésion active → un débit par mois.
// Appelé par le planificateur (chaque heure, de 8 h à 18 h au Québec).
export async function lancerPrelevements({ forcer = false } = {}) {
  if (!forcer && (heureQuebec() < 8 || heureQuebec() >= 18)) return { lances: 0 };
  if (!(await paiementEnLigneActif())) return { lances: 0 };
  const actifs = await prisma.prelevementBancaire.findMany({ where: { statut: "ACTIF" } });
  const aujourdhui = jourQuebec();
  let lances = 0;
  for (const p of actifs) {
    if (!(await lireReglagesPrelevement(p.module)).actif || !p.paymentMethodId || !p.mandatId) continue;
    try {
      lances += p.module === "ABO" ? await lancerUnAbo(p, aujourdhui) : (await lancerUn(p, aujourdhui)) ? 1 : 0;
    } catch (e) {
      console.error("Prélèvement non lancé :", e.message);
    }
  }
  return { lances };
}

async function lancerUn(p, aujourdhui) {
  const periode = aujourdhui.slice(0, 7);
  if (await prisma.debitBancaire.findUnique({ where: { prelevementId_periode: { prelevementId: p.id, periode } }, select: { id: true } })) return false;
  let charges;
  let solde;
  let lieu;
  if (p.module === "COPRO") {
    const { soldeUnite } = await import("./coproprieteCalculs");
    const u = await prisma.uniteCopro.findUnique({ where: { id: p.uniteId || "" }, select: { numero: true, charges: { select: { montant: true, periode: true, date: true } }, paiements: { select: { montant: true } } } });
    if (!u) return false;
    charges = u.charges.filter((c) => c.periode === periode);
    solde = soldeUnite(u);
    lieu = `unité ${u.numero}`;
  } else {
    const { soldeBail, nomLogement } = await import("./immobilierCalculs");
    const b = await prisma.bailImmo.findUnique({ where: { id: p.bailId || "" }, select: { statut: true, logement: { select: { numero: true, type: true } }, charges: { select: { montant: true, periode: true, date: true } }, paiements: { select: { montant: true } } } });
    if (!b || b.statut !== "ACTIF") return false;
    charges = b.charges.filter((c) => c.periode === periode);
    solde = soldeBail(b);
    lieu = nomLogement(b.logement);
  }
  if (charges.length === 0) return false; // charges du mois pas encore facturées
  const echeance = charges.map((c) => c.date.toISOString().slice(0, 10)).sort()[0];
  if (!prelevementDu(echeance, aujourdhui)) return false;
  const montant = montantAPrelever(charges, solde);
  if (!montant) {
    // Déjà payé : rien ce mois-ci (noté pour ne pas revenir)
    await prisma.debitBancaire.create({ data: { prelevementId: p.id, periode, montant: 0, statut: "REUSSI", erreur: "Rien à prélever : déjà payé", regleLe: new Date() } }).catch(() => null);
    return false;
  }
  return lancerDebit(p, { periode, montant, description: `${p.module === "COPRO" ? "Charges communes" : "Loyer"} ${periode} — ${lieu}` });
}

// Un débit : réservé avant d'appeler Stripe (jamais deux pour la même clé —
// le mois, ou la facture), puis le PaymentIntent → true lancé, false refusé
// par Stripe (avis dans la cloche), null déjà réservé par un autre appel
async function lancerDebit(p, { periode, montant, description, factureAboId = null }) {
  const debit = await prisma.debitBancaire.create({ data: { prelevementId: p.id, periode, montant, factureAboId } }).catch(() => null);
  if (!debit) return null;
  try {
    const pi = await appelStripe("POST", "payment_intents", {
      amount: Math.round(montant * 100), currency: "cad", customer: p.customerId, payment_method: p.paymentMethodId, mandate: p.mandatId,
      payment_method_types: ["acss_debit"], confirm: "true",
      description: description.slice(0, 200),
      metadata: { kontrolshop: "1", type: "PRELEVEMENT", debitId: debit.id },
    }, { idempotence: `debit-${debit.id}` });
    await prisma.debitBancaire.update({ where: { id: debit.id }, data: { paymentIntentId: pi.id } });
    if (pi.status === "succeeded") await traiterAvisPrelevement({ type: "payment_intent.succeeded", data: { object: pi } });
    return true;
  } catch (e) {
    await prisma.debitBancaire.update({ where: { id: debit.id }, data: { statut: "ECHOUE", erreur: String(e.message || e).slice(0, 300), regleLe: new Date() } });
    await aviser(p, `⚠️ Prélèvement non lancé : ${argent(montant)} — ${p.nom}`, String(e.message || e), factureAboId ? `/abonnements/factures/${factureAboId}` : null);
    return false;
  }
}

// Abonnements : chaque facture échue aujourd'hui (ou dans les jours de
// rattrapage) depuis l'adhésion, pas encore prélevée → un débit chacune
async function lancerUnAbo(p, aujourdhui) {
  // Abonnement suspendu ou terminé : ses factures restent dues, mais ne se
  // prélèvent plus toutes seules (« Prélever maintenant » sur la facture)
  const abo = p.abonnementId ? await prisma.abonnement.findUnique({ where: { id: p.abonnementId }, select: { statut: true } }) : null;
  if (abo?.statut !== "ACTIF") return 0;
  const [factures, debits, interac] = await Promise.all([
    prisma.factureAbonnement.findMany({ where: { abonnementId: p.abonnementId, statut: "IMPAYEE" }, select: { id: true, numero: true, statut: true, total: true, montantPaye: true, dateEcheance: true, client: { select: { nom: true } } } }),
    prisma.debitBancaire.findMany({ where: { prelevementId: p.id }, select: { factureAboId: true, periode: true } }),
    attenteInterac(p.abonnementId),
  ]);
  let lances = 0;
  for (const { facture, montant } of facturesAPrelever(factures, { aujourdhui, activeLe: p.activeLe, debits, interac })) {
    const periode = periodeDebit(facture.numero, debits.map((d) => d.periode));
    if (await lancerDebit(p, { periode, montant, factureAboId: facture.id, description: `Facture ${facture.numero} — ${facture.client.nom}` })) lances += 1;
  }
  return lances;
}

// Factures de l'abonnement avec un virement Interac déclaré, pas encore confirmé
async function attenteInterac(abonnementId) {
  const d = await prisma.declarationInterac.findMany({ where: { module: "ABO", statut: "EN_ATTENTE", factureAboId: { not: null } }, select: { factureAboId: true } });
  if (d.length === 0) return [];
  const ids = new Set((await prisma.factureAbonnement.findMany({ where: { abonnementId, id: { in: d.map((x) => x.factureAboId) } }, select: { id: true } })).map((f) => f.id));
  return d.map((x) => x.factureAboId).filter((id) => ids.has(id));
}

// « Prélever maintenant » sur la fiche d'une facture (échue avant
// l'adhésion, ou débit refusé à reprendre) → { ok } ou { erreur }
export async function preleverFactureAbo(factureId) {
  if (!(await prelevementOffert("ABO"))) return { erreur: "Le prélèvement automatique n'est pas actif (Abonnements → Réglages)." };
  const f = await prisma.factureAbonnement.findUnique({ where: { id: factureId || "" }, select: { id: true, numero: true, statut: true, total: true, montantPaye: true, abonnementId: true, client: { select: { nom: true } } } });
  if (!f) return { erreur: "Facture introuvable.", status: 404 };
  if (f.statut !== "IMPAYEE") return { erreur: "Cette facture n'est pas à recevoir." };
  const p = f.abonnementId ? await prisma.prelevementBancaire.findFirst({ where: { module: "ABO", abonnementId: f.abonnementId, statut: "ACTIF" }, orderBy: { activeLe: "desc" } }) : null;
  if (!p?.paymentMethodId || !p.mandatId) return { erreur: "Le client n'a pas de prélèvement automatique actif pour cet abonnement." };
  const debits = await prisma.debitBancaire.findMany({ where: { prelevementId: p.id }, select: { factureAboId: true, periode: true, statut: true } });
  if (debits.some((d) => d.factureAboId === f.id && d.statut === "EN_COURS")) return { erreur: "Un prélèvement de cette facture est déjà en cours." };
  if ((await attenteInterac(f.abonnementId)).includes(f.id)) return { erreur: "Un virement Interac déclaré pour cette facture attend sa confirmation : confirme-le ou refuse-le d'abord." };
  const montant = montantAPrelever([{ montant: f.total - f.montantPaye }], f.total - f.montantPaye);
  if (!montant) return { erreur: "Rien à prélever (0,50 $ au minimum)." };
  const ok = await lancerDebit(p, { periode: periodeDebit(f.numero, debits.map((d) => d.periode)), montant, factureAboId: f.id, description: `Facture ${f.numero} — ${f.client.nom}` });
  if (ok === null) return { erreur: "Un prélèvement de cette facture vient d'être lancé." };
  return ok ? { ok: true, montant } : { erreur: "Stripe a refusé le prélèvement : l'avis dans la cloche dit pourquoi." };
}

// Où en est le prélèvement d'une facture (page de paiement, courriel, PDF,
// fiche) → { code, date, banque, debit? } ou null
export async function etatPrelevementDeFacture(facture) {
  if (!facture?.abonnementId) return null;
  const [p, debits] = await Promise.all([
    prisma.prelevementBancaire.findFirst({ where: { module: "ABO", abonnementId: facture.abonnementId, statut: "ACTIF" }, orderBy: { activeLe: "desc" }, select: { id: true, statut: true, activeLe: true, banque: true } }),
    prisma.debitBancaire.findMany({ where: { factureAboId: facture.id }, select: { id: true, periode: true, montant: true, statut: true, erreur: true, creeLe: true, factureAboId: true, prelevement: { select: { banque: true } } } }),
  ]);
  if (!p) {
    // Adhésion annulée pendant un débit : il suit son cours jusqu'à la banque
    const enCours = debits.find((d) => d.statut === "EN_COURS" && d.montant > 0);
    return enCours ? { code: "EN_COURS", debit: enCours, date: jourQuebec(enCours.creeLe), banque: enCours.prelevement?.banque || null } : null;
  }
  const etat = etatPrelevementFacture(facture, p, debits);
  return etat ? { ...etat, banque: p.banque } : null;
}

// Fiche de l'abonnement : l'adhésion (active, à vérifier, ou la dernière
// annulée), ses derniers débits avec leur facture, le lien d'adhésion
export async function prelevementGestionAbo(abonnementId, base) {
  const offert = await prelevementOffert("ABO");
  const adhesion = await prisma.prelevementBancaire.findFirst({
    where: { module: "ABO", abonnementId, statut: { in: ["ACTIF", "VERIFICATION", "ANNULE", "ECHEC"] } },
    orderBy: [{ creeLe: "desc" }],
    select: { id: true, nom: true, courriel: true, statut: true, banque: true, activeLe: true, annuleLe: true, annulePar: true, erreur: true, creeLe: true },
  });
  const debits = adhesion
    ? await prisma.debitBancaire.findMany({ where: { prelevement: { module: "ABO", abonnementId }, montant: { gt: 0 } }, orderBy: { creeLe: "desc" }, take: 12, select: { id: true, periode: true, montant: true, statut: true, erreur: true, creeLe: true, regleLe: true, factureAboId: true } })
    : [];
  const jeton = (await prisma.abonnement.findUnique({ where: { id: abonnementId }, select: { jetonPrelevement: true } }))?.jetonPrelevement;
  return { offert, adhesion, debits, lien: jeton ? `${base || adressePublique()}/prelevement-abonnement/${jeton}` : null };
}

// Client supprimé : ses prélèvements sont annulés (et retirés chez Stripe)
export async function annulerPrelevementsAbonnements(abonnementIds, par) {
  if (!abonnementIds?.length) return;
  const liste = await prisma.prelevementBancaire.findMany({ where: { module: "ABO", abonnementId: { in: abonnementIds }, statut: { in: ["OUVERT", "VERIFICATION", "ACTIF"] } }, select: { id: true } });
  for (const p of liste) await annulerPrelevement(p.id, { par }).catch(() => null);
}

// ---------- Gestion ----------

// Adhésions (actives, à vérifier) et derniers débits d'un module, avec le lieu
export async function prelevementsGestion(m) {
  const [adhesions, debits] = await Promise.all([
    prisma.prelevementBancaire.findMany({ where: { module: m, statut: { in: ["ACTIF", "VERIFICATION"] } }, orderBy: { creeLe: "desc" } }),
    prisma.debitBancaire.findMany({ where: { prelevement: { module: m }, montant: { gt: 0 } }, orderBy: { creeLe: "desc" }, take: 20, include: { prelevement: { select: { nom: true, uniteId: true, bailId: true, abonnementId: true } } } }),
  ]);
  const ids = [...adhesions, ...debits.map((d) => d.prelevement)].map((x) => x.uniteId || x.bailId).filter(Boolean);
  const lieux = {};
  if (m === "COPRO") {
    const { libelleUnite } = await import("./coproprieteCalculs");
    const plusieurs = (await prisma.batimentCopro.count()) > 1;
    for (const u of await prisma.uniteCopro.findMany({ where: { id: { in: ids } }, select: { id: true, numero: true, batiment: { select: { nom: true } } } })) lieux[u.id] = { libelle: libelleUnite(u, plusieurs), href: `/copropriete/unites/${u.id}` };
  } else if (m === "IMMO") {
    const { nomLogement } = await import("./immobilierCalculs");
    for (const b of await prisma.bailImmo.findMany({ where: { id: { in: ids } }, select: { id: true, logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } } } })) lieux[b.id] = { libelle: `${nomLogement(b.logement)}, ${b.logement.immeuble.nom}`, href: `/immobilier/baux/${b.id}` };
  } else {
    const aboIds = [...adhesions, ...debits.map((d) => d.prelevement)].map((x) => x.abonnementId).filter(Boolean);
    for (const a of await prisma.abonnement.findMany({ where: { id: { in: aboIds } }, select: { id: true, titre: true, client: { select: { nom: true } } } })) lieux[a.id] = { libelle: `${a.client.nom} — ${a.titre}`, href: `/abonnements/${a.id}` };
  }
  const lieu = (x) => lieux[x.uniteId || x.bailId || x.abonnementId] || { libelle: "Compte retiré", href: null };
  const sansSecret = ({ customerId, paymentMethodId, mandatId, setupIntentId, sessionId, ...x }) => x; // eslint-disable-line no-unused-vars
  return {
    adhesions: adhesions.map((a) => ({ ...sansSecret(a), lieu: lieu(a) })),
    debits: debits.map((d) => ({ id: d.id, periode: d.periode, montant: d.montant, statut: d.statut, erreur: d.erreur, creeLe: d.creeLe, nom: d.prelevement.nom, lieu: lieu(d.prelevement) })),
  };
}

// Baux avec un prélèvement bancaire actif (l'automatisation « paiements
// réguliers inscrits tout seuls » les laisse au prélèvement)
export async function bauxAvecPrelevement() {
  return (await prisma.prelevementBancaire.findMany({ where: { module: "IMMO", statut: "ACTIF" }, select: { bailId: true } })).map((p) => p.bailId).filter(Boolean);
}

