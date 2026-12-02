import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { alignerInventaireAuGL } from "@/lib/comptabilite";
import { CLIENT } from "@/lib/client";
import { arrondirQte } from "@/lib/quantites";

export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "inventaire"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { nom, numero, autresNumeros, codeBarre, qte, qteMin, qteMax, emplacement, fournisseurId, prix, coutant, categorie, photo, fraction } = await request.json();
  if (!nom || !numero || prix === undefined) {
    return NextResponse.json({ erreur: "Champs manquants." }, { status: 400 });
  }

  const existante = await prisma.piece.findUnique({ where: { numero } });
  if (existante) {
    return NextResponse.json({ erreur: "Ce numéro de pièce existe déjà." }, { status: 409 });
  }
  // Le numéro est peut-être celui d'une pièce existante chez un fournisseur :
  // c'est alors la même pièce, pas une nouvelle fiche.
  const chezFournisseur = await prisma.pieceFournisseur.findFirst({
    where: { numeroFournisseur: { equals: numero.trim(), mode: "insensitive" } },
    include: { piece: true, fournisseur: true },
  });
  if (chezFournisseur) {
    return NextResponse.json(
      { erreur: `« ${numero} » est déjà le numéro de « ${chezFournisseur.piece.nom} » (${chezFournisseur.piece.numero}) chez ${chezFournisseur.fournisseur.nom}. Utilise cette fiche plutôt que d'en créer une nouvelle.` },
      { status: 409 }
    );
  }
  const code = String(codeBarre || "").replace(/\s+/g, "") || null;
  if (code && (await prisma.piece.findUnique({ where: { codeBarre: code } }))) {
    return NextResponse.json({ erreur: "Ce code-barres est déjà associé à une autre pièce." }, { status: 409 });
  }

  // Autres numéros (UGS), comme à la modification de la fiche
  const autres = String(autresNumeros || "").split(/[,;\n]+/).map((n) => n.trim())
    .filter((n, i, t) => n && t.findIndex((x) => x.toLowerCase() === n.toLowerCase()) === i);
  // Stock de départ : au dixième pour une pièce vendue en fraction, sinon entier
  const qteSaisie = Number(String(qte ?? "").replace(",", ".")) || 0;
  const qteInitiale = fraction ? arrondirQte(qteSaisie) : Math.trunc(qteSaisie);
  // Photo de référence prise dans le formulaire (réglage photoPiece,
  // lib/photoPiece.js) : créée avec la pièce
  const avecPhoto = CLIENT.photoPiece && /^data:image\/[a-z+]+;base64,/.test(photo || "");
  const piece = await prisma.piece.create({
    data: {
      nom,
      numero,
      autresNumeros: autres,
      codeBarre: code,
      qte: qteInitiale,
      qteMin: Number(qteMin) || 0,
      qteMax: qteMax !== undefined && qteMax !== "" ? Number(qteMax) : null,
      emplacement: emplacement || null,
      fournisseurId: fournisseurId || null,
      prix: Number(prix),
      coutant: Number(coutant) || 0,
      categorie: categorie || "PIECE",
      fraction: Boolean(fraction),
      ...(qteInitiale !== 0 && {
        mouvements: {
          create: { type: "AJUSTEMENT", qte: qteInitiale, solde: qteInitiale, note: "Stock de départ", creePar: session.nom },
        },
      }),
      ...(avecPhoto && { photo: { create: { url: photo, employeId: session.id } } }),
    },
  });

  // La pièce est déjà créée à ce stade — un échec comptable (ex. période
  // fermée) ne doit pas l'annuler, il est seulement signalé.
  let avertissementComptable = null;
  try {
    await alignerInventaireAuGL(session.nom, `Nouvelle pièce ${piece.numero}`);
  } catch (e) {
    avertissementComptable = e.message.replace(/^PERIODE_LOCK:/, "");
  }
  return NextResponse.json({ ...piece, avertissementComptable });
}
