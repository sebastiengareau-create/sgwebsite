import { NextResponse } from "next/server";
import { sessionMemos, destinatairesDuLieu, envoyerGroupe } from "@/lib/memos";

// Envoi groupé (lib/memos.js) — GET : destinataires d'un immeuble ou d'un
// bâtiment (?module=IMMO&lieuId=…, sans lieuId : tous) ; POST : écrit à
// ceux choisis et le note dans le dossier de chacun
export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const module = params.get("module");
  const session = await sessionMemos(module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  return NextResponse.json({ destinataires: await destinatairesDuLieu(module, params.get("lieuId") || null) });
}

export async function POST(request) {
  const corps = await request.json().catch(() => ({}));
  const session = await sessionMemos(corps.module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await envoyerGroupe(corps.module, corps, session);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json(r);
}
