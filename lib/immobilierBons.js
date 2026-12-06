// Réparations de l'Immobilier confiées à un entrepreneur, comme les bons de
// travail de la Copropriété (lib/coproprieteDocuments.js) :
//   - bon de commande (contrat) de la réparation, en PDF (bonCommandePdf,
//     lib/pdfCopro.js) ou envoyé par courriel à l'entrepreneur — l'envoi est
//     noté à la réparation (bonEnvoyeLe, bonEnvoyeA) ;
//   - facture de l'entrepreneur : n°, date, montant et poste, inscrite aux
//     comptes à payer quand l'Immobilier est relié à la comptabilité
//     (lib/immobilierCompta.js), payée tout de suite au besoin. Le poste
//     « travaux majeurs » coche la réparation « immobilisation » (amortie à
//     l'impôt, comptée dans les hausses de loyer), un autre poste la décoche.
import { prisma } from "./prisma";
import { obtenirInfosEntreprise } from "./config";
import { envoyerDocumentPdf, courrielConfigure, courrielValide } from "./courrielDocuments";
import { bonCommandePdf } from "./pdfCopro";
import { CATEGORIES_REPARATION, MODES_PAIEMENT, POSTES_REPARATION, adresseLogement, libelle, dateLisible } from "./immobilierCalculs";
import { lienComptaActif, periodeImmoBloquee, synchroniserComptaImmo, ORIGINE_REPARATION } from "./immobilierCompta";
import { statutsFactures } from "./lienCompta";

const IMMEUBLE = { select: { nom: true, adresse: true, ville: true, codePostal: true } };
const REPARATION_BON = {
  fournisseur: { select: { nom: true, adresse: true, ville: true, province: true, codePostal: true, telephone: true, courriel: true } },
  immeuble: IMMEUBLE,
  logement: { select: { numero: true, type: true, adresseCivique: true, immeuble: IMMEUBLE } },
};

// Entrepreneur du bon : le fournisseur choisi, sinon le nom et le téléphone inscrits
const entrepreneurDe = (r) => r.fournisseur || (r.entrepreneur ? { nom: r.entrepreneur, telephone: r.telephoneEntrepreneur } : null);

// → { pdf, nomFichier, reparation, entreprise } ou null
export async function bonCommandeReparation(id) {
  const r = await prisma.reparationImmo.findUnique({ where: { id }, include: REPARATION_BON });
  if (!r) return null;
  const entreprise = await obtenirInfosEntreprise();
  const i = r.immeuble;
  const endroit = r.logement
    ? `${i.nom} — ${adresseLogement(r.logement)}`
    : `${i.nom}${i.adresse ? ` — ${[i.adresse, i.ville, i.codePostal].filter(Boolean).join(", ")}` : ""} — parties communes`;
  const pdf = await bonCommandePdf({
    numero: r.numero, titre: r.titre, description: r.description, datePrevue: r.datePrevue, coutEstime: r.coutEstime, conditions: r.conditions,
    fournisseur: entrepreneurDe(r),
    categorie: r.categorie ? libelle(CATEGORIES_REPARATION, r.categorie) : null,
    endroit,
    paiement: "Par le propriétaire, sur réception de la facture",
    signataire: "Pour le propriétaire",
    donneur: "le propriétaire", du: "du propriétaire", au: "au propriétaire",
    lieux: r.logement ? "au logement" : "à l'immeuble et aux logements",
    occupants: "les locataires concernés",
  }, entreprise);
  return { pdf, nomFichier: `Bon-de-commande-${r.numero}.pdf`, reparation: r, entreprise };
}

// Bon de commande envoyé à l'entrepreneur → { a } ou { erreur }
export async function envoyerBonCommandeReparation(id, { a, message } = {}) {
  if (!courrielConfigure()) return { erreur: "L'envoi de courriel n'est pas configuré (RESEND_API_KEY)." };
  const b = await bonCommandeReparation(id);
  if (!b) return { erreur: "Réparation introuvable." };
  const r = b.reparation;
  const ent = entrepreneurDe(r);
  if (!ent) return { erreur: "Indique d'abord l'entrepreneur de la réparation (Modifier)." };
  const destinataire = String(a || ent.courriel || "").trim();
  if (!courrielValide(destinataire)) return { erreur: `Indique le courriel de ${ent.nom}.` };
  const note = String(message || "").trim().slice(0, 4000);
  const e = b.entreprise;
  await envoyerDocumentPdf({
    a: destinataire, entreprise: e, pdf: b.pdf, nomFichier: b.nomFichier,
    sujet: `Bon de commande ${r.numero} — ${r.titre}`,
    texte: [
      `Bonjour ${ent.nom},`, "",
      `Vous trouverez ci-joint notre bon de commande ${r.numero} pour les travaux suivants : ${r.titre}${r.datePrevue ? `, prévus le ${dateLisible(r.datePrevue)}` : ""}.`,
      ...(note ? ["", note] : []),
      "", "Merci de le signer et de nous le retourner avant le début des travaux, et de rappeler ce numéro sur votre facture.",
      "", "Pour toute question, répondez simplement à ce courriel" + (e.telephone ? ` ou appelez au ${e.telephone}.` : "."),
      "", e.personneResponsable || e.nomEntreprise, ...(e.personneResponsable ? [e.nomEntreprise] : []),
    ].join("\n"),
  });
  await prisma.reparationImmo.update({ where: { id: r.id }, data: { bonEnvoyeLe: new Date(), bonEnvoyeA: destinataire } });
  return { a: destinataire };
}

// body : { fournisseurId, numeroFacture, dateFacture « AAAA-MM-JJ », montant,
// poste, payee, modePaiement } → { ok, compta, facture, avertissement } ou { erreur, status }
export async function inscrireFactureReparation(id, body, creePar) {
  const r = await prisma.reparationImmo.findUnique({ where: { id } });
  if (!r) return { erreur: "Réparation introuvable.", status: 404 };
  if (r.statut === "ANNULEE") return { erreur: "Cette réparation est annulée." };
  const numeroFacture = String(body.numeroFacture || "").trim().slice(0, 80);
  if (!numeroFacture) return { erreur: "Indique le numéro de la facture de l'entrepreneur." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.dateFacture || "")) return { erreur: "Indique la date de la facture." };
  const dateFacture = new Date(`${body.dateFacture}T12:00:00Z`);
  const montant = Number(String(body.montant ?? "").replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(montant) || montant <= 0) return { erreur: "Indique le montant de la facture, taxes incluses." };
  const poste = POSTES_REPARATION.some((p) => p.code === body.poste) ? body.poste : null;
  const payee = body.payee === true;
  const mode = MODES_PAIEMENT.some((m) => m.code === body.modePaiement) ? body.modePaiement : null;
  const compta = await lienComptaActif();

  const data = { numeroFacture, dateFacture, coutReel: Math.round(montant * 100) / 100 };
  if (poste) Object.assign(data, { poste: poste === "IMMOBILISATION" ? null : poste, immobilisation: poste === "IMMOBILISATION" });
  if (body.fournisseurId && body.fournisseurId !== r.fournisseurId) {
    const f = await prisma.fournisseur.findUnique({ where: { id: String(body.fournisseurId) }, select: { id: true, nom: true } });
    if (!f) return { erreur: "Fournisseur introuvable." };
    Object.assign(data, { fournisseurId: f.id, entrepreneur: f.nom });
  }
  if (compta && !(data.fournisseurId || r.fournisseurId)) return { erreur: "Choisis l'entrepreneur (fournisseur) qui facture." };
  if (compta) {
    const bloque = await periodeImmoBloquee({ anciennes: [r.dateFacture || r.dateFin].filter(Boolean), nouvelles: [dateFacture] });
    if (bloque) return { erreur: bloque, status: 423 };
  }
  await prisma.reparationImmo.update({ where: { id: r.id }, data });
  if (!compta) return { ok: true, compta: false };
  // Mode des comptes à payer : le prélèvement y est un virement
  const s = await synchroniserComptaImmo({ creePar, payer: payee ? { [r.id]: { mode: mode === "PREAUTORISE" ? "VIREMENT" : mode } } : {} });
  const facture = (await statutsFactures(ORIGINE_REPARATION, [r.id]))[r.id] || null;
  return { ok: true, compta: true, facture, ...(s?.erreurs?.length ? { avertissement: `Comptabilité : ${s.erreurs.join(" · ")}` } : {}) };
}
