import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { enregistrerEcriture } from "@/lib/comptabilite";
import { lireEcritureManuelle } from "@/lib/ecrituresCompta";

export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { erreur, ecriture: voulue } = lireEcritureManuelle(await request.json().catch(() => ({})));
  if (erreur) return NextResponse.json({ erreur }, { status: 400 });

  try {
    const ecriture = await enregistrerEcriture({ ...voulue, source: "MANUEL", creePar: session.nom });
    return NextResponse.json(ecriture);
  } catch (e) {
    if (e.message.startsWith("PERIODE_LOCK:")) {
      return NextResponse.json({ erreur: e.message.replace("PERIODE_LOCK:", "").split("\n")[0] }, { status: 423 });
    }
    return NextResponse.json({ erreur: e.message }, { status: 400 });
  }
}
