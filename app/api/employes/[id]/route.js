import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { accesPaieActif } from "@/lib/accesPaie";
import { apercuEmploye } from "@/lib/tableauEmployes";

// Détail d'un employé pour l'aperçu de l'accueil des Employés
export async function GET(request, props) {
  const { id } = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "employes"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const detail = await apercuEmploye(id, { paie: await accesPaieActif(session) });
  return detail ? NextResponse.json(detail) : NextResponse.json({ erreur: "Employé introuvable." }, { status: 404 });
}
