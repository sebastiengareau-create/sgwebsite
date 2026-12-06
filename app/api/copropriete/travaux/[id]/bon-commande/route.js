import { sessionCopro, refus, erreur, reponseFichier } from "@/lib/copropriete";
import { bonCommande, envoyerBonCommande } from "@/lib/coproprieteDocuments";

// Bon de commande (contrat) du bon de travail, en PDF
export async function GET(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await bonCommande(id);
  if (!r) return erreur("Bon de travail introuvable.", 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST { a?, message? } : envoie le bon de commande au fournisseur
export async function POST(request, props) {
  const session = await sessionCopro();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  try {
    const r = await envoyerBonCommande(id, { a: body.a, message: body.message, envoyePar: session.nom });
    if (r.erreur) return erreur(r.erreur);
    return Response.json({ ok: true, ...r });
  } catch (e) {
    return erreur(`Envoi impossible : ${String(e.message || e).slice(0, 300)}`, 502);
  }
}
