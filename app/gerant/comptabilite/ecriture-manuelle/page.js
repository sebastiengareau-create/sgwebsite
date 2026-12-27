import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerPlanComptable } from "@/lib/comptabilite";
import { lireModele } from "@/lib/ecrituresCompta";
import EnTete from "../../../components/EnTete";
import EcritureManuelleClient from "./EcritureManuelleClient";

// ?corriger=<id> : une écriture faite à la main ; ?copier=<id> : une nouvelle,
// remplie comme une autre ; ?compte=<numéro> : la première ligne, sur ce compte
export default async function EcritureManuelle(props) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const moduleComptabilite = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (moduleComptabilite?.valeur === "inactif") redirect("/gerant");

  await assurerPlanComptable();
  const { corriger, copier, compte } = (await props.searchParams) || {};
  const modele = corriger || copier ? await lireModele(String(corriger || copier), !!corriger) : null;
  if (corriger && !modele) redirect("/gerant/comptabilite?vue=ecritures"); // supprimée, ou pas faite à la main
  const siens = (modele?.lignes || []).map((l) => l.compteNumero); // un compte retiré depuis reste offert
  const comptes = await prisma.compte.findMany({ where: { OR: [{ actif: true }, { numero: { in: siens } }] }, orderBy: { numero: "asc" } });

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <EcritureManuelleClient key={`${corriger || copier || ""}-${compte || ""}`} comptes={comptes} modele={modele} corriger={!!corriger} compteDepart={comptes.some((c) => c.numero === compte) ? compte : ""} />
    </div>
  );
}
