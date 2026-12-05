import { NextResponse } from "next/server";
import { obtenirSession } from "@/lib/auth";
import { listerCles, optionsCreation, enregistrerCle, renommerCle, supprimerCle, COOKIE_DEFI } from "@/lib/clesAcces";
import { OPTIONS_TEMOIN } from "@/lib/sessionConnexion";

// Clés d'accès de la personne connectée (lib/clesAcces.js)
async function session() {
  const s = await obtenirSession();
  return s && s.role !== "DEVELOPPEUR" ? s : null;
}
const refus = () => NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

export async function GET() {
  const s = await session();
  if (!s) return refus();
  return NextResponse.json({ cles: await listerCles(s.id) });
}

// { etape: "options" } → options à passer à l'appareil ;
// { etape: "enregistrer", reponse, nom } → la clé créée
export async function POST(request) {
  const s = await session();
  if (!s) return refus();
  const corps = await request.json().catch(() => ({}));
  if (corps.etape === "options") {
    const r = await optionsCreation(s, request);
    if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
    const reponse = NextResponse.json({ options: r.options });
    reponse.cookies.set(COOKIE_DEFI, r.defi, { ...OPTIONS_TEMOIN, maxAge: 5 * 60 });
    return reponse;
  }
  const r = await enregistrerCle(s, request, { reponse: corps.reponse, nom: corps.nom }, request.cookies.get(COOKIE_DEFI)?.value);
  if (r.erreur) return NextResponse.json({ erreur: r.erreur }, { status: 400 });
  const reponse = NextResponse.json(r);
  reponse.cookies.delete(COOKIE_DEFI);
  return reponse;
}

export async function PATCH(request) {
  const s = await session();
  if (!s) return refus();
  const { id, nom } = await request.json().catch(() => ({}));
  const r = await renommerCle(s.id, String(id || ""), nom);
  return r.erreur ? NextResponse.json({ erreur: r.erreur }, { status: 400 }) : NextResponse.json({ ok: true });
}

export async function DELETE(request) {
  const s = await session();
  if (!s) return refus();
  const r = await supprimerCle(s.id, new URL(request.url).searchParams.get("id") || "");
  return r.erreur ? NextResponse.json({ erreur: r.erreur }, { status: 404 }) : NextResponse.json({ ok: true });
}
