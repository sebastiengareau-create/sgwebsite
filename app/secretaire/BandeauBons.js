"use client";

// En-tête des Bons de commande : les bons ouverts sur les planchettes devant
// l'atelier (BandeauPhoto.js), ce qui est prêt à facturer et qui attend, et
// « Nouveau bon » — avec la soumission et la facture comptoir.

import { ETATS_BON, choisirPlanchettes, jourBon, numeroCourt, phraseBons } from "@/lib/bonsVisuel";
import BandeauPhoto from "../components/BandeauPhoto";
import MenuBandeau from "../components/MenuBandeau";
import { BoutonOeil, useMontants } from "../components/Montants";

const CHOIX = [
  { href: "/secretaire/nouveau", icone: "outils", titre: "Bon de commande", detail: "Un véhicule et ses travaux" },
  { href: "/secretaire/operations/soumissions/nouvelle", icone: "crayon", titre: "Soumission", detail: "Le prix d'abord, le client approuve" },
  { href: "/secretaire/comptoir", icone: "panier", titre: "Facture comptoir", detail: "Une pièce ou un service, sans bon" },
];

// Un bon ouvert sur sa planchette (aussi à côté du nouveau : BandeauNouveauBon.js)
export function planchetteBon(c) {
  const { libelle, couleur } = ETATS_BON[c.etat];
  const detail = c.vehicule || (c.comptoir ? "Au comptoir" : "Sans véhicule");
  return {
    id: c.id, href: `/bons/${c.id}`, genre: "planchette", entete: "Bon", numero: numeroCourt(c.numero), nom: c.client, detail, note: c.travail, couleur,
    tampon: c.etat === "PLANIFIE" ? `Prévu ${jourBon(c.datePrevue)}` : libelle, texte: `Bon ${c.numero} · ${c.client} · ${libelle.toLowerCase()}`,
  };
}

// cartes : bonsOuverts (lib/tableauBons.js), dans l'ordre de travail ;
// onCache : l'œil
export default function BandeauBons({ cartes, maintenant, onCache }) {
  const { cache, texte } = useMontants();
  const planchettes = (max) => choisirPlanchettes(cartes, max).map(planchetteBon);
  return (
    <MenuBandeau id="nouveau-bon" libelle="Nouveau bon" choix={CHOIX}>
      {(bouton) => (
        <BandeauPhoto decor="bons" titre="Bons de commande" phrase={texte(phraseBons(cartes, maintenant))} papiers={planchettes(4)} papiersEtroit={planchettes(2)}>
          <div className="rangee">{bouton}<BoutonOeil cache={cache} onClick={onCache} /></div>
        </BandeauPhoto>
      )}
    </MenuBandeau>
  );
}
