// Documents de la copropriété préparés côté serveur (PDF : lib/pdfCopro.js) :
//   - reçu d'un paiement des charges communes, téléchargé ou envoyé par
//     courriel aux copropriétaires actuels de l'unité ;
//   - relevé de compte et avis de retard d'une unité, téléchargés ou envoyés
//     aux copropriétaires actuels ; l'avis envoyé est rangé dans les
//     documents de l'unité (visible au portail du copropriétaire) ;
//   - bon de commande (contrat) d'un bon de travail, téléchargé ou envoyé
//     au fournisseur — l'envoi est noté au bon (bonEnvoyeLe, bonEnvoyeA) et
//     à son suivi (note interne) ;
//   - facture du fournisseur d'un bon de travail : n°, date, montant et
//     poste, inscrite aux comptes à payer quand la Copropriété est reliée à
//     la comptabilité (lib/coproprieteCompta.js), payée tout de suite au
//     besoin.
import { prisma } from "./prisma";
import { obtenirInfosEntreprise } from "./config";
import { envoyerDocumentPdf, courrielConfigure, courrielValide } from "./courrielDocuments";
import { recuCotisation, bonCommandeTravail, numeroRecu, releveComptePdf, avisRetardPdf } from "./pdfCopro";
import { argent, dateLisible, POSTES_COPRO, MODES_PAIEMENT, chargesEnRetard, etatCompteUnite } from "./coproprieteCalculs";
import { lireTaxesFacture, statutApresFacture, statutAutomatique, STATUTS_AUTO } from "./taxesTravaux";
import { suiteStatutTravail } from "./copropriete";
import { lienComptaCoproActif, periodeCoproBloquee, synchroniserComptaCopro, statutsFactures, ORIGINE_TRAVAIL } from "./coproprieteCompta";

const ADRESSE = { select: { nom: true, adresse: true, ville: true, province: true, codePostal: true } };

// Corps d'un courriel aux copropriétaires (aussi pour les assemblées, lib/assemblees.js)
export function corps(nom, entreprise, lignes) {
  return [
    `Bonjour ${nom},`,
    "",
    ...lignes.flatMap((x, i) => (i === 0 ? [x] : ["", x])),
    "",
    "Pour toute question, répondez simplement à ce courriel" + (entreprise.telephone ? ` ou appelez au ${entreprise.telephone}.` : "."),
    "",
    entreprise.personneResponsable || entreprise.nomEntreprise,
    ...(entreprise.personneResponsable ? [entreprise.nomEntreprise] : []),
  ].join("\n");
}

// ---------- Reçu d'un paiement ----------

// → { pdf, nomFichier, paiement, unite, entreprise } ou null
export async function recuPaiement(paiementId) {
  const paiement = await prisma.paiementCopro.findUnique({ where: { id: paiementId } });
  if (!paiement) return null;
  const [unite, entreprise] = await Promise.all([
    prisma.uniteCopro.findUnique({
      where: { id: paiement.uniteId },
      select: {
        numero: true, batiment: ADRESSE,
        proprietes: { where: { dateFin: null }, select: { coproprietaire: { select: { nom: true, courriel: true } } } },
        charges: { select: { date: true, montant: true } },
        paiements: { select: { id: true, date: true, montant: true, creeLe: true } },
      },
    }),
    obtenirInfosEntreprise(),
  ]);
  const pdf = await recuCotisation(unite, entreprise, paiement);
  return { pdf, nomFichier: `Recu-${numeroRecu(paiement)}.pdf`, paiement, unite, entreprise };
}

// Un PDF envoyé aux copropriétaires actuels de l'unité qui ont un courriel,
// chacun salué par son nom. unite : { numero, proprietes: [{ coproprietaire:
// { nom, courriel } }] } ; lignes : paragraphes du courriel
// → { envoyes, echecs, sansCourriel, a: [courriels] } ou { erreur }
async function envoyerAuxProprietaires(unite, entreprise, { pdf, nomFichier, sujet, lignes }) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const gens = unite.proprietes.map((p) => p.coproprietaire);
  const cibles = gens.filter((c) => courrielValide(c.courriel));
  if (cibles.length === 0) return { erreur: "Aucun propriétaire de cette unité n'a de courriel valide." };
  const envoyes = [];
  const echecs = [];
  for (const [i, c] of cibles.entries()) {
    if (i > 0) await new Promise((ok) => setTimeout(ok, 600)); // limite de Resend : 2 envois par seconde
    try {
      await envoyerDocumentPdf({ a: c.courriel, entreprise, pdf, nomFichier, sujet, texte: corps(c.nom, entreprise, lignes) });
      envoyes.push(c.courriel);
    } catch (e) {
      echecs.push({ a: c.courriel, erreur: String(e.message || e).slice(0, 300) });
    }
  }
  return { envoyes: envoyes.length, a: envoyes, echecs, sansCourriel: gens.filter((c) => !courrielValide(c.courriel)).map((c) => c.nom) };
}

// Reçu envoyé aux copropriétaires actuels de l'unité qui ont un courriel
// → { envoyes, echecs, sansCourriel } ou { erreur }
export async function envoyerRecuPaiement(paiementId) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const r = await recuPaiement(paiementId);
  if (!r) return { erreur: "Paiement introuvable." };
  return envoyerAuxProprietaires(r.unite, r.entreprise, {
    pdf: r.pdf, nomFichier: r.nomFichier,
    sujet: `Reçu — ${argent(r.paiement.montant)} reçu le ${dateLisible(r.paiement.date)} (unité ${r.unite.numero})`,
    lignes: [`Nous avons bien reçu votre paiement de ${argent(r.paiement.montant)} le ${dateLisible(r.paiement.date)} pour les charges communes de l'unité ${r.unite.numero}. Votre reçu est joint à ce courriel.`],
  });
}

// ---------- Relevé de compte et avis de retard d'une unité ----------

// Délai de paiement d'un avis de retard, en jours (réglage des
// automatisations, lib/coproprieteAuto.js)
export const DELAI_AVIS_DEFAUT = 10;

async function compteUnite(uniteId) {
  const [unite, entreprise] = await Promise.all([
    prisma.uniteCopro.findUnique({
      where: { id: uniteId },
      select: {
        id: true, numero: true, batiment: ADRESSE,
        proprietes: { where: { dateFin: null }, select: { coproprietaire: { select: { nom: true, courriel: true } } } },
        charges: { select: { id: true, date: true, type: true, description: true, montant: true } },
        paiements: { select: { id: true, date: true, montant: true, mode: true, reference: true } },
      },
    }),
    obtenirInfosEntreprise(),
  ]);
  return unite ? { unite, entreprise } : null;
}
const fichierUnite = (prefixe, unite, le = new Date()) => `${prefixe}-unite-${String(unite.numero).replace(/[^\w-]+/g, "")}-${le.toISOString().slice(0, 10)}.pdf`;

// → { pdf, nomFichier, unite, entreprise, compte } ou null
export async function releveCompte(uniteId, { depuis } = {}) {
  const c = await compteUnite(uniteId);
  if (!c) return null;
  const le = new Date();
  const pdf = await releveComptePdf(c.unite, c.entreprise, { le, depuis });
  return { pdf, nomFichier: fichierUnite("Releve", c.unite, le), ...c, compte: etatCompteUnite(c.unite, le) };
}

export async function envoyerReleveCompte(uniteId) {
  const r = await releveCompte(uniteId);
  if (!r) return { erreur: "Unité introuvable." };
  const etat = r.compte.enRetard > 0.005
    ? `Votre compte présente un solde de ${argent(r.compte.solde)}, dont ${argent(r.compte.enRetard)} en retard.`
    : r.compte.solde > 0.005 ? `Votre compte présente un solde de ${argent(r.compte.solde)}, payable à son échéance.` : "Votre compte est à jour.";
  return envoyerAuxProprietaires(r.unite, r.entreprise, {
    pdf: r.pdf, nomFichier: r.nomFichier, sujet: `Relevé de compte — unité ${r.unite.numero}`,
    lignes: [`Vous trouverez ci-joint le relevé de compte des charges communes de l'unité ${r.unite.numero}.`, etat],
  });
}

// → { pdf, nomFichier, unite, entreprise, lignes, total, delai } ou { erreur }
export async function avisRetard(uniteId, { delai = DELAI_AVIS_DEFAUT, mention } = {}) {
  const c = await compteUnite(uniteId);
  if (!c) return { erreur: "Unité introuvable." };
  const le = new Date();
  const lignes = chargesEnRetard(c.unite, le);
  if (lignes.length === 0) return { erreur: "Cette unité n'a aucun montant en retard." };
  const pdf = await avisRetardPdf(c.unite, c.entreprise, { lignes, le, delai, mention });
  return { pdf, nomFichier: fichierUnite("Avis-retard", c.unite, le), ...c, lignes, total: lignes.reduce((s, l) => s + l.reste, 0), delai };
}

// Avis de retard envoyé aux copropriétaires actuels, puis rangé dans les
// documents de l'unité (visible au portail) → { envoyes, …, documentId } ou { erreur }
export async function envoyerAvisRetard(uniteId, { delai = DELAI_AVIS_DEFAUT, mention, creePar } = {}) {
  const r = await avisRetard(uniteId, { delai, mention });
  if (r.erreur) return r;
  const envoi = await envoyerAuxProprietaires(r.unite, r.entreprise, {
    pdf: r.pdf, nomFichier: r.nomFichier, sujet: `Avis de retard — charges communes de l'unité ${r.unite.numero}`,
    lignes: [
      `Selon nos registres, un montant de ${argent(r.total)} est échu et demeure impayé pour les charges communes de l'unité ${r.unite.numero}. L'avis de retard est joint à ce courriel.`,
      `Nous vous prions de l'acquitter d'ici ${r.delai} jours. Si votre paiement a été fait entre-temps, veuillez ne pas tenir compte de cet avis.`,
    ],
  });
  if (envoi.erreur || !envoi.envoyes) return envoi;
  const document = await prisma.documentCopro.create({
    data: {
      titre: `Avis de retard — ${argent(r.total)} (${dateLisible(new Date())})`, categorie: "UNITE", date: new Date(), visibilite: "UNITE", uniteId,
      description: `Envoyé par courriel à ${envoi.a.join(", ")}.`, nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf, creePar: creePar || null,
    },
    select: { id: true },
  });
  return { ...envoi, documentId: document.id, total: r.total };
}

// ---------- Bon de commande (contrat) au fournisseur ----------

const TRAVAIL_BON = {
  fournisseur: { select: { nom: true, adresse: true, ville: true, province: true, codePostal: true, telephone: true, courriel: true } },
  batiment: ADRESSE,
  unite: { select: { numero: true } },
  demande: { select: { numero: true, titre: true } },
};

// → { pdf, nomFichier, travail, entreprise } ou null
export async function bonCommande(travailId) {
  const travail = await prisma.travailCopro.findUnique({ where: { id: travailId }, include: TRAVAIL_BON });
  if (!travail) return null;
  const entreprise = await obtenirInfosEntreprise();
  const pdf = await bonCommandeTravail(travail, entreprise);
  return { pdf, nomFichier: `Bon-de-commande-${travail.numero}.pdf`, travail, entreprise };
}

// Bon de commande envoyé au fournisseur du bon (ou à l'adresse donnée)
// → { a } ou { erreur }
export async function envoyerBonCommande(travailId, { a, message, envoyePar } = {}) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const r = await bonCommande(travailId);
  if (!r) return { erreur: "Bon de travail introuvable." };
  const t = r.travail;
  if (!t.fournisseur) return { erreur: "Choisis d'abord le fournisseur du bon (Modifier)." };
  const destinataire = String(a || t.fournisseur.courriel || "").trim();
  if (!courrielValide(destinataire)) return { erreur: `Indique le courriel de ${t.fournisseur.nom}.` };
  const note = String(message || "").trim().slice(0, 4000);
  await envoyerDocumentPdf({
    a: destinataire, entreprise: r.entreprise, pdf: r.pdf, nomFichier: r.nomFichier,
    sujet: `Bon de commande ${t.numero} — ${t.titre}`,
    texte: corps(t.fournisseur.nom, r.entreprise, [
      `Vous trouverez ci-joint notre bon de commande ${t.numero} pour les travaux suivants : ${t.titre}${t.datePrevue ? `, prévus le ${dateLisible(t.datePrevue)}` : ""}.`,
      ...(note ? [note] : []),
      "Merci de le signer et de nous le retourner avant le début des travaux, et de rappeler ce numéro sur votre facture.",
    ]),
  });
  const envoyeLe = new Date();
  // Bon de commande envoyé : le bon est planifié (lib/taxesTravaux.js)
  const statut = statutAutomatique({ ...t, bonEnvoyeLe: envoyeLe }, STATUTS_AUTO.copro);
  const [maj] = await prisma.$transaction([
    prisma.travailCopro.update({ where: { id: t.id }, data: { bonEnvoyeLe: envoyeLe, bonEnvoyeA: destinataire, statut } }),
    prisma.suiviTravailCopro.create({ data: { travailId: t.id, texte: `Bon de commande envoyé à ${t.fournisseur.nom} (${destinataire}).${note ? `\n${note}` : ""}`, auteur: envoyePar, public: false } }),
  ]);
  await suiteStatutTravail(maj, t.statut, { auteur: envoyePar });
  return { a: destinataire };
}

// ---------- Facture du fournisseur ----------

// body : { fournisseurId, numeroFacture, dateFacture « AAAA-MM-JJ », montant, poste,
// avecTaxes, tps, tvq, termines, payee, modePaiement } → { ok, compta, facture,
// statut, avertissement } ou { erreur, status }. Travaux terminés (par défaut) :
// le bon passe à « Terminé » ; sinon (acompte) à « En cours ».
export async function inscrireFactureTravail(travailId, body, creePar) {
  const t = await prisma.travailCopro.findUnique({ where: { id: travailId } });
  if (!t) return { erreur: "Bon de travail introuvable.", status: 404 };
  if (t.statut === "ANNULE") return { erreur: "Ce bon est annulé." };
  // Fournisseur de la facture : celui choisi, sinon celui du bon
  let fournisseurId = t.fournisseurId;
  if (body.fournisseurId && body.fournisseurId !== fournisseurId) {
    const f = await prisma.fournisseur.findUnique({ where: { id: String(body.fournisseurId) }, select: { id: true } });
    if (!f) return { erreur: "Fournisseur introuvable." };
    fournisseurId = f.id;
  }
  if (!fournisseurId) return { erreur: "Choisis le fournisseur qui facture." };
  const numeroFacture = String(body.numeroFacture || "").trim().slice(0, 80);
  if (!numeroFacture) return { erreur: "Indique le numéro de la facture du fournisseur." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.dateFacture || "")) return { erreur: "Indique la date de la facture." };
  const dateFacture = new Date(`${body.dateFacture}T12:00:00Z`);
  const montant = Number(String(body.montant ?? "").replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(montant) || montant <= 0) return { erreur: "Indique le montant de la facture, taxes incluses." };
  const taxes = lireTaxesFacture(body, montant);
  if (taxes.erreur) return { erreur: taxes.erreur };
  const poste = POSTES_COPRO.some((p) => p.code === body.poste) ? body.poste : null;
  const payee = body.payee === true;
  const statut = statutApresFacture(t, body.termines !== false, STATUTS_AUTO.copro);
  const mode = MODES_PAIEMENT.some((m) => m.code === body.modePaiement) ? body.modePaiement : null;

  const compta = await lienComptaCoproActif();
  if (compta) {
    const bloque = await periodeCoproBloquee({ anciennes: [t.dateFacture || t.dateFin].filter(Boolean), nouvelles: [dateFacture] });
    if (bloque) return { erreur: bloque, status: 423 };
  }
  const maj = await prisma.travailCopro.update({
    where: { id: t.id },
    data: {
      numeroFacture, dateFacture, coutReel: Math.round(montant * 100) / 100, tps: taxes.tps, tvq: taxes.tvq, poste, fournisseurId, statut,
      ...(statut === "TERMINE" && !t.dateFin ? { dateFin: dateFacture } : {}),
    },
  });
  await suiteStatutTravail(maj, t.statut, { auteur: creePar });
  if (!compta) return { ok: true, compta: false, statut };
  // Mode des comptes à payer : le prélèvement et le virement y sont des virements
  const modeCompta = mode === "PREAUTORISE" ? "VIREMENT" : mode;
  const r = await synchroniserComptaCopro({ creePar, payer: payee ? { [t.id]: { mode: modeCompta } } : {} });
  const facture = (await statutsFactures(ORIGINE_TRAVAIL, [t.id]))[t.id] || null;
  return { ok: true, compta: true, facture, statut, ...(r?.erreurs?.length ? { avertissement: `Comptabilité : ${r.erreurs.join(" · ")}` } : {}) };
}
