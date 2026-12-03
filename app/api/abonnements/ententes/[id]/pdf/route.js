import { prisma } from "@/lib/prisma";
import { sessionAbonnements, refus, erreur, reponsePdf } from "@/lib/abonnements";

// PDF de l'entente : la version signée (avec certificat) si elle existe,
// sinon celle présentée au client ; ?version=originale : toujours celle-ci
export async function GET(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const e = await prisma.ententeAbonnement.findUnique({ where: { id } });
  if (!e) return erreur("Entente introuvable.", 404);
  const originale = new URL(req.url).searchParams.get("version") === "originale";
  if (e.pdfSigne && !originale) return reponsePdf(Buffer.from(e.pdfSigne), "entente-de-service-signee.pdf");
  return reponsePdf(Buffer.from(e.pdf), "entente-de-service.pdf");
}
