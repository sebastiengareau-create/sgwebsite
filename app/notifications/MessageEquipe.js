"use client";

// Un message à l'équipe : sur le téléphone de ceux qui ont activé les
// notifications, et à la cloche pour tous

import { useState } from "react";
import Panneau from "../components/PanneauApercu";
import { Icone } from "../components/StyleSection";
import { Destinataires, envoyer } from "./pieces";

const MAX = 500;

// pour : la personne déjà choisie (« Lui écrire »), ou null ; moi : son id
export default function MessageEquipe({ gestion, moi, pour, ouvert, onFermer }) {
  const [message, setMessage] = useState("");
  const [cibles, setCibles] = useState({ tous: !pour, roles: [], employeIds: pour ? [pour] : [] });
  const [occupe, setOccupe] = useState(false);
  const [suite, setSuite] = useState(null); // { texte, refus }
  const autres = gestion.equipe.filter((e) => e.id !== moi);
  const choisis = autres.filter((e) => cibles.tous || cibles.roles.includes(e.role) || cibles.employeIds.includes(e.id));
  const sansTelephone = choisis.filter((e) => !e.appareils.length);

  async function soumettre(e) {
    e.preventDefault();
    setOccupe(true);
    setSuite(null);
    try {
      // Des rôles et des personnes à la fois : ce qui est coché aux deux endroits
      const r = await envoyer("/api/notifications/message", "POST", { message, ...cibles });
      setMessage("");
      setSuite({ texte: `Envoyé à ${r.destinataires} ${r.destinataires > 1 ? "personnes" : "personne"}. ${r.telephones === r.destinataires ? "Reçu sur leur appareil." : r.telephones ? `${r.telephones} sur son appareil, les autres à la cloche.` : "À la cloche, à la prochaine visite."}` });
    } catch (err) {
      setSuite({ texte: err.message, refus: true });
    } finally {
      setOccupe(false);
    }
  }

  return (
    <Panneau ouvert={ouvert} onFermer={onFermer} titre="Message à l'équipe" sous="Sur leur appareil, et à la cloche de l'appli">
      <form className="ntf-form" onSubmit={soumettre}>
        <div className="corps">
          <label>Message
            <textarea className="champ" rows={5} maxLength={MAX} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ex. : Réunion d'équipe demain à 8 h." required />
          </label>
          {message.length > MAX - 100 && <small>{MAX - message.length} caractères de plus au maximum</small>}
          <Destinataires valeur={cibles} onChange={(c) => setCibles((v) => ({ ...v, ...c }))} roles={gestion.roles} personnes={autres} />
          {choisis.length > 0 && sansTelephone.length > 0 && <p className="ntf-mot"><Icone nom="telephone" taille={15} /><span>{sansTelephone.length === choisis.length && choisis.length > 1 ? "Aucune de ces personnes n'a activé" : `${sansTelephone.map((e) => e.nom).slice(0, 4).join(", ")}${sansTelephone.length > 4 ? ` et ${sansTelephone.length - 4} de plus` : ""} ${sansTelephone.length > 1 ? "n'ont" : "n'a"} pas activé`} les notifications : ce sera à la cloche, à la prochaine visite.</span></p>}
        </div>
        <div className="pied">
          {suite && <p role="status" className={suite.refus ? "refus" : "ntf-fait"}>{suite.texte}</p>}
          <button type="submit" className="principal" disabled={occupe || !message.trim() || !choisis.length}><Icone nom="courriel" taille={17} />{occupe ? "Envoi…" : choisis.length ? `Envoyer à ${choisis.length} ${choisis.length > 1 ? "personnes" : "personne"}` : "Choisis à qui l'envoyer"}</button>
        </div>
      </form>
    </Panneau>
  );
}
