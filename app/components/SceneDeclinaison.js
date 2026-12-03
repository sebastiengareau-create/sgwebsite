"use client";

import { AtelierIllustre } from "./AtelierIllustre";
import { FermeIllustree } from "./FermeIllustree";
import { RueIllustree } from "./RueIllustree";
import SceneKontrolshop from "./SceneKontrolshop";
import { SECTEUR } from "@/lib/marque";
import { ATELIER_CONNEXION, VENTE_CONNEXION, TROUPEAU_CONNEXION, RUE_IMMOBILIER, RUE_COPROPRIETE, infosRue } from "@/lib/sceneConnexion";

// Scène décorative de la déclinaison (page de connexion, horodateur d'une
// installation sans atelier) : les mêmes scènes que les tableaux de bord,
// peuplées d'éléments inventés et sans lien (lib/sceneConnexion.js).
// « kontrolshop » : le centre de kontrol relié à chaque domaine
// (SceneKontrolshop.js, profil marqueGenerique). cle : distingue deux scènes
// d'une même page.
export default function SceneDeclinaison({ variante, moment, saison, mois, nomEntreprise, hauteurMax = 260, hauteurMin = 120, cle }) {
  const commun = { moment, saison, hauteurMax, hauteurMin };
  if (variante === "kontrolshop") return <SceneKontrolshop cle={cle} {...commun} />;
  if (variante === "ferme") return <FermeIllustree betes={TROUPEAU_CONNEXION} cle={`connexion-${cle}`} {...commun} />;
  if (variante === "immobilier" || variante === "copropriete") {
    const rue = variante === "copropriete" ? RUE_COPROPRIETE : RUE_IMMOBILIER;
    return <RueIllustree immeubles={rue} infos={infosRue(rue)} {...commun} />;
  }
  const vr = variante === "premium";
  return (
    <AtelierIllustre
      portes={ATELIER_CONNEXION.portes} cour={ATELIER_CONNEXION.cour} aVendre={vr ? VENTE_CONNEXION : []} vr={vr}
      nomEntreprise={nomEntreprise} mois={mois} couleurEnseigne={SECTEUR.couleur} maxPortes={3} cle={`connexion-${cle}`} {...commun}
    />
  );
}
