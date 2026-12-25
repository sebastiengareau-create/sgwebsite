import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { assurerLienSoumission } from "@/lib/approbationSoumission";

// Lien d'approbation en ligne d'une soumission (créé au besoin) — à copier
// pour l'envoyer au client par texto ou autrement. moyen ("texto" ou "lien") :
// le client l'a reçu ainsi — la soumission est envoyée, comme par courriel
export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  const lien = await assurerLienSoumission(params.id);
  if (!lien) return NextResponse.json({ erreur: "Soumission introuvable." }, { status: 404 });
  const { moyen } = await request.json().catch(() => ({}));
  if (moyen === "texto" || moyen === "lien") await prisma.soumission.update({ where: { id: params.id }, data: { envoyeeLe: new Date(), envoyeeA: moyen } });
  return NextResponse.json({ lien });
}
