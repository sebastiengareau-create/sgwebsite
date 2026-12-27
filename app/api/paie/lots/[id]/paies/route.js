import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { calculerPaiePourEmploye, champsCalculPaie } from "@/lib/paie";
import { primesFeuilles } from "@/lib/preparationPaie";

// Ajoute un employé à un lot déjà en brouillon (oublié à la création, ou pas
// encore traité au moment où le lot a été calculé).
export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const lot = await prisma.lotPaie.findUnique({ where: { id: params.id }, include: { paies: true } });
  if (!lot) return NextResponse.json({ erreur: "Cette paie n'existe plus. Actualise la page." }, { status: 404 });
  if (lot.statut !== "BROUILLON") {
    return NextResponse.json({ erreur: "Cette paie est déjà traitée : fais-lui une paie à part, pour les mêmes dates." }, { status: 409 });
  }

  const { employeId } = await request.json();
  if (!employeId) return NextResponse.json({ erreur: "Employé requis." }, { status: 400 });
  if (lot.paies.some((p) => p.employeId === employeId)) {
    return NextResponse.json({ erreur: "Cette personne est déjà dans cette paie." }, { status: 409 });
  }

  const resultat = await calculerPaiePourEmploye(employeId, {
    periodeDebut: lot.periodeDebut,
    periodeFin: lot.periodeFin,
    dateVersement: lot.dateVersementPrevue || lot.periodeFin,
    typePaie: lot.typePaie,
    // Sa prime de la feuille de temps, comme à la création de la paie
    boni: lot.typePaie === "VACANCES" ? undefined : (await primesFeuilles(lot.periodeDebut.toISOString().slice(0, 10), lot.periodeFin.toISOString().slice(0, 10)))[employeId],
    // Même traitement que les autres paies de vacances du lot
    vacancesForfaitaire: lot.paies.some((p) => p.vacancesForfaitaire),
  });
  if (resultat.erreur) return NextResponse.json({ erreur: resultat.erreur }, { status: 400 });

  const paie = await prisma.paie.create({
    data: {
      employeId,
      lotId: lot.id,
      periodeDebut: lot.periodeDebut,
      periodeFin: lot.periodeFin,
      dateVersement: lot.dateVersementPrevue || lot.periodeFin,
      ...champsCalculPaie(resultat),
      typePaie: lot.typePaie,
      statut: "BROUILLON",
    },
    include: { employe: true },
  });

  return NextResponse.json(paie);
}
