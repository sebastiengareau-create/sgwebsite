import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { aAccesSection, obtenirSession } from "@/lib/auth";
import { assurerPlanComptable } from "@/lib/comptabilite";
import { prisma } from "@/lib/prisma";
import { chargerCompta } from "@/lib/tableauCompta";
import EnTete from "../../components/EnTete";
import ComptaClient from "./ComptaClient";

// Comptabilité : ce qu'il y a à faire (?voir=retenues, taxes, echues, clients,
// fermeture, banque-<id>, concilier-<id>), les résultats (?vue=mois&mois=2026-12),
// les comptes (?vue=comptes&compte=1000&mois=) ou les écritures
// (?vue=ecritures&mois=&ecriture=<id>) : lib/comptaVisuel.js, departCompta
export default async function Comptabilite() {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");
  const actif = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (actif?.valeur === "inactif") redirect("/gerant");
  await assurerPlanComptable();

  const donnees = await chargerCompta(session);
  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <ComptaClient {...donnees} cacheDepart={(await cookies()).get("compta_cache")?.value === "1"} />
    </div>
  );
}
