import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { calculerPaiePourEmploye, champsCalculPaie } from "@/lib/paie";

// Ajuste une paie précise à l'intérieur d'un lot encore en brouillon —
// recalcule toujours côté serveur (jamais en confiance aveugle des chiffres
// soumis), à partir des nouvelles heures ou du nouveau montant de vacances.
export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const lot = await prisma.lotPaie.findUnique({ where: { id: params.id } });
  if (!lot) return NextResponse.json({ erreur: "Cette paie n'existe plus. Actualise la page." }, { status: 404 });
  if (lot.statut !== "BROUILLON") {
    return NextResponse.json({ erreur: "Cette paie est déjà traitée : utilise « Corriger ». Actualise la page." }, { status: 409 });
  }

  const paie = await prisma.paie.findUnique({ where: { id: params.paieId } });
  if (!paie || paie.lotId !== lot.id) return NextResponse.json({ erreur: "Cette personne n'est plus dans cette paie. Actualise la page." }, { status: 404 });
  // Traitement du lot interrompu en cours de route : cette paie-ci a déjà
  // son écriture comptable, elle ne se modifie plus (voir comptabiliser)
  if (paie.statut !== "BROUILLON") return NextResponse.json({ erreur: "Sa paie est déjà versée. Traite la paie de nouveau pour terminer les autres." }, { status: 409 });

  const { heuresManuelles, heuresSupManuelles, indemniteFeriesManuelle, montantVacances, vacancesForfaitaire, boni } = await request.json();

  const resultat = await calculerPaiePourEmploye(paie.employeId, {
    periodeDebut: lot.periodeDebut,
    periodeFin: lot.periodeFin,
    dateVersement: paie.dateVersement || lot.dateVersementPrevue || lot.periodeFin,
    typePaie: lot.typePaie,
    heuresManuelles,
    heuresSupManuelles,
    indemniteFeriesManuelle,
    montantVacances,
    // Non précisé : la paie garde son traitement actuel
    vacancesForfaitaire: vacancesForfaitaire === undefined ? paie.vacancesForfaitaire : vacancesForfaitaire === true,
    boni,
  });
  if (resultat.erreur) return NextResponse.json({ erreur: resultat.erreur }, { status: 400 });

  const misAJour = await prisma.paie.update({
    where: { id: paie.id },
    data: {
      ...champsCalculPaie(resultat),
    },
  });

  return NextResponse.json(misAJour);
}

// Retire un employé du lot (tant qu'il est en brouillon) — le reste du lot continue.
export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const lot = await prisma.lotPaie.findUnique({ where: { id: params.id } });
  if (!lot) return NextResponse.json({ erreur: "Cette paie n'existe plus. Actualise la page." }, { status: 404 });
  if (lot.statut !== "BROUILLON") {
    return NextResponse.json({ erreur: "Cette paie est déjà traitée. Actualise la page." }, { status: 409 });
  }

  const paie = await prisma.paie.findUnique({ where: { id: params.paieId } });
  if (!paie || paie.lotId !== lot.id) return NextResponse.json({ erreur: "Cette personne n'est plus dans cette paie. Actualise la page." }, { status: 404 });
  if (paie.statut !== "BROUILLON") return NextResponse.json({ erreur: "Sa paie est déjà versée : elle ne se retire plus." }, { status: 409 });

  await prisma.paie.delete({ where: { id: paie.id } });
  return NextResponse.json({ ok: true });
}
