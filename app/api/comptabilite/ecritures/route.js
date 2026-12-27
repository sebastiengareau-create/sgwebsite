import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { chargerEcritures } from "@/lib/ecrituresCompta";

const DERNIERES = 12; // d'un compte

// ?mois=AAAA-MM : les écritures du mois ; ?compte=<id> : les dernières d'un
// compte (voir lib/ecrituresCompta.js)
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const params = new URL(request.url).searchParams, mois = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(params.get("mois") || ""), compteId = params.get("compte");
  if (!mois && !compteId) return NextResponse.json({ erreur: "Mois ou compte requis." }, { status: 400 });
  return NextResponse.json({ ecritures: await chargerEcritures(session, mois ? { mois: { annee: Number(mois[1]), mois: Number(mois[2]) } } : { compteId, limite: DERNIERES }) });
}

export async function DELETE() {
  const session = await obtenirSession();
  // Réservé au développeur — pensé pour vider une période de test, jamais
  // un usage de gérant en production réelle.
  if (session?.role !== "DEVELOPPEUR") {
    return NextResponse.json({ erreur: "Seul le développeur peut tout réinitialiser." }, { status: 403 });
  }

  const periodeProtegee = await prisma.periodeComptable.findFirst({ where: { statut: { not: "OUVERTE" } } });
  if (periodeProtegee) {
    return NextResponse.json(
      { erreur: "Au moins une période est verrouillée ou fermée — impossible de tout réinitialiser tant qu'elle n'est pas rouverte." },
      { status: 423 }
    );
  }

  // Supprime toutes les écritures (les lignes suivent en cascade) — les
  // comptes du plan comptable restent en place, seulement leur historique
  // est vidé. Pensé pour la période de test.
  const { count } = await prisma.ecritureComptable.deleteMany();
  return NextResponse.json({ ok: true, count });
}
