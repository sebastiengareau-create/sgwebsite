import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { accesTextos } from "@/lib/textosAuto";
import { numeroE164, numeroLisible } from "@/lib/textos";
import { correspondRecherche, motsRecherche } from "@/lib/recherche";

// À qui écrire un nouveau texto (page Textos) : ?q=… → les clients qui ont un
// numéro où texter, huit au plus
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await accesTextos(session))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const mots = motsRecherche((new URL(request.url).searchParams.get("q") || "").slice(0, 80));
  if (!mots.length) return NextResponse.json({ clients: [] });
  const clients = await prisma.client.findMany({ where: { telephone: { not: null } }, select: { id: true, nom: true, telephone: true }, orderBy: { nom: "asc" } });
  return NextResponse.json({
    clients: clients.filter((c) => numeroE164(c.telephone) && correspondRecherche(mots, c.nom, c.telephone)).slice(0, 8)
      .map((c) => ({ id: c.id, nom: c.nom, telephone: numeroLisible(numeroE164(c.telephone)) })),
  });
}
