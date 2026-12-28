"use client";

// L'œil qui cache les montants d'une page (Vue d'ensemble, Bons de commande) :
// la page fournit MontantsCaches, ses morceaux lisent useMontants() et écrivent
// « ••• $ » à la place. L'appareil s'en souvient (cookie lu par la page, pour ne
// rien montrer au chargement). Un texto, une confirmation ou un document garde
// le vrai montant : argent de lib/format.

import { createContext, useContext, useMemo, useState } from "react";
import { montants } from "@/lib/montantsCaches";
import { Icone } from "./StyleSection";

export const MontantsCaches = createContext(montants(false));
export const useMontants = () => useContext(MontantsCaches);

// cookie : « ensemble_cache », « bons_cache » ; depart : sa valeur, lue au
// serveur. → [montants, basculer]
export function useOeil(cookie, depart) {
  const [cache, setCache] = useState(depart);
  const basculer = () => {
    document.cookie = `${cookie}=${cache ? 0 : 1}; path=/; max-age=31536000; samesite=lax`;
    setCache(!cache);
  };
  return [useMemo(() => montants(cache), [cache]), basculer];
}

export function BoutonOeil({ cache, onClick }) {
  return (
    <button type="button" className="bouton-bandeau oeil" title={cache ? "Montrer les montants" : "Cacher les montants"} aria-label="Cacher les montants" aria-pressed={cache} onClick={onClick}>
      <Icone nom={cache ? "oeilBarre" : "oeil"} taille={18} />
    </button>
  );
}
