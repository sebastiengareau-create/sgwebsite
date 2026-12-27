"use client";

// Une rangée au bas de la fiche d'un bon (pièces à commander, pneus
// entreposés, note interne) : ce qu'il y a dedans, en une ligne ; le reste
// s'ouvre dessous. Styles : .bon-autre, globals.css.

import { useState } from "react";
import { Icone } from "../components/StyleSection";

// icone, couleur : la tuile ; etat : ce qu'il y a dedans ; action : le mot du
// bouton (rien : pas de bouton) ; ouvert : ouverte d'avance ; children :
// fonction (fermer) → le contenu ouvert
export default function RangeeBon({ icone, couleur, titre, etat, action, ouvert: depart = false, children }) {
  const [ouvert, setOuvert] = useState(depart);
  return (
    <section className="bon-autre" aria-label={titre}>
      <div className="ligne">
        <i style={{ background: couleur }}><Icone nom={icone} taille={18} /></i>
        <span><b>{titre}</b><small>{etat}</small></span>
        {action && <button type="button" className="bon-bouton" aria-expanded={ouvert} onClick={() => setOuvert((o) => !o)}>{ouvert ? "Fermer" : action}</button>}
      </div>
      {ouvert && action && <div className="contenu">{children(() => setOuvert(false))}</div>}
    </section>
  );
}
