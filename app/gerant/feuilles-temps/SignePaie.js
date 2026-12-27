"use client";

// Le signe entre les Feuilles de temps et la Paie, sous la période : la paie de
// ces dates est faite ou en préparation, et ce qui a changé depuis. La page Paie
// s'en sert aussi. Styles : .fdt-signe, globals.css.

import Link from "next/link";
import { dateDite, etatFeuille, enListe, deQui, phraseARevoir } from "@/lib/quartsVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { Icone } from "../../components/StyleSection";

// lignes : [{ cle, ton : ok | attente | voir, titre, texte, action : { texte, href ou onClick } }]
const ICONES = { ok: "crochet", attente: "calculatrice", voir: "alerte" };
export default function SignePaie({ lignes }) {
  if (!lignes.length) return null;
  return (
    <div className="fdt-signe">
      {lignes.map(({ cle, ton, titre, texte, action }) => (
        <p key={cle} className={ton}>
          <Icone nom={ICONES[ton]} taille={17} />
          <span>{titre && <b>{titre}</b>}{titre && texte && " "}{texte}</span>
          {action && (action.href ? <Link href={action.href}>{action.texte}</Link> : <button type="button" className={action.montree ? "montree" : undefined} onClick={action.onClick}>{action.texte}</button>)}
        </p>
      ))}
    </div>
  );
}

// Le bouton qui ouvre la première, puis passe de l'une à l'autre. choisie : celle
// qu'on regarde. À côté de la liste (grand écran, comme .fdt-signe .montree), il
// offre la suivante, et rien s'il n'y en a qu'une ; ailleurs, il l'ouvre.
const A_COTE = "(min-width: 1280px)";
export function boutonVoir(liste, choisie, onOuvrir) {
  if (!liste.length) return null;
  const i = liste.indexOf(choisie), suivante = liste[(i + 1) % liste.length];
  return {
    texte: i >= 0 && liste.length > 1 ? <><span className="montree">Voir</span><span className="suivante">Suivante</span></> : "Voir",
    montree: i >= 0 && liste.length === 1,
    onClick: () => onOuvrir(i >= 0 && !window.matchMedia(A_COTE).matches ? choisie : suivante),
  };
}
export const lienPaie = (paie, paieId) => `/gerant/paie?lot=${paie.lotId}${paieId ? `&paie=${paieId}` : ""}`;
// Refaire (ou faire) la paie d'une seule personne, pour les mêmes dates
export const lienRefaire = (paie, employeId) => `/gerant/paie?nouveau=1&debut=${paie.debut}&fin=${paie.fin}&qui=${employeId}`;

// Celles des Feuilles de temps. feuilles : signées (signerFeuilles) ; lien : la
// page Paie s'ouvre d'ici (sans l'accès, ou quand le bandeau l'offre déjà :
// non) ; choisie : la feuille ouverte
export function lignesFeuilles(paie, feuilles, etat, { aujourdhui, lien, choisie, onOuvrir }) {
  if (!paie) return [];
  const voirPaie = lien && paie.lotId ? { texte: "Voir la paie", href: lienPaie(paie) } : null;
  const versement = paie.versement !== paie.le && `${paie.versement > aujourdhui ? "versement" : "versée"} le ${dateDite(paie.versement)}`;
  const revoir = feuilles.filter((f) => etatFeuille(f, etat) === "REVOIR"), signalees = phraseARevoir(feuilles), traiter = feuilles.filter((f) => f.paie?.code === "TRAITER");
  return [
    paie.etat === "FAITE" && { cle: "etat", ton: "ok", titre: `Paie faite le ${dateDite(paie.le)}`, texte: [paie.numero, versement].filter(Boolean).join(", "), action: voirPaie },
    paie.etat === "PREPARATION" && { cle: "etat", ton: "attente", titre: "Paie en préparation", texte: [paie.numero, "il reste à la traiter"].filter(Boolean).join(", "), action: voirPaie },
    signalees && { cle: "voir", ton: "voir", texte: signalees, action: boutonVoir(revoir, choisie, onOuvrir) },
    traiter.length > 0 && { cle: "traiter", ton: "attente", texte: `La paie refaite ${deQui(enListe(traiter.map((f) => prenomDe(f.employe.nom))))} reste à traiter.` },
  ].filter(Boolean);
}
