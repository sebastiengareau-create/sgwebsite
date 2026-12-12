import { NextResponse } from "next/server";
import { reponseSante } from "@/lib/sante";

// Santé de l'installation, pour le parc des installations de kontrolshop
// (lib/sante.js) : en ligne et base de données pour tous ; version,
// migrations, sauvegarde, utilisateurs et modules avec le jeton JETON_SANTE
export async function GET(req) {
  const { corps, statut } = await reponseSante(req.headers.get("authorization"));
  return NextResponse.json(corps, { status: statut, headers: { "Cache-Control": "no-store" } });
}
