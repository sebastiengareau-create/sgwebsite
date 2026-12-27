import { NextResponse } from "next/server";
import { obtenirSession } from "@/lib/auth";
import { accesPaieActif } from "@/lib/accesPaie";
import { jourReel, periodeValide } from "@/lib/paieVisuel";
import { preparerPaie } from "@/lib/preparationPaie";

// Ce qui entrerait dans la paie d'une période (?debut=&fin=&versement=), par
// employé : relu quand on change les dates, avant de calculer
export async function GET(request) {
  if (!(await accesPaieActif(await obtenirSession()))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const p = new URL(request.url).searchParams, debut = p.get("debut"), fin = p.get("fin"), versement = p.get("versement");
  if (!periodeValide(debut, fin)) return NextResponse.json({ erreur: "Ces dates ne vont pas ensemble." }, { status: 400 });
  return NextResponse.json({ lignes: await preparerPaie({ debut, fin, versement: jourReel(versement) ? versement : fin }) });
}
