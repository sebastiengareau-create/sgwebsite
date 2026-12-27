"use client";

// La période et ses commandes, au-dessus de la liste : la période d'avant et
// d'après, ses dates, son état, ajouter un pointage, les rapports (PDF, courriel,
// Excel, CSV) et les règles de calcul ; au téléphone, le tout derrière « … ».
// Puis les boîtes : envoyer le rapport, approuver, rouvrir. Styles : .fdt,
// globals.css.

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { texteHeures } from "@/lib/employesVisuel";
import { ETATS_FEUILLE as ETATS, dateDite, etatFeuille, joursDeLaPeriode, periodeCourte, problemesFeuille, totauxFeuilles } from "@/lib/quartsVisuel";
import { pluriel } from "@/lib/bonsVisuel";
import { libelleHeure } from "@/lib/calendrierVisuel";
import { decalerCle } from "@/lib/regroupementDates";
import { Icone } from "../../components/StyleSection";
import { envoyer } from "../employes/SortieOubliee";
import { Boite } from "./MorceauxFeuilles";

const DUREES_DINER = [[0, "Seulement s'il est poinçonné"], [15, "15 min"], [20, "20 min"], [30, "30 min"], [45, "45 min"], [60, "1 heure"]];
const ARRONDIS = [[0, "À la minute"], [5, "5 min"], [6, "6 min (dixième)"], [10, "10 min"], [15, "15 min"]];
export const Points = () => <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2.2" /><circle cx="12" cy="12" r="2.2" /><circle cx="19" cy="12" r="2.2" /></svg>;

// Un menu sous son bouton : un clic ailleurs ou Échap le ferme (la Paie aussi
// s'en sert, app/gerant/paie/OutilsPaie.js)
export function Menu({ nom, ouvert, onOuvrir, classe = "", bouton, children }) {
  const cadre = useRef(null), basculer = useRef(onOuvrir);
  basculer.current = onOuvrir; // eslint-disable-line react-hooks/refs
  useEffect(() => {
    if (!ouvert) return;
    const dehors = (e) => { if (!cadre.current?.contains(e.target)) basculer.current(""); };
    const touche = (e) => { if (e.key === "Escape") { basculer.current(""); cadre.current?.querySelector("button")?.focus(); } };
    document.addEventListener("pointerdown", dehors);
    document.addEventListener("keydown", touche);
    return () => { document.removeEventListener("pointerdown", dehors); document.removeEventListener("keydown", touche); };
  }, [ouvert]);
  return (
    <span ref={cadre} className={`fdt-pop ${classe}`.trim()}>
      <button type="button" className={`fdt-outil${classe === "dates" ? " dates" : ""}`} title={nom} aria-label={nom} aria-expanded={ouvert} onClick={() => onOuvrir(ouvert ? "" : nom)}>{bouton}</button>
      {ouvert && children}
    </span>
  );
}
// href : un document, dans un autre onglet ; page : une page de l'appli
export function Choix({ icone, titre, sous, couleur, page, ...reste }) {
  const contenu = <><i style={{ "--c": couleur }}><Icone nom={icone} taille={18} /></i>{titre}<small>{sous}</small></>;
  if (page) return <Link href={page} {...reste}>{contenu}</Link>;
  return reste.href ? <a target="_blank" rel="noreferrer" {...reste}>{contenu}</a> : <button type="button" {...reste}>{contenu}</button>;
}

// onPeriode(debut, fin) ; onAjouter, onEnvoyer : leurs boîtes ; onRegles : après
// l'enregistrement
export default function BarrePeriode({ periode, etat, verrou, moi, aujourdhui, reglages, onPeriode, onAjouter, onEnvoyer, onRegles }) {
  const [menu, setMenu] = useState(""), [regles, setRegles] = useState(false), fige = !!verrou; // regles : ouvertes depuis « … »
  const n = joursDeLaPeriode(periode.debut, periode.fin).length, requete = `debut=${periode.debut}&fin=${periode.fin}`;
  const fermer = () => { setMenu(""); setRegles(false); };
  const an = periode.fin.slice(0, 4) === aujourdhui.slice(0, 4) ? "" : ` ${periode.fin.slice(0, 4)}`;
  const le = verrou?.le && dateDite(new Date(verrou.le).toLocaleDateString("en-CA", { timeZone: "America/Toronto" }));
  const dit = fige ? `Approuvée${verrou.par ? ` par ${verrou.par === moi ? "toi" : verrou.par}` : ""}${le ? `, le ${le}` : ""}` : etat.code === "EN_COURS" ? `En cours, à approuver après le ${dateDite(periode.fin)}` : etat.libelle;
  const rapports = (
    <>
      <Choix icone="document" titre="PDF sommaire" sous="Une ligne par employé" couleur="#c23a32" href={`/api/feuilles-temps/pdf?${requete}&vue=sommaire`} onClick={fermer} />
      <Choix icone="document" titre="PDF détaillé" sous="Jour par jour, à faire signer" couleur="#c23a32" href={`/api/feuilles-temps/pdf?${requete}`} onClick={fermer} />
      <Choix icone="courriel" titre="Envoyer par courriel" sous="À la comptable ou à qui tu veux" couleur="#2f6fbf" onClick={() => { fermer(); onEnvoyer(); }} />
      <Choix icone="grille" titre="Excel" sous="Pour travailler les chiffres" couleur="#2f8f4f" href={`/api/feuilles-temps/export?${requete}&format=xlsx`} onClick={fermer} />
      <Choix icone="liste" titre="CSV" sous="Pour un logiciel de paie" couleur="#7b8494" href={`/api/feuilles-temps/export?${requete}&format=csv`} onClick={fermer} />
    </>
  );
  const reglesDuCalcul = <Regles reglages={reglages} onFait={() => { fermer(); onRegles(); }} />;
  return (
    <div className="fdt-periode">
      <button type="button" className="fdt-outil fleche avant" aria-label="Période précédente" title="Période précédente" onClick={() => onPeriode(decalerCle(periode.debut, -n), decalerCle(periode.debut, -1))}><Icone nom="chevron" taille={16} /></button>
      <Menu nom="Choisir les dates" classe="dates" ouvert={menu === "Choisir les dates"} onOuvrir={setMenu} bouton={<><Icone nom="calendrier" taille={16} /><span>{periodeCourte(periode)}{an}</span></>}>
        <Dates periode={periode} onPeriode={(d, f) => { fermer(); onPeriode(d, f); }} />
      </Menu>
      <button type="button" className="fdt-outil fleche" aria-label="Période suivante" title="Période suivante" onClick={() => onPeriode(decalerCle(periode.fin, 1), decalerCle(periode.fin, n))}><Icone nom="chevron" taille={16} /></button>
      <span className="etat" style={{ "--c": etat.couleur }}><i /><span>{dit}</span></span>
      <span className="fin">
        {!fige && <button type="button" className="fdt-outil bureau" onClick={onAjouter} title="Ajouter un pointage"><Icone nom="plus" taille={16} />Pointage</button>}
        <Menu nom="Rapports" classe="bureau" ouvert={menu === "Rapports"} onOuvrir={setMenu} bouton={<><Icone nom="document" taille={16} />Rapport</>}><div className="fdt-menu">{rapports}</div></Menu>
        <Menu nom="Règles de calcul" classe="bureau" ouvert={menu === "Règles de calcul"} onOuvrir={setMenu} bouton={<Icone nom="reglages" taille={16} />}><div className="fdt-menu regles">{reglesDuCalcul}</div></Menu>
        <Menu nom="Pointage, rapports et règles" classe="tout" ouvert={menu === "Pointage, rapports et règles"} onOuvrir={(m) => { setRegles(false); setMenu(m); }} bouton={<Points />}>
          {regles ? <div className="fdt-menu regles">{reglesDuCalcul}</div> : (
            <div className="fdt-menu">
              {!fige && <Choix icone="plus" titre="Ajouter un pointage" sous="Travail, dîner ou pause" couleur="#c2611f" onClick={() => { fermer(); onAjouter(); }} />}
              {rapports}
              <Choix icone="reglages" titre="Règles de calcul" sous="Arrondi, ouverture, dîner" couleur="#8a6bbd" onClick={() => setRegles(true)} />
            </div>
          )}
        </Menu>
      </span>
    </div>
  );
}

function Dates({ periode, onPeriode }) {
  const [debut, setDebut] = useState(periode.debut), [fin, setFin] = useState(periode.fin), bon = debut && fin && fin >= debut;
  return (
    <form className="fdt-menu dates-choix cal-form" onSubmit={(e) => { e.preventDefault(); if (bon) onPeriode(debut, fin); }}>
      <label>Du<input type="date" required value={debut} onChange={(e) => setDebut(e.target.value)} /></label>
      <label>Au<input type="date" required min={debut} value={fin} onChange={(e) => setFin(e.target.value)} /></label>
      <button type="submit" className="plein large" disabled={!bon || (debut === periode.debut && fin === periode.fin)}>Afficher</button>
      <button type="button" className="large" onClick={() => onPeriode(null)}>Revenir à la période de paie</button>
    </form>
  );
}

// Les règles : elles ne touchent que le temps payé, jamais les heures pointées
function Regles({ reglages, onFait }) {
  const [v, setV] = useState(reglages), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const change = ["arrondiMinutes", "calerOuverture", "dinerPaye", "dureeDinerMinutes"].some((c) => v[c] !== reglages[c]);
  async function enregistrer(e) {
    e.preventDefault();
    setOccupe(true); setErreur("");
    try { await envoyer("/api/feuilles-temps/reglages", "PUT", v); onFait(); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  const choix = (cle, options) => <select value={v[cle]} onChange={(e) => setV({ ...v, [cle]: Number(e.target.value) })}>{options.map(([m, t]) => <option key={m} value={m}>{t}</option>)}</select>;
  const arrondie = (h, m) => libelleHeure((Math.round((h * 60 + m) / v.arrondiMinutes) * v.arrondiMinutes) / 60);
  const coche = (cle) => <input type="checkbox" role="switch" checked={v[cle]} onChange={(e) => setV({ ...v, [cle]: e.target.checked })} />;
  return (
    <form onSubmit={enregistrer}>
      <label>Arrondi des heures{choix("arrondiMinutes", ARRONDIS)}<small>{v.arrondiMinutes ? <>Toujours au plus proche : 7{"\u00a0"}h{"\u00a0"}53 devient {arrondie(7, 53)}, 8{"\u00a0"}h{"\u00a0"}08 devient {arrondie(8, 8)}.</> : "Payé à la minute près, comme poinçonné."}</small></label>
      <label>Payer dès l&apos;ouverture seulement{coche("calerOuverture")}<small>Arrivé avant, il est payé à partir de l&apos;ouverture, sauf s&apos;il a commencé un travail plus tôt ou si tu as corrigé son heure.</small></label>
      <label>Dîner payé{coche("dinerPaye")}<small>Les pauses, elles, sont toujours payées.</small></label>
      {!v.dinerPaye && <label>Dîner déduit d&apos;office{choix("dureeDinerMinutes", DUREES_DINER)}<small>Chaque jour de plus de 5 heures, même s&apos;il n&apos;est pas poinçonné. Un dîner plus long est déduit en entier.</small></label>}
      <p>Les heures pointées ne changent jamais, seulement le temps payé (sauf celui que tu as ajusté). Une période déjà approuvée suit aussi la règle du jour : à choisir au départ.</p>
      {erreur && <p className="refus" role="alert">{erreur}</p>}
      {change && <button type="submit" className="plein" disabled={occupe}>{occupe ? "Un instant…" : "Enregistrer les règles"}</button>}
    </form>
  );
}

// Le rapport de temps par courriel ; le dernier courriel reste sur l'appareil
const CLE_COURRIEL = "feuilles-temps-courriel";
export function BoiteEnvoi({ periode, approuvee, onFermer, onFait }) {
  const [v, setV] = useState(() => { let d = ""; try { d = localStorage.getItem(CLE_COURRIEL) || ""; } catch {} return { destinataires: d, vue: "sommaire", message: "" }; });
  const [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  async function partir(e) {
    e.preventDefault();
    setOccupe(true); setErreur("");
    try {
      const { destinataires } = await envoyer("/api/feuilles-temps/pdf", "POST", { ...periode, ...v });
      try { localStorage.setItem(CLE_COURRIEL, v.destinataires.trim()); } catch {}
      onFait(`Rapport envoyé à ${destinataires.join(", ")}.`);
    } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  return (
    <Boite titre="Envoyer le rapport de temps" sous={`Période du ${dateDite(periode.debut)} au ${dateDite(periode.fin)}`} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={partir}>
        <label className="large">À<input type="text" inputMode="email" autoComplete="email" required data-premier placeholder="paie@exemple.ca" value={v.destinataires} onChange={(e) => setV({ ...v, destinataires: e.target.value })} /></label>
        <p className="large aide">Plusieurs courriels : sépare-les par une virgule.</p>
        <div className="large fdt-choix" role="group" aria-label="Rapport">{[["sommaire", "Sommaire", "Une ligne par employé"], ["detail", "Détaillé", "Jour par jour"]].map(([cle, t, s]) => <button key={cle} type="button" aria-pressed={v.vue === cle} onClick={() => setV({ ...v, vue: cle })}><b>{t}</b><small>{s}</small></button>)}</div>
        <label className="large">Message (facultatif)<textarea rows={3} value={v.message} onChange={(e) => setV({ ...v, message: e.target.value })} /></label>
        {!approuvee && <p className="large aide avis">La période n&apos;est pas encore approuvée : le courriel le dit.</p>}
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="submit" className="plein" disabled={occupe || !v.destinataires.trim()}>{occupe ? "Envoi…" : "Envoyer"}</button></div>
      </form>
    </Boite>
  );
}

// Approuver : ce qui reste à corriger l'empêche ; ce qui reste à vérifier, non
export function BoiteApprobation({ periode, feuilles, etat, onFermer, onFait, onFeuille }) {
  const [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const t = totauxFeuilles(feuilles), bloque = t.corriger.length > 0, aVoir = bloque ? t.corriger : t.verifier;
  async function approuver() {
    setOccupe(true); setErreur("");
    try { await envoyer("/api/feuilles-temps/periode", "POST", { ...periode, action: "verrouiller" }); onFait("Période approuvée. Les heures ne bougent plus."); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  return (
    <Boite titre={bloque ? "Pas encore prête" : "Approuver la période ?"} sous={`Du ${dateDite(periode.debut)} au ${dateDite(periode.fin)} : ${texteHeures(t.aPayer)} à payer à ${pluriel(feuilles.length, "personne")}`} onFermer={onFermer}>
      <div className="cal-form corps">
        {aVoir.length > 0 && (
          <>
            <p className="large aide">{bloque ? `Il reste ${pluriel(aVoir.length, "feuille")} à corriger avant d'approuver.` : `Il reste ${pluriel(aVoir.length, "feuille")} à vérifier. Tu peux approuver quand même.`}</p>
            <ul className="large fdt-reste">{aVoir.map((f) => { const p = problemesFeuille(f)[0]; return <li key={f.employe.id}><button type="button" onClick={() => onFeuille(f)}><i style={{ background: ETATS[etatFeuille(f, etat)].couleur }} /><span><b>{f.employe.nom}</b><small>{p?.court}</small></span><Icone nom="chevron" taille={16} /></button></li>; })}</ul>
          </>
        )}
        {!bloque && <p className="large aide">Les pointages ne pourront plus être corrigés. S&apos;il le faut, tu pourras rouvrir la période, avec une raison.</p>}
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons">
          <button type="button" disabled={occupe} onClick={onFermer}>{bloque ? "Fermer" : "Annuler"}</button>
          {!bloque && <button type="button" className="plein vert" data-premier disabled={occupe} onClick={approuver}>{occupe ? "Un instant…" : "Approuver"}</button>}
        </div>
      </div>
    </Boite>
  );
}

// signe : où en est la paie de ces dates ; déjà faite, on le dit d'abord
export function BoiteReouverture({ periode, signe, onFermer, onFait }) {
  const [raison, setRaison] = useState(""), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  async function rouvrir(e) {
    e.preventDefault();
    setOccupe(true); setErreur("");
    try { await envoyer("/api/feuilles-temps/periode", "POST", { ...periode, action: "rouvrir", raison }); onFait("Période rouverte : les heures peuvent être corrigées."); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  return (
    <Boite titre="Rouvrir la période ?" sous={`Du ${dateDite(periode.debut)} au ${dateDite(periode.fin)}`} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={rouvrir}>
        {signe?.etat === "FAITE" && <div className="large prevenir"><b>La paie de cette période est déjà faite</b>Elle a été traitée le {dateDite(signe.le)}{signe.numero && ` (${signe.numero})`}. Si tu changes des heures, elle ne changera pas toute seule : la différence s&apos;affichera en orange, ici et dans la Paie.</div>}
        {signe?.etat === "PREPARATION" && <div className="large prevenir"><b>La paie de cette période est en préparation</b>Rien n&apos;est encore versé{signe.numero && ` (${signe.numero})`}. Si tu changes des heures, la Paie te proposera de les reprendre.</div>}
        <p className="large aide">Les heures pourront être corrigées de nouveau, puis il faudra approuver encore.</p>
        <label className="large">Raison<input type="text" required maxLength={200} data-premier placeholder="Elle reste au journal" value={raison} onChange={(e) => setRaison(e.target.value)} /></label>
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="submit" className="plein" disabled={occupe || !raison.trim()}>{occupe ? "Un instant…" : "Rouvrir"}</button></div>
      </form>
    </Boite>
  );
}
