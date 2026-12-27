import { after, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { obtenirSession } from "@/lib/auth";
import { accesFeuillesTemps, periodeVerrouillee, journaliser, decrireQuart, decrirePaye, quartsPayesDuJour } from "@/lib/quarts";
import { aviserPaieARevoir } from "@/lib/paieDesFeuilles";
import { dateHeureLocaleVersUTC, dateQuebecStr } from "@/lib/temps";

const FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// Si sa paie est déjà faite pour ce jour-là, la cloche avise que ses heures ont
// changé (lib/paieDesFeuilles.js)
const aviser = (session, quart, jour = dateQuebecStr(quart.debut)) => after(() => aviserPaieARevoir(session, quart.employeId, jour));

async function preparer(props) {
  const session = await obtenirSession();
  if (!(await accesFeuillesTemps(session))) return { reponse: NextResponse.json({ erreur: "Accès refusé." }, { status: 403 }) };
  const { id } = await props.params;
  const quart = await prisma.quart.findUnique({ where: { id }, include: { employe: { select: { id: true, nom: true } } } });
  if (!quart) return { reponse: NextResponse.json({ erreur: "Quart introuvable." }, { status: 404 }) };
  if (await periodeVerrouillee(dateQuebecStr(quart.debut))) {
    return { reponse: NextResponse.json({ erreur: "Cette période est verrouillée." }, { status: 409 }) };
  }
  return { session, quart };
}

// Temps payé d'un quart de travail ajusté par le gérant, sans toucher au
// pointage : { paye: { debut, fin } }, ou { paye: null } pour revenir au
// calcul. Consigné au journal comme une correction.
async function ajusterPaye(session, quart, paye, raison) {
  const erreur = (texte, status = 400) => NextResponse.json({ erreur: texte }, { status });
  if (quart.type !== "TRAVAIL") return erreur("Le temps payé s'ajuste sur un quart de travail.");
  if (!quart.fin) return erreur("Le départ n'est pas pointé : corrige d'abord le pointage.", 409);
  if (!raison) return erreur("Inscris la raison de l'ajustement.");
  const jour = dateQuebecStr(quart.debut);
  const duJour = await quartsPayesDuJour(quart.employeId, jour);
  const avant = duJour.find((q) => q.id === quart.id);
  const ancienne = avant?.debutPaye ? `${decrirePaye(avant.debutPaye, avant.finPaye)}${avant.payeAjuste ? " (ajusté)" : ""}` : null;
  const consigner = async (data, nouvelle) => {
    await prisma.$transaction(async (tx) => {
      await tx.quart.update({ where: { id: quart.id }, data });
      await journaliser(session, { quartId: quart.id, employe: quart.employe, jour, action: "PAYE", ancienne, nouvelle, raison }, tx);
    });
    aviser(session, quart);
    return NextResponse.json({ ok: true });
  };

  if (paye === null) {
    if (!quart.payeDebut) return NextResponse.json({ ok: true });
    return consigner({ payeDebut: null, payeFin: null, payeAjustePar: null }, "Temps payé calculé selon le pointage et les règles");
  }
  if (!FORMAT.test(paye?.debut || "") || !FORMAT.test(paye?.fin || "")) return erreur("Heures invalides.");
  const payeDebut = dateHeureLocaleVersUTC(paye.debut);
  const payeFin = dateHeureLocaleVersUTC(paye.fin);
  if (payeFin <= payeDebut) return erreur("La fin doit être après le début.");
  if (dateQuebecStr(payeDebut) !== jour) return erreur("Le temps payé commence le même jour que le quart.");
  if (payeFin - payeDebut > 24 * 3600000) return erreur("Le temps payé ne peut pas dépasser 24 heures.");
  // Rien n'a changé
  if (avant?.debutPaye?.getTime() === payeDebut.getTime() && avant?.finPaye?.getTime() === payeFin.getTime()) return NextResponse.json({ ok: true });
  // Jamais payé deux fois : pas par-dessus le temps payé d'un autre quart du jour
  if (duJour.some((q) => q.id !== quart.id && q.debutPaye && payeDebut < q.finPaye && payeFin > q.debutPaye)) {
    return erreur("Ce temps payé chevauche celui d'un autre quart de la journée.", 409);
  }
  return consigner({ payeDebut, payeFin, payeAjustePar: session.nom }, decrirePaye(payeDebut, payeFin));
}

// Sortie oubliée, vérifiée depuis l'accueil des Employés ou sa feuille de temps : { sortie } est la
// vraie heure de départ, { sortie: null } confirme celle mise toute seule.
// L'arrivée reste celle du pointage, calée sur l'ouverture comme avant :
// debutOriginal reste vide (lib/quartsCalculs.js). Un dîner ou une pause sans
// fin (Feuilles de temps) se règle pareil : { sortie } est l'heure du retour.
const RAISONS_SORTIE = { TRAVAIL: "Sortie oubliée", DINER: "Fin du dîner oubliée", PAUSE: "Fin de la pause oubliée" };
async function verifierSortie(session, quart, sortie) {
  const erreur = (texte, status = 400) => NextResponse.json({ erreur: texte }, { status });
  const jour = dateQuebecStr(quart.debut);
  const consigner = async (data, trace) => {
    await prisma.$transaction(async (tx) => {
      const corrige = await tx.quart.update({ where: { id: quart.id }, data: { ...data, fermeAuto: false } });
      await journaliser(session, { quartId: quart.id, employe: quart.employe, jour, nouvelle: decrireQuart(corrige), ...trace }, tx);
    });
    aviser(session, quart);
    return NextResponse.json({ ok: true });
  };
  if (sortie === null) {
    if (!quart.fin) return erreur("Aucune sortie à confirmer : choisis l'heure de départ.", 409);
    return quart.fermeAuto ? consigner({}, { action: "ACCEPTATION" }) : NextResponse.json({ ok: true });
  }
  if (!FORMAT.test(sortie)) return erreur("Heure de sortie invalide.");
  const fin = dateHeureLocaleVersUTC(sortie);
  if (fin <= quart.debut) return erreur(quart.type === "TRAVAIL" ? "La sortie doit être après l'entrée." : "La fin doit être après le début.");
  if (fin > new Date()) return erreur(quart.type === "TRAVAIL" ? "La sortie ne peut pas être dans le futur." : "La fin ne peut pas être dans le futur.");
  if (fin - quart.debut > 24 * 3600000) return erreur("Un quart ne peut pas durer plus de 24 heures.");
  return consigner({
    fin, payeDebut: null, payeFin: null, payeAjustePar: null,
    ...(quart.modifiePar || quart.ajoutePar ? {} : { finOriginal: quart.fin }),
    modifiePar: session.nom, modifieLe: new Date(),
  }, { action: "MODIFICATION", ancienne: decrireQuart(quart), raison: RAISONS_SORTIE[quart.type] });
}

// Correction d'un quart par le gérant : heures de début et de fin. Chaque
// correction est consignée (qui, quand, ancienne et nouvelle valeur, raison) ;
// les heures d'origine du pointage restent sur le quart. Un temps payé ajusté
// revient au calcul : il valait pour les anciennes heures.
export async function PATCH(request, props) {
  const { reponse, session, quart } = await preparer(props);
  if (reponse) return reponse;

  const { debut, fin, raison, paye, sortie } = await request.json();
  if (sortie !== undefined) return verifierSortie(session, quart, sortie);
  if (paye !== undefined) return ajusterPaye(session, quart, paye, String(raison || "").trim());
  if (!FORMAT.test(debut || "") || !FORMAT.test(fin || "")) return NextResponse.json({ erreur: "Heures invalides." }, { status: 400 });
  if (!String(raison || "").trim()) return NextResponse.json({ erreur: "Inscris la raison de la correction." }, { status: 400 });
  const debutUTC = dateHeureLocaleVersUTC(debut);
  const finUTC = dateHeureLocaleVersUTC(fin);
  if (finUTC <= debutUTC) return NextResponse.json({ erreur: "La fin doit être après le début." }, { status: 400 });
  if (finUTC > new Date()) return NextResponse.json({ erreur: "La fin ne peut pas être dans le futur." }, { status: 400 });
  if (await periodeVerrouillee(dateQuebecStr(debutUTC))) return NextResponse.json({ erreur: "Cette période est verrouillée." }, { status: 409 });
  if (debutUTC.getTime() === quart.debut.getTime() && finUTC.getTime() === quart.fin?.getTime()) {
    return NextResponse.json({ ok: true }); // rien n'a changé
  }

  await prisma.$transaction(async (tx) => {
    const corrige = await tx.quart.update({
      where: { id: quart.id },
      data: {
        debut: debutUTC, fin: finUTC, fermeAuto: false, payeDebut: null, payeFin: null, payeAjustePar: null,
        // Heures d'origine : gardées à la première correction seulement (celle
        // de l'arrivée, à la deuxième si la première n'a mis que la sortie)
        ...(quart.debutOriginal || quart.ajoutePar ? {} : { debutOriginal: quart.debut, finOriginal: quart.modifiePar ? quart.finOriginal : quart.fin }),
        modifiePar: session.nom, modifieLe: new Date(),
      },
    });
    await journaliser(session, {
      quartId: quart.id, employe: quart.employe, jour: dateQuebecStr(debutUTC), action: "MODIFICATION",
      ancienne: decrireQuart(quart), nouvelle: decrireQuart(corrige), raison: String(raison).trim(),
    }, tx);
  });
  aviser(session, quart, dateQuebecStr(debutUTC));
  return NextResponse.json({ ok: true });
}

export async function DELETE(request, props) {
  const { reponse, session, quart } = await preparer(props);
  if (reponse) return reponse;
  const { raison } = await request.json().catch(() => ({}));
  if (!String(raison || "").trim()) return NextResponse.json({ erreur: "Inscris la raison de la suppression." }, { status: 400 });

  await prisma.$transaction(async (tx) => {
    await tx.quart.delete({ where: { id: quart.id } });
    await journaliser(session, {
      quartId: quart.id, employe: quart.employe, jour: dateQuebecStr(quart.debut), action: "SUPPRESSION",
      ancienne: decrireQuart(quart), raison: String(raison).trim(),
    }, tx);
  });
  aviser(session, quart);
  return NextResponse.json({ ok: true });
}
