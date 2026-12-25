import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection, estNiveauMaxOuDev, niveauRole } from "@/lib/auth";
import { preparerPhoto } from "@/lib/photoEmploye";

// Photo d'un employé (lib/photoEmploye.js) : l'image, la choisir ou la
// remplacer, la retirer
const refuse = (erreur = "Accès refusé.") => NextResponse.json({ erreur }, { status: 403 });

export async function GET(request, props) {
  const params = await props.params;
  if (!(await aAccesSection(await obtenirSession(), "employes"))) return refuse();
  const photo = await prisma.photoEmploye.findUnique({ where: { employeId: params.id }, select: { donnees: true } });
  if (!photo) return NextResponse.json({ erreur: "Photo introuvable." }, { status: 404 });
  return new NextResponse(photo.donnees, { headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
}

// Même règle que sa fiche : jamais celle de quelqu'un d'un niveau plus haut
async function preparer(props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "employes"))) return { reponse: refuse() };
  const cible = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!cible) return { reponse: NextResponse.json({ erreur: "Employé introuvable." }, { status: 404 }) };
  if (niveauRole(cible.role) > niveauRole(session.role) && !estNiveauMaxOuDev(session)) return { reponse: refuse("Son niveau de sécurité est au-dessus du tien.") };
  return { id, session };
}

export async function POST(request, props) {
  const { reponse, id, session } = await preparer(props);
  if (reponse) return reponse;
  const { donnees, erreur } = await preparerPhoto((await request.formData().catch(() => null))?.get("fichier"));
  if (erreur) return NextResponse.json({ erreur }, { status: 400 });
  const valeurs = { donnees, ajoutePar: session.nom };
  const photo = await prisma.photoEmploye.upsert({
    where: { employeId: id }, create: { employeId: id, ...valeurs }, update: { ...valeurs, ajouteLe: new Date() }, select: { ajouteLe: true },
  });
  return NextResponse.json(photo);
}

export async function DELETE(request, props) {
  const { reponse, id } = await preparer(props);
  if (reponse) return reponse;
  await prisma.photoEmploye.deleteMany({ where: { employeId: id } });
  return NextResponse.json({ ok: true });
}
