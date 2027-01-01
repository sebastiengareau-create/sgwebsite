"use client";

// Signature enregistrée de la personne connectée (Mon compte → Ma
// signature, lib/signatureImmo.js, /api/moi/signature) : dessinée une fois,
// réutilisée d'un clic partout où l'on signe — baux, lettres et avis de
// l'Immobilier, ententes des Abonnements.

import { useState } from "react";
import CaseSignature from "./CaseSignature";
import { Champ, Message, dateCourte, envoyer, useAgir } from "./PiecesPage";

export default function MaSignature({ signature, nomDefaut }) {
  const { agir, occupe, message, setMessage } = useAgir();
  const [edition, setEdition] = useState(!signature);
  const [image, setImage] = useState(null);
  const [nom, setNom] = useState(signature?.nom || nomDefaut || "");

  async function enregistrer() {
    if (!image) return setMessage({ texte: "Signe dans la case.", alerte: true });
    if (await agir("garder", () => envoyer("/api/moi/signature", "POST", { image, nom }), "Signature enregistrée.")) setEdition(false);
  }
  async function supprimer() {
    if (!window.confirm("Effacer ta signature enregistrée ? Les documents déjà signés la gardent.")) return;
    if (await agir("effacer", () => envoyer("/api/moi/signature", "DELETE"), "Signature effacée.")) { setEdition(true); setImage(null); }
  }
  return (
    <div className="ma-signature">
      <Message m={message} />
      {signature && !edition ? (<>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={signature.image} alt="Ma signature" />
        <p>Au nom de <b>{signature.nom}</b>{signature.le ? `, le ${dateCourte(signature.le)}` : ""}</p>
        <div className="bon-boutons"><button type="button" className="bon-bouton" onClick={() => setEdition(true)}>Refaire ma signature</button><button type="button" className="bon-bouton" disabled={!!occupe} onClick={supprimer}>Effacer</button></div>
      </>) : (<>
        <Champ label="Nom qui accompagne la signature"><input className="champ" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={120} /></Champ>
        <Champ label="Signe dans la case" groupe><CaseSignature onChange={setImage} /></Champ>
        <div className="bon-boutons"><button type="button" className="bon-bouton plein" disabled={!!occupe} onClick={enregistrer}>{occupe ? "Un instant…" : "Enregistrer ma signature"}</button>{signature && <button type="button" className="bon-bouton" onClick={() => setEdition(false)}>Annuler</button>}</div>
      </>)}
    </div>
  );
}
