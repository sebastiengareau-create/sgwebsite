"use client";

// Note interne du bon (profil noteInterneBon) : pour l'équipe, à l'écran
// seulement — jamais imprimée, ni sur la facture

import { useState } from "react";
import RangeeBon from "./RangeeBon";
import { appeler } from "./outilsBon";

export default function NoteInterne({ bonId, note, modifiable, onRafraichir }) {
  if (!modifiable && !note) return null;
  return (
    <RangeeBon icone="crayon" couleur="#7d5a05" titre="Note interne" etat={note || "Aucune, jamais imprimée"} action={modifiable && (note ? "Modifier" : "Ajouter")}>
      {(fermer) => <Formulaire bonId={bonId} note={note} onFermer={fermer} onRafraichir={onRafraichir} />}
    </RangeeBon>
  );
}

function Formulaire({ bonId, note, onFermer, onRafraichir }) {
  const [texte, setTexte] = useState(note);
  const [enCours, setEnCours] = useState(false);
  const [erreur, setErreur] = useState("");

  async function enregistrer(e) {
    e.preventDefault();
    setEnCours(true);
    setErreur("");
    const res = await appeler(`/api/bons/${bonId}`, "PATCH", { noteInterne: texte });
    setEnCours(false);
    if (!res.ok) return setErreur(res.erreur);
    onFermer();
    onRafraichir();
  }
  return (
    <form className="bon-formulaire" onSubmit={enregistrer}>
      <textarea className="champ" rows={3} value={texte} onChange={(e) => setTexte(e.target.value)} placeholder="Pour l'équipe, à l'écran seulement" aria-label="Note interne" autoFocus />
      <div className="bon-boutons">
        <button type="submit" className="bon-bouton plein" disabled={enCours || texte.trim() === note.trim()}>Enregistrer</button>
        <button type="button" className="bon-bouton" onClick={onFermer}>Annuler</button>
      </div>
      {erreur && <p role="alert" className="bon-erreur">{erreur}</p>}
    </form>
  );
}
