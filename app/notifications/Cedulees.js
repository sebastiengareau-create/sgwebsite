"use client";

// Notifications cédulées : la liste, chacune avec son prochain départ, et à côté
// celle qu'on ajoute ou qu'on modifie (lib/notificationsCedulees.js les envoie)

import { useState } from "react";
import { FREQUENCES_CEDULEES, JOURS_SEMAINE } from "@/lib/typesNotifications";
import { ceduleEnvoyee, destinatairesCedulee, frequenceCedulee, heureCedulee, prochainDepart, texteDepart } from "@/lib/notificationsVisuel";
import Panneau from "../components/PanneauApercu";
import { Icone } from "../components/StyleSection";
import { Destinataires, Puce, envoyer } from "./pieces";

// Modèles rapides : ils remplissent le titre, le reste se choisit
const MODELES = ["☕ Début du break", "☕ Fin du break", "🍽️ Début du dîner", "🍽️ Fin du dîner"];
const VIDE = { titre: "", message: "", heure: "12:00", frequence: "SEMAINE", jours: [], date: "", tous: true, roles: [], employeIds: [] };

export function ListeCedulees({ cedulees, gestion, maintenant, choisie, onOuvrir, onNouvelle }) {
  if (!cedulees.length) {
    return (
      <div className="vide">
        <span style={{ background: "color-mix(in srgb, var(--marque) 14%, transparent)" }}><Icone nom="horloge" taille={26} couleur="var(--marque)" /></span>
        <p>Un rappel qui part tout seul à l&apos;heure choisie : le début et la fin du break, le dîner, la réunion du lundi.</p>
        <button type="button" className="pn-bouton" style={{ marginTop: 14 }} onClick={onNouvelle}><Icone nom="plus" taille={16} />Première notification</button>
      </div>
    );
  }
  return cedulees.map((c) => {
    const depart = prochainDepart(c, maintenant);
    const etat = depart ? { nom: texteDepart(depart, maintenant), classe: "va" } : { nom: ceduleEnvoyee(c) ? "Envoyée" : c.actif ? "Date passée" : "En pause", classe: "pas" };
    return (
      <button key={c.id} id={`cedulee-${c.id}`} type="button" className={`ntf-cedule${c.actif ? "" : " pause"}`} aria-current={choisie === c.id || undefined} onClick={() => onOuvrir(c)}>
        <span className="heure">{heureCedulee(c)}</span>
        <span><b>{c.titre}</b>{c.message && <small>{c.message}</small>}</span>
        <span className="qui"><b>{frequenceCedulee(c, maintenant)}</b><small>{destinatairesCedulee(c, gestion)}</small></span>
        <span className={`depart ${etat.classe}`}>{etat.nom}</span>
      </button>
    );
  });
}

// c : celle à modifier, ou null pour une nouvelle ; onChange(cedulee, garder) ;
// onSupprime(id)
export function FicheCedulee({ c, gestion, maintenant, ouvert, onChange, onSupprime, onFermer }) {
  const [v, setV] = useState(c ? { ...c, message: c.message || "", date: c.date || "" } : VIDE);
  const [occupe, setOccupe] = useState(false);
  const [refus, setRefus] = useState("");
  const [supprimer, setSupprimer] = useState(false);
  const champ = (plus) => setV((x) => ({ ...x, ...plus }));
  const envoyee = c && ceduleEnvoyee(c);

  async function faire(action) {
    setOccupe(true);
    setRefus("");
    try { await action(); } catch (e) { setRefus(e.message); }
    setOccupe(false);
  }
  const enregistrer = (e) => {
    e.preventDefault();
    const { titre, message, heure, frequence, jours, date, tous, roles, employeIds } = v;
    faire(async () => onChange((await envoyer(c ? `/api/notifications/cedulees/${c.id}` : "/api/notifications/cedulees", c ? "PUT" : "POST", { titre, message, heure, frequence, jours, date, tous, roles, employeIds })).cedulee));
  };
  const pause = () => faire(async () => onChange((await envoyer(`/api/notifications/cedulees/${c.id}`, "PUT", { actif: !c.actif })).cedulee));
  const retirer = () => faire(async () => { await envoyer(`/api/notifications/cedulees/${c.id}`, "DELETE", {}); onSupprime(c.id); });
  const depart = c && prochainDepart(c, maintenant);

  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre={c ? c.titre : "Nouvelle notification cédulée"} sous={c ? (depart ? `Part ${texteDepart(depart, maintenant)}` : envoyee ? "Déjà envoyée" : c.actif ? "Date passée" : "En pause") : "Elle partira toute seule à l'heure choisie"}>
      <form className="ntf-form" onSubmit={enregistrer}>
        <div className="corps">
          {!c && <div className="ntf-puces">{MODELES.map((m) => <Puce key={m} actif={v.titre === m} onClick={() => champ({ titre: m })}>{m}</Puce>)}</div>}
          <label>Titre
            <input className="champ" maxLength={80} value={v.titre} onChange={(e) => champ({ titre: e.target.value })} placeholder="Ex. : Début du dîner" required />
          </label>
          <label>Message <i>facultatif</i>
            <textarea className="champ" rows={2} maxLength={500} value={v.message} onChange={(e) => champ({ message: e.target.value })} placeholder="Ex. : Bon appétit ! Retour à 12 h 30." />
          </label>
          <div className="deux">
            <label>Heure<input className="champ" type="time" value={v.heure} onChange={(e) => champ({ heure: e.target.value })} required /></label>
            <label>Quand
              <select className="champ" value={v.frequence} onChange={(e) => champ({ frequence: e.target.value })}>{Object.entries(FREQUENCES_CEDULEES).map(([cle, nom]) => <option key={cle} value={cle}>{nom}</option>)}</select>
            </label>
          </div>
          {v.frequence === "JOURS" && <div className="ntf-puces" role="group" aria-label="Jours">{Object.entries(JOURS_SEMAINE).map(([cle, nom]) => <Puce key={cle} actif={v.jours.includes(cle)} onClick={() => champ({ jours: v.jours.includes(cle) ? v.jours.filter((j) => j !== cle) : [...v.jours, cle] })}>{nom}</Puce>)}</div>}
          {v.frequence === "UNE_FOIS" && <label>Date<input className="champ" type="date" max="9999-12-31" value={v.date} onChange={(e) => champ({ date: e.target.value })} required /></label>}
          <Destinataires valeur={v} onChange={champ} roles={gestion.roles} personnes={gestion.equipe} />
        </div>
        <div className="pied">
          {refus && <p className="refus" role="alert">{refus}</p>}
          {supprimer ? (
            <>
              <p>Supprimer « {c.titre} » pour de bon ?</p>
              <div className="autres"><button type="button" onClick={() => setSupprimer(false)}>Garder</button><button type="button" className="danger" disabled={occupe} onClick={retirer}><Icone nom="poubelle" taille={16} />Supprimer</button></div>
            </>
          ) : (
            <>
              <button type="submit" className="principal" disabled={occupe || !v.titre.trim()}>{occupe ? "Un instant…" : c ? "Enregistrer" : "Ajouter"}</button>
              {c && <div className="autres">
                {!envoyee && <button type="button" disabled={occupe} onClick={pause}><Icone nom={c.actif ? "bloque" : "crochet"} taille={16} />{c.actif ? "Mettre en pause" : "Réactiver"}</button>}
                <button type="button" disabled={occupe} onClick={() => setSupprimer(true)}><Icone nom="poubelle" taille={16} />Supprimer</button>
              </div>}
            </>
          )}
        </div>
      </form>
    </Panneau>
  );
}
