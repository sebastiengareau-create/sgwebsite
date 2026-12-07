import { sessionCopro, refus, erreur, reponseFichier } from "@/lib/copropriete";
import { procesVerbal, rangerProcesVerbal } from "@/lib/assemblees";

// Procès-verbal de l'assemblée (délibérations, votes, registre des présences), en PDF
export async function GET(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await procesVerbal(id);
  if (!r) return erreur("Assemblée introuvable.", 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST : range le procès-verbal dans les documents (visible au portail) ;
// l'assemblée devient « Tenue »
export async function POST(request, props) {
  const session = await sessionCopro();
  if (!session) return refus();
  const { id } = await props.params;
  const r = await rangerProcesVerbal(id, { creePar: session.nom });
  if (r.erreur) return erreur(r.erreur, r.status);
  return Response.json(r);
}
