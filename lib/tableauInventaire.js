// Inventaire (/secretaire/inventaire) : toutes les pièces avec ce qui leur
// arrive — en commande, reçues ces derniers jours, ventes récentes —, les
// ventes des six derniers mois, et le détail d'une pièce pour l'aperçu. Les
// règles et les textes sont dans lib/inventaireVisuel.js.
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { limitesMoisQuebec } from "./temps";
import { cleMoisQuebec } from "./regroupementDates";
import { STATUTS_EN_ATTENTE, resteARecevoir } from "./commandesFournisseurs";
import { coutPrevu, fournisseurPropose, ventesRecentes } from "./reapprovisionnement";
import { JOURS_RECUE, piecesEtat, situationPiece } from "./inventaireVisuel";

const FUSEAU = "America/Toronto";
const NB_MOIS = 6;
const SORTIES = { in: ["VENTE", "RETOUR"] };

const CHAMPS = {
  id: true, nom: true, numero: true, autresNumeros: true, codeBarre: true, qte: true, qteMin: true, qteMax: true, emplacement: true, prix: true, coutant: true, categorie: true,
  fournisseurId: true, fraction: true, actif: true, estKit: true, fournisseur: { select: { nom: true } }, photo: { select: { ajouteeLe: true } },
  fournisseurs: { select: { numeroFournisseur: true, fournisseurId: true, coutant: true, fournisseur: { select: { nom: true } } } },
};

// Les six derniers mois, celui en cours compris : [« 2026-07 », …]
export function derniersMois(maintenant = new Date(), nb = NB_MOIS) {
  const [an, mois] = cleMoisQuebec(maintenant).split("-").map(Number);
  return Array.from({ length: nb }, (_, i) => new Date(Date.UTC(an, mois - nb + i, 15)).toISOString().slice(0, 7));
}
export const debutMois = (cle) => { const [an, mois] = cle.split("-").map(Number); return limitesMoisQuebec(an, mois).debut; };

// Pièces sorties par mois (ventes moins retours) : quantité, et valeur au prix
// de vente de leur fiche → [{ cle, qte, total }], du plus ancien au plus récent
async function sortiesParMois(cles, pieceId) {
  const lignes = await prisma.$queryRaw`
    SELECT to_char(m."creeLe" AT TIME ZONE 'UTC' AT TIME ZONE ${FUSEAU}, 'YYYY-MM') AS cle, SUM(-m.qte)::float AS qte, SUM(-m.qte * p.prix)::float AS total
    FROM "MouvementInventaire" m JOIN "Piece" p ON p.id = m."pieceId"
    WHERE m.type IN ('VENTE', 'RETOUR') AND m."creeLe" >= (${debutMois(cles[0])}::timestamptz AT TIME ZONE 'UTC') ${pieceId ? Prisma.sql`AND m."pieceId" = ${pieceId}` : Prisma.empty}
    GROUP BY 1`;
  const parCle = new Map(lignes.map((l) => [l.cle, l]));
  return cles.map((cle) => ({ cle, qte: Math.max(0, Math.round((parCle.get(cle)?.qte || 0) * 10) / 10), total: Math.max(0, Math.round((parCle.get(cle)?.total || 0) * 100) / 100) }));
}

// Ce qui arrive aux pièces (ou à une seule) → (piece) => { attendue, recue,
// vendues, etat, suggestion, sansVente } ; seulement ce qui s'applique, pour
// ne pas alourdir une page de milliers de pièces
async function lireFaits(pieceId) {
  const de = pieceId ? { pieceId } : {};
  const maintenant = new Date();
  const [lignes, premiers, ventes, receptions, recues, vendues, { venduParPiece, jours }] = await Promise.all([
    prisma.ligneCommandeFournisseur.findMany({
      where: { ...de, commande: { statut: { in: ["BROUILLON", ...STATUTS_EN_ATTENTE] } } },
      select: { pieceId: true, qteCommandee: true, qteRecue: true, coutUnitaire: true, commande: { select: { id: true, numero: true, statut: true, dateEnvoi: true, creeLe: true } } },
      orderBy: { commande: { creeLe: "asc" } },
    }),
    prisma.mouvementInventaire.groupBy({ by: ["pieceId"], where: de, _min: { creeLe: true } }),
    prisma.mouvementInventaire.groupBy({ by: ["pieceId"], where: { ...de, type: "VENTE", qte: { lt: 0 } }, _max: { creeLe: true } }),
    prisma.mouvementInventaire.groupBy({ by: ["pieceId"], where: { ...de, type: "RECEPTION" }, _max: { creeLe: true } }),
    prisma.mouvementInventaire.groupBy({ by: ["pieceId"], where: { ...de, type: "RECEPTION", creeLe: { gte: new Date(maintenant - JOURS_RECUE * 86400000) } }, _sum: { qte: true } }),
    prisma.mouvementInventaire.groupBy({ by: ["pieceId"], where: { ...de, type: SORTIES, creeLe: { gte: debutMois(cleMoisQuebec(maintenant)) } }, _sum: { qte: true } }),
    ventesRecentes(prisma, pieceId),
  ]);

  const attendues = new Map();
  for (const l of lignes) {
    const reste = resteARecevoir(l);
    if (reste <= 0) continue;
    const brouillon = l.commande.statut === "BROUILLON";
    const a = attendues.get(l.pieceId) || { envoyee: 0, brouillon: 0, valeur: 0, le: null, commandes: [] };
    a[brouillon ? "brouillon" : "envoyee"] += reste;
    a.valeur += reste * l.coutUnitaire;
    if (!brouillon && !a.le) a.le = l.commande.dateEnvoi || l.commande.creeLe;
    a.commandes.push({ id: l.commande.id, numero: l.commande.numero, brouillon, reste });
    attendues.set(l.pieceId, a);
  }
  const par = (groupes, lire) => new Map(groupes.map((g) => [g.pieceId, lire(g)]));
  const premier = par(premiers, (g) => g._min.creeLe);
  const vente = par(ventes, (g) => g._max.creeLe);
  const reception = par(receptions, (g) => g._max.creeLe);
  const recue = par(recues, (g) => g._sum.qte || 0);
  const vendue = par(vendues, (g) => Math.round(-(g._sum.qte || 0) * 10) / 10);

  return (piece) => {
    const attendue = attendues.get(piece.id);
    const { etat, suggestion, sansVente } = situationPiece(piece, {
      attendue, recue: recue.get(piece.id) || 0, vendu: venduParPiece[piece.id] || 0, jours,
      derniereVente: vente.get(piece.id), derniereReception: reception.get(piece.id), premierMouvement: premier.get(piece.id),
    }, maintenant);
    const chez = suggestion && fournisseurPropose(piece);
    return {
      ...(etat && { etat }), ...(attendue && { attendue }), ...(sansVente && { sansVente }),
      ...(suggestion && { suggestion: { ...suggestion, fournisseurId: chez, cout: coutPrevu(piece, chez) } }),
      ...(recue.get(piece.id) > 0 && { recue: { qte: recue.get(piece.id), le: reception.get(piece.id) } }),
      ...(vendue.get(piece.id) > 0 && { vendues: vendue.get(piece.id) }),
      rythme: { vendu: venduParPiece[piece.id] || 0, jours },
    };
  };
}

const alleger = ({ photo, estKit, ...p }) => ({ ...p, photoLe: photo?.ajouteeLe.toISOString() || null }); // eslint-disable-line no-unused-vars

// Toutes les pièces (sans les kits), par numéro, et les ventes de six mois
export async function chargerInventaire() {
  const [pieces, faits, mois] = await Promise.all([
    prisma.piece.findMany({ where: { estKit: false }, select: CHAMPS, orderBy: { numero: "asc" } }),
    lireFaits(),
    sortiesParMois(derniersMois()),
  ]);
  return {
    pieces: pieces.map((p) => {
      const { rythme, ...f } = faits(p); // eslint-disable-line no-unused-vars -- le rythme : dans l'aperçu seulement
      return { ...alleger(p), ...f };
    }),
    mois,
  };
}

// Pour les Fournisseurs et les Commandes : les pièces actives (sans les kits),
// chez qui elles se prennent (chez) et, pour celles à commander, combien et à
// quel prix chez chacun
export async function piecesParFournisseur() {
  const [pieces, faits] = await Promise.all([prisma.piece.findMany({ where: { estKit: false, actif: true }, select: CHAMPS, orderBy: { numero: "asc" } }), lireFaits()]);
  return pieces.map((p) => {
    const { etat, suggestion } = faits(p);
    return {
      id: p.id, nom: p.nom, numero: p.numero, categorie: p.categorie, qte: p.qte, chez: [...new Set([p.fournisseurId, ...p.fournisseurs.map((f) => f.fournisseurId)].filter(Boolean))],
      ...(etat === "COMMANDER" && {
        suggestion, photoLe: p.photo?.ajouteeLe.toISOString() || null, qteMin: p.qteMin, coutant: p.coutant ?? 0,
        prix: p.fournisseurs.filter((f) => f.coutant != null).map((f) => ({ id: f.fournisseurId, cout: f.coutant })),
      }),
    };
  });
}

// Pour la Vue d'ensemble : celles à commander, la plus pressante d'abord
export async function piecesACommander() {
  const [pieces, faits] = await Promise.all([prisma.piece.findMany({ where: { estKit: false, actif: true }, select: CHAMPS }), lireFaits()]);
  return piecesEtat(pieces.map((p) => ({ ...alleger(p), ...faits(p) })), "COMMANDER")
    .map((p) => ({ id: p.id, nom: p.nom, numero: p.numero, categorie: p.categorie, photoLe: p.photoLe, qte: p.qte, qteMin: p.qteMin, aCommander: p.suggestion.qte, jours: p.suggestion.joursRestants }));
}

// Kits (lib/kits.js), avec le stock et le coûtant de leurs pièces
export const chargerKits = () => prisma.piece.findMany({
  where: { estKit: true }, orderBy: { nom: "asc" },
  select: {
    id: true, nom: true, numero: true, autresNumeros: true, codeBarre: true, prix: true, categorie: true, actif: true,
    composantsKit: { select: { pieceId: true, qte: true, coutHoraire: true, piece: { select: { qte: true, coutant: true } } } },
  },
});

// Une pièce au complet pour l'aperçu : ce qui lui arrive, ses derniers
// mouvements et ses ventes par mois. null si elle n'existe pas (ou est un kit).
export async function apercuPiece(id) {
  const [piece, faits, mois] = await Promise.all([
    prisma.piece.findUnique({
      where: { id },
      select: { ...CHAMPS, mouvements: { take: 4, orderBy: { creeLe: "desc" }, select: { id: true, type: true, qte: true, note: true, creeLe: true } }, dansKits: { select: { kit: { select: { id: true, nom: true } } } } },
    }),
    lireFaits(id),
    sortiesParMois(derniersMois(), id),
  ]);
  return !piece || piece.estKit ? null : { ...alleger(piece), ...faits(piece), mois };
}
