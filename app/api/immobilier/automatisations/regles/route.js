import { NextResponse } from "next/server";
import { sessionImmo, refus, erreur } from "@/lib/immobilier";
import { modifierRegles } from "@/lib/immobilierRegles";

// Mes automatisations (« Quand … alors … », lib/immobilierRegles.js) :
// { action: "ajouter", regle: { declencheur, action, moment, jours, envoyer } }
// | { action: "basculer", id } | { action: "supprimer", id }
export async function POST(req) {
  const session = await sessionImmo();
  if (!session) return refus();
  const body = await req.json().catch(() => ({}));
  const r = await modifierRegles(body);
  if (r.erreur) return erreur(r.erreur);
  return NextResponse.json({ ok: true, regles: r.regles });
}
