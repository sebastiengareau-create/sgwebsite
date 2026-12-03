import { NextResponse } from "next/server";
import { aAccesSection } from "@/lib/auth";
import { sessionAbonnements, refus, erreur } from "@/lib/abonnements";
import { enregistrerLienComptaAbo, synchroniserComptaAbo, lireLienComptaAbo, lienComptaAboActif } from "@/lib/abonnementsCompta";

// Abonnements reliés à la comptabilité (lib/abonnementsCompta.js), une fois
// l'option activée dans Administrateur → Modules : { depuis: "2026-12-01",
// tresorerieId } — ou { synchroniser: true }. Exige aussi l'accès « Comptabilité ».
export async function POST(req) {
  const session = await sessionAbonnements();
  if (!session || !(await aAccesSection(session, "comptabilite"))) return refus();
  const body = await req.json().catch(() => ({}));
  if (body.synchroniser === true) {
    if (!(await lienComptaAboActif())) return erreur("Le lien avec la comptabilité est inactif.");
    return NextResponse.json({ ok: true, resultat: await synchroniserComptaAbo({ creePar: session.nom }) });
  }
  const r = await enregistrerLienComptaAbo(body);
  if (r.erreur) return erreur(r.erreur);
  const resultat = (await lienComptaAboActif(await lireLienComptaAbo())) ? await synchroniserComptaAbo({ creePar: session.nom }) : null;
  return NextResponse.json({ ok: true, reglages: r.reglages, resultat });
}
