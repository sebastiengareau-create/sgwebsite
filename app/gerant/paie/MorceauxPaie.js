"use client";

// Les morceaux de la Paie : un montant (que l'œil peut cacher), la barre qui
// montre où va le salaire, le bloc du net, les lignes d'un talon, le cadre de
// l'aperçu à côté de la liste. Styles : .pai, globals.css.

import { useState } from "react";
import Link from "next/link";
import { argent } from "@/lib/format";
import { PARTS, partsSalaire } from "@/lib/paieVisuel";
import { Icone } from "../../components/StyleSection";
import { usePanneauApercu } from "../../components/usePanneauApercu";

export const VERT = "#2f8f4f", BLEU = "#2f6fbf", ROUGE = "#d64545", AMBRE = "#d08a1c", ORANGE = "#c2611f", GRIS = "#7b8494", MAUVE = "#8a6bbd";

// Un montant : flou quand les montants sont cachés (.pai-cache)
export const M = ({ children }) => <span className="m">{children}</span>;

// Où va le salaire, en une barre. max : le plus gros brut de la liste (barres
// comparables) ; sans lui, toute la largeur
export function Barre({ p, max }) {
  return (
    <span className="pai-part" aria-hidden="true">
      {partsSalaire(p).map((x) => <i key={x.cle} title={`${x.nom} : ${argent(x.montant)}`} style={{ "--c": x.couleur, ...(max ? { width: `${(x.montant / max) * 100}%` } : { flexGrow: x.montant }) }} />)}
    </span>
  );
}
// Les couleurs qui servent dans la liste. autres : quelqu'un a un REER ou une assurance
export const Legende = ({ autres = true }) => <p className="pai-legende">{PARTS.filter((x) => autres || x.cle !== "autres").map((x) => <span key={x.cle}><i style={{ "--c": x.couleur }} />{x.long}</span>)}</p>;

// Le net, puis où va le reste. cote : à droite du montant
export function BlocNet({ p, cote }) {
  const parts = partsSalaire(p);
  return (
    <div className="bloc pai-net">
      <div className="gros"><b><M>{argent(p.salaireNet)}</M></b><span>{cote}</span></div>
      {parts.length > 0 && <Barre p={p} />}
      <ul>{parts.map((x) => <li key={x.cle}><i style={{ "--c": x.couleur }} />{x.nom}<b><M>{argent(x.montant)}</M></b><small>{p.salaireBrut > 0 ? `${Math.round((x.montant / p.salaireBrut) * 100)}\u00a0%` : ""}</small></li>)}</ul>
    </div>
  );
}

// l : [[ce que c'est, précision, montant ou contenu, le même montant écrit autrement]]
export function Lignes({ l, total, modif }) {
  const montant = (v) => (typeof v === "number" ? <M>{argent(v)}</M> : v);
  return (
    <div className={`pai-lignes${modif ? " modif" : ""}`}>
      {l.filter(Boolean).map(([titre, detail, v]) => <div key={titre}><span>{titre}</span><span>{detail}</span><span>{montant(v)}</span></div>)}
      {total && <div className="total"><span>{total[0]}</span><span /><span>{montant(total[1])}</span></div>}
    </div>
  );
}
// Une partie du talon qui se déplie. ouvert : au départ ; force : gardée ouverte
export function Pli({ titre, montant, depart = false, force = false, children }) {
  const [ouvert, setOuvert] = useState(depart), montre = force || ouvert;
  return (
    <>
      <button type="button" className="sem" aria-expanded={montre} onClick={() => setOuvert(!ouvert)}><Icone nom="chevron" taille={14} />{titre}<b>{typeof montant === "number" ? <M>{argent(montant)}</M> : montant}</b></button>
      {montre && children}
    </>
  );
}

// b : { icone, texte, href (un document, autre onglet), page (de l'appli), tel, onClick, vert, desactive }
export function Geste({ b, classe, taille = 16 }) {
  const contenu = <><Icone nom={b.icone} taille={taille} />{b.texte}</>, props = { className: classe && `${classe}${b.vert ? " vert" : ""}`, title: b.titre };
  if (b.page) return <Link href={b.page} {...props}>{contenu}</Link>;
  if (b.tel) return <a href={`tel:${b.tel}`} {...props}>{contenu}</a>;
  if (b.href) return <a href={b.href} target="_blank" rel="noreferrer" {...props}>{contenu}</a>;
  return <button type="button" disabled={b.desactive} onClick={b.onClick} {...props}>{contenu}</button>;
}

// L'aperçu, à côté de la liste (par-dessus au téléphone et à la tablette).
// statut : { classe, icone, nom } ; principal, autres : des gestes
export function Cadre({ titre, sous, statut, ouvert, onFermer, avis, refus, principal, autres = [], children }) {
  const { cadre, fermer, superpose } = usePanneauApercu(ouvert, onFermer), petits = autres.filter(Boolean);
  return (
    <>
      {ouvert && superpose && <div className="facture-voile" onClick={onFermer} aria-hidden="true" />}
      <aside ref={cadre} className={`facture-apercu bon-apercu fdt-apercu pai-apercu${ouvert ? " ouvert" : ""}`} aria-label={titre} {...(superpose && { role: "dialog", "aria-modal": true })}>
        <header>
          <div><h2>{titre}</h2><span>{sous}</span></div>
          {statut && <span className={`facture-statut ${statut.classe}`}><Icone nom={statut.icone} taille={13} />{statut.nom}</span>}
          <button ref={fermer} type="button" className="fermer" onClick={onFermer} aria-label="Fermer">✕</button>
        </header>
        <div className="corps">
          {avis && !refus && <p className="message" role="status"><Icone nom="crochet" taille={16} /><span>{avis}</span></p>}
          {refus && <p className="message alerte" role="alert"><Icone nom="alerte" taille={16} /><span>{refus}</span></p>}
          {children}
        </div>
        <div className="pied">
          {principal && <Geste b={principal} classe="principal" taille={18} />}
          {petits.length > 0 && <div className="autres">{petits.map((b) => <Geste key={b.texte} b={b} />)}</div>}
        </div>
      </aside>
    </>
  );
}
