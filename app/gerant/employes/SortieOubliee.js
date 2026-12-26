"use client";

// Une sortie oubliée (ou un poinçon qui tourne encore), corrigée d'un clic dans
// l'aperçu : à l'heure de fermeture, à celle déjà mise, ou à une autre heure.
// Partagé par l'aperçu d'un employé (ApercuEmploye.js), celui de la Vue
// d'ensemble (app/gerant/ApercuEnsemble.js) et sa feuille de temps
// (app/gerant/feuilles-temps/ApercuFeuille.js). Styles : .voir, globals.css.

import { useRef, useState } from "react";
import { libelleHeure } from "@/lib/calendrierVisuel";
import { finChoisie, finConfirmable, finProposee, heureDe, texteHeures, texteOubli } from "@/lib/employesVisuel";
import { dateHeureLocaleVersUTC } from "@/lib/temps";

export async function envoyer(adresse, method, corps) {
  const json = corps && !(corps instanceof FormData);
  const res = await fetch(adresse, { method, ...(json && { headers: { "Content-Type": "application/json" } }), body: json ? JSON.stringify(corps) : corps }).catch(() => null);
  const data = (await res?.json().catch(() => null)) || {};
  if (!res?.ok) throw new Error(data.erreur || "Pas de réponse du serveur. Réessaie.");
  return data;
}

const heureChamp = (h) => { const [a, b] = h.split(":").map(Number); return a + b / 60; };
// « AAAA-MM-JJTHH:MM », heure du Québec, à la minute suivante : la fin d'un
// poinçon doit suivre son début
const localeDe = (instant) => new Date(Math.ceil(new Date(instant) / 60000) * 60000).toLocaleString("sv-SE", { timeZone: "America/Toronto" }).slice(0, 16).replace(" ", "T");

// oubli : l'oubli à corriger (lib/tableauEmployes.js), ou rien ;
// agir(geste, texte) : fait le geste, puis montre le texte (ou le refus)
export function useSortieOubliee(oubli, agir) {
  const [heure, setHeure] = useState(null); // l'heure de sortie choisie à la main
  const champ = useRef(null);
  // La sortie du quart (ou la fin du poinçon), puis les poinçons restés
  // ouverts avec lui. choix : « 17:00 », ou null pour garder celle déjà mise
  const corriger = (choix) => agir(async () => {
    const fin = choix && finChoisie(oubli, choix);
    if (oubli.genre === "quart") await envoyer(`/api/quarts/${oubli.id}`, "PATCH", { sortie: fin });
    else await envoyer("/api/poincons-oublies", "PATCH", { type: oubli.genre, id: oubli.id, ...(fin ? { fin } : { accepter: true }) });
    for (const p of oubli.poincons) await envoyer("/api/poincons-oublies", "PATCH", { type: p.genre, id: p.id, fin: fin || localeDe(oubli.fin) });
  }, choix ? `${oubli.genre === "quart" ? "Sortie" : "Fin"} mise à ${libelleHeure(heureChamp(choix))}.` : `${oubli.genre === "quart" ? "Sortie" : "Poinçon"} de ${heureDe(oubli.fin)} confirmé${oubli.genre === "quart" ? "e" : ""}.`);
  function choisirHeure() {
    setHeure((h) => h ?? (finProposee(oubli) || (oubli.fin ? localeDe(oubli.fin).slice(11) : "")));
    requestAnimationFrame(() => { champ.current?.focus(); champ.current?.scrollIntoView({ block: "center", behavior: "smooth" }); });
  }
  return { oubli, heure, setHeure, champ, corriger, choisirHeure };
}

// oublis : ceux de la personne, le premier est celui à corriger ; sortie :
// useSortieOubliee ; doux : en jaune, rien n'est bloqué ; suite : ce qui vient
// ensuite, dit autrement
export default function SortieOubliee({ oublis, aujourdhui, doux, suite, sortie: { oubli, heure, setHeure, champ, corriger, choisirHeure }, occupe }) {
  const { titre, texte } = texteOubli(oubli, aujourdhui), ferme = finProposee(oubli);
  const duree = heure && (dateHeureLocaleVersUTC(finChoisie(oubli, heure)) - new Date(oubli.debut)) / 3600000;
  return (
    <div className={`bloc voir${doux ? " doux" : ""}`}>
      <b>{titre}</b>{texte}
      {heure === null ? (
        <div>
          {ferme && <button type="button" disabled={occupe} onClick={() => corriger(ferme)} title="L'heure de fermeture, ce jour-là">{libelleHeure(heureChamp(ferme))}</button>}
          {finConfirmable(oubli) && <button type="button" disabled={occupe} onClick={() => corriger(null)}>{oubli.genre === "quart" ? `${heureDe(oubli.fin)}, c'est bon` : "C'est correct"}</button>}
          <button type="button" disabled={occupe} onClick={choisirHeure}>Autre heure</button>
        </div>
      ) : (
        <form onSubmit={(ev) => { ev.preventDefault(); if (heure) corriger(heure); }}>
          <label>{oubli.genre === "quart" ? "Sortie à" : "Terminé à"}<input ref={champ} type="time" required value={heure} onChange={(ev) => setHeure(ev.target.value)} /></label>
          <button type="submit" className="plein" disabled={occupe || !heure}>{occupe ? "Un instant…" : "Enregistrer"}</button>
          <button type="button" disabled={occupe} onClick={() => setHeure(null)}>Annuler</button>
          {duree > 0 && <small>{duree > 16 ? "Le lendemain : " : "Soit "}{texteHeures(duree)} après son {oubli.genre === "quart" ? "entrée" : "début"}</small>}
        </form>
      )}
      {suite}
      {oublis.length > 1 && <p>Ensuite : {texteOubli(oublis[1], aujourdhui).court.toLowerCase()}{oublis.length > 2 && `, et ${oublis.length - 2} de plus`}.</p>}
    </div>
  );
}
