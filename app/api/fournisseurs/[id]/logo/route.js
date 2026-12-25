import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { preparerLogo } from "@/lib/logoFournisseur";

// Logo d'un fournisseur (lib/logoFournisseur.js) : l'image, la choisir ou la
// remplacer, la retirer
const refuse = () => NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

export async function GET(request, props) {
  const params = await props.params;
  if (!(await aAccesSection(await obtenirSession(), "fournisseurs"))) return refuse();
  const logo = await prisma.logoFournisseur.findUnique({ where: { fournisseurId: params.id }, select: { donnees: true } });
  if (!logo) return NextResponse.json({ erreur: "Logo introuvable." }, { status: 404 });
  return new NextResponse(logo.donnees, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "fournisseurs"))) return refuse();
  const { donnees, erreur } = await preparerLogo((await request.formData().catch(() => null))?.get("fichier"));
  if (erreur) return NextResponse.json({ erreur }, { status: 400 });
  if (!(await prisma.fournisseur.count({ where: { id: params.id } }))) return NextResponse.json({ erreur: "Fournisseur introuvable." }, { status: 404 });
  const valeurs = { donnees, ajoutePar: session.nom };
  const logo = await prisma.logoFournisseur.upsert({
    where: { fournisseurId: params.id }, create: { fournisseurId: params.id, ...valeurs }, update: { ...valeurs, ajouteLe: new Date() }, select: { ajouteLe: true },
  });
  return NextResponse.json(logo);
}

export async function DELETE(request, props) {
  const params = await props.params;
  if (!(await aAccesSection(await obtenirSession(), "fournisseurs"))) return refuse();
  await prisma.logoFournisseur.deleteMany({ where: { fournisseurId: params.id } });
  return NextResponse.json({ ok: true });
}
