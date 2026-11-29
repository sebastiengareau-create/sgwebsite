"use client";

import Link from "next/link";
import LogoClient from "./LogoClient";
import { FONDS, SilhouetteSecteur } from "./BandeauBatiments";
import { VARIANTE_SECTEUR } from "./BandeauSection";

// En tête du menu (barre de gauche et menu hamburger) : l'entreprise aux
// couleurs de sa déclinaison — fond et silhouette de BandeauBatiments
// (atelier du garage, VR du Premium, grange de la Ferme, plex de
// l'Immobilier, tours de la Copropriété), logo sur sa tuile blanche, nom et
// date du jour avec le moment (matin, jour, soir, nuit au Québec). Un clic
// ramène à l'accueil.
const MOMENTS = { matin: "🌅", jour: "☀️", soir: "🌇", nuit: "🌙" };

export default function CarteEntreprise({ nomEntreprise, href, date, moment, onNaviguer }) {
  return (
    <Link href={href || "/"} onClick={onNaviguer} className="carte-entreprise" style={{ background: FONDS[VARIANTE_SECTEUR] }} aria-label={`${nomEntreprise} — accueil`}>
      <svg viewBox="0 0 332 100" preserveAspectRatio="xMaxYMax meet" aria-hidden="true" className="carte-entreprise-silhouette">
        <SilhouetteSecteur variante={VARIANTE_SECTEUR} />
      </svg>
      <span className="carte-entreprise-logo"><LogoClient alt="" width={46} height={34} clair /></span>
      <span style={{ position: "relative", minWidth: 0, flex: 1 }}>
        <span className="carte-entreprise-nom">{nomEntreprise}</span>
        {date && <span className="carte-entreprise-date">{MOMENTS[moment] || "☀️"} {date}</span>}
      </span>
    </Link>
  );
}
