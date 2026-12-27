"use client";

// En-tête du nouveau bon : le même que les Bons de commande (BandeauBons.js),
// et le bon qu'on remplit s'écrit à mesure sur la première planchette, avant
// les bons déjà ouverts. La facture comptoir a celui des Factures.

import { choisirPlanchettes, phraseNouveauBon } from "@/lib/bonsVisuel";
import BandeauPhoto from "../../components/BandeauPhoto";
import { Icone } from "../../components/StyleSection";
import { planchetteBon } from "../BandeauBons";

// bon : { client, vehicule, travaux : [texte], prevu } ; cartes : bonsOuverts ;
// formulaire : l'id du formulaire que le bouton envoie
export default function BandeauNouveauBon({ bon, cartes, comptoir, formulaire, enCours, onRetour }) {
  const autres = (max) => choisirPlanchettes(cartes, max).map(planchetteBon);
  const neuf = {
    id: "nouveau", href: `#${formulaire}`, genre: comptoir ? "lettre" : "planchette", entete: comptoir ? "Facture comptoir" : "Nouveau bon", nom: bon.client || "Client à choisir",
    detail: comptoir ? "Sans véhicule" : bon.vehicule || "Véhicule à choisir", note: bon.travaux[0], tampon: comptoir ? "Au comptoir" : bon.prevu.charAt(0).toUpperCase() + bon.prevu.slice(1), couleur: "#b4531f", texte: "Le bon que tu remplis",
  };
  return (
    <BandeauPhoto decor={comptoir ? "factures" : "bons"} titre={comptoir ? "Facture comptoir" : "Nouveau bon de travail"} phrase={phraseNouveauBon(bon, comptoir)}
      papiers={[neuf, ...(comptoir ? [] : autres(3))]} papiersEtroit={[neuf, ...(comptoir ? [] : autres(1))]}>
      <div className="rangee">
        <button type="submit" form={formulaire} className="bouton-bandeau creer" disabled={enCours}><Icone nom="crochet" taille={18} />{enCours ? "Création…" : comptoir ? "Créer la facture" : "Créer le bon"}</button>
        <button type="button" className="bouton-bandeau second" onClick={onRetour}><Icone nom="chevronGauche" taille={18} />Retour</button>
      </div>
    </BandeauPhoto>
  );
}
