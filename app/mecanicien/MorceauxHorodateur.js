"use client";

// Les morceaux de l'Horodateur : la pastille de quelqu'un, la vignette d'un
// travail, le bouton de son chrono, et la montre qui tourne. Styles : .hor,
// globals.css.

import { useEffect, useState } from "react";
import { chronoLisible, dureeChrono, tempsTravail, textePrevu, texteReste } from "@/lib/horodateurVisuel";
import { heureDe, urlPhotoEmploye } from "@/lib/employesVisuel";
import { couleurRole } from "@/lib/equipeVisuel";
import { imageTravail } from "@/lib/visuelBon";
import { initiales } from "../gerant/employes/VisuelEmploye";

export const VERT = "#2f8f4f", BLEU = "#2f6fbf", ROUGE = "#d64545", GRIS = "#7b8494";

// L'heure, à la seconde, tant que quelque chose tourne. depart : l'heure de la
// page, la même au serveur et au navigateur
export function useSeconde(depart, actif = true) {
  const [maintenant, setMaintenant] = useState(() => new Date(depart));
  useEffect(() => {
    setMaintenant(new Date());
    if (!actif) return;
    const minuterie = setInterval(() => setMaintenant(new Date()), 1000);
    return () => clearInterval(minuterie);
  }, [actif]);
  return maintenant;
}

export const Jouer = ({ taille = 13 }) => <svg width={taille} height={taille} viewBox="0 0 12 12" aria-hidden="true"><path d="M2.6 1.3v9.4a.7.7 0 0 0 1.05.6l7.7-4.7a.7.7 0 0 0 0-1.2l-7.7-4.7a.7.7 0 0 0-1.05.6z" fill="currentColor" /></svg>;
export const Carre = ({ taille = 12 }) => <svg width={taille} height={taille} viewBox="0 0 12 12" aria-hidden="true"><rect x="1" y="1" width="10" height="10" rx="2" fill="currentColor" /></svg>;

// e : { nom, role, photoLe } ; couleur : son état, en pastille
export function Av({ e, couleur, petit }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <i className={`av${petit ? " petit" : ""}`} style={{ "--q": couleurRole(e.role || "MECANICIEN"), "--c": couleur }} aria-hidden="true">{e.photoLe ? <img src={urlPhotoEmploye(e)} alt="" /> : initiales(e.nom)}{couleur && <u />}</i>;
}
// eslint-disable-next-line @next/next/no-img-element
export const Vignette = ({ nom, children }) => <span className="im">{nom ? <img src={imageTravail(nom)} alt="" loading="lazy" decoding="async" /> : children}</span>;

// Le bon d'une ligne, en premier : son numéro, puis son client
export const NoBon = ({ numero, client }) => <span className="hor-no"><em>Bon {numero}</em>{client && <strong>{client}</strong>}</span>;

// Le bouton d'un chrono. arreter : le mien tourne ; aider : quelqu'un y est déjà
export function BoutonChrono({ tache, poincons, arreter, aider, texte, interne }) {
  const attend = poincons.occupe === `${interne ? "interne" : "tache"}:${tache.id}`, dit = texte || (arreter ? "Arrêter" : aider ? "Aider" : "Démarrer");
  return (
    <button type="button" className={`hor-go${arreter ? " stop" : aider ? " neutre" : ""}`} disabled={poincons.bloque} aria-label={`${dit} : ${tache.nom}`} title={aider ? "Démarrer ton chrono sur ce travail" : undefined} onClick={() => (interne ? poincons.interne : poincons.poinconner)(tache, arreter)}>
      {arreter ? <Carre /> : <Jouer />}{attend ? "Un instant…" : dit}
    </button>
  );
}

const TOUR = 2 * Math.PI * 88;
// La montre d'un travail : le chrono qui tourne (le mien d'abord), le tour
// rempli selon le temps prévu. petite : au téléphone, en haut de la page
export function Montre({ tache, bon, moiId, depart, petite }) {
  const actif = tache.actifs.find((a) => a.employeId === moiId) || tache.actifs[0], maintenant = useSeconde(depart, !!actif);
  const t = tempsTravail(tache, maintenant), ecoule = actif ? Math.max(0, maintenant - new Date(actif.debut)) / 3600000 : t.fait, avant = actif && t.fait - ecoule >= 1 / 60;
  const couleur = !actif ? GRIS : t.trop ? ROUGE : VERT, l = petite ? 15 : 11;
  const sous = t.prevu ? (avant ? `${dureeChrono(t.fait)} sur ${dureeChrono(t.prevu)}` : `sur ${textePrevu(t.prevu)}`) : avant ? `${dureeChrono(t.fait)} en tout` : actif || !t.fait ? "" : "déjà fait";
  const dit = actif ? texteReste(t) || `Depuis ${heureDe(actif.debut)}` : bon?.pretLe ? "Prêt" : t.fait ? texteReste(t) || "Commencé" : bon?.pour ? `Prévu à ${heureDe(bon.pour.debut)}` : "Pas commencé";
  return (
    <span className={`hor-montre${petite ? " petite" : ""}`} style={{ "--c": couleur }}>
      <svg viewBox="-100 -100 200 200" aria-hidden="true">
        <circle r="88" fill="none" stroke={`color-mix(in srgb, ${couleur} 16%, var(--surface))`} strokeWidth={l} />
        {t.part > 0 && <circle r="88" fill="none" stroke={couleur} strokeWidth={l} strokeLinecap="round" strokeDasharray={`${Math.round(TOUR * t.part * 10) / 1000} ${Math.round(TOUR * 10) / 10}`} transform="rotate(-90)" />}
        {!petite && Array.from({ length: 60 }, (_, i) => <path key={i} d={`M0 -76L0 ${i % 5 ? -73 : -69}`} stroke="var(--text-muted)" strokeOpacity={i % 5 ? 0.35 : 0.8} strokeWidth={i % 5 ? 1.2 : 2} transform={`rotate(${i * 6})`} />)}
      </svg>
      <span className="dedans"><b>{petite || !actif ? (t.fait || petite ? dureeChrono(ecoule) : "0:00:00") : chronoLisible(ecoule)}</b>{!petite && <>{sous && <small>{sous}</small>}<em>{dit}</em></>}</span>
    </span>
  );
}
