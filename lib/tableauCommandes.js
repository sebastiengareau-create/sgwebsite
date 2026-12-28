// Commandes de pièces (/secretaire/inventaire/commandes) : toutes les commandes
// avec où en est leur livraison, d'après le délai habituel du fournisseur, les
// bons qui attendent leurs pièces, les pièces à commander, et les réceptions
// des derniers mois. Les règles et les textes sont dans lib/commandesVisuel.js
// et lib/fournisseurVisuel.js.
import { prisma } from "./prisma";
import { estVr } from "./client";
import { dateAujourdhuiQuebec } from "./temps";
import { cleJourQuebec } from "./regroupementDates";
import { estEnAttente } from "./commandesVisuel";
import { suiviLivraison } from "./fournisseurVisuel";
import { debutMois, derniersMois, piecesParFournisseur } from "./tableauInventaire";
import { livraisonsPassees } from "./tableauFournisseurs";
import { vignetteFournisseur } from "./visuelBon";

const FUSEAU = "America/Toronto";
const MAX = 300; // déjà reçues ou annulées ; les autres se retrouvent toujours
const EN_COURS = ["BROUILLON", "ENVOYEE", "RECUE_PARTIELLE"];

const CHAMPS = {
  id: true, numero: true, statut: true, note: true, dateEnvoi: true, creeLe: true, creePar: true, fournisseurId: true, fournisseur: { select: { nom: true } },
  lignes: { orderBy: { id: "asc" }, select: { id: true, pieceId: true, numeroFournisseur: true, qteCommandee: true, qteRecue: true, coutUnitaire: true, piece: { select: { nom: true, numero: true } } } },
  depenses: { orderBy: { creeLe: "asc" }, select: { id: true, montant: true, statut: true, creeLe: true } },
  piecesACommander: { select: { bon: { select: { id: true, numero: true } } } },
};

// Une commande, avec depuis quand (le), les bons qui l'attendent et, en route,
// quand elle devrait arriver (attendue, retard, relance) ; reste et cout de
// chaque ligne : comme dans les Fournisseurs
export function suivreCommande({ piecesACommander, ...c }, delai, aujourdhui = dateAujourdhuiQuebec()) {
  const le = c.dateEnvoi || c.creeLe;
  return {
    ...c, le, delai, bons: [...new Map((piecesACommander || []).map((p) => [p.bon.id, p.bon])).values()], recueLe: c.depenses?.[c.depenses.length - 1]?.creeLe || null,
    lignes: c.lignes.map((l) => ({ ...l, reste: Math.max(0, l.qteCommandee - l.qteRecue), cout: l.coutUnitaire })),
    ...(estEnAttente(c) && suiviLivraison(cleJourQuebec(le), delai, aujourdhui)),
  };
}

// Pour la liste et son PDF. max : combien de celles déjà reçues ou annulées
export async function listerCommandes(max = MAX) {
  const [ouvertes, fermees, livraisonsDe] = await Promise.all([
    prisma.commandeFournisseur.findMany({ where: { statut: { in: EN_COURS } }, select: CHAMPS, orderBy: { creeLe: "desc" } }),
    prisma.commandeFournisseur.findMany({ where: { statut: { notIn: EN_COURS } }, select: CHAMPS, orderBy: { creeLe: "desc" }, take: max }),
    livraisonsPassees(),
  ]);
  const aujourdhui = dateAujourdhuiQuebec();
  return { commandes: [...ouvertes, ...fermees].map((c) => suivreCommande(c, livraisonsDe(c.fournisseurId).delai, aujourdhui)), livraisonsDe };
}

// Réceptions par mois (la facture du fournisseur, taxes comprises), les six
// derniers mois → [{ cle, n, total }]
async function receptionsParMois() {
  const cles = derniersMois();
  const lignes = await prisma.$queryRaw`
    SELECT to_char("creeLe" AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}, 'YYYY-MM') AS cle, COUNT(*)::int AS n, SUM(montant)::float AS total
    FROM "Depense" WHERE "commandeFournisseurId" IS NOT NULL AND "creeLe" >= (${debutMois(cles[0])}::timestamptz AT TIME ZONE 'UTC')
    GROUP BY 1`;
  const parCle = new Map(lignes.map((l) => [l.cle, l]));
  return cles.map((cle) => ({ cle, n: parCle.get(cle)?.n || 0, total: Math.round((parCle.get(cle)?.total || 0) * 100) / 100 }));
}

// → { commandes, fournisseurs (vend : des pièces à nous, d'après l'inventaire
// ou une commande passée), suggestions : les pièces à commander (reste : en
// stock ; qte : combien en commander ; prix : [{ id, cout }] chez chacun), receptions }
export async function chargerCommandes() {
  const [{ commandes, livraisonsDe }, fiches, pieces, categories, receptions] = await Promise.all([
    listerCommandes(),
    prisma.fournisseur.findMany({ orderBy: { nom: "asc" }, select: { id: true, nom: true, telephone: true, courriel: true, actif: true, logo: { select: { ajouteLe: true } } } }),
    piecesParFournisseur(),
    prisma.categorieInventaire.findMany({ select: { code: true, nom: true } }),
    receptionsParMois(),
  ]);
  const nomCategorie = new Map(categories.map((c) => [c.code, c.nom]));
  const siennes = new Map();
  for (const p of pieces) for (const id of p.chez) siennes.set(id, [...(siennes.get(id) || []), { nom: p.nom, categorie: nomCategorie.get(p.categorie) }]);
  const avecCommande = new Set(commandes.map((c) => c.fournisseurId));
  return {
    commandes, receptions,
    fournisseurs: fiches.filter((f) => f.actif || avecCommande.has(f.id)).map(({ logo, ...f }) => ({
      ...f, vend: siennes.has(f.id) || avecCommande.has(f.id), logoLe: logo?.ajouteLe.toISOString() || null, delai: livraisonsDe(f.id).delai,
      image: vignetteFournisseur({ nom: f.nom, pieces: siennes.get(f.id), vendPieces: true }, estVr).image,
    })),
    suggestions: pieces.filter((p) => p.suggestion).map((p) => ({
      id: p.id, nom: p.nom, numero: p.numero, nomCategorie: nomCategorie.get(p.categorie) || "", photoLe: p.photoLe, reste: p.qte, qteMin: p.qteMin, coutant: p.coutant, prix: p.prix,
      qte: p.suggestion.qte, raison: p.suggestion.raison, joursRestants: p.suggestion.joursRestants, parMois: p.suggestion.parMois, fournisseurId: p.suggestion.fournisseurId || null,
    })),
  };
}
