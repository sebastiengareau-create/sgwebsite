import { NextResponse, after } from "next/server";
import { totauxLignesFixes } from "@/lib/piecesSoumission";
import { appliquerDepots } from "@/lib/depots";
import { prisma } from "@/lib/prisma";
import { prochainNumeroFacture, creerAvecNumero } from "@/lib/numerotation";
import { obtenirSession, aAccesSection } from "@/lib/auth";
import { posterFactureEmise } from "@/lib/comptabilite";
import { MODE_PAIEMENT_COUTANT, posterCapitalisationBon } from "@/lib/vehiculesAVendre";
import { montantMaterielAtelier } from "@/lib/materielAtelier";
import { montantEscompte } from "@/lib/escompte";
import { heuresFacturablesTache } from "@/lib/kits";
import { texterVehiculePret } from "@/lib/textosAuto";
import { montantLigne } from "@/lib/quantites";

export async function POST(request, props) {
  const params = await props.params;
  const session = await obtenirSession();
  if (!(await aAccesSection(session, "operations"))) {
    return NextResponse.json({ erreur: "Accès refusé." }, { status: 403 });
  }

  const bon = await prisma.bonTravail.findUnique({
    where: { id: params.id },
    include: {
      facture: true,
      vehiculeVente: { include: { factureVente: true } },
      problemes: { include: { pieces: { include: { piece: true } }, entreesTemps: { include: { employe: { select: { nom: true } } } } } },
    },
  });
  if (!bon) return NextResponse.json({ erreur: "Bon introuvable." }, { status: 404 });
  if (bon.facture) return NextResponse.json({ erreur: "Ce bon a déjà une facture." }, { status: 409 });
  // Horodateur encore actif : ses heures ne sont pas encore comptées (seuls
  // les poinçons arrêtés se facturent) et le bon, une fois figé, ne
  // permettrait plus de l'arrêter. On l'arrête avant de facturer.
  const actifs = bon.problemes.flatMap((pr) => pr.entreesTemps.filter((t) => !t.fin).map((t) => `${t.employe?.nom || "un employé"} (${pr.description})`));
  if (actifs.length > 0) {
    return NextResponse.json(
      { erreur: `Horodateur encore actif : ${actifs.join(", ")}. Arrête-le (ou corrige son heure de fin) avant de facturer.` },
      { status: 409 }
    );
  }
  // Pièce commandée pas encore reçue (B/O) : pas sortie du stock, coût inconnu
  const piecesBo = bon.problemes.flatMap((pr) => pr.pieces.filter((l) => l.bo));
  if (piecesBo.length > 0) {
    return NextResponse.json(
      { erreur: `B/O : ${piecesBo.map((l) => l.piece.nom).join(", ")} — pièce commandée pas encore reçue. Reçois la commande avant de facturer (ou retire la pièce du bon).` },
      { status: 409 }
    );
  }
  // Bon interne sur un véhicule à vendre : son montant s'ajoute au coûtant,
  // ce qui n'est plus possible une fois le véhicule vendu (coûtant figé)
  const vehiculeVente = bon.vehiculeVente;
  if (vehiculeVente?.factureVente) {
    return NextResponse.json({ erreur: `Le véhicule ${vehiculeVente.numero} est déjà vendu — son coûtant est figé sur la facture de vente.` }, { status: 409 });
  }

  const parametres = await prisma.parametre.findMany();
  const dict = Object.fromEntries(parametres.map((p) => [p.cle, p.valeur]));
  const tauxHoraireClient = bon.tauxHoraireOverride ?? Number(dict.taux_horaire_client || 195);
  // Bon interne (véhicule à vendre) : facture sans taxes
  const tpsTaux = vehiculeVente ? 0 : Number(dict.tps_taux || 5);
  const tvqTaux = vehiculeVente ? 0 : Number(dict.tvq_taux || 9.975);

  // Main-d'œuvre : facturée sur les heures poinçonnées, seulement pour les
  // tâches restées sur le poste par défaut. Les autres postes de revenu
  // (remorquage, alignement, entreposage, autre) se facturent sur la ligne
  // manuelle saisie sur la tâche — le poinçon reste actif pour la paie, mais
  // ne détermine plus le montant facturé au client pour ces tâches-là. Même
  // chose pour une tâche dont la main-d'œuvre est comprise dans un kit.

  // Pièces hors inventaire (lignes fixes au compte 4010) : avec les pièces
  const lignesFixes = totauxLignesFixes(bon.problemes);
  const totalPieces = lignesFixes.pieces + bon.problemes.reduce(
    (s, pr) => s + pr.pieces.reduce((s2, l) => s2 + montantLigne(l.qte, l.prix), 0),
    0
  );
  // Main-d'œuvre : heures poinçonnées × taux du bon, plus la main-d'œuvre à
  // prix fixe (compte 4000 : heures × taux saisis sur la ligne — soumission,
  // facture comptoir). Les fournitures d'atelier suivent les heures poinçonnées.
  const heuresPoinconnees = bon.problemes.reduce((s, pr) => s + heuresFacturablesTache(pr), 0);
  const heuresFacturees = heuresPoinconnees + lignesFixes.heuresMainOeuvre;
  const totalMainOeuvre = heuresPoinconnees * tauxHoraireClient + lignesFixes.mainOeuvre;
  const totalAutresRevenus = lignesFixes.autres;
  const totalMaterielAtelier = montantMaterielAtelier(heuresPoinconnees);
  const sousTotalAvantEscompte = totalPieces + totalMainOeuvre + totalAutresRevenus + totalMaterielAtelier;
  const escompte = montantEscompte(bon, sousTotalAvantEscompte);
  const totalFacture = sousTotalAvantEscompte - escompte;

  // TPS et TVQ se calculent toutes deux sur le même montant de base
  // (règle en vigueur au Québec depuis 2013 — pas de taxe en cascade)
  const tpsMontant = totalFacture * (tpsTaux / 100);
  const tvqMontant = totalFacture * (tvqTaux / 100);
  const totalAvecTaxes = totalFacture + tpsMontant + tvqMontant;

  const facture = await creerAvecNumero(prochainNumeroFacture, (numero) => prisma.$transaction(async (tx) => {
    const f = await tx.facture.create({
      data: {
        bonId: bon.id,
        numero,
        totalPieces,
        totalMainOeuvre,
        totalAutresRevenus,
        totalMaterielAtelier,
        escompteApplique: escompte,
        totalFacture,
        tauxHoraireUtilise: tauxHoraireClient,
        heuresFacturees,
        tpsMontant,
        tvqMontant,
        totalAvecTaxes,
        // Bon interne : payée d'office, son montant va au coûtant du véhicule
        ...(vehiculeVente && { statut: "PAYEE", datePaiement: new Date(), modePaiement: MODE_PAIEMENT_COUTANT, montantPaye: totalAvecTaxes }),
      },
    });
    // Émettre la facture marque automatiquement le bon comme terminé
    await tx.bonTravail.update({ where: { id: bon.id }, data: { statut: "TERMINE" } });
    return f;
  }));

  // Génère l'écriture comptable correspondante — ne fait jamais échouer
  // l'émission de la facture elle-même si la comptabilité a un problème
  // (y compris si la période comptable du jour est fermée)
  let avertissementComptable = null;
  try {
    await posterFactureEmise(bon, facture, session.nom);
    if (vehiculeVente) await posterCapitalisationBon(facture, vehiculeVente, session.nom);
  } catch (e) {
    if (e.message.startsWith("PERIODE_LOCK:")) {
      avertissementComptable = e.message.replace("PERIODE_LOCK:", "").split("\n")[0];
    } else {
      console.error("Erreur comptabilisation facture émise :", e);
    }
  }

  // Dépôts reçus avant la facture : appliqués comme paiements (lib/depots.js)
  let factureFinale = facture;
  if (!vehiculeVente) {
    try {
      const resultat = await appliquerDepots(facture.id, { creePar: session.nom });
      factureFinale = resultat.facture;
      avertissementComptable = avertissementComptable || resultat.avertissementComptable;
    } catch (e) {
      console.error("Erreur application des dépôts :", e);
    }
  }

  // Texto « véhicule prêt » (module Textos automatiques), après la réponse
  if (!vehiculeVente) after(() => texterVehiculePret(bon.id));

  return NextResponse.json({ ...factureFinale, avertissementComptable });
}
