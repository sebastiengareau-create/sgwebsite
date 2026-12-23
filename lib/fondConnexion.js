// Photo derrière la page de connexion (app/login) : le métier de la
// déclinaison (public/connexion/<variante>.jpg, photos libres de droits, voir
// public/connexion/SOURCES.md), ou la vraie photo du client — son atelier,
// son immeuble — s'il a un « connexion.jpg » dans ses images
// (public/clients/<id>/, liste « images » du profil).
import { CLIENT, image } from "./client";

// Partie de la photo à garder quand l'écran est étroit (object-position)
const POSITIONS = {
  garage: "16% 50%", // le pont élévateur
  premium: "82% 50%", // le soleil sur la montagne
  ferme: "24% 50%", // le soleil au bout du chemin
  immobilier: "74% 50%",
  copropriete: "66% 50%", // les balcons
  kontrolshop: "30% 50%",
};
const VARIANTES = ["garage", "premium", "ferme", "immobilier", "copropriete", "kontrolshop"];

export function fondConnexion() {
  if (CLIENT.images.includes("connexion.jpg")) return { src: image("connexion.jpg"), position: CLIENT.positionConnexion };
  const variante = VARIANTES.includes(CLIENT.secteurMarque) ? CLIENT.secteurMarque : "garage";
  return { src: `/connexion/${variante}.jpg`, position: POSITIONS[variante] || "50% 50%" };
}
