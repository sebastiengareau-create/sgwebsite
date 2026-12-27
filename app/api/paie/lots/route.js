import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prochainNumeroLotPaie, creerAvecNumero } from "@/lib/numerotation";
import { calculerPaiePourEmploye, champsCalculPaie } from "@/lib/paie";
import { primesFeuilles } from "@/lib/preparationPaie";

// Ces dates sont des journées civiles (Québec), pas des instants précis — on
// les ancre à midi UTC pour qu'elles retombent sur le même jour peu importe
// le fuseau horaire de lecture (le serveur tourne en UTC, l'affichage en
// heure du Québec est en retard, sinon minuit UTC recule d'un jour une fois
// affiché à Montréal).
function jourCivil(dateStr) {
  return new Date(`${dateStr.slice(0, 10)}T12:00:00Z`);
}

export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { typePaie, periodeDebut, periodeFin, dateVersement, employeIds, vacancesForfaitaire } = await request.json();
  if (!periodeDebut || !periodeFin || !Array.isArray(employeIds) || employeIds.length === 0) {
    return NextResponse.json({ erreur: "Période et au moins un employé sont requis." }, { status: 400 });
  }
  const dateVersementFinale = jourCivil(dateVersement || periodeFin);

  const typePaieFinal = typePaie === "VACANCES" ? "VACANCES" : "REGULIERE";

  // Primes inscrites aux feuilles de temps de la période (module Pointage de quart)
  const primes = typePaieFinal === "REGULIERE" ? await primesFeuilles(periodeDebut.slice(0, 10), periodeFin.slice(0, 10)) : {};
  const resultats = [];
  for (const employeId of employeIds) {
    const resultat = await calculerPaiePourEmploye(employeId, { boni: primes[employeId], periodeDebut, periodeFin, dateVersement: dateVersementFinale, typePaie: typePaieFinal, vacancesForfaitaire: vacancesForfaitaire === true });
    if (resultat.erreur) {
      return NextResponse.json({ erreur: resultat.erreur === "Employé introuvable." ? `${resultat.erreur} (employé ${employeId})` : resultat.erreur }, { status: 400 });
    }
    resultats.push({ employeId, ...resultat });
  }

  const lot = await creerAvecNumero(prochainNumeroLotPaie, (numero) => prisma.lotPaie.create({
    data: {
      numero,
      periodeDebut: jourCivil(periodeDebut),
      periodeFin: jourCivil(periodeFin),
      dateVersementPrevue: dateVersementFinale,
      typePaie: typePaieFinal,
      creePar: session.nom,
      paies: {
        create: resultats.map((r) => ({
          employeId: r.employeId,
          periodeDebut: jourCivil(periodeDebut),
          periodeFin: jourCivil(periodeFin),
          dateVersement: dateVersementFinale,
          ...champsCalculPaie(r),
          typePaie: typePaieFinal,
          statut: "BROUILLON",
        })),
      },
    },
  }));

  return NextResponse.json({ id: lot.id, numero: lot.numero });
}
