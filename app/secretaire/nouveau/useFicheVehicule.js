"use client";

import { useEffect, useState } from "react";

// La fiche courte d'un véhicule du dossier (v.id) ou de celui qu'on écrit.
// → { vehicule, photo, derniere }, ou null
export function useFicheVehicule(v) {
  const connu = v && (v.id || v.marque);
  const cle = connu ? new URLSearchParams(Object.entries({ id: v.id, annee: v.annee, marque: v.marque, modele: v.modele, version: v.version }).filter(([, x]) => x).map(([k, x]) => [k, String(x)])).toString() : "";
  const suite = v?.id ? [v.plaque, v.kilometrage].join("|") : ""; // corrigé sur place : à relire
  const [lue, setLue] = useState(null);
  useEffect(() => {
    if (!cle) return;
    const arret = new AbortController();
    const depart = setTimeout(async () => {
      const r = await fetch(`/api/vehicules/fiche?${cle}`, { signal: arret.signal }).catch(() => null);
      const fiche = r?.ok ? await r.json().catch(() => null) : null;
      if (fiche) setLue({ cle, fiche });
    }, 250);
    return () => { clearTimeout(depart); arret.abort(); };
  }, [cle, suite]);
  return cle && lue?.cle === cle ? lue.fiche : null;
}
