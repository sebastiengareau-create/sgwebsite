// Ce que montrent la liste et la fiche des véhicules à vendre : le véhicule,
// ses bons, sa vente, son image. Calculs et textes : lib/vehiculesVenteVisuel.js.
import { ficheVehicule } from "./apercuVehicule";
import { ORDRE_TACHES } from "./ordreTaches";
import { adressePhoto } from "./tableauClients";
import { coutantTotal } from "./vehiculesAVendre";

export const AVEC_TOUT = {
  vehicule: true,
  bons: { select: { id: true, numero: true, facture: { select: { totalFacture: true, statut: true } }, problemes: { select: { description: true }, orderBy: ORDRE_TACHES, take: 1 } }, orderBy: { creeLe: "asc" } },
  factureVente: { include: { client: { select: { id: true, nom: true } }, compteTresorerie: { select: { nom: true } } } },
};

// photos : photosVehicules (lib/tableauClients.js)
export function presenterVehicule({ factureVente, ...vv }, photos) {
  const photo = photos.find((p) => p.id === vv.vehiculeId), { genre, voisins } = ficheVehicule(vv.vehicule);
  return {
    ...vv, vente: factureVente, coutant: coutantTotal({ ...vv, factureVente }), bonsOuverts: vv.bons.filter((b) => !b.facture).length,
    genre, voisins, photo: photo ? { src: adressePhoto(photo), prise: photo.prise } : null,
  };
}
