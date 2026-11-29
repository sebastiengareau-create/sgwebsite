import { lireLocateur } from "@/lib/locateurImmo";

// Locateur du bail (section A du formulaire) : infos de l'entreprise et fiche
// du locateur (Immobilier → Locateur, lib/locateurImmo.js) — fiche du bail
// et mode côte à côte avec la plateforme du TAL
export async function locateurDuBail(entreprise) {
  const { nomEntreprise, adresseLigne1, adresseLigne2, ville, codePostal, telephone, courriel, personneResponsable } = entreprise;
  return {
    nomEntreprise, adresseLigne1, adresseLigne2, ville, codePostal, telephone, courriel, personneResponsable,
    fiche: await lireLocateur(entreprise),
  };
}
