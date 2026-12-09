// Prélèvement bancaire préautorisé (DPA) de la Copropriété et de
// l'Immobilier, avec Stripe (« acss_debit », débit préautorisé canadien).
// Calculs purs : lib/prelevementCalculs.js. Exige le module Paiement en
// ligne (Stripe configuré) et le réglage du module (copro_prelevement,
// immo_prelevement), activé dans ses Automatisations.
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
import { prisma } from "./prisma";
import { notifier } from "./notifications";
import { argent } from "./format";
import { adressePublique } from "./adressePublique";
import { appelStripe, fraisStripe, paiementEnLigneActif, inscrireCopro, inscrireImmo } from "./paiementEnLigne";
import { montantAPrelever, prelevementDu, descriptionMandat, banqueLisible } from "./prelevementCalculs";

const CLES = { COPRO: "copro_prelevement", IMMO: "immo_prelevement" };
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
        mandate_options: { payment_schedule: "interval", interval_description: descriptionMandat(module, lieu).slice(0, 500), transaction_type: "personal" },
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
    const autres = await prisma.prelevementBancaire.findMany({ where: { id: { not: p.id }, module: p.module, statut: "ACTIF", ...(p.uniteId ? { uniteId: p.uniteId } : { bailId: p.bailId }) }, select: { id: true } });
    for (const a of autres) await annulerPrelevement(a.id, { par: "Nouvelle adhésion" });
    await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { ...data, statut: "ACTIF", activeLe: new Date(), erreur: null } });
    await aviser(p, `🏦 Prélèvement automatique activé — ${p.nom}`, data.banque || "Compte de banque vérifié");
  } else if (si.status === "requires_action" || si.status === "processing") {
    await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { ...data, statut: "VERIFICATION" } });
  } else {
    await prisma.prelevementBancaire.update({ where: { id: p.id }, data: { ...data, statut: "ECHEC", erreur: si.last_setup_error?.message?.slice(0, 300) || null } });
  }
}

async function aviser(p, titre, corps) {
  await notifier("PAIEMENT_EN_LIGNE", { titre, corps, url: p.module === "COPRO" ? "/copropriete/finances?onglet=SOLDES" : "/immobilier/loyers", tag: `prelevement-${p.id}` }).catch(() => null);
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
    if (count) await aviser(d.prelevement, `⚠️ Prélèvement refusé : ${argent(d.montant)} — ${d.prelevement.nom}`, `${erreur}. Le montant reste dû au compte.`);
    return { echec: true };
  }
  const { count } = await prisma.debitBancaire.updateMany({ where: { id: d.id, statut: "EN_COURS" }, data: { statut: "REUSSI", regleLe: new Date() } });
  if (!count) return { deja: true };
  const montant = Math.round((o.amount_received ?? o.amount ?? d.montant * 100)) / 100;
  const frais = await fraisStripe(o.id);
  const commun = { montant, reference: `Stripe ${o.id}`, frais, mode: "PREAUTORISE", note: "Prélèvement bancaire préautorisé", quoi: "prélèvement bancaire" };
  try {
    const r = d.prelevement.module === "COPRO"
      ? await inscrireCopro({ uniteCoproId: d.prelevement.uniteId }, commun)
      : await inscrireImmo({ bailImmoId: d.prelevement.bailId }, commun);
    await prisma.debitBancaire.update({ where: { id: d.id }, data: { paiementId: r.paiementCoproId || r.paiementImmoId || null, frais } });
  } catch (e) {
    await prisma.debitBancaire.update({ where: { id: d.id }, data: { frais, erreur: `Reçu, mais pas inscrit : ${String(e.message || e).slice(0, 250)}` } });
    await aviser(d.prelevement, `Prélèvement reçu à inscrire : ${argent(montant)}`, `Reçu par Stripe, mais pas inscrit tout seul : ${e.message}`);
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
      if (await lancerUn(p, aujourdhui)) lances += 1;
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
  // Réservé avant d'appeler Stripe : jamais deux débits pour le même mois
  const debit = await prisma.debitBancaire.create({ data: { prelevementId: p.id, periode, montant } }).catch(() => null);
  if (!debit) return false;
  try {
    const pi = await appelStripe("POST", "payment_intents", {
      amount: Math.round(montant * 100), currency: "cad", customer: p.customerId, payment_method: p.paymentMethodId, mandate: p.mandatId,
      payment_method_types: ["acss_debit"], confirm: "true",
      description: `${p.module === "COPRO" ? "Charges communes" : "Loyer"} ${periode} — ${lieu}`.slice(0, 200),
      metadata: { kontrolshop: "1", type: "PRELEVEMENT", debitId: debit.id },
    }, { idempotence: `debit-${debit.id}` });
    await prisma.debitBancaire.update({ where: { id: debit.id }, data: { paymentIntentId: pi.id } });
    if (pi.status === "succeeded") await traiterAvisPrelevement({ type: "payment_intent.succeeded", data: { object: pi } });
    return true;
  } catch (e) {
    await prisma.debitBancaire.update({ where: { id: debit.id }, data: { statut: "ECHOUE", erreur: String(e.message || e).slice(0, 300), regleLe: new Date() } });
    await aviser(p, `⚠️ Prélèvement non lancé : ${argent(montant)} — ${p.nom}`, String(e.message || e));
    return false;
  }
}

// ---------- Gestion ----------

// Adhésions (actives, à vérifier) et derniers débits d'un module, avec le lieu
export async function prelevementsGestion(m) {
  const [adhesions, debits] = await Promise.all([
    prisma.prelevementBancaire.findMany({ where: { module: m, statut: { in: ["ACTIF", "VERIFICATION"] } }, orderBy: { creeLe: "desc" } }),
    prisma.debitBancaire.findMany({ where: { prelevement: { module: m }, montant: { gt: 0 } }, orderBy: { creeLe: "desc" }, take: 20, include: { prelevement: { select: { nom: true, uniteId: true, bailId: true } } } }),
  ]);
  const ids = [...adhesions, ...debits.map((d) => d.prelevement)].map((x) => x.uniteId || x.bailId).filter(Boolean);
  const lieux = {};
  if (m === "COPRO") {
    const { libelleUnite } = await import("./coproprieteCalculs");
    const plusieurs = (await prisma.batimentCopro.count()) > 1;
    for (const u of await prisma.uniteCopro.findMany({ where: { id: { in: ids } }, select: { id: true, numero: true, batiment: { select: { nom: true } } } })) lieux[u.id] = { libelle: libelleUnite(u, plusieurs), href: `/copropriete/unites/${u.id}` };
  } else {
    const { nomLogement } = await import("./immobilierCalculs");
    for (const b of await prisma.bailImmo.findMany({ where: { id: { in: ids } }, select: { id: true, logement: { select: { numero: true, type: true, immeuble: { select: { nom: true } } } } } })) lieux[b.id] = { libelle: `${nomLogement(b.logement)}, ${b.logement.immeuble.nom}`, href: `/immobilier/baux/${b.id}` };
  }
  const lieu = (x) => lieux[x.uniteId || x.bailId] || { libelle: "Compte retiré", href: null };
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

