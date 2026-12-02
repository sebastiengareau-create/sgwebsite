import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE, remettreLigneEnStock } from "@/lib/bons";
import { ajusterKitSurBon, coutMoyenApresRetour } from "@/lib/kits";
import { CLIENT } from "@/lib/client";
import { lireQte, arrondirQte, stockSuffit, formaterQte } from "@/lib/quantites";

export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  const { prix, qte } = await request.json();

  const ligne = await prisma.pieceUtilisee.findUnique({
    where: { id: params.pieceUtiliseeId },
    include: { probleme: { include: { bon: { include: { client: true } } } }, piece: { select: { fraction: true, estKit: true } } },
  });
  if (!ligne || ligne.probleme.bonId !== params.id) {
    return NextResponse.json({ erreur: "Ligne introuvable." }, { status: 404 });
  }

  // Retour de pièce (lib/retours.js) : prix et quantité suivent la vente
  // d'origine — le retirer et le refaire au besoin
  if (ligne.retourDeId) {
    return NextResponse.json({ erreur: "Un retour ne se modifie pas — retire-le (✕) et refais-le." }, { status: 409 });
  }

  const data = {};
  if (prix !== undefined) {
    const nouveauPrix = Number(prix);
    if (isNaN(nouveauPrix) || nouveauPrix < 0) return NextResponse.json({ erreur: "Prix invalide." }, { status: 400 });
    data.prix = nouveauPrix;
  }

  // Si la quantité change, ajuster l'inventaire en conséquence (la
  // différence est remise en stock ou déduite selon le sens du changement)
  if (qte !== undefined) {
    // Au dixième pour une pièce vendue en fraction (lib/quantites.js)
    const nouvelleQte = lireQte(qte, !!ligne.piece?.fraction && !ligne.kit);
    if (nouvelleQte === null) {
      return NextResponse.json({ erreur: ligne.piece?.fraction && !ligne.kit ? "Quantité invalide (au dixième près, au moins 0,1)." : "Quantité invalide (nombre entier, au moins 1)." }, { status: 400 });
    }
    const dejaRetourne = arrondirQte(-(await prisma.pieceUtilisee.aggregate({ where: { retourDeId: ligne.id }, _sum: { qte: true } }))._sum.qte || 0);
    if (nouvelleQte < dejaRetourne) {
      return NextResponse.json({ erreur: `${formaterQte(dejaRetourne)} de ces pièces ont déjà été retournées sur un autre bon.` }, { status: 409 });
    }
    // Kit : chacune de ses pièces sort du stock ou y revient
    if (ligne.kit) {
      try {
        await prisma.$transaction(async (tx) => {
          const { coutant, kit } = await ajusterKitSurBon(tx, ligne, nouvelleQte, {
            creePar: session.nom, note: `Correction — Bon #${ligne.probleme.bon.numero} — ${ligne.probleme.bon.client.nom} (kit)`,
          });
          await tx.pieceUtilisee.update({ where: { id: ligne.id }, data: { ...data, qte: nouvelleQte, coutant, kit } });
        });
      } catch (e) {
        if (e.message.startsWith("STOCK_KIT:")) {
          return NextResponse.json({ erreur: `Stock insuffisant pour cette quantité de kits : ${e.message.slice(10)}.` }, { status: 409 });
        }
        throw e;
      }
      return NextResponse.json(await prisma.pieceUtilisee.findUnique({ where: { id: ligne.id } }));
    }
    // Pièce B/O : pas encore sortie du stock — seule la quantité change
    const difference = ligne.bo ? 0 : arrondirQte(nouvelleQte - ligne.qte); // positif = en prendre plus au stock

    try {
      await prisma.$transaction(async (tx) => {
        if (difference !== 0) {
          const piece = await tx.piece.findUnique({ where: { id: ligne.pieceId } });
          if (difference > 0 && !stockSuffit(piece.qte, difference) && !CLIENT.stockNegatifBons) throw new Error("STOCK_INSUFFISANT");
          const nouvelleQtePiece = arrondirQte(piece.qte - difference);
          const coutLigne = ligne.coutant ?? piece.coutant;
          // Plus de pièces prises : elles sortent au coût moyen actuel, la ligne
          // garde un coût moyen pondéré. Pièces rendues : retour au coût figé.
          data.coutant = difference > 0
            ? (ligne.qte * coutLigne + difference * piece.coutant) / nouvelleQte
            : coutLigne;
          await tx.piece.update({
            where: { id: ligne.pieceId },
            data: {
              qte: nouvelleQtePiece,
              ...(difference < 0 && { coutant: coutMoyenApresRetour(piece, -difference, coutLigne) }),
              mouvements: {
                create: {
                  type: "VENTE", qte: -difference, solde: nouvelleQtePiece,
                  note: `Correction — Bon #${ligne.probleme.bon.numero} — ${ligne.probleme.bon.client.nom}`, creePar: session.nom,
                },
              },
            },
          });
        }
        await tx.pieceUtilisee.update({ where: { id: ligne.id }, data: { ...data, qte: nouvelleQte } });
      });
    } catch (e) {
      if (e.message === "STOCK_INSUFFISANT") {
        return NextResponse.json({ erreur: "Stock insuffisant pour cette nouvelle quantité." }, { status: 409 });
      }
      throw e;
    }
    const misAJour = await prisma.pieceUtilisee.findUnique({ where: { id: ligne.id } });
    return NextResponse.json(misAJour);
  }

  const misAJour = await prisma.pieceUtilisee.update({ where: { id: ligne.id }, data });
  return NextResponse.json(misAJour);
}

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }
  if (await bonEstVerrouille(params.id)) {
    return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
  }

  if (await prisma.pieceUtilisee.count({ where: { retourDeId: params.pieceUtiliseeId } })) {
    return NextResponse.json({ erreur: "Cette pièce a été retournée sur un autre bon — retire d'abord ce retour." }, { status: 409 });
  }

  await prisma.$transaction(async (tx) => {
    const ligne = await tx.pieceUtilisee.findUnique({
      where: { id: params.pieceUtiliseeId },
      include: { probleme: { include: { bon: { include: { client: true } } } } },
    });
    if (!ligne || ligne.probleme.bonId !== params.id) return; // pas la bonne ligne
    await remettreLigneEnStock(tx, ligne, { note: `Retrait — Bon #${ligne.probleme.bon.numero} — ${ligne.probleme.bon.client.nom}`, creePar: session.nom });
    await tx.pieceUtilisee.delete({ where: { id: ligne.id } });
  });

  return NextResponse.json({ ok: true });
}
