import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { obtenirChecklistLot } from "@/lib/checklistLot";
import { posterPaie, moduleComptabiliteActif, verifierPeriodeModifiable } from "@/lib/comptabilite";

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "paie"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  // Comment tout le monde est payé (facultatif) : noté sur chaque paie
  // traitée ; une paie qui a déjà le sien le garde
  const { modePaiement = null } = (await request.json().catch(() => null)) || {};
  if (modePaiement && !["CHEQUE", "VIREMENT"].includes(modePaiement)) {
    return NextResponse.json({ erreur: "Mode de paiement invalide." }, { status: 400 });
  }

  const lot = await prisma.lotPaie.findUnique({
    where: { id: params.id },
    include: { paies: { include: { employe: true } } },
  });
  if (!lot) return NextResponse.json({ erreur: "Cette paie n'existe plus. Actualise la page." }, { status: 404 });
  if (lot.statut !== "BROUILLON") {
    return NextResponse.json({ erreur: "Cette paie est déjà traitée. Actualise la page." }, { status: 409 });
  }
  if (lot.paies.length === 0) {
    return NextResponse.json({ erreur: "Cette paie est vide : ajoute quelqu'un, ou supprime-la." }, { status: 400 });
  }

  const checklist = await obtenirChecklistLot(lot.paies);
  if (!checklist.peutComptabiliser) {
    return NextResponse.json(
      { erreur: "Il reste une paie à corriger avant de traiter.", blocages: checklist.blocages.filter((b) => !b.ok) },
      { status: 409 }
    );
  }

  // Une paie n'est « versée » que si son écriture comptable existe : on
  // vérifie d'abord que la période accepte l'écriture (rien n'est touché
  // sinon), puis, paie par paie, l'écriture AVANT le statut. Si une paie
  // échoue, le lot reste en brouillon et se relance : celles déjà versées
  // sont sautées, jamais comptabilisées deux fois.
  const comptabiliteActive = await moduleComptabiliteActif();
  const aTraiter = lot.paies.filter((p) => p.statut === "BROUILLON");
  if (comptabiliteActive) {
    try {
      for (const date of new Set(aTraiter.map((p) => (p.dateVersement || new Date()).toISOString()))) {
        await verifierPeriodeModifiable(new Date(date), { nouvellePiece: true });
      }
    } catch (e) {
      if (!e.message.startsWith("PERIODE_LOCK:")) throw e;
      return NextResponse.json(
        { erreur: "Paie non traitée : la date de versement tombe dans un mois fermé en comptabilité. Rouvre ce mois, ou recalcule la paie avec une autre date de versement." },
        { status: 423 }
      );
    }
  }

  const maintenant = new Date();
  const echecs = [];
  for (const paie of aTraiter) {
    try {
      // Écriture déjà là (statut resté en brouillon après une panne) : on ne la refait pas
      const dejaPostee = comptabiliteActive && (await prisma.ecritureComptable.findFirst({ where: { source: "PAIE", sourceId: paie.id }, select: { id: true } }));
      if (!dejaPostee) await posterPaie(paie, session.nom);
      // dateVersement reste celle choisie à la création du lot (voir
      // app/api/paie/lots/route.js) — ce n'est pas forcément la même date
      // que le moment du traitement
      await prisma.paie.update({ where: { id: paie.id }, data: { statut: "VERSEE", ...(modePaiement && !paie.modePaiement && { modePaiement }) } });
    } catch (e) {
      console.error("Erreur comptabilisation paie (lot) :", e);
      echecs.push(paie.employe.nom);
    }
  }
  if (echecs.length > 0) {
    return NextResponse.json(
      { erreur: `L'écriture comptable a échoué pour ${echecs.join(", ")} : ces paies restent à traiter, les autres sont versées. Traite la paie de nouveau pour terminer.` },
      { status: 500 }
    );
  }

  const lotFinal = await prisma.lotPaie.update({
    where: { id: lot.id },
    data: { statut: "COMPTABILISEE", comptabiliseLe: maintenant },
  });

  return NextResponse.json({ lot: lotFinal, avertissements: [] });
}
