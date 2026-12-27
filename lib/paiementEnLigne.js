// Paiement en ligne (module « module_paiement_en_ligne », inactif par
// défaut ; Administrateur → Modules), avec Stripe.
//
// Chaque installation a son propre compte Stripe : sa clé secrète
// (STRIPE_SECRET_KEY) et le secret de son avis de paiement
// (STRIPE_WEBHOOK_SECRET) sont des variables de son projet Railway. Le client
// paie sur la page de paiement de Stripe (Checkout) : aucune donnée de carte
// ne passe par kontrolshop.
//
// Quatre façons de payer :
//  - le solde d'une facture, depuis sa page publique /payer/<jeton> (lien
//    dans le courriel de la facture, ou par texto) ;
//  - un dépôt après l'approbation en ligne d'une soumission ;
//  - un dépôt après l'approbation en ligne des travaux d'une inspection ;
//  - le solde d'une unité de copropriété, depuis le portail du
//    copropriétaire (module Copropriété) : inscrit au compte de l'unité
//    (PaiementCopro, mode « carte »), reçu envoyé par courriel, frais de
//    Stripe en dépense du syndicat (poste « Gestion et administration »).
//  - le solde d'une facture des Abonnements (FA-…), depuis sa page publique
//    /payer-facture/<jeton> (lien dans le courriel et le PDF de la facture) :
//    inscrit sur la facture (PaiementAbonnement, mode « carte »), reçu
//    envoyé par courriel, aux livres si les Abonnements sont reliés.
// Le dépôt demandé est un pourcentage du total approuvé (Administrateur →
// Paiement en ligne ; vide : pas de dépôt).
//
// Quand Stripe confirme le paiement (/api/stripe/webhook, avis signé), il est
// inscrit comme au comptoir (lib/paiementsFactures.js, lib/depots.js) —
// mode « carte de crédit », référence « Stripe pi_… » — dans le compte de
// trésorerie « Paiements en ligne (Stripe) ». Les frais de Stripe passent en
// dépense (5290, frais bancaires). L'atelier en est avisé. Un paiement qui
// ne peut pas s'inscrire tout seul (ex. facture payée entretemps au
// comptoir) reste « à traiter », visible dans
// Administrateur → Paiement en ligne.
import crypto from "crypto";
import { prisma } from "./prisma";
import { lireParametre, lireParametres } from "./parametres";
import { notifier } from "./notifications";
import { enregistrerPaiements, soldeFacture } from "./paiementsFactures";
import { enregistrerDepots } from "./depots";
import { moduleComptabiliteActif, assurerPlanComptable, creerManquants, enregistrerEcriture } from "./comptabilite";
import { tachesRetenues, totauxTaches } from "./approbationCalculs";
import { pointsRecommandes, totauxRecommandes } from "./grillesInspection";
import { argent } from "./format";
import { adressePublique } from "./adressePublique";

export const CLE_MODULE_PAIEMENT = "module_paiement_en_ligne";
export const CLE_DEPOT_POURCENT = "paiement_depot_pourcent";
export const AUTEUR_PAIEMENT = "Paiement en ligne (Stripe)";
const COMPTE_STRIPE = "1020";
const COMPTE_FRAIS = "5290"; // Frais bancaires et professionnels
const arrondir = (n) => Math.round(n * 100) / 100;

export const stripeConfigure = () => !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
export const modeTestStripe = () => String(process.env.STRIPE_SECRET_KEY || "").startsWith("sk_test_");

// Module actif et Stripe configuré
export async function paiementEnLigneActif() {
  return stripeConfigure() && (await lireParametre(CLE_MODULE_PAIEMENT)) === "actif";
}

// Pourcentage du dépôt demandé en ligne (1 à 100), ou null : pas de dépôt
export async function lirePourcentDepot() {
  const n = Number(String((await lireParametre(CLE_DEPOT_POURCENT)) ?? "").replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= 100 ? n : null;
}


// ---------- Stripe ----------

// Paramètres en formulaire, à la façon de Stripe : line_items[0][quantity]=1
function encoder(objet, prefixe = "", sortie = new URLSearchParams()) {
  for (const [cle, valeur] of Object.entries(objet)) {
    if (valeur == null) continue;
    const nom = prefixe ? `${prefixe}[${cle}]` : cle;
    if (typeof valeur === "object") encoder(valeur, nom, sortie);
    else sortie.append(nom, String(valeur));
  }
  return sortie;
}

// idempotence : clé qui empêche Stripe de faire deux fois la même demande
export async function appelStripe(methode, chemin, parametres, { idempotence } = {}) {
  const base = (process.env.STRIPE_API_URL || "https://api.stripe.com").replace(/\/+$/, "");
  const res = await fetch(`${base}/v1/${chemin}`, {
    method: methode,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded", ...(idempotence ? { "Idempotency-Key": idempotence } : {}) },
    body: parametres ? encoder(parametres) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Stripe a refusé la demande (${res.status}).`);
  return data;
}

// Avis de Stripe authentique : en-tête « t=…,v1=… », signature HMAC-SHA256 de
// « t.corps » avec le secret de l'avis, envoyée il y a au plus 5 minutes
export function signatureStripeValide(corps, entete, secret = process.env.STRIPE_WEBHOOK_SECRET, maintenant = Date.now()) {
  if (!entete || !secret) return false;
  const morceaux = String(entete).split(",").map((m) => m.split("="));
  const t = Number(morceaux.find(([k]) => k === "t")?.[1]);
  const signatures = morceaux.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!Number.isFinite(t) || !signatures.length || Math.abs(maintenant / 1000 - t) > 300) return false;
  const attendue = Buffer.from(crypto.createHmac("sha256", secret).update(`${t}.${corps}`).digest("hex"));
  return signatures.some((s) => {
    const recue = Buffer.from(String(s));
    return recue.length === attendue.length && crypto.timingSafeEqual(recue, attendue);
  });
}

// Ouvre une page de paiement Stripe → adresse de la page. type : "FACTURE",
// "DEPOT_SOUMISSION", "DEPOT_BON", "COPRO_UNITE", "IMMO_BAIL" ou
// "ABO_FACTURE" ; refs : { factureId?, soumissionId?, bonId?, inspectionId?,
// uniteCoproId?, bailImmoId?, factureAboId? } ; retour : page
// publique où revenir.
async function ouvrirPaiement({ type, montant, description, courriel, retour, refs }) {
  if (!(await paiementEnLigneActif())) throw new Error("Le paiement en ligne n'est pas offert pour le moment.");
  const cents = Math.round(montant * 100);
  if (!(cents >= 50)) throw new Error("Montant trop petit pour un paiement en ligne.");
  const session = await appelStripe("POST", "checkout/sessions", {
    mode: "payment",
    locale: "fr-CA",
    customer_email: courriel || undefined,
    line_items: [{ quantity: 1, price_data: { currency: "cad", unit_amount: cents, product_data: { name: description.slice(0, 200) } } }],
    success_url: `${retour}?paiement=reussi`,
    cancel_url: `${retour}?paiement=annule`,
    metadata: { kontrolshop: "1", type },
    payment_intent_data: { description: description.slice(0, 200) },
  });
  await prisma.paiementEnLigne.create({ data: { sessionId: session.id, type, montant: cents / 100, ...refs } });
  return session.url;
}

// ---------- Montants ----------

// Facture par son lien de paiement (créé au premier besoin ailleurs)
export async function factureParJeton(jeton) {
  return jeton
    ? prisma.facture.findUnique({
        where: { jetonPaiement: jeton },
        include: { bon: { select: { id: true, numero: true, clientNomAffiche: true, client: { select: { nom: true, courriel: true } }, vehicule: true } } },
      })
    : null;
}

// Lien de paiement d'une facture, créé au premier besoin
export async function assurerLienPaiement(factureId) {
  const f = await prisma.facture.findUnique({ where: { id: factureId }, select: { jetonPaiement: true } });
  if (!f) return null;
  if (f.jetonPaiement) return `${adressePublique()}/payer/${f.jetonPaiement}`;
  const jeton = crypto.randomBytes(24).toString("base64url");
  await prisma.facture.update({ where: { id: factureId }, data: { jetonPaiement: jeton } });
  return `${adressePublique()}/payer/${jeton}`;
}

const nomClient = (bon) => (bon?.clientNomAffiche || "").trim() || bon?.client?.nom || "";

async function taux() {
  const dict = await lireParametres(["taux_horaire_client", "tps_taux", "tvq_taux"]);
  return { tauxHoraire: Number(dict.taux_horaire_client || 195), tpsTaux: Number(dict.tps_taux || 5), tvqTaux: Number(dict.tvq_taux || 9.975) };
}

// Dépôt demandé sur une soumission approuvée en ligne → { montant, total }
// ou null (pas de dépôt réglé, pas approuvée, ou déjà versé)
export async function depotSoumission(soumission, pourcent) {
  if (!pourcent || soumission.reponseClient !== "APPROUVEE" || soumission.statut === "FACTUREE") return null;
  const total = totauxTaches(tachesRetenues(soumission), await taux()).total;
  const dejaVerse = (soumission.depots || []).reduce((s, d) => s + d.montant, 0);
  const montant = arrondir(total * pourcent / 100 - dejaVerse);
  return montant >= 1 ? { montant, total: arrondir(total) } : null;
}

// Dépôt demandé sur les travaux approuvés d'une inspection → { montant,
// total } ou null. Seuls les travaux avec un prix comptent.
export async function depotInspection(inspection, depotsDuBon, pourcent) {
  if (!pourcent || inspection.reponseClient !== "APPROUVEE") return null;
  const approuves = pointsRecommandes(inspection.points).filter((p) => p.approbation === "APPROUVE" && p.prixEstime != null);
  const { tpsTaux, tvqTaux } = await taux();
  const total = totauxRecommandes(approuves, { tpsTaux, tvqTaux }).total;
  const dejaVerse = depotsDuBon.reduce((s, d) => s + d.montant, 0);
  const montant = arrondir(total * pourcent / 100 - dejaVerse);
  return montant >= 1 ? { montant, total: arrondir(total) } : null;
}

// ---------- Ouvrir un paiement depuis une page publique ----------

export async function payerFacture(jeton) {
  const f = await factureParJeton(jeton);
  if (!f) throw new Error("Ce lien n'est plus valide.");
  const solde = soldeFacture(f);
  if (solde <= 0) throw new Error("Cette facture est déjà payée.");
  return ouvrirPaiement({
    type: "FACTURE", montant: solde, courriel: f.bon.client.courriel,
    description: `Facture ${f.numero} — ${nomClient(f.bon)}`,
    retour: `${adressePublique()}/payer/${jeton}`, refs: { factureId: f.id, bonId: f.bonId },
  });
}

export async function payerDepotSoumission(jeton) {
  const s = jeton
    ? await prisma.soumission.findUnique({
        where: { jetonClient: jeton },
        include: { client: { select: { courriel: true } }, depots: { select: { montant: true } }, taches: { include: { pieces: true } } },
      })
    : null;
  if (!s) throw new Error("Ce lien n'est plus valide.");
  const depot = await depotSoumission(s, await lirePourcentDepot());
  if (!depot) throw new Error("Aucun dépôt à verser sur cette soumission.");
  return ouvrirPaiement({
    type: "DEPOT_SOUMISSION", montant: depot.montant, courriel: s.client?.courriel,
    description: `Dépôt — soumission ${s.numero} — ${s.clientNom}`,
    retour: `${adressePublique()}/soumission/${jeton}`, refs: { soumissionId: s.id, bonId: s.bonId },
  });
}

export async function payerDepotInspection(jeton) {
  const i = jeton
    ? await prisma.inspection.findUnique({
        where: { jetonClient: jeton },
        include: { points: true, bon: { select: { id: true, numero: true, clientNomAffiche: true, client: { select: { nom: true, courriel: true } }, depots: { select: { montant: true } } } } },
      })
    : null;
  if (!i) throw new Error("Ce lien n'est plus valide.");
  const depot = await depotInspection(i, i.bon.depots, await lirePourcentDepot());
  if (!depot) throw new Error("Aucun dépôt à verser sur ces travaux.");
  return ouvrirPaiement({
    type: "DEPOT_BON", montant: depot.montant, courriel: i.bon.client.courriel,
    description: `Dépôt — travaux du bon ${i.bon.numero} — ${nomClient(i.bon)}`,
    retour: `${adressePublique()}/inspection/${jeton}`, refs: { bonId: i.bon.id, inspectionId: i.id },
  });
}

// Solde d'une unité de copropriété, depuis le portail de son copropriétaire
// (lien secret) : seulement une unité qui est à lui en ce moment
export async function payerUniteCopro(jeton, uniteId) {
  const { coproprietaireParJeton } = await import("./copropriete");
  const { soldeUnite } = await import("./coproprieteCalculs");
  const c = await coproprietaireParJeton(jeton);
  if (!c) throw new Error("Ce lien n'est plus valide.");
  const propriete = uniteId
    ? await prisma.proprieteCopro.findFirst({
        where: { coproprietaireId: c.id, uniteId: String(uniteId), dateFin: null },
        select: { unite: { select: { id: true, numero: true, batiment: { select: { nom: true } }, charges: { select: { montant: true } }, paiements: { select: { montant: true } } } } },
      })
    : null;
  if (!propriete) throw new Error("Cette unité n'est pas à votre nom.");
  const u = propriete.unite;
  const solde = arrondir(soldeUnite(u));
  if (!(solde > 0)) throw new Error("Le compte de cette unité est à jour.");
  return ouvrirPaiement({
    type: "COPRO_UNITE", montant: solde, courriel: c.courriel,
    description: `Charges communes — unité ${u.numero}${u.batiment?.nom ? `, ${u.batiment.nom}` : ""} — ${c.nom}`,
    retour: `${adressePublique()}/portail-copro/${jeton}`, refs: { uniteCoproId: u.id },
  });
}

// Paiement confirmé d'une unité de copropriété : au compte de l'unité, reçu
// aux propriétaires, frais de Stripe en dépense du syndicat (payée tout de
// suite aux comptes à payer si la Copropriété est reliée à la comptabilité)
export async function inscrireCopro(p, { montant, reference, frais, mode = "CARTE", note = "Payé en ligne au portail du copropriétaire", quoi = "paiement en ligne" }) {
  const { synchroniserComptaCopro, lienComptaCoproActif } = await import("./coproprieteCompta");
  const unite = await prisma.uniteCopro.findUnique({ where: { id: p.uniteCoproId || "" }, select: { id: true, numero: true, batimentId: true } });
  if (!unite) throw new Error("L'unité payée n'existe plus.");
  const paiement = await prisma.paiementCopro.create({
    data: { uniteId: unite.id, date: new Date(), montant, mode, reference, note, creePar: AUTEUR_PAIEMENT },
  });
  let depenseId = null;
  if (frais > 0) {
    depenseId = (await prisma.depenseCopro.create({
      data: { date: new Date(), poste: "GESTION", description: `Frais Stripe — ${quoi} de ${argent(montant)} (unité ${unite.numero})`, montant: frais, payeA: "Stripe", reference, batimentId: unite.batimentId, creePar: AUTEUR_PAIEMENT },
      select: { id: true },
    })).id;
  }
  const relie = await lienComptaCoproActif();
  await synchroniserComptaCopro({ creePar: AUTEUR_PAIEMENT, payer: relie && depenseId ? { [depenseId]: { mode: "CARTE_CREDIT" } } : {} })
    .catch((e) => console.error("Paiement en ligne de la copropriété non synchronisé aux livres :", e.message));
  const { envoyerRecuPaiement } = await import("./coproprieteDocuments");
  await envoyerRecuPaiement(paiement.id).catch(() => null);
  return { paiementCoproId: paiement.id, libelle: `unité ${unite.numero}`, url: `/copropriete/unites/${unite.id}` };
}

// Solde d'un bail de l'Immobilier, depuis l'espace locataire (lien secret) :
// seulement un bail de ce locataire
export async function payerBailImmo(jeton, bailId) {
  const { locataireParJeton } = await import("./immobilier");
  const { soldeBail, nomLogement } = await import("./immobilierCalculs");
  const l = await locataireParJeton(jeton);
  if (!l) throw new Error("Ce lien n'est plus valide.");
  const bail = bailId
    ? await prisma.bailImmo.findFirst({
        where: { id: String(bailId), locataires: { some: { id: l.id } } },
        select: { id: true, logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } }, charges: { select: { montant: true } }, paiements: { select: { montant: true } } },
      })
    : null;
  if (!bail) throw new Error("Ce bail n'est pas à votre nom.");
  const solde = arrondir(soldeBail(bail));
  if (!(solde > 0)) throw new Error("Votre compte est à jour.");
  return ouvrirPaiement({
    type: "IMMO_BAIL", montant: solde, courriel: l.courriel,
    description: `Loyer — ${nomLogement(bail.logement)}, ${bail.logement.immeuble.nom} — ${l.nom}`,
    retour: `${adressePublique()}/portail-locataire/${jeton}`, refs: { bailImmoId: bail.id },
  });
}

// Loyer payé en ligne : au compte du bail, reçu aux locataires (sauf si une
// automatisation « paiement inscrit → reçu » l'envoie déjà), automatisations
// « paiement inscrit », frais de Stripe en dépense de l'immeuble (payée tout
// de suite aux comptes à payer si l'Immobilier est relié à la comptabilité)
export async function inscrireImmo(p, { montant, reference, frais, mode = "CARTE", note = "Payé en ligne à l'espace locataire", quoi = "loyer payé en ligne" }) {
  const { nomLogement } = await import("./immobilierCalculs");
  const { periodeImmoBloquee, synchroniserComptaImmo, lienComptaActif } = await import("./immobilierCompta");
  const bail = await prisma.bailImmo.findUnique({ where: { id: p.bailImmoId || "" }, select: { id: true, logement: { select: { numero: true, type: true, immeubleId: true, immeuble: { select: { nom: true } } } } } });
  if (!bail) throw new Error("Le bail payé n'existe plus.");
  const maintenant = new Date();
  const bloquee = await periodeImmoBloquee({ anciennes: [], nouvelles: [maintenant] });
  if (bloquee) throw new Error(bloquee);
  const lieu = `${nomLogement(bail.logement)}, ${bail.logement.immeuble.nom}`;
  const paiement = await prisma.paiementImmo.create({
    data: { bailId: bail.id, date: maintenant, montant, mode, reference, note, creePar: AUTEUR_PAIEMENT },
  });
  let depenseId = null;
  if (frais > 0) {
    depenseId = (await prisma.depenseImmo.create({
      data: { immeubleId: bail.logement.immeubleId, date: maintenant, categorie: "GESTION", description: `Frais Stripe — ${quoi}, ${argent(montant)} (${lieu})`, montant: frais, payeA: "Stripe", reference, creePar: AUTEUR_PAIEMENT },
      select: { id: true },
    })).id;
  }
  const relie = await lienComptaActif();
  await synchroniserComptaImmo({ creePar: AUTEUR_PAIEMENT, payer: relie && depenseId ? { [depenseId]: { mode: "CARTE_CREDIT" } } : {} })
    .catch((e) => console.error("Loyer payé en ligne non synchronisé aux livres :", e.message));
  const { declencherImmo, lireRegles } = await import("./immobilierRegles");
  const recuParRegle = (await lireRegles()).some((r) => r.actif && r.declencheur === "PAIEMENT_RECU" && r.action === "RECU_PAIEMENT");
  await declencherImmo("PAIEMENT_RECU", { paiementId: paiement.id });
  if (!recuParRegle) {
    const { envoyerRecu } = await import("./immobilierCourriel");
    await envoyerRecu(paiement.id, AUTEUR_PAIEMENT).catch(() => null);
  }
  return { paiementImmoId: paiement.id, libelle: lieu, url: `/immobilier/baux/${bail.id}` };
}

// ---------- Factures des Abonnements ----------

// Facture des Abonnements par son lien de paiement
export async function factureAboParJeton(jeton) {
  return jeton
    ? prisma.factureAbonnement.findUnique({
        where: { jetonPaiement: String(jeton) },
        include: { client: true, abonnement: { select: { id: true, titre: true, statut: true, contactNom: true, contactCourriel: true } }, lignes: { orderBy: { ordre: "asc" } }, paiements: { orderBy: { date: "asc" } } },
      })
    : null;
}

// Modes offerts sur la page de paiement des factures des Abonnements :
// la carte (module Paiement en ligne) et le virement Interac (abo_interac)
export async function modesEnLigneAbo() {
  const { interacDuPortail } = await import("./interac");
  const [carte, interac] = await Promise.all([paiementEnLigneActif(), interacDuPortail("ABO")]);
  return { carte, interac: Boolean(interac) };
}

// Lien de la page de paiement d'une facture des Abonnements, créé au premier
// besoin, offert dès que la carte ou le virement Interac l'est
// (modesEnLigneAbo) ; null sinon, ou si la facture est annulée ou réglée
export async function lienPaiementAbo(factureId, { base = adressePublique() } = {}) {
  const modes = await modesEnLigneAbo();
  if (!modes.carte && !modes.interac) return null;
  const f = await prisma.factureAbonnement.findUnique({ where: { id: factureId || "" }, select: { statut: true, total: true, montantPaye: true, jetonPaiement: true } });
  // Minimum de Stripe : 0,50 $ par carte ; par Interac, tout solde
  const solde = arrondir(f?.total - f?.montantPaye);
  if (!f || f.statut !== "IMPAYEE" || !(solde >= 0.5 || (modes.interac && solde >= 0.01))) return null;
  let jeton = f.jetonPaiement;
  if (!jeton) {
    jeton = crypto.randomBytes(24).toString("base64url");
    await prisma.factureAbonnement.update({ where: { id: factureId }, data: { jetonPaiement: jeton } });
  }
  return `${base}/payer-facture/${jeton}`;
}

export async function payerFactureAbo(jeton) {
  const f = await factureAboParJeton(jeton);
  if (!f || f.statut === "ANNULEE") throw new Error("Ce lien n'est plus valide.");
  const solde = arrondir(f.total - f.montantPaye);
  if (!(solde > 0)) throw new Error("Cette facture est déjà payée.");
  // Prélèvement bancaire en cours (lib/prelevements.js) : pas de double paiement
  if (await prisma.debitBancaire.count({ where: { factureAboId: f.id, statut: "EN_COURS" } })) throw new Error("Le prélèvement bancaire de cette facture est en cours : rien à payer d'ici.");
  return ouvrirPaiement({
    type: "ABO_FACTURE", montant: solde,
    courriel: [f.abonnement?.contactCourriel, f.client?.courriel].find((c) => /.+@.+\..+/.test(c || "")) || null,
    description: `Facture ${f.numero} — ${f.client.nom}`,
    retour: `${adressePublique()}/payer-facture/${jeton}`, refs: { factureAboId: f.id },
  });
}

// Paiement confirmé d'une facture des Abonnements : sur la facture (mode
// carte, ou prélèvement préautorisé — lib/prelevements.js —, compte de
// trésorerie Stripe), reçu par courriel
export async function inscrireAbo(p, { montant, reference, mode = "CARTE", note = "Payé par carte en ligne", quoi = "paiement par carte" }) {
  const { ajouterPaiement, envoyerRecuAbo } = await import("./abonnements");
  const r = await ajouterPaiement(p.factureAboId, {
    montant, mode, reference, note,
    compteTresorerieId: await assurerCompteStripe(),
  }, AUTEUR_PAIEMENT);
  if (r.erreur) throw new Error(r.erreur);
  const f = await prisma.factureAbonnement.findUnique({ where: { id: p.factureAboId }, select: { numero: true, client: { select: { nom: true } } } });
  await envoyerRecuAbo(r.paiement.id, { envoyePar: AUTEUR_PAIEMENT }).catch((e) => console.error(`Reçu du ${quoi} :`, e.message || e));
  return { paiementAboId: r.paiement.id, libelle: `facture ${f.numero} (${f.client.nom})`, url: `/abonnements/factures/${p.factureAboId}` };
}

// Frais de Stripe d'un paiement reçu sur le compte Stripe : dépense (5290,
// frais bancaires), payée à même ce compte (1020), si la Comptabilité est active
export async function comptabiliserFraisStripe({ frais, montant, libelle, sourceId }) {
  if (!(frais > 0) || !(await moduleComptabiliteActif())) return;
  const description = `Frais Stripe — paiement en ligne de ${argent(montant)} (${libelle})`;
  await enregistrerEcriture({
    date: new Date(), description, source: "FRAIS_STRIPE", sourceId, creePar: AUTEUR_PAIEMENT,
    lignes: [{ compteNumero: COMPTE_FRAIS, debit: frais, description }, { compteNumero: COMPTE_STRIPE, credit: frais, description }],
  }).catch((e) => console.error("Frais Stripe non comptabilisés :", e.message));
}

// ---------- Avis de Stripe ----------

// Compte de trésorerie « Paiements en ligne (Stripe) » (GL 1020), créé au
// premier paiement → son id
async function assurerCompteStripe() {
  await assurerPlanComptable();
  await creerManquants("compte", "numero", [{ numero: COMPTE_STRIPE, nom: "Stripe — paiements en ligne", type: "ACTIF" }]);
  const compte = await prisma.compte.findUnique({ where: { numero: COMPTE_STRIPE }, select: { id: true } });
  await creerManquants("compteTresorerie", "compteId", [{ nom: "Paiements en ligne (Stripe)", categorie: "BANQUE", compteId: compte.id, ordre: 3 }]);
  return (await prisma.compteTresorerie.findUnique({ where: { compteId: compte.id }, select: { id: true } })).id;
}

// Frais de Stripe d'un paiement (en $), ou null si on ne peut pas les lire
export async function fraisStripe(paymentIntentId) {
  try {
    const pi = await appelStripe("GET", `payment_intents/${encodeURIComponent(paymentIntentId)}?expand[]=latest_charge.balance_transaction`);
    const fee = pi?.latest_charge?.balance_transaction?.fee;
    return Number.isFinite(fee) ? fee / 100 : null;
  } catch {
    return null;
  }
}

// Inscrit le paiement confirmé → { paiementFactureId?, depotId?, libelle, url }
async function inscrire(p, ligne) {
  if (p.type === "FACTURE") {
    const r = await enregistrerPaiements(p.factureId, [ligne], { creePar: AUTEUR_PAIEMENT, excedentEnCredit: true });
    const f = r.facture;
    return { paiementFactureId: r.paiements[0]?.id || null, libelle: `facture ${f.numero}`, url: `/bons/${f.bonId}` };
  }
  // Dépôt : sur la soumission (et son bon, si elle est déjà acceptée) ou sur
  // le bon. Le bon a été facturé entretemps ? Le dépôt paie sa facture.
  const cible = p.type === "DEPOT_SOUMISSION" ? { soumissionId: p.soumissionId } : { bonId: p.bonId };
  try {
    const r = await enregistrerDepots(cible, [ligne], { creePar: AUTEUR_PAIEMENT });
    const d = r.depots[0];
    return {
      depotId: d.id,
      libelle: d.bon ? `bon #${d.bon.numero}` : `soumission #${d.soumission?.numero}`,
      url: d.bonId ? `/bons/${d.bonId}` : `/secretaire/operations/soumissions?voir=${d.soumissionId}`,
    };
  } catch (e) {
    const bonId = p.bonId || (await prisma.soumission.findUnique({ where: { id: p.soumissionId || "" }, select: { bonId: true } }))?.bonId;
    const facture = bonId ? await prisma.facture.findUnique({ where: { bonId } }) : null;
    if (!facture || facture.statut !== "IMPAYEE") throw e;
    const r = await enregistrerPaiements(facture.id, [ligne], { creePar: AUTEUR_PAIEMENT, excedentEnCredit: true });
    return { paiementFactureId: r.paiements[0]?.id || null, libelle: `facture ${facture.numero} (dépôt reçu après la facture)`, url: `/bons/${facture.bonId}` };
  }
}

// Où traiter à la main un paiement de l'atelier : son bon ou sa soumission
async function adresseATraiter(p) {
  const bonId = p.bonId || (p.factureId ? (await prisma.facture.findUnique({ where: { id: p.factureId }, select: { bonId: true } }))?.bonId : null);
  if (bonId) return `/bons/${bonId}`;
  return p.soumissionId ? `/secretaire/operations/soumissions?voir=${p.soumissionId}` : "/secretaire/factures";
}

// Traite un avis de Stripe déjà vérifié. Lance une erreur seulement pour un
// problème passager (Stripe renverra l'avis) ; un paiement qui ne s'inscrit
// pas tout seul est noté « à traiter ».
// Filet de sécurité de l'avis de Stripe (webhook) : demande à Stripe l'état
// d'une page de paiement ouverte par kontrolshop et la traite comme l'avis
// l'aurait fait — payée, elle s'inscrit (une seule fois : traiterAvisStripe
// réserve le paiement) ; expirée, elle est fermée. Les données viennent de
// l'API de Stripe elle-même, avec notre clé : rien à signer.
export async function verifierSessionStripe(sessionId) {
  if (!stripeConfigure() || !sessionId) return null;
  const session = await appelStripe("GET", `checkout/sessions/${encodeURIComponent(sessionId)}`);
  if (session.payment_status === "paid") return traiterAvisStripe({ type: "checkout.session.completed", data: { object: session } });
  if (session.status === "expired") return traiterAvisStripe({ type: "checkout.session.expired", data: { object: session } });
  return { ouvert: true };
}

// Pages de paiement encore ouvertes des 3 derniers jours (une page de Stripe
// expire après 24 h ; un paiement différé se confirme plus tard), filtrées au
// besoin (ex. { factureAboId }) → vérifiées une à une auprès de Stripe.
// Appelé chaque heure par le planificateur et à l'ouverture des pages de
// paiement : un avis perdu ou mal livré ne laisse pas un paiement non inscrit.
export async function verifierPaiementsOuverts(filtre = {}) {
  if (!stripeConfigure()) return 0;
  const ouverts = await prisma.paiementEnLigne.findMany({
    where: { statut: "OUVERT", creeLe: { gte: new Date(Date.now() - 3 * 86400000) }, ...filtre },
    select: { sessionId: true }, orderBy: { creeLe: "asc" }, take: 50,
  });
  let inscrits = 0;
  for (const { sessionId } of ouverts) {
    try {
      const r = await verifierSessionStripe(sessionId);
      if (r?.inscrit || r?.aTraiter) inscrits++;
    } catch (e) {
      console.error("Vérification d'un paiement Stripe :", e.message || e);
    }
  }
  return inscrits;
}

export async function traiterAvisStripe(evenement) {
  // Prélèvements bancaires préautorisés (lib/prelevements.js)
  const { estAvisPrelevement, traiterAvisPrelevement } = await import("./prelevements");
  if (await estAvisPrelevement(evenement)) return traiterAvisPrelevement(evenement);
  const session = evenement?.data?.object;
  if (!session?.id || !["checkout.session.completed", "checkout.session.async_payment_succeeded", "checkout.session.expired"].includes(evenement.type)) return { ignore: true };
  const p = await prisma.paiementEnLigne.findUnique({ where: { sessionId: session.id } });
  if (!p) return { ignore: true }; // pas une page ouverte par kontrolshop
  if (evenement.type === "checkout.session.expired") {
    if (p.statut === "OUVERT") await prisma.paiementEnLigne.update({ where: { id: p.id }, data: { statut: "EXPIRE" } });
    return { expire: true };
  }
  if (session.payment_status !== "paid" || p.statut !== "OUVERT") return { deja: p.statut !== "OUVERT" };

  // Réservé avant d'inscrire : deux avis simultanés n'inscrivent qu'une fois
  const { count } = await prisma.paiementEnLigne.updateMany({ where: { id: p.id, statut: "OUVERT" }, data: { statut: "PAYE", payeLe: new Date() } });
  if (!count) return { deja: true };
  const montant = arrondir((session.amount_total ?? p.montant * 100) / 100);
  const paymentIntentId = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id || null;
  const frais = paymentIntentId ? await fraisStripe(paymentIntentId) : null;

  const reference = `Stripe ${paymentIntentId || session.id}`;
  const copro = p.type === "COPRO_UNITE";
  const immo = p.type === "IMMO_BAIL";
  const abo = p.type === "ABO_FACTURE";
  let resultat;
  try {
    resultat = copro
      ? await inscrireCopro(p, { montant, reference, frais })
      : immo
        ? await inscrireImmo(p, { montant, reference, frais })
        : abo
          ? await inscrireAbo(p, { montant, reference })
          : await inscrire(p, { montant, modePaiement: "CARTE_CREDIT", compteTresorerieId: await assurerCompteStripe(), reference });
  } catch (e) {
    await prisma.paiementEnLigne.update({ where: { id: p.id }, data: { statut: "A_TRAITER", paymentIntentId, fraisStripe: frais, erreur: String(e.message || e).slice(0, 500) } });
    await notifier("PAIEMENT_EN_LIGNE", {
      titre: `Paiement en ligne à traiter : ${argent(montant)}`,
      corps: `Reçu par Stripe, mais pas inscrit tout seul : ${e.message}`,
      url: copro ? "/copropriete/finances?onglet=SOLDES" : immo ? "/immobilier/loyers?onglet=RETARDS" : abo ? `/abonnements/factures/${p.factureAboId}` : await adresseATraiter(p),
    });
    return { aTraiter: true };
  }
  await prisma.paiementEnLigne.update({
    where: { id: p.id },
    data: { paymentIntentId, fraisStripe: frais, paiementFactureId: resultat.paiementFactureId || null, depotId: resultat.depotId || null, paiementCoproId: resultat.paiementCoproId || null, paiementImmoId: resultat.paiementImmoId || null, paiementAboId: resultat.paiementAboId || null },
  });

  // Frais de Stripe : dépense, payée à même le compte Stripe (ceux d'une
  // unité de copropriété ou d'un loyer sont déjà une dépense du syndicat ou
  // de l'immeuble : inscrireCopro, inscrireImmo)
  if (!copro && !immo) await comptabiliserFraisStripe({ frais, montant, libelle: resultat.libelle, sourceId: p.id });
  await notifier("PAIEMENT_EN_LIGNE", {
    titre: `Paiement en ligne reçu : ${argent(montant)}`,
    corps: `${p.type === "FACTURE" || abo ? "Paiement" : copro ? "Charges communes" : immo ? "Loyer" : "Dépôt"} — ${resultat.libelle}`,
    url: resultat.url,
    tag: `paiement-${p.id}`,
  });
  return { inscrit: true };
}
