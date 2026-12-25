import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { verifierPeriodeModifiable } from "@/lib/comptabilite";
import { jourCivil, creerDepenseDansTransaction, comptabiliserDepenseRecue } from "@/lib/depenses";
import { depensesPayeesDuMois, rechercherDepenses } from "@/lib/tableauDepenses";

// Comptes à payer : factures payées pendant un mois passé (?mois=YYYY-MM), ou
// recherche dans tout l'historique (?recherche=…, chez un seul fournisseur
// avec &fournisseur=<id> — qui suffit pour ses factures payées)
export async function GET(request) {
  if (!(await aAccesSection(await obtenirSession(), "fournisseurs"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const { searchParams } = new URL(request.url);
  const mois = searchParams.get("mois");
  const recherche = searchParams.get("recherche")?.trim() || "";
  const fournisseur = searchParams.get("fournisseur");
  if (mois) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mois)) return NextResponse.json({ erreur: "Mois invalide." }, { status: 400 });
    return NextResponse.json({ payees: await depensesPayeesDuMois(mois) });
  }
  if (recherche || fournisseur) return NextResponse.json(await rechercherDepenses(recherche, fournisseur));
  return NextResponse.json({ erreur: "Préciser un mois ou une recherche." }, { status: 400 });
}

export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { fournisseurId, description, lignes, tpsPayee, tvqPayee, dateFacture, dateEcheance } = await request.json();
  const lignesValides = (lignes || []).filter((l) => l.categorieDepenseId && Number(l.montant) > 0);
  if (!fournisseurId || !description || lignesValides.length === 0 || !dateFacture) {
    return NextResponse.json({ erreur: "Champs manquants." }, { status: 400 });
  }

  try {
    await verifierPeriodeModifiable(jourCivil(dateFacture), { nouvellePiece: true });
  } catch (e) {
    return NextResponse.json({ erreur: e.message.replace("PERIODE_LOCK:", "") }, { status: 423 });
  }

  const categories = await prisma.categorieDepense.findMany({
    where: { id: { in: lignesValides.map((l) => l.categorieDepenseId) } },
  });
  const categorieParId = Object.fromEntries(categories.map((c) => [c.id, c]));
  if (lignesValides.some((l) => !categorieParId[l.categorieDepenseId])) {
    return NextResponse.json({ erreur: "Poste de dépense introuvable." }, { status: 404 });
  }

  const depense = await prisma.$transaction((tx) =>
    creerDepenseDansTransaction(tx, { fournisseurId, description, lignes: lignesValides, tpsPayee, tvqPayee, dateFacture, dateEcheance }, session.nom)
  );
  await comptabiliserDepenseRecue(depense, session.nom);

  return NextResponse.json(depense);
}
