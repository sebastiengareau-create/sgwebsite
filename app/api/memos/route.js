import { NextResponse } from "next/server";
import { sessionMemos, creerMemo } from "@/lib/memos";

// Nouveau mémo interne (Immobilier ou Copropriété, lib/memos.js)
export async function POST(request) {
  const corps = await request.json().catch(() => ({}));
  const session = await sessionMemos(corps.module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await creerMemo(corps.module, corps, session);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  return NextResponse.json({ id: r.memo.id });
}
