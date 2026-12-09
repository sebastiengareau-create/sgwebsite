import { sessionCopro, refus, erreur, reponseFichier } from "@/lib/copropriete";
import { convocation, envoyerConvocation, marquerConvoquee } from "@/lib/assemblees";
import { adresseDeLaRequete } from "@/lib/adressePublique";

// Avis de convocation (avec l'ordre du jour et la procuration), en PDF
export async function GET(request, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await convocation(id);
  if (!r) return erreur("Assemblée introuvable.", 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST : envoie l'avis par courriel aux copropriétaires convoqués, ou
// { manuel: true, comment } : l'avis a été remis autrement (main propre,
// poste) — rangé dans les documents, l'assemblée devient « Convoquée »
export async function POST(request, props) {
  const session = await sessionCopro();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  if (body.manuel === true) {
    const r = await marquerConvoquee(id, { creePar: session.nom, comment: body.comment });
    if (r.erreur) return erreur(r.erreur, r.status);
    return Response.json(r);
  }
  const r = await envoyerConvocation(id, { creePar: session.nom, base: await adresseDeLaRequete() });
  if (r.erreur) return erreur(r.erreur, r.status);
  return Response.json({ ok: true, ...r }, { status: r.envoyes ? 200 : 502 });
}
