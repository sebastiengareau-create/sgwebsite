// Liste des factures (Opérations → Factures) : même principe que la liste des
// bons (lib/listeBons.js). La page ne charge que les factures impayées (toutes,
// peu importe leur âge — c'est la liste de travail) et celles émises ce mois-ci.
// Les mois précédents restent dans leurs dossiers : la page n'en reçoit que
// le nombre et le total par statut, et le contenu d'un dossier est chargé à
// son ouverture (GET /api/factures?mois=…). La recherche fouille tout
// l'historique côté serveur (GET /api/factures?recherche=…).
import { prisma } from "./prisma";
import { limitesMoisQuebec, limitesJourQuebec } from "./temps";
import { cleMoisQuebec, cleJourQuebec } from "./regroupementDates";
import { lireParametres } from "./parametres";
import { ORDRE_TACHES } from "./ordreTaches";
import { nomClientBon } from "./nomClient";
import { libelleVehicule, texteKilometrage } from "./vehicules";
import { lignesFacture, totauxFacture } from "./apercuFacture";
import { idsClientsCorrespondants, idsBonsNomAfficheCorrespondant } from "./clients";

// Seulement ce qu'affichent les cartes de la liste (FacturesClient) : le
// véhicule pour sa vignette dessinée et son libellé
const CHAMPS_LISTE_FACTURES = {
  id: true, numero: true, statut: true, dateEmission: true, datePaiement: true, totalAvecTaxes: true, montantPaye: true, referenceVersement: true, modePaiement: true,
  bon: {
    select: {
      id: true, numero: true, clientNomAffiche: true, vehiculeId: true,
      client: { select: { nom: true } }, vehicule: { select: { annee: true, marque: true, modele: true } },
    },
  },
};

const LIMITE_RECHERCHE_FACTURES = 100;

function debutMoisCourant() {
  const [an, mois] = cleMoisQuebec(new Date()).split("-").map(Number);
  return limitesMoisQuebec(an, mois).debut;
}

// Factures chargées avec la page : impayées, ou émises ce mois-ci
export function facturesDuQuotidien() {
  return prisma.facture.findMany({
    where: { OR: [{ statut: "IMPAYEE" }, { dateEmission: { gte: debutMoisCourant() } }] },
    select: CHAMPS_LISTE_FACTURES,
    orderBy: { dateEmission: "desc" },
  });
}

// Mois précédents qui ont des factures, le plus récent en premier :
// [{ cle: "2026-03", statuts: { PAYEE: { nombre, total }, … } }]
export async function moisAnciensFactures() {
  const factures = await prisma.facture.findMany({
    where: { dateEmission: { lt: debutMoisCourant() } },
    select: { dateEmission: true, statut: true, totalAvecTaxes: true },
  });
  const parMois = new Map();
  for (const f of factures) {
    const cle = cleMoisQuebec(f.dateEmission);
    if (!parMois.has(cle)) parMois.set(cle, {});
    const statuts = parMois.get(cle);
    statuts[f.statut] ||= { nombre: 0, total: 0 };
    statuts[f.statut].nombre += 1;
    statuts[f.statut].total += f.totalAvecTaxes;
  }
  return [...parMois.keys()].sort().reverse().map((cle) => ({ cle, statuts: parMois.get(cle) }));
}

// Factures d'un mois ("YYYY-MM"), tous statuts, pour l'ouverture de son dossier
export function facturesDuMois(cleMois) {
  const [an, mois] = cleMois.split("-").map(Number);
  const { debut, fin } = limitesMoisQuebec(an, mois);
  return prisma.facture.findMany({
    where: { dateEmission: { gte: debut, lte: fin } },
    select: CHAMPS_LISTE_FACTURES,
    orderBy: { dateEmission: "desc" },
  });
}

// Recherche par numéro de facture, numéro de bon ou nom du client (accents
// ignorés), dans tout l'historique
export async function rechercherFactures(texte) {
  const q = texte.trim();
  const contient = { contains: q, mode: "insensitive" };
  const [clientIds, bonIds] = await Promise.all([idsClientsCorrespondants(q), idsBonsNomAfficheCorrespondant(q)]);
  const factures = await prisma.facture.findMany({
    where: { OR: [{ numero: contient }, { bon: { numero: contient } }, { bon: { clientId: { in: clientIds } } }, { bonId: { in: bonIds } }] },
    select: CHAMPS_LISTE_FACTURES,
    orderBy: { dateEmission: "desc" },
    take: LIMITE_RECHERCHE_FACTURES + 1,
  });
  return { factures: factures.slice(0, LIMITE_RECHERCHE_FACTURES), tronque: factures.length > LIMITE_RECHERCHE_FACTURES };
}

// Une facture au complet, pour l'aperçu à côté de la liste : ses lignes et
// ses totaux (lib/apercuFacture.js), ses paiements, et de quoi l'envoyer au
// client. null si elle n'existe pas.
export async function apercuDeFacture(id) {
  const facture = await prisma.facture.findUnique({
    where: { id },
    include: {
      paiements: { orderBy: { datePaiement: "asc" }, select: { id: true, montant: true, modePaiement: true, reference: true, datePaiement: true, depot: { select: { id: true } } } },
      bon: {
        include: {
          client: { select: { nom: true, telephone: true, courriel: true } }, vehicule: true,
          problemes: { orderBy: ORDRE_TACHES, include: { pieces: { include: { piece: { select: { nom: true, numero: true } } } }, entreesTemps: { select: { debut: true, fin: true } } } },
        },
      },
    },
  });
  if (!facture) return null;
  const { bon, paiements } = facture;
  const { tps_taux: tps, tvq_taux: tvq } = await lireParametres(["tps_taux", "tvq_taux"]);
  const kilometrage = bon.kilometrage ?? bon.vehicule?.kilometrage;
  return {
    id: facture.id, numero: facture.numero, statut: facture.statut, dateEmission: facture.dateEmission,
    totalAvecTaxes: facture.totalAvecTaxes, montantPaye: facture.montantPaye,
    bon: { id: bon.id, numero: bon.numero, comptoir: bon.comptoir },
    client: { nom: nomClientBon(bon), telephone: bon.client.telephone, courriel: bon.client.courriel },
    vehicule: bon.vehicule && { libelle: libelleVehicule(bon.vehicule), detail: [bon.vehicule.plaque, kilometrage != null && texteKilometrage(kilometrage)].filter(Boolean).join(" · ") },
    lignes: lignesFacture(bon, facture),
    totaux: { ...totauxFacture(bon, facture), tauxTps: Number(tps || 5), tauxTvq: Number(tvq || 9.975) },
    paiements: paiements.map(({ depot, ...p }) => ({ ...p, depot: !!depot })),
  };
}

// Argent entré : sans le crédit client appliqué ni le coûtant d'un véhicule à
// vendre (aucun argent n'entre), ni les factures annulées
const ARGENT_ENTRE = {
  OR: [{ modePaiement: null }, { modePaiement: { notIn: ["CREDIT_CLIENT", "COUTANT_VEHICULE"] } }],
  facture: { statut: { not: "ANNULEE" } },
};

// Chiffres des cartes de la page : encaissé par mois depuis six mois
// ([{ cle, total }]), facturé et encaissé le mois dernier jusqu'au même jour
// du mois, délai de paiement moyen (jours) des factures payées depuis un an
export async function chiffresFactures(maintenant = new Date()) {
  const [an, mois, jour] = cleJourQuebec(maintenant).split("-").map(Number);
  const cles = Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(an, mois - 6 + i, 1)).toISOString().slice(0, 7));
  const debutDe = (cle) => limitesMoisQuebec(...cle.split("-").map(Number)).debut;
  const [anPrec, moisPrec] = cles[4].split("-").map(Number);
  const jourPrec = Math.min(jour, new Date(Date.UTC(anPrec, moisPrec, 0)).getUTCDate());
  const comparable = { gte: debutDe(cles[4]), lte: limitesJourQuebec(`${cles[4]}-${String(jourPrec).padStart(2, "0")}`).fin };
  const [paiements, facturePrec, payees] = await Promise.all([
    prisma.paiementFacture.findMany({ where: { datePaiement: { gte: debutDe(cles[0]), lte: limitesMoisQuebec(an, mois).fin }, ...ARGENT_ENTRE }, select: { datePaiement: true, montant: true } }),
    prisma.facture.aggregate({ where: { dateEmission: comparable, statut: { not: "ANNULEE" } }, _sum: { totalAvecTaxes: true } }),
    prisma.facture.findMany({
      where: { statut: "PAYEE", totalAvecTaxes: { gt: 0 }, datePaiement: { gte: debutDe(new Date(Date.UTC(an, mois - 12, 1)).toISOString().slice(0, 7)) }, OR: [{ modePaiement: null }, { modePaiement: { not: "COUTANT_VEHICULE" } }] },
      select: { dateEmission: true, datePaiement: true },
    }),
  ]);
  const encaisse = Object.fromEntries(cles.map((cle) => [cle, 0]));
  let encaissePrec = 0;
  for (const p of paiements) {
    encaisse[cleMoisQuebec(p.datePaiement)] += p.montant;
    if (p.datePaiement >= comparable.gte && p.datePaiement <= comparable.lte) encaissePrec += p.montant;
  }
  return {
    encaisse: cles.map((cle) => ({ cle, total: Math.round(encaisse[cle] * 100) / 100 })),
    facturePrec: facturePrec._sum.totalAvecTaxes || 0, encaissePrec,
    delai: payees.length ? payees.reduce((s, f) => s + Math.max(0, f.datePaiement - f.dateEmission), 0) / payees.length / 86400000 : null,
  };
}
