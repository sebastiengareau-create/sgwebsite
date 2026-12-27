import { prisma } from "./prisma";
import { aAccesSection } from "./auth";

export async function paieActive() {
  return (await prisma.parametre.findUnique({ where: { cle: "module_paie" } }))?.valeur === "actif";
}
// Section Paie accessible et module Paie actif
export async function accesPaieActif(session) {
  return (await aAccesSection(session, "paie")) && (await paieActive());
}

// ?annee=AAAA valide, ou null
export function anneeDemandee(request) {
  const annee = Number(new URL(request.url).searchParams.get("annee"));
  return Number.isInteger(annee) && annee >= 2000 && annee <= 2100 ? annee : null;
}
