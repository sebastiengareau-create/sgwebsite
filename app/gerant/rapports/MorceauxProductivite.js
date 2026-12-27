"use client";

// Les morceaux de la Productivité, partagés par la journée et la rentabilité :
// la journée de quelqu'un heure par heure, un
// montant avec son signe, et ce qu'on fait depuis l'aperçu. Styles : .prd,
// globals.css.

import { useState } from "react";
import { heureDe, texteHeures } from "@/lib/employesVisuel";
import { libelleHeure } from "@/lib/calendrierVisuel";
import { argent } from "@/lib/format";
import { ouvertureJour, reperesJour, segmentsJour } from "@/lib/productiviteVisuel";
import { M } from "../paie/MorceauxPaie";

export const VERT = "#2f8f4f", ORANGE = "#c2611f", BLEU = "#2f6fbf", MAUVE = "#8a6bbd";
export const PAGE = "/gerant/rapports", PAGE_RENTABILITE = `${PAGE}/rentabilite`;
export const LARGE = 1280; // px : l'aperçu est à côté de la liste
export const VIDE = [{ cle: "vide", total: 0 }];
export const cacherMontants = (cache) => { document.cookie = `productivite_cache=${cache ? 1 : 0}; path=${PAGE}; max-age=31536000; samesite=lax`; };

export const enSigne = (v, plus = false) => `${plus && v >= 0.5 ? "+" : ""}${argent(Math.abs(v) < 0.5 ? 0 : v, 0)}`;
export const Montant = ({ v, plus }) => <M>{enSigne(v, plus)}</M>;
export const Marge = ({ revenu, cout }) => { const v = Math.round(revenu) - Math.round(cout); return <span className={`marge${v < 0 ? " perte" : ""}`}><b><Montant v={v} plus /></b></span>; }; // comme les deux chiffres d'à côté, au dollar
export const pourcent = (v) => (v === null || v === undefined ? "—" : `${Math.round(v)}\u00a0%`.replace("-", "−"));

// « 8 h à 10 h 15 », « 8 h à maintenant », « 8 h, resté ouvert »
export const plage = (x) => (x.fin ? `${heureDe(x.debut)} à ${heureDe(x.fin)}` : x.marche ? `${heureDe(x.debut)} à maintenant` : `${heureDe(x.debut)}, resté ouvert`);
const quoiPoincon = (x) => (x.genre === "bon" ? [`Bon ${x.bon.numero}`, x.bon.client, x.travail].filter(Boolean).join(", ") : `${x.travail}, à l'interne`);

// La couleur d'un travail (colorerJour) : pleine sur un bon, rayée à l'interne.
// base : celle du bon, sans la nuance de la tâche
export const peinture = (x, base) => ({ className: `${x.genre}${x.couleur.double ? " double" : ""}`, style: { "--c": base ? x.couleur.base : x.couleur.teinte } });
export function Pastille({ x, base }) {
  const { className, style } = peinture(x, base);
  return <i className={`prd-pastille ${className}`} style={style} aria-hidden="true" />;
}

// Sa journée, heure par heure : chaque bon et chaque tâche de sa couleur, les
// heures ouvertes en plus pâle. heuresEcrites : avec les heures dessous
export function Frise({ p, jour, fenetre, heures, heuresEcrites }) {
  const o = ouvertureJour(jour, heures, fenetre), place = (a, b) => ({ left: `${a}%`, width: `${b - a}%` });
  return (
    <span className={`prd-frise${heuresEcrites ? " grande" : ""}`} aria-hidden="true">
      <span className="piste">
        {o && <i className="ouvert" style={place(Math.max(0, o.a), Math.min(100, o.b))} />}
        {segmentsJour(p, jour, fenetre).map((s) => <u key={s.id} className={`${peinture(s).className}${s.marche ? " vif" : ""}${s.suspect ? " douteux" : ""}`} style={{ ...peinture(s).style, left: `${s.a}%`, width: `max(3px, calc(${s.b - s.a}% - 2px))` }} title={`${quoiPoincon(s)} : ${plage(s)}, ${texteHeures(s.heures)}`} />)}
      </span>
      {heuresEcrites && <span className="reperes">{reperesJour(fenetre).map((h) => <small key={h} style={{ left: `${((h - fenetre.debut) / (fenetre.fin - fenetre.debut)) * 100}%` }}>{libelleHeure(h)}</small>)}</span>}
    </span>
  );
}

// Faire un geste depuis l'aperçu : le refus se dit sur place
export function useGeste(onFait) {
  const [occupe, setOccupe] = useState(false), [refus, setRefus] = useState("");
  async function agir(geste, texte) {
    if (occupe) return;
    setOccupe(true); setRefus("");
    try { await geste(); onFait(texte); } catch (err) { setRefus(err.message); } finally { setOccupe(false); }
  }
  return { occupe, refus, agir };
}
