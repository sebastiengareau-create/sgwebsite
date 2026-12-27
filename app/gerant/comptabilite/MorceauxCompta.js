"use client";

// Les morceaux de la Comptabilité : un montant et son signe, une tuile, la
// barre de couleurs, le gros chiffre d'un aperçu, la courbe d'un compte, les
// étapes d'une fermeture. Les autres (M, Cadre, Lignes, Pli) viennent de la
// Paie. Styles : .cpt, globals.css.

import { useEffect, useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { etapesFermeture, MOIS_COURTS, nomMois, rond } from "@/lib/comptaVisuel";
import { Icone } from "../../components/StyleSection";
import { M } from "../paie/MorceauxPaie";

// Un montant. arrondi : sans les cents ; plus : « + » devant ce qui entre
export const enSigne = (v, { arrondi, plus } = {}) => `${plus && v > 0 ? "+" : ""}${(arrondi ? rond : argent)(v)}`;
export const Montant = ({ v, ...options }) => <M>{Math.abs(v) >= 999999.5 ? <span className="long">{enSigne(v, options)}</span> : enSigne(v, options)}</M>;

export const Tuile = ({ icone, couleur }) => <span className="cpt-tuile" style={{ "--c": couleur }}><Icone nom={icone} taille={20} /></span>;

// parts : [{ cle, nom, montant, couleur }] ; max : la plus longue barre de la
// liste (barres comparables) ; sans lui, toute la largeur
export function Part({ parts, max }) {
  return <span className="pai-part" aria-hidden="true">{parts.filter((p) => p.montant > 0).map((p) => <i key={p.cle} title={`${p.nom} : ${argent(p.montant)}`} style={{ "--c": p.couleur, ...(max ? { width: `${(p.montant / max) * 100}%` } : { flexGrow: p.montant }) }} />)}</span>;
}

// Le chiffre du haut d'un aperçu ; note : à sa droite
export const Gros = ({ v, note, children }) => <div className="bloc pai-net"><div className="gros"><b className={v < 0 ? "perte" : undefined}><Montant v={v} /></b><span>{note}</span></div>{children}</div>;

// Une bande d'information dans la liste. geste : { texte, page } ou { texte, onClick }
export function Bande({ icone, couleur, titre, geste, bas, children }) {
  return (
    <div className={`cpt-bande${bas ? " bas" : ""}`} style={{ "--c": couleur }}>
      <i><Icone nom={icone} taille={21} /></i><span>{titre && <b>{titre}</b>}{children}</span>
      {geste && (geste.page ? <Link href={geste.page}>{geste.texte}</Link> : <button type="button" onClick={geste.onClick}>{geste.texte}</button>)}
    </div>
  );
}

// Des lignes cliquables : { cle, titre, montant, plus (le signe +), sous, ok, page ou onClick }
export function Liste({ titre, lignes, children }) {
  return (
    <div className="bloc cpt-liste">
      {titre && <p className="sem">{titre}</p>}
      {lignes.map((l) => {
        const contenu = <><span>{l.titre}</span><b><Montant v={l.montant} plus={l.plus} /></b>{l.sous && <small className={l.ok ? "oui" : undefined}>{l.sous}</small>}</>;
        return l.page ? <Link key={l.cle} href={l.page}>{contenu}</Link> : l.onClick ? <button key={l.cle} type="button" onClick={l.onClick}>{contenu}</button> : <div key={l.cle}>{contenu}</div>;
      })}
      {children}
    </div>
  );
}

// points : [{ cle: "2026-12", v }] ; courant : le mois en cours
export function Courbe({ points, couleur, courant }) {
  const v = points.map((p) => p.v), haut = Math.max(...v), ecart = Math.max(haut - Math.min(...v), Math.abs(haut) * 0.45, 1);
  const trace = v.map((x, i) => `${(i / Math.max(1, v.length - 1)) * 300},${66 - ((x - haut + ecart) / ecart) * 56}`).join(" ");
  return (
    <>
      <svg className="cpt-courbe" viewBox="0 0 300 74" preserveAspectRatio="none" aria-hidden="true"><polygon points={`0,74 ${trace} 300,74`} fill={couleur} opacity="0.13" /><polyline points={trace} fill="none" stroke={couleur} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" /></svg>
      <div className="cpt-axe" aria-hidden="true">{points.map((p) => <span key={p.cle}>{p.cle === courant ? "auj." : MOIS_COURTS[Number(p.cle.slice(5)) - 1]}</span>)}</div>
    </>
  );
}

// Les étapes d'une fermeture (etapesFermeture, lib/comptaVisuel.js)
export function Etapes({ liste }) {
  return (
    <ul className="cpt-etapes">
      {liste.map((e) => (
        <li key={e.cle}>
          <Icone nom={e.ok ? "crochet" : "alerte"} taille={18} couleur={e.ok ? "#2f8f4f" : "#c98a0c"} />
          <span>{e.nom}<small>{e.detail}{!e.ok && !e.requis && ". Conseillé avant de fermer."}</small></span>
          {!e.ok && e.geste && <Link href={e.geste.page}>{e.geste.texte}</Link>}
        </li>
      ))}
    </ul>
  );
}

// Ce qui se lit seulement quand on l'ouvre. version : quand elle change, on
// relit (ce qui est déjà là reste affiché en attendant)
export function useChargement(adresse, version) {
  const [lu, setLu] = useState({});
  useEffect(() => {
    if (!adresse) return;
    const arret = new AbortController();
    (async () => {
      const res = await fetch(adresse, { signal: arret.signal }).catch(() => null);
      if (arret.signal.aborted) return;
      const donnees = await res?.json().catch(() => null);
      if (!arret.signal.aborted) setLu(res?.ok && donnees ? { adresse, donnees } : { adresse, erreur: donnees?.erreur || "Pas de réponse du serveur. Réessaie." });
    })();
    return () => arret.abort();
  }, [adresse, version]);
  return lu.adresse === adresse ? lu : {};
}

// Les étapes pour fermer le mois m : déjà lues (celles du mois passé), sinon à
// demander. liste : null tant qu'on ne sait pas
export function useEtapes(m, deja, banques, version) {
  const pret = deja[m.cle]?.length ? deja[m.cle] : null, [annee, mois] = m.cle.split("-").map(Number);
  const { donnees, erreur } = useChargement(!pret && ["A_FERMER", "VERROUILLE"].includes(m.etat) ? `/api/comptabilite/periodes/${annee}/${mois}/checklist` : null, version);
  return { liste: pret || (donnees ? etapesFermeture({ checklist: donnees, banques: banques.filter((b) => b.categorie !== "CAISSE" && b.nb > 0), cle: m.cle }) : null), erreur };
}
// Le geste qui ferme le mois, ou celui de la première étape exigée qui manque
export function gesteFermer(m, liste, onFermer) {
  const manque = liste?.find((e) => e.requis && !e.ok);
  return manque?.geste ? { icone: "liste", texte: manque.geste.long, page: manque.geste.page } : { icone: "cadenas", texte: `Fermer ${nomMois(m.cle)}`, vert: true, desactive: !liste || !!manque, onClick: () => onFermer(m, liste) };
}
