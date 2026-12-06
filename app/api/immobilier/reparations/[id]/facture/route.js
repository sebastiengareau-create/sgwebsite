import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { inscrireFactureReparation } from "@/lib/immobilierBons";

// POST { fournisseurId, numeroFacture, dateFacture, montant, poste, payee,
// modePaiement } : facture de l'entrepreneur, aux comptes à payer quand
// l'Immobilier est relié à la comptabilité (lib/immobilierBons.js)
export async function POST(request, props) {
  const session = await sessionImmo();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  const r = await inscrireFactureReparation(id, body, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status || 400);
  return Response.json(r);
}
