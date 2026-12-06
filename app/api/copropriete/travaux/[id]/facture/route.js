import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { inscrireFactureTravail } from "@/lib/coproprieteDocuments";

// POST { numeroFacture, dateFacture, montant, poste, payee, modePaiement } :
// facture du fournisseur du bon, aux comptes à payer quand la Copropriété
// est reliée à la comptabilité (lib/coproprieteDocuments.js)
export async function POST(request, props) {
  const session = await sessionCopro();
  if (!session) return refus();
  const { id } = await props.params;
  const body = await request.json().catch(() => ({}));
  const r = await inscrireFactureTravail(id, body, session.nom);
  if (r.erreur) return erreur(r.erreur, r.status || 400);
  return Response.json(r);
}
