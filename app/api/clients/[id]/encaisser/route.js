import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { repartirPaiements } from "@/lib/clientsVisuel";
import { enregistrerPaiements, soldeFacture } from "@/lib/paiementsFactures";
import { erreurPourReponse } from "@/lib/transactionsBancaires";

// Encaisse un paiement pour une ou plusieurs factures d'un client (aperçu de
// l'accueil des Clients) — corps : { factureIds, paiements: [{ montant,
// modePaiement, compteTresorerieId, reference }] }. Il couvre la plus ancienne
// d'abord ; chaque facture garde son propre paiement (lib/paiementsFactures.js)
// et ce qui dépasse le total va au crédit du client.
export async function POST(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

  const { factureIds, paiements } = await request.json().catch(() => ({}));
  const ids = [...new Set(Array.isArray(factureIds) ? factureIds.filter((x) => typeof x === "string") : [])];
  if (!ids.length) return NextResponse.json({ erreur: "Choisis au moins une facture." }, { status: 400 });
  if (!Array.isArray(paiements) || !paiements.some((p) => Number(p?.montant) > 0)) return NextResponse.json({ erreur: "Entre le montant reçu." }, { status: 400 });
  const factures = await prisma.facture.findMany({ where: { id: { in: ids }, bon: { clientId: id } }, orderBy: { dateEmission: "asc" } });
  if (factures.length !== ids.length || factures.some((f) => !(soldeFacture(f) > 0))) {
    return NextResponse.json({ erreur: "Une des factures n'est plus à payer : rafraîchis la page." }, { status: 409 });
  }

  const parts = repartirPaiements(factures.map((f) => ({ id: f.id, solde: soldeFacture(f) })), paiements);
  let avertissementComptable = null, payees = 0, credit = 0;
  for (const [i, part] of parts.entries()) {
    try {
      const r = await enregistrerPaiements(part.id, part.paiements, { creePar: session.nom, excedentEnCredit: true });
      avertissementComptable = r.avertissementComptable || avertissementComptable;
      if (r.facture.statut === "PAYEE") payees += 1;
      credit += r.credits.reduce((s, c) => s + c.montant, 0);
    } catch (e) {
      const { erreur, status } = erreurPourReponse(e);
      return NextResponse.json({ erreur: i ? `${i} facture${i > 1 ? "s" : ""} encaissée${i > 1 ? "s" : ""}, mais pas la suivante : ${erreur}` : erreur, commence: i > 0 }, { status });
    }
  }
  return NextResponse.json({ payees, credit, avertissementComptable });
}
