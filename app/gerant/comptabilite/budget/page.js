import { redirect } from "next/navigation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { assurerPlanComptable } from "@/lib/comptabilite";
import { dateAujourdhuiQuebec } from "@/lib/temps";
import { momentQuebec } from "@/lib/immobilierVisuel";
import { comptesResultat, reelExercice, listeBudgets, comptesModules, synchroniserBudgetModules, MODULES_BUDGET } from "@/lib/budget";
import { indexMoisCourant, moisExercice, nomExercice } from "@/lib/budgetCalculs";
import EnTete from "../../../components/EnTete";
import BudgetClient from "./BudgetClient";

// Budget et réel : le budget d'un exercice, compte par compte et mois par
// mois, comparé au réel des écritures (lib/budgetCalculs.js)
export default async function Budget(props) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) redirect("/gerant");

  const moduleComptabilite = await prisma.parametre.findUnique({ where: { cle: "module_comptabilite" } });
  if (moduleComptabilite?.valeur === "inactif") redirect("/gerant");

  await assurerPlanComptable();

  const searchParams = await props.searchParams;
  const aujourdhui = dateAujourdhuiQuebec();
  const budgets = await listeBudgets();

  // Exercice demandé, sinon celui d'aujourd'hui (d'après le mois de début
  // du dernier budget), sinon l'année civile
  const moisDebutHabituel = budgets[0]?.moisDebut || 1;
  const [a, m] = aujourdhui.split("-").map(Number);
  const anneeCourante = m >= moisDebutHabituel ? a : a - 1;
  const annee = Number(searchParams?.annee) || anneeCourante;

  // Copropriété ou Immobilier reliés à la comptabilité : un budget relié
  // encore en brouillon prend le budget du module à jour
  const comptesMod = await comptesModules();
  let budget = await prisma.budgetComptable.findUnique({ where: { annee } });
  const moisDebut = budget?.moisDebut || moisDebutHabituel;
  let apports;
  ({ budget, apports } = await synchroniserBudgetModules(budget || { annee, moisDebut, lignes: {}, adopteLe: new Date(0), virtuel: true }, comptesMod));
  if (budget?.virtuel) budget = null;
  const modules = MODULES_BUDGET.filter((m) => comptesMod[m.cle]).map((m) => ({
    cle: m.cle, champ: m.champ, icone: m.icone, nom: m.nom,
    relie: Boolean(budget?.[m.champ]), ids: apports[m.cle]?.ids || [], budgets: apports[m.cle]?.budgets || 0,
  }));

  const [comptes, reel, precedent, budgetPrecedent] = await Promise.all([
    comptesResultat(),
    reelExercice(annee, moisDebut),
    reelExercice(annee - 1, moisDebut),
    prisma.budgetComptable.findUnique({ where: { annee: annee - 1 }, select: { id: true } }),
  ]);

  // Exercices offerts : ceux qui ont un budget, celui d'aujourd'hui et le suivant
  const annees = [...new Set([...budgets.map((b) => b.annee), anneeCourante, anneeCourante + 1, annee])].sort((x, y) => y - x);

  return (
    <div>
      <EnTete nom={session.nom} role={session.role} />
      <BudgetClient
        key={annee}
        annee={annee}
        moisDebut={moisDebut}
        nom={nomExercice(annee, moisDebut)}
        exercice={moisExercice(annee, moisDebut)}
        courant={indexMoisCourant(annee, moisDebut, aujourdhui)}
        annees={annees.map((x) => ({ annee: x, nom: nomExercice(x, moisDebut), avecBudget: budgets.some((b) => b.annee === x) }))}
        budget={budget ? { id: budget.id, lignes: budget.lignes || {}, notes: budget.notes || "", relieCopro: budget.relieCopro, relieImmo: budget.relieImmo, adopteLe: budget.adopteLe ? budget.adopteLe.toISOString() : null, adoptePar: budget.adoptePar } : null}
        avecBudgetPrecedent={Boolean(budgetPrecedent)}
        modules={modules}
        comptes={comptes.map((c) => ({ id: c.id, numero: c.numero, nom: c.nom, type: c.type, actif: c.actif }))}
        reel={reel}
        precedent={precedent}
        visuel={{ ...momentQuebec(), prenom: (session.nom || "").trim().split(/\s+/)[0] || "" }}
      />
    </div>
  );
}
