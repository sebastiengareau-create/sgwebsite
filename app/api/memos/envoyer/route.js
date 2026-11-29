import { NextResponse } from "next/server";
import { sessionMemos, envoyerEtNoter } from "@/lib/memos";

// Appeler, Texto, Courriel depuis un mémo ou une fiche : envoyé (ou ouvert
// dans le téléphone) et noté dans le fil des mémos (lib/memos.js)
export async function POST(request) {
  const corps = await request.json().catch(() => ({}));
  const session = await sessionMemos(corps.module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await envoyerEtNoter(corps.module, corps, session);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json({ id: r.memo.id, envoi: r.envoi });
}
