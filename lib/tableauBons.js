// Accueil des Bons de commande (/secretaire) : les bons ouverts en cartes
// pour le tableau et la liste, les chiffres des quatre cartes du haut, et le
// détail d'un bon pour l'aperçu. Les montants suivent la facture
// (lib/suiviBon.js) ; l'état des bons : lib/bonsVisuel.js.
import { prisma } from "./prisma";
import { limitesJourQuebec, dateAujourdhuiQuebec } from "./temps";
import { cleJourQuebec, decalerCle } from "./regroupementDates";
import { lireParametres } from "./parametres";
import { ORDRE_TACHES } from "./ordreTaches";
import { nomClientBon } from "./nomClient";
import { libelleVehicule, texteKilometrage } from "./vehicules";
import { estVr } from "./client";
import { historiqueTemps } from "./baremeTempsDonnees";
import { etatBon, trierBons } from "./bonsVisuel";
import { chiffrerBon, tachesDuBon, tempsPrevus, tempsTache } from "./suiviBon";
import { lignesFacture, totauxFacture } from "./apercuFacture";
import { detailTotalBon } from "./totalBon";
import { etatSoumission, montantSoumission } from "./soumissionsVisuel";
import { genreVehicule, vignetteTravail } from "./visuelBon";
import { modelesPour } from "./catalogueVehicules";
import { typeConnuVr } from "./catalogueVr";
import { urlPhotoArrivee } from "./photosArrivee";

const VEHICULE = { select: { annee: true, marque: true, modele: true, version: true, plaque: true, kilometrage: true } };
// Ce qu'il faut pour l'état, le temps et le montant d'un bon ouvert
const CHAMPS_BON = {
  id: true, numero: true, statut: true, pretLe: true, avisPretLe: true, avisPretA: true, datePrevue: true, creeLe: true, comptoir: true, vehiculeId: true, vehiculeVenteId: true,
  clientId: true, clientNomAffiche: true, kilometrage: true, escomptePourcent: true, escompteMontant: true, escompteRaison: true, tauxHoraireOverride: true,
  client: { select: { nom: true, telephone: true, courriel: true } }, vehicule: VEHICULE, vehiculeVente: { select: { vehicule: VEHICULE } },
  problemes: {
    orderBy: ORDRE_TACHES,
    include: { pieces: { include: { piece: { select: { nom: true, numero: true } } } }, entreesTemps: { select: { debut: true, fin: true, employe: { select: { nom: true } } } } },
  },
};
const SOUMISSION = { select: { numero: true, bonId: true, taches: { include: { pieces: true } } } };

async function lireTaux() {
  const p = await lireParametres(["taux_horaire_client", "tps_taux", "tvq_taux"]);
  return { horaire: Number(p.taux_horaire_client || 195), tps: Number(p.tps_taux || 5), tvq: Number(p.tvq_taux || 9.975) };
}
const totalSoumission = (s, taux) => (s ? montantSoumission({ ...s, taches: s.taches.filter((t) => !t.refusee) }, { tauxHoraire: taux.horaire, tpsTaux: taux.tps, tvqTaux: taux.tvq }) : 0);

const vehiculeDe = (bon) => bon.vehicule || bon.vehiculeVente?.vehicule || null;
const chiffrer = (bon, soumission, historique, taux) => chiffrerBon(bon, { taux, prevus: tempsPrevus(bon, { soumission, historique }), soumission: totalSoumission(soumission, taux) });
const etatDe = (bon, chiffres) => etatBon(bon, { chrono: chiffres.actifs.length > 0 });
const nbBo = (bon) => bon.problemes.reduce((n, pr) => n + pr.pieces.filter((l) => l.bo).length, 0);

// Cartes des bons ouverts, dans l'ordre de travail (trierBons)
export async function bonsOuverts() {
  const [bons, historique, taux] = await Promise.all([
    prisma.bonTravail.findMany({ where: { statut: { not: "TERMINE" } }, select: CHAMPS_BON, orderBy: { creeLe: "asc" } }),
    historiqueTemps(),
    lireTaux(),
  ]);
  const soumissions = new Map((await prisma.soumission.findMany({ where: { bonId: { in: bons.map((b) => b.id) } }, ...SOUMISSION })).map((s) => [s.bonId, s]));
  return trierBons(bons.map((b) => {
    const chiffres = chiffrer(b, soumissions.get(b.id), historique, taux);
    const vehicule = vehiculeDe(b);
    const travaux = tachesDuBon(b).map((t) => t.description);
    return {
      id: b.id, numero: b.numero, etat: etatDe(b, chiffres), client: nomClientBon(b) || "Sans client", dossier: b.client.nom,
      vehicule: libelleVehicule(vehicule), plaque: vehicule?.plaque || "", comptoir: b.comptoir, interne: !!b.vehiculeVenteId,
      travail: travaux[0] || b.problemes[0]?.description || "", autres: Math.max(0, travaux.length - 1), vignette: vignetteTravail(travaux, estVr),
      datePrevue: b.datePrevue, creeLe: b.creeLe, pretLe: b.pretLe, avisLe: b.avisPretLe, bo: nbBo(b),
      fait: chiffres.fait, actifs: chiffres.actifs, prevu: chiffres.prevu, montant: chiffres.montant, estEstime: chiffres.estEstime,
    };
  }));
}

// Lundi de la semaine d'un jour (« AAAA-MM-JJ »)
const lundi = (cle) => decalerCle(cle, -((new Date(`${cle}T12:00:00Z`).getUTCDay() + 6) % 7));

// Cartes du haut : soumissions qui attendent une réponse ou qui sont
// approuvées en ligne ([{ id, client, montant, approuvee }], les plus récentes
// d'abord), et facturé par jour depuis une semaine ([{ cle, total }]), avec le
// total depuis lundi
export async function chiffresBons() {
  const aujourdhui = dateAujourdhuiQuebec();
  const jours = Array.from({ length: 7 }, (_, i) => decalerCle(aujourdhui, i - 6));
  const [soumissions, factures, taux] = await Promise.all([
    prisma.soumission.findMany({ where: { statut: { notIn: ["ACCEPTEE", "FACTUREE"] }, bonId: null }, include: { taches: { include: { pieces: true } } }, orderBy: { creeLe: "desc" } }),
    prisma.facture.findMany({ where: { dateEmission: { gte: limitesJourQuebec(jours[0]).debut, lte: limitesJourQuebec(aujourdhui).fin }, statut: { not: "ANNULEE" } }, select: { dateEmission: true, totalAvecTaxes: true } }),
    lireTaux(),
  ]);
  const totaux = Object.fromEntries(jours.map((j) => [j, 0]));
  for (const f of factures) totaux[cleJourQuebec(f.dateEmission)] += f.totalAvecTaxes;
  const facture = jours.map((cle) => ({ cle, total: Math.round(totaux[cle] * 100) / 100 }));
  const debut = lundi(aujourdhui);
  return {
    soumissions: soumissions.filter((s) => etatSoumission(s) !== "REFUSEE").map((s) => ({
      id: s.id, client: s.clientNom, approuvee: etatSoumission(s) === "APPROUVEE", montant: montantSoumission(s, { tauxHoraire: taux.horaire, tpsTaux: taux.tps, tvqTaux: taux.tvq }),
    })),
    facture, semaine: facture.filter((j) => j.cle >= debut).reduce((s, j) => s + j.total, 0),
  };
}

// Photo du véhicule : prise à l'arrivée pour ce bon, sinon à une visite
// précédente du même véhicule — jamais celle d'un autre. { src, prise, ici }
async function photoVehicule(bon) {
  const champs = { orderBy: [{ ajouteeLe: "desc" }], select: { bonId: true, position: true, ajouteeLe: true } };
  const dehors = { position: { startsWith: "COIN" } };
  const photo = await prisma.photoArrivee.findFirst({ where: { bonId: bon.id, ...dehors }, ...champs, orderBy: { position: "asc" } })
    || (bon.vehiculeId ? await prisma.photoArrivee.findFirst({ where: { bon: { vehiculeId: bon.vehiculeId }, ...dehors }, ...champs }) : null);
  return photo && { src: urlPhotoArrivee(photo.bonId, photo.position, photo.ajouteeLe.toISOString()), prise: photo.ajouteeLe, ici: photo.bonId === bon.id };
}

// Un bon au complet pour l'aperçu à côté du tableau. null s'il n'existe pas.
export async function apercuDuBon(id) {
  const bon = await prisma.bonTravail.findUnique({
    where: { id },
    select: {
      ...CHAMPS_BON, facture: true,
      photosArrivee: { select: { position: true } },
      depots: { where: { paiementFactureId: null, creditClient: null }, select: { id: true, montant: true, datePaiement: true }, orderBy: { datePaiement: "asc" } },
    },
  });
  if (!bon) return null;
  const [historique, taux, soumission, photo, avant] = await Promise.all([
    historiqueTemps(),
    lireTaux(),
    prisma.soumission.findUnique({ where: { bonId: id }, ...SOUMISSION }),
    photoVehicule(bon),
    bon.vehiculeId ? prisma.bonTravail.findFirst({
      where: { vehiculeId: bon.vehiculeId, id: { not: id }, creeLe: { lt: bon.creeLe }, facture: { isNot: null } },
      orderBy: { creeLe: "desc" }, select: { id: true, numero: true, facture: { select: { dateEmission: true } }, problemes: { orderBy: ORDRE_TACHES, select: { description: true, categorieRevenu: true } } },
    }) : null,
  ]);
  const chiffres = chiffrer(bon, soumission, historique, taux);
  const etat = etatDe(bon, chiffres);
  const vehicule = vehiculeDe(bon);
  const kilometrage = bon.kilometrage ?? vehicule?.kilometrage;

  // Lignes et totaux de la facture ; pas encore facturé : ceux qu'elle aurait
  const interne = !!bon.vehiculeVenteId; // véhicule à vendre : sans taxes
  const [tps, tvq] = interne ? [0, 0] : [taux.tps, taux.tvq];
  const { total, escompte, fournitures } = detailTotalBon(bon, taux.horaire);
  const provisoire = {
    totalFacture: total, escompteApplique: escompte, tauxHoraireUtilise: bon.tauxHoraireOverride ?? taux.horaire, totalMaterielAtelier: fournitures,
    tpsMontant: (total * tps) / 100, tvqMontant: (total * tvq) / 100, totalAvecTaxes: chiffres.jour,
  };
  const facture = bon.facture || provisoire;
  const f = bon.facture;
  return {
    id: bon.id, numero: bon.numero, etat, comptoir: bon.comptoir, interne, creeLe: bon.creeLe, datePrevue: bon.datePrevue, pretLe: bon.pretLe,
    client: { nom: nomClientBon(bon) || "Sans client", telephone: bon.client.telephone },
    // Pour aviser le client (AvisPret.js)
    avis: { id: bon.id, clientId: bon.clientId, clientNomAffiche: bon.clientNomAffiche, client: bon.client, vehicule, avisPretLe: bon.avisPretLe, avisPretA: bon.avisPretA },
    vehicule: vehicule && {
      libelle: libelleVehicule(vehicule), detail: [vehicule.plaque, kilometrage != null && texteKilometrage(kilometrage)].filter(Boolean).join(" · "),
      genre: genreVehicule(vehicule, { vr: estVr, typeConnu: estVr ? typeConnuVr(vehicule.marque, vehicule.modele) : null }),
      // Pour chercher une photo du même modèle (lib/photoModele.js)
      annee: vehicule.annee, marque: vehicule.marque, modele: vehicule.modele, voisins: modelesVoisins(vehicule),
    },
    photo, photosPrises: bon.photosArrivee.map((p) => p.position),
    temps: { fait: chiffres.fait, actifs: chiffres.actifs, prevu: chiffres.prevu, qui: chiffres.qui },
    lignes: lignesFacture(bon, facture, undefined, (t) => tempsTache(t)),
    totaux: { ...totauxFacture(bon, facture), tauxTps: taux.tps, tauxTvq: taux.tvq, estime: chiffres.estime },
    soumission: soumission?.numero || null,
    depots: bon.depots,
    bo: bon.problemes.flatMap((pr) => pr.pieces.filter((l) => l.bo).map((l) => l.piece.nom)),
    facture: f && { numero: f.numero, statut: f.statut, dateEmission: f.dateEmission, totalAvecTaxes: f.totalAvecTaxes, montantPaye: f.montantPaye },
    derniere: avant && { id: avant.id, date: avant.facture.dateEmission, travail: tachesDuBon(avant)[0]?.description || null },
  };
}

// « Corolla » → « Corolla Cross », « Corolla iM »… : d'autres modèles, dont une
// photo ne conviendrait pas
function modelesVoisins({ marque, modele }) {
  if (!marque || !modele) return [];
  const debut = modele.trim().toLowerCase();
  return modelesPour(marque).filter((m) => m.toLowerCase().startsWith(debut) && m.toLowerCase() !== debut).slice(0, 40);
}
