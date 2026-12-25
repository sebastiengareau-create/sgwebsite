import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { dateHeureLocaleVersUTC } from "@/lib/temps";
import { verifierCreneau } from "@/lib/disponibilites";
import { employeAssignable } from "@/lib/rendezVousEmploye";
import { apercuDuRendezVous } from "@/lib/tableauCalendrier";

// Le détail d'un rendez-vous, pour l'aperçu à côté du calendrier
export async function GET(request, props) {
  const { id } = await props.params;
  if (!(await aAccesSection(await obtenirSession(), "calendrier"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const detail = await apercuDuRendezVous(id);
  return detail ? NextResponse.json(detail) : NextResponse.json({ erreur: "Rendez-vous introuvable." }, { status: 404 });
}

export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "calendrier"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const body = await request.json();
  const data = {};
  if (body.statut && ["CONFIRME", "ANNULE", "COMPLETE"].includes(body.statut)) data.statut = body.statut;
  if (body.date) data.date = dateHeureLocaleVersUTC(body.date);
  if (body.dureeMinutes) data.dureeMinutes = Number(body.dureeMinutes);
  if (body.motif) data.motif = body.motif;
  // Rappel fait au client : maintenant (true), à une date (déplacement annulé),
  // ou pas encore (null)
  if (body.rappele !== undefined) data.rappelLe = body.rappele ? new Date(body.rappele === true ? Date.now() : body.rappele) : null;
  // Employé assigné (sa colonne dans la vue « Jour ») : un employé actif, ou personne
  if (body.employeId !== undefined) {
    const id = await employeAssignable(body.employeId);
    if (id === false) return NextResponse.json({ erreur: "Employé introuvable." }, { status: 400 });
    data.employeId = id;
  }

  const actuel = await prisma.rendezVous.findUnique({ where: { id: params.id } });
  if (!actuel) return NextResponse.json({ erreur: "Rendez-vous introuvable." }, { status: 404 });
  if ((data.date || data.dureeMinutes) && !body.forcer) {
    const raison = await verifierCreneau(data.date || actuel.date, data.dureeMinutes || actuel.dureeMinutes, { ignorerRendezVousId: actuel.id });
    if (raison) return NextResponse.json({ erreur: raison, horsDisponibilite: true }, { status: 409 });
  }

  // Changé de date : le client est à rappeler
  if (data.date && +data.date !== +actuel.date && data.rappelLe === undefined) data.rappelLe = null;

  const rdv = await prisma.rendezVous.update({ where: { id: params.id }, data });
  // Rendez-vous déplacé : son bon (s'il n'est pas encore commencé) suit
  if (data.date && rdv.bonId) {
    await prisma.bonTravail.updateMany({ where: { id: rdv.bonId, statut: "EN_ATTENTE" }, data: { datePrevue: data.date } });
  }
  return NextResponse.json(rdv);
}

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "calendrier"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  await prisma.rendezVous.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
