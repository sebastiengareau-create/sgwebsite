"use client";

// En-tête de la Vue d'ensemble : le tableau de bord d'une auto (d'un motorisé
// pour la déclinaison VR). Les cadrans et les voyants de l'image sont vides ;
// les vrais chiffres y sont dessinés : les revenus du mois et le seuil à
// passer, l'atelier d'aujourd'hui, les mois de réserve, et six voyants qui
// s'allument quand quelque chose demande une action. Un clic y mène. Au
// téléphone : les revenus et les voyants. Styles : .ens-bord, globals.css ;
// géométrie des images : lib/decorsBandeaux.js.

import { useEffect, useState } from "react";
import Link from "next/link";
import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, matriceVers } from "@/lib/decorsBandeaux";
import { VOYANTS, deMois, echelleCadran, milliers, niveauReserve, pourcent } from "@/lib/ensembleVisuel";
import { argent, nombre } from "@/lib/format";
import { Icone } from "../components/StyleSection";

const N = "\u00a0", DEBUT = 135, TOUR = 270; // les graduations, en degrés
const ECLAIRE = { bon: "#43c572", moyen: "#e9a52f", danger: "#ff5a48", eteint: "#4a5361" };
const polaire = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)].map((v) => Math.round(v * 100) / 100);
export const arc = (r, a, b) => { const [x1, y1] = polaire(r, a), [x2, y2] = polaire(r, b); return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`; };
const larg = (c) => Math.round(c[1][0] - c[0][0]), haut = (c) => Math.round(c[2][1] - c[1][1]);
const surImage = (coins) => ({ width: larg(coins), height: haut(coins), transform: matriceVers(coins, larg(coins), haut(coins)) });

// max, pas : l'échelle ; sous : petites graduations par pas ; valeur : où
// pointe l'aiguille (null : au repos) ; zones : [[de, à, couleur]] ; repere :
// un petit triangle sur le tour (le seuil) ; href ou onClick : ce qu'ouvre un
// clic
function Cadran({ coins, max, pas, sous, valeur, zones, repere = null, unite, texte, petit, ecrire = (v) => v, href, onClick }) {
  // L'aiguille monte de zéro à l'arrivée sur la page
  const [parti, setParti] = useState(false);
  useEffect(() => { const t = setTimeout(() => setParti(true), 120); return () => clearTimeout(t); }, []);
  const a = (v) => DEBUT + (Math.max(0, Math.min(v, max * 1.02)) / max) * TOUR, k = petit ? 1.75 : 1;
  const graduations = Array.from({ length: Math.round((max / pas) * sous) + 1 }, (_, i) => ({ v: (i * pas) / sous, grand: i % sous === 0 }));
  const dessin = (
    <svg className="cadran-svg" viewBox="-100 -100 200 200" aria-hidden="true">
      {zones.filter(([de, vers]) => vers > de).map(([de, vers, c]) => <path key={c + de} d={arc(petit ? 84 : 87, a(de), a(vers))} fill="none" stroke={c} strokeWidth={3.4 * k} />)}
      {graduations.map(({ v, grand }) => { const [x1, y1] = polaire(petit ? 80 : 84, a(v)), [x2, y2] = polaire(grand ? (petit ? 66 : 75) : petit ? 74 : 79.5, a(v)); return <path key={v} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={grand ? "#fff" : "#9aa4b0"} strokeWidth={(grand ? 2.2 : 1.1) * (petit ? 1.5 : 1)} />; })}
      {!petit && graduations.filter((g) => g.grand).map(({ v }) => { const [x, y] = polaire(66, a(v)); return <text key={v} x={x} y={y} fontSize="12.5">{ecrire(v)}</text>; })}
      {repere !== null && <path d="M-4.6 -4L4.6 -4L0 4.6Z" fill="#fff" transform={`translate(${polaire(91.5, a(repere)).join(" ")}) rotate(${Math.round((a(repere) + 90) * 100) / 100})`} />}
      <g className="aig" style={{ "--a": `${parti && valeur !== null ? Math.round(a(valeur) * 100) / 100 : DEBUT}deg` }}><path d={`M${petit ? 60 : 57.5} ${-3.4 * k}L${petit ? 84 : 88} ${-1.1 * k}L${petit ? 84 : 88} ${1.1 * k}L${petit ? 60 : 57.5} ${3.4 * k}Z`} fill={estVr ? "#ffc247" : "#ff7a2a"} /></g>
      {unite && <text x="0" y="78" fontSize="12.5" style={{ fill: "#aeb7c3" }}>{unite}</text>}
    </svg>
  );
  const commun = { className: "piece-bord cadran", style: surImage(coins), title: texte, "aria-label": texte };
  if (href) return <Link href={href} {...commun}>{dessin}</Link>;
  return onClick ? <button type="button" onClick={onClick} {...commun}>{dessin}</button> : <div role="img" {...commun}>{dessin}</div>;
}
// Le chiffre au milieu du cadran
const Moyeu = ({ coins, dessus, valeur, dessous, petit }) => <div className={`piece-bord moyeu${petit ? " petit" : ""}`} style={surImage(coins)} aria-hidden="true">{dessus && <small>{dessus}</small>}<b className={valeur.length > 8 ? "long" : undefined}>{valeur}</b>{dessous && <em>{dessous}</em>}</div>;

function Bord({ variante, mois, seuil, compta, atelier, reserve, avis, acces, onVoyant, onRevenus }) {
  const c = DECORS.ensemble[variante], { l, h } = TAILLES_DECOR[variante], revenus = mois.totalRevenus, { max, pas } = echelleCadran(revenus, seuil);
  const echelleK = pas >= 1000, part = seuil ? Math.round((revenus / seuil) * 100) : null;
  return (
    <div className={`decor ${variante}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageDecor("ensemble", variante, 0, estVr)} alt="" width={l} height={h} decoding="async" />
      <Cadran
        coins={c.revenus} max={max} pas={pas} sous={5} valeur={compta ? revenus : null} repere={compta && seuil ? seuil : null} unite={echelleK ? `${N}k$` : "$"} ecrire={(v) => (echelleK ? milliers(v, 0) : v)}
        zones={compta && seuil ? [[0, seuil, ECLAIRE.eteint], [seuil, max, ECLAIRE.bon]] : [[0, max, ECLAIRE.eteint]]} onClick={compta ? onRevenus : undefined}
        texte={compta ? `Revenus ${deMois(mois)} : ${argent(revenus, 0)}${seuil ? `, sur un seuil de rentabilité de ${argent(seuil, 0)}` : ""}` : "Revenus : le module Comptabilité est inactif"}
      />
      <Moyeu coins={c.revenusCentre} dessus="Revenus" valeur={compta ? argent(revenus, 0) : "—"} dessous={part === null || !compta ? "" : part >= 100 ? "seuil passé" : `${pourcent(part)} du seuil`} />
      <div className="piece-bord voyants" style={surImage(c.voyants)}>
        {VOYANTS.map((v) => {
          const a = avis.find((x) => x.id === v.id), texte = a ? a.titre : v.eteint;
          return <button key={v.id} type="button" className={a?.ton} title={texte} aria-label={texte} disabled={!a} onClick={() => onVoyant(v.id)}><span><Icone nom={v.icone} taille={19} />{a && <b>{a.n > 99 ? "99+" : a.n}</b>}</span><small>{v.nom}</small></button>;
        })}
      </div>
      {c.atelier && (
        <>
          <Cadran
            coins={c.atelier} max={100} pas={20} sous={4} valeur={atelier?.ouvert ? atelier.part : null} zones={[[0, 90, ECLAIRE.eteint], [90, 100, ECLAIRE.danger]]} unite="%" href={acces.calendrier ? "/secretaire/calendrier" : undefined}
            texte={!atelier ? "Atelier : le module Calendrier est inactif" : atelier.ouvert ? `Atelier : ${pourcent(atelier.part)} des heures d'aujourd'hui sont prises` : "Atelier : fermé aujourd'hui"}
          />
          <Moyeu coins={c.atelierCentre} dessus="Atelier" valeur={!atelier ? "—" : atelier.ouvert ? pourcent(atelier.part) : "Fermé"} dessous={!atelier ? "" : atelier.ouvert ? "heures prises" : "aujourd'hui"} />
          <Cadran
            petit coins={c.reserve} max={3} pas={1} sous={2} valeur={compta && reserve !== null ? reserve : null} zones={[[0, 1, ECLAIRE.danger], [1, 2, ECLAIRE.moyen], [2, 3, ECLAIRE.bon]]} onClick={compta ? onRevenus : undefined}
            texte={compta && reserve !== null ? `Réserve : ${nombre(reserve, 1)} mois de dépenses en banque${niveauReserve(reserve) === "bon" ? "" : ", vise 3"}` : "Réserve : pas encore assez de chiffres"}
          />
          <Moyeu petit coins={c.reserveCentre} valeur={compta && reserve !== null ? nombre(reserve, Math.abs(reserve) >= 10 ? 0 : 1) : "—"} dessous={compta && reserve !== null ? "mois" : ""} />
          <div className="piece-bord nom-jauge" style={{ transform: `translate(${(c.reserve[0][0] + c.reserve[1][0]) / 2}px, 153px)` }} aria-hidden="true"><span>Réserve</span></div>
        </>
      )}
    </div>
  );
}

// mois : celui en cours ; seuil : le sien, ou null ; compta : ses chiffres
// existent ; atelier : { ouvert, part } ou null ; reserve : mois, ou null ;
// avis : avisDuJour ; onVoyant(id) ; onRevenus() ; children : les boutons
export default function BandeauEnsemble({ titre, phrase, children, ...bord }) {
  return (
    <section className="bandeau-photo ens-bord" aria-label="En-tête">
      <Bord variante="etroit" {...bord} />
      <Bord variante="large" {...bord} />
      <div className="voile" aria-hidden="true" />
      <div className="texte"><h1>{titre}</h1><p>{phrase}</p>{children}</div>
    </section>
  );
}
