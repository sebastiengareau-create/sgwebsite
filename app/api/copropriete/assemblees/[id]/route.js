import { NextResponse } from "next/server";
import { sessionCopro, refus, erreur } from "@/lib/copropriete";
import { modifierAssemblee, supprimerAssemblee } from "@/lib/assemblees";

// Modifier une assemblée : ses champs (titre, type, date, heure, lieu,
// batimentId, statut, president, secretaire, ouverteA, leveeA, notes), une
// ligne du registre (presence: { uniteId, presence, mandataire, voteRetabli })
// ou tout le registre (presences)
export async function PATCH(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const body = await req.json().catch(() => ({}));
  const r = await modifierAssemblee(id, body);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}

// Supprimer une assemblée et son ordre du jour (les documents rangés restent)
export async function DELETE(req, props) {
  if (!(await sessionCopro())) return refus();
  const { id } = await props.params;
  const r = await supprimerAssemblee(id);
  if (r.erreur) return erreur(r.erreur, r.status);
  return NextResponse.json({ ok: true });
}
