// Le véhicule d'un aperçu (bon ou soumission, à côté du tableau) : sa fiche
// courte, sa photo et sa dernière visite. Affiché par
// app/secretaire/FicheVehicule.js.
import { prisma } from "./prisma";
import { libelleVehicule, texteKilometrage } from "./vehicules";
import { ORDRE_TACHES } from "./ordreTaches";
import { estVr } from "./client";
import { tachesDuBon } from "./suiviBon";
import { genreVehicule } from "./visuelBon";
import { modelesPour } from "./catalogueVehicules";
import { typeConnuVr } from "./catalogueVr";
import { urlPhotoArrivee } from "./photosArrivee";

// Le dessin qui le représente (lib/visuelBon.js), d'après sa marque et son modèle
export const genreDe = (v) => genreVehicule(v, { vr: estVr, typeConnu: estVr ? typeConnuVr(v.marque, v.modele) : null });

// vehicule : { annee, marque, modele, version, plaque } ; null sans véhicule
export function ficheVehicule(vehicule, kilometrage) {
  return vehicule && {
    libelle: libelleVehicule(vehicule), detail: [vehicule.plaque, kilometrage != null && texteKilometrage(kilometrage)].filter(Boolean).join(" · "),
    genre: genreDe(vehicule),
    // Pour chercher une photo du même modèle (lib/photoModele.js)
    annee: vehicule.annee, marque: vehicule.marque, modele: vehicule.modele, voisins: modelesVoisins(vehicule),
  };
}

// « Corolla » → « Corolla Cross », « Corolla iM »… : d'autres modèles, dont une
// photo ne conviendrait pas
function modelesVoisins({ marque, modele }) {
  if (!marque || !modele) return [];
  const debut = modele.trim().toLowerCase();
  return modelesPour(marque).filter((m) => m.toLowerCase().startsWith(debut) && m.toLowerCase() !== debut).slice(0, 40);
}

// Photo du véhicule : prise à l'arrivée pour ce bon, sinon à une autre visite
// du même véhicule — jamais celle d'un autre. { src, prise, ici }
export async function photoVehicule({ bonId = null, vehiculeId = null }) {
  const champs = { orderBy: [{ ajouteeLe: "desc" }], select: { bonId: true, position: true, ajouteeLe: true } };
  const dehors = { position: { startsWith: "COIN" } };
  const photo = (bonId && await prisma.photoArrivee.findFirst({ where: { bonId, ...dehors }, ...champs, orderBy: { position: "asc" } }))
    || (vehiculeId ? await prisma.photoArrivee.findFirst({ where: { bon: { vehiculeId }, ...dehors }, ...champs }) : null);
  return photo && { src: urlPhotoArrivee(photo.bonId, photo.position, photo.ajouteeLe.toISOString()), prise: photo.ajouteeLe, ici: photo.bonId === bonId };
}

// Dernière visite facturée du véhicule, avant une date s'il y a lieu, sans
// compter le bon affiché (sauf). { id, date, travail } ou null
export async function derniereVisite(vehiculeId, { sauf = null, avant = null } = {}) {
  if (!vehiculeId) return null;
  const bon = await prisma.bonTravail.findFirst({
    where: { vehiculeId, facture: { isNot: null }, ...(sauf && { id: { not: sauf } }), ...(avant && { creeLe: { lt: avant } }) },
    orderBy: { creeLe: "desc" }, select: { id: true, facture: { select: { dateEmission: true } }, problemes: { orderBy: ORDRE_TACHES, select: { description: true, categorieRevenu: true } } },
  });
  return bon && { id: bon.id, date: bon.facture.dateEmission, travail: tachesDuBon(bon)[0]?.description || null };
}
