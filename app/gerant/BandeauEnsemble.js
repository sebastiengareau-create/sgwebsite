"use client";

// En-tête de la Vue d'ensemble : le tableau de bord d'une auto (d'un motorisé
// pour la déclinaison VR). Les cadrans et les voyants de l'image sont vides ;
// les vrais chiffres y sont dessinés : les revenus du mois et le seuil à
// passer, l'argent en banque, le bénéfice du mois, et six voyants qui
// s'allument quand quelque chose demande une action. Un clic y mène. Au
// téléphone : les revenus et les voyants. Styles : .ens-bord, globals.css ;
// géométrie des images : lib/decorsBandeaux.js.

import { useEffect, useState } from "react";
import Link from "next/link";
import { CLIENT, estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, surImage } from "@/lib/decorsBandeaux";
import { argentCourt, benefice, deMois, echelleBanque, echelleBenefice, echelleCadran, milliers, pourcent, voyantsDuBord } from "@/lib/ensembleVisuel";
import { argent, nombre } from "@/lib/format";
import { useMontants } from "../components/Montants";
import { Icone } from "../components/StyleSection";

const N = "\u00a0", DEBUT = 135, TOUR = 270; // les graduations, en degrés
const ECLAIRE = { bon: "#43c572", moyen: "#e9a52f", danger: "#ff5a48", eteint: "#4a5361" };
const polaire = (r, a) => [r * Math.cos((a * Math.PI) / 180), r * Math.sin((a * Math.PI) / 180)].map((v) => Math.round(v * 100) / 100);
export const arc = (r, a, b) => { const [x1, y1] = polaire(r, a), [x2, y2] = polaire(r, b); return `M${x1} ${y1}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x2} ${y2}`; };

// min, max, pas : l'échelle ; sous : petites graduations par pas ; valeur : où
// pointe l'aiguille (null : au repos) ; zones : [[de, à, couleur]] ; repere :
// un petit triangle sur le tour (le seuil) ; href ou onClick : ce qu'ouvre un
// clic
function Cadran({ coins, min = 0, max, pas, sous, valeur, zones, repere = null, unite, texte, petit, ecrire = (v) => v, href, onClick }) {
  // L'aiguille monte de zéro à l'arrivée sur la page
  const { cache } = useMontants();
  const [parti, setParti] = useState(false);
  useEffect(() => { const t = setTimeout(() => setParti(true), 120); return () => clearTimeout(t); }, []);
  const a = (v) => DEBUT + ((Math.max(min, Math.min(v, max + (max - min) * 0.02)) - min) / (max - min)) * TOUR, k = petit ? 1.75 : 1;
  const graduations = Array.from({ length: Math.round(((max - min) / pas) * sous) + 1 }, (_, i) => ({ v: min + (i * pas) / sous, grand: i % sous === 0 }));
  const dessin = (
    <svg className="cadran-svg" viewBox="-100 -100 200 200" aria-hidden="true">
      {zones.filter(([de, vers]) => vers > de).map(([de, vers, c]) => <path key={c + de} d={arc(petit ? 84 : 87, a(de), a(vers))} fill="none" stroke={c} strokeWidth={3.4 * k} />)}
      {graduations.map(({ v, grand }) => { const [x1, y1] = polaire(petit ? 80 : 84, a(v)), [x2, y2] = polaire(grand ? (petit ? 66 : 75) : petit ? 74 : 79.5, a(v)); return <path key={v} d={`M${x1} ${y1}L${x2} ${y2}`} stroke={grand ? "#fff" : "#9aa4b0"} strokeWidth={(grand ? 2.2 : 1.1) * (petit ? 1.5 : 1)} />; })}
      {repere !== null && <path d="M-4.6 -4L4.6 -4L0 4.6Z" fill="#fff" transform={`translate(${polaire(91.5, a(repere)).join(" ")}) rotate(${Math.round((a(repere) + 90) * 100) / 100})`} />}
      <g className="aig" style={{ "--a": `${parti && valeur !== null ? Math.round(a(valeur) * 100) / 100 : DEBUT}deg` }}><path d={`M${petit ? 60 : 57.5} ${-3.4 * k}L${petit ? 84 : 88} ${-1.1 * k}L${petit ? 84 : 88} ${1.1 * k}L${petit ? 60 : 57.5} ${3.4 * k}Z`} fill={estVr ? "#ffc247" : "#ff7a2a"} /></g>
      {unite && <text x="0" y="78" fontSize="12.5" style={{ fill: "#aeb7c3" }}>{unite}</text>}
    </svg>
  );
  // Les chiffres de l'échelle, dans leur propre dessin : Safari ne sait pas
  // rendre flou un morceau de dessin
  const chiffres = !petit && <svg className={`cadran-svg chiffres${cache ? " montant-flou" : ""}`} viewBox="-100 -100 200 200" aria-hidden="true">{graduations.filter((g) => g.grand).map(({ v }) => { const [x, y] = polaire(66, a(v)); return <text key={v} x={x} y={y} fontSize="12.5">{ecrire(v)}</text>; })}</svg>;
  const commun = { className: "piece-bord cadran", style: surImage(coins), title: texte, "aria-label": texte };
  if (href) return <Link href={href} {...commun}>{chiffres}{dessin}</Link>;
  return onClick ? <button type="button" onClick={onClick} {...commun}>{chiffres}{dessin}</button> : <div role="img" {...commun}>{chiffres}{dessin}</div>;
}
// Le chiffre au milieu du cadran
function Moyeu({ coins, dessus, valeur, dessous, petit }) { return <div className={`piece-bord moyeu${petit ? " petit" : ""}`} style={surImage(coins)} aria-hidden="true">{dessus && <small>{dessus}</small>}<b className={valeur.length > 8 ? "long" : undefined}>{useMontants().texte(valeur)}</b>{dessous && <em>{dessous}</em>}</div>; }

function Bord({ variante, mois, seuil, compta, avis, acces, onVoyant, onRevenus, onBenefice }) {
  const { bulle } = useMontants(), inactif = (nom) => `${nom} : le module Comptabilité est inactif`;
  const c = DECORS.ensemble[variante], { l, h } = TAILLES_DECOR[variante], revenus = mois.totalRevenus, { max, pas } = echelleCadran(revenus, seuil);
  const { banque, reserve, depenseMensuelle: depense } = mois, eb = echelleBanque(banque, depense), bankK = eb.pas >= 1000, gain = benefice(mois), perte = gain < -0.5, eg = echelleBenefice(gain);
  const echelleK = pas >= 1000, part = seuil ? Math.round((revenus / seuil) * 100) : null;
  return (
    <div className={`decor ${variante}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageDecor("ensemble", variante, 0, estVr)} alt="" width={l} height={h} decoding="async" />
      <Cadran
        coins={c.revenus} max={max} pas={pas} sous={5} valeur={compta ? revenus : null} repere={compta && seuil ? seuil : null} unite={echelleK ? `${N}k$` : "$"} ecrire={(v) => (echelleK ? milliers(v, 0) : v)}
        zones={compta && seuil ? [[0, seuil, ECLAIRE.eteint], [seuil, max, ECLAIRE.bon]] : [[0, max, ECLAIRE.eteint]]} onClick={compta ? onRevenus : undefined}
        texte={compta ? bulle(`Revenus ${deMois(mois)} : ${argent(revenus, 0)}${seuil ? `, sur un seuil de rentabilité de ${argent(seuil, 0)}` : ""}`) : inactif("Revenus")}
      />
      <Moyeu coins={c.revenusCentre} dessus="Revenus" valeur={compta ? argent(revenus, 0) : "—"} dessous={part === null || !compta ? "" : part >= 100 ? "seuil passé" : `${pourcent(part)} du seuil`} />
      <div className="piece-bord voyants" style={surImage(c.voyants)}>
        {voyantsDuBord(CLIENT.voyantPoinconsActifs).map((v) => {
          const a = avis.find((x) => x.id === v.id), texte = a ? a.titre : v.eteint;
          return <button key={v.id} type="button" className={a?.ton} title={texte} aria-label={texte} disabled={!a} onClick={() => onVoyant(v.id)}><span><Icone nom={v.icone} taille={19} />{a && <b>{a.n > 99 ? "99+" : a.n}</b>}</span><small>{v.nom}</small></button>;
        })}
      </div>
      {c.banque && (
        <>
          <Cadran
            coins={c.banque} max={eb.max} pas={eb.pas} sous={5} valeur={compta ? banque : null} repere={compta && depense ? depense * 3 : null} unite={bankK ? `${N}k$` : "$"} ecrire={(v) => (bankK ? milliers(v, 0) : v)}
            zones={compta && depense ? [[0, depense, ECLAIRE.danger], [depense, depense * 3, ECLAIRE.moyen], [depense * 3, eb.max, ECLAIRE.bon]] : [[0, eb.max, ECLAIRE.eteint]]}
            {...(!compta ? {} : acces.comptabilite ? { href: "/gerant/comptabilite/transactions-bancaires" } : { onClick: onRevenus })}
            texte={compta ? bulle(`En banque : ${argent(banque, 0)}${reserve === null ? "" : `, soit ${nombre(reserve, 1)} mois de dépenses${reserve >= 3 ? "" : " (vise 3)"}`}`) : inactif("En banque")}
          />
          <Moyeu coins={c.banqueCentre} dessus="En banque" valeur={compta ? argent(banque, 0) : "—"} dessous={compta && reserve !== null && reserve > 0 ? `${nombre(reserve, 1)} mois` : ""} />
          <Cadran
            petit coins={c.benefice} min={-eg.max} max={eg.max} pas={eg.pas} sous={2} valeur={compta ? gain : null} zones={compta ? [[-eg.max, 0, ECLAIRE.danger], [0, eg.max, ECLAIRE.bon]] : [[-eg.max, eg.max, ECLAIRE.eteint]]} onClick={compta ? onBenefice : undefined}
            texte={compta ? bulle(`${perte ? "Perte" : "Bénéfice"} ${deMois(mois)} : ${argent(Math.abs(gain), 0)}`) : inactif("Bénéfice")}
          />
          <Moyeu petit coins={c.beneficeCentre} valeur={compta ? argentCourt(gain) : "—"} />
          <div className="piece-bord nom-jauge" style={{ transform: `translate(${(c.benefice[0][0] + c.benefice[1][0]) / 2}px, 153px)` }} aria-hidden="true"><span>{perte && compta ? "Perte" : "Bénéfice"}</span></div>
        </>
      )}
    </div>
  );
}

// mois : celui en cours ; seuil : le sien, ou null ; compta : ses chiffres
// existent ; avis : avisDuJour ; onVoyant(id) ; onRevenus() ; onBenefice() ;
// children : les boutons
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
