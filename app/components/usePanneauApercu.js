"use client";

import { useEffect, useRef, useState } from "react";

// Aperçu à côté d'une liste (.facture-apercu, globals.css) : sur un petit
// écran, il s'ouvre par-dessus la page, qui ne défile plus derrière ; Échap le
// ferme. cadre et fermer : à poser sur le panneau et son bouton ✕
export function usePanneauApercu(ouvert, onFermer) {
  const cadre = useRef(null), fermer = useRef(null);
  const [superpose, setSuperpose] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    const avant = document.body.style.overflow;
    const parDessus = () => !!cadre.current && getComputedStyle(cadre.current).position === "fixed";
    const ajuster = () => { setSuperpose(parDessus()); document.body.style.overflow = parDessus() ? "hidden" : avant; };
    const touche = (e) => { if (e.key === "Escape" && parDessus()) onFermer(); };
    ajuster();
    if (parDessus()) fermer.current?.focus({ preventScroll: true });
    window.addEventListener("resize", ajuster);
    document.addEventListener("keydown", touche);
    return () => {
      setSuperpose(false);
      document.body.style.overflow = avant;
      window.removeEventListener("resize", ajuster);
      document.removeEventListener("keydown", touche);
    };
  }, [ouvert]); // eslint-disable-line react-hooks/exhaustive-deps
  return { cadre, fermer, superpose };
}

// Le détail à montrer, relu à chaque choix : celui déjà vu paraît tout de
// suite, puis est mis à jour. adresse : l'API du détail ; initial : celui
// chargé avec la page ; version : augmente après un changement. erreur : false,
// true, ou "CONNEXION" quand la connexion est terminée (401, proxy.js)
export function useDetailApercu(id, adresse, initial, version) {
  const charges = useRef(new Map(initial ? [[initial.id, initial]] : []));
  const [detail, setDetail] = useState(initial);
  const [erreur, setErreur] = useState(false);
  const [essai, setEssai] = useState(0);
  const premier = useRef(!!initial); // celui de la page est tout neuf
  useEffect(() => {
    if (premier.current && id === initial?.id) { premier.current = false; return; }
    premier.current = false;
    const controleur = new AbortController();
    setErreur(false);
    if (charges.current.has(id)) setDetail(charges.current.get(id));
    fetch(adresse, { signal: controleur.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status === 401 ? "CONNEXION" : ""))))
      .then((d) => { charges.current.set(d.id, d); setDetail(d); })
      .catch((e) => { if (e.name !== "AbortError") setErreur(e.message === "CONNEXION" ? "CONNEXION" : true); });
    return () => controleur.abort();
  }, [id, version, essai]); // eslint-disable-line react-hooks/exhaustive-deps
  return { detail: detail?.id === id ? detail : null, erreur, reessayer: () => setEssai((n) => n + 1) };
}
