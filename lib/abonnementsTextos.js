// Textos des Abonnements (module Textos automatiques, lib/textosAuto.js) :
// la facture ou le rappel de retard d'un client par texto, du numéro Twilio
// de l'installation — en plus du courriel, jamais à sa place.
//
//   - À la main : « 💬 Texter » sur la fiche de la facture
//     (/api/abonnements/factures/<id>/texto).
//   - Tout seuls : Abonnements → Réglages → Automatisations (texteFacture,
//     texteRappel, lib/abonnementsAuto.js) — une seule tentative par facture
//     et par sorte de texto.
//
// Le texto va au cellulaire de l'abonnement (contactTelephone), sinon au
// téléphone de la fiche du client. Texte court (texteFactureSms,
// lib/abonnementsCalculs.js) : montant, échéance, lien de paiement en ligne
// s'il y en a un ; la mention ARRET est ajoutée à l'envoi. Chaque texto est
// gardé dans la table Texto (factureAboId : sa conversation dans la page
// Textos) et noté aux documents envoyés du client (EnvoiAbo, type TEXTO).

import { prisma } from "./prisma";
import { obtenirInfosEntreprise } from "./config";
import { textosActifs, envoyerTexto, ErreurTexto } from "./textosAuto";
import { numeroE164, numeroLisible } from "./textos";
import { INCLURE_FACTURE } from "./abonnements";
import { journaliserEnvoi } from "./abonnementsEnvois";
import { texteFactureSms, soldeFacture } from "./abonnementsCalculs";

// Numéro où texter la facture : cellulaire de l'abonnement, sinon téléphone du client
export const telephoneFacturation = (f) => [f?.abonnement?.contactTelephone, f?.client?.telephone].map((t) => numeroE164(t)).find(Boolean) || null;

// Un texto de cette sorte a-t-il déjà été tenté pour la facture ? (les
// automatisations n'essaient qu'une fois, même si l'envoi a échoué)
export async function dejaTexte(factureId, rappel = false) {
  return Boolean(await prisma.texto.findFirst({ where: { factureAboId: factureId, type: rappel ? "RAPPEL_ABO" : "FACTURE_ABO" }, select: { id: true } }));
}

// Texte la facture (ou le rappel de retard) au client → { ok, a } ou { erreur }.
// employe : qui l'envoie (à la main) ; envoyePar : son nom, ou « Automatisation ».
export async function texterFactureAbo(factureId, { rappel = false, envoyePar = "Abonnements", employe = null } = {}) {
  if (!(await textosActifs())) return { erreur: "Les textos automatiques ne sont pas actifs (Administrateur → Modules, avec un compte Twilio)." };
  const f = await prisma.factureAbonnement.findUnique({ where: { id: factureId || "" }, include: INCLURE_FACTURE });
  if (!f) return { erreur: "Facture introuvable." };
  if (f.statut === "ANNULEE") return { erreur: "Cette facture est annulée." };
  if (f.statut !== "IMPAYEE" || soldeFacture(f) <= 0.005) return { erreur: "Cette facture est déjà payée." };
  const numero = telephoneFacturation(f);
  if (!numero) return { erreur: "Aucun cellulaire pour ce client : ajoutez-le à l'abonnement (Cellulaire pour les textos) ou à la fiche du client." };

  const { lienPaiementAbo } = await import("./paiementEnLigne");
  const { etatPrelevementDeFacture } = await import("./prelevements");
  const [{ nomEntreprise }, lien, prelevement] = await Promise.all([
    obtenirInfosEntreprise(),
    lienPaiementAbo(f.id),
    rappel ? null : etatPrelevementDeFacture(f).catch(() => null),
  ]);
  // Prélèvement automatique prévu : pas de lien de paiement à offrir
  const automatique = prelevement?.code === "PREVU";
  const corps = texteFactureSms(f, { entreprise: nomEntreprise, lien: automatique ? null : lien, prelevement, rappel });
  const titre = rappel ? `Texto — rappel, facture ${f.numero}` : `Texto — facture ${f.numero}`;
  const journal = { clientId: f.clientId, abonnementId: f.abonnementId, type: "TEXTO", titre, a: numeroLisible(numero), sujet: corps, factureId: f.id, envoyePar };
  try {
    await envoyerTexto({ telephone: numero, corps, type: rappel ? "RAPPEL_ABO" : "FACTURE_ABO", clientId: f.clientId, factureAboId: f.id, employe });
  } catch (e) {
    const message = e instanceof ErreurTexto ? e.message : "Le texto n'a pas pu être envoyé.";
    if (!(e instanceof ErreurTexto)) console.error("Texto de facture (Abonnements) :", e);
    await journaliserEnvoi({ ...journal, erreur: message });
    return { erreur: message };
  }
  await journaliserEnvoi(journal);
  return { ok: true, a: numeroLisible(numero) };
}

// Textos de cette facture, du plus récent au plus ancien — pour sa fiche
export async function textosDeFacture(factureId) {
  return prisma.texto.findMany({
    where: { factureAboId: factureId },
    orderBy: { creeLe: "desc" },
    take: 20,
    select: { id: true, direction: true, type: true, statut: true, erreur: true, telephone: true, employeNom: true, creeLe: true },
  });
}
