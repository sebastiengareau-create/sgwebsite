"use client";

import { useEffect, useRef, useState } from "react";

// Listes dont la page ne reçoit que le présent (bons, factures, soumissions) :
// la recherche passe par le serveur pour couvrir tout l'historique, et un
// dossier de mois passé se charge à son ouverture.

// Réponse du serveur à la recherche q (GET adresse?recherche=…), null tant
// qu'elle n'est pas arrivée ; {} si le serveur ne répond pas : la page s'en
// tient alors à ce qu'elle a déjà
export function useRechercheServeur(q, adresse) {
  const [reponse, setReponse] = useState(null); // { q, donnees }
  useEffect(() => {
    if (!q) return;
    let annule = false;
    const recevoir = (donnees) => { if (!annule) setReponse({ q, donnees }); };
    const minuterie = setTimeout(() => {
      fetch(`${adresse}?recherche=${encodeURIComponent(q)}`).then((r) => (r.ok ? r.json() : {})).then(recevoir, () => recevoir({}));
    }, 300);
    return () => { annule = true; clearTimeout(minuterie); };
  }, [q, adresse]);
  return q && reponse?.q === q ? reponse.donnees : null;
}

// Mois passés déjà demandés (GET adresse?mois=AAAA-MM) ; lire : ce qu'on tire
// de la réponse. oublier : après un changement, tout se relit
export function useMoisCharges(adresse, lire) {
  const mois = useRef(new Map()); // clé du mois → promesse de son contenu
  return {
    chargerMois(cle) {
      if (!mois.current.has(cle)) {
        const promesse = fetch(`${adresse}?mois=${cle}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error()))).then(lire);
        promesse.catch(() => mois.current.delete(cle));
        mois.current.set(cle, promesse);
      }
      return mois.current.get(cle);
    },
    oublier: () => mois.current.clear(),
  };
}
