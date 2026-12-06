import { sessionImmo, refus, erreur, reponseFichier } from "@/lib/immobilier";
import { bonCommandeReparation, envoyerBonCommandeReparation } from "@/lib/immobilierBons";

// Bon de commande (contrat) de la réparation, en PDF
export async function GET(request, props) {
  if (!(await sessionImmo())) return refus();
  const { id } = await props.params;
  const r = await bonCommandeReparation(id);
  if (!r) return erreur("Réparation introuvable.", 404);
  return reponseFichier({ nom: r.nomFichier, typeMime: "application/pdf", taille: r.pdf.length, donnees: r.pdf }, request);
}

// POST { a?, message? } : envoie le bon de commande à l'entrepreneur
export async function POST(request, props) {
  if (!(await sessionImmo())) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  try {
    const r = await envoyerBonCommandeReparation(id, { a: body.a, message: body.message });
    if (r.erreur) return erreur(r.erreur);
    return Response.json({ ok: true, ...r });
  } catch (e) {
    return erreur(`Envoi impossible : ${String(e.message || e).slice(0, 300)}`, 502);
  }
}
