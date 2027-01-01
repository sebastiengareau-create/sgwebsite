"use client";

// Le cadre commun des pages de l'appli. Page : une liste, un rapport ou des
// réglages — le bandeau photo, les chiffres, les tuiles, puis la page. Fiche :
// un dossier — ses chiffres, ce qu'il y a à faire à droite, le reste à gauche.
// Creation : un formulaire et, à côté, ce qu'on est en train de faire. Les
// morceaux d'une page : PiecesPage.js. Styles : .abo-* et .emp-fiche,
// globals.css.

import { useEffect, useRef } from "react";
import Link from "next/link";
import BandeauPhoto from "./BandeauPhoto";
import { Icone } from "./StyleSection";
import { Message } from "./PiecesPage";

// liens : [adresse, icône, nom] ; actif : l'adresse de la page où l'on est
export function Tuiles({ nom, liens, actif }) {
  const nav = useRef(null);
  // Au téléphone, les tuiles glissent de côté : la page où l'on est reste en vue
  useEffect(() => {
    const el = nav.current?.querySelector("[aria-current]");
    if (el && nav.current.scrollWidth > nav.current.clientWidth) nav.current.scrollLeft = el.offsetLeft - (nav.current.clientWidth - el.offsetWidth) / 2;
  }, [actif]);
  return (
    <nav ref={nav} className="gestion" aria-label={nom}>
      {liens.filter(Boolean).map(([adresse, icone, titre]) => <Link key={adresse} href={adresse} aria-current={adresse === actif ? "page" : undefined}><Icone nom={icone} taille={16} />{titre}</Link>)}
    </nav>
  );
}

// Un clic ordinaire ouvre dans la page ; avec Ctrl ou ⌘, le lien s'ouvre comme d'habitude
export const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };

const Retour = ({ vers }) => <Link className="bouton-bandeau second" href={vers[0]}><Icone nom="chevronGauche" taille={18} /><span>{vers[1]}</span></Link>;

// bandeau : { decor, titre, phrase, papiers, papiersEtroit, ecrans } ; retour :
// [adresse, nom] ; cartes : des CarteBarres ; menu : des <Tuiles>
export function Page({ bandeau, boutons, retour, cartes, menu, message, children }) {
  return (
    <>
      <div className="conteneur-page-large abo-tete"><BandeauPhoto {...bandeau}>{(boutons || retour) && <div className="rangee">{boutons}{retour && <Retour vers={retour} />}</div>}</BandeauPhoto></div>
      <div className="conteneur-page-large abo">
        {cartes && <div className="factures-cartes"><div className="grille">{cartes}</div></div>}
        {menu}
        <Message m={message} />
        {children}
      </div>
    </>
  );
}

// retour : [adresse, nom] ; cote : <Cote> ; haut : en vue après un geste ;
// formulaire : prend la place du dossier
export function Fiche({ bandeau, boutons, retour, cartes, message, haut, cote, formulaire, compte, children }) {
  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes abo-fiche">
      <BandeauPhoto {...bandeau}><div className="rangee">{boutons}<Retour vers={retour} /></div></BandeauPhoto>
      <div ref={haut} className="suite">
        <Message m={message} />
        {formulaire || (
          <>
            <div className="factures-cartes"><div className="grille">{cartes}</div></div>
            <div className="nbon-grille">{cote}<div className="abo-dossier">{children}{compte && <div className="compte">{compte}</div>}</div></div>
          </>
        )}
      </div>
    </div>
  );
}

// Le panneau à droite d'une fiche ou d'un formulaire de création
export function Cote({ titre, sous, couleur, badge, children }) {
  return (
    <aside className="facture-apercu bon-apercu ntf-apercu nbon-apercu veh-apercu abo-apercu" aria-label={titre} style={{ "--c": couleur }}>
      <header><div><h2>{titre}</h2>{sous && <span>{sous}</span>}</div>{badge}</header>
      {children}
    </aside>
  );
}

// Un formulaire de création : les étapes à gauche, l'aperçu à droite
export function Creation({ bandeau, boutons, retour, cote, message, children }) {
  return (
    <div className="conteneur-page-large nbon abo-creation">
      <BandeauPhoto {...bandeau}><div className="rangee">{boutons}<Retour vers={retour} /></div></BandeauPhoto>
      <Message m={message} />
      <div className="nbon-grille"><div>{children}</div>{cote}</div>
    </div>
  );
}

// Une liste et, à côté, l'aperçu de ce qui est choisi. vues : [code, nom,
// nombre] ; recherche : <ChampRecherche> ; puces : sous la barre
export function Liste({ nom, vues, vue, onVue, recherche, puces, apercu, children, grille }) {
  return (
    <div ref={grille} className={`factures-grille bons-grille${apercu ? "" : " sans-apercu"}`}>
      <section className="factures-liste bons-liste" aria-label={nom}>
        {(vues || recherche) && <div className="barre-liste">
          {vues && <div className="vues-bons" role="group" aria-label="Affichage">{vues.map(([code, titre, n]) => <button key={code} type="button" aria-pressed={vue === code} onClick={() => onVue(code)}>{titre}{n != null && <span>{n}</span>}</button>)}</div>}
          {recherche}
        </div>}
        {puces}
        {children}
      </section>
      {apercu}
    </div>
  );
}

// La ligne d'une liste : son image ou son icône, ce que c'est, où elle en est,
// une jauge ou rien, son montant. Avec href, elle ouvre une autre page ; sans geste, elle se lit.
export function Rang({ choisi, onClick, href, nouvelOnglet, image, icone, couleur, titre, sous, jauge, etat, etatCouleur, etatSous, montant, montantSous }) {
  const Balise = href ? Link : onClick ? "button" : "div";
  return (
    <Balise {...(href ? { href, ...(nouvelOnglet && { target: "_blank" }) } : onClick && { type: "button" })} className="abo-rang" aria-current={choisi || undefined} onClick={onClick}>
      {image || <span className="im" style={{ "--c": couleur }}><Icone nom={icone} taille={20} /></span>}
      <span className="quoi"><b>{titre}</b><small>{sous}</small></span>
      {etat && <span className="etat"><em style={{ "--c": etatCouleur || couleur }}>{etat}</em><small>{etatSous}</small></span>}
      {jauge && <span className="jauges">{jauge}</span>}
      <span className="prix">{montant != null ? <b>{montant}</b> : href && <Icone nom="chevron" taille={16} />}<small>{montantSous}</small></span>
    </Balise>
  );
}

export const RienIci = ({ icone = "loupe", children }) => <div className="vide"><span style={{ background: "color-mix(in srgb, var(--marque) 14%, transparent)" }}><Icone nom={icone} taille={26} couleur="var(--marque)" /></span><p>{children}</p></div>;

// Les longues listes : les premières, puis la suite sur demande
export const Suite = ({ total, montrees, onPlus }) => (total > montrees ? <p className="note"><button type="button" onClick={onPlus}>Voir la suite</button> ({montrees} sur {total})</p> : null);
