import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerPlanComptable } from "@/lib/comptabilite";
import { COMPTES_REMISE, comptesBanqueRemise, historiqueRemises } from "@/lib/remisesGouvernementales";
import EnTete from "../../../components/EnTete";
import RemiseGouvernementaleClient from "./RemiseGouvernementaleClient";

export default async function RemiseGouvernementale() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const moduleComptabilite = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (moduleComptabilite?.valeur === "inactif") redirect("/gerant");

  await assurerPlanComptable();

  const comptes = await prisma.compte.findMany({
    where: { numero: { in: COMPTES_REMISE.map((c) => c.numero) } },
    include: { lignes: true },
  });

  const soldes = COMPTES_REMISE.map((c) => {
    const compte = comptes.find((co) => co.numero === c.numero);
    const solde = compte ? compte.lignes.reduce((s, l) => s + l.credit - l.debit, 0) : 0;
    return { ...c, solde };
  });

  const [comptesBanque, historique] = await Promise.all([comptesBanqueRemise(), historiqueRemises()]);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <RemiseGouvernementaleClient soldes={soldes} comptesBanque={comptesBanque} historique={historique} />
    </div>
  );
}
