import { sessionCopro, refus, erreur, reponseFichier } from "@/lib/copropriete";
import { recuPaiement, envoyerRecuPaiement } from "@/lib/coproprieteDocuments";

// Reçu d'un paiement des charges communes, généré à la demande (PDF)
export async function GET(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await recuPaiement(id);
  if (!r) return erreur("Paiement introuvable.", 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST : envoie le reçu par courriel aux copropriétaires actuels de l'unité
export async function POST(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await envoyerRecuPaiement(id);
  if (r.erreur) return erreur(r.erreur);
  return Response.json({ ok: true, ...r }, { status: r.envoyes ? 200 : 502 });
}
