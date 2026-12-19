import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { lirePostesImmo } from "@/lib/immobilierBudgetCalculs";
import { synchroniserBudgetsComptables } from "@/lib/budget";

const nombre = (v) => Number(String(v ?? "").replace(",", ".").replace(/\s/g, ""));
const synchroniser = () => synchroniserBudgetsComptables().catch((e) => console.error("[budget] synchronisation immobilier", e));

// Modifier le budget d'un immeuble : postes, loyers (null : d'après les
// baux), inoccupation en %, autres revenus, notes
export async function PATCH(request, props) {
  if (!(await sessionImmo())) return refus();
  const { id } = await props.params;
  const budget = await prisma.budgetImmo.findUnique({ where: { id } });
  if (!budget) return erreur("Budget introuvable.", 404);
  const body = await request.json().catch(() => ({}));
  const data = {};
  if (body.postes !== undefined) {
    const r = lirePostesImmo(body.postes);
    if (r.erreur) return erreur(r.erreur);
    data.postes = r.postes;
  }
  if (body.loyers !== undefined) {
    if (body.loyers === null || body.loyers === "") data.loyers = null;
    else {
      const n = nombre(body.loyers);
      if (!(n >= 0 && n < 1e9)) return erreur("Loyers annuels invalides.");
      data.loyers = Math.round(n * 100) / 100;
    }
  }
  if (body.vacance !== undefined) {
    const n = nombre(body.vacance || 0);
    if (!(n >= 0 && n <= 100)) return erreur("Inoccupation entre 0 et 100 %.");
    data.vacance = n;
  }
  if (body.autresRevenus !== undefined) {
    const n = nombre(body.autresRevenus || 0);
    if (!(n >= 0 && n < 1e9)) return erreur("Autres revenus invalides.");
    data.autresRevenus = Math.round(n * 100) / 100;
  }
  if (body.notes !== undefined) data.notes = String(body.notes || "").slice(0, 4000) || null;
  const maj = await prisma.budgetImmo.update({ where: { id }, data });
  await synchroniser();
  return NextResponse.json(maj);
}

export async function DELETE(request, props) {
  if (!(await sessionImmo())) return refus();
  const { id } = await props.params;
  const budget = await prisma.budgetImmo.findUnique({ where: { id } });
  if (!budget) return erreur("Budget introuvable.", 404);
  await prisma.budgetImmo.delete({ where: { id } });
  await synchroniser();
  return NextResponse.json({ ok: true });
}
