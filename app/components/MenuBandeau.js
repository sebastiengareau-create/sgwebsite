"use client";

// Bouton du bandeau photo qui ouvre un menu (« Nouveau bon », « Nouvelle
// facture »). Le bandeau coupe ce qui dépasse : le menu s'ouvre par-dessus,
// sous le bouton. Styles : .menu-bandeau, globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icone, Pastille } from "./StyleSection";

// choix : [{ href, icone, titre, detail, pastille }] ; children : le bandeau,
// une fonction qui reçoit le bouton
export default function MenuBandeau({ id, libelle, choix, children }) {
  const cadre = useRef(null), bouton = useRef(null), menu = useRef(null);
  const [place, setPlace] = useState(null); // { left, top } dans le cadre, ou null (fermé)

  function basculer() {
    if (place) return setPlace(null);
    // Mesures ramenées à celles du cadre : « Texte plus gros » agrandit la page
    const c = cadre.current.getBoundingClientRect(), b = bouton.current.getBoundingClientRect();
    const echelle = cadre.current.offsetWidth / c.width;
    setPlace({ left: (b.left - c.left) * echelle, top: (b.bottom - c.top) * echelle + 6 });
  }
  useEffect(() => {
    if (!place) return;
    menu.current?.querySelector("a")?.focus({ preventScroll: true });
    const dehors = (e) => { if (!menu.current?.contains(e.target) && !bouton.current?.contains(e.target)) setPlace(null); };
    const touche = (e) => { if (e.key === "Escape") { setPlace(null); bouton.current?.focus({ preventScroll: true }); } };
    const fermer = () => setPlace(null);
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    window.addEventListener("resize", fermer);
    return () => {
      document.removeEventListener("pointerdown", dehors);
      document.removeEventListener("keydown", touche);
      window.removeEventListener("resize", fermer);
    };
  }, [place]);

  return (
    <div ref={cadre} style={{ position: "relative" }}>
      {children(
        <button ref={bouton} type="button" className="bouton-bandeau" onClick={basculer} aria-expanded={!!place} aria-controls={id}>
          <Icone nom="plus" taille={17} />{libelle}<span className="fleche"><Icone nom="chevron" taille={15} /></span>
        </button>
      )}
      {place && (
        <nav ref={menu} id={id} aria-label={libelle} className="menu-bandeau" style={place}>
          {choix.map((c) => (
            <Link key={c.href} href={c.href}>
              <Icone nom={c.icone} taille={19} couleur="var(--marque)" />
              <span><b>{c.titre}</b><small>{c.detail}</small></span>
              {c.pastille && <Pastille couleur="var(--success)" fond="var(--success-fond)">{c.pastille}</Pastille>}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
