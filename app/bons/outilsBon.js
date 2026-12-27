"use client";

// Ce que les morceaux de la fiche d'un bon (BonDetailClient.js) ont en commun

import { useEffect, useState } from "react";

// Appel à l'API. corps : envoyé en JSON. → { ok, data, erreur }
export async function appeler(url, methode = "POST", corps) {
  const res = await fetch(url, {
    method: methode,
    ...(corps !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }),
  }).catch(() => null);
  const data = (await res?.json().catch(() => null)) || {};
  return { ok: !!res?.ok, data, erreur: res?.ok ? "" : data.erreur || "Pas de réponse du serveur. Vérifie la connexion et réessaie." };
}

// L'heure affichée : celle du chargement de la page, puis elle avance tant
// qu'un chrono tourne
export function useMaintenant(depart, vivant) {
  const [maintenant, setMaintenant] = useState(() => new Date(depart));
  useEffect(() => {
    setMaintenant(new Date());
    if (!vivant) return;
    const minuterie = setInterval(() => setMaintenant(new Date()), 15000);
    return () => clearInterval(minuterie);
  }, [vivant, depart]);
  return maintenant;
}

// Valeur saisie avec une virgule ou un point ; NaN si ce n'est pas un nombre
export const nombreSaisi = (v) => parseFloat(String(v).replace(",", "."));
