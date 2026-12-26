"use client";

// Ajouter, corriger ou supprimer un pointage, ou ajuster le temps payé d'un
// quart sans y toucher : dans la fenêtre de l'appli (window.prompt est bloqué ou
// ignoré par certains navigateurs — tablette, appli installée). La raison est
// toujours demandée : elle reste au journal. Une fin plus tôt que le début est
// celle du lendemain (quart de soir).

import { useState } from "react";
import { enHeures, heuresDuJour, libelleHeure } from "@/lib/calendrierVisuel";
import { heureDe, texteHeures } from "@/lib/employesVisuel";
import { LIBELLES_QUART, jourComplet } from "@/lib/quartsVisuel";
import { decalerCle } from "@/lib/regroupementDates";
import { envoyer } from "../employes/SortieOubliee";
import { Boite } from "./MorceauxFeuilles";

// Champ d'heure, en heure du Québec : « AAAA-MM-JJTHH:MM »
const pourChamp = (iso) => new Date(iso).toLocaleString("sv-SE", { timeZone: "America/Toronto" }).slice(0, 16).replace(" ", "T");
const dite = (heure) => libelleHeure(enHeures(heure));
const lendemain = (jour, de, a) => (a <= de ? decalerCle(jour, 1) : jour);
const dureeDe = (de, a) => { const h = enHeures(a) - enHeures(de); return h <= 0 ? h + 24 : h; };
// L'horaire du commerce ce jour-là ; fermé : celui du premier jour ouvert
function horaireDu(heures, jour) {
  const autres = Array.from({ length: 6 }, (_, i) => heuresDuJour(heures || {}, decalerCle(jour, i + 1)));
  return heuresDuJour(heures || {}, jour) || autres.find(Boolean) || { ouverture: "08:00", fermeture: "17:00" };
}

// Ce que la boîte montre au départ. employeId null : à choisir ; tranches : ses
// travaux de ce jour, sans quart
export function nouvelAjout({ employe = null, jour, tranches = null, heures }) {
  const { ouverture, fermeture } = horaireDu(heures, jour), maintenant = pourChamp(new Date().toISOString());
  let de = ouverture, a = fermeture;
  if (tranches?.length) {
    de = pourChamp(tranches[0].debut).slice(11);
    a = pourChamp(tranches[tranches.length - 1].fin).slice(11);
  } else if (`${jour}T${a}` > maintenant) a = maintenant > `${jour}T${de}` ? maintenant.slice(11) : ""; // jamais dans le futur
  return { genre: "ajout", employe, choisir: !employe, employeId: employe?.id || "", type: "TRAVAIL", jour, de, a, raison: "" };
}
export function correction({ employe, quart, jour, heures }) {
  const debut = pourChamp(quart.debut), fermeture = horaireDu(heures, jour).fermeture, maintenant = pourChamp(new Date().toISOString());
  const fin = quart.fin ? pourChamp(quart.fin) : null, trop = fin && new Date(quart.fin) - new Date(quart.debut) >= 86400000;
  // Sans sortie : la fermeture, si elle suit le début et qu'elle est passée
  const proposee = `${jour}T${fermeture}` > debut && `${jour}T${fermeture}` <= maintenant ? fermeture : "";
  return {
    genre: "correction", id: quart.id, employe, employeId: employe.id, type: quart.type, jour: debut.slice(0, 10), de: debut.slice(11), a: trop ? "" : fin ? fin.slice(11) : proposee, raison: "",
    resume: `${heureDe(quart.debut)}${quart.fin ? ` à ${heureDe(quart.fin)}` : ", sans fin"}`, encore: !quart.fin && debut.slice(0, 10) === maintenant.slice(0, 10), perd: quart.payeAjuste,
  };
}
// Temps payé d'un quart ; jusque : la fin de son dernier travail
export function ajustement({ employe, quart, jour, jusque = null }) {
  const avant = { de: pourChamp(quart.debutPaye).slice(11), a: pourChamp(quart.finPaye).slice(11) };
  return {
    genre: "paye", id: quart.id, employe, employeId: employe.id, type: quart.type, jour, de: avant.de, a: jusque ? pourChamp(jusque).slice(11) : avant.a, avant,
    dernier: quart.derniereTache ? pourChamp(quart.derniereTache).slice(11) : null, dejaAjuste: quart.payeAjuste, resume: `poinçonné ${heureDe(quart.debut)} à ${heureDe(quart.fin)}`,
    raison: jusque ? "Payé jusqu'à la fin du dernier travail" : "",
  };
}

const RAISONS = {
  ajout: ["Oubli de poinçonner", "Confirmé avec l'employé"], correction: ["Oubli de poinçonner", "Confirmé avec l'employé", "Erreur de poinçon"],
  suppression: ["Poinçonné deux fois", "Poinçonné par erreur"], paye: ["Parti après son dernier travail", "Entendu avec l'employé"],
};
const NOMS = { TRAVAIL: "son travail", DINER: "son dîner", PAUSE: "sa pause" };
const FAITS = { TRAVAIL: ["Travail", ""], DINER: ["Dîner", ""], PAUSE: ["Pause", "e"] };

// depart : nouvelAjout, correction ou ajustement ; employes : ceux qu'on peut
// choisir ; onFait({ employeId, jour, texte }) : enregistré
export default function FormulairePointage({ depart, employes, aujourdhui, onFermer, onFait }) {
  const [v, setV] = useState(depart), [occupe, setOccupe] = useState(false), [erreur, setErreur] = useState("");
  const changer = (x) => setV((avant) => ({ ...avant, ...x }));
  const { genre, id, employeId, type, jour, de, a, raison } = v, paye = genre === "paye", supprime = genre === "suppression", ajout = genre === "ajout";
  const qui = v.employe?.nom || employes.find((e) => e.id === employeId)?.nom || "", [nom, accord] = FAITS[type];

  async function geste(adresse, methode, corps, texte) {
    setOccupe(true); setErreur("");
    try { await envoyer(adresse, methode, corps); onFait({ employeId, jour, texte }); } catch (err) { setErreur(err.message); setOccupe(false); }
  }
  function enregistrer(ev) {
    ev.preventDefault();
    const debut = `${jour}T${de}`, fin = `${lendemain(jour, de, a)}T${a}`, quand = `${dite(de || "0:0")} à ${dite(a || "0:0")}`;
    if (supprime) return geste(`/api/quarts/${id}`, "DELETE", { raison }, `${nom} supprimé${accord}.`);
    if (paye) return geste(`/api/quarts/${id}`, "PATCH", { paye: { debut, fin }, raison }, `Payé de ${quand}.`);
    if (ajout) return geste("/api/quarts", "POST", { employeId, type, debut, fin, raison }, `${nom} ajouté${accord}, ${quand}.`);
    return geste(`/api/quarts/${id}`, "PATCH", { debut, fin, raison }, `${nom} corrigé${accord}, ${quand}.`);
  }
  function revenir() {
    if (!raison.trim()) { setErreur("Inscris la raison."); return; }
    geste(`/api/quarts/${id}`, "PATCH", { paye: null, raison }, "Revenu au temps calculé.");
  }

  const titre = paye ? "Ajuster le temps payé" : supprime ? "Supprimer ce pointage ?" : ajout ? "Ajouter un pointage" : `Corriger ${NOMS[type]}`;
  const sous = [qui && !v.choisir && qui, !ajout && jourComplet(jour), v.resume].filter(Boolean).join(", ");
  return (
    <Boite titre={titre} sous={sous} danger={supprime} onFermer={onFermer}>
      <form className="cal-form corps" onSubmit={enregistrer}>
        {paye && <p className="large aide">Le pointage reste tel quel : seul le temps payé change, à la minute près. Le dîner se déduit comme d&apos;habitude.</p>}
        {supprime && <p className="large aide">Il ne comptera plus dans ses heures. La correction reste au journal, avec ta raison.</p>}
        {genre === "correction" && v.perd && <p className="large aide avis">Le temps payé de ce quart a été ajusté : corriger le pointage le recalcule.</p>}
        {genre === "correction" && v.encore && <p className="large aide avis">C&apos;est encore en marche : enregistrer y met une fin.</p>}
        {ajout && v.choisir && <label className="large">Employé<select required data-premier value={employeId} onChange={(e) => changer({ employeId: e.target.value })}><option value="">Choisir…</option>{employes.map((e) => <option key={e.id} value={e.id}>{e.nom}</option>)}</select></label>}
        {ajout && <label>Type<select value={type} onChange={(e) => changer({ type: e.target.value })}>{Object.entries(LIBELLES_QUART).map(([cle, t]) => <option key={cle} value={cle}>{t}</option>)}</select></label>}
        {!supprime && !paye && <label className={ajout ? undefined : "large"}>Date<input type="date" required max={aujourdhui} value={jour} onChange={(e) => e.target.value && changer({ jour: e.target.value })} /></label>}
        {!supprime && (
          <>
            <label>{paye ? "Payé à partir de" : "De"}<input type="time" required value={de} onChange={(e) => changer({ de: e.target.value })} /></label>
            <label>{paye ? "Payé jusqu'à" : "À"}<input type="time" required data-premier={v.choisir ? undefined : ""} value={a} onChange={(e) => changer({ a: e.target.value })} /></label>
            <Bilan {...{ v, paye }} onDernier={() => changer({ a: v.dernier })} />
          </>
        )}
        <label className="large">Raison<input type="text" required maxLength={200} data-premier={supprime ? "" : undefined} placeholder="Elle reste au journal" value={raison} onChange={(e) => changer({ raison: e.target.value })} /></label>
        <div className="large raisons">{RAISONS[genre].filter((r) => r !== raison).map((r) => <button key={r} type="button" onClick={() => changer({ raison: r })}>{r}</button>)}</div>
        {erreur && <p className="large refus" role="alert">{erreur}</p>}
        <div className="large boutons">
          {genre === "correction" && <button type="button" className="gauche danger" disabled={occupe} onClick={() => { setErreur(""); changer({ genre: "suppression", raison: "" }); }}>Supprimer</button>}
          {paye && v.dejaAjuste && <button type="button" className="gauche" disabled={occupe} onClick={revenir}>Revenir au calcul</button>}
          <button type="button" disabled={occupe} onClick={onFermer}>Annuler</button>
          <button type="submit" className={`plein${supprime ? " rouge" : ""}`} disabled={occupe}>{occupe ? "Un instant…" : supprime ? "Supprimer" : "Enregistrer"}</button>
        </div>
      </form>
    </Boite>
  );
}

// La durée que ça fait ; pour le temps payé, l'écart avec maintenant
function Bilan({ v: { de, a, avant, dernier }, paye, onDernier }) {
  if (!de || !a) return null;
  const duree = dureeDe(de, a), ecart = paye ? Math.round((duree - dureeDe(avant.de, avant.a)) * 60) : 0;
  return (
    <div className="large bilan" role="status">
      <span><b>{texteHeures(duree)}</b>{a <= de && ", jusqu'au lendemain"}{paye && (ecart ? `, soit ${texteHeures(Math.abs(ecart) / 60)} de ${ecart < 0 ? "moins" : "plus"}` : ", comme maintenant")}{duree > 16 && !paye && <em> Vérifie l&apos;heure de fin.</em>}</span>
      {paye && dernier && dernier !== a && dernier > de && <button type="button" onClick={onDernier}>Dernier travail fini à {dite(dernier)}</button>}
      {paye && dernier && dernier > de && a > de && a < dernier && <em>Un travail finit à {dite(dernier)}, après la fin payée.</em>}
    </div>
  );
}
