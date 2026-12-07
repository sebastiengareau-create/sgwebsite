import { sessionCopro, refus, erreur, reponseFichier } from "@/lib/copropriete";
import { avisRetard, envoyerAvisRetard } from "@/lib/coproprieteDocuments";
import { lireReglagesCoproAuto } from "@/lib/coproprieteAuto";

// Avis de retard de l'unité (charges échues impayées), en PDF à relire
export async function GET(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const { delaiPaiement, mentionAvis } = await lireReglagesCoproAuto();
  const r = await avisRetard(id, { delai: delaiPaiement, mention: mentionAvis });
  if (r.erreur) return erreur(r.erreur, 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST : envoie l'avis aux copropriétaires actuels et le range dans les
// documents de l'unité (visible au portail)
export async function POST(request, props) {
  const session = await sessionCopro();
  if (!session) return refus();
  const { id } = await props.params;
  const { delaiPaiement, mentionAvis } = await lireReglagesCoproAuto();
  const r = await envoyerAvisRetard(id, { delai: delaiPaiement, mention: mentionAvis, creePar: session.nom });
  if (r.erreur) return erreur(r.erreur);
  return Response.json({ ok: true, ...r }, { status: r.envoyes ? 200 : 502 });
}
