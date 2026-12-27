"use client";

// En-tête de la Productivité (la journée et la rentabilité) : un coffret de
// feutre où pendent les chronomètres de l'équipe, son nom sur une plaque de
// laiton (des clés à côté ; deux motorisés miniatures pour la déclinaison VR).
// Le cadran se remplit de ce qu'il a poinçonné, et la trotteuse tourne tant
// qu'il travaille ; un clic ouvre le sien. Au téléphone, pas d'image : l'essentiel
// en une ligne et les boutons. Styles : .prd-bandeau, globals.css ; géométrie de
// l'image : lib/decorsBandeaux.js.

import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, matriceVers } from "@/lib/decorsBandeaux";

const GRADUATIONS = Array.from({ length: 50 }, (_, i) => i);
const DECOR = DECORS.productivite.large, TROIS = 3;

// m : montresJour ou montresPeriode ; place : sa place dans le coffret (0 à 4)
function Montre({ m, place, seconde, onClick }) {
  const { chrono, papier, papiers } = DECOR, [x, y] = chrono.milieux[place], r = chrono.rayon;
  const basse = !m.eteint && m.pct > 27 && m.pct < 73;
  return (
    <button type="button" className={`montre${m.eteint ? " eteint" : ""}`} style={{ left: x - 66 }} title={m.titre} onClick={onClick}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/bandeaux/productivite-chrono.webp" alt="" width={chrono.l} height={chrono.h} style={{ left: 66 - chrono.x, top: y - chrono.y }} loading="lazy" decoding="async" />
      <svg viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`} width={2 * r} height={2 * r} style={{ left: 66 - r, top: y - r }} aria-hidden="true">
        {GRADUATIONS.map((i) => <line key={i} className={i % 5 ? "fin" : undefined} x1="0" x2="0" y1="-50" y2={i % 5 ? -47.5 : -45.5} transform={`rotate(${i * 7.2})`} />)}
        <circle className="tour" r="41" />
        {m.arcs.map((a) => <circle key={a.de} className="arc" r="41" pathLength="100" style={{ stroke: a.couleur, "--a": a.a - a.de }} strokeDasharray={`${a.a - a.de} 100`} transform={`rotate(${a.de * 3.6 - 90})`} />)}
        <text className="n" y={basse ? 34 : -28}>{basse ? 50 : 100}</text><text className="n" x="30" y="3">25</text><text className="n" x="-30" y="3">75</text>
        {/* L'aiguille vers le bas : le chiffre passe en haut, elle ne le barre pas */}
        <text className="t" y={basse ? -18 : 21}>{m.texte}</text><text className={`s ${m.ton || ""}`} y={basse ? -9.6 : 31}>{m.sous}</text>
        {!m.eteint && <path className="aiguille" d="M-1.7 9 L-0.6 -43 L0.6 -43 L1.7 9 Z" style={{ transform: `rotate(${m.pct * 3.6}deg)` }} />}
        {m.marche && <g className="trotteuse" style={{ animationDelay: `-${seconde}s` }}><line x1="0" x2="0" y1="12" y2="-45" /></g>}
        <circle className="moyeu" r="3.4" /><circle className="moyeu clair" r="1.3" />
        <path className="verre" d="M-40 -21 A45 45 0 0 1 14 -43 A62 62 0 0 0 -40 -21 Z" />
      </svg>
      <span className="plaque" style={{ width: papier.l, height: papier.h, transform: matriceVers(papiers[place].map(([a, b]) => [a - x + 66, b]), papier.l, papier.h) }}>{m.voir && <i aria-hidden="true" />}<b>{m.nom}</b></span>
    </button>
  );
}

// montres : les chronomètres, cinq au plus (les trois premiers quand la place
// manque) ; charge : l'heure de la page ; phrase, ligne (au téléphone) : ce
// qu'elles disent
export default function BandeauProductivite({ titre, montres, charge, phrase, ligne, onMontre, children }) {
  const { l, h } = TAILLES_DECOR.large, seconde = new Date(charge).getUTCSeconds();
  const serie = (liste, decalage, classe) => <span className={`montres ${classe}`}>{liste.map((m, i) => <Montre key={m.id} {...{ m, seconde }} place={i + decalage} onClick={() => onMontre(m.id)} />)}</span>;
  return (
    <section className="bandeau-photo fdt-bandeau pai-bandeau prd-bandeau" aria-label={titre}>
      <div className="decor large">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="fond" src={imageDecor("productivite", "large", 0, estVr)} alt="" width={l} height={h} loading="lazy" decoding="async" />
        {serie(montres, 0, "cinq")}{serie(montres.slice(0, TROIS), DECOR.papiers.length - TROIS, "trois")}
      </div>
      <div className="voile" />
      <div className="texte">
        <h1>{titre}</h1>
        <p>{phrase}</p>
        <p className="ligne">{ligne}</p>
        <div className="rangee">{children}</div>
      </div>
    </section>
  );
}
