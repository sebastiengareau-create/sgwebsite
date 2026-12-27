"use client";

// Boutons qui ouvrent quelque chose sous eux, sur la fiche d'un bon : un petit
// formulaire (Deroulant) ou une liste d'actions (MenuBon, « ••• »). Un clic
// ailleurs ou Échap referme. Styles : .bon-menu, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icone } from "../components/StyleSection";

// bouton : ce qu'il montre ; nom : son libellé pour un lecteur d'écran, si ce
// n'est qu'une icône ; children : fonction (fermer) → le contenu ouvert ;
// aGauche : aligné sur le bord gauche du bouton plutôt que le droit
export function Deroulant({ bouton, nom, classe, aGauche = false, menu = false, inactif = false, children }) {
  const cadre = useRef(null), declencheur = useRef(null);
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e) => { if (!cadre.current?.contains(e.target)) setOuvert(false); };
    const touche = (e) => { if (e.key === "Escape") { setOuvert(false); declencheur.current?.focus({ preventScroll: true }); } };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]);
  return (
    <span ref={cadre} className="bon-deroulant">
      <button ref={declencheur} type="button" className={classe} aria-label={nom} title={nom} aria-expanded={ouvert} aria-haspopup={menu ? "menu" : undefined} disabled={inactif} onClick={() => setOuvert((o) => !o)}>{bouton}</button>
      {ouvert && <div className={`bon-menu${aGauche ? " gauche" : ""}`} {...(menu && { role: "menu", "aria-label": nom })}>{children(() => setOuvert(false))}</div>}
    </span>
  );
}

// choix : [{ icone, titre, detail, href, onglet (nouvel onglet), action, danger, inactif }] ;
// une case vide est ignorée. Rien à offrir : pas de bouton
export default function MenuBon({ nom, choix, bouton = "•••", ...reste }) {
  const offerts = choix.filter(Boolean);
  if (!offerts.length) return null;
  return (
    <Deroulant bouton={bouton} nom={nom} menu {...reste}>
      {(fermer) => offerts.map((c) => {
        const contenu = <><Icone nom={c.icone} taille={17} /><span>{c.titre}{c.detail && <small>{c.detail}</small>}</span></>;
        return c.href
          ? <Link key={c.titre} href={c.href} role="menuitem" onClick={fermer} {...(c.onglet && { target: "_blank" })}>{contenu}</Link>
          : <button key={c.titre} type="button" role="menuitem" className={c.danger ? "danger" : undefined} disabled={c.inactif} onClick={() => { fermer(); c.action(); }}>{contenu}</button>;
      })}
    </Deroulant>
  );
}
