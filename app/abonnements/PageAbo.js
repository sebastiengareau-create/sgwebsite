"use client";

// Le cadre des écrans des abonnements. PageAbo : une liste ou des réglages —
// le bandeau photo, les chiffres, le menu, puis la page. FicheAbo : une facture,
// un client ou un abonnement — ses chiffres, ce qu'il y a à faire à droite, son
// dossier à gauche. Styles : .abo-* et .emp-fiche, globals.css.

import { useEffect, useRef } from "react";
import Link from "next/link";
import { CLIENT } from "@/lib/client";
import BandeauPhoto from "../components/BandeauPhoto";
import { Icone } from "../components/StyleSection";
import { Message } from "./ui";

const MENU = [
  ["", "grille", "Tableau de bord"], ["clients", "utilisateurs", "Clients"],
  // Le parc des installations : kontrolshop seulement (réglage du profil)
  CLIENT.parcInstallations && ["parc", "globe", "Parc"],
  ["factures", "document", "Factures"], ["documents", "livre", "Documents"], ["depenses", "etiquette", "Dépenses"],
  ["rentabilite", "tendance", "Rentabilité"], ["comptabilite", "balance", "Comptabilité"], ["reglages", "reglages", "Réglages"],
].filter(Boolean);

// actif : la page où l'on est (« » : le tableau de bord, qui n'a pas de tuile sur lui-même)
export function MenuAbo({ actif }) {
  const nav = useRef(null);
  // Au téléphone, les tuiles glissent de côté : la page où l'on est reste en vue
  useEffect(() => {
    const el = nav.current?.querySelector("[aria-current]");
    if (el && nav.current.scrollWidth > nav.current.clientWidth) nav.current.scrollLeft = el.offsetLeft - (nav.current.clientWidth - el.offsetWidth) / 2;
  }, [actif]);
  return (
    <nav ref={nav} className="gestion" aria-label="Abonnements">
      {MENU.filter(([page]) => page || actif).map(([page, icone, nom]) => <Link key={page} href={`/abonnements${page && `/${page}`}`} aria-current={page === actif ? "page" : undefined}><Icone nom={icone} taille={16} />{nom}</Link>)}
    </nav>
  );
}

// Un clic ordinaire ouvre dans la page ; avec Ctrl ou ⌘, le lien s'ouvre comme d'habitude
export const clic = (action) => (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); action(); };

// bandeau : { decor, titre, phrase, papiers, papiersEtroit, ecrans } ; cartes : des CarteBarres
export function PageAbo({ actif, bandeau, boutons, cartes, message, children }) {
  return (
    <>
      <div className="conteneur-page-large abo-tete"><BandeauPhoto {...bandeau}>{boutons && <div className="rangee">{boutons}</div>}</BandeauPhoto></div>
      <div className="conteneur-page-large abo">
        {cartes && <div className="factures-cartes"><div className="grille">{cartes}</div></div>}
        <MenuAbo actif={actif} />
        <Message m={message} />
        {children}
      </div>
    </>
  );
}

// retour : [adresse, nom] ; cote : <Cote> ; haut : en vue après un geste ;
// formulaire : prend la place du dossier
export function FicheAbo({ bandeau, boutons, retour, cartes, message, haut, cote, formulaire, compte, children }) {
  return (
    <div className="conteneur-page-large emp-fiche fiche-cartes abo-fiche">
      <BandeauPhoto {...bandeau}><div className="rangee">{boutons}<Link className="bouton-bandeau second" href={retour[0]}><Icone nom="chevronGauche" taille={18} /><span>{retour[1]}</span></Link></div></BandeauPhoto>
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
export function CreationAbo({ bandeau, boutons, retour, cote, children }) {
  return (
    <div className="conteneur-page-large nbon abo-creation">
      <BandeauPhoto {...bandeau}><div className="rangee">{boutons}<Link className="bouton-bandeau second" href={retour[0]}><Icone nom="chevronGauche" taille={18} /><span>{retour[1]}</span></Link></div></BandeauPhoto>
      <div className="nbon-grille"><div>{children}</div>{cote}</div>
    </div>
  );
}

// Une liste et, à côté, l'aperçu de ce qui est choisi. vues : [code, nom,
// nombre] ; recherche : <ChampRecherche> ; puces : sous la barre
export function ListeAbo({ nom, vues, vue, onVue, recherche, puces, apercu, children, grille }) {
  return (
    <div ref={grille} className={`factures-grille bons-grille${apercu ? "" : " sans-apercu"}`}>
      <section className="factures-liste bons-liste" aria-label={nom}>
        <div className="barre-liste">
          {vues && <div className="vues-bons" role="group" aria-label="Affichage">{vues.map(([code, titre, n]) => <button key={code} type="button" aria-pressed={vue === code} onClick={() => onVue(code)}>{titre}{n != null && <span>{n}</span>}</button>)}</div>}
          {recherche}
        </div>
        {puces}
        {children}
      </section>
      {apercu}
    </div>
  );
}

// La ligne d'une liste : son image ou son icône, ce que c'est, où elle en est, son montant
export function Rang({ choisi, onClick, image, icone, couleur, titre, sous, etat, etatCouleur, etatSous, montant, montantSous }) {
  return (
    <button type="button" className="abo-rang" aria-current={choisi || undefined} onClick={onClick}>
      {image || <span className="im" style={{ "--c": couleur }}><Icone nom={icone} taille={20} /></span>}
      <span className="quoi"><b>{titre}</b><small>{sous}</small></span>
      {etat && <span className="etat"><em style={{ "--c": etatCouleur || couleur }}>{etat}</em><small>{etatSous}</small></span>}
      <span className="prix"><b>{montant}</b><small>{montantSous}</small></span>
    </button>
  );
}

export const RienIci = ({ icone = "loupe", children }) => <div className="vide"><span style={{ background: "color-mix(in srgb, var(--marque) 14%, transparent)" }}><Icone nom={icone} taille={26} couleur="var(--marque)" /></span><p>{children}</p></div>;

// Les longues listes : les premières, puis la suite sur demande
export const Suite = ({ total, montrees, onPlus }) => (total > montrees ? <p className="note"><button type="button" onClick={onPlus}>Voir la suite</button> ({montrees} sur {total})</p> : null);
