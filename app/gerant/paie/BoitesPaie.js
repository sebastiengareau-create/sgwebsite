"use client";

// Les boîtes de la Paie : traiter la paie (ce qui est vérifié, ce qui est à
// savoir, comment tout le monde est payé), ajouter quelqu'un d'oublié, les
// cotisations de l'employeur, et une confirmation. Styles : .fdt-boite, .pai,
// globals.css.

import { useState } from "react";
import { pluriel } from "@/lib/bonsVisuel";
import { argent } from "@/lib/format";
import { ETATS_PAIE, etatPaie, jourVersement, lireNombre, pointsAvantTraiter, souciEnClair } from "@/lib/paieVisuel";
import { Icone } from "../../components/StyleSection";
import { envoyer } from "../employes/SortieOubliee";
import { Boite } from "../feuilles-temps/MorceauxFeuilles";
import { M } from "./MorceauxPaie";

const somme = (l) => l.reduce((t, x) => t + x, 0);

export function BoiteConfirmer({ titre, texte, bouton, danger, occupe, erreur, onFermer, onOui }) {
  return (
    <Boite titre={titre} onFermer={onFermer}>
      <div className="cal-form corps">
        <p className="large aide">{texte}</p>
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="button" className={`plein${danger ? " rouge" : ""}`} data-premier disabled={occupe} onClick={onOui}>{occupe ? "Un instant…" : bouton}</button></div>
      </div>
    </Boite>
  );
}

// lot, paies, checklist ; modeDepart : comment on a payé la dernière fois ;
// compta : le module Comptabilité est actif ; onPaie(p) : aller la voir
export function BoiteTraiter({ lot, paies, checklist, modeDepart, compta, onFermer, onFait, onPaie, onEchec }) {
  const [mode, setMode] = useState(modeDepart), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const aFaire = paies.filter((p) => p.statut === "BROUILLON"), corriger = aFaire.filter((p) => etatPaie(p) === "CORRIGER"), bloque = !checklist.pret || corriger.length > 0;
  const deja = paies.filter((p) => p.statut === "VERSEE").length, net = somme(aFaire.map((p) => p.salaireNet));
  async function traiter() {
    setOccupe(true); setErreur("");
    try {
      await envoyer(`/api/paie/lots/${lot.id}/comptabiliser`, "POST", { modePaiement: mode });
      onFait(`${lot.vacances ? "Vacances traitées" : "Paie traitée"} : ${aFaire.length > 1 ? "les talons sont prêts" : "son talon est prêt"} à imprimer.`);
    } catch (err) { setErreur(err.message); setOccupe(false); onEchec(); }
  }
  if (bloque) {
    return (
      <Boite titre="Pas encore prête" sous={`${pluriel(corriger.length, "paie")} à corriger avant de traiter`} onFermer={onFermer}>
        <div className="cal-form corps">
          <ul className="large fdt-reste">{corriger.map((p) => <li key={p.id}><button type="button" onClick={() => onPaie(p)}><i style={{ background: ETATS_PAIE.CORRIGER.couleur }} /><span><b>{p.employe.nom}</b><small>{souciEnClair(p.soucis[0], p).court}</small></span><Icone nom="chevron" taille={16} /></button></li>)}</ul>
          <div className="large boutons"><button type="button" onClick={onFermer}>Fermer</button></div>
        </div>
      </Boite>
    );
  }
  const Mode = ({ m, children }) => <button type="button" aria-pressed={mode === m} disabled={occupe} onClick={() => setMode(mode === m ? null : m)}>{children}</button>;
  return (
    <Boite titre={lot.vacances ? "Traiter les vacances" : "Traiter la paie"} sous={`Versement ${jourVersement(lot.versement)}`} onFermer={onFermer}>
      <div className="corps pai-traiter">
        <p className="grand"><b><M>{argent(net)}</M></b><span>net, à {pluriel(aFaire.length, "personne")}{deja > 0 && `. ${deja > 1 ? `${deja} paies sont déjà versées` : "Une paie est déjà versée"}.`}</span></p>
        <ul>{pointsAvantTraiter(checklist, aFaire).map((x) => <li key={x.titre}><Icone nom={x.ok ? "crochet" : "alerte"} taille={18} couleur={x.ok ? "#2f8f4f" : "#c98a0c"} /><span>{x.titre}{x.texte && <small>{x.texte}</small>}</span></li>)}</ul>
        <div className="pai-mode"><b>Comment tu {aFaire.length > 1 ? "les paies" : "paies"} ?</b><Mode m="VIREMENT">Virement</Mode><Mode m="CHEQUE">Chèque</Mode><small>{mode ? "Noté sur chaque paie. Ça se change ensuite, une personne à la fois." : "Rien de choisi : à noter plus tard, une personne à la fois."}</small></div>
        {erreur && <p className="refus" role="alert">{erreur}</p>}
        <div className="fin"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="button" className="oui" data-premier disabled={occupe} onClick={traiter}>{occupe ? "Un instant…" : lot.vacances ? "Traiter les vacances" : "Traiter la paie"}</button></div>
        <p className="aide">{compta ? "L'écriture comptable se fait et les talons sont prêts." : "Les talons sont prêts tout de suite après."} Ensuite, une erreur se corrige une personne à la fois.</p>
      </div>
    </Boite>
  );
}

// gens : [{ id, nom }] pas encore dans cette paie
export function BoiteOublie({ lot, gens, onFermer, onFait }) {
  const [qui, setQui] = useState(gens.length === 1 ? gens[0].id : ""), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  async function ajouter(e) {
    e.preventDefault();
    setOccupe(true); setErreur("");
    try { const paie = await envoyer(`/api/paie/lots/${lot.id}/paies`, "POST", { employeId: qui }); onFait(`${gens.find((g) => g.id === qui).nom}, c'est ajouté et calculé.`, paie.id); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  return (
    <Boite titre="Ajouter à cette paie" sous={`Versement ${jourVersement(lot.versement)}`} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={ajouter}>
        {gens.length ? (
          <label className="large">Qui a été oublié ?<select required data-premier value={qui} onChange={(e) => setQui(e.target.value)}><option value="">Choisir une personne</option>{gens.map((g) => <option key={g.id} value={g.id}>{g.nom}</option>)}</select></label>
        ) : <p className="large aide">Tous tes employés actifs sont déjà dans cette paie.</p>}
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>{gens.length ? "Annuler" : "Fermer"}</button>{gens.length > 0 && <button type="submit" className="plein" disabled={occupe || !qui}>{occupe ? "Un instant…" : "Ajouter et calculer"}</button>}</div>
      </form>
    </Boite>
  );
}

// Ce qui est propre à cet employeur dans le calcul (lib/paie.js) : FSS en %,
// CNESST en $ par 100 $ de salaire assurable, et le congé de Pâques
export function BoiteCotisations({ reglages, onFermer, onFait }) {
  const ecrit = (n) => (n === null ? "" : String(n).replace(".", ","));
  const [v, setV] = useState({ fss: ecrit(reglages.fss), cnesst: ecrit(reglages.cnesst), paques: reglages.paques }), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const change = (cle) => (e) => setV({ ...v, [cle]: e.target.value }), parDefaut = ecrit(reglages.fssParDefaut);
  async function enregistrer(e) {
    e.preventDefault();
    const lu = [v.fss, v.cnesst].map((t) => (t.trim() ? lireTaux(t) : ""));
    if (lu.includes(null)) { setErreur("Un des taux ne se lit pas. Écris par exemple 1,65."); return; }
    setOccupe(true); setErreur("");
    try { await envoyer("/api/parametres", "PATCH", { paie_fss_taux: lu[0], paie_cnesst_taux: lu[1], paie_ferie_paques: v.paques }); onFait("C'est réglé, pour les prochains calculs de paie."); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  return (
    <Boite titre="Tes cotisations d'employeur" sous="Calculées à chaque paie, à remettre en plus des retenues" onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={enregistrer}>
        <label className="large">Fonds des services de santé (FSS), en %<input inputMode="decimal" data-premier value={v.fss} placeholder={parDefaut} onChange={change("fss")} /></label>
        <p className="large aide">Vide : {parDefaut}{"\u00a0"}%, pour une masse salariale d&apos;un million ou moins (1,25{"\u00a0"}% dans les secteurs primaire et manufacturier). Au-delà, inscris ton taux.</p>
        <label className="large">CNESST, en $ par 100{"\u00a0"}$ de salaire<input inputMode="decimal" value={v.cnesst} placeholder="Sur ta décision de classification" onChange={change("cnesst")} /></label>
        <p className="large aide">Il figure sur ta décision de classification de la CNESST. Vide, la prime n&apos;est pas calculée. Les normes du travail, elles, sont les mêmes pour tout le monde : rien à régler.</p>
        <label className="large">Congé de Pâques<select value={v.paques} onChange={change("paques")}><option value="VENDREDI">Vendredi saint</option><option value="LUNDI">Lundi de Pâques</option></select></label>
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="submit" className="plein" disabled={occupe}>{occupe ? "Un instant…" : "Enregistrer"}</button></div>
      </form>
    </Boite>
  );
}
// Un taux garde ses quatre décimales (lireNombre arrondit à la cenne)
function lireTaux(texte) {
  const t = texte.replace(/[\s%$]/g, "").replace(",", ".");
  return lireNombre(t) !== null && Number(t) < 100 ? Number(t) : null;
}
