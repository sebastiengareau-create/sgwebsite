import { NextResponse } from "next/server";
import { nomAfficheAEnregistrer } from "@/lib/nomClient";
import { prisma } from "@/lib/prisma";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { dateHeureLocaleVersUTC } from "@/lib/temps";
import { lireKilometrage } from "@/lib/vehicules";
import { bonEstVerrouille, MESSAGE_BON_VERROUILLE, remettreLigneEnStock } from "@/lib/bons";
import { annulerRetourHorsInventaire } from "@/lib/retours";
import { apercuDuBon } from "@/lib/tableauBons";

// Un bon au complet, pour l'aperçu à côté du tableau (/secretaire)
export async function GET(request, props) {
  const { id } = await props.params;
  if (!(await aAccesSection(await obtenirSession(), "operations"))) return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  const apercu = await apercuDuBon(id);
  return apercu ? NextResponse.json(apercu) : NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
}

export async function PATCH(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const body = await request.json();
  const data = {};
  if (body.statut !== undefined) {
    if (!["EN_ATTENTE", "EN_COURS", "TERMINE"].includes(body.statut)) {
      return NextResponse.json({ erreur: "Statut invalide." }, { status: 400 });
    }
    data.statut = body.statut;
  }
  // Date prévue ("YYYY-MM-DDTHH:MM" en heure du Québec) — null la retire
  if (body.datePrevue !== undefined) {
    data.datePrevue = body.datePrevue ? dateHeureLocaleVersUTC(body.datePrevue) : null;
  }
  // Client du bon (corriger un mauvais choix) — tant que le bon n'est pas
  // facturé. Le véhicule de l'ancien client ne le suit pas : le bon prend le
  // véhicule du nouveau client s'il n'en a qu'un, sinon aucun (à choisir).
  let nouveauClient = null;
  if (body.clientId !== undefined) {
    const [bon, client] = await Promise.all([
      prisma.bonTravail.findUnique({ where: { id: params.id }, include: { facture: true } }),
      body.clientId ? prisma.client.findUnique({ where: { id: String(body.clientId) }, include: { vehicules: true } }) : null,
    ]);
    if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
    if (bon.facture) return NextResponse.json({ erreur: "Ce bon est facturé — le client ne peut plus changer." }, { status: 409 });
    if (bon.vehiculeVenteId) return NextResponse.json({ erreur: "Ce bon porte sur un véhicule à vendre — son client ne peut pas changer." }, { status: 409 });
    if (!client) return NextResponse.json({ erreur: "Client introuvable." }, { status: 404 });
    if (client.id !== bon.clientId && ((await prisma.pieceUtilisee.count({ where: { retourDeId: { not: null }, probleme: { bonId: bon.id } } }))
      || (await prisma.probleme.count({ where: { bonId: bon.id, retourDeProblemeId: { not: null } } })))) {
      return NextResponse.json({ erreur: "Ce bon contient des retours de pièces vendues à ce client — retire-les avant de changer de client." }, { status: 409 });
    }
    if (client.id !== bon.clientId) {
      nouveauClient = client;
      const seul = client.vehicules.length === 1 ? client.vehicules[0] : null;
      data.clientId = client.id;
      data.clientNomAffiche = null; // autre client : son nom de dossier
      data.vehiculeId = seul?.id || null;
      data.kilometrage = seul?.kilometrage ?? null;
    }
  }
  // Nom du client sur ce bon et sa facture seulement — vide revient au nom
  // du dossier. Ne touche ni au dossier, ni au véhicule, ni au reste.
  if (body.clientNomAffiche !== undefined) {
    const bon = await prisma.bonTravail.findUnique({ where: { id: params.id }, include: { client: { select: { nom: true } } } });
    if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
    if (await bonEstVerrouille(params.id)) return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
    data.clientNomAffiche = nomAfficheAEnregistrer(body.clientNomAffiche, bon.client.nom);
  }
  // Véhicule du dossier client sur lequel porte le bon — null le retire
  if (body.vehiculeId !== undefined && body.clientId === undefined) {
    // Bon d'un véhicule à vendre : il reste sur ce véhicule
    const vente = await prisma.bonTravail.findUnique({ where: { id: params.id }, select: { vehiculeVenteId: true } });
    if (vente?.vehiculeVenteId) {
      return NextResponse.json({ erreur: "Ce bon porte sur un véhicule à vendre — son véhicule ne peut pas changer." }, { status: 409 });
    }
    if (body.vehiculeId) {
      const [bon, vehicule] = await Promise.all([
        prisma.bonTravail.findUnique({ where: { id: params.id }, include: { facture: true } }),
        prisma.vehicule.findUnique({ where: { id: body.vehiculeId } }),
      ]);
      if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
      if (bon.facture) return NextResponse.json({ erreur: "Ce bon est facturé — le véhicule ne peut plus changer." }, { status: 409 });
      if (!vehicule || vehicule.clientId !== bon.clientId) {
        return NextResponse.json({ erreur: "Ce véhicule n'est pas au dossier de ce client." }, { status: 400 });
      }
    }
    data.vehiculeId = body.vehiculeId || null;
    // Le kilométrage du bon devient celui du véhicule choisi
    if (body.kilometrage === undefined) {
      const v = body.vehiculeId ? await prisma.vehicule.findUnique({ where: { id: body.vehiculeId }, select: { kilometrage: true } }) : null;
      data.kilometrage = v?.kilometrage ?? null;
    }
  }
  // Kilométrage à l'arrivée — figé sur la facture, donc plus modifiable
  // une fois le bon facturé. Plus élevé que celui du véhicule : devient
  // aussi le dernier kilométrage connu du véhicule.
  if (body.kilometrage !== undefined) {
    const km = lireKilometrage(body.kilometrage);
    if (km === undefined) return NextResponse.json({ erreur: "Kilométrage invalide." }, { status: 400 });
    if (await bonEstVerrouille(params.id)) return NextResponse.json({ erreur: MESSAGE_BON_VERROUILLE }, { status: 409 });
    data.kilometrage = km;
  }
  // Note interne (à l'écran seulement) — vide la retire
  if (body.noteInterne !== undefined) {
    data.noteInterne = String(body.noteInterne || "").trim() || null;
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json({ erreur: "Rien à modifier." }, { status: 400 });
  }

  const bon = await prisma.bonTravail.update({ where: { id: params.id }, data, include: { vehicule: true } });
  if (body.kilometrage !== undefined && data.kilometrage != null && bon.vehicule && !(bon.vehicule.kilometrage >= data.kilometrage)) {
    await prisma.vehicule.update({ where: { id: bon.vehicule.id }, data: { kilometrage: data.kilometrage } });
  }
  // Client changé : le rendez-vous du bon au calendrier suit
  if (nouveauClient) {
    await prisma.rendezVous.updateMany({
      where: { bonId: params.id },
      data: { clientId: nouveauClient.id, clientNom: nouveauClient.nom, clientTelephone: nouveauClient.telephone || null, clientCourriel: nouveauClient.courriel || null },
    });
  }
  // Date prévue changée : le rendez-vous du bon au calendrier suit (et son
  // rappel est à refaire)
  if (data.datePrevue) {
    await prisma.rendezVous.updateMany({ where: { bonId: params.id, statut: { not: "ANNULE" }, date: { not: data.datePrevue } }, data: { date: data.datePrevue, rappelLe: null } });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const bon = await prisma.bonTravail.findUnique({ where: { id: params.id }, include: { facture: true } });
  if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });

  if (bon.facture) {
    return NextResponse.json(
      { erreur: "Ce bon a déjà une facture émise — il ne peut pas être supprimé (ça effacerait un document officiel). Tu peux annuler la facture depuis la fiche du bon si nécessaire." },
      { status: 409 }
    );
  }

  // Un dépôt pris sur le bon même n'aurait plus de travail à suivre ; celui
  // d'une soumission y retourne (lien remis à vide à la suppression du bon)
  const depotsDuBon = await prisma.depotClient.count({ where: { bonId: params.id, soumissionId: null } });
  if (depotsDuBon > 0) {
    return NextResponse.json({ erreur: "Ce bon a un dépôt — retire d'abord le dépôt (ou rembourse-le) avant de supprimer le bon." }, { status: 409 });
  }

  await prisma.$transaction(async (tx) => {
    const problemes = await tx.probleme.findMany({ where: { bonId: params.id }, include: { pieces: true } });

    // Remet en stock toutes les pièces utilisées sur ce bon avant de le supprimer
    for (const pr of problemes) {
      for (const ligne of pr.pieces) {
        await remettreLigneEnStock(tx, ligne, { note: `Bon #${bon.numero} supprimé`, creePar: session.nom });
      }
      // Retour d'une pièce hors inventaire : elle ressort de sa fiche (lib/retours.js)
      if (pr.retourDeProblemeId) await annulerRetourHorsInventaire(tx, pr, { note: `Bon #${bon.numero} supprimé`, creePar: session.nom });
    }

    // Les entrées de temps sont maintenant rattachées à chaque tâche (Probleme),
    // pas au bon directement — on les retire d'abord pour chaque tâche
    const idsProblemes = problemes.map((pr) => pr.id);
    await tx.entreeTemps.deleteMany({ where: { problemeId: { in: idsProblemes } } });

    // Le rendez-vous inscrit au calendrier par ce bon disparaît avec lui ; un
    // rendez-vous pris au calendrier ou sur le web reste (lien retiré).
    await tx.rendezVous.deleteMany({ where: { bonId: params.id, source: "BON" } });

    // Les problèmes, photos et pièces se suppriment automatiquement (cascade)
    await tx.bonTravail.delete({ where: { id: params.id } });
  });

  return NextResponse.json({ ok: true });
}
