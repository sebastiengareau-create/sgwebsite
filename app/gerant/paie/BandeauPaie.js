"use client";

// En-tête de la Paie : le coffre du bureau, ouvert, avec l'enveloppe de paie de
// chacun (la photo d'un motorisé sur la tablette du haut, pour la déclinaison
// VR). L'appli imprime sur chaque enveloppe ce qui est vrai : le nom, le net (ou
// les heures, avant le calcul) et l'étampe d'où elle en est ; un clic ouvre la
// paie de cette personne. Au téléphone, pas d'image : le net en une ligne et les
// boutons. Styles : .pai-bandeau, globals.css ; géométrie des images :
// lib/decorsBandeaux.js.

import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, matriceVers } from "@/lib/decorsBandeaux";
import { M } from "./MorceauxPaie";

function Coffre({ variante, enveloppes, onEnveloppe }) {
  const { papier, papiers } = DECORS.paie[variante], { l, h } = TAILLES_DECOR[variante], montrees = enveloppes.slice(0, papiers.length);
  return (
    <div className={`decor ${variante}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={imageDecor("paie", variante, montrees.length, estVr)} alt="" width={l} height={h} loading="lazy" decoding="async" />
      {montrees.map((e, i) => (
        <button key={e.id} type="button" className="enveloppe" title={`${e.nom} : ${e.etampe.toLowerCase()}`} onClick={() => onEnveloppe(e.id)} style={{ width: papier.l, height: papier.h, transform: matriceVers(papiers[i], papier.l, papier.h) }}>
          <span className="nom">{e.nomCourt}</span><span className="net">{e.montant ? <M>{e.montant}</M> : e.heures}</span><span className="sous">{e.sous}</span>
          <span className={`etampe${e.grosse ? " grosse" : ""}`} style={{ color: e.encre }}>{e.etampe}</span>
        </button>
      ))}
    </div>
  );
}

// enveloppes : [{ id, nom, nomCourt, montant ou heures, sous, etampe, encre,
// grosse }] ; ligne : lignePaie ; children : ses boutons
export default function BandeauPaie({ phrase, ligne: [gras, reste, montant], enveloppes, onEnveloppe, children }) {
  return (
    <section className="bandeau-photo fdt-bandeau pai-bandeau" aria-label="Paie">
      <Coffre variante="etroit" {...{ enveloppes, onEnveloppe }} />
      <Coffre variante="large" {...{ enveloppes, onEnveloppe }} />
      <div className="voile" />
      <div className="texte"><h1>Paie</h1><p>{phrase.replaceAll(" :", "\u00a0:")}</p><p className="ligne"><b>{montant ? <M>{gras}</M> : gras}</b> {reste}</p><div className="rangee">{children}</div></div>
    </section>
  );
}
