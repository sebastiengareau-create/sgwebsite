import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { productiviteActif, intervalleAccepte } from "@/lib/productivite";
import { dateHeureLocaleVersUTC } from "@/lib/temps";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE } from "@/lib/bons";

// Poinçon oublié signalé dans Productivité par employés
// (lib/poinconsOublies.js) — sur un bon (type "bon") ou une tâche interne
// (type "interne") :
//   - { accepter: true } : « C'est correct », le poinçon reste tel quel ;
//   - { fin } : « Corriger », la vraie heure de fin (ferme aussi un poinçon
//     encore ouvert).
// Dans les deux cas le gérant l'a vérifié : le poinçon est accepté
// (intervalle, qui et quand) et ne revient plus dans la liste, même s'il
// reste long ou sur deux jours.
export async function PATCH(request) {
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "jobs-temps-reel")) || !(await productiviteActif())) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const { type, id, fin, accepter } = await request.json();
  if (!id) return NextResponse.json({ erreur: "Poinçon introuvable." }, { status: 400 });
  if (!accepter && (!fin || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(fin))) {
    return NextResponse.json({ erreur: "Heure de fin invalide." }, { status: 400 });
  }

  let entree;
  if (type === "bon") {
    entree = await prisma.entreeTemps.findUnique({ where: { id }, include: { probleme: true } });
    if (!entree) return NextResponse.json({ erreur: "Poinçon introuvable." }, { status: 404 });
    if (await bonEstVerrouille(entree.probleme.bonId)) {
      return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
    }
  } else if (type === "interne") {
    entree = await prisma.entreeTempsInterne.findUnique({ where: { id } });
    if (!entree) return NextResponse.json({ erreur: "Poinçon introuvable." }, { status: 404 });
  } else {
    return NextResponse.json({ erreur: "Type de poinçon inconnu." }, { status: 400 });
  }

  const maintenant = new Date();
  const modele = type === "bon" ? prisma.entreeTemps : prisma.entreeTempsInterne;
  const acceptation = { acceptePar: session.nom || null, accepteLe: maintenant };

  if (accepter) {
    await modele.update({ where: { id }, data: { ...intervalleAccepte(entree, maintenant), ...acceptation } });
    return NextResponse.json({ ok: true });
  }

  const finUTC = dateHeureLocaleVersUTC(fin);
  if (finUTC > maintenant) {
    return NextResponse.json({ erreur: "L'heure de fin ne peut pas être dans le futur." }, { status: 400 });
  }
  if (finUTC <= entree.debut) {
    return NextResponse.json({ erreur: "L'heure de fin doit être après le début du poinçon." }, { status: 400 });
  }

  // Tâche interne : heures d'origine gardées au premier ajustement, avec qui
  // et quand, comme l'ajustement depuis la carte de l'employé (historique
  // des tâches internes)
  const historique = type === "interne"
    ? { ...(entree.modifieLe ? {} : { debutOriginal: entree.debut, finOriginal: entree.fin }), modifiePar: session.nom || null, modifieLe: maintenant }
    : {};
  await modele.update({
    where: { id },
    data: { fin: finUTC, ...historique, accepteDebut: entree.debut, accepteFin: finUTC, ...acceptation },
  });
  return NextResponse.json({ ok: true });
}
