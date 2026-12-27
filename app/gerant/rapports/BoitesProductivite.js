"use client";

// Les boîtes de la Productivité : un poinçon interne à ajouter ou à ajuster, et
// les heures de la journée de quelqu'un quand elles ne sont pas celles de
// l'horaire. Styles : .fdt-boite, .cal-form, globals.css.

import { useState } from "react";
import Link from "next/link";
import { heureDecimale, enHeures } from "@/lib/calendrierVisuel";
import { texteHeures } from "@/lib/employesVisuel";
import { prenomDe } from "@/lib/equipeVisuel";
import { argent } from "@/lib/format";
import { heureEcrite, lireHeures, trouLibre } from "@/lib/productiviteVisuel";
import { deQui, jourComplet } from "@/lib/quartsVisuel";
import { cleJourQuebec, decalerCle } from "@/lib/regroupementDates";
import { envoyer } from "../employes/SortieOubliee";
import { Boite } from "../feuilles-temps/MorceauxFeuilles";

const heureChamp = (instant) => heureEcrite(heureDecimale(instant));
function useEnvoi(onFait) {
  const [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  async function partir(geste, ...fait) {
    setOccupe(true); setErreur("");
    try { await geste(); onFait(...fait); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  return { occupe, erreur, partir };
}
const Boutons = ({ occupe, bloque, texte, onFermer }) => <div className="large boutons"><button type="button" disabled={occupe} onClick={onFermer}>Annuler</button><button type="submit" className="plein" disabled={occupe || bloque}>{occupe ? "Un instant…" : texte}</button></div>;

// p : pour qui (null : à choisir parmi personnes) ; poincon : celui à ajuster ;
// jour : celui montré ; temps : { heures, aujourdhui, maintenant } ; parametres :
// cette personne peut créer des tâches internes ; onFait(texte, id de l'employé)
export function BoiteInterne({ p, personnes, poincon, taches, jour, temps, coutHoraire, parametres, onFermer, onFait }) {
  const [id, setId] = useState(p?.id || ""), qui = personnes.find((x) => x.id === id) || null, libre = (x) => trouLibre(x, jour, temps) || { debut: "", fin: "" };
  const [tache, setTache] = useState(taches.length === 1 ? taches[0].id : ""), [v, setV] = useState(() => (poincon ? { debut: heureChamp(poincon.debut), fin: poincon.fin ? heureChamp(poincon.fin) : "" } : p ? libre(p) : { debut: "", fin: "" }));
  const { occupe, erreur, partir } = useEnvoi(onFait);
  const duree = v.debut && v.fin ? enHeures(v.fin) - enHeures(v.debut) : null, nuit = !!poincon?.fin && cleJourQuebec(poincon.fin) !== jour; // fini le lendemain, au départ
  const heures = duree === null ? null : duree > 0 ? duree : nuit ? duree + 24 : 0;
  const choisir = (x) => { setId(x); const e = personnes.find((y) => y.id === x); if (e) setV(libre(e)); };
  function enregistrer(e) {
    e.preventDefault();
    if (poincon) partir(() => envoyer(`/api/entrees-temps-internes/${poincon.id}`, "PATCH", { debut: `${jour}T${v.debut}`, fin: v.fin ? `${duree > 0 ? jour : decalerCle(jour, 1)}T${v.fin}` : null }), "Heures ajustées.", qui.id);
    else partir(() => envoyer("/api/entrees-temps-internes", "POST", { employeId: id, tacheInterneId: tache, date: jour, ...v }), `Poinçon ajouté : ${taches.find((t) => t.id === tache)?.nom}, ${texteHeures(heures)}.`, id);
  }
  const titre = poincon ? "Ajuster ce poinçon" : "Ajouter un poinçon interne", sous = [poincon && poincon.travail, qui && (poincon || p) ? qui.nom : null, jourComplet(jour)].filter(Boolean).join(", ");
  if (!poincon && !taches.length) {
    return (
      <Boite titre={titre} sous={sous} onFermer={onFermer}>
        <div className="cal-form corps">
          <p className="large aide">Il n&apos;y a aucune tâche interne (ménage, inventaire, formation…). Il faut en créer une dans les Paramètres, sous « Tâches internes ».</p>
          <div className="large boutons"><button type="button" onClick={onFermer}>Fermer</button>{parametres && <Link className="plein" href="/gerant/parametres">Ouvrir les Paramètres</Link>}</div>
        </div>
      </Boite>
    );
  }
  return (
    <Boite titre={titre} sous={sous} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={enregistrer}>
        {!poincon && !p && <label className="large">Employé<select required data-premier value={id} onChange={(e) => choisir(e.target.value)}><option value="" disabled>Choisir…</option>{personnes.map((x) => <option key={x.id} value={x.id}>{x.nom}</option>)}</select></label>}
        {!poincon && <label className="large">Tâche interne<select required {...(p && { "data-premier": true })} value={tache} onChange={(e) => setTache(e.target.value)}><option value="" disabled>Choisir…</option>{taches.map((t) => <option key={t.id} value={t.id}>{t.nom}</option>)}</select></label>}
        <label>De<input type="time" required {...(poincon && { "data-premier": true })} value={v.debut} onChange={(e) => setV({ ...v, debut: e.target.value })} /></label>
        <label>À<input type="time" required={!poincon || !!poincon.fin} value={v.fin} onChange={(e) => setV({ ...v, fin: e.target.value })} /></label>
        <p className="large aide">{heures ? <>Soit <b>{texteHeures(heures)}</b>{nuit && duree <= 0 ? ", jusqu'au lendemain" : ""}, {argent(heures * coutHoraire)} de temps payé.</> : heures === 0 ? "La fin doit être après le début." : poincon && !poincon.fin ? "Sans heure de fin, il continue." : !poincon && qui ? "Proposé : le plus long moment sans poinçon de sa journée." : "Sur une tâche interne seulement : le temps d'un bon se poinçonne sur le bon."}</p>
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <Boutons {...{ occupe, onFermer }} bloque={heures === 0} texte={poincon ? "Enregistrer" : "Ajouter"} />
      </form>
    </Boite>
  );
}

// Les heures de sa journée, à la place de l'horaire : son coût les suit
export function BoiteHeures({ p, jour, prevues, coutHoraire, onFermer, onFait }) {
  const poinconnees = p.bons + p.internes, [texte, setTexte] = useState(p.heuresReelles !== null ? String(p.heuresReelles).replace(".", ",") : ""), h = lireHeures(texte), { occupe, erreur, partir } = useEnvoi(onFait);
  const mettre = (heures, dit) => partir(() => envoyer("/api/heures-jour", "PUT", { employeId: p.id, date: jour, heures }), dit, p.id);
  const choix = [prevues > 0 && [`${texteHeures(prevues)}, l'horaire`, prevues], poinconnees > 0.02 && Math.abs(poinconnees - prevues) > 0.02 && [`${texteHeures(poinconnees)}, ses poinçons`, Math.round(poinconnees * 100) / 100]].filter(Boolean);
  return (
    <Boite titre={`Les heures ${deQui(prenomDe(p.nom))}`} sous={jourComplet(jour)} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={(e) => { e.preventDefault(); if (h !== null) mettre(h, `Journée mise à ${texteHeures(h)}.`); }}>
        <label className="large">Heures travaillées<input type="text" inputMode="decimal" required data-premier autoComplete="off" placeholder="7,5 ou 7 h 30" value={texte} onChange={(e) => setTexte(e.target.value)} /></label>
        {choix.length > 0 && <div className="large prd-choix">{choix.map(([t, n]) => <button key={t} type="button" onClick={() => setTexte(String(n).replace(".", ","))}>{t}</button>)}</div>}
        <p className="large aide">{texte && h === null ? "Écris un nombre d'heures, de 0 à 24." : h !== null ? <>Coût de sa journée : <b>{argent(h * coutHoraire)}</b> ({texteHeures(h)} à {argent(coutHoraire)} l&apos;heure).</> : "Elles remplacent l'horaire dans la Productivité et la Rentabilité, pas dans la paie."}</p>
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        {p.source === "SAISIE" && <button type="button" className="large prd-retour" disabled={occupe} onClick={() => mettre(null, "Les heures entrées à la main sont retirées.")}>Retirer ces heures et revenir à l&apos;horaire</button>}
        <Boutons {...{ occupe, onFermer }} bloque={h === null} texte="Enregistrer" />
      </form>
    </Boite>
  );
}
