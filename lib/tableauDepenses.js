// Comptes à payer (/gerant/comptabilite/comptes-a-payer) : les factures
// impayées en cartes pour le tableau et la liste, les payées par mois de
// paiement (un dossier passé se charge à son ouverture), la recherche dans
// tout l'historique, et le détail d'une facture pour l'aperçu. Tranches et
// textes : lib/comptesAPayerVisuel.js.
import { prisma } from "./prisma";
import { limitesMoisQuebec } from "./temps";
import { cleMoisQuebec } from "./regroupementDates";
import { CODE_CATEGORIE_INVENTAIRE } from "./comptabilite";
import { correspondRecherche } from "./recherche";
import { estVr } from "./client";
import { trierParUrgence } from "./comptesAPayerVisuel";
import { FICHIERS_EN_ORDRE } from "./fichiersDepense";
import { vignetteDepense } from "./visuelBon";

export const LIGNES_DEPENSE = { orderBy: { id: "asc" }, select: { id: true, montant: true, description: true, pieceId: true, qteRecue: true, categorieDepenseId: true, categorieDepense: { select: { code: true, nom: true } }, piece: { select: { id: true, nom: true, numero: true } } } };
const CHAMPS_CARTE = {
  id: true, statut: true, fournisseurId: true, fournisseur: { select: { nom: true } }, description: true, montant: true, dateFacture: true, dateEcheance: true, datePaiement: true,
  modePaiement: true, referenceVersement: true, commandeFournisseurId: true, lignes: LIGNES_DEPENSE,
};
export const LIMITE_RECHERCHE_DEPENSES = 100;
const PIECES = [CODE_CATEGORIE_INVENTAIRE, "PIECES_POUR_BON"]; // postes de pièces (lib/comptabilite.js)

const postes = (d) => [...new Set(d.lignes.map((l) => l.categorieDepense.nom))];
// Une facture de pièces ? et ses mots, d'où vient sa vignette
export const estDePieces = (d) => !!d.commandeFournisseurId || d.lignes.some((l) => l.pieceId || PIECES.includes(l.categorieDepense.code));
export const motsDepense = (d) => [d.description, ...d.lignes.flatMap((l) => [l.piece?.nom, l.description]), ...postes(d)];
const vignette = (d) => vignetteDepense([...motsDepense(d), d.fournisseur.nom], { vr: estVr, pieces: estDePieces(d) });
const enCarte = ({ lignes, commandeFournisseurId, ...d }) => ({ ...d, postes: postes({ lignes }).join(", "), vignette: vignette({ ...d, lignes, commandeFournisseurId }) });

const PAYEES = { statut: { not: "IMPAYEE" } };
// Payées pendant une période ; sans date de paiement (très vieilles factures) : à leur date de facture
const payeesPendant = (periode) => ({ ...PAYEES, OR: [{ datePaiement: periode }, { datePaiement: null, dateFacture: periode }] });
const RECENTES = [{ datePaiement: { sort: "desc", nulls: "last" } }, { dateFacture: "desc" }, { id: "asc" }];

// Toutes les factures impayées, la plus urgente d'abord
export async function depensesAPayer() {
  return (await prisma.depense.findMany({ where: { statut: "IMPAYEE" }, select: CHAMPS_CARTE })).map(enCarte).sort(trierParUrgence);
}

// Factures payées pendant un mois (« AAAA-MM »), la plus récente d'abord
export async function depensesPayeesDuMois(cleMois) {
  const [an, mois] = cleMois.split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  return (await prisma.depense.findMany({ where: payeesPendant({ gte: debut, lte: fin }), select: CHAMPS_CARTE, orderBy: RECENTES })).map(enCarte);
}

// Mois où des factures ont été payées, celui en cours compris :
// [{ cle: "2026-03", nombre, total }], le plus récent d'abord
export async function moisDePaiement() {
  const mois = new Map();
  for (const d of await prisma.depense.findMany({ where: PAYEES, select: { datePaiement: true, dateFacture: true, montant: true } })) {
    const cle = cleMoisQuebec(d.datePaiement || d.dateFacture);
    const m = mois.get(cle) || { cle, nombre: 0, total: 0 };
    m.nombre += 1;
    m.total += d.montant;
    mois.set(cle, m);
  }
  return [...mois.values()].map((m) => ({ ...m, total: Math.round(m.total * 100) / 100 })).sort((a, b) => b.cle.localeCompare(a.cle));
}

// Recherche par fournisseur, description, poste, pièce, commande, référence de
// paiement ou montant, dans tout l'historique ou chez un seul fournisseur :
// les payées, et les ids des impayées (la page les a déjà)
export async function rechercherDepenses(texte, fournisseurId = null) {
  const toutes = await prisma.depense.findMany({
    where: fournisseurId ? { fournisseurId } : {},
    select: {
      id: true, statut: true, description: true, referenceVersement: true, montant: true, fournisseur: { select: { nom: true } }, commandeFournisseur: { select: { numero: true } },
      lignes: { select: { description: true, categorieDepense: { select: { nom: true } }, piece: { select: { nom: true, numero: true } } } },
    },
    orderBy: RECENTES,
  });
  const trouvees = toutes.filter((d) => correspondRecherche(texte, d.fournisseur.nom, d.description, d.referenceVersement, d.commandeFournisseur?.numero, d.montant.toFixed(2),
    d.lignes.flatMap((l) => [l.description, l.categorieDepense.nom, l.piece?.nom, l.piece?.numero])));
  const ids = trouvees.filter((d) => d.statut !== "IMPAYEE").map((d) => d.id);
  const payees = await prisma.depense.findMany({ where: { id: { in: ids.slice(0, LIMITE_RECHERCHE_DEPENSES) } }, select: CHAMPS_CARTE, orderBy: RECENTES });
  return { ouvertes: trouvees.filter((d) => d.statut === "IMPAYEE").map((d) => d.id), payees: payees.map(enCarte), nombre: ids.length, tronque: ids.length > LIMITE_RECHERCHE_DEPENSES };
}

// Une facture au complet pour l'aperçu. null si elle n'existe pas.
export async function apercuDepense(id) {
  const d = await prisma.depense.findUnique({
    where: { id },
    include: {
      lignes: LIGNES_DEPENSE, fichiers: FICHIERS_EN_ORDRE, fournisseur: { select: { id: true, nom: true, telephone: true, courriel: true } },
      compteTresorerie: { select: { nom: true } }, commandeFournisseur: { select: { id: true, numero: true } },
    },
  });
  return d && { ...d, postes: postes(d).join(", "), vignette: vignette(d) };
}
