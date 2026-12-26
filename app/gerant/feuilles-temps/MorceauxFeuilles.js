"use client";

// Les morceaux des Feuilles de temps : la pastille de quelqu'un, ses jours en
// petites barres, sa journée heure par heure, et la boîte qui s'ouvre au
// milieu de l'écran. Styles : .fdt, globals.css.

import { useEffect, useRef } from "react";
import { heureDe, texteHeures, urlPhotoEmploye } from "@/lib/employesVisuel";
import { couleurRole } from "@/lib/equipeVisuel";
import { LIBELLES_QUART, caseDuJour, jourDit, segmentsJour } from "@/lib/quartsVisuel";
import { initiales } from "../employes/VisuelEmploye";

// e : { id, nom, role, photoLe } ; couleur : l'état de sa feuille
export function Av({ e, couleur, petit }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <i className={`av${petit ? " petit" : ""}`} style={{ "--q": couleurRole(e.role), "--c": couleur }} aria-hidden="true">{e.photoLe ? <img src={urlPhotoEmploye(e)} alt="" /> : initiales(e.nom)}{couleur && <u />}</i>;
}

// Une colonne par jour montré, une fente entre les semaines
export const colonnesRuban = (semaines) => semaines.map((s) => `repeat(${s.jours.length}, minmax(0, 1fr))`).join(" 7px ");
export const jourTitre = (c) => `${jourDit(c.cle)} : ${c.ferie?.heures > 0 ? `${c.ferie.nom}, ` : ""}${c.heures > 0 ? texteHeures(c.heures) : c.ton === "futur" ? "à venir" : c.ton === "rouge" ? "à corriger" : "rien"}`;
export function Ruban({ f, semaines, options }) {
  return (
    <span className="fdt-ruban" style={{ gridTemplateColumns: colonnesRuban(semaines) }} aria-hidden="true">
      {semaines.map((s, i) => [
        i > 0 && <i key={`s${s.dimanche}`} />,
        ...s.jours.map((cle) => {
          const c = caseDuJour(f, cle, options);
          return <span key={cle} className={c.ton || undefined} title={jourTitre(c)}><u style={{ height: `${Math.min(100, Math.max(c.heures > 0 || ["rouge", "jaune"].includes(c.ton) ? 12 : 0, c.heures * 10))}%` }} /></span>;
        }),
      ])}
    </span>
  );
}

// Sa journée : le travail, le dîner, les pauses ; ce qui n'a pas de fin en
// rouge. fenetre : fenetreChronologie
const CLASSES = { TRAVAIL: "t", DINER: "d", PAUSE: "p" };
export function Piste({ jour, ferie, fenetre: { min, max }, maintenant }) {
  const pct = (m) => ((Math.min(Math.max(m, min), max) - min) / (max - min)) * 100, segments = segmentsJour(jour, maintenant);
  return (
    <span className="fdt-piste" aria-hidden="true">
      {ferie && !segments.length && <i className="f" />}
      {segments.map((s) => <i key={s.id} className={`${CLASSES[s.type]}${s.ouvert && !jour.enCours ? " ouvert" : ""}${s.taches ? " selon" : ""}`} title={LIBELLES_QUART[s.type]} style={{ left: `${pct(s.debut)}%`, width: `max(2px, ${pct(s.fin) - pct(s.debut)}%)` }} />)}
    </span>
  );
}

// « 8 h à 17 h », « 8 h à maintenant », « 8 h, pas de sortie »
export const Plage = ({ x, enCours, manque = "pas de sortie" }) => <>{heureDe(x.debut)}{x.fin ? ` à ${heureDe(x.fin)}` : enCours ? " à maintenant" : <>, <span className="m">{manque}</span></>}</>;

// La boîte : Échap ou un clic à côté la ferme, la page ne défile plus derrière
export function Boite({ titre, sous, onFermer, danger, large, children }) {
  const boite = useRef(null), fermer = useRef(onFermer);
  fermer.current = onFermer; // eslint-disable-line react-hooks/refs
  useEffect(() => {
    const avant = document.activeElement, defile = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    (boite.current?.querySelector("[data-premier]") || boite.current)?.focus({ preventScroll: true });
    const touche = (e) => { if (e.key === "Escape") { e.stopPropagation(); fermer.current(); } };
    document.addEventListener("keydown", touche, true);
    return () => { document.body.style.overflow = defile; document.removeEventListener("keydown", touche, true); avant?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <div className="fdt-voile" onMouseDown={(e) => { if (e.target === e.currentTarget) onFermer(); }}>
      <section ref={boite} tabIndex={-1} className={`fdt-boite${large ? " large" : ""}`} role="dialog" aria-modal="true" aria-label={titre}>
        <header><div><h2 className={danger ? "danger" : undefined}>{titre}</h2>{sous && <p>{sous}</p>}</div><button type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button></header>
        {children}
      </section>
    </div>
  );
}
