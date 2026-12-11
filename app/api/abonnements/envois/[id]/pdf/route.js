import { prisma } from "@/lib/prisma";
import { nomFichierHttp } from "@/lib/abonnementsEnvois";
import { sessionAbonnements, refus, erreur, reponsePdf } from "@/lib/abonnements";

// La copie du PDF joint à un envoi (journal des documents du client)
export async function GET(req, props) {
  if (!(await sessionAbonnements())) return refus();
  const { id } = await props.params;
  const e = await prisma.envoiAbo.findUnique({ where: { id }, select: { pdf: true, nomFichier: true } });
  if (!e?.pdf) return erreur("Aucune copie de ce document.", 404);
  return reponsePdf(Buffer.from(e.pdf), nomFichierHttp(e.nomFichier || "document.pdf"));
}
