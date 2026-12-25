"use client";

import { useEffect, useState } from "react";
import { adresseRecherche, anneesAChercher, choisirPhotoModele } from "@/lib/photoModele";

// Photo d'un véhicule du même modèle, cherchée sur Wikimedia Commons par le
// navigateur (lib/photoModele.js) : une seule recherche par modèle, gardée sur
// l'appareil pendant un mois. Sans réponse, ou au moindre doute, rien : le
// dessin du genre de véhicule reste à l'écran.
const CLE = "photos-modele";
const GARDE_MS = 30 * 86400000;
const DELAI_MS = 8000;
let reprise = 0; // après un refus du site, on attend avant de redemander

const lire = () => { try { return JSON.parse(localStorage.getItem(CLE)) || {}; } catch { return {}; } };
function garder(modele, photo) {
  try {
    const recentes = Object.entries(lire()).filter(([, v]) => Date.now() - v.le < GARDE_MS).slice(-200);
    localStorage.setItem(CLE, JSON.stringify({ ...Object.fromEntries(recentes), [modele]: { le: Date.now(), photo } }));
  } catch {}
}

// vehicule : { annee, marque, modele, voisins }, ou null s'il a sa photo.
// → { photo: { src, page, auteur, licence } | null, oublier }
export function usePhotoModele(vehicule) {
  const annees = anneesAChercher(vehicule || {});
  const cle = annees.length ? [vehicule.marque, vehicule.modele, vehicule.annee].join("|").toLowerCase() : null;
  const [trouvee, setTrouvee] = useState(null); // { cle, photo }

  useEffect(() => {
    if (!cle) return;
    const gardee = lire()[cle];
    if (gardee && Date.now() - gardee.le < GARDE_MS) return setTrouvee({ cle, photo: gardee.photo });
    if (Date.now() < reprise) return;
    const controleur = new AbortController();
    const depart = setTimeout(async () => { // pas à chaque bon vu en passant
      const limite = setTimeout(() => controleur.abort(), DELAI_MS);
      try {
        let photo = null;
        for (const annee of annees) {
          const r = await fetch(adresseRecherche(vehicule, annee), { signal: controleur.signal, credentials: "omit", referrerPolicy: "no-referrer" });
          if (!r.ok) throw new Error(String(r.status));
          photo = choisirPhotoModele((await r.json()).query?.pages, vehicule, vehicule.voisins);
          if (photo) break;
        }
        garder(cle, photo);
        setTrouvee({ cle, photo });
      } catch (e) {
        if (e.name !== "AbortError") reprise = Date.now() + 10 * 60000;
      } finally {
        clearTimeout(limite);
      }
    }, 600);
    return () => { clearTimeout(depart); controleur.abort(); };
  }, [cle]); // eslint-disable-line react-hooks/exhaustive-deps

  return {
    photo: trouvee?.cle === cle && cle ? trouvee.photo : null,
    oublier: () => { garder(cle, null); setTrouvee({ cle, photo: null }); },
  };
}
