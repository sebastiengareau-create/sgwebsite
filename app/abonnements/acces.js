import { redirect } from "next/navigation";
import { obtenirSession } from "@/lib/auth";
import { peutGererAbonnements } from "@/lib/abonnements";

// Pages des abonnements : connecté, module actif et accès « Abonnements »
export async function exigerAccesAbo() {
  const session = await obtenirSession();
  if (!session) redirect("/login");
  if (!(await peutGererAbonnements(session))) redirect("/mecanicien");
  return session;
}

// Données Prisma → objets simples pour un composant client
export const simple = (x) => JSON.parse(JSON.stringify(x));
