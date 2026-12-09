import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { carnetPdf } from "@/lib/carnetEntretien";

// Le carnet d'un bâtiment en PDF : ?batiment=<id> (vide : toute la copropriété)
export async function GET(req) {
  if (!(await sessionCopro())) return refus();
  const batimentId = new URL(req.url).searchParams.get("batiment") || null;
  const r = await carnetPdf(batimentId);
  if (!r) return erreur("Bâtiment introuvable.", 404);
  return new Response(r.pdf, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${r.nomFichier}"` } });
}
