// Employé assigné à un rendez-vous du calendrier (vue « Jour », une colonne par mécanicien) :
// l'identifiant d'un employé actif, null pour personne, false s'il n'existe
// pas ou n'est plus actif.
import { prisma } from "@/lib/prisma";

export async function employeAssignable(employeId) {
  if (employeId === null || employeId === undefined || employeId === "") return null;
  const employe = await prisma.user.findFirst({ where: { id: String(employeId), actif: true }, select: { id: true } });
  return employe ? employe.id : false;
}
