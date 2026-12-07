import { sessionCopro, refus, erreur, reponseFichier } from "@/lib/copropriete";
import { releveCompte, envoyerReleveCompte } from "@/lib/coproprieteDocuments";

// Relevé de compte de l'unité (12 derniers mois), généré à la demande (PDF)
export async function GET(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await releveCompte(id);
  if (!r) return erreur("Unité introuvable.", 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST : envoie le relevé par courriel aux copropriétaires actuels de l'unité
export async function POST(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await envoyerReleveCompte(id);
  if (r.erreur) return erreur(r.erreur);
  return Response.json({ ok: true, ...r }, { status: r.envoyes ? 200 : 502 });
}
