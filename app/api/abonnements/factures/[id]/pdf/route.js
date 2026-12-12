import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { sessionAbonnements, refus, erreur, lireReglagesAbo, INCLURE_FACTURE, reponsePdf } from "@/lib/abonnements";
import { pdfFactureAbonnement } from "@/lib/pdfAbonnements";
import { lienPaiementAbo, modesEnLigneAbo } from "@/lib/paiementEnLigne";
import { libellePaiementEnLigne } from "@/lib/abonnementsCalculs";
import { adresseDeLaRequete } from "@/lib/adressePublique";
import { etatPrelevementDeFacture } from "@/lib/prelevements";

export async function GET(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const f = await prisma.factureAbonnement.findUnique({ where: { id }, include: INCLURE_FACTURE });
  if (!f) return erreur("Facture introuvable.", 404);
  const lienCarte = await lienPaiementAbo(f.id, { base: await adresseDeLaRequete() });
  const pdf = await pdfFactureAbonnement(f, await obtenirInfosEntreprise(), await lireReglagesAbo(), { lienCarte, quoiLien: libellePaiementEnLigne(await modesEnLigneAbo()), prelevement: await etatPrelevementDeFacture(f) });
  return reponsePdf(pdf, `facture-${f.numero}.pdf`, { telecharger: new URL(req.url).searchParams.has("telecharger") });
}
