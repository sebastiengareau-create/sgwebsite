// Montant avant taxes d'un bon pas encore facturé, calculé comme le fera sa
// facture (app/api/bons/[id]/facturer) : pièces + main-d'œuvre (heures
// poinçonnées terminées × taux horaire, plus la main-d'œuvre à prix fixe)
// + autres revenus + fournitures d'atelier, moins l'escompte. Le bon doit inclure problemes → pieces et
// entreesTemps. heuresDe : les heures à compter pour une tâche, pour un total
// prévu avant la fin des travaux (lib/suiviBon.js). Client et serveur.
import { totauxLignesFixes } from "./piecesSoumission";
import { heuresFacturablesTache } from "./kits";
import { montantMaterielAtelier } from "./materielAtelier";
import { montantEscompte } from "./escompte";
import { montantLigne } from "./quantites";

// { sousTotal, fournitures (comprises dans le sous-total), escompte, total }
export function detailTotalBon(bon, tauxHoraireDefaut, heuresDe = heuresFacturablesTache) {
  const tauxHoraire = bon.tauxHoraireOverride ?? tauxHoraireDefaut;
  const lignesFixes = totauxLignesFixes(bon.problemes);
  const totalPieces = lignesFixes.pieces + bon.problemes.reduce(
    (s, pr) => s + pr.pieces.reduce((s2, l) => s2 + montantLigne(l.qte, l.prix), 0),
    0
  );
  const heures = bon.problemes.reduce((s, pr) => s + heuresDe(pr), 0);
  const fournitures = montantMaterielAtelier(heures);
  const sousTotal = totalPieces + heures * tauxHoraire + lignesFixes.mainOeuvre + lignesFixes.autres + fournitures;
  const escompte = montantEscompte(bon, sousTotal);
  return { sousTotal, fournitures, escompte, total: sousTotal - escompte };
}
export const totalAvantTaxesBon = (bon, tauxHoraireDefaut, heuresDe) => detailTotalBon(bon, tauxHoraireDefaut, heuresDe).total;
