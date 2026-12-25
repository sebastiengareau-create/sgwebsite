"use client";

// Carte de chiffre avec ses petites barres, en haut des onglets Factures et
// Bons de commande. Styles : .factures-cartes, globals.css.

import Link from "next/link";
import { Icone } from "./StyleSection";

// barres : [{ cle, total, couleur, titre }] ; avec onClick, la carte filtre la
// liste (actif) ; avec href, elle ouvre une autre page
export default function CarteBarres({ icone, teinte, titre, valeur, note, barres, actif, onClick, href, aide }) {
  const max = Math.max(...barres.map((b) => b.total), 1);
  const contenu = (
    <>
      <span className="rond" style={{ background: teinte }}><Icone nom={icone} taille={20} couleur="#fff" /></span>
      <span className="dit"><span className="titre">{titre}</span><b>{valeur}</b><span className="note">{note}</span></span>
      <span className="mini" aria-hidden="true">
        {barres.map((b) => <i key={b.cle} title={b.titre} style={{ height: `${b.total > 0 ? Math.max(8, (b.total / max) * 100) : 4}%`, background: b.total > 0 ? b.couleur : "var(--border)" }} />)}
      </span>
    </>
  );
  if (href) return <Link href={href} className="carte" title={aide}>{contenu}</Link>;
  return onClick
    ? <button type="button" className="carte" aria-pressed={actif} title={aide} onClick={onClick}>{contenu}</button>
    : <div className="carte" title={aide}>{contenu}</div>;
}
