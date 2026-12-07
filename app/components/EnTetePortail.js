"use client";

import LogoClient from "./LogoClient";
import HeroRue from "./HeroRue";
import { FONDS } from "./BandeauBatiments";

// En-tête des portails (client du garage, locataire, copropriétaire) : la
// barre de l'entreprise — logo sur sa tuile, nom, espace, boutons pour
// appeler et écrire — puis l'en-tête illustré (HeroRue) sous le ciel du
// moment au Québec, avec la scène propre au portail (ses véhicules à
// l'atelier, son immeuble, son bâtiment — son logement marqué d'un 📍).
// variante : couleurs (FONDS de BandeauBatiments) ; couleur : --marque du
// portail, pour ses boutons (StylePortail, globals.css .portail) ; la classe
// portail-<variante> (ex. .portail-copropriete : liens dans le bleu de la
// Copropriété plutôt qu'en ambre).
export function StylePortail({ variante, couleur, children }) {
  return (
    <div className={variante ? `portail portail-${variante}` : "portail"} style={{ "--marque": couleur, "--marque-degrade": FONDS[variante] || FONDS.garage }}>
      {children}
    </div>
  );
}

export default function EnTetePortail({ entreprise, espace, visuel, badge, phrase, puces, scene }) {
  const tel = entreprise.telephone ? entreprise.telephone.replace(/[^\d+]/g, "") : null;
  return (
    <>
      <header className="portail-barre">
        <span className="portail-logo"><LogoClient alt={entreprise.nom} width={48} height={36} clair /></span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="portail-nom">{entreprise.nom}</div>
          <div className="portail-espace">{espace}</div>
        </div>
        {tel && (
          <a href={`tel:${tel}`} className="portail-action" aria-label={`Appeler ${entreprise.nom} (${entreprise.telephone})`}>
            <span aria-hidden="true">📞</span><span className="portail-action-texte">{entreprise.telephone}</span>
          </a>
        )}
        {entreprise.courriel && (
          <a href={`mailto:${entreprise.courriel}`} className="portail-action" aria-label={`Écrire à ${entreprise.nom}`}>
            <span aria-hidden="true">✉️</span><span className="portail-action-texte">Écrire</span>
          </a>
        )}
      </header>
      <HeroRue visuel={visuel} badge={badge} phrase={phrase} puces={puces} scene={scene} />
      <div style={{ height: 14 }} />
    </>
  );
}
