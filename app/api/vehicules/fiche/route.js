import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { derniereVisite, ficheVehicule, photoVehicule } from "@/lib/apercuVehicule";

// Le véhicule d'un nouveau bon, à côté du formulaire
// (app/secretaire/nouveau/ApercuNouveauBon.js) :
//
//   GET /api/vehicules/fiche?id=<véhicule du dossier>
//   GET /api/vehicules/fiche?annee=&marque=&modele=&version=
//   → { vehicule, photo, derniere } — sa fiche courte, sa photo prise à une
//     autre visite et sa dernière visite facturée (null pour un nouveau)
export async function GET(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const lu = new URL(request.url).searchParams, id = lu.get("id");
  if (!id) {
    const champ = (nom) => (lu.get(nom) || "").trim().slice(0, 80) || null;
    const v = { annee: Number(champ("annee")) || null, marque: champ("marque"), modele: champ("modele"), version: champ("version") };
    return NextResponse.json({ vehicule: ficheVehicule(v, null), photo: null, derniere: null });
  }
  const v = await prisma.vehicule.findUnique({ where: { id } });
  if (!v) return NextResponse.json({ erreur: "Ce véhicule n'existe plus." }, { status: 404 });
  const [photo, derniere] = await Promise.all([photoVehicule({ vehiculeId: id }), derniereVisite(id)]);
  return NextResponse.json({ vehicule: ficheVehicule(v, v.kilometrage), photo, derniere });
}
