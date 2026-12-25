// Liste des bons facturés (Opérations) : la page charge les bons ouverts
// (lib/tableauBons.js) et, d'ici, ceux facturés ce mois-ci ou depuis sept
// jours, et assez des précédents pour la colonne Facturé du tableau. Les bons
// facturés des mois précédents restent dans leurs dossiers par mois : la page
// n'en reçoit que le nombre, et le contenu d'un dossier est chargé à son
// ouverture (GET /api/bons?mois=…). Sans ça, la page grossirait de tout
// l'historique à chaque visite. La recherche, elle, fouille tout l'historique
// côté serveur (GET /api/bons?recherche=…).
import { prisma } from "./prisma";
import { dateAujourdhuiQuebec, limitesJourQuebec, limitesMoisQuebec } from "./temps";
import { cleMoisQuebec, decalerCle } from "./regroupementDates";
import { idsClientsCorrespondants, idsBonsNomAfficheCorrespondant, idsVehiculesCorrespondants } from "./clients";
import { ORDRE_TACHES } from "./ordreTaches";

// Seulement ce qu'affichent les rangées de la liste (BonsClient)
const CHAMPS_LISTE_BONS = {
  id: true, numero: true, statut: true, datePrevue: true, creeLe: true, comptoir: true, clientNomAffiche: true,
  client: { select: { nom: true } }, vehicule: { select: { annee: true, marque: true, modele: true } },
  facture: { select: { numero: true, statut: true, dateEmission: true, datePaiement: true, totalAvecTaxes: true, montantPaye: true } },
  problemes: { orderBy: ORDRE_TACHES, select: { id: true, description: true, categorieRevenu: true } },
};

export const LIMITE_RECHERCHE_BONS = 100;

// Un bon facturé est classé au mois de sa facture (à défaut : sa date
// prévue, sinon sa création — même règle que dateFacturation côté liste).
function factureEntre(periode) {
  return {
    statut: "TERMINE",
    OR: [
      { facture: { is: { dateEmission: periode } } },
      { facture: { is: null }, datePrevue: periode },
      { facture: { is: null }, datePrevue: null, creeLe: periode },
    ],
  };
}

function debutMoisCourant() {
  const [an, mois] = cleMoisQuebec(new Date()).split("-").map(Number);
  return limitesMoisQuebec(an, mois).debut;
}

// Un bon facturé est daté de sa facture, sinon de sa date prévue ou de sa création
const dateFacturation = (b) => new Date(b.facture?.dateEmission || b.datePrevue || b.creeLe);
async function bonsFactures(periode) {
  const bons = await prisma.bonTravail.findMany({ where: factureEntre(periode), select: CHAMPS_LISTE_BONS });
  return bons.sort((a, b) => dateFacturation(b) - dateFacturation(a));
}

// Bons facturés ce mois-ci et, au début du mois, ceux des sept derniers jours,
// chargés avec la page, le plus récent en premier. S'il y en a moins que
// nécessaire pour que la colonne Facturé soit aussi longue que les autres
// (deux fois le nombre de bons ouverts, 30 au moins), les précédents suivent.
export async function bonsFacturesCourants() {
  const semaine = limitesJourQuebec(decalerCle(dateAujourdhuiQuebec(), -6)).debut;
  const [bons, ouverts] = await Promise.all([bonsFactures({ gte: new Date(Math.min(semaine, debutMoisCourant())) }), prisma.bonTravail.count({ where: { statut: { not: "TERMINE" } } })]);
  const voulus = Math.max(30, 2 * ouverts);
  if (bons.length >= voulus) return bons;
  const deja = new Set(bons.map((b) => b.id));
  const derniers = await prisma.bonTravail.findMany({ where: { statut: "TERMINE", facture: { isNot: null } }, select: CHAMPS_LISTE_BONS, orderBy: { facture: { dateEmission: "desc" } }, take: voulus });
  return [...bons, ...derniers.filter((b) => !deja.has(b.id))].sort((a, b) => dateFacturation(b) - dateFacturation(a));
}

// Mois précédents qui ont des bons facturés : [{ cle: "2026-03", nombre }],
// le plus récent en premier
export async function moisAnciensBons() {
  const avant = { lt: debutMoisCourant() };
  const [factures, sansFacture] = await Promise.all([
    prisma.facture.findMany({ where: { bon: { statut: "TERMINE" }, dateEmission: avant }, select: { dateEmission: true } }),
    prisma.bonTravail.findMany({
      where: { statut: "TERMINE", facture: { is: null }, OR: [{ datePrevue: avant }, { datePrevue: null, creeLe: avant }] },
      select: { datePrevue: true, creeLe: true },
    }),
  ]);
  const nombres = new Map();
  const compter = (date) => {
    const cle = cleMoisQuebec(date);
    nombres.set(cle, (nombres.get(cle) || 0) + 1);
  };
  factures.forEach((f) => compter(f.dateEmission));
  sansFacture.forEach((b) => compter(b.datePrevue || b.creeLe));
  return [...nombres.keys()].sort().reverse().map((cle) => ({ cle, nombre: nombres.get(cle) }));
}

// Bons facturés d'un mois ("YYYY-MM"), pour l'ouverture de son dossier,
// du plus récemment facturé au plus ancien
export function bonsFacturesDuMois(cleMois) {
  const [an, mois] = cleMois.split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  return bonsFactures({ gte: debut, lte: fin });
}

// Recherche par numéro, client ou véhicule (accents et traits d'union
// ignorés), dans tout l'historique
export async function rechercherBons(texte) {
  const q = texte.trim();
  const [clientIds, bonIds, vehiculeIds] = await Promise.all([idsClientsCorrespondants(q), idsBonsNomAfficheCorrespondant(q), idsVehiculesCorrespondants(q)]);
  const bons = await prisma.bonTravail.findMany({
    where: { OR: [{ numero: { contains: q, mode: "insensitive" } }, { clientId: { in: clientIds } }, { id: { in: bonIds } }, { vehiculeId: { in: vehiculeIds } }] },
    select: CHAMPS_LISTE_BONS,
    orderBy: { creeLe: "desc" },
    take: LIMITE_RECHERCHE_BONS + 1,
  });
  return { bons: bons.slice(0, LIMITE_RECHERCHE_BONS), tronque: bons.length > LIMITE_RECHERCHE_BONS };
}
