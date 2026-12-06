// Pièces d'une soumission facturée telle quelle (profil
// soumissionFacturerDirect, app/api/soumissions/[id]/facturer) : chacune est
// une tâche du bon avec une ligne de facturation fixe au compte 4010 — pas
// une pièce d'inventaire. À l'écran, à l'impression et dans le PDF, elles
// sont regroupées dans une section « Pièces » au début, avant les tâches,
// comme sur la soumission. Une pièce choisie dans l'inventaire porte en plus
// la pièce du bon sortie du stock (PieceUtilisee, pour le coût des pièces
// vendues) : son montant vient de là, la ligne fixe restant à 0. Ces pièces
// ne s'affichent donc qu'ici, pas dans la liste des pièces du bon. Client et
// serveur.
//
// Pièces hors inventaire : même ligne fixe au compte 4010, ajoutée à la main
// sur un bon (POST /api/bons/[id]/pieces-hors-inventaire) pour une pièce
// achetée pour ce bon seulement — sans fiche ni mouvement de stock. Elle
// porte en plus son coûtant (factureCoutant, unitaire) : à la facture, il va
// au coût des pièces vendues (5000) contre l'inventaire (1200), où l'achat se
// saisit (comptes à payer, poste « Pièces achetées pour un bon (actif) »).

import { montantLigne } from "./quantites";

export const COMPTE_PIECES_SOUMISSION = "4010";

// Filtre Prisma des tâches d'un bon sans ces lignes de pièces — pour les
// écrans où l'on travaille sur les tâches (mécaniciens, envois)
export const TACHES_SEULEMENT = { categorieRevenu: { not: COMPTE_PIECES_SOUMISSION } };

export function estLignePieceSoumission(probleme) {
  return probleme.categorieRevenu === COMPTE_PIECES_SOUMISSION;
}

// { pieces, taches } : les lignes de pièces d'abord, les vraies tâches ensuite
export function separerPiecesSoumission(problemes) {
  return {
    pieces: problemes.filter(estLignePieceSoumission),
    taches: problemes.filter((pr) => !estLignePieceSoumission(pr)),
  };
}

// Ligne affichée : nom de la pièce, quantité telle qu'entrée (0 compris)
export function ligneDePieceSoumission(pr) {
  const lignes = pr.pieces || [];
  if (lignes.length > 0) {
    const qte = lignes.reduce((s, l) => s + l.qte, 0);
    const total = lignes.reduce((s, l) => s + montantLigne(l.qte, l.prix), 0);
    return { id: pr.id, nom: pr.description, numero: lignes[0].piece?.numero, qte, prix: qte ? total / qte : lignes[0].prix, total };
  }
  const qte = pr.factureQte ?? 1;
  const prix = pr.facturePrixUnitaire || 0;
  // Retour d'une pièce hors inventaire (lib/retours.js) — sans flèche : absente des polices du PDF
  const nom = pr.retourDeProblemeId ? `Retour : ${pr.description} (facture ${pr.retourFacture})${pr.defectueuse ? " — défectueuse" : ""}` : pr.description;
  return { id: pr.id, nom, qte, prix, total: montantLigne(qte, prix), coutant: pr.factureCoutant ?? null };
}

// Montant facturé d'une ligne fixe (prix unitaire × quantité), arrondi au
// cent comme les lignes de pièces (lib/quantites.js)
export function montantLigneFixe(pr) {
  return montantLigne(pr.factureQte ?? 1, pr.facturePrixUnitaire || 0);
}

// Main-d'œuvre à prix fixe (compte 4000) : heures × taux saisis sur la ligne
// plutôt que poinçonnés — tâches d'une soumission facturée, lignes de service
// d'une facture comptoir. Même numéro que COMPTE_MAIN_OEUVRE de
// lib/comptabilite.js (non importable ici : ce module charge Prisma).
export const COMPTE_MAIN_OEUVRE_FIXE = "4000";

export function estLigneMainOeuvreFixe(probleme) {
  return probleme.categorieRevenu === COMPTE_MAIN_OEUVRE_FIXE;
}

// Coût de la main-d'œuvre d'une ligne de service d'une facture comptoir :
// heures × coûtant horaire des Paramètres (cout_horaire_mecanicien), pour la
// rentabilité et la marge — figé sur la ligne (coutMainOeuvreFixe) à la
// saisie, comme une soumission facturée. Null pour un autre poste.
export function coutLigneMainOeuvre(ligne, coutHoraire) {
  if (ligne.categorieRevenu !== COMPTE_MAIN_OEUVRE_FIXE) return null;
  const cout = (ligne.factureQte ?? 1) * (Number(coutHoraire) || 0);
  return Math.round(cout * 100) / 100;
}

// Lignes fixes d'un bon pas encore facturé : { pieces, mainOeuvre,
// heuresMainOeuvre, autres } — les pièces (compte 4010) comptent avec les
// pièces de la facture, la main-d'œuvre à prix fixe (compte 4000) avec la
// main-d'œuvre (sa quantité en heures), les autres postes (remorquage,
// alignement…) dans les autres revenus
export function totauxLignesFixes(problemes) {
  const totaux = { pieces: 0, mainOeuvre: 0, heuresMainOeuvre: 0, autres: 0 };
  for (const pr of problemes) {
    if ((pr.categorieRevenu || "MAIN_OEUVRE") === "MAIN_OEUVRE") continue;
    if (estLigneMainOeuvreFixe(pr)) {
      totaux.mainOeuvre += montantLigneFixe(pr);
      totaux.heuresMainOeuvre += pr.factureQte ?? 1;
    } else {
      totaux[estLignePieceSoumission(pr) ? "pieces" : "autres"] += montantLigneFixe(pr);
    }
  }
  return totaux;
}

// Ligne de service d'une facture comptoir (lib/comptoir.js) : une ligne à
// prix fixe sur un poste de revenu autre que les pièces — main-d'œuvre à
// prix fixe (4000), remorquage, alignement, autre… Les tâches au poste
// Main-d'œuvre par défaut (facturées sur les poinçons) n'en sont pas.
export function estLigneService(probleme) {
  const cat = probleme.categorieRevenu || "MAIN_OEUVRE";
  return cat !== "MAIN_OEUVRE" && cat !== COMPTE_PIECES_SOUMISSION;
}

// Facture comptoir imprimée : ligne au poste Main-d'œuvre sans rien à
// montrer — sa « Vente au comptoir » sans temps ni note, quand ses pièces sont
// dans leur propre section (piecesSousLaLigne faux) ou qu'elle n'en a pas
export function ligneComptoirVide(probleme, piecesSousLaLigne) {
  return (probleme.categorieRevenu || "MAIN_OEUVRE") === "MAIN_OEUVRE" && !probleme.notes
    && !(probleme.entreesTemps || []).some((t) => t.fin)
    && !(piecesSousLaLigne && (probleme.pieces || []).length > 0);
}

// Ligne de service envoyée par la facture comptoir → { data } ou { erreur } :
// description, poste (numéro du compte de revenu — vérifié à part contre le
// plan comptable, qui donne le nom imprimé devant la quantité et le prix),
// quantité (heures pour la main-d'œuvre) et prix unitaire.
export function lireLigneService(body) {
  const description = String(body.description || "").trim();
  if (!description) return { erreur: "Description requise." };
  const poste = String(body.poste || "").trim();
  if (!poste || poste === "MAIN_OEUVRE" || poste === COMPTE_PIECES_SOUMISSION) return { erreur: "Choisis un poste." };
  const nombre = (v) => Number(String(v ?? "").replace(",", "."));
  const qte = nombre(body.qte);
  const prix = nombre(body.prix);
  if (!Number.isFinite(qte) || qte <= 0) return { erreur: poste === COMPTE_MAIN_OEUVRE_FIXE ? "Nombre d'heures invalide." : "Quantité invalide." };
  if (!Number.isFinite(prix) || prix < 0) return { erreur: poste === COMPTE_MAIN_OEUVRE_FIXE ? "Taux horaire invalide." : "Prix unitaire invalide." };
  return { data: { description, categorieRevenu: poste, factureQte: qte, facturePrixUnitaire: prix } };
}

// Coûtant des pièces hors inventaire d'un bon (factureCoutant × quantité)
export function coutLignesPieces(problemes) {
  return problemes
    .filter(estLignePieceSoumission)
    .reduce((s, pr) => s + (pr.factureCoutant || 0) * (pr.factureQte ?? 1), 0);
}

// Pièce hors inventaire envoyée par le formulaire du bon → { data } (champs
// de la ligne) ou { erreur } : description, quantité, prix de vente unitaire
// et coûtant unitaire (facultatif).
export function lirePieceHorsInventaire(body) {
  const description = String(body.description || "").trim();
  if (!description) return { erreur: "Description requise." };
  const nombre = (v) => Number(String(v ?? "").replace(",", "."));
  const qte = nombre(body.qte);
  const prix = nombre(body.prix);
  const coutant = String(body.coutant ?? "").trim() === "" ? null : nombre(body.coutant);
  if (!Number.isFinite(qte) || qte <= 0) return { erreur: "Quantité invalide." };
  if (!Number.isFinite(prix) || prix < 0) return { erreur: "Prix de vente invalide." };
  if (coutant !== null && (!Number.isFinite(coutant) || coutant < 0)) return { erreur: "Coûtant invalide." };
  return { data: { description, factureQte: qte, facturePrixUnitaire: prix, factureCoutant: coutant } };
}
