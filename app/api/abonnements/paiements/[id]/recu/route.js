import { prisma } from "@/lib/prisma";
import { obtenirInfosEntreprise } from "@/lib/config";
import { sessionAbonnements, refus, erreur, INCLURE_FACTURE, reponsePdf } from "@/lib/abonnements";
import { pdfRecuAbonnement } from "@/lib/pdfAbonnements";

// Reçu d'un paiement en PDF
export async function GET(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const p = await prisma.paiementAbonnement.findUnique({ where: { id } });
  if (!p) return erreur("Paiement introuvable.", 404);
  const f = await prisma.factureAbonnement.findUnique({ where: { id: p.factureId }, include: INCLURE_FACTURE });
  const pdf = await pdfRecuAbonnement(f, p, await obtenirInfosEntreprise());
  return reponsePdf(pdf, `recu-${f.numero}.pdf`);
}
