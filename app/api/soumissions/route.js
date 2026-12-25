import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { lireVehiculeSoumission, adresseClientSoumission, tachesSoumissionPourPrisma } from "@/lib/soumissions";
import { prochainNumeroSoumission, creerAvecNumero } from "@/lib/numerotation";
import { rechercherSoumissions, soumissionsAccepteesDuMois } from "@/lib/tableauSoumissions";

// Accueil des Soumissions : contenu d'un dossier de mois passé, parmi les
// acceptées (?mois=YYYY-MM), ou recherche dans tout l'historique (?recherche=…)
export async function GET(request) {
  if (!(await aAccesSection(await obtenirSession(), "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const { searchParams } = new URL(request.url);
  const mois = searchParams.get("mois");
  const recherche = searchParams.get("recherche")?.trim();
  if (mois) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mois)) return NextResponse.json({ erreur: "Mois invalide." }, { status: 400 });
    return NextResponse.json({ acceptees: await soumissionsAccepteesDuMois(mois) });
  }
  if (recherche) return NextResponse.json(await rechercherSoumissions(recherche));
  return NextResponse.json({ erreur: "Préciser un mois ou une recherche." }, { status: 400 });
}

export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { clientId, clientNom, clientTelephone, vehiculeId, vehicule, taches, ...corps } = await request.json();

  if (!clientNom || !taches || taches.length === 0) {
    return NextResponse.json({ erreur: "Nom du client et au moins une tâche requis." }, { status: 400 });
  }

  const vehiculeSoumission = await lireVehiculeSoumission({ clientId, vehiculeId, vehicule });
  if (vehiculeSoumission.erreur) return NextResponse.json({ erreur: vehiculeSoumission.erreur }, { status: 400 });
  const tachesPrisma = await tachesSoumissionPourPrisma(taches);

  const soumission = await creerAvecNumero(prochainNumeroSoumission, (numero) => prisma.soumission.create({
    data: {
      numero,
      clientId: clientId || null,
      clientNom,
      clientTelephone: clientTelephone || null,
      ...adresseClientSoumission(clientId, corps),
      ...vehiculeSoumission.data,
      statut: "EN_ATTENTE",
      // Pièces de l'inventaire : liées seulement — le stock n'est touché
      // qu'au transfert en bon ou en facture
      taches: { create: tachesPrisma },
    },
  }));

  return NextResponse.json({ id: soumission.id, numero: soumission.numero });
}
