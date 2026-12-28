"use client";

// L'œil qui cache les montants d'une page (Vue d'ensemble, Bons de commande) :
// flous, comme dans la Comptabilité. La page fournit MontantsCaches, ses
// morceaux lisent useMontants(). L'appareil s'en souvient (cookie lu par la
// page, pour ne rien montrer au chargement). Un texto, une confirmation ou un
// document garde le vrai montant : argent de lib/format. Style : .montant-flou,
// globals.css.

import { createContext, useContext, useState } from "react";
import { argent } from "@/lib/format";
import { cacherMontants, couperMontants } from "@/lib/montantsCaches";
import { Icone } from "./StyleSection";

const Flou = ({ children }) => <bdi className="montant-flou">{children}</bdi>; // bdi : aucun style de la page ne le vise
// argent(n, décimales) : un montant à afficher ; texte(phrase) : la phrase, ses
// montants flous ; flou(x) : x au complet ; bulle(phrase) : pour title et
// aria-label, toujours du texte
const OUVERT = { cache: false, argent, texte: (t) => t, flou: (x) => x, bulle: (t) => t };
const FERME = {
  cache: true, argent: (n, decimales) => <Flou>{argent(n, decimales)}</Flou>, flou: (x) => <Flou>{x}</Flou>, bulle: cacherMontants,
  texte: (t) => (typeof t === "string" ? couperMontants(t).map((x, i) => (i % 2 ? <Flou key={i}>{x}</Flou> : x)) : t),
};
export const MontantsCaches = createContext(OUVERT);
export const useMontants = () => useContext(MontantsCaches);

// cookie : « ensemble_cache », « bons_cache » ; depart : sa valeur, lue au
// serveur. → [montants, basculer]
export function useOeil(cookie, depart) {
  const [cache, setCache] = useState(depart);
  const basculer = () => {
    document.cookie = `${cookie}=${cache ? 0 : 1}; path=/; max-age=31536000; samesite=lax`;
    setCache(!cache);
  };
  return [cache ? FERME : OUVERT, basculer];
}

export function BoutonOeil({ cache, onClick }) {
  return (
    <button type="button" className="bouton-bandeau oeil" title={cache ? "Montrer les montants" : "Cacher les montants"} aria-label="Cacher les montants" aria-pressed={cache} onClick={onClick}>
      <Icone nom={cache ? "oeilBarre" : "oeil"} taille={18} />
    </button>
  );
}
