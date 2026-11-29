"use client";

// En-tête des pages envoyées au client — rapport d'inspection, soumission à
// approuver, paiement de facture : comme les portails (EnTetePortail.js), la
// barre de l'entreprise puis l'en-tête illustré sous le ciel du moment, avec
// le véhicule du client à l'atelier — même dessin et même couleur que dans
// l'atelier (la clé est l'identifiant du véhicule) : à une porte quand les
// travaux sont en cours ou l'inspection faite, dans la cour quand il attend
// une réponse ou qu'il est prêt. Une scène sans lien.
// vehicule : { cle, etat (COURS, TRAVAIL, ATTENTE, PRET), texte, aLaPorte }

import EnTetePortail from "./EnTetePortail";
import { AtelierIllustre } from "./AtelierIllustre";
import { CLIENT } from "@/lib/client";
import { SECTEUR } from "@/lib/marque";

export default function EnTeteDocument({ entreprise, espace, visuel, badge, phrase, puces, vehicule, cle = "document" }) {
  const vr = CLIENT.typeVehicules === "vr";
  const v = vehicule ? [{ id: "vehicule", cle: vehicule.cle, etat: vehicule.etat, texte: vehicule.texte || "" }] : [];
  return (
    <EnTetePortail
      entreprise={entreprise} espace={espace} visuel={visuel} badge={badge} phrase={phrase} puces={puces}
      scene={
        <AtelierIllustre
          portes={vehicule?.aLaPorte ? v : []} cour={vehicule?.aLaPorte ? [] : v} vr={vr}
          nomEntreprise={entreprise.nom} moment={visuel.moment} saison={visuel.saison} mois={visuel.mois}
          couleurEnseigne={SECTEUR.couleur} maxPortes={3} cle={cle} hauteurMax={210}
        />
      }
    />
  );
}

// Pied des pages envoyées au client : le nom et les coordonnées de
// l'entreprise (lignesEnteteEntreprise, lib/config.js)
export function PiedDocument({ nom, lignes = [] }) {
  return (
    <footer style={{ marginTop: 28, paddingTop: 14, borderTop: "1px solid var(--border)", fontSize: 12, color: "var(--text-muted)", textAlign: "center", lineHeight: 1.55 }}>
      <div style={{ fontWeight: 800, color: "var(--text)" }}>{nom}</div>
      {lignes.map((l) => <div key={l}>{l}</div>)}
    </footer>
  );
}
