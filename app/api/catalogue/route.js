import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { CLIENT } from "@/lib/client";
import { prixVenteArticle, filtreRecherche } from "@/lib/catalogueFournisseur";

// Recherche dans les listes de prix de tous les fournisseurs (pièces hors
// inventaire d'un bon) : ?q=<numéro ou mots> → articles avec leur
// fournisseur et le prix de vente proposé (PDSF, sinon marge du profil)
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const q = String(new URL(request.url).searchParams.get("q") || "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ articles: [] });
  const articles = await prisma.articleCatalogue.findMany({
    where: filtreRecherche(q),
    include: { fournisseur: { select: { id: true, nom: true } } },
    orderBy: [{ numero: "asc" }],
    take: 20,
  });
  return NextResponse.json({ articles: articles.map((a) => ({ ...a, prixVente: prixVenteArticle(a, CLIENT.margePrixVente) })) });
}
