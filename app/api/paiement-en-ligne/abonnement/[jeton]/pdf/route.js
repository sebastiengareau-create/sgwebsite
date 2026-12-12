import { obtenirInfosEntreprise } from "@/lib/config";
import { lireReglagesAbo } from "@/lib/abonnements";
import { factureAboParJeton } from "@/lib/paiementEnLigne";
import { pdfFactureAbonnement } from "@/lib/pdfAbonnements";
import { etatPrelevementDeFacture } from "@/lib/prelevements";

// PDF d'une facture des Abonnements, pour sa page publique de paiement
// (/payer-facture/<jeton>) : permis seulement avec le lien secret
export async function GET(request, props) {
  const { jeton } = await props.params;
  const f = await factureAboParJeton(jeton);
  if (!f || f.statut === "ANNULEE") return Response.json({ erreur: "Ce lien n'est plus valide." }, { status: 404 });
  const pdf = await pdfFactureAbonnement(f, await obtenirInfosEntreprise(), await lireReglagesAbo(), { prelevement: await etatPrelevementDeFacture(f) });
  return new Response(pdf, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="facture-${f.numero}.pdf"`, "Cache-Control": "private, no-store" } });
}
