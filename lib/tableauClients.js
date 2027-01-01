// Accueil des Clients (/secretaire/clients) : chacun avec sa situation — son
// prochain rendez-vous, ses bons ouverts, ce qu'il doit, ses véhicules à
// relancer — et ce qu'il a payé cette année. Des milliers de clients : ce qui
// est vide n'est pas envoyé, et le détail de celui de l'aperçu se charge à
// part. Les règles et les textes sont dans lib/clientsVisuel.js.
import { prisma } from "./prisma";
import { ficheVehicule, genreDe } from "./apercuVehicule";
import { nomVehicule, arriveeBon, clientDuRendezVous, delaiPaiement, estAttendu, indexParNom, payeParAnnee, rythmeVisites, vehiculeDuRendezVous, visitesDe } from "./clientsVisuel";
import { obtenirInfosEntreprise } from "./config";
import { courrielConfigure } from "./courrielDocuments";
import { soldeFacture } from "./facturesVisuel";
import { ORDRE_TACHES } from "./ordreTaches";
import { lireParametre } from "./parametres";
import { urlPhotoArrivee } from "./photosArrivee";
import { lireReglagesRappels, texteRappel, vehiculesARelancer } from "./rappelsEntretien";
import { cleJourQuebec } from "./regroupementDates";
import { tachesDuBon } from "./suiviBon";
import { bonsOuverts } from "./tableauBons";
import { dateAujourdhuiQuebec, limitesJourQuebec } from "./temps";

const r2 = (n) => Math.round(n * 100) / 100;
const sansVides = (objet) => Object.fromEntries(Object.entries(objet).filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false && !(Array.isArray(v) && !v.length)));
function grouper(liste, cle) {
  const groupes = new Map();
  for (const x of liste) groupes.set(cle(x), [...(groupes.get(cle(x)) || []), x]);
  return groupes;
}

// Payé depuis le 1er janvier, par client (d'après la date de la facture)
const payeCetteAnnee = (debut) => prisma.$queryRaw`
  SELECT b."clientId" AS id, SUM(CASE WHEN f.statut = 'PAYEE' THEN f."totalAvecTaxes" ELSE f."montantPaye" END)::float AS total
  FROM "Facture" f JOIN "BonTravail" b ON b.id = f."bonId"
  WHERE f.statut <> 'ANNULEE' AND f."dateEmission" >= (${debut}::timestamptz AT TIME ZONE 'UTC')
  GROUP BY 1`;

// La plus récente photo de l'extérieur de chaque véhicule, comme dans
// photoVehicule (lib/apercuVehicule.js) — son adresse, pas l'image
export const photosVehicules = () => prisma.$queryRaw`
  SELECT DISTINCT ON (b."vehiculeId") b."vehiculeId" AS id, p."bonId", p.position, p."ajouteeLe" AS prise
  FROM "PhotoArrivee" p JOIN "BonTravail" b ON b.id = p."bonId"
  WHERE p.position LIKE 'COIN%' AND b."vehiculeId" IS NOT NULL
  ORDER BY b."vehiculeId", p."ajouteeLe" DESC, p.position`;
export const adressePhoto = (p) => urlPhotoArrivee(p.bonId, p.position, p.prise.toISOString());

// Les rendez-vous à partir d'aujourd'hui, sans les annulés ni ceux déjà passés
// par un bon
const CHAMPS_RDV = {
  id: true, clientId: true, clientNom: true, clientTelephone: true, clientCourriel: true, bonId: true, statut: true, source: true, date: true, dureeMinutes: true,
  motif: true, taches: true, vehiculeInfo: true, vehiculeDetails: true, employe: { select: { nom: true } },
};
const rendezVousAVenir = (debut) => prisma.rendezVous.findMany({ where: { statut: { not: "ANNULE" }, date: { gte: debut } }, select: CHAMPS_RDV, orderBy: { date: "asc" } });

// → { clients, delai : mois sans visite avant de relancer, mois : les douze
// derniers (« AAAA-MM »), sansDossier : rendez-vous à venir de personnes qui
// n'ont pas encore de dossier } ; seul : l'identifiant du seul client à
// charger (sa fiche complète)
export async function chargerClients(seul) {
  const maintenant = new Date();
  const aujourdhui = dateAujourdhuiQuebec();
  const [an, moisCourant] = aujourdhui.split("-").map(Number);
  const [{ mois: delai }, calendrier] = await Promise.all([lireReglagesRappels(), lireParametre("module_calendrier")]);
  const [clients, ouverts, rendezVous, impayees, relances, payes, photos] = await Promise.all([
    prisma.client.findMany({
      where: { id: seul },
      select: {
        id: true, numero: true, nom: true, telephone: true, courriel: true, adresse: true, ville: true, codePostal: true, garantieProlongee: true, creeLe: true,
        vehicules: { select: { id: true, annee: true, marque: true, modele: true, version: true, niv: true, plaque: true }, orderBy: { creeLe: "desc" } },
      },
    }),
    bonsOuverts({ travaux: true }),
    calendrier === "inactif" ? [] : rendezVousAVenir(limitesJourQuebec(aujourdhui).debut),
    prisma.facture.findMany({
      where: { statut: "IMPAYEE", totalAvecTaxes: { gt: 0 }, bon: { clientId: seul } }, orderBy: { dateEmission: "asc" }, // un retour (négatif) : rien à recevoir
      select: { id: true, numero: true, dateEmission: true, totalAvecTaxes: true, montantPaye: true, bon: { select: { clientId: true, vehiculeId: true } } },
    }),
    vehiculesARelancer({ mois: delai, clientId: seul }),
    payeCetteAnnee(limitesJourQuebec(`${an}-01-01`).debut),
    photosVehicules(),
  ]);

  // Ses bons ouverts : là, ou seulement prévus. Ceux du comptoir et des
  // véhicules à vendre ne sont pas des visites.
  const visites = ouverts.filter((b) => !b.comptoir && !b.interne);
  const bons = grouper(visites.filter((b) => !estAttendu(b, maintenant)).map((b) => ({
    clientId: b.clientId, ...sansVides({ id: b.id, numero: b.numero, etat: b.etat, arrivee: arriveeBon(b, maintenant), vehiculeId: b.vehiculeId, montant: r2(b.montant), estime: b.estEstime, bo: b.bo, travaux: b.travaux }),
  })), (b) => b.clientId);
  const rdvDuBon = new Map(rendezVous.filter((r) => r.bonId).map((r) => [r.bonId, r]));
  const duRdv = (r) => ({ duree: r.dureeMinutes, qui: r.employe?.nom, web: r.source === "WEB" });
  const attendus = visites.filter((b) => estAttendu(b, maintenant)).map((b) => ({
    clientId: b.clientId, ...sansVides({ ...(rdvDuBon.has(b.id) && duRdv(rdvDuBon.get(b.id))), date: b.datePrevue, motif: b.travaux[0]?.nom || "Bon planifié", taches: b.travaux.slice(1).map((t) => t.nom), vehiculeId: b.vehiculeId, bonId: b.id, bon: b.numero }),
  }));

  // Un rendez-vous pris en ligne n'est relié à personne : on reconnaît le
  // client à son nom et à son téléphone ou son courriel
  const parId = new Map(clients.map((c) => [c.id, c])), anonymes = rendezVous.some((r) => !r.clientId && !r.bonId);
  const noms = indexParNom(!seul || !anonymes ? clients : await prisma.client.findMany({ select: { id: true, nom: true, telephone: true, courriel: true } }));
  let sansDossier = 0;
  for (const r of rendezVous) {
    if (r.bonId || r.statut !== "CONFIRME") continue;
    const client = parId.get(r.clientId) || (r.clientId ? null : clientDuRendezVous(r, noms));
    if (!client || !parId.has(client.id)) { sansDossier += 1; continue; }
    const vehicule = vehiculeDuRendezVous(r.vehiculeDetails, r.vehiculeInfo, client.vehicules);
    const ecrit = !vehicule && (r.vehiculeDetails || r.vehiculeInfo) && sansVides({ ...r.vehiculeDetails, ...(!nomVehicule(r.vehiculeDetails) && { modele: r.vehiculeInfo }), genre: genreDe(r.vehiculeDetails || { modele: r.vehiculeInfo }) });
    attendus.push({ clientId: client.id, ...sansVides({ id: r.id, ...duRdv(r), date: r.date, motif: r.motif, taches: r.taches, vehiculeId: vehicule?.id, vehicule: ecrit }) });
  }
  const parClient = grouper(attendus.sort((a, b) => new Date(a.date) - new Date(b.date)), (a) => a.clientId);

  const du = grouper(impayees.map((f) => ({ clientId: f.bon.clientId, id: f.id, numero: f.numero, dateEmission: f.dateEmission, solde: soldeFacture(f), vehiculeId: f.bon.vehiculeId })).filter((f) => f.solde > 0.005), (f) => f.clientId);
  const loin = grouper(relances.map((v) => ({
    clientId: v.client.id, ...sansVides({ id: v.id, visite: v.derniereVisite, km: v.kilometrage, bonId: v.bon.id, travail: v.bon.travaux[0], etat: v.etat, points: v.aSurveiller.map((p) => p.libelle) }),
  })), (v) => v.clientId);
  const paye = new Map(payes.map((p) => [p.id, r2(p.total)]));
  const photo = new Map(photos.map((p) => [p.id, p]));
  const siens = (groupes, id) => groupes.get(id)?.map(({ clientId, ...x }) => x); // eslint-disable-line no-unused-vars

  return {
    clients: clients.map(({ creeLe, vehicules, garantieProlongee, ...c }) => {
      const [rdv, ...suite] = siens(parClient, c.id) || [];
      return sansVides({
        ...c, cree: cleJourQuebec(creeLe), garantie: garantieProlongee,
        vehicules: vehicules.map((v) => sansVides({ ...v, genre: genreDe(v), photo: photo.has(v.id) && { src: adressePhoto(photo.get(v.id)), prise: photo.get(v.id).prise } })),
        rdv, suite: suite.map(({ date, motif }) => ({ date, motif })), bons: siens(bons, c.id), du: siens(du, c.id), loin: siens(loin, c.id), paye: Math.max(0, paye.get(c.id) || 0) || null,
      });
    }),
    delai, sansDossier,
    mois: Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(an, moisCourant - 12 + i, 1)).toISOString().slice(0, 7)),
  };
}

// Ce que l'aperçu ajoute : ses coordonnées au complet, ses véhicules, ses
// habitudes, ce qu'il a payé par année, son crédit, sa dernière visite et le
// courriel de rappel prêt à relire. null s'il n'existe pas.
export async function apercuDuClient(id) {
  const maintenant = new Date();
  const client = await prisma.client.findUnique({
    where: { id },
    select: {
      id: true, nom: true, telephone: true, courriel: true, adresse: true, ville: true, province: true, codePostal: true, garantieProlongee: true, creeLe: true, promotionsRefuseesLe: true,
      vehicules: { orderBy: { creeLe: "desc" } },
      bons: {
        where: { vehiculeVenteId: null }, orderBy: { creeLe: "desc" },
        select: { id: true, comptoir: true, creeLe: true, datePrevue: true, facture: { select: { statut: true, totalAvecTaxes: true, montantPaye: true, dateEmission: true, datePaiement: true } } },
      },
      credits: { select: { montant: true } },
    },
  });
  if (!client) return null;
  const { vehicules, bons, credits, creeLe, promotionsRefuseesLe, ...coordonnees } = client;
  const factures = bons.map((b) => b.facture).filter(Boolean);
  const visites = visitesDe(bons.filter((b) => !b.comptoir && b.facture?.statut !== "ANNULEE").map((b) => arriveeBon(b, maintenant)).filter((d) => new Date(d) <= maintenant));
  const dernier = bons.find((b) => b.facture && b.facture.statut !== "ANNULEE");
  const reglages = await lireReglagesRappels();
  const [travaux, loin] = await Promise.all([
    dernier ? prisma.probleme.findMany({ where: { bonId: dernier.id }, orderBy: ORDRE_TACHES, select: { description: true, categorieRevenu: true } }) : [],
    vehiculesARelancer({ mois: reglages.mois, clientId: id }),
  ]);
  const prets = loin.filter((v) => v.etat === "PRET");
  return {
    id, coordonnees, desabonne: !!promotionsRefuseesLe,
    vehicules: Object.fromEntries(vehicules.map((v) => [v.id, ficheVehicule(v, v.kilometrage)])),
    depuis: Number([cleJourQuebec(creeLe), ...visites, ...factures.map((f) => cleJourQuebec(f.dateEmission))].sort()[0].slice(0, 4)),
    visites: visites.length, rythme: rythmeVisites(visites), paie: delaiPaiement(factures), ...payeParAnnee(factures, maintenant),
    credit: r2(credits.reduce((s, m) => s + m.montant, 0)),
    derniere: dernier ? { bonId: dernier.id, date: dernier.facture.dateEmission, total: dernier.facture.totalAvecTaxes, payee: dernier.facture.statut === "PAYEE", travaux: tachesDuBon({ problemes: travaux }).map((t) => t.description) } : null,
    rappel: prets.length && courrielConfigure()
      ? { a: prets[0].client.courriel, vehiculeIds: prets.map((v) => v.id), ...texteRappel({ nomClient: client.nom, vehicules: prets, entreprise: await obtenirInfosEntreprise(), lien: reglages.lien }) }
      : null,
  };
}
