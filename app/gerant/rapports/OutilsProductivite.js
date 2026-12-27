"use client";

// Les commandes de la Productivité, au-dessus de la liste : le jour (celui
// d'avant, d'après, un calendrier) ou la période de la rentabilité (la même
// sorte, avant et après, les périodes courantes ou des dates), ce qu'il y a à
// savoir, puis l'œil qui cache les montants ; au téléphone, le reste derrière
// « … ». Et le choix de la vue. Styles : .fdt-periode, .pai-calendrier, .prd,
// globals.css.

import { useState } from "react";
import { decalerMois, heuresDuJour, jourLong, libelleHeure, enHeures, numeroJour, semainesDuMois } from "@/lib/calendrierVisuel";
import { quantieme } from "@/lib/quartsVisuel";
import { decalerCle } from "@/lib/regroupementDates";
import { periodeDite, periodesRapides, periodeVoisine } from "@/lib/rentabiliteVisuel";
import { ChampRecherche } from "../../components/BarreListe";
import { Icone } from "../../components/StyleSection";
import { Choix, Menu, Points } from "../feuilles-temps/OutilsFeuilles";
import { MAUVE, ORANGE, PAGE_RENTABILITE, VERT } from "./MorceauxProductivite";

const Fleche = ({ avant, quoi, onClick }) => <button type="button" className={`fdt-outil fleche${avant ? " avant" : ""}`} aria-label={quoi} title={quoi} disabled={!onClick} onClick={onClick || undefined}><Icone nom="chevron" taille={16} /></button>;
const Oeil = ({ cache, onCache }) => <button type="button" className="fdt-outil i-cache" title={cache ? "Montrer les montants" : "Cacher les montants"} aria-label="Cacher les montants" aria-pressed={cache} onClick={onCache}><Icone nom={cache ? "oeilBarre" : "oeil"} taille={17} /></button>;
const MOIS_ANNEE = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", month: "long", year: "numeric" });
const SEMAINE = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", weekday: "short" }), MOIS_COURT = new Intl.DateTimeFormat("fr-CA", { timeZone: "UTC", month: "short" });
const enDate = (cle) => new Date(`${cle}T12:00:00Z`);

// La journée. heures : l'ouverture, jour par jour ; onJour(cle) ; onInterne : ajouter
// un poinçon interne
export function BarreJour({ jour, aujourdhui, heures, cache, rentabilite, onCache, onJour, onInterne }) {
  const [menu, setMenu] = useState(""), fermer = () => setMenu(""), o = heuresDuJour(heures, jour), ceJour = jour === aujourdhui;
  const an = jour.slice(0, 4) === aujourdhui.slice(0, 4) ? "" : ` ${jour.slice(0, 4)}`;
  return (
    <div className="fdt-periode">
      <Fleche avant quoi="Jour d'avant" onClick={() => onJour(decalerCle(jour, -1))} />
      <Menu nom="Choisir un jour" classe="dates" ouvert={menu === "Choisir un jour"} onOuvrir={setMenu} bouton={<><Icone nom="calendrier" taille={16} /><span className="long">{jourLong(jour)}{an}</span><span className="court">{SEMAINE.format(enDate(jour)).replace(/^./, (c) => c.toUpperCase())} {quantieme(jour)} {MOIS_COURT.format(enDate(jour))}{an}</span></>}>
        <Calendrier jour={jour} aujourdhui={aujourdhui} onJour={(cle) => { fermer(); onJour(cle); }} />
      </Menu>
      <Fleche quoi="Jour d'après" onClick={ceJour ? null : () => onJour(decalerCle(jour, 1))} />
      {!ceJour && <button type="button" className="fdt-outil bureau" onClick={() => onJour(null)}>Aujourd&apos;hui</button>}
      <span className="etat" style={{ "--c": o ? VERT : "#7b8494" }}><i /><span>{o ? `Ouvert de ${libelleHeure(enHeures(o.ouverture))} à ${libelleHeure(enHeures(o.fermeture))}` : "Fermé ce jour-là"}</span></span>
      <span className="fin">
        <button type="button" className="fdt-outil bureau" onClick={onInterne} title="Ajouter un poinçon interne"><Icone nom="plus" taille={16} />Poinçon interne</button>
        <Oeil {...{ cache, onCache }} />
        <Menu nom="Autres commandes" classe="tout" ouvert={menu === "Autres commandes"} onOuvrir={setMenu} bouton={<Points />}>
          <div className="fdt-menu">
            <Choix icone="plus" titre="Poinçon interne" sous="Ménage, inventaire, formation…" couleur={ORANGE} onClick={() => { fermer(); onInterne(); }} />
            {!ceJour && <Choix icone="calendrier" titre="Aujourd'hui" sous="Revenir à la journée en cours" couleur={VERT} onClick={() => { fermer(); onJour(null); }} />}
            {rentabilite && <Choix icone="balance" titre="Rentabilité" sous="Par semaine, par mois, par année" couleur={MAUVE} page={PAGE_RENTABILITE} onClick={fermer} />}
          </div>
        </Menu>
      </span>
    </div>
  );
}

function Calendrier({ jour, aujourdhui, onJour }) {
  const [mois, setMois] = useState(`${jour.slice(0, 7)}-01`), suivant = decalerMois(mois, 1);
  return (
    <div className="fdt-menu pai-calendrier prd-calendrier">
      <div className="tete"><button type="button" aria-label="Mois précédent" onClick={() => setMois(decalerMois(mois, -1))}><Icone nom="chevronGauche" taille={16} /></button><b>{MOIS_ANNEE.format(enDate(mois)).replace(/^./, (c) => c.toUpperCase())}</b><button type="button" aria-label="Mois suivant" disabled={suivant > aujourdhui} onClick={() => setMois(suivant)}><Icone nom="chevron" taille={16} /></button></div>
      <div className="jours">
        {["L", "M", "M", "J", "V", "S", "D"].map((x, i) => <small key={i}>{x}</small>)}
        {semainesDuMois(mois).flat().map((cle) => (cle > aujourdhui ? <span key={cle} className="hors">{numeroJour(cle)}</span>
          : <button key={cle} type="button" className={`${cle.slice(0, 7) === mois.slice(0, 7) ? "" : "hors"}${cle === aujourdhui ? " prevu" : ""}`.trim() || undefined} aria-label={jourLong(cle)} aria-pressed={cle === jour} onClick={() => onJour(cle)}>{numeroJour(cle)}</button>))}
      </div>
      <button type="button" className="large" onClick={() => onJour(null)}>Aujourd&apos;hui</button>
    </div>
  );
}

// La période de la rentabilité. etat : { libelle, couleur }
export function BarrePeriode({ periode, aujourdhui, etat, cache, onCache, onPeriode }) {
  const [menu, setMenu] = useState(""), aller = (p) => p && (() => onPeriode(p));
  const rapides = periodesRapides(aujourdhui), choisie = rapides.find((r) => r.debut === periode.debut && r.fin === periode.fin);
  return (
    <div className="fdt-periode">
      <Fleche avant quoi="Période d'avant" onClick={aller(periodeVoisine(periode, -1, aujourdhui))} />
      <Menu nom="Choisir la période" classe="dates" ouvert={menu === "Choisir la période"} onOuvrir={setMenu} bouton={<><Icone nom="calendrier" taille={16} /><span>{periodeDite(periode, aujourdhui)}</span></>}>
        <Dates key={`${periode.debut}${periode.fin}`} {...{ periode, aujourdhui, rapides, choisie }} onPeriode={(p) => { setMenu(""); onPeriode(p); }} />
      </Menu>
      <Fleche quoi="Période d'après" onClick={aller(periodeVoisine(periode, 1, aujourdhui))} />
      <span className="etat" style={{ "--c": etat.couleur }}><i /><span>{etat.libelle}</span></span>
      <span className="fin"><Oeil {...{ cache, onCache }} /></span>
    </div>
  );
}

function Dates({ periode, aujourdhui, rapides, choisie, onPeriode }) {
  const [debut, setDebut] = useState(periode.debut), [fin, setFin] = useState(periode.fin), bon = debut && fin && fin >= debut;
  return (
    <form className="fdt-menu dates-choix cal-form" onSubmit={(e) => { e.preventDefault(); if (bon) onPeriode({ debut, fin }); }}>
      <div className="large prd-rapides" role="group" aria-label="Périodes courantes">{rapides.map((r) => <button key={r.cle} type="button" aria-pressed={r.cle === choisie?.cle} onClick={() => onPeriode(r)}>{r.libelle}</button>)}</div>
      <label>Du<input type="date" required max={aujourdhui} value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
      <label>Au<input type="date" required min={debut} max={aujourdhui} value={fin} onChange={(e) => setFin(e.target.value)} /></label>
      <button type="submit" className="plein large" disabled={!bon || (debut === periode.debut && fin === periode.fin)}>Afficher</button>
    </form>
  );
}

// Les vues, puis la recherche. vue : celle montrée ; onVue(cle) : dans la page
// de la journée ; ailleurs, on y va
export function BarreVues({ vue, rentabilite, onVue, recherche, onRecherche, indice }) {
  const [chercher, setChercher] = useState(false), ouverte = chercher || !!recherche;
  const vues = [["JOUR", "horloge", "Journée"], ["BONS", "outils", "Par bon"], rentabilite && ["PERIODE", "balance", "Rentabilité"]].filter(Boolean);
  return (
    <div className={`barre-liste${ouverte ? "" : " repliee"}`}>
      <div className="vues-bons" role="group" aria-label="Affichage">{vues.map(([cle, icone, nom]) => <button key={cle} type="button" aria-pressed={vue === cle} onClick={() => { if (vue !== cle) onVue(cle); }}><Icone nom={icone} taille={15} />{nom}</button>)}</div>
      <button type="button" className="loupe" aria-label="Chercher" aria-expanded={ouverte} onClick={(e) => { const cadre = e.currentTarget.parentElement; if (ouverte) { setChercher(false); onRecherche(""); } else { setChercher(true); requestAnimationFrame(() => cadre.querySelector("input")?.focus()); } }}><Icone nom="loupe" taille={18} /></button>
      <ChampRecherche valeur={recherche} onChange={onRecherche} placeholder={indice} label="Chercher" />
    </div>
  );
}
