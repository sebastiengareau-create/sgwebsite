import { prisma } from "@/lib/prisma";
import { coproprietaireParJeton, unitesDuCoproprietaire, reponseFichier, erreur } from "@/lib/copropriete";
import { recuPaiement } from "@/lib/coproprieteDocuments";

// Reçu d'un paiement fait pour une des unités dont ce copropriétaire est
// propriétaire aujourd'hui
export async function GET(request, props) {
  const { jeton, id } = await props.params;
  const c = await coproprietaireParJeton(jeton);
  if (!c) return erreur("Lien invalide.", 404);
  const paiement = await prisma.paiementCopro.findFirst({ where: { id, uniteId: { in: await unitesDuCoproprietaire(c.id) } }, select: { id: true } });
  if (!paiement) return erreur("Paiement introuvable.", 404);
  const r = await recuPaiement(paiement.id);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}
