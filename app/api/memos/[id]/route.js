import { NextResponse } from "next/server";
import { sessionMemos, modifierMemo, supprimerMemo } from "@/lib/memos";

// Mémo interne toujours modifiable : texte, type, liens, rappel, épingle, fait
export async function PATCH(request, { params }) {
  const { id } = await params;
  const corps = await request.json().catch(() => ({}));
  const session = await sessionMemos(corps.module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await modifierMemo(corps.module, id, corps, session);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request, { params }) {
  const { id } = await params;
  const module = new URL(request.url).searchParams.get("module");
  const session = await sessionMemos(module);
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const r = await supprimerMemo(module, id, session);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: r.status || 400 });
  return NextResponse.json({ ok: true });
}
