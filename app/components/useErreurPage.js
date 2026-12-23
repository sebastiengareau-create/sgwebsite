"use client";

import { useEffect, useState } from "react";
import { versionPerimee } from "@/lib/plantagesCalculs";

const CLE = "rechargement-version";

// Ce que fait une page d'erreur en arrivant (app/error.js, app/global-error.js) :
//  - l'appli vient d'être mise à jour et cette page est l'ancienne : on la
//    recharge toute seule, une fois par minute au plus (jamais en boucle) ;
//  - sinon le plantage est noté (/api/plantages), sauf s'il vient du serveur
//    (digest) : celui-là l'est déjà (instrumentation.js).
// Retourne true pendant le rechargement.
export function useErreurPage(error) {
  const [recharge, setRecharge] = useState(false);
  useEffect(() => {
    console.error(error);
    if (versionPerimee(error)) {
      let dernier = 0;
      try { dernier = Number(sessionStorage.getItem(CLE)) || 0; } catch {}
      if (Date.now() - dernier > 60000) {
        try {
          sessionStorage.setItem(CLE, String(Date.now()));
          setRecharge(true);
          window.location.reload();
        } catch {} // sans mémoire du navigateur : le bouton Réessayer
      }
      return;
    }
    if (error?.digest) return;
    fetch("/api/plantages", {
      method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true,
      body: JSON.stringify({ chemin: window.location.pathname, type: error?.name, message: String(error?.message || "").slice(0, 1000) }),
    }).catch(() => {});
  }, [error]);
  return recharge;
}
