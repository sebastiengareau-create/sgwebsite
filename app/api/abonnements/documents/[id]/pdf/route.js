import { prisma } from "@/lib/prisma";
import { nomFichierHttp } from "@/lib/abonnementsEnvois";
import { sessionAbonnements, refus, erreur, reponsePdf } from "@/lib/abonnements";

// Le PDF d'un document de la bibliothèque
export async function GET(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const d = await prisma.documentAbo.findUnique({ where: { id }, select: { donnees: true, nomFichier: true } });
  if (!d) return erreur("Document introuvable.", 404);
  return reponsePdf(Buffer.from(d.donnees), nomFichierHttp(d.nomFichier));
}
