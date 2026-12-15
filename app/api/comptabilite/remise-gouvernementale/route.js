import { NextResponse } from "next/server";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { posterRemiseGouvernementale } from "@/lib/comptabilite";
import { COMPTES_REMISE, NUMEROS_REMISE, lireDatePaiement } from "@/lib/remisesGouvernementales";

export async function POST(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "comptabilite"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  // paiements : [{ compteNumero, montant }] ; date : « AAAA-MM-JJ » ;
  // compteBanque : numéro du compte de banque d'où part le paiement
  const { paiements, description, reference, date, compteBanque } = await request.json();
  if (!Array.isArray(paiements) || paiements.length === 0) {
    return NextResponse.json({ erreur: "Aucun paiement fourni." }, { status: 400 });
  }
  if (paiements.some((p) => !NUMEROS_REMISE.includes(String(p?.compteNumero)) || !(Number(p?.montant) >= 0))) {
    return NextResponse.json({ erreur: "Compte ou montant invalide." }, { status: 400 });
  }

  const datePaiement = date ? lireDatePaiement(date) : new Date();
  if (!datePaiement) {
    return NextResponse.json({ erreur: "Date du paiement invalide (pas dans le futur)." }, { status: 400 });
  }

  const ref = String(reference || "").trim().slice(0, 100);
  const descriptionFinale = String(description || "Remise").slice(0, 200) + (ref ? ` (réf. ${ref})` : "");
  const lignes = paiements.map((p) => ({
    compteNumero: String(p.compteNumero),
    montant: Math.round(Number(p.montant) * 100) / 100,
    description: COMPTES_REMISE.find((c) => c.numero === String(p.compteNumero)).nom,
  }));

  try {
    const total = await posterRemiseGouvernementale(lignes, descriptionFinale, session.nom, {
      date: datePaiement, compteBanque: compteBanque ? String(compteBanque) : undefined, reference: ref || null,
    });
    return NextResponse.json({ ok: true, total });
  } catch (e) {
    return NextResponse.json({ erreur: e.message }, { status: 400 });
  }
}
