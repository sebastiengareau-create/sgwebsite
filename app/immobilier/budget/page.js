import { prisma } from "@/lib/prisma";
import EnTete from "../../components/EnTete";
import { periodeCourante } from "@/lib/immobilierCalculs";
import { lienComptaActif } from "@/lib/immobilierCompta";
import { logementsAvecBaux, reelImmeubles } from "@/lib/immobilierBudget";
import { loyersPrevus } from "@/lib/immobilierBudgetCalculs";
import { exigerAccesImmo, simple } from "../acces";
import BudgetImmoClient from "./BudgetImmoClient";

// Budget des immeubles : un budget par immeuble et par année, loyers prévus
// d'après les baux, prévu et réel (lib/immobilierBudgetCalculs.js) ; relié
// au budget comptable quand l'Immobilier est relié à la comptabilité
export default async function BudgetImmo(props) {
  const session = await exigerAccesImmo();
  const params = await props.searchParams;
  const periode = periodeCourante();
  const anneeCourante = Number(periode.slice(0, 4));
  const annee = /^\d{4}$/.test(params?.annee || "") ? Number(params.annee) : anneeCourante;
  const courant = annee < anneeCourante ? 12 : annee > anneeCourante ? -1 : Number(periode.slice(5, 7)) - 1;

  const [immeubles, logements, budgets, budgetsPrecedents, reel, reelPrecedent, compta] = await Promise.all([
    prisma.immeubleImmo.findMany({ select: { id: true, nom: true, adresse: true }, orderBy: { nom: "asc" } }),
    logementsAvecBaux(),
    prisma.budgetImmo.findMany({ where: { annee } }),
    prisma.budgetImmo.findMany({ where: { annee: annee - 1 }, select: { immeubleId: true } }),
    reelImmeubles(annee),
    reelImmeubles(annee - 1),
    lienComptaActif(),
  ]);
  const { parImmeuble, parLogement } = loyersPrevus(logements, annee);
  // Budget comptable de l'exercice qui contient cette année, s'il relie l'Immobilier
  const budgetComptable = compta
    ? await prisma.budgetComptable.findFirst({ where: { annee: { in: [annee, annee - 1] }, relieImmo: true }, orderBy: { annee: "desc" }, select: { annee: true, adopteLe: true } })
    : null;

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BudgetImmoClient
        key={annee}
        {...simple({
          annee, anneeCourante, courant, immeubles, budgets,
          logements: logements.map((l) => ({ id: l.id, numero: l.numero, immeubleId: l.immeubleId })),
          parLogement, parImmeuble, reel, reelPrecedent,
          avecBudgetPrecedent: budgetsPrecedents.map((b) => b.immeubleId),
          compta: Boolean(compta), budgetComptable,
          immeubleInit: params?.immeuble || "",
        })}
      />
    </div>
  );
}
