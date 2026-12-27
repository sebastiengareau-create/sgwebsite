"use client";

// En-tête de la Comptabilité : le présentoir de bois et ses piles de pièces, de
// l'or pour les revenus et de l'argent pour les dépenses des six derniers mois
// (des bougies d'allumage à côté ; un motorisé miniature pour la déclinaison
// VR ; rien sans Inventaire). Les hauteurs suivent les vrais montants ; un clic
// ouvre le mois. Au téléphone, pas d'image : ce qu'il y a à faire en une ligne et
// les boutons. Styles : .cpt-bandeau, globals.css ; géométrie de l'image :
// lib/decorsBandeaux.js.

import { nomMois, titreMois } from "@/lib/comptaVisuel";
import { estVr } from "@/lib/client";
import { DECORS, TAILLES_DECOR, imageDecor, matriceVers } from "@/lib/decorsBandeaux";
import { M } from "../paie/MorceauxPaie";
import { enSigne } from "./MorceauxCompta";

// piles : pilesDesMois, les six derniers ; courant : le mois en cours ; atelier :
// l'installation a un inventaire ; phrase : phraseCompta ; ligne : ligneCompta
export default function BandeauCompta({ piles, courant, atelier, cache, phrase, ligne, onMois, children }) {
  const { papier, papiers, mois, pile } = DECORS.compta.large, { l, h } = TAILLES_DECOR.large;
  const Pile = ({ n, genre, metal }) => n > 0 && <span className="pile" style={{ left: pile.x[genre], backgroundImage: `url(/bandeaux/compta-pieces-${metal}.webp)`, backgroundPosition: `${-(n - 1) * pile.l}px 0` }} />;
  return (
    <section className="bandeau-photo fdt-bandeau pai-bandeau cpt-bandeau" aria-label="Comptabilité">
      <div className="decor large">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imageDecor(atelier ? "compta" : "compta-livres", "large", 0, estVr)} alt="" width={l} height={h} loading="lazy" decoding="async" />
        {piles.map((m, i) => (
          <button key={m.cle} type="button" className={`pile-mois${i < 2 ? " vieux" : ""}`} style={{ left: mois.x + i * mois.l }} onClick={() => onMois(m.cle)}
            title={cache ? titreMois(m.cle) : `${titreMois(m.cle)} : revenus ${enSigne(m.revenus)}, dépenses ${enSigne(m.depenses)}, ${m.benefice < 0 ? "perte" : "bénéfice"} ${enSigne(Math.abs(m.benefice))}`}>
            <Pile n={m.piecesRevenus} genre="revenus" metal="or" /><Pile n={m.piecesDepenses} genre="depenses" metal="argent" />
          </button>
        ))}
        {piles.map((m, i) => (
          <span key={m.cle} className={`carton${i < 2 ? " vieux" : ""}`} style={{ width: papier.l, height: papier.h, transform: matriceVers(papiers[i], papier.l, papier.h) }}>
            <b>{nomMois(m.cle)}</b>{m.cle === courant ? <span className="cours">en cours</span> : m.nb || m.revenus || m.depenses ? <span className={m.benefice < 0 ? "perte" : "gain"}><M>{enSigne(m.benefice, { arrondi: true, plus: true })}</M></span> : <span className="cours">rien</span>}
          </span>
        ))}
        <span className="cle-pieces"><span><i className="or" />Revenus</span><span><i className="argent" />Dépenses</span></span>
      </div>
      <div className="voile" />
      <div className="texte">
        <h1>Comptabilité</h1>
        <p>{phrase.map((x, i) => (typeof x === "string" ? x : <M key={i}>{x.montant}</M>))}</p>
        <p className="ligne"><b>{ligne.texte}</b> {ligne.suite}{ligne.gras && <> <b>{ligne.gras}</b></>}</p>
        <div className="rangee">{children}</div>
      </div>
    </section>
  );
}
