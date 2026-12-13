import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, ROLES_VALIDES, peutGererRoles, estNiveauMaxOuDev, niveauRole } from "@/lib/auth";

export async function PATCH(request) {
  const session = await obtenirSession();
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

  // Développeur, niveau 4 ou super-administrateur (lib/auth.js)
  if (!(await peutGererRoles(session))) return NextResponse.json({ erreur: "Seuls le niveau 4 et le super-administrateur peuvent modifier ceci." }, { status: 403 });

  const { role, nom } = await request.json();
  if (!ROLES_VALIDES.includes(role)) {
    return NextResponse.json({ erreur: "Rôle invalide." }, { status: 400 });
  }
  // Jamais un rôle plus élevé que le sien (ex. un gérant super-administrateur
  // ne renomme pas le niveau 4) — le niveau 4 et le développeur passent
  if (!estNiveauMaxOuDev(session) && niveauRole(role) > niveauRole(session.role)) {
    return NextResponse.json({ erreur: "Tu ne peux pas modifier un rôle d'un niveau supérieur au tien." }, { status: 403 });
  }
  if (!nom || !nom.trim()) {
    return NextResponse.json({ erreur: "Le nom ne peut pas être vide." }, { status: 400 });
  }

  await prisma.parametre.upsert({
    where: { cle: `nom_role_${role}` },
    update: { valeur: nom.trim() },
    create: { cle: `nom_role_${role}`, valeur: nom.trim() },
  });

  return NextResponse.json({ ok: true });
}
