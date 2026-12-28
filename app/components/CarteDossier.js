"use client";

// Les morceaux communs aux fiches complètes (pièce, client, fournisseur) : la
// tête d'une carte, une carte de lignes nom et valeur, une longue liste qui
// montre les plus récents, et les colonnes du panneau « Modifier »
// (.emp-nouveau). Styles : .emp-fiche et .fiche-cartes, globals.css.

import { useState } from "react";
import { Icone } from "./StyleSection";

const NB = 5; // lignes montrées d'abord

export function Tete({ icone, titre, children }) {
  return <header className="bon-tete"><i><Icone nom={icone} taille={17} /></i><h2>{titre}</h2>{children}</header>;
}

// lignes : [nom, valeur, partie du formulaire où l'ajouter] ; onModifier(partie)
export function CarteLignes({ icone, titre, partie, lignes, onModifier }) {
  return (
    <section className="bon-carte">
      <Tete icone={icone} titre={titre}><button type="button" className="bon-bouton" onClick={() => onModifier(partie)} aria-label={`Modifier : ${titre.toLowerCase()}`} title="Modifier"><Icone nom="crayon" taille={15} /></button></Tete>
      <dl>
        {lignes.map(([nom, valeur, ou]) => <div key={nom}><dt>{nom}</dt><dd>{valeur || <button type="button" onClick={() => onModifier(ou)}>Ajouter</button>}</dd></div>)}
      </dl>
    </section>
  );
}

// lignes : tout ce qu'il y a ; ligne(x) : son <li> ; vide : quand il n'y a
// rien ; action : le bouton de la tête ; avant,
// children : au-dessus et au-dessous de la liste
export function CarteListe({ id, icone, titre, action, avant, lignes, ligne, vide, children }) {
  const [tout, setTout] = useState(false);
  return (
    <section className="bon-carte" id={id}>
      <Tete icone={icone} titre={titre}>{action}</Tete>
      {avant}
      {lignes.length ? <ul className={tout ? "tout" : undefined}>{(tout ? lignes : lignes.slice(0, NB)).map(ligne)}</ul> : vide && <p className="rien">{vide}</p>}
      {lignes.length > NB && <button type="button" className="voir-tout" aria-expanded={tout} onClick={() => setTout((v) => !v)}>{tout ? "Voir moins" : `Voir tout (${lignes.length})`}</button>}
      {children}
    </section>
  );
}

export const Champ = ({ id, nom, large, children }) => <div className={large ? "large" : undefined}><label className="etiquette" htmlFor={id}>{nom}</label>{children}</div>;
// cle : pour y arriver tout droit
export const Colonne = ({ icone, titre, cle, children }) => <fieldset data-partie={cle}><legend><Icone nom={icone} taille={16} />{titre}</legend><div>{children}</div></fieldset>;
