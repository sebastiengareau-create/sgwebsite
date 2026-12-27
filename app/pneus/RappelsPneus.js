"use client";

// Rappels du changement de saison qui vient : où en est la saison, et les
// courriels préparés d'un coup — montrés avant de partir. Un client sans
// courriel se rappelle un par un, par téléphone ou par texto (ApercuJeu.js).

import { useState } from "react";
import { Icone } from "../components/StyleSection";
import { appelRappels } from "./rappels";

const pluriel = (n, un, plusieurs = `${un}s`) => `${n} ${n > 1 ? plusieurs : un}`;

// restants : les jeux dont le client n'est pas encore rappelé
export default function RappelsPneus({ aVenir, progression, restants, courrielPret, onRappeles }) {
  const [apercu, setApercu] = useState(null); // { ids, envois, sautes }
  const [montre, setMontre] = useState(0);
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState(null);
  const { faits, total } = progression;

  async function preparer() {
    setEnCours(true);
    setMessage(null);
    const ids = restants.map((j) => j.id);
    try {
      const { envois, sautes } = await appelRappels({ mode: "apercu", jeuIds: ids });
      setMontre(0);
      if (envois.length) setApercu({ ids, envois, sautes });
      else setMessage({ texte: "Aucun de ces clients ne peut recevoir de courriel. Ouvre un jeu pour l'appeler ou lui envoyer un texto.", erreur: true });
    } catch (e) {
      setMessage({ texte: e.message, erreur: true });
    }
    setEnCours(false);
  }
  async function envoyer() {
    setEnCours(true);
    try {
      const { envoyes, echecs } = await appelRappels({ mode: "courriel", jeuIds: apercu.ids });
      setApercu(null);
      setMessage({ texte: `${pluriel(envoyes, "courriel envoyé", "courriels envoyés")}${echecs?.length ? `, ${pluriel(echecs.length, "refusé")} : ${echecs.map((e) => e.a).join(", ")}` : ""}.`, erreur: !!echecs?.length });
      onRappeles();
    } catch (e) {
      setMessage({ texte: e.message, erreur: true });
    }
    setEnCours(false);
  }

  const lettre = apercu?.envois[montre];
  return (
    <div className="pn-envoi">
      <div className="saison">
        <span><b>{aVenir.titre}, {aVenir.echeance}</b><small>{total ? `${faits} jeu${faits > 1 ? "x" : ""} sur ${total} déjà ${faits > 1 ? "posés" : "posé"}, ${restants.length ? `${pluriel(restants.length, "rappel")} à faire` : "tout le monde est joint"}` : "Aucun jeu de cette saison pour l'instant"}</small></span>
        {!apercu && restants.length > 0 && (courrielPret
          ? <button type="button" className="pn-bouton" onClick={preparer} disabled={enCours}><Icone nom="courriel" taille={16} />{enCours ? "Un instant…" : "Préparer les courriels"}</button>
          : <small className="sans">L&apos;envoi de courriel n&apos;est pas configuré : ouvre un jeu pour appeler ou envoyer un texto.</small>)}
      </div>
      {total > 0 && <u><i style={{ width: `${(faits / total) * 100}%` }} /></u>}
      {apercu && (
        <div className="lettre">
          <label>Ce que chacun recevra
            <select className="champ" value={montre} onChange={(e) => setMontre(Number(e.target.value))}>{apercu.envois.map((v, i) => <option key={v.courriel + i} value={i}>{v.nom} — {v.courriel}</option>)}</select>
          </label>
          <p><b>{lettre.sujet}</b>{"\n\n"}{lettre.texte}</p>
          {apercu.sautes > 0 && <small>{pluriel(apercu.sautes, "autre jeu", "autres jeux")} sans courriel au dossier, ou dont le client s&apos;est désabonné : à joindre par téléphone ou par texto.</small>}
          <div><button type="button" className="pn-bouton" onClick={envoyer} disabled={enCours}><Icone nom="courriel" taille={16} />{enCours ? "Envoi…" : `Envoyer ${apercu.envois.length > 1 ? `les ${apercu.envois.length} courriels` : "le courriel"}`}</button><button type="button" className="annuler" onClick={() => setApercu(null)}>Annuler</button></div>
        </div>
      )}
      {message && <p role={message.erreur ? "alert" : "status"} className={message.erreur ? "refus" : "fait"}>{message.texte}</p>}
    </div>
  );
}
