"use client";

// Ce qu'on envoie au client par courriel depuis la fiche d'un bon : le bon de
// commande ou la facture (PDF joint), et les photos des tâches (profil
// envoiPhotosCourriel).

import { useState } from "react";
import { Icone } from "../components/StyleSection";
import { appeler } from "./outilsBon";

// Adresse du dossier, modifiable, et « Envoyer ». champ : le nom du courriel
// pour l'API ; dire(data) : la confirmation
export function FormulaireCourriel({ url, champ = "courrielManuel", courriel: defaut, titre, detail, dire = (d) => `Envoyé à ${d.destinataire}.` }) {
  const [courriel, setCourriel] = useState(defaut || "");
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState(null); // { texte, erreur }

  async function envoyer(e) {
    e.preventDefault();
    setEnCours(true);
    setMessage(null);
    const { ok, data, erreur } = await appeler(url, "POST", { [champ]: courriel.trim() });
    setEnCours(false);
    setMessage(ok ? { texte: dire(data) } : { texte: erreur, erreur: true });
  }
  return (
    <form className="bon-envoi" onSubmit={envoyer}>
      <label>{titre}<input type="email" className="champ" placeholder="courriel@client.com" value={courriel} onChange={(e) => setCourriel(e.target.value)} required autoFocus /></label>
      {detail && <small>{detail}</small>}
      <button type="submit" className="bon-bouton plein" disabled={enCours || !courriel.trim()}><Icone nom="courriel" taille={16} />{enCours ? "Envoi…" : "Envoyer"}</button>
      {message && <p role={message.erreur ? "alert" : "status"} className={message.erreur ? "bon-erreur" : "bon-succes"}>{message.texte}</p>}
    </form>
  );
}

// « Envoyer les photos » : les photos des tâches en pièces jointes, avant ou
// après la facture
export function EnvoiPhotos({ bon }) {
  const [ouvert, setOuvert] = useState(false);
  const nb = bon.problemes.reduce((s, pr) => s + (pr.photos?.length || 0), 0);
  return (
    <>
      <button type="button" className="bon-bouton" aria-expanded={ouvert} disabled={!nb} title={nb ? "Courriel au client : les photos des tâches en pièces jointes" : "Aucune photo sur les tâches de ce bon"} onClick={() => setOuvert((o) => !o)}>
        <Icone nom="camera" taille={16} />Envoyer les photos{nb ? ` (${nb})` : ""}
      </button>
      {ouvert && (
        <div className="aviser">
          <FormulaireCourriel url={`/api/bons/${bon.id}/envoyer-photos`} champ="courriel" courriel={bon.client.courriel} titre="Envoyer les photos à"
            dire={(d) => `${d.nombre} photo${d.nombre > 1 ? "s" : ""} envoyée${d.nombre > 1 ? "s" : ""} à ${d.destinataire}.`} />
        </div>
      )}
    </>
  );
}
