"use client";

// Les pièces communes aux pages de l'appli (Abonnements, Documents,
// Paramètres, Administrateur, Comptabilité, Paie…) : une section en carte, les
// champs et les cases à cocher, un message après un geste. Le cadre d'une page :
// CadrePage.js. Styles : .abo-*, globals.css.

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tete } from "./CarteDossier";
import { envoyer } from "./PanneauApercu";
import { dateCourte, dateHeure } from "@/lib/datesCourtes";
import { Icone } from "./StyleSection";

export { Icone, Link, dateCourte, dateHeure, envoyer };

// message : { texte, alerte }
export function Message({ m }) {
  return m ? <p className={`rap-message${m.alerte ? " alerte" : ""}`} role="status"><Icone nom={m.alerte ? "alerte" : "crochet"} taille={16} /><span>{m.texte}</span></p> : null;
}

// Un geste envoyé au serveur : lequel est en cours, son résultat ou son refus en
// clair, puis la page à jour. agir(cle, action, suite) → la réponse, null si refusé
export function useAgir() {
  const router = useRouter();
  const [occupe, setOccupe] = useState("");
  const [message, setMessage] = useState(null);
  async function agir(cle, action, suite) {
    setOccupe(cle);
    setMessage(null);
    try {
      const d = await action(), texte = typeof suite === "function" ? suite(d) : suite;
      setMessage(d?.avertissement ? { texte: [texte, d.avertissement].filter(Boolean).join(" "), alerte: true } : texte ? { texte } : null);
      router.refresh();
      return d;
    } catch (e) {
      setMessage({ texte: e.message, alerte: true });
      return null;
    } finally {
      setOccupe("");
    }
  }
  return { agir, occupe, message, setMessage };
}

export async function copier(texte) {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    window.prompt("Copie le lien :", texte);
    return false;
  }
}

// droite : bouton ou lien au bout de la tête ; sous : une ligne d'explication
export function Section({ icone = "liste", titre, sous, droite, id, children }) {
  return (
    <section className="bon-carte abo-carte" id={id}>
      <Tete icone={icone} titre={titre}>{droite && <span className="droite">{droite}</span>}</Tete>
      <div className="corps">{sous && <p className="doux">{sous}</p>}{children}</div>
    </section>
  );
}

// groupe : plusieurs contrôles sous le même nom (pas un seul champ)
export function Champ({ label, groupe, large, children }) {
  const classe = `abo-champ${large ? " large" : ""}`, nom = <span className="etiquette">{label}</span>;
  return groupe ? <div className={classe} role="group">{nom}{children}</div> : <label className={classe}>{nom}{children}</label>;
}

export function Case({ coche, onChange, disabled, aide, children }) {
  return <label className="abo-case"><input type="checkbox" checked={coche} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span>{children}{aide && <small>{aide}</small>}</span></label>;
}

// [libellé, valeur] : les lignes sans valeur sont laissées de côté
export function Details({ paires }) {
  return <dl>{paires.filter(([, v]) => v != null && v !== "" && v !== false).map(([l, v]) => <div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>;
}

export const Refus = ({ texte }) => (texte ? <p className="abo-refus" role="alert"><Icone nom="alerte" taille={16} />{texte}</p> : null);

// Une adresse web s'ouvre d'un clic ; le reste s'affiche tel quel
export const adresseWeb = (v) => (/^https?:\/\//i.test(v || "") ? <a href={v} target="_blank" rel="noreferrer">{v.replace(/^https?:\/\//i, "").replace(/\/$/, "")}</a> : v);

// Des réglages qui s'enregistrent ensemble : la barre paraît au bas de l'écran
// dès qu'un champ change, et garde le message du dernier geste. n : combien ont changé
export function BarreEnregistrer({ n, occupe, message, onEnregistrer, onAnnuler }) {
  if (!n && !message) return null;
  return (
    <div className="barre-enregistrer" role="region" aria-label="Changements">
      {message ? <span className={message.alerte ? "alerte" : "fait"} role="status"><Icone nom={message.alerte ? "alerte" : "crochet"} taille={17} />{message.texte}</span> : <span>{n > 1 ? `${n} changements à enregistrer` : "Un changement à enregistrer"}</span>}
      {n > 0 && <><button type="button" className="bon-bouton" disabled={occupe} onClick={onAnnuler}>Annuler</button><button type="button" className="bon-bouton plein" disabled={occupe} onClick={onEnregistrer}>{occupe ? "Un instant…" : "Enregistrer"}</button></>}
    </div>
  );
}
