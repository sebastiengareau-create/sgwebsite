// Aperçu d'une facture à côté de la liste (onglet Factures,
// app/secretaire/factures/ApercuFacture.js) — et d'un bon pas encore facturé
// (app/secretaire/ApercuBon.js) —, sans base de données : les
// mêmes lignes, dans le même ordre et avec les mêmes montants que la facture
// imprimée et son PDF (lib/pdfFacture.js). Chargé par apercuDeFacture
// (lib/listeFactures.js), vérifié par npm run test:garage.
import { CLIENT } from "./client";
import { heuresFacturablesTache, libelleContenuKit } from "./kits";
import { heuresMinutes } from "./productiviteVisuel";
import { formaterQte, montantLigne } from "./quantites";
import { separerPiecesSoumission, ligneDePieceSoumission, estLigneMainOeuvreFixe, ligneComptoirVide } from "./piecesSoumission";
import { nomPieceFacture } from "./numeroPieceFacture";
import { LIBELLE_MATERIEL_ATELIER } from "./materielAtelier";
import { libelleEscompte } from "./escompte";

// « 0,25 » pour une pièce vendue en fraction
const QTE = (n) => formaterQte(n, { decimalesMax: 2 });
function nomPiece(l) {
  const nom = nomPieceFacture(l.piece.nom, l.piece.numero);
  if (l.retourDeId) return `Retour : ${nom} (facture ${l.retourFacture})${l.defectueuse ? " — défectueuse" : ""}`;
  return l.kit ? `${nom} — comprend : ${libelleContenuKit(l.kit)}` : nom;
}
const lignePiece = (l) => ({ libelle: nomPiece(l), qte: QTE(l.qte), montant: montantLigne(l.qte, l.prix), ...(l.bo && { bo: true }) });

// Lignes de la facture : { titre } pour un travail ou une section — avec sa
// quantité et son montant quand il n'a que sa main-d'œuvre —, { libelle, qte,
// montant } pour ce qui le compose, bo : pièce pas encore reçue. suivi :
// ajoute à chaque travail ce que dit suivi(tache) (aperçu d'un bon).
// bon : problemes (pieces → piece, entreesTemps)
export function lignesFacture(bon, facture, client = CLIENT, suivi = null) {
  const { pieces, taches } = separerPiecesSoumission(bon.problemes);
  const lignes = [];
  if (pieces.length) {
    lignes.push({ titre: "Pièces" });
    for (const l of pieces.map(ligneDePieceSoumission)) lignes.push({ libelle: nomPieceFacture(l.nom, l.numero), qte: QTE(l.qte), montant: l.total });
  }
  // Pièces dans leur section : facture comptoir, au début ; profil
  // piecesEnHautDuBon, après les travaux
  const aPart = client.piecesEnHautDuBon || bon.comptoir;
  const toutes = taches.flatMap((t) => t.pieces);
  const section = toutes.length ? [{ titre: "Pièces" }, ...toutes.map(lignePiece)] : [];
  if (bon.comptoir) lignes.push(...section);
  for (const t of bon.comptoir ? taches.filter((x) => !ligneComptoirVide(x, false)) : taches) {
    const heures = heuresFacturablesTache(t);
    const fixe = (t.categorieRevenu || "MAIN_OEUVRE") !== "MAIN_OEUVRE" ? montantLigne(t.factureQte ?? 1, t.facturePrixUnitaire || 0) : 0;
    const ligne = { titre: t.description, ...suivi?.(t) };
    if (heures > 0.005) Object.assign(ligne, { qte: heuresMinutes(heures), montant: heures * facture.tauxHoraireUtilise });
    else if (fixe > 0.005) Object.assign(ligne, { qte: estLigneMainOeuvreFixe(t) ? heuresMinutes(t.factureQte ?? 1) : QTE(t.factureQte ?? 1), montant: fixe });
    lignes.push(ligne);
    if (t.notes) lignes.push({ libelle: t.notes, note: true });
    if (!aPart) lignes.push(...t.pieces.map(lignePiece));
  }
  if (!bon.comptoir && client.piecesEnHautDuBon) lignes.push(...section);
  if (facture.totalMaterielAtelier > 0.005) lignes.push({ titre: LIBELLE_MATERIEL_ATELIER, montant: facture.totalMaterielAtelier });
  return lignes;
}

// Totaux tels que figés sur la facture : sous-total avant l'escompte,
// escompte, taxes (aucune pour un bon interne sur un véhicule à vendre), total
export function totauxFacture(bon, facture) {
  const escompte = facture.escompteApplique || 0;
  return {
    sousTotal: facture.totalFacture + escompte,
    escompte: escompte > 0.005 ? { libelle: libelleEscompte(bon), montant: escompte } : null,
    taxes: !bon.vehiculeVenteId, tps: facture.tpsMontant, tvq: facture.tvqMontant,
    total: facture.totalAvecTaxes,
  };
}
