"use client";

import { usePathname } from "next/navigation";
import { lienActif, TuileMenu } from "./MenuNavigation";

// Bande du haut : la section où l'on est, avec la tuile de couleur de son
// lien du menu (MenuNavigation). Sur ordinateur, le groupe au-dessus du nom
// de la section ; sur téléphone, le nom de la section et la personne
// connectée. Hors du menu (ou sans lien), la personne connectée seulement.
export default function TitreEntete({ liens, nom, role }) {
  const pathname = usePathname();
  const actif = liens.find((l) => l.href === lienActif(liens, pathname));
  const personne = [nom, role].filter(Boolean).join(" · ");
  if (!actif) {
    return (
      <div style={{ minWidth: 0 }}>
        <div className="titre-entete-nom">{nom}</div>
        <div className="titre-entete-sous">{role}</div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
      <span className="seulement-bureau"><TuileMenu lien={actif} taille={38} /></span>
      <div style={{ minWidth: 0 }}>
        <div className="titre-entete-sous seulement-bureau">{actif.groupe || "Accueil"}</div>
        <div className="titre-entete-nom">{actif.label}</div>
        <div className="titre-entete-sous cacher-sur-bureau">{personne}</div>
      </div>
    </div>
  );
}
