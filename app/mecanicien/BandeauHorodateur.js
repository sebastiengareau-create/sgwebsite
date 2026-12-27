"use client";

// En-tête de l'Horodateur : l'horloge à pointer et le râtelier des cartes de
// temps, au mur d'un atelier (un motorisé derrière la porte pour la
// déclinaison VR). L'appli y met ce qui est vrai : l'heure sur le cadran, sa
// carte dans la fente, et une carte par chrono en marche ; un clic ouvre le
// travail. Au téléphone, pas d'image (elle n'est pas chargée) : sa carte en une
// ligne et ses boutons, pour laisser la place aux travaux. Styles : .hor-mur,
// globals.css ; géométrie des images : lib/decorsBandeaux.js.

import { heureDecimale } from "@/lib/calendrierVisuel";
import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, surImage } from "@/lib/decorsBandeaux";
import { heureDe } from "@/lib/employesVisuel";
import { dureeChrono, ligneHorloge } from "@/lib/horodateurVisuel";
import { useSeconde } from "./MorceauxHorodateur";

const ACCENT = estVr ? "#b98a34" : "#e0601f";

function Aiguille({ angle, longueur, grosseur, couleur = "#1d232c", dos }) {
  return <path d={`M0 ${dos}L0 ${-longueur}`} stroke={couleur} strokeWidth={grosseur} strokeLinecap="round" transform={`rotate(${Math.round(angle * 100) / 100})`} />;
}
function Cadran({ coins, depart }) {
  const maintenant = useSeconde(depart), h = heureDecimale(maintenant), minutes = h * 60 + maintenant.getSeconds() / 60;
  return (
    <div className="sur" style={surImage(coins)} role="img" aria-label={`Il est ${heureDe(maintenant)}`}>
      <svg className="cadran" viewBox="-100 -100 200 200" width="100%" height="100%" aria-hidden="true">
        {Array.from({ length: 60 }, (_, i) => <path key={i} d={`M0 -84L0 ${i % 5 ? -80 : -74}`} stroke={i % 5 ? "#6c7682" : "#1d232c"} strokeWidth={i % 5 ? 1.5 : 3.6} transform={`rotate(${i * 6})`} />)}
        {Array.from({ length: 12 }, (_, i) => { const a = ((i + 1) * Math.PI) / 6; return <text key={i} x={Math.round(610 * Math.sin(a)) / 10} y={Math.round(-610 * Math.cos(a)) / 10}>{i + 1}</text>; })}
        <g className="aiguilles">
          <Aiguille angle={(minutes / 2) % 360} longueur={43} grosseur={7.5} dos={10} />
          <Aiguille angle={(minutes % 60) * 6} longueur={67} grosseur={5} dos={12} />
          <Aiguille angle={maintenant.getSeconds() * 6} longueur={74} grosseur={1.9} dos={18} couleur={ACCENT} />
        </g>
        <circle r="5.6" fill={ACCENT} /><circle r="2" fill="#fff" />
      </svg>
    </div>
  );
}

function Mur({ variante, cartes, horloge, depart, onCarte }) {
  const c = DECORS.horodateur[variante], { l, h } = TAILLES_DECOR[variante], poches = cartes.slice(0, c.papiers.length);
  return (
    <div className={`decor ${variante}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageDecor("horodateur", variante, poches.length, estVr)} alt="" width={l} height={h} loading="lazy" decoding="async" />
      <Cadran coins={c.cadran} depart={depart} />
      <div className="sur talon" style={surImage(c.carte)}><small>{horloge[0]}</small><b>{horloge[1]}</b><small>{horloge[2]}</small></div>
      {poches.map((x, i) => {
        const contenu = (
          <>
            <span className="bande">{x.bande}</span><b>{dureeChrono(x.ecoule)}</b>{x.numero && <span className="v">Bon {x.numero}</span>}<span className="t">{x.travail}</span>
            {x.part !== null && <span className="jauge"><u style={{ width: `${x.part}%` }} /></span>}<span className="sur-dit">{x.pied}</span>
          </>
        );
        const commun = { className: `sur poincon ${x.ton}`.trim(), style: surImage(c.papiers[i]), title: [x.nom, x.numero && `Bon ${x.numero}`, x.client, x.travail, x.vehicule].filter(Boolean).join(", ") };
        return x.bonId ? <button key={x.id} type="button" {...commun} onClick={() => onCarte(x)}>{contenu}</button> : <div key={x.id} {...commun}>{contenu}</div>;
      })}
      {poches.map((x, i) => <div key={x.id} className="sur nom-poche" style={surImage(c.noms[i])} aria-hidden="true"><span>{x.prenom}</span></div>)}
    </div>
  );
}

// cartes : cartesRatelier ; horloge : carteHorloge ; children : ses boutons
export default function BandeauHorodateur({ titre, phrase, cartes, horloge, depart, onCarte, children }) {
  const mur = { cartes, horloge, depart, onCarte };
  return (
    <section className="bandeau-photo hor-mur" aria-label={titre}>
      <Mur variante="etroit" {...mur} />
      <Mur variante="large" {...mur} />
      <div className="voile" />
      <div className="texte"><h1>{titre}</h1><p>{phrase}</p><p className="ligne">{ligneHorloge(horloge)}</p>{children}</div>
    </section>
  );
}
