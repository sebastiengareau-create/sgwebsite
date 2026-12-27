import { libelleHeure } from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { nomCourtVehicule } from "@/lib/clientsVisuel";

// Un client attendu (panneaux, lib/calendrierVisuel.js) sur un panneau du bandeau
export function panneauReserve({ r, tard, pied }) {
  const vehicule = nomCourtVehicule(r.vehicule, estVr), h = libelleHeure(r.debut);
  return {
    id: r.id, href: `/secretaire/calendrier?voir=${r.id}`, genre: tard ? "place tard" : "place", entete: "RÉSERVÉ", montant: h, nom: r.nom, detail: vehicule, pied: [pied],
    texte: [h, r.nom, vehicule, r.motif, tard && pied].filter(Boolean).join(", "),
  };
}
