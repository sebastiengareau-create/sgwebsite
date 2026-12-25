"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { nbCartesManquantes, nbFacturesMontrees } from "@/lib/bonsVisuel";

// Colonne Facturé du tableau des Bons : au moins aussi longue que la plus
// longue des colonnes d'avant, avant de replier le reste dans la vue Facturés.
// Au téléphone, où une seule colonne paraît, le nombre de cartes suffit.
// bons : les facturés, le plus récent d'abord ; recents : combien le sont
// depuis sept jours ; nombres : cartes des autres colonnes ; cle, cartes : ce
// qui change le tableau (vue, recherche, bons ouverts), et donc la mesure
// → { tableau (à poser sur la grille, Facturé en dernier), montrees }
export function useColonneFactures({ bons, recents, nombres, cle, cartes }) {
  const tableau = useRef(null);
  const [ajout, setAjout] = useState({ n: 0 });
  const enPlus = ajout.cle === cle && ajout.cartes === cartes ? ajout.n : 0;
  const montrees = bons.slice(0, nbFacturesMontrees(nombres, recents) + enPlus);
  const reste = bons.length - montrees.length;

  useLayoutEffect(() => {
    const grille = tableau.current;
    if (!grille || !reste) return;
    function mesurer() {
      const colonnes = [...grille.children].map((c) => [...c.querySelectorAll(".carte-atelier")].map((x) => x.getBoundingClientRect()));
      const siennes = colonnes.pop();
      if (!siennes.length || !siennes[0].height) return; // colonne vide ou cachée
      const bas = siennes.at(-1).bottom;
      const n = nbCartesManquantes({ bas, cible: Math.max(0, ...colonnes.map((c) => c.at(-1)?.bottom || 0)), pas: (bas - siennes[0].top) / siennes.length });
      if (n) setAjout({ cle, cartes, n: enPlus + Math.min(n, reste) });
    }
    mesurer();
    const veille = new ResizeObserver(mesurer);
    veille.observe(grille);
    return () => veille.disconnect();
  }, [cle, cartes, enPlus, reste]);

  return { tableau, montrees };
}
