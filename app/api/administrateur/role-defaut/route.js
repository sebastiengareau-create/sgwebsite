import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, peutGererRoles, estNiveauMaxOuDev, niveauRole } from "@/lib/auth";

// NIVEAU4 (et DEVELOPPEUR) gardent un accès total non configurable — voir
// aAccesSection dans lib/auth.js.
const ROLES_CONFIGURABLES = ["GERANT", "SECRETAIRE", "MECANICIEN"];

export async function PATCH(request) {
  const session = await obtenirSession();
  if (!session) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });

  // Développeur, niveau 4 ou super-administrateur (lib/auth.js)
  if (!(await peutGererRoles(session))) return NextResponse.json({ erreur: "Seuls le niveau 4 et le super-administrateur peuvent modifier ceci." }, { status: 403 });

  const { role, sections } = await request.json();
  if (!ROLES_CONFIGURABLES.includes(role)) {
    return NextResponse.json({ erreur: "Rôle invalide." }, { status: 400 });
  }

  // Jamais un rôle plus élevé que le sien (ex. un gérant super-administrateur
  // ne renomme pas le niveau 4) — le niveau 4 et le développeur passent
  if (!estNiveauMaxOuDev(session) && niveauRole(role) > niveauRole(session.role)) {
    return NextResponse.json({ erreur: "Tu ne peux pas modifier un rôle d'un niveau supérieur au tien." }, { status: 403 });
  }
  const valeur = Array.isArray(sections) ? sections.join(",") : "";
  await prisma.parametre.upsert({
    where: { cle: `role_defaut_${role}` },
    update: { valeur },
    create: { cle: `role_defaut_${role}`, valeur },
  });

  return NextResponse.json({ ok: true });
}
