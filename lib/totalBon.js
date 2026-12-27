// Montant avant taxes d'un bon pas encore facturé, calculé comme le fera sa
// facture (app/api/bons/[id]/facturer) : pièces + main-d'œuvre (heures
// poinçonnées terminées × taux horaire, plus la main-d'œuvre à prix fixe)
// + autres revenus + fournitures d'atelier, moins l'escompte. Le bon doit inclure problemes → pieces et
// entreesTemps. heuresDe : les heures à compter pour une tâche, pour un total
// prévu avant la fin des travaux (lib/suiviBon.js). Client et serveur.
import { coutLigneMainOeuvre, coutLignesPieces, estLigneMainOeuvreFixe, totauxLignesFixes } from "./piecesSoumission";
import { heuresFacturablesTache } from "./kits";
import { montantMaterielAtelier } from "./materielAtelier";
import { montantEscompte } from "./escompte";
import { montantLigne } from "./quantites";

// { piecesInventaire, piecesFixes (hors inventaire, ou d'une soumission),
//   heures (poinçonnées) et heuresFixes, tauxHoraire, mainOeuvre, autres
//   (services au prix fixe), fournitures, sousTotal, escompte, total }
export function detailTotalBon(bon, tauxHoraireDefaut, heuresDe = heuresFacturablesTache) {
  const tauxHoraire = bon.tauxHoraireOverride ?? tauxHoraireDefaut;
  const lignesFixes = totauxLignesFixes(bon.problemes);
  const piecesInventaire = bon.problemes.reduce((s, pr) => s + pr.pieces.reduce((s2, l) => s2 + montantLigne(l.qte, l.prix), 0), 0);
  const heures = bon.problemes.reduce((s, pr) => s + heuresDe(pr), 0);
  const fournitures = montantMaterielAtelier(heures);
  const mainOeuvre = heures * tauxHoraire + lignesFixes.mainOeuvre;
  const sousTotal = lignesFixes.pieces + piecesInventaire + mainOeuvre + lignesFixes.autres + fournitures;
  const escompte = montantEscompte(bon, sousTotal);
  return {
    piecesInventaire, piecesFixes: lignesFixes.pieces, heures, heuresFixes: lignesFixes.heuresMainOeuvre, tauxHoraire, mainOeuvre, autres: lignesFixes.autres,
    fournitures, sousTotal, escompte, total: sousTotal - escompte,
  };
}
export const totalAvantTaxesBon = (bon, tauxHoraireDefaut, heuresDe) => detailTotalBon(bon, tauxHoraireDefaut, heuresDe).total;

// Ce que le bon coûte à l'atelier, pour sa rentabilité : le coûtant des pièces
// vendues, et la main-d'œuvre au vrai taux de chaque employé (coutHoraire :
// celui des Paramètres, à défaut), pas au taux facturé. fixe : une partie est
// un coût inscrit sur la ligne — soumission facturée (heures estimées), ou
// facture comptoir (heures saisies) ; une ligne d'avant ce calcul prend le
// coûtant d'aujourd'hui. { pieces, mainOeuvre, fixe }
export function coutsBon(bon, coutHoraire) {
  const pieces = coutLignesPieces(bon.problemes) + bon.problemes.reduce((s, pr) => s + pr.pieces.reduce((s2, l) => s2 + l.qte * (l.coutant ?? l.piece?.coutant ?? 0), 0), 0);
  const fixe = bon.problemes.reduce((s, pr) => s + (pr.coutMainOeuvreFixe ?? (bon.comptoir && estLigneMainOeuvreFixe(pr) ? coutLigneMainOeuvre(pr, coutHoraire) : 0)), 0);
  const poinconnee = bon.problemes.reduce((s, pr) => s + pr.entreesTemps.filter((t) => t.fin)
    .reduce((s2, t) => s2 + ((new Date(t.fin) - new Date(t.debut)) / 3600000) * (t.employe?.tauxHoraireEmploye || coutHoraire), 0), 0);
  return { pieces, mainOeuvre: fixe + poinconnee, fixe: fixe > 0 };
}
