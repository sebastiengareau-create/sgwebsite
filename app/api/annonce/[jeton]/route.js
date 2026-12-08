import { NextResponse } from "next/server";
import { recevoirDemande } from "@/lib/relocation";

// Page publique d'une annonce (/annonce/<jeton>) : demande d'un candidat
export async function POST(request, { params }) {
  const { jeton } = await params;
  const body = await request.json().catch(() => ({}));
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || request.headers.get("x-real-ip") || null;
  const r = await recevoirDemande(jeton, body, ip);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.statut || 400 });
  return NextResponse.json({ ok: true });
}
