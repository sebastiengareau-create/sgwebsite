import { NextResponse } from "next/server";
import { enregistrerReglagesPrelevement } from "@/lib/prelevements";
import { sessionModule } from "../../interac/acces";

// Prélèvement bancaire offert ou non au portail : { module: "COPRO" | "IMMO", actif }
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  if (!(await sessionModule(body.module))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await enregistrerReglagesPrelevement(body.module, body);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json(r);
}
