// Accueil des Soumissions (/secretaire/operations/soumissions) : les
// soumissions en attente en cartes pour le tableau et la liste, les acceptées
// par mois (un dossier passé se charge à son ouverture), la recherche dans
// tout l'historique, et le détail d'une soumission pour l'aperçu. États et
// textes : lib/soumissionsVisuel.js.
import { prisma } from "./prisma";
import { limitesMoisQuebec } from "./temps";
import { cleMoisQuebec, decalerCle, cleJourQuebec } from "./regroupementDates";
import { lireTaux } from "./parametres";
import { correspondRecherche } from "./recherche";
import { estVr } from "./client";
import { tachesRetenues, totauxTaches } from "./approbationCalculs";
import { montantLigne, formaterQte } from "./quantites";
import { derniereVisite, ficheVehicule, photoVehicule } from "./apercuVehicule";
import { etatSoumission, montantSoumission, tauxAcceptation, trierSoumissions } from "./soumissionsVisuel";
import { vignetteTravail } from "./visuelBon";

const ACCEPTEE = { OR: [{ statut: { in: ["ACCEPTEE", "FACTUREE"] } }, { bonId: { not: null } }] };
// Les tâches n'ont pas d'ordre à elles : celui où elles ont été écrites
const TACHES = { orderBy: { id: "asc" }, select: { id: true, description: true, tempsEstime: true, refusee: true, pieces: { orderBy: { id: "asc" }, select: { nom: true, qte: true, prixEstime: true, pieceId: true } } } };
// Sans la signature du client, qui est une image : l'aperçu seulement
const CHAMPS_CARTE = {
  id: true, numero: true, clientNom: true, clientTelephone: true, vehiculeInfo: true, statut: true, bonId: true, reponseClient: true, reponseLe: true, envoyeeLe: true, creeLe: true,
  vehicule: { select: { plaque: true } }, depots: { select: { montant: true } }, taches: TACHES,
};
export const LIMITE_RECHERCHE_SOUMISSIONS = 100;

const enTaux = (t) => ({ tauxHoraire: t.horaire, tpsTaux: t.tps, tvqTaux: t.tvq });

// Bons déjà facturés (facture pas annulée), parmi ceux des soumissions : bonId → numéro
async function facturesDesBons(soumissions) {
  const bonIds = soumissions.map((s) => s.bonId).filter(Boolean);
  const factures = bonIds.length ? await prisma.facture.findMany({ where: { bonId: { in: bonIds }, statut: { not: "ANNULEE" } }, select: { bonId: true, numero: true } }) : [];
  return new Map(factures.map((f) => [f.bonId, f.numero]));
}

async function enCartes(soumissions) {
  const [taux, factures] = await Promise.all([lireTaux(), facturesDesBons(soumissions)]);
  return soumissions.map((s) => {
    const travaux = tachesRetenues(s).map((t) => t.description);
    return {
      id: s.id, numero: s.numero, etat: etatSoumission({ ...s, factureEnVigueur: factures.has(s.bonId) }), client: s.clientNom, telephone: s.clientTelephone || "",
      vehicule: s.vehiculeInfo || "", plaque: s.vehicule?.plaque || "", travail: travaux[0] || "", autres: Math.max(0, travaux.length - 1), vignette: vignetteTravail(travaux, estVr),
      montant: montantSoumission(s, enTaux(taux)), depot: s.depots.reduce((n, d) => n + d.montant, 0), creeLe: s.creeLe, envoyeeLe: s.envoyeeLe, reponseLe: s.reponseLe,
    };
  });
}

// En attente (refusées par le client comprises), les plus pressantes d'abord
export async function soumissionsOuvertes() {
  return trierSoumissions(await enCartes(await prisma.soumission.findMany({ where: { NOT: ACCEPTEE }, select: CHAMPS_CARTE })));
}

const acceptees = async (periode) => enCartes(await prisma.soumission.findMany({ where: { ...ACCEPTEE, creeLe: periode }, select: CHAMPS_CARTE, orderBy: { creeLe: "desc" } }));
// Acceptées d'un mois (« AAAA-MM »), classées au mois où elles ont été créées
export function soumissionsAccepteesDuMois(cleMois) {
  const [an, mois] = cleMois.split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  return acceptees({ gte: debut, lte: fin });
}

// Acceptées des mois passés : [{ cle: "2026-03", nombre }], le plus récent d'abord
export async function moisAnciennesSoumissions(moisCourant = cleMoisQuebec(new Date())) {
  const [an, mois] = moisCourant.split("-").map(Number);
  const anciennes = await prisma.soumission.findMany({ where: { ...ACCEPTEE, creeLe: { lt: limitesMoisQuebec(an, mois).debut } }, select: { creeLe: true } });
  const nombres = new Map();
  for (const s of anciennes) nombres.set(cleMoisQuebec(s.creeLe), (nombres.get(cleMoisQuebec(s.creeLe)) || 0) + 1);
  return [...nombres.keys()].sort().reverse().map((cle) => ({ cle, nombre: nombres.get(cle) }));
}

// Taux d'acceptation des 90 derniers jours et des six derniers mois
export async function chiffresTaux(maintenant = new Date()) {
  const depuis = new Date(`${decalerCle(cleJourQuebec(maintenant), -190)}T00:00:00Z`);
  return tauxAcceptation(await prisma.soumission.findMany({ where: { creeLe: { gte: depuis } }, select: { statut: true, bonId: true, reponseClient: true, creeLe: true } }), maintenant);
}

// Recherche par numéro, client, téléphone ou véhicule (accents et traits
// d'union ignorés), dans tout l'historique : les acceptées, et les ids de
// celles en attente (la page les a déjà)
export async function rechercherSoumissions(texte) {
  const toutes = await prisma.soumission.findMany({
    select: { id: true, numero: true, statut: true, bonId: true, clientNom: true, clientTelephone: true, vehiculeInfo: true, vehicule: { select: { plaque: true } } }, orderBy: { creeLe: "desc" },
  });
  const trouvees = toutes.filter((s) => correspondRecherche(texte, s.numero, s.clientNom, s.clientTelephone, s.vehiculeInfo, s.vehicule?.plaque));
  const estAcceptee = (s) => s.statut === "ACCEPTEE" || s.statut === "FACTUREE" || !!s.bonId; // comme ACCEPTEE
  const ids = trouvees.filter(estAcceptee).map((s) => s.id);
  const acceptees = await enCartes(await prisma.soumission.findMany({ where: { id: { in: ids.slice(0, LIMITE_RECHERCHE_SOUMISSIONS) } }, select: CHAMPS_CARTE, orderBy: { creeLe: "desc" } }));
  return { ouvertes: trouvees.filter((s) => !estAcceptee(s)).map((s) => s.id), acceptees, tronque: ids.length > LIMITE_RECHERCHE_SOUMISSIONS };
}

// Une soumission au complet pour l'aperçu. null si elle n'existe pas.
export async function apercuSoumission(id) {
  const s = await prisma.soumission.findUnique({
    where: { id }, omit: { signatureClient: false }, // masquée par défaut (lib/prisma.js)
    include: {
      taches: TACHES, vehicule: true, client: { select: { telephone: true, courriel: true } },
      depots: { select: { id: true, montant: true, datePaiement: true }, orderBy: { datePaiement: "asc" } },
    },
  });
  if (!s) return null;
  const vehicule = s.vehicule || s.vehiculeDetails || (s.vehiculeInfo ? { modele: s.vehiculeInfo } : null); // ancienne soumission : le véhicule en texte
  const [taux, factures, bon, photo, derniere] = await Promise.all([
    lireTaux(),
    facturesDesBons([s]),
    s.bonId ? prisma.bonTravail.findUnique({ where: { id: s.bonId }, select: { id: true, numero: true } }) : null,
    photoVehicule({ bonId: s.bonId, vehiculeId: s.vehiculeId }),
    derniereVisite(s.vehiculeId, { sauf: s.bonId, avant: s.bonId ? s.creeLe : null }),
  ]);
  const fiche = ficheVehicule(vehicule, vehicule?.kilometrage);
  const { sousTotal, tps, tvq } = totauxTaches(tachesRetenues(s), enTaux(taux));
  const facture = factures.get(s.bonId) || null;
  return {
    id: s.id, numero: s.numero, etat: etatSoumission({ ...s, factureEnVigueur: !!facture }), creeLe: s.creeLe, envoyeeLe: s.envoyeeLe, envoyeeA: s.envoyeeA,
    client: { id: s.clientId, nom: s.clientNom, telephone: s.clientTelephone || s.client?.telephone || "", courriel: s.client?.courriel || "" },
    vehicule: fiche && { ...fiche, libelle: s.vehiculeInfo || fiche.libelle }, photo, derniere,
    reponse: s.reponseClient && { approuvee: s.reponseClient === "APPROUVEE", le: s.reponseLe, nom: s.signataireNom, signature: s.signatureClient, note: s.noteClient, page: s.jetonClient && `/soumission/${s.jetonClient}` },
    taches: s.taches.map((t) => ({
      id: t.id, description: t.description, heures: t.tempsEstime, montant: t.tempsEstime * taux.horaire, refusee: s.reponseClient === "APPROUVEE" && t.refusee,
      pieces: t.pieces.map((p) => ({ nom: p.nom, qte: formaterQte(p.qte), montant: montantLigne(p.qte, p.prixEstime) })),
    })),
    // Pièces de l'inventaire : elles sortent du stock au bon ou à la facture
    duStock: tachesRetenues(s).some((t) => t.pieces.some((p) => p.pieceId && p.qte > 0)),
    totaux: { sousTotal, tps, tvq, total: montantSoumission(s, enTaux(taux)), tauxTps: taux.tps, tauxTvq: taux.tvq },
    depots: s.depots, bon: bon && { ...bon, facture },
  };
}
