import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { assurerLienPaiement, paiementEnLigneActif } from "@/lib/paiementEnLigne";

// Lien de paiement en ligne d'une facture (créé au besoin), pour l'envoyer
// au client par texto, le copier ou l'afficher en code QR au comptoir
// (qr : le code en SVG)
export async function POST(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  if (!(await paiementEnLigneActif())) return NextResponse.json({ erreur: "Le paiement en ligne n'est pas activé." }, { status: 409 });
  const lien = await assurerLienPaiement(id);
  if (!lien) return NextResponse.json({ erreur: "Facture introuvable." }, { status: 404 });
  const qr = await QRCode.toString(lien, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
  return NextResponse.json({ lien, qr });
}

// Où en est le paiement de la facture : le code QR au comptoir le suit pour
// annoncer « Paiement reçu » dès que Stripe l'a inscrit
export async function GET(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const f = await prisma.facture.findUnique({ where: { id }, select: { statut: true, totalAvecTaxes: true, montantPaye: true } });
  if (!f) return NextResponse.json({ erreur: "Facture introuvable." }, { status: 404 });
  const montantPaye = Math.round((f.montantPaye || 0) * 100) / 100;
  const solde = Math.max(0, Math.round((f.totalAvecTaxes - montantPaye) * 100) / 100);
  return NextResponse.json({ statut: f.statut, montantPaye, solde }, { headers: { "Cache-Control": "no-store" } });
}
