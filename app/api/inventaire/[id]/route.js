import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { alignerInventaireAuGL } from "@/lib/comptabilite";
import { arrondirQte, formaterQte } from "@/lib/quantites";
import { apercuPiece } from "@/lib/tableauInventaire";

// Aperçu d'une pièce dans l'Inventaire
export async function GET(request, props) {
  const { id } = await props.params;
  if (!(await aAccesSection(await obtenirSession(), "inventaire"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const piece = await apercuPiece(id);
  return piece ? NextResponse.json(piece) : NextResponse.json({ erreur: "Pièce introuvable." }, { status: 404 });
}

export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const body = await request.json();
  const data = {};
  if (body.nom !== undefined) data.nom = body.nom;
  if (body.numero !== undefined) data.numero = body.numero;
  if (body.codeBarre !== undefined) data.codeBarre = String(body.codeBarre || "").replace(/\s+/g, "") || null;
  if (body.autresNumeros !== undefined) {
    // Liste ou texte séparé par des virgules ; sans vides ni doublons.
    const liste = Array.isArray(body.autresNumeros) ? body.autresNumeros : String(body.autresNumeros || "").split(/[,;\n]+/);
    data.autresNumeros = liste.map((n) => String(n).trim()).filter((n, i, t) => n && t.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i);
  }
  if (body.qte !== undefined) data.qte = Number(String(body.qte).replace(",", "."));
  if (body.fraction !== undefined) data.fraction = Boolean(body.fraction);
  if (body.qteMin !== undefined) data.qteMin = Number(body.qteMin);
  if (body.qteMax !== undefined) data.qteMax = body.qteMax === "" || body.qteMax === null ? null : Number(body.qteMax);
  if (body.emplacement !== undefined) data.emplacement = body.emplacement || null;
  if (body.fournisseurId !== undefined) data.fournisseurId = body.fournisseurId || null;
  if (body.prix !== undefined) data.prix = Number(body.prix);
  if (body.coutant !== undefined) data.coutant = Number(body.coutant);
  if (body.categorie !== undefined) data.categorie = body.categorie;
  if (body.actif !== undefined) data.actif = Boolean(body.actif);

  // Champs suivis dans l'onglet Historique de la fiche (valeur avant/après) —
  // la quantité n'en fait pas partie, elle a son propre journal (Mouvements).
  const CHAMPS_SUIVIS = {
    nom: "Description", numero: "Numéro", codeBarre: "Code-barres fabricant", prix: "Prix de vente", coutant: "Coût moyen",
    qteMin: "Seuil minimum", qteMax: "Seuil maximum", emplacement: "Emplacement",
    fournisseurId: "Fournisseur habituel", categorie: "Catégorie", actif: "Statut", fraction: "Vente",
  };
  const libelleStatut = (v) => (v ? "Active" : "Désactivée");
  const libelleFraction = (v) => (v ? "En fraction (au dixième)" : "À l'unité");

  try {
    const avant = await prisma.piece.findUnique({ where: { id: params.id } });
    if (!avant) return NextResponse.json({ erreur: "Pièce introuvable." }, { status: 404 });
    // Un kit n'a pas de stock à lui (lib/kits.js) et se vend à l'unité
    if (avant.estKit) {
      delete data.qte;
      delete data.fraction;
    }
    // Stock : au dixième pour une pièce vendue en fraction, sinon entier
    // (lib/quantites.js)
    const fraction = data.fraction ?? avant.fraction;
    if (data.qte !== undefined) {
      if (!Number.isFinite(data.qte)) return NextResponse.json({ erreur: "Stock invalide." }, { status: 400 });
      const arrondie = arrondirQte(data.qte);
      if (fraction ? Math.abs(arrondie - data.qte) > 1e-9 : !Number.isInteger(data.qte)) {
        return NextResponse.json({ erreur: fraction ? "Stock invalide (au dixième près)." : "Stock invalide : cette pièce se vend à l'unité (nombre entier). Coche « Se vend en fraction » pour un stock comme 11,5." }, { status: 400 });
      }
      data.qte = arrondie;
    }
    if (!fraction && !Number.isInteger(arrondirQte(data.qte ?? avant.qte))) {
      return NextResponse.json({ erreur: `Le stock est de ${formaterQte(data.qte ?? avant.qte)} — corrige-le à un nombre entier pour vendre cette pièce à l'unité.` }, { status: 409 });
    }

    // Le fournisseur est une clé étrangère — on affiche son nom dans
    // l'historique plutôt que son id, qui ne dirait rien à personne.
    let nomsFournisseurs = {};
    if (data.fournisseurId !== undefined && data.fournisseurId !== avant.fournisseurId) {
      const ids = [avant.fournisseurId, data.fournisseurId].filter(Boolean);
      if (ids.length > 0) {
        const trouves = await prisma.fournisseur.findMany({ where: { id: { in: ids } } });
        nomsFournisseurs = Object.fromEntries(trouves.map((f) => [f.id, f.nom]));
      }
    }

    const evenementsHistorique = Object.entries(CHAMPS_SUIVIS)
      .filter(([champ]) => data[champ] !== undefined && data[champ] !== avant[champ])
      .map(([champ, label]) => ({
        champ: label,
        ancienneValeur: champ === "fournisseurId"
          ? (avant[champ] != null ? nomsFournisseurs[avant[champ]] || avant[champ] : null)
          : champ === "actif" ? libelleStatut(avant.actif)
          : champ === "fraction" ? libelleFraction(avant.fraction)
          : (avant[champ] != null ? String(avant[champ]) : null),
        nouvelleValeur: champ === "fournisseurId"
          ? (data[champ] != null ? nomsFournisseurs[data[champ]] || data[champ] : null)
          : champ === "actif" ? libelleStatut(data.actif)
          : champ === "fraction" ? libelleFraction(data.fraction)
          : (data[champ] != null ? String(data[champ]) : null),
        modifiePar: session.nom,
      }));
    // Liste : comparée par son contenu plutôt que par référence.
    if (data.autresNumeros !== undefined && data.autresNumeros.join(", ") !== avant.autresNumeros.join(", ")) {
      evenementsHistorique.push({
        champ: "Autres numéros",
        ancienneValeur: avant.autresNumeros.join(", ") || null,
        nouvelleValeur: data.autresNumeros.join(", ") || null,
        modifiePar: session.nom,
      });
    }

    const differenceQte = data.qte !== undefined ? arrondirQte(data.qte - avant.qte) : 0;

    const piece = await prisma.$transaction(async (tx) => {
      const misAJour = await tx.piece.update({
        where: { id: params.id },
        data: {
          ...data,
          ...(evenementsHistorique.length > 0 && { historique: { create: evenementsHistorique } }),
          ...(differenceQte !== 0 && {
            mouvements: {
              create: { type: "AJUSTEMENT", qte: differenceQte, solde: data.qte, note: "Ajustement manuel du stock", creePar: session.nom },
            },
          }),
        },
      });
      return misAJour;
    });

    // La mise à jour est déjà enregistrée — un échec comptable (ex. période
    // fermée) ne l'annule pas, il est seulement signalé.
    let avertissementComptable = null;
    if (differenceQte !== 0 || (data.coutant !== undefined && data.coutant !== avant.coutant)) {
      try {
        await alignerInventaireAuGL(session.nom, `Modification de la pièce ${piece.numero}`);
      } catch (e) {
        avertissementComptable = e.message.replace(/^PERIODE_LOCK:/, "");
      }
    }
    return NextResponse.json({ ...piece, avertissementComptable });
  } catch (e) {
    if (e.code === "P2002") {
      const surCodeBarre = String(e.meta?.target || "").includes("codeBarre");
      return NextResponse.json({ erreur: surCodeBarre ? "Ce code-barres est déjà associé à une autre pièce." : "Ce numéro de pièce existe déjà." }, { status: 409 });
    }
    return NextResponse.json({ erreur: "Erreur lors de la mise à jour." }, { status: 500 });
  }
}

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const utilisee = await prisma.pieceUtilisee.count({ where: { pieceId: params.id } });
  if (utilisee > 0) {
    return NextResponse.json(
      { erreur: "Cette pièce a déjà été utilisée sur un ou des bons de travail — elle ne peut pas être supprimée (l'historique de facturation serait perdu). Tu peux la désactiver à la place." },
      { status: 409 }
    );
  }

  const kits = await prisma.composantKit.findMany({ where: { pieceId: params.id }, select: { kit: { select: { nom: true } } } });
  if (kits.length > 0) {
    return NextResponse.json(
      { erreur: `Cette pièce fait partie ${kits.length > 1 ? "des kits" : "du kit"} ${kits.map((k) => `« ${k.kit.nom} »`).join(", ")} — retire-la du kit d'abord, ou désactive-la.` },
      { status: 409 }
    );
  }

  // Pièce hors inventaire rapportée par un client et mise sur cette fiche (lib/retours.js)
  if (await prisma.probleme.count({ where: { retourPieceId: params.id } })) {
    return NextResponse.json(
      { erreur: "Cette fiche a reçu une pièce rapportée par un client (retour) — elle ne peut pas être supprimée. Tu peux la désactiver à la place." },
      { status: 409 }
    );
  }

  const commandee = await prisma.ligneCommandeFournisseur.count({ where: { pieceId: params.id } });
  if (commandee > 0) {
    return NextResponse.json(
      { erreur: "Cette pièce figure sur une ou des commandes de pièces — elle ne peut pas être supprimée. Tu peux la désactiver à la place." },
      { status: 409 }
    );
  }

  const piece = await prisma.piece.delete({ where: { id: params.id } });

  let avertissementComptable = null;
  try {
    await alignerInventaireAuGL(session.nom, `Suppression de la pièce ${piece.numero}`);
  } catch (e) {
    avertissementComptable = e.message.replace(/^PERIODE_LOCK:/, "");
  }
  return NextResponse.json({ ok: true, avertissementComptable });
}
