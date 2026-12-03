import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { sessionAbonnements, refus, erreur, lireReglagesAbo, INCLURE_FACTURE, reponsePdf } from "@/lib/abonnements";
import { pdfFactureAbonnement } from "@/lib/pdfAbonnements";

export async function GET(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const f = await prisma.factureAbonnement.findUnique({ where: { id }, include: INCLURE_FACTURE });
  if (!f) return erreur("Facture introuvable.", 404);
  const pdf = await pdfFactureAbonnement(f, await obtenirInfosEntreprise(), await lireReglagesAbo());
  return reponsePdf(pdf, `facture-${f.numero}.pdf`, { telecharger: new URL(req.url).searchParams.has("telecharger") });
}
