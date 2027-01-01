import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import EnTete from "../../../components/EnTete";
import { INCLURE_FACTURE, courrielFacturation } from "@/lib/abonnements";
import { aujourdhuiQuebec, ajouterJours, jourISO } from "@/lib/abonnementsCalculs";
import { exigerAccesAbo, simple } from "../../acces";
import { lienPaiementAbo, verifierPaiementsOuverts } from "@/lib/paiementEnLigne";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import FactureClient from "./FactureClient";
import { declarationsGestion } from "@/lib/interac";
import { modesEnLigneAbo } from "@/lib/paiementEnLigne";
import { etatPrelevementDeFacture } from "@/lib/prelevements";
import { textosActifs } from "@/lib/textosAuto";
import { telephoneFacturation, textosDeFacture } from "@/lib/abonnementsTextos";
import { numeroLisible } from "@/lib/textos";

// Fiche d'une facture : lignes, envoi, paiements reçus, prélèvement
// automatique, annulation
export default async function FicheFacture(props) {
  const session = await exigerAccesAbo();
  const { id } = await props.params;
  // Paiement par carte dont l'avis de Stripe n'est pas arrivé : vérifié ici
  await verifierPaiementsOuverts({ factureAboId: id }).catch(() => 0);
  const facture = await prisma.factureAbonnement.findUnique({
    where: { id },
    include: { ...INCLURE_FACTURE, abonnement: { select: { id: true, titre: true, contactNom: true, contactCourriel: true, contactTelephone: true, frequence: true, prochaineFacturation: true } } },
  });
  if (!facture) notFound();
  // Ses autres factures, dans le bandeau : les impayées d'abord
  const autres = await prisma.factureAbonnement.findMany({
    where: { clientId: facture.clientId, id: { not: id }, statut: { not: "ANNULEE" } }, orderBy: [{ statut: "asc" }, { dateEmission: "desc" }], take: 2,
    select: { id: true, numero: true, statut: true, total: true, montantPaye: true, dateEcheance: true, client: { select: { nom: true } }, abonnement: { select: { titre: true } } },
  });
  const comptes = await prisma.compteTresorerie.findMany({ where: { actif: true }, select: { id: true, nom: true, categorie: true }, orderBy: [{ ordre: "asc" }, { nom: "asc" }] });
  // La période peut être refacturée si c'est la dernière facturée de l'abonnement
  const derniere = Boolean(
    facture.abonnement && facture.periodeFin && jourISO(facture.abonnement.prochaineFacturation) === ajouterJours(jourISO(facture.periodeFin), 1),
  );
  // Lien « payer par carte » (module Paiement en ligne) : à copier ou ouvrir
  const [lienCarte, modes, interac, prelevement, textosOk, textos] = await Promise.all([lienPaiementAbo(facture.id, { base: await adresseDeLaRequete() }), modesEnLigneAbo(), declarationsGestion("ABO", { factureAboId: facture.id }), etatPrelevementDeFacture(facture), textosActifs(), textosDeFacture(facture.id)]);
  // Textos (module Textos automatiques, lib/abonnementsTextos.js) : le numéro où texter et ce qui est déjà parti
  const numero = telephoneFacturation(facture);
  const texto = textosOk ? { telephone: numero ? numeroLisible(numero) : null, envoyes: textos.filter((t) => t.direction === "SORTANT") } : null;
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <FactureClient {...simple({ facture, autres, comptes, derniere, a: courrielFacturation(facture), aujourdhui: aujourdhuiQuebec(), lienCarte, modes, interac, prelevement, texto, courriel: Boolean(process.env.RESEND_API_KEY) })} />
    </div>
  );
}
