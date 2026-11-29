"use client";

// Un véhicule en vignette (dossier des véhicules, historique des bons d'un
// client, rendez-vous transformé en bon) : le même dessin et la même couleur
// que dans l'atelier illustré (la clé est l'identifiant du véhicule), sur une
// tuile de ciel

import { Vehicule } from "./AtelierIllustre";
import { cielDe } from "./RueIllustree";

export default function TuileVehicule({ cle, vr, taille = 44 }) {
  const ciel = cielDe("jour", "ete");
  const vb = vr ? [-58, -52, 116, 56] : [-38, -34, 76, 37];
  return (
    <span aria-hidden="true" style={{ flexShrink: 0, width: taille, height: taille, borderRadius: 12, display: "inline-flex", alignItems: "flex-end", justifyContent: "center", overflow: "hidden", background: "linear-gradient(180deg, #bfe0f7 0%, #e9f4fb 68%, #8f939b 68%, #7a7e86 100%)", boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06)" }}>
      <svg viewBox={vb.join(" ")} style={{ width: "88%", height: "auto", marginBottom: taille * 0.12, overflow: "visible" }}>
        <Vehicule v={{ cle }} x={0} y={0} vr={vr} ciel={ciel} saison="ete" />
      </svg>
    </span>
  );
}
